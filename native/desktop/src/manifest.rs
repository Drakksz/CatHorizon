use crate::paths::reject_links;
use anyhow::{bail, ensure, Context, Result};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::HashSet,
    fs::{self, File},
    io::{Read, Write},
    path::{Path, PathBuf},
    sync::atomic::{AtomicBool, Ordering},
};

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Manifest {
    pub schema_version: u32,
    pub algorithm: String,
    pub files: Vec<ManifestFile>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ManifestFile {
    pub path: String,
    pub size: u64,
    pub sha256: String,
}

/// Accept both separators, while enforcing Windows filename rules on every platform.
pub fn relative_path(value: &str) -> Result<PathBuf> {
    ensure!(
        !value.is_empty() && value.len() < 240 && !value.contains(['\0', ':']),
        "Invalid manifest path"
    );
    let normalized = value.replace('\\', "/");
    let mut result = PathBuf::new();
    for part in normalized.split('/') {
        ensure!(
            !part.is_empty() && part != "." && part != "..",
            "Path traversal/absolute path refused"
        );
        ensure!(
            !part.ends_with(['.', ' ']) && !part.chars().any(|c| c < ' ' || "<>\"|?*".contains(c)),
            "Invalid Windows filename"
        );
        let stem = part.split('.').next().unwrap_or("").to_ascii_uppercase();
        ensure!(
            !["CON", "PRN", "AUX", "NUL", "CONIN$", "CONOUT$"].contains(&stem.as_str())
                && !(stem.len() == 4
                    && (stem.starts_with("COM") || stem.starts_with("LPT"))
                    && stem.as_bytes()[3].is_ascii_digit()),
            "Windows device name refused"
        );
        result.push(part);
    }
    Ok(result)
}

impl Manifest {
    pub fn read(root: &Path) -> Result<Self> {
        let path = root.join("manifest.json");
        reject_links(&path)?;
        let mut bytes = Vec::new();
        File::open(&path)
            .with_context(|| format!("Engine manifest missing: {}", path.display()))?
            .take(4 * 1024 * 1024 + 1)
            .read_to_end(&mut bytes)?;
        ensure!(bytes.len() <= 4 * 1024 * 1024, "Manifest too large");
        let manifest: Self =
            serde_json::from_slice(&bytes).context("Invalid engine manifest JSON")?;
        manifest.validate()?;
        Ok(manifest)
    }

    pub fn validate(&self) -> Result<()> {
        ensure!(
            self.schema_version == 1 && self.algorithm == "sha256",
            "Unsupported engine manifest schema/algorithm"
        );
        ensure!(
            !self.files.is_empty() && self.files.len() <= 20000,
            "Invalid file count"
        );
        let mut paths = HashSet::new();
        let mut total = 0u64;
        for item in &self.files {
            let path = relative_path(&item.path)?;
            let key = path.to_string_lossy().replace('\\', "/").to_lowercase();
            ensure!(
                key != "manifest.json" && paths.insert(key),
                "Duplicate/reserved manifest path"
            );
            ensure!(
                item.sha256.len() == 64 && item.sha256.bytes().all(|c| c.is_ascii_hexdigit()),
                "Invalid SHA-256"
            );
            total = total
                .checked_add(item.size)
                .context("Manifest size overflow")?;
            ensure!(
                total <= 8 * 1024 * 1024 * 1024,
                "Engine package exceeds 8 GiB"
            );
        }
        ensure!(
            paths.contains("opencode-cli.exe"),
            "Manifest must include opencode-cli.exe"
        );
        for key in &paths {
            let mut parent = key.as_str();
            while let Some((prefix, _)) = parent.rsplit_once('/') {
                ensure!(
                    !paths.contains(prefix),
                    "File/directory collision in manifest"
                );
                parent = prefix;
            }
        }
        Ok(())
    }

    pub fn verify(&self, root: &Path) -> Result<()> {
        self.verify_cancellable(root, &AtomicBool::new(false))
    }

    pub fn verify_cancellable(&self, root: &Path, cancel: &AtomicBool) -> Result<()> {
        ensure!(!cancel.load(Ordering::Acquire), "Inicialização cancelada.");
        self.validate()?;
        reject_links(root)?;
        for item in &self.files {
            ensure!(!cancel.load(Ordering::Acquire), "Inicialização cancelada.");
            verify_file_cancellable(&root.join(relative_path(&item.path)?), item, cancel)?;
        }
        Ok(())
    }
}

pub fn digest(path: &Path) -> Result<(u64, String)> {
    digest_cancellable(path, &AtomicBool::new(false))
}

pub fn digest_cancellable(path: &Path, cancel: &AtomicBool) -> Result<(u64, String)> {
    ensure!(!cancel.load(Ordering::Acquire), "Inicialização cancelada.");
    let mut file = File::open(path)?;
    let mut hash = Sha256::new();
    let mut count = 0u64;
    let mut buffer = [0u8; 65536];
    loop {
        ensure!(!cancel.load(Ordering::Acquire), "Inicialização cancelada.");
        let read = file.read(&mut buffer)?;
        if read == 0 {
            break;
        }
        count += read as u64;
        hash.update(&buffer[..read]);
    }
    Ok((count, format!("{:x}", hash.finalize())))
}

fn verify_file(path: &Path, entry: &ManifestFile) -> Result<()> {
    verify_file_cancellable(path, entry, &AtomicBool::new(false))
}

fn verify_file_cancellable(path: &Path, entry: &ManifestFile, cancel: &AtomicBool) -> Result<()> {
    ensure!(!cancel.load(Ordering::Acquire), "Inicialização cancelada.");
    reject_links(path)?;
    let metadata =
        fs::metadata(path).with_context(|| format!("Engine file missing: {}", entry.path))?;
    ensure!(
        metadata.is_file() && metadata.len() == entry.size,
        "Engine size mismatch: {}",
        entry.path
    );
    let (size, hash) = digest_cancellable(path, cancel)?;
    ensure!(
        size == entry.size && hash.eq_ignore_ascii_case(&entry.sha256),
        "Engine SHA-256 mismatch: {}",
        entry.path
    );
    Ok(())
}

#[derive(Debug, Serialize)]
pub struct Extraction {
    pub engine: PathBuf,
    pub files: usize,
    pub previous_engine: Option<PathBuf>,
}

/// Stage only listed files and verify them again before replacing the engine directory.
/// A previous installation is retained as a uniquely named backup, never recursively deleted.
pub fn extract(package_engine: &Path, destination: &Path) -> Result<Extraction> {
    ensure!(
        destination.is_absolute(),
        "Engine destination must be absolute"
    );
    reject_links(destination)?;
    let manifest = Manifest::read(package_engine)?;
    manifest.verify(package_engine)?;
    let parent = destination
        .parent()
        .context("Engine destination has no parent")?;
    reject_links(parent)?;
    fs::create_dir_all(parent)?;
    let staging = tempfile::Builder::new()
        .prefix(".engine-stage-")
        .tempdir_in(parent)?;
    for entry in &manifest.files {
        let relative = relative_path(&entry.path)?;
        let source = package_engine.join(&relative);
        let target = staging.path().join(&relative);
        reject_links(&source)?;
        fs::create_dir_all(target.parent().context("File has no parent")?)?;
        let mut input = File::open(&source)?.take(entry.size + 1);
        let mut output = File::options().write(true).create_new(true).open(&target)?;
        let copied = std::io::copy(&mut input, &mut output)?;
        output.flush()?;
        output.sync_all()?;
        ensure!(copied == entry.size, "Engine changed during extraction");
        verify_file(&target, entry)?;
    }
    let mut output = File::options()
        .write(true)
        .create_new(true)
        .open(staging.path().join("manifest.json"))?;
    output.write_all(&serde_json::to_vec_pretty(&manifest)?)?;
    output.sync_all()?;
    drop(output);
    manifest.verify(staging.path())?;
    reject_links(destination)?;
    let previous = if destination.exists() {
        ensure!(destination.is_dir(), "Existing engine is not a directory");
        let backup = parent.join(format!(".engine-backup-{}", crate::random_hex(12)?));
        fs::rename(destination, &backup)
            .context("Cannot preserve previous engine; it may be running")?;
        Some(backup)
    } else {
        None
    };
    if let Err(error) = fs::rename(staging.path(), destination) {
        if let Some(ref old) = previous {
            if let Err(rollback) = fs::rename(old, destination) {
                bail!("Install failed: {error}; rollback failed: {rollback}; previous engine retained at {}", old.display());
            }
        }
        return Err(error).context("Install engine directory");
    }
    Ok(Extraction {
        engine: destination.join("opencode-cli.exe"),
        files: manifest.files.len(),
        previous_engine: previous,
    })
}

pub fn locate(local: &Path, adjacent: &Path) -> Result<PathBuf> {
    locate_cancellable(local, adjacent, &AtomicBool::new(false))
}

pub fn locate_cancellable(local: &Path, adjacent: &Path, cancel: &AtomicBool) -> Result<PathBuf> {
    ensure!(!cancel.load(Ordering::Acquire), "Inicialização cancelada.");
    for directory in [local, adjacent] {
        ensure!(!cancel.load(Ordering::Acquire), "Inicialização cancelada.");
        if directory.exists() {
            let manifest = Manifest::read(directory)?;
            manifest.verify_cancellable(directory, cancel)?;
            return Ok(directory.join("opencode-cli.exe"));
        }
    }
    bail!("CatHorizon engine absent. Expected {} or {}. Install the rebuilt engine package or use --extract-engine.", local.display(), adjacent.display())
}
