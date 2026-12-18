use crate::{
    ipc::{self, Method, Request, Response},
    paths::{reject_links, AppPaths},
    sidecar::{Connection, Sidecar, Status},
};
use anyhow::{bail, ensure, Context, Result};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    fs::{self, File},
    io::{Read, Write},
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc, Arc, Condvar, Mutex,
    },
    thread,
    time::{Duration, Instant},
};
use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    platform::{run_return::EventLoopExtRunReturn, windows::WindowExtWindows},
    window::{Fullscreen, Icon, Window, WindowBuilder},
};
use wry::{PageLoadEvent, WebContext, WebView, WebViewBuilder};

const SPLASH: &str = include_str!("../ui/splash.html");
// Exact 32px recovered PNG decoded to unmodified row-major RGBA8; provenance is in
// analysis/native-desktop.md. The recovered asset's license remains NOASSERTION.
const WINDOW_ICON_RGBA: &[u8; 32 * 32 * 4] = include_bytes!("../ui/window-icon.rgba");
const BRIDGE: &str = include_str!("bridge.js");

const APP_USER_MODEL_ID: &str = "CatHorizon.Desktop";
const EXPECTED_INSTALLER_FILE: &str = "CatHorizon-Setup.exe";
const EXPECTED_UPDATE_REPO: &str = "Drakksz/CatHorizon";
const MIN_INSTALLER_BYTES: u64 = 1024;
const MAX_INSTALLER_BYTES: u64 = 1024 * 1024 * 1024;
const MIN_WINDOW_WIDTH: f64 = 640.0;
const MAX_WINDOW_WIDTH: f64 = 7680.0;
const MIN_WINDOW_HEIGHT: f64 = 480.0;
const MAX_WINDOW_HEIGHT: f64 = 4320.0;
const DEFAULT_WINDOW_WIDTH: f64 = 1280.0;
const DEFAULT_WINDOW_HEIGHT: f64 = 800.0;
const MONITOR_HORIZONTAL_MARGIN: f64 = 24.0;
const MONITOR_VERTICAL_MARGIN: f64 = 88.0;
const RESTART_EXIT_CODE: i32 = 75;

#[derive(Debug, Clone, Copy, PartialEq, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct WindowGeometry {
    pub width: f64,
    pub height: f64,
    #[serde(default)]
    pub maximized: bool,
}

impl Default for WindowGeometry {
    fn default() -> Self {
        Self {
            width: DEFAULT_WINDOW_WIDTH,
            height: DEFAULT_WINDOW_HEIGHT,
            maximized: false,
        }
    }
}

impl WindowGeometry {
    pub fn sanitized(self) -> Self {
        let width = if self.width.is_finite() {
            self.width.clamp(MIN_WINDOW_WIDTH, MAX_WINDOW_WIDTH)
        } else {
            DEFAULT_WINDOW_WIDTH
        };
        let height = if self.height.is_finite() {
            self.height.clamp(MIN_WINDOW_HEIGHT, MAX_WINDOW_HEIGHT)
        } else {
            DEFAULT_WINDOW_HEIGHT
        };
        Self {
            width,
            height,
            maximized: self.maximized,
        }
    }

    pub fn clamped_to_monitor(self, monitor_width: f64, monitor_height: f64) -> Self {
        let sanitized = self.sanitized();
        if !monitor_width.is_finite()
            || !monitor_height.is_finite()
            || monitor_width <= 0.0
            || monitor_height <= 0.0
        {
            return sanitized;
        }
        let max_width =
            (monitor_width - MONITOR_HORIZONTAL_MARGIN).max(MIN_WINDOW_WIDTH.min(monitor_width));
        let max_height =
            (monitor_height - MONITOR_VERTICAL_MARGIN).max(MIN_WINDOW_HEIGHT.min(monitor_height));
        let min_width = MIN_WINDOW_WIDTH.min(max_width);
        let min_height = MIN_WINDOW_HEIGHT.min(max_height);
        Self {
            width: sanitized.width.clamp(min_width, max_width),
            height: sanitized.height.clamp(min_height, max_height),
            maximized: sanitized.maximized,
        }
    }
}

pub fn load_window_geometry(config_dir: &Path) -> WindowGeometry {
    let path = config_dir.join("window.json");
    if reject_links(&path).is_err() {
        return WindowGeometry::default();
    }
    let Ok(bytes) = fs::read(&path) else {
        return WindowGeometry::default();
    };
    if bytes.len() > 4096 {
        return WindowGeometry::default();
    }
    serde_json::from_slice::<WindowGeometry>(&bytes)
        .map(WindowGeometry::sanitized)
        .unwrap_or_default()
}

pub fn save_window_geometry(config_dir: &Path, geometry: WindowGeometry) -> Result<()> {
    reject_links(config_dir)?;
    fs::create_dir_all(config_dir)?;
    let path = config_dir.join("window.json");
    reject_links(&path)?;
    let mut file = tempfile::NamedTempFile::new_in(config_dir)?;
    file.write_all(&serde_json::to_vec(&geometry.sanitized())?)?;
    file.as_file().sync_all()?;
    file.persist(path).context("Persist window geometry")?;
    Ok(())
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct VerifiedUpdateMetadata {
    version: String,
    file: String,
    sha256: String,
    size: u64,
    repo: String,
    #[serde(rename = "verifiedAt")]
    verified_at: String,
}

/// Independently verifies a staged `CatHorizon-Setup.exe` against `verified.json`,
/// re-computes full SHA-256 + byte length, rejects symlinks/junctions, and validates
/// the PE32+ AMD64 executable header right in Rust before launching.
pub fn verify_staged_installer(paths: &AppPaths, version: &str) -> Result<PathBuf> {
    ipc::update_version(version)?;
    reject_links(&paths.cache)?;

    let mut staged_dir = None;
    for updates_root in [
        paths.cache.join("updates"),
        paths.cache.join("opencode").join("updates"),
    ] {
        reject_links(&updates_root)?;
        let candidate = updates_root.join(version);
        reject_links(&candidate)?;
        if candidate.join("verified.json").exists() {
            staged_dir = Some(candidate);
            break;
        }
    }
    let dir =
        staged_dir.with_context(|| format!("Staged update for version {version} was not found"))?;
    let verified_path = dir.join("verified.json");
    let installer_path = dir.join(EXPECTED_INSTALLER_FILE);
    reject_links(&verified_path)?;
    reject_links(&installer_path)?;

    let mut metadata_bytes = Vec::new();
    File::open(&verified_path)
        .with_context(|| format!("Open {}", verified_path.display()))?
        .take(65537)
        .read_to_end(&mut metadata_bytes)?;
    ensure!(metadata_bytes.len() <= 65536, "verified.json is too large");
    let meta: VerifiedUpdateMetadata =
        serde_json::from_slice(&metadata_bytes).context("Invalid verified.json metadata")?;
    ensure!(meta.version == version, "verified.json version mismatch");
    ensure!(
        meta.file == EXPECTED_INSTALLER_FILE,
        "Unexpected installer file in verified.json"
    );
    ensure!(
        meta.repo.eq_ignore_ascii_case(EXPECTED_UPDATE_REPO),
        "Untrusted update repository in verified.json"
    );
    ensure!(
        !meta.verified_at.is_empty() && meta.verified_at.len() <= 64,
        "Invalid verifiedAt timestamp in verified.json"
    );
    ensure!(
        meta.sha256.len() == 64 && meta.sha256.bytes().all(|c| c.is_ascii_hexdigit()),
        "Invalid SHA-256 in verified.json"
    );
    ensure!(
        (MIN_INSTALLER_BYTES..=MAX_INSTALLER_BYTES).contains(&meta.size),
        "Installer size in verified.json is out of bounds"
    );

    let stat = fs::metadata(&installer_path)
        .with_context(|| format!("Staged installer missing: {}", installer_path.display()))?;
    ensure!(
        stat.is_file() && stat.len() == meta.size,
        "Staged installer byte length mismatch"
    );
    let (actual_size, actual_sha256) = crate::manifest::digest(&installer_path)?;
    ensure!(
        actual_size == meta.size && actual_sha256.eq_ignore_ascii_case(&meta.sha256),
        "Staged installer SHA-256 verification failed"
    );
    crate::platform::validate_pe64(&installer_path)?;
    if !installer_path.starts_with(&paths.cache) {
        bail!("Resolved installer escaped cache root");
    }
    Ok(installer_path)
}

#[derive(Debug)]
enum HostEvent {
    Ipc {
        raw: String,
        origin: String,
    },
    WorkspaceSaved {
        id: String,
        result: std::result::Result<Value, String>,
    },
    External(String),
    PageLoaded(String),
    ExitDispatched(u64, bool),
}

struct WorkspacePending {
    latest: Option<(Value, Vec<u8>)>,
    waiters: Vec<String>,
    closed: bool,
    in_flight: Option<Value>,
}

struct WorkspaceWriter {
    shared: Arc<(Mutex<WorkspacePending>, Condvar)>,
    thread: Option<thread::JoinHandle<()>>,
}

impl WorkspaceWriter {
    fn spawn(dir: PathBuf, proxy: tao::event_loop::EventLoopProxy<HostEvent>) -> Self {
        let shared = Arc::new((
            Mutex::new(WorkspacePending {
                latest: None,
                waiters: Vec::new(),
                closed: false,
                in_flight: None,
            }),
            Condvar::new(),
        ));
        let worker_shared = Arc::clone(&shared);
        let thread = thread::spawn(move || {
            let (lock, cv) = &*worker_shared;
            loop {
                let (bytes, waiters) = {
                    let mut guard = match lock.lock() {
                        Ok(guard) => guard,
                        Err(poisoned) => poisoned.into_inner(),
                    };
                    while guard.latest.is_none() && !guard.closed {
                        guard = match cv.wait(guard) {
                            Ok(guard) => guard,
                            Err(poisoned) => poisoned.into_inner(),
                        };
                    }
                    let Some((snapshot, bytes)) = guard.latest.take() else {
                        break;
                    };
                    let waiters = std::mem::take(&mut guard.waiters);
                    guard.in_flight = Some(snapshot);
                    (bytes, waiters)
                };
                let outcome = save_workspace_bytes(&dir, &bytes).map_err(|err| format!("{err:#}"));
                {
                    let mut guard = match lock.lock() {
                        Ok(guard) => guard,
                        Err(poisoned) => poisoned.into_inner(),
                    };
                    guard.in_flight = None;
                }
                for id in waiters {
                    let _ = proxy.send_event(HostEvent::WorkspaceSaved {
                        id,
                        result: outcome.clone(),
                    });
                }
            }
        });
        Self {
            shared,
            thread: Some(thread),
        }
    }

    fn enqueue(&self, id: String, snapshot: Value) -> Result<()> {
        let bytes = serialize_workspace(&snapshot)?;
        let (lock, cv) = &*self.shared;
        let mut guard = match lock.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };
        guard.latest = Some((snapshot, bytes));
        guard.waiters.push(id);
        cv.notify_one();
        Ok(())
    }

    fn latest_snapshot(&self) -> Option<Value> {
        let (lock, _) = &*self.shared;
        let guard = match lock.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };
        guard
            .latest
            .as_ref()
            .map(|(snapshot, _)| snapshot.clone())
            .or_else(|| guard.in_flight.clone())
    }

    fn shutdown_and_join(&mut self) {
        let (lock, cv) = &*self.shared;
        {
            let mut guard = match lock.lock() {
                Ok(guard) => guard,
                Err(poisoned) => poisoned.into_inner(),
            };
            guard.closed = true;
            cv.notify_one();
        }
        if let Some(handle) = self.thread.take() {
            let _ = handle.join();
        }
    }

    fn finish(mut self) {
        self.shutdown_and_join();
    }
}

impl Drop for WorkspaceWriter {
    fn drop(&mut self) {
        self.shutdown_and_join();
    }
}

enum FrontendState {
    Splash,
    Loading(Instant),
    Loaded,
    Failed,
}

impl FrontendState {
    fn workspace_ready(&self) -> bool {
        // Startup can be cancelled and a failed splash must remain dismissible.
        matches!(self, Self::Loaded)
    }
}

enum Shutdown {
    Quit,
    Restart,
    Install(PathBuf),
}

#[derive(Default, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Theme {
    id: Option<String>,
}

pub fn activate_existing() -> Result<bool> {
    crate::instance::activate_existing(&AppPaths::discover()?.root)
}

pub fn request_exit() -> Result<bool> {
    crate::instance::request_exit(&AppPaths::discover()?.root)
}

fn minimize(window: &Window) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{IsIconic, ShowWindow, SW_MINIMIZE};
    // Always act on the current HWND state, including after Explorer restores
    // a maximized window. A second close message must not toggle it back.
    unsafe {
        let hwnd = window.hwnd() as _;
        if IsIconic(hwnd) == 0 {
            ShowWindow(hwnd, SW_MINIMIZE);
        }
    }
}

fn confirm_unavailable_exit(window: &Window) -> bool {
    rfd::MessageDialog::new()
        .set_parent(window)
        .set_title("Sair do CatHorizon?")
        .set_description("A interface não respondeu. Não foi possível confirmar o salvamento das abas e rascunhos. Sair interrompe as tarefas em andamento. Deseja sair mesmo assim?")
        .set_buttons(rfd::MessageButtons::YesNo)
        .show()
        == rfd::MessageDialogResult::Yes
}

pub fn run(paths: AppPaths, adjacent_engine: PathBuf) -> Result<()> {
    reject_links(&paths.root)?;
    fs::create_dir_all(&paths.root)?;
    let Some((lease, mut activation)) = crate::instance::claim(&paths.root)? else {
        return Ok(());
    };
    paths.create()?;
    crate::platform::set_app_user_model_id(APP_USER_MODEL_ID);
    let mut event_loop = EventLoopBuilder::<HostEvent>::with_user_event().build();
    let icon = Icon::from_rgba(WINDOW_ICON_RGBA.to_vec(), 32, 32)
        .context("Invalid embedded CatHorizon window icon")?;
    let loaded_geometry = load_window_geometry(&paths.config);
    let initial_geometry = match event_loop.primary_monitor() {
        Some(monitor) => {
            let logical = monitor.size().to_logical::<f64>(monitor.scale_factor());
            loaded_geometry.clamped_to_monitor(logical.width, logical.height)
        }
        None => loaded_geometry,
    };
    let min_width = MIN_WINDOW_WIDTH.min(initial_geometry.width);
    let min_height = MIN_WINDOW_HEIGHT.min(initial_geometry.height);
    let window = WindowBuilder::new()
        .with_title("CatHorizon")
        .with_window_icon(Some(icon))
        .with_visible(false)
        .with_min_inner_size(LogicalSize::new(min_width, min_height))
        .with_inner_size(LogicalSize::new(
            initial_geometry.width,
            initial_geometry.height,
        ))
        .with_maximized(initial_geometry.maximized)
        .build(&event_loop)?;
    crate::platform::apply_dark_titlebar(window.hwnd());
    let connection = Connection::allocate()?;
    let origin = connection.origin.clone();
    let token = crate::random_hex(32)?;
    let configuration = json!({"origin":origin,"token":token,"version":crate::BUILD_VERSION});
    let script = BRIDGE.replace("__BUILD_CONFIG__", &serde_json::to_string(&configuration)?);
    let proxy = event_loop.create_proxy();
    let workspace_writer = WorkspaceWriter::spawn(paths.state.clone(), proxy.clone());
    let navigation_origin = origin.clone();
    let external_proxy = proxy.clone();
    let ipc_proxy = proxy.clone();
    let load_proxy = proxy.clone();
    let mut web_context = WebContext::new(Some(paths.webview.clone()));
    let webview = WebViewBuilder::with_web_context(&mut web_context)
        .with_html(SPLASH)
        .with_background_color((0, 0, 0, 255))
        .with_devtools(false)
        .with_initialization_script(&script)
        .with_ipc_handler(move |request| {
            if request.body().len() <= ipc::MAX_IPC_BYTES {
                let _ = ipc_proxy.send_event(HostEvent::Ipc {
                    raw: request.body().clone(),
                    origin: request.uri().to_string(),
                });
            }
        })
        .with_navigation_handler(move |value| {
            value == "about:blank" || same_origin(&value, &navigation_origin)
        })
        .with_new_window_req_handler(move |value| {
            let _ = external_proxy.send_event(HostEvent::External(value));
            false
        })
        .with_on_page_load_handler(move |event, url| {
            if matches!(event, PageLoadEvent::Finished) {
                let _ = load_proxy.send_event(HostEvent::PageLoaded(url));
            }
        })
        .build(&window)
        .context("WebView2 could not start. Install Microsoft Edge WebView2 Runtime")?;
    activation.attach(window.hwnd())?;
    let mut taskbar =
        crate::taskbar::Taskbar::attach(window.hwnd(), APP_USER_MODEL_ID, &paths.root);
    let mut exit_pending: Option<(u64, Instant)> = None;
    let mut exit_number = 0u64;
    let mut close_requested = false;
    window.set_visible(true);
    let stop = Arc::new(AtomicBool::new(false));
    let worker_stop = stop.clone();
    let (status_tx, status_rx) = mpsc::channel();
    let worker_paths = paths.clone();
    // Verification and startup run after the splash is constructed, off the UI thread.
    let worker = thread::spawn(move || {
        let start = (|| -> Result<Sidecar> {
            let package = adjacent_engine.parent().context("Package has no parent")?;
            // Hashing the engine and preparing WARP are independent. Both must
            // succeed before the engine can start any provider or gateway work.
            let engine = prepare_startup(
                &worker_stop,
                |cancel| {
                    crate::manifest::locate_cancellable(
                        &worker_paths.engine,
                        &adjacent_engine,
                        cancel,
                    )
                },
                |cancel| crate::network::prepare(&worker_paths, package, cancel),
            )?;
            ensure!(
                !worker_stop.load(Ordering::Acquire),
                "Inicialização cancelada."
            );
            Sidecar::spawn(&engine, &worker_paths, &connection)
        })();
        match start {
            Ok(sidecar) => sidecar.supervise(connection, worker_stop, status_tx),
            Err(error) => {
                let _ = status_tx.send(Status::Failed(format!("{error:#}")));
            }
        }
    });
    let mut shutdown = None;
    let mut fatal_error: Option<String> = None;
    let mut frontend = FrontendState::Splash;
    let mut last_geometry = initial_geometry;
    let mut was_minimized = window.is_minimized();
    event_loop.run_return(|event, _, control_flow| {
        if shutdown.is_some() {
            *control_flow = ControlFlow::Exit;
            return;
        }
        *control_flow = ControlFlow::WaitUntil(Instant::now() + Duration::from_millis(100));
        match event {
            Event::WindowEvent { window_id, event: WindowEvent::Resized(_), .. } if window_id == window.id() => {
                let minimized = window.is_minimized();
                if minimized && !was_minimized {
                    crate::platform::trim_working_set();
                }
                was_minimized = minimized;
                if !minimized && window.fullscreen().is_none() {
                    let maximized = window.is_maximized();
                    last_geometry.maximized = maximized;
                    if !maximized {
                        let logical = window.inner_size().to_logical::<f64>(window.scale_factor());
                        if logical.width >= MIN_WINDOW_WIDTH && logical.height >= MIN_WINDOW_HEIGHT {
                            last_geometry.width = logical.width;
                            last_geometry.height = logical.height;
                        }
                    }
                }
            }
            // The system X, Alt+F4 and taskbar close all arrive here. Native child
            // dialogs and tab-close actions never trigger this main-window policy.
            Event::WindowEvent { window_id, event: WindowEvent::CloseRequested, .. } if window_id == window.id() => {
                if frontend.workspace_ready() {
                    close_requested = true;
                } else {
                    shutdown = Some(Shutdown::Quit);
                }
            }
            Event::UserEvent(HostEvent::External(value)) => {
                if let Ok(url) = ipc::external_url(&value) { let _ = crate::platform::open(std::ffi::OsStr::new(url.as_str())); }
            }
            Event::UserEvent(HostEvent::ExitDispatched(number, ok)) => {
                if exit_pending.is_some_and(|(id, _)| id == number) {
                    exit_pending = None;
                    if !ok && confirm_unavailable_exit(&window) {
                        shutdown = Some(Shutdown::Quit);
                    }
                }
            }
            Event::UserEvent(HostEvent::PageLoaded(url)) => {
                // Pairing redirects to the server's actual frontend. A failed pairing page
                // must not be mistaken for a loaded application.
                if matches!(frontend, FrontendState::Loading(_)) && same_origin(&url, &origin) && !url.contains("/auth/connect/") {
                    frontend = FrontendState::Loaded;
                }
            }
            Event::UserEvent(HostEvent::WorkspaceSaved { id, result }) => {
                let outcome = result.map_err(|message| anyhow::anyhow!(message));
                let _ = resolve(&webview, Response::from_result(id, outcome));
            }
            Event::UserEvent(HostEvent::Ipc { raw, origin: source }) => {
                let request = ipc::parse(&raw);
                match request {
                    Ok(request) => {
                        let id = request.id.clone();
                        if same_origin(&source, &origin) && request.token == token {
                            if matches!(request.method, Method::WorkspaceSet) {
                                if let Err(error) = workspace_writer.enqueue(id.clone(), request.params) {
                                    let _ = resolve(&webview, Response::from_result(id, Err(error)));
                                }
                            } else if matches!(request.method, Method::WorkspaceGet) {
                                let result = ipc::no_arguments(request.params).and_then(|_| {
                                    if let Some(cached) = workspace_writer.latest_snapshot() {
                                        Ok(cached)
                                    } else {
                                        load_workspace(&paths.state)
                                    }
                                });
                                let _ = resolve(&webview, Response::from_result(id, result));
                            } else {
                                if matches!(request.method, Method::ConfirmDialog) {
                                    exit_pending = None;
                                }
                                let result = handle(request, &paths, &window, &mut shutdown);
                                let _ = resolve(&webview, Response::from_result(id, result));
                            }
                        } else {
                            let _ = resolve(&webview, Response::from_result(id, Err(anyhow::anyhow!("Untrusted IPC origin or capability"))));
                        }
                    }
                    Err(error) => {
                        // Recover only a syntactically valid ID; never execute any part of an invalid request.
                        if let Ok(value) = serde_json::from_str::<Value>(&raw) {
                            if let Some(id) = value.get("id").and_then(Value::as_str).filter(|id| id.len() <= 128) {
                                let _ = resolve(&webview, Response::from_result(id.to_owned(), Err(error)));
                            }
                        }
                    }
                }
            }
            Event::MainEventsCleared => {
                use crate::taskbar::Action;
                activation.restore_if_requested();
                let action = taskbar.update(window.is_minimized());
                let shell_exit_requested = activation.exit_requested();
                let ask_exit = std::mem::take(&mut close_requested) || shell_exit_requested || action == Some(Action::AskExit);
                if ask_exit || action == Some(Action::Restore) {
                    activation.restore();
                }
                if ask_exit && exit_pending.is_none() {
                    exit_number += 1;
                    let number = exit_number;
                    let sender = proxy.clone();
                    // A minimized WebView is restored before dispatch. Never use
                    // the unconfirmed programmatic quit path for a close gesture or shell command.
                    let dispatched = frontend.workspace_ready() && webview.evaluate_script_with_callback(
                        "(() => { const h = window.__CATHORIZON_NATIVE__; if (!h?.requestExit) return false; void h.requestExit(); return true; })()",
                        move |value| { let _ = sender.send_event(HostEvent::ExitDispatched(number, value == "true")); },
                    ).is_ok();
                    if dispatched {
                        exit_pending = Some((number, Instant::now()));
                    } else if confirm_unavailable_exit(&window) {
                        shutdown = Some(Shutdown::Quit);
                    }
                }
                if exit_pending.is_some_and(|(_, start)| start.elapsed() >= Duration::from_secs(5)) {
                    exit_pending = None;
                    if confirm_unavailable_exit(&window) {
                        shutdown = Some(Shutdown::Quit);
                    }
                }
                while let Ok(status) = status_rx.try_recv() {
                    match status {
                        Status::Ready { url, username_compatibility } => {
                            if username_compatibility { eprintln!("CatHorizon: engine uses source-confirmed fixed username opencode; random per-process password remains enabled."); }
                            if let Err(error) = webview.load_url(&url) { fatal_error = Some(format!("Cannot load the compiled engine frontend: {error}")); }
                            else { frontend = FrontendState::Loading(Instant::now()); }
                        }
                        Status::Failed(error) => { fatal_error = Some(error); frontend = FrontendState::Failed; }
                        Status::Stopped => {},
                    }
                }
                if let FrontendState::Loading(started) = frontend {
                    if started.elapsed() > Duration::from_secs(30) { fatal_error = Some("Compiled engine frontend did not finish pairing/navigation within 30 seconds".into()); frontend = FrontendState::Failed; }
                }
                if let Some(error) = fatal_error.take() {
                    frontend = FrontendState::Failed;
                    stop.store(true, Ordering::Release);
                    let _ = webview.load_html(SPLASH);
                    // Evaluation can occur before DOM creation: polling handles the loaded splash.
                    let message = serde_json::to_string(&format!("Falha ao iniciar CatHorizon: {error}")).unwrap_or_else(|_| "\"CatHorizon failed\"".into());
                    let js = format!("(()=>{{let n=0;const t=setInterval(()=>{{const s=document.querySelector('.status');if(s){{s.textContent={message};s.style.color='#ff8d8d';s.style.maxWidth='85vw';s.style.whiteSpace='pre-wrap';clearInterval(t);}}else if(++n>100)clearInterval(t);}},50);}})()");
                    let _ = webview.evaluate_script(&js);
                    rfd::MessageDialog::new().set_parent(&window).set_title("CatHorizon — erro de inicialização").set_level(rfd::MessageLevel::Error).set_description(&error).show();
                }
            }
            _ => {},
        }
        if shutdown.is_some() {
            if !window.is_minimized() && window.fullscreen().is_none() {
                last_geometry.maximized = window.is_maximized();
            }
            let _ = save_window_geometry(&paths.config, last_geometry);
            stop.store(true, Ordering::Release);
            *control_flow = ControlFlow::Exit;
        }
    });
    drop(taskbar);
    drop(activation);
    workspace_writer.finish();
    stop.store(true, Ordering::Release);
    worker
        .join()
        .map_err(|_| anyhow::anyhow!("Engine supervisor panicked"))?;
    drop(webview);
    drop(web_context);
    drop(window);
    drop(lease);
    match shutdown {
        Some(Shutdown::Install(installer)) => crate::platform::spawn_as_invoker(&installer)?,
        Some(Shutdown::Restart) => {
            if std::env::var_os("CATHORIZON_LAUNCH_WRAPPER").is_some_and(|v| v == "1") {
                std::process::exit(RESTART_EXIT_CODE);
            }
            let exe = std::env::current_exe()?;
            std::process::Command::new(exe)
                .env_remove("CATHORIZON_TOR_AUTO")
                .env_remove("CATHORIZON_TOR_PROXY")
                .spawn()
                .context("Restart CatHorizon")?;
        }
        Some(Shutdown::Quit) | None => {}
    }
    Ok(())
}

fn prepare_startup<T: Send>(
    stop: &AtomicBool,
    verify: impl FnOnce(&AtomicBool) -> Result<T> + Send,
    network: impl FnOnce(&AtomicBool) -> Result<()>,
) -> Result<T> {
    ensure!(!stop.load(Ordering::Acquire), "Inicialização cancelada.");
    let verify_cancel = AtomicBool::new(false);
    let verify_failed = AtomicBool::new(false);
    thread::scope(|scope| {
        let verification = scope.spawn(|| {
            let result = verify(&verify_cancel);
            if result.is_err() && !verify_cancel.load(Ordering::Acquire) {
                verify_failed.store(true, Ordering::Release);
                stop.store(true, Ordering::Release);
            }
            result
        });
        let network = network(stop);
        let cancelled_by_network = !verify_failed.load(Ordering::Acquire)
            && (network.is_err() || stop.load(Ordering::Acquire));
        if cancelled_by_network {
            verify_cancel.store(true, Ordering::Release);
        }
        while !verification.is_finished() {
            if stop.load(Ordering::Acquire) {
                verify_cancel.store(true, Ordering::Release);
                break;
            }
            thread::sleep(Duration::from_millis(25));
        }
        let verification = verification
            .join()
            .map_err(|_| anyhow::anyhow!("Engine verification panicked"))?;
        if cancelled_by_network {
            network?;
            ensure!(!stop.load(Ordering::Acquire), "Inicialização cancelada.");
            verification
        } else {
            let engine = verification?;
            network?;
            ensure!(!stop.load(Ordering::Acquire), "Inicialização cancelada.");
            Ok(engine)
        }
    })
}

fn same_origin(candidate: &str, expected: &str) -> bool {
    match (url::Url::parse(candidate), url::Url::parse(expected)) {
        (Ok(candidate), Ok(expected)) => candidate.origin() == expected.origin(),
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_loaded_frontend_can_save_before_exit() {
        assert!(!FrontendState::Splash.workspace_ready());
        assert!(!FrontendState::Loading(Instant::now()).workspace_ready());
        assert!(FrontendState::Loaded.workspace_ready());
        assert!(!FrontendState::Failed.workspace_ready());
    }

    #[test]
    fn verification_and_network_overlap_but_both_must_finish() {
        let stop = AtomicBool::new(false);
        let (started_tx, started_rx) = mpsc::channel();
        let (release_tx, release_rx) = mpsc::channel();
        let result = prepare_startup(
            &stop,
            move |_| {
                started_tx.send(()).unwrap();
                release_rx.recv_timeout(Duration::from_secs(5)).unwrap();
                Ok("verified engine")
            },
            |_| {
                started_rx.recv_timeout(Duration::from_secs(5)).unwrap();
                release_tx.send(()).unwrap();
                Ok(())
            },
        );
        assert_eq!(result.unwrap(), "verified engine");
        assert!(!stop.load(Ordering::Acquire));
    }

    #[test]
    fn verification_failure_cancels_network_and_remains_the_error() {
        let stop = AtomicBool::new(false);
        let (failed_tx, failed_rx) = mpsc::channel();
        let error = prepare_startup::<()>(
            &stop,
            |_| {
                failed_tx.send(()).unwrap();
                anyhow::bail!("fixture hash mismatch")
            },
            |cancel| {
                failed_rx.recv_timeout(Duration::from_secs(5)).unwrap();
                let deadline = Instant::now() + Duration::from_secs(5);
                while !cancel.load(Ordering::Acquire) && Instant::now() < deadline {
                    thread::yield_now();
                }
                assert!(cancel.load(Ordering::Acquire));
                anyhow::bail!("fixture network cancelled")
            },
        )
        .unwrap_err();
        assert!(stop.load(Ordering::Acquire));
        assert!(error.to_string().contains("fixture hash mismatch"));
    }

    #[test]
    fn failed_or_cancelled_network_never_releases_a_verified_engine() {
        let stop = AtomicBool::new(false);
        let result = prepare_startup(
            &stop,
            |_| Ok("verified"),
            |_| anyhow::bail!("fixture WARP failure"),
        );
        assert!(result
            .unwrap_err()
            .to_string()
            .contains("fixture WARP failure"));
        assert!(!stop.load(Ordering::Acquire));
        let result = prepare_startup(
            &stop,
            |_| Ok("verified"),
            |cancel| {
                cancel.store(true, Ordering::Release);
                Ok(())
            },
        );
        assert!(result.is_err());
        let result = prepare_startup::<()>(
            &stop,
            |_| panic!("must not verify"),
            |_| panic!("must not prepare"),
        );
        assert!(result.is_err());
    }

    #[test]
    fn network_failure_cancels_slow_verification_without_mutating_caller_stop() {
        let stop = AtomicBool::new(false);
        let (started_tx, started_rx) = mpsc::channel();
        let error = prepare_startup::<()>(
            &stop,
            |cancel| {
                started_tx.send(()).unwrap();
                let deadline = Instant::now() + Duration::from_secs(5);
                while !cancel.load(Ordering::Acquire) && Instant::now() < deadline {
                    thread::yield_now();
                }
                assert!(cancel.load(Ordering::Acquire));
                anyhow::bail!("Inicialização cancelada.")
            },
            |_| {
                started_rx.recv_timeout(Duration::from_secs(5)).unwrap();
                anyhow::bail!("fixture fast network failure")
            },
        )
        .unwrap_err();
        assert!(!stop.load(Ordering::Acquire));
        assert!(error.to_string().contains("fixture fast network failure"));
    }
}

fn resolve(webview: &WebView, response: Response) -> Result<()> {
    let json = serde_json::to_string(&response)?;
    webview.evaluate_script(&format!(
        "window.__catHorizonIpcResolve && window.__catHorizonIpcResolve({json});"
    ))?;
    Ok(())
}

fn dialog(options: &ipc::DialogOptions, window: &Window) -> Result<rfd::FileDialog> {
    let mut dialog = rfd::FileDialog::new().set_parent(window);
    if let Some(ref title) = options.title {
        dialog = dialog.set_title(title);
    }
    if let Some(ref default) = options.default_path {
        let path = crate::file_dialog::default_path(default)?;
        if path.is_absolute() && path.is_dir() {
            dialog = dialog.set_directory(&path);
        } else {
            if let Some(parent) = path.parent().filter(|p| p.is_dir()) {
                dialog = dialog.set_directory(parent);
            }
            if let Some(name) = path.file_name() {
                dialog = dialog.set_file_name(name.to_string_lossy());
            }
        }
    }
    for filter in &options.filters {
        dialog = dialog.add_filter(&filter.name, &filter.extensions);
    }
    if !options.extensions.is_empty() {
        dialog = dialog.add_filter(options.extensions.join(", "), &options.extensions);
    }
    Ok(dialog)
}

// Keep editor contents in the local desktop profile, outside the HTTP preferences API.
const WORKSPACE_LIMIT: usize = 8 * 1024 * 1024;

fn validate_workspace(value: &Value) -> Result<()> {
    ensure!(
        value["version"] == 1
            && value["tabs"].is_array()
            && value["documents"].is_array()
            && value["blobs"].is_array(),
        "Invalid desktop workspace"
    );
    Ok(())
}

fn load_workspace(dir: &Path) -> Result<Value> {
    let path = dir.join("desktop-workspace.json");
    reject_links(&path)?;
    let file = match File::open(&path) {
        Ok(file) => file,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(Value::Null),
        Err(error) => return Err(error.into()),
    };
    ensure!(file.metadata()?.is_file(), "Invalid desktop workspace file");
    let mut bytes = Vec::new();
    file.take(WORKSPACE_LIMIT as u64 + 1)
        .read_to_end(&mut bytes)?;
    ensure!(
        bytes.len() <= WORKSPACE_LIMIT,
        "Desktop workspace too large"
    );
    let value = serde_json::from_slice(&bytes)?;
    validate_workspace(&value)?;
    Ok(value)
}

fn serialize_workspace(snapshot: &Value) -> Result<Vec<u8>> {
    validate_workspace(snapshot)?;
    let bytes = serde_json::to_vec(snapshot)?;
    ensure!(
        bytes.len() <= WORKSPACE_LIMIT,
        "Desktop workspace too large"
    );
    Ok(bytes)
}

fn save_workspace_bytes(dir: &Path, bytes: &[u8]) -> Result<Value> {
    let path = dir.join("desktop-workspace.json");
    reject_links(&path)?;
    let mut file = tempfile::NamedTempFile::new_in(dir)?;
    file.write_all(bytes)?;
    file.as_file().sync_all()?;
    reject_links(&path)?;
    file.persist(path).context("Persist desktop workspace")?;
    Ok(json!({"ok":true}))
}

fn save_workspace(dir: &Path, snapshot: Value) -> Result<Value> {
    let bytes = serialize_workspace(&snapshot)?;
    save_workspace_bytes(dir, &bytes)
}

#[test]
fn workspace_is_local_and_bad_writes_preserve_the_last_snapshot() {
    let profile = tempfile::tempdir().unwrap();
    let dir = profile.path();
    assert_eq!(load_workspace(dir).unwrap(), Value::Null);
    let mut data = json!({"version":1,"tabs":[{"draftID":"a"}],"documents":[],"blobs":[]});
    save_workspace(dir, data.clone()).unwrap();
    assert!(save_workspace(dir, json!({"version":2})).is_err());
    assert_eq!(load_workspace(dir).unwrap(), data);
    data["documents"] = json!(["a".repeat(WORKSPACE_LIMIT)]);
    assert!(save_workspace(dir, data).is_err());
    assert_eq!(load_workspace(dir).unwrap()["tabs"][0]["draftID"], "a");
    let empty = json!({"version":1,"tabs":[],"documents":[],"blobs":[]});
    save_workspace(dir, empty.clone()).unwrap();
    assert_eq!(load_workspace(dir).unwrap(), empty);
}

fn handle(
    request: Request,
    paths: &AppPaths,
    window: &Window,
    shutdown: &mut Option<Shutdown>,
) -> Result<Value> {
    match request.method {
        Method::WorkspaceGet => {
            ipc::no_arguments(request.params)?;
            load_workspace(&paths.state)
        }
        Method::WorkspaceSet => save_workspace(&paths.state, request.params),
        Method::OpenExternal => {
            let argument: ipc::UrlArgument = serde_json::from_value(request.params)?;
            let url = ipc::external_url(&argument.url)?;
            crate::platform::open(std::ffi::OsStr::new(url.as_str()))?;
            Ok(json!({"ok":true}))
        }
        Method::OpenDirectory => {
            let argument: ipc::PathArgument = serde_json::from_value(request.params)?;
            let path = crate::paths::local_existing_directory(&argument.path)?;
            crate::platform::open_path(&path)?;
            Ok(json!({"ok":true}))
        }
        Method::OpenPath | Method::RevealPath => {
            let argument: ipc::PathArgument = serde_json::from_value(request.params)?;
            let path = crate::paths::local_existing_path(&argument.path)?;
            if matches!(request.method, Method::OpenPath) {
                crate::platform::open_path(&path)?;
            } else {
                crate::platform::reveal(&path)?;
                return Ok(json!(true));
            }
            Ok(json!({"ok":true}))
        }
        Method::PickDirectory | Method::PickFiles | Method::SaveFile => {
            let options: ipc::DialogOptions = serde_json::from_value(request.params)?;
            options.validate(matches!(request.method, Method::SaveFile))?;
            let native = dialog(&options, window)?;
            match request.method {
                Method::PickDirectory => {
                    if options.multiple {
                        Ok(json!(native.pick_folders()))
                    } else {
                        Ok(json!(native.pick_folder()))
                    }
                }
                Method::PickFiles => {
                    if options.multiple {
                        Ok(json!(native.pick_files()))
                    } else {
                        Ok(json!(native.pick_file().map(|path| vec![path])))
                    }
                }
                Method::SaveFile => {
                    let selected = native.save_file();
                    Ok(json!(crate::file_dialog::save_selected(
                        selected.as_deref(),
                        options.content.as_deref().context("Missing file content")?,
                    )?))
                }
                _ => unreachable!(),
            }
        }
        Method::ThemeGet => {
            ipc::no_arguments(request.params)?;
            let path = paths.config.join("theme.json");
            reject_links(&path)?;
            match fs::read(&path) {
                Ok(bytes) => {
                    ensure!(bytes.len() <= 4096, "Theme settings too large");
                    let theme: Theme = serde_json::from_slice(&bytes)?;
                    if let Some(ref id) = theme.id {
                        ipc::theme_id(id)?;
                    }
                    Ok(json!(theme.id))
                }
                Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(Value::Null),
                Err(error) => Err(error.into()),
            }
        }
        Method::ThemeSet => {
            let argument: ipc::ThemeArgument = serde_json::from_value(request.params)?;
            ipc::theme_id(&argument.id)?;
            let path = paths.config.join("theme.json");
            reject_links(&path)?;
            let mut file = tempfile::NamedTempFile::new_in(&paths.config)?;
            file.write_all(&serde_json::to_vec(&Theme {
                id: Some(argument.id),
            })?)?;
            file.as_file().sync_all()?;
            file.persist(path).context("Persist theme")?;
            Ok(json!({"ok":true}))
        }
        Method::ConfirmDialog => {
            let argument: ipc::ConfirmArgument = serde_json::from_value(request.params)?;
            ensure!(
                argument.title.len() <= 512
                    && argument.message.len() <= 8192
                    && !argument.title.contains('\0')
                    && !argument.message.contains('\0'),
                "Invalid confirmation dialog"
            );
            Ok(json!(
                rfd::MessageDialog::new()
                    .set_parent(window)
                    .set_title(argument.title)
                    .set_description(argument.message)
                    .set_buttons(rfd::MessageButtons::YesNo)
                    .show()
                    == rfd::MessageDialogResult::Yes
            ))
        }
        Method::ToggleFullscreen => {
            ipc::no_arguments(request.params)?;
            let enabled = window.fullscreen().is_none();
            window.set_fullscreen(if enabled {
                Some(Fullscreen::Borderless(window.current_monitor()))
            } else {
                None
            });
            Ok(json!({"fullscreen":enabled}))
        }
        Method::Minimize => {
            ipc::no_arguments(request.params)?;
            minimize(window);
            Ok(json!({"ok":true}))
        }
        Method::Quit | Method::Restart => {
            ipc::no_arguments(request.params)?;
            *shutdown = Some(if matches!(request.method, Method::Restart) {
                Shutdown::Restart
            } else {
                Shutdown::Quit
            });
            Ok(json!({"ok":true}))
        }
        Method::LaunchVerifiedInstaller => {
            let argument: ipc::VerifiedInstallerArgument = serde_json::from_value(request.params)?;
            let installer = verify_staged_installer(paths, &argument.version)?;
            *shutdown = Some(Shutdown::Install(installer));
            Ok(json!({"ok":true,"version":argument.version}))
        }
    }
}
