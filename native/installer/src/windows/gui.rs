use super::{check_optional_modules, default_destination, install, launch, validate_destination};
use crate::{
    package,
    protocol::{callback, render_html, InstallRequest},
};
use serde_json::json;
use std::{
    io::Write,
    path::{Path, PathBuf},
    thread,
};
use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    window::{Icon, WindowBuilder},
};
use wry::{WebContext, WebView, WebViewBuilder};

const DOCUMENT_URL: &str = "cathorizon-installer://localhost/index.html";
const WINDOWS_DOCUMENT_URL: &str = "http://cathorizon-installer.localhost/index.html";

fn local_document(url: &str) -> bool {
    url == DOCUMENT_URL || url == WINDOWS_DOCUMENT_URL
}

fn local_favicon(url: &str) -> bool {
    url == "cathorizon-installer://localhost/favicon.ico"
        || url == "http://cathorizon-installer.localhost/favicon.ico"
}

fn trace_navigation(path: &Path, event: &str, url: &str, allowed: bool) {
    // Só registra URLs fixas conhecidas; URLs externas podem conter dados pessoais.
    let safe_url = if local_document(url) || local_favicon(url) || url == "about:blank" {
        url
    } else {
        "[external-or-unknown-redacted]"
    };
    if let Ok(mut file) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
    {
        let _ = writeln!(
            file,
            "{}",
            json!({"event":event,"url":safe_url,"allowed":allowed})
        );
    }
}

enum UiEvent {
    Ipc(String),
    Progress(u8, String),
    Finished(Result<PathBuf, String>),
}

fn show_error(view: &WebView, error: &str, reopen_options: bool) {
    // A recuperação do backend reabre as opções quando a instalação ainda não terminou;
    // o HTML extraído continua intacto.
    let reset = if reopen_options {
        "(()=>{const box=document.getElementById('progressBox');if(box)box.classList.remove('active');const pane=document.getElementById('optionsPane');if(pane)pane.style.display='';})();"
    } else {
        "(()=>{const box=document.getElementById('progressBox');if(box)box.classList.remove('active');})();"
    };
    let _ = view.evaluate_script(&format!(
        "{reset}{}",
        callback("__onError", &[json!(error)])
    ));
}

pub fn run(payload: &'static [u8], digest: &str) -> Result<(), String> {
    if package::sha256(payload) != digest {
        return Err("Payload embutido corrompido (SHA-256).".into());
    }
    let manifest = package::validate(payload)?;
    let version = wry::webview_version().map_err(|e| format!("Microsoft Edge WebView2 Runtime não foi encontrado ou não inicializa: {e}. Instale o Evergreen Runtime oficial em https://developer.microsoft.com/microsoft-edge/webview2/ e tente novamente. O produto não foi instalado."))?;
    if version.is_empty() || version == "0.0.0.0" {
        return Err("Microsoft Edge WebView2 Runtime ausente. Instale o Evergreen Runtime oficial antes de continuar.".into());
    }
    let destination = default_destination()?;
    let html = render_html(
        include_str!("../../ui/index.html"),
        &destination.to_string_lossy(),
    )?;
    let event_loop = EventLoopBuilder::<UiEvent>::with_user_event().build();
    let window_icon = Icon::from_rgba(include_bytes!("../../ui/window-icon.rgba").to_vec(), 32, 32)
        .map_err(|e| format!("Ícone CatHorizon da janela inválido: {e}"))?;
    let window = WindowBuilder::new()
        .with_title("CatHorizon — Instalação")
        .with_inner_size(LogicalSize::new(880.0, 610.0))
        .with_window_icon(Some(window_icon))
        .with_resizable(false)
        .with_decorations(false)
        .with_visible(false)
        .build(&event_loop)
        .map_err(|e| e.to_string())?;
    let user_data = super::profile_root()?.join("installer-webview");
    std::fs::create_dir_all(&user_data).map_err(|e| e.to_string())?;
    let navigation_log = user_data.join("navigation.jsonl");
    let request_log = navigation_log.clone();
    let load_log = navigation_log.clone();
    let mut context = WebContext::new(Some(user_data));
    let ipc = event_loop.create_proxy();
    let view = WebViewBuilder::with_web_context(&mut context)
        .with_initialization_script("window.ipc=Object.freeze({postMessage:function(message){window.chrome.webview.postMessage(String(message));}});")
        // O documento recuperado permanece intacto e é servido somente por este handler local.
        .with_custom_protocol("cathorizon-installer".into(), move |_, request| {
            let url = request.uri().to_string();
            let document = local_document(&url);
            let favicon = local_favicon(&url);
            let allowed = (document || favicon) && request.method() == "GET";
            trace_navigation(&request_log, "document_request", &url, allowed);
            wry::http::Response::builder().status(if allowed { 200 } else { 403 })
                .header("Content-Type", if favicon { "image/x-icon" } else { "text/html; charset=utf-8" })
                .header("Cache-Control", "no-store")
                .body(std::borrow::Cow::Owned(if allowed && document { html.as_bytes().to_vec() }
                    else if allowed && favicon { include_bytes!("../../../../assets/cathorizon.ico").to_vec() }
                    else { Vec::new() })).expect("Resposta HTML local")
        })
        .with_url(DOCUMENT_URL).with_background_color((0, 0, 0, 255))
        .with_navigation_handler(move |url| {
            let allowed = local_document(&url);
            trace_navigation(&navigation_log, "navigation_starting", &url, allowed);
            allowed
        })
        .with_on_page_load_handler(move |event, url| {
            trace_navigation(&load_log, match event { wry::PageLoadEvent::Started => "load_started", wry::PageLoadEvent::Finished => "load_finished" }, &url, local_document(&url));
        })
        .with_new_window_req_handler(|_| false)
        .with_ipc_handler(move |request| { let _ = ipc.send_event(UiEvent::Ipc(request.body().to_owned())); })
        .build(&window).map_err(|e| format!("Não foi possível abrir a interface WebView2: {e}"))?;
    let worker = event_loop.create_proxy();
    let mut busy = false;
    let mut installed: Option<PathBuf> = None;
    let mut last_progress = 0;
    window.set_visible(true);
    event_loop.run(move |event, _, flow| {
        *flow = ControlFlow::Wait;
        match event {
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } if !busy => *flow = ControlFlow::Exit,
            Event::UserEvent(UiEvent::Ipc(message)) => match message.as_str() {
                "drag" => { let _ = window.drag_window(); }
                "minimize" => window.set_minimized(true),
                "close" if !busy => *flow = ControlFlow::Exit,
                "close" => { let _ = view.evaluate_script(&callback("__onProgress", &[json!(last_progress), json!("Instalação em andamento. Cancele o MSI na janela do Windows, se necessário.")])); }
                "pick_dir" if !busy && installed.is_none() => {
                    if let Some(selected) = rfd::FileDialog::new().set_title("Instalar CatHorizon em…").set_directory(&destination).pick_folder() {
                        let _ = view.evaluate_script(&callback("__onDirPicked", &[json!(selected.to_string_lossy())]));
                    }
                }
                "launch" if installed.is_some() && !busy => {
                    match launch(installed.as_ref().unwrap()) {
                        Ok(()) => {
                            let _ = view.evaluate_script("(()=>{const b=document.getElementById('launchBtn');if(b)b.disabled=true;})();");
                            *flow = ControlFlow::Exit;
                        }
                        Err(e) => show_error(&view, &e, false),
                    }
                }
                _ if message.starts_with('{') && !busy && installed.is_none() => {
                    let request = InstallRequest::parse(&message).and_then(|request| {
                        validate_destination(&request.install_dir)?;
                        check_optional_modules(&request, &manifest)?;
                        Ok(request)
                    });
                    match request {
                        Err(e) => show_error(&view, &e, true),
                        Ok(request) => {
                            busy = true;
                            last_progress = 0;
                            let _ = view.evaluate_script("document.getElementById('errMsg').style.display='none';");
                            let events = worker.clone();
                            thread::spawn(move || {
                                let progress_events = events.clone();
                                let result = std::panic::catch_unwind(|| install(payload, request, |percent, message| {
                                    let _ = progress_events.send_event(UiEvent::Progress(percent, message.to_owned()));
                                })).unwrap_or_else(|_| Err("Instalação interrompida por erro interno; nenhum sucesso foi informado.".into()));
                                let _ = events.send_event(UiEvent::Finished(result));
                            });
                        }
                    }
                }
                _ => {}
            },
            Event::UserEvent(UiEvent::Progress(percent, message)) => {
                last_progress = percent.clamp(last_progress, 100);
                let _ = view.evaluate_script(&callback("__onProgress", &[json!(last_progress), json!(message)]));
            }
            Event::UserEvent(UiEvent::Finished(result)) => {
                busy = false;
                match result {
                    Ok(path) => { installed = Some(path); let _ = view.evaluate_script(&callback("__onDone", &[])); }
                    Err(e) => show_error(&view, &e, true),
                }
            }
            _ => {}
        }
    });
}

#[cfg(test)]
mod tests {
    #[test]
    fn document_navigation_accepts_only_the_exact_internal_document() {
        assert!(super::local_document(super::DOCUMENT_URL));
        assert!(super::local_document(super::WINDOWS_DOCUMENT_URL));
        for url in [
            "about:blank",
            "data:text/html,external",
            "https://example.invalid/",
            "http://cathorizon-installer.localhost/index.html?other",
            "http://cathorizon-installer.localhost.evil/index.html",
            "http://cathorizon-installer.localhost/favicon.ico",
        ] {
            assert!(!super::local_document(url), "{url}");
        }
    }
}
