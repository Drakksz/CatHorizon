use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct InstallRequest {
    pub cmd: String,
    pub install_warp: bool,
    pub connect_warp: bool,
    pub enable_tor_auto: bool,
    pub desktop_shortcut: bool,
    pub add_path: bool,
    pub install_dir: PathBuf,
}

impl InstallRequest {
    pub fn parse(message: &str) -> Result<Self, String> {
        if message.len() > 16_384 {
            return Err("Mensagem IPC muito longa.".into());
        }
        let request: Self =
            serde_json::from_str(message).map_err(|e| format!("IPC inválido: {e}"))?;
        if request.cmd != "install" {
            return Err("Comando IPC desconhecido.".into());
        }
        if request.install_dir.as_os_str().is_empty() {
            return Err("Destino vazio.".into());
        }
        Ok(request)
    }

    pub fn needs_network_consent(&self) -> bool {
        self.install_warp || self.connect_warp || self.enable_tor_auto
    }
}

pub fn escape_html(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

pub fn render_html(template: &str, destination: &str) -> Result<String, String> {
    let version = option_env!("CATHORIZON_PACKAGE_VERSION").unwrap_or(env!("CARGO_PKG_VERSION"));
    let template = template.replace("%PACKAGE_VERSION%", &escape_html(version));
    let initializer = "let selectedInstallDir = \"%INSTALL_DIR%\";";
    if template.matches(initializer).count() != 1 {
        return Err("Inicializador de destino no HTML ausente ou ambíguo.".into());
    }
    let path_json = serde_json::to_string(destination)
        .map_err(|e| e.to_string())?
        .replace('<', "\\u003c")
        .replace('>', "\\u003e")
        .replace('&', "\\u0026");
    let (before, after) = template
        .split_once(initializer)
        .ok_or("Inicializador de destino ausente")?;
    let escaped = escape_html(destination);
    Ok(format!(
        "{}let selectedInstallDir = {path_json};{}",
        before.replace("%INSTALL_DIR%", &escaped),
        after.replace("%INSTALL_DIR%", &escaped)
    ))
}

pub fn callback(name: &str, arguments: &[serde_json::Value]) -> String {
    // Os nomes são constantes internas; somente os argumentos atravessam JSON.
    let args = arguments
        .iter()
        .map(|v| serde_json::to_string(v).expect("JSON Value"))
        .collect::<Vec<_>>()
        .join(",");
    format!("window.{name}({args});")
}
