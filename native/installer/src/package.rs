use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeMap, BTreeSet},
    fs,
    io::{self, Cursor, Read, Write},
    path::{Path, PathBuf},
};

pub const ROOT_MANIFEST: &str = "package-manifest.json";
const MAX_MANIFEST: u64 = 4 * 1024 * 1024;
const MAX_PACKAGE: u64 = 16 * 1024 * 1024 * 1024;

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Manifest {
    pub schema_version: u32,
    pub algorithm: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub version: String,
    pub files: Vec<Entry>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Entry {
    pub path: String,
    pub size: u64,
    pub sha256: String,
}

pub fn sha256(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

pub fn relative_path(name: &str) -> Result<PathBuf, String> {
    if name.is_empty() || name.contains('\\') || name.starts_with('/') || name.len() > 2048 {
        return Err(format!("Caminho de pacote inválido: {name:?}"));
    }
    for segment in name.split('/') {
        let stem = segment.split('.').next().unwrap_or("").to_ascii_uppercase();
        let reserved = matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL" | "CLOCK$")
            || ((stem.starts_with("COM") || stem.starts_with("LPT"))
                && stem.len() == 4
                && matches!(stem.as_bytes()[3], b'1'..=b'9'));
        if segment.is_empty()
            || segment == "."
            || segment == ".."
            || reserved
            || segment.ends_with([' ', '.'])
            || segment
                .chars()
                .any(|c| c.is_control() || "<>:\"|?*".contains(c))
        {
            return Err(format!("Caminho de pacote inválido: {name:?}"));
        }
    }
    Ok(name.split('/').collect())
}

fn parse_manifest(bytes: &[u8], root: bool) -> Result<Manifest, String> {
    let manifest: Manifest =
        serde_json::from_slice(bytes).map_err(|e| format!("Manifesto inválido: {e}"))?;
    if manifest.schema_version != 1
        || manifest.algorithm != "sha256"
        || (root && (manifest.name != "CatHorizon" || manifest.version.is_empty()))
        || manifest.version.len() > 128
        || manifest.version.chars().any(char::is_control)
        || manifest.files.is_empty()
        || manifest.files.len() > 100_000
    {
        return Err(
            "Manifesto exige schema_version=1, algorithm=sha256, nome, versão e arquivos reais."
                .into(),
        );
    }
    let mut paths = BTreeSet::new();
    for entry in &manifest.files {
        relative_path(&entry.path)?;
        if !paths.insert(entry.path.to_ascii_lowercase())
            || entry.size > MAX_PACKAGE
            || entry.sha256.len() != 64
            || !entry.sha256.bytes().all(|c| c.is_ascii_hexdigit())
        {
            return Err(format!(
                "Entrada inválida ou duplicada no manifesto: {}",
                entry.path
            ));
        }
    }
    Ok(manifest)
}

fn read_small<R: Read + io::Seek>(
    archive: &mut zip::ZipArchive<R>,
    name: &str,
) -> Result<Vec<u8>, String> {
    let mut entry = archive
        .by_name(name)
        .map_err(|_| format!("Arquivo obrigatório ausente: {name}"))?;
    if entry.size() > MAX_MANIFEST {
        return Err(format!("Manifesto muito grande: {name}"));
    }
    let mut bytes = Vec::new();
    entry.read_to_end(&mut bytes).map_err(|e| e.to_string())?;
    Ok(bytes)
}

pub fn validate(bytes: &[u8]) -> Result<Manifest, String> {
    let mut archive =
        zip::ZipArchive::new(Cursor::new(bytes)).map_err(|e| format!("ZIP inválido: {e}"))?;
    if archive.len() > 100_001 {
        return Err("ZIP com entradas demais.".into());
    }
    let manifest = parse_manifest(&read_small(&mut archive, ROOT_MANIFEST)?, true)?;
    let files: BTreeMap<_, _> = manifest
        .files
        .iter()
        .map(|e| (e.path.as_str(), e))
        .collect();
    for required in [
        "CatHorizon.exe",
        "CatHorizon-CLI.cmd",
        "bin/cathorizon.cmd",
        "engine/opencode-cli.exe",
        "engine/manifest.json",
    ] {
        if !files.contains_key(required) {
            return Err(format!("Produto incompleto: falta {required}"));
        }
    }
    if files.contains_key(ROOT_MANIFEST) {
        return Err("Manifesto raiz não deve listar a si mesmo.".into());
    }
    let mut seen = BTreeSet::new();
    let mut total = 0_u64;
    for index in 0..archive.len() {
        let mut file = archive.by_index(index).map_err(|e| e.to_string())?;
        let name = file.name().to_owned();
        relative_path(name.trim_end_matches('/'))?;
        if !seen.insert(name.trim_end_matches('/').to_ascii_lowercase()) {
            return Err(format!("Entrada ZIP duplicada: {name}"));
        }
        if file.is_symlink()
            || file.unix_mode().is_some_and(|m| {
                m & 0o170000 != 0 && m & 0o170000 != 0o100000 && m & 0o170000 != 0o040000
            })
        {
            return Err(format!("Link ou tipo especial recusado: {name}"));
        }
        if file.is_dir() {
            continue;
        }
        if !matches!(
            file.compression(),
            zip::CompressionMethod::Stored | zip::CompressionMethod::Deflated
        ) {
            return Err(format!("Compressão não suportada: {name}"));
        }
        if name == ROOT_MANIFEST {
            continue;
        }
        let entry = files
            .get(name.as_str())
            .ok_or_else(|| format!("Arquivo fora do manifesto: {name}"))?;
        total = total.checked_add(file.size()).ok_or("Tamanho inválido")?;
        if total > MAX_PACKAGE || file.size() != entry.size {
            return Err(format!("Tamanho divergente: {name}"));
        }
        let mut hash = Sha256::new();
        let mut count = 0_u64;
        let mut buffer = [0_u8; 65_536];
        loop {
            let read = file
                .read(&mut buffer)
                .map_err(|e| format!("ZIP {name}: {e}"))?;
            if read == 0 {
                break;
            }
            count += read as u64;
            if count > entry.size {
                return Err(format!("Arquivo expandiu além do manifesto: {name}"));
            }
            hash.update(&buffer[..read]);
        }
        if count != entry.size
            || !format!("{:x}", hash.finalize()).eq_ignore_ascii_case(&entry.sha256)
        {
            return Err(format!("SHA-256 ou tamanho divergente: {name}"));
        }
    }
    for name in files.keys() {
        if !seen.contains(&name.to_ascii_lowercase()) {
            return Err(format!("Arquivo declarado ausente: {name}"));
        }
    }
    for executable in ["CatHorizon.exe", "engine/opencode-cli.exe"] {
        let mut file = archive.by_name(executable).map_err(|e| e.to_string())?;
        let mut header = [0_u8; 64];
        file.read_exact(&mut header)
            .map_err(|_| format!("Executável incompleto: {executable}"))?;
        let offset = u32::from_le_bytes(header[60..64].try_into().unwrap()) as u64;
        if &header[..2] != b"MZ" || offset < 64 || offset + 26 > file.size() {
            return Err(format!("Executável PE inválido: {executable}"));
        }
        io::copy(&mut file.by_ref().take(offset - 64), &mut io::sink())
            .map_err(|e| e.to_string())?;
        let mut pe = [0_u8; 26];
        file.read_exact(&mut pe).map_err(|e| e.to_string())?;
        if &pe[..4] != b"PE\0\0" || pe[4..6] != [0x64, 0x86] || pe[24..26] != [0x0b, 0x02] {
            return Err(format!("Executável não é Windows x64 PE32+: {executable}"));
        }
    }
    let engine = parse_manifest(&read_small(&mut archive, "engine/manifest.json")?, false)?;
    let engine_files: BTreeSet<_> = engine
        .files
        .iter()
        .map(|e| format!("engine/{}", e.path))
        .collect();
    let actual_engine: BTreeSet<_> = files
        .keys()
        .filter(|p| p.starts_with("engine/") && **p != "engine/manifest.json")
        .map(|p| (*p).to_owned())
        .collect();
    if engine_files != actual_engine {
        return Err("Inventário engine/manifest.json diverge do pacote.".into());
    }
    for entry in &engine.files {
        let name = format!("engine/{}", entry.path);
        let root = files
            .get(name.as_str())
            .ok_or_else(|| format!("Engine ausente: {name}"))?;
        if root.size != entry.size || !root.sha256.eq_ignore_ascii_case(&entry.sha256) {
            return Err(format!("Manifestos engine/raiz divergem: {name}"));
        }
    }
    Ok(manifest)
}

pub fn is_link(metadata: &fs::Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        metadata.file_type().is_symlink() || metadata.file_attributes() & 0x400 != 0
    }
    #[cfg(not(windows))]
    {
        metadata.file_type().is_symlink()
    }
}

pub fn directory_files(root: &Path) -> Result<Vec<(String, PathBuf)>, String> {
    fn walk(root: &Path, at: &Path, out: &mut Vec<(String, PathBuf)>) -> Result<(), String> {
        if is_link(&fs::symlink_metadata(at).map_err(|e| e.to_string())?) {
            return Err("Links/junctions recusados no payload.".into());
        }
        for entry in fs::read_dir(at).map_err(|e| e.to_string())? {
            let path = entry.map_err(|e| e.to_string())?.path();
            let metadata = fs::symlink_metadata(&path).map_err(|e| e.to_string())?;
            if is_link(&metadata) {
                return Err(format!("Link recusado: {}", path.display()));
            }
            if metadata.is_dir() {
                walk(root, &path, out)?;
            } else if metadata.is_file() {
                let name = path
                    .strip_prefix(root)
                    .map_err(|e| e.to_string())?
                    .to_str()
                    .ok_or("Nome não UTF-8")?
                    .replace('\\', "/");
                relative_path(&name)?;
                out.push((name, path));
            } else {
                return Err("Tipo de arquivo não suportado.".into());
            }
        }
        Ok(())
    }
    let mut out = Vec::new();
    walk(root, root, &mut out)?;
    out.sort_by(|a, b| a.0.cmp(&b.0));
    Ok(out)
}

pub fn extract_verified(
    bytes: &[u8],
    destination: &Path,
    mut progress: impl FnMut(usize, usize),
) -> Result<Manifest, String> {
    let manifest = validate(bytes)?;
    // A pasta é criada pelo chamador exclusivamente para esta tentativa.
    if !destination.is_dir()
        || is_link(&fs::symlink_metadata(destination).map_err(|e| e.to_string())?)
        || fs::read_dir(destination)
            .map_err(|e| e.to_string())?
            .next()
            .is_some()
    {
        return Err("Extração exige pasta vazia, local e sem link.".into());
    }
    let mut archive = zip::ZipArchive::new(Cursor::new(bytes)).map_err(|e| e.to_string())?;
    let names = std::iter::once(ROOT_MANIFEST)
        .chain(manifest.files.iter().map(|e| e.path.as_str()))
        .collect::<Vec<_>>();
    for (index, name) in names.iter().enumerate() {
        let path = destination.join(relative_path(name)?);
        fs::create_dir_all(path.parent().ok_or("Arquivo sem pai")?).map_err(|e| e.to_string())?;
        let mut output = fs::OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(&path)
            .map_err(|e| e.to_string())?;
        let mut input = archive.by_name(name).map_err(|e| e.to_string())?;
        io::copy(&mut input, &mut output).map_err(|e| e.to_string())?;
        output.flush().map_err(|e| e.to_string())?;
        progress(index + 1, names.len());
    }
    Ok(manifest)
}
