use crate::{
    ipc::{self, Method, Request, Response},
    paths::{reject_links, AppPaths},
    sidecar::{Connection, Sidecar, Status},
};
use anyhow::{ensure, Context, Result};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    fs,
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc, Arc,
    },
    thread,
    time::{Duration, Instant},
};
use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    platform::run_return::EventLoopExtRunReturn,
    window::{Fullscreen, Icon, Window, WindowBuilder},
};
use wry::{PageLoadEvent, WebContext, WebView, WebViewBuilder};

const SPLASH: &str = include_str!("../ui/splash.html");
// Exact 32px recovered PNG decoded to unmodified row-major RGBA8; provenance is in
// analysis/native-desktop.md. The recovered asset's license remains NOASSERTION.
const WINDOW_ICON_RGBA: &[u8; 32 * 32 * 4] = include_bytes!("../ui/window-icon.rgba");
const BRIDGE: &str = include_str!("bridge.js");

#[derive(Debug)]
enum HostEvent {
    Ipc { raw: String, origin: String },
    External(String),
    PageLoaded(String),
}

enum FrontendState {
    Splash,
    Loading(Instant),
    Loaded,
    Failed,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Theme {
    id: Option<String>,
}

pub fn run(paths: AppPaths, adjacent_engine: PathBuf) -> Result<()> {
    paths.create()?;
    let mut event_loop = EventLoopBuilder::<HostEvent>::with_user_event().build();
    let icon = Icon::from_rgba(WINDOW_ICON_RGBA.to_vec(), 32, 32)
        .context("Invalid embedded CatHorizon window icon")?;
    let window = WindowBuilder::new()
        .with_title("CatHorizon")
        .with_window_icon(Some(icon))
        .with_inner_size(LogicalSize::new(1280.0, 800.0))
        .build(&event_loop)?;
    let connection = Connection::allocate()?;
    let origin = connection.origin.clone();
    let token = crate::random_hex(32)?;
    let configuration = json!({"origin":origin,"token":token,"version":crate::BUILD_VERSION});
    let script = BRIDGE.replace("__BUILD_CONFIG__", &serde_json::to_string(&configuration)?);
    let proxy = event_loop.create_proxy();
    let navigation_origin = origin.clone();
    let external_proxy = proxy.clone();
    let ipc_proxy = proxy.clone();
    let load_proxy = proxy.clone();
    let mut web_context = WebContext::new(Some(paths.webview.clone()));
    let webview = WebViewBuilder::with_web_context(&mut web_context)
        .with_html(SPLASH)
        .with_devtools(false)
        .with_initialization_script_for_main_only(&script, true)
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
                || crate::manifest::locate(&worker_paths.engine, &adjacent_engine),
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
    let mut restart = false;
    let mut fatal_error: Option<String> = None;
    let mut frontend = FrontendState::Splash;
    event_loop.run_return(|event, _, control_flow| {
        *control_flow = ControlFlow::WaitUntil(Instant::now() + Duration::from_millis(100));
        match event {
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => { stop.store(true, Ordering::Release); *control_flow = ControlFlow::Exit; }
            Event::UserEvent(HostEvent::External(value)) => {
                if let Ok(url) = ipc::external_url(&value) { let _ = crate::platform::open(std::ffi::OsStr::new(url.as_str())); }
            }
            Event::UserEvent(HostEvent::PageLoaded(url)) => {
                // Pairing redirects to the server's actual frontend. A failed pairing page
                // must not be mistaken for a loaded application.
                if matches!(frontend, FrontendState::Loading(_)) && same_origin(&url, &origin) && !url.contains("/auth/connect/") {
                    frontend = FrontendState::Loaded;
                }
            }
            Event::UserEvent(HostEvent::Ipc { raw, origin: source }) => {
                let request = ipc::parse(&raw);
                match request {
                    Ok(request) => {
                        let id = request.id.clone();
                        let result = if same_origin(&source, &origin) && request.token == token {
                            let is_restart = matches!(request.method, Method::Restart);
                            let result = handle(request, &paths, &window);
                            if is_restart && result.is_ok() { restart = true; }
                            result
                        } else { Err(anyhow::anyhow!("Untrusted IPC origin or capability")) };
                        let _ = resolve(&webview, Response::from_result(id, result));
                        if restart { stop.store(true, Ordering::Release); *control_flow = ControlFlow::Exit; }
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
    });
    stop.store(true, Ordering::Release);
    worker
        .join()
        .map_err(|_| anyhow::anyhow!("Engine supervisor panicked"))?;
    drop(webview);
    drop(web_context);
    drop(window);
    if restart {
        let exe = std::env::current_exe()?;
        std::process::Command::new(exe)
            .spawn()
            .context("Restart CatHorizon")?;
    }
    Ok(())
}

fn prepare_startup<T: Send>(
    stop: &AtomicBool,
    verify: impl FnOnce() -> Result<T> + Send,
    network: impl FnOnce(&AtomicBool) -> Result<()>,
) -> Result<T> {
    ensure!(!stop.load(Ordering::Acquire), "Inicialização cancelada.");
    thread::scope(|scope| {
        let verification = scope.spawn(move || {
            let result = verify();
            if result.is_err() {
                stop.store(true, Ordering::Release);
            }
            result
        });
        let network = network(stop);
        let engine = verification
            .join()
            .map_err(|_| anyhow::anyhow!("Engine verification panicked"))??;
        network?;
        ensure!(!stop.load(Ordering::Acquire), "Inicialização cancelada.");
        Ok(engine)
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
    fn verification_and_network_overlap_but_both_must_finish() {
        let stop = AtomicBool::new(false);
        let (started_tx, started_rx) = mpsc::channel();
        let (release_tx, release_rx) = mpsc::channel();
        let result = prepare_startup(
            &stop,
            move || {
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
            || {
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
            || Ok("verified"),
            |_| anyhow::bail!("fixture WARP failure"),
        );
        assert!(result
            .unwrap_err()
            .to_string()
            .contains("fixture WARP failure"));
        let result = prepare_startup(
            &stop,
            || Ok("verified"),
            |cancel| {
                cancel.store(true, Ordering::Release);
                Ok(())
            },
        );
        assert!(result.is_err());
        let result = prepare_startup::<()>(
            &stop,
            || panic!("must not verify"),
            |_| panic!("must not prepare"),
        );
        assert!(result.is_err());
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

fn handle(request: Request, paths: &AppPaths, window: &Window) -> Result<Value> {
    match request.method {
        Method::OpenExternal => {
            let argument: ipc::UrlArgument = serde_json::from_value(request.params)?;
            let url = ipc::external_url(&argument.url)?;
            crate::platform::open(std::ffi::OsStr::new(url.as_str()))?;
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
            use std::io::Write;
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
        Method::Restart => {
            ipc::no_arguments(request.params)?;
            Ok(json!({"ok":true}))
        }
    }
}
