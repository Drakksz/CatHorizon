use anyhow::{ensure, Context, Result};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use url::Url;

pub const MAX_IPC_BYTES: usize = 12 * 1024 * 1024;

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    pub id: String,
    pub method: Method,
    #[serde(default = "empty_object")]
    pub params: Value,
    #[serde(default)]
    pub token: String,
}

fn empty_object() -> Value {
    serde_json::json!({})
}

#[derive(Debug, Clone, Copy, Deserialize)]
pub enum Method {
    #[serde(rename = "pickDirectory")]
    PickDirectory,
    #[serde(rename = "pickFiles")]
    PickFiles,
    #[serde(rename = "saveFile")]
    SaveFile,
    #[serde(rename = "openPath")]
    OpenPath,
    #[serde(rename = "openDirectory")]
    OpenDirectory,
    #[serde(rename = "revealPath")]
    RevealPath,
    #[serde(rename = "openExternal")]
    OpenExternal,
    #[serde(rename = "minimize")]
    Minimize,
    #[serde(rename = "quit")]
    Quit,
    #[serde(rename = "restart")]
    Restart,
    #[serde(rename = "workspaceGet")]
    WorkspaceGet,
    #[serde(rename = "workspaceSet")]
    WorkspaceSet,
    #[serde(rename = "themeGet")]
    ThemeGet,
    #[serde(rename = "themeSet")]
    ThemeSet,
    #[serde(rename = "confirmDialog")]
    ConfirmDialog,
    #[serde(rename = "toggleFullscreen")]
    ToggleFullscreen,
    #[serde(rename = "launchVerifiedInstaller")]
    LaunchVerifiedInstaller,
}

#[derive(Debug, Default, Deserialize)]
#[serde(default, deny_unknown_fields, rename_all = "camelCase")]
pub struct DialogOptions {
    pub title: Option<String>,
    pub default_path: Option<String>,
    pub multiple: bool,
    pub extensions: Vec<String>,
    pub filters: Vec<Filter>,
    pub content: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Filter {
    pub name: String,
    pub extensions: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PathArgument {
    pub path: String,
}
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct UrlArgument {
    pub url: String,
}
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ThemeArgument {
    pub id: String,
}
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ConfirmArgument {
    pub title: String,
    pub message: String,
}
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct VerifiedInstallerArgument {
    pub version: String,
}

#[derive(Debug, Serialize)]
pub struct Response {
    pub id: String,
    pub ok: bool,
    pub result: Value,
    pub error: Option<String>,
}

impl Response {
    pub fn from_result(id: String, result: Result<Value>) -> Self {
        match result {
            Ok(result) => Self {
                id,
                ok: true,
                result,
                error: None,
            },
            Err(error) => Self {
                id,
                ok: false,
                result: Value::Null,
                error: Some(format!("{error:#}")),
            },
        }
    }
}

pub fn parse(raw: &str) -> Result<Request> {
    ensure!(raw.len() <= MAX_IPC_BYTES, "IPC request too large");
    let request: Request =
        serde_json::from_str(raw).context("Invalid native IPC request/method")?;
    ensure!(
        !request.id.is_empty()
            && request.id.len() <= 128
            && request
                .id
                .bytes()
                .all(|c| c.is_ascii_alphanumeric() || b"_-".contains(&c)),
        "Invalid request id"
    );
    ensure!(request.params.is_object(), "IPC params must be an object");
    Ok(request)
}

pub fn no_arguments(params: Value) -> Result<()> {
    ensure!(
        params.as_object().is_some_and(|object| object.is_empty()),
        "This method accepts no arguments"
    );
    Ok(())
}

pub fn external_url(value: &str) -> Result<Url> {
    ensure!(
        value.len() <= 8192 && !value.chars().any(char::is_control),
        "Invalid external URL"
    );
    let url = Url::parse(value)?;
    ensure!(
        ["http", "https", "mailto"].contains(&url.scheme()),
        "Only http, https and mailto are supported"
    );
    ensure!(
        url.username().is_empty() && url.password().is_none(),
        "URL credentials are not supported"
    );
    if url.scheme() != "mailto" {
        ensure!(url.host_str().is_some(), "URL must have a host");
    }
    Ok(url)
}

pub fn theme_id(value: &str) -> Result<()> {
    ensure!(
        !value.is_empty()
            && value.len() <= 128
            && value
                .bytes()
                .all(|c| c.is_ascii_alphanumeric() || b"-_.".contains(&c)),
        "Invalid theme id"
    );
    Ok(())
}

/// Strict semver validation matching `^[0-9]+\.[0-9]+\.[0-9]+([.-][A-Za-z0-9]+)?$`.
pub fn update_version(value: &str) -> Result<()> {
    ensure!(
        !value.is_empty() && value.len() <= 64 && value.is_ascii(),
        "Invalid update version"
    );
    let bytes = value.as_bytes();
    let mut index = 0usize;
    for part in 0..3 {
        let start = index;
        while index < bytes.len() && bytes[index].is_ascii_digit() {
            index += 1;
        }
        ensure!(index > start, "Invalid update version");
        if part < 2 {
            ensure!(
                index < bytes.len() && bytes[index] == b'.',
                "Invalid update version"
            );
            index += 1;
        }
    }
    if index < bytes.len() {
        ensure!(
            bytes[index] == b'.' || bytes[index] == b'-',
            "Invalid update version"
        );
        index += 1;
        let suffix_start = index;
        while index < bytes.len() && bytes[index].is_ascii_alphanumeric() {
            index += 1;
        }
        ensure!(
            index > suffix_start && index == bytes.len(),
            "Invalid update version"
        );
    }
    Ok(())
}

impl DialogOptions {
    pub fn validate(&self, save: bool) -> Result<()> {
        ensure!(
            self.title
                .as_ref()
                .is_none_or(|s| s.len() <= 512 && !s.contains('\0')),
            "Invalid dialog title"
        );
        if let Some(ref value) = self.default_path {
            crate::file_dialog::default_path(value)?;
        }
        validate_extensions(&self.extensions)?;
        ensure!(self.filters.len() <= 32, "Too many filters");
        for filter in &self.filters {
            ensure!(
                !filter.name.is_empty() && filter.name.len() <= 128 && !filter.name.contains('\0'),
                "Invalid filter name"
            );
            ensure!(
                !filter.extensions.is_empty() && filter.extensions.len() <= 32,
                "Invalid extension filter"
            );
            validate_extensions(&filter.extensions)?;
        }
        if save {
            ensure!(!self.multiple, "Save accepts one file");
            ensure!(
                self.content
                    .as_ref()
                    .is_some_and(|s| s.len() <= 8 * 1024 * 1024),
                "Save requires UTF-8 content up to 8 MiB"
            );
        } else {
            ensure!(self.content.is_none(), "Picker does not accept content");
        }
        Ok(())
    }
}

fn validate_extensions(extensions: &[String]) -> Result<()> {
    ensure!(extensions.len() <= 32, "Too many extension filters");
    ensure!(
        extensions.iter().all(|s| !s.is_empty()
            && s.len() <= 32
            && (s == "*" || s.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-'))),
        "Invalid extension"
    );
    Ok(())
}
