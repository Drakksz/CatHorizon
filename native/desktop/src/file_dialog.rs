use anyhow::{ensure, Context, Result};
use std::{
    io::Write,
    path::{Path, PathBuf},
};

/// V5 session exports pass a filename, while callers may also supply an absolute path.
/// A relative hint never chooses a directory or authorizes a write.
pub fn default_path(value: &str) -> Result<PathBuf> {
    ensure!(
        !value.is_empty() && value.len() <= 32700 && !value.contains('\0'),
        "Invalid default path"
    );
    let path = PathBuf::from(value);
    if !path.is_absolute() {
        let filename = crate::manifest::relative_path(value)?;
        ensure!(
            filename.components().count() == 1,
            "Relative dialog default must be a filename"
        );
        return Ok(filename);
    }
    ensure!(
        !value.starts_with(r"\\") && !value.starts_with("//"),
        "Dialog default path must be local"
    );
    ensure!(
        !value.get(2..).is_some_and(|tail| tail.contains(':')),
        "Alternate data streams are not supported"
    );
    crate::paths::reject_links(&path)?;
    Ok(path)
}

/// Commit only the destination returned by the native save dialog. Cancellation is false;
/// success is true only after the actual UTF-8 write and atomic replacement complete.
pub fn save_selected(path: Option<&Path>, content: &str) -> Result<bool> {
    let Some(path) = path else {
        return Ok(false);
    };
    ensure!(
        content.len() <= 8 * 1024 * 1024,
        "Save requires UTF-8 content up to 8 MiB"
    );
    crate::paths::reject_links(path)?;
    let parent = path.parent().context("Save file has no parent")?;
    let mut staged = tempfile::NamedTempFile::new_in(parent)?;
    staged.write_all(content.as_bytes())?;
    staged.as_file().sync_all()?;
    crate::paths::reject_links(path)?;
    staged.persist(path).context("Save selected file")?;
    Ok(true)
}
