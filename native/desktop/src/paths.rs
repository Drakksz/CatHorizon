use anyhow::{bail, Context, Result};
use std::path::{Path, PathBuf};

#[derive(Clone, Debug)]
pub struct AppPaths {
    pub root: PathBuf,
    pub config: PathBuf,
    pub data: PathBuf,
    pub state: PathBuf,
    pub cache: PathBuf,
    pub webview: PathBuf,
    pub engine: PathBuf,
}

impl AppPaths {
    pub fn discover() -> Result<Self> {
        let local = std::env::var_os("LOCALAPPDATA").context("LOCALAPPDATA is not set")?;
        Ok(Self::under(Path::new(&local).join("CatHorizon")))
    }

    pub fn under(root: PathBuf) -> Self {
        Self {
            config: root.join("config"),
            data: root.join("data"),
            state: root.join("state"),
            cache: root.join("cache"),
            webview: root.join("webview2"),
            engine: root.join("engine"),
            root,
        }
    }

    pub fn create(&self) -> Result<()> {
        for path in [
            &self.root,
            &self.config,
            &self.data,
            &self.state,
            &self.cache,
            &self.webview,
        ] {
            reject_links(path)?;
            std::fs::create_dir_all(path).with_context(|| format!("Create {}", path.display()))?;
            reject_links(path)?;
        }
        Ok(())
    }
}

/// Reject symlinks and all Windows reparse points, including ancestor junctions.
pub fn reject_links(path: &Path) -> Result<()> {
    let mut current = PathBuf::new();
    for component in path.components() {
        current.push(component);
        if matches!(component, std::path::Component::Prefix(_)) {
            continue;
        }
        match std::fs::symlink_metadata(&current) {
            Ok(metadata) => {
                let mut linked = metadata.file_type().is_symlink();
                #[cfg(windows)]
                {
                    use std::os::windows::fs::MetadataExt;
                    linked |= metadata.file_attributes() & 0x400 != 0;
                }
                if linked {
                    bail!("Symlink/reparse point refused: {}", current.display());
                }
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(error) => {
                return Err(error).with_context(|| format!("Inspect {}", current.display()))
            }
        }
    }
    Ok(())
}

pub fn local_existing_path(value: &str) -> Result<PathBuf> {
    anyhow::ensure!(
        !value.contains('\0') && value.len() <= 32700,
        "Invalid path"
    );
    anyhow::ensure!(
        !value.starts_with(r"\\") && !value.starts_with("//"),
        "Network/device paths are not supported"
    );
    anyhow::ensure!(
        !value.chars().skip(2).any(|c| c == ':'),
        "Alternate data streams are not supported"
    );
    anyhow::ensure!(
        value
            .split(['/', '\\'])
            .all(|part| !part.ends_with(['.', ' '])),
        "Ambiguous Windows filename refused"
    );
    let path = PathBuf::from(value);
    anyhow::ensure!(path.is_absolute(), "An absolute local path is required");
    reject_links(&path)?;
    anyhow::ensure!(path.exists(), "Path does not exist");
    Ok(path)
}

pub fn local_existing_directory(value: &str) -> Result<PathBuf> {
    let path = local_existing_path(value)?;
    anyhow::ensure!(path.is_dir(), "O caminho indicado precisa ser uma pasta.");
    Ok(path)
}
