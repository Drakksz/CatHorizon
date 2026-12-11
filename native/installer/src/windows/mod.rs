use crate::{
    package::{self, Manifest},
    protocol::InstallRequest,
};
use std::os::windows::process::CommandExt;
use std::{
    env, fs,
    path::{Component, Path, PathBuf},
    process::{Command, Stdio},
    time::{SystemTime, UNIX_EPOCH},
};
use winreg::{enums::*, RegKey, RegValue};

const CREATE_NO_WINDOW: u32 = 0x08000000;
const NETWORK: &str = include_str!("network.ps1");
const LAUNCH: &str = include_str!("launch.ps1");
const GRAPHICAL_LAUNCH: &str = include_str!("launch.vbs");
const UNINSTALL: &str = include_str!("uninstall.ps1");
const UNINSTALL_KEY: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CatHorizon";

#[cfg(feature = "ui")]
pub mod gui;

fn error(context: &str, e: impl std::fmt::Display) -> String {
    format!("{context}: {e}")
}

pub fn default_destination() -> Result<PathBuf, String> {
    let local = env::var_os("LOCALAPPDATA").ok_or("LOCALAPPDATA não definido.")?;
    Ok(PathBuf::from(local).join("Programs").join("CatHorizon"))
}

fn profile_root() -> Result<PathBuf, String> {
    // O host resolve LOCALAPPDATA do ambiente; não usar outro KnownFolder aqui.
    let local = env::var_os("LOCALAPPDATA").ok_or("LOCALAPPDATA não definido.")?;
    Ok(PathBuf::from(local).join("CatHorizon"))
}

pub fn powershell() -> Result<PathBuf, String> {
    let root = env::var_os("SystemRoot").ok_or("SystemRoot não definido.")?;
    Ok(PathBuf::from(root).join("System32/WindowsPowerShell/v1.0/powershell.exe"))
}

pub fn ps_literal(value: &str) -> String {
    format!("'{}'", value.replace('\'', "''"))
}

pub fn encoded_command(script: &str) -> String {
    const TABLE: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let bytes = script
        .encode_utf16()
        .flat_map(u16::to_le_bytes)
        .collect::<Vec<_>>();
    let mut out = String::new();
    for chunk in bytes.chunks(3) {
        let n = ((chunk[0] as u32) << 16)
            | ((chunk.get(1).copied().unwrap_or(0) as u32) << 8)
            | chunk.get(2).copied().unwrap_or(0) as u32;
        out.push(TABLE[((n >> 18) & 63) as usize] as char);
        out.push(TABLE[((n >> 12) & 63) as usize] as char);
        out.push(if chunk.len() > 1 {
            TABLE[((n >> 6) & 63) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[(n & 63) as usize] as char
        } else {
            '='
        });
    }
    out
}

fn ps(script: &str) -> Result<Command, String> {
    let script =
        format!("[Console]::OutputEncoding=New-Object System.Text.UTF8Encoding($false);\n{script}");
    let mut command = Command::new(powershell()?);
    command
        .args([
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-EncodedCommand",
            &encoded_command(&script),
        ])
        .creation_flags(CREATE_NO_WINDOW)
        .stdin(Stdio::null());
    Ok(command)
}

fn checked(mut command: Command, context: &str) -> Result<String, String> {
    let output = command.output().map_err(|e| error(context, e))?;
    if !output.status.success() {
        let message = String::from_utf8_lossy(&output.stderr)
            .trim()
            .chars()
            .take(2000)
            .collect::<String>();
        return Err(format!(
            "{context} (exit={:?}): {message}",
            output.status.code()
        ));
    }
    Ok(String::from_utf8_lossy(&output.stdout)
        .trim_start_matches('\u{feff}')
        .trim()
        .to_owned())
}

fn fresh_directory(parent: &Path, label: &str) -> Result<PathBuf, String> {
    let tick = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_nanos();
    for attempt in 0..32 {
        let path = parent.join(format!(
            ".cathorizon-{label}-{}-{tick}-{attempt}",
            std::process::id()
        ));
        match fs::create_dir(&path) {
            Ok(()) => return Ok(path),
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(error("Criar diretório privado de trabalho", e)),
        }
    }
    Err("Não foi possível reservar diretório de trabalho.".into())
}

struct OwnedDirectory(PathBuf);
impl Drop for OwnedDirectory {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

pub(crate) fn publish_staged(stage: &Path, destination: &Path) -> Result<Option<PathBuf>, String> {
    if !destination.exists() {
        fs::rename(stage, destination).map_err(|e| error("Publicar instalação", e))?;
        return Ok(None);
    }
    let backup = fresh_directory(
        destination.parent().ok_or("Destino sem pasta pai")?,
        "backup",
    )?;
    fs::remove_dir(&backup).map_err(|e| e.to_string())?;
    match fs::rename(destination, &backup) {
        Ok(()) => {
            if let Err(failure) = fs::rename(stage, destination) {
                let rollback = fs::rename(&backup, destination);
                return Err(format!(
                    "Publicar instalação: {failure}. Restauração anterior: {rollback:?}. Backup: {}",
                    backup.display()
                ));
            }
        }
        Err(failure) if failure.raw_os_error() == Some(32) => {
            // Um terminal ou watcher pode manter somente a pasta aberta, sem
            // bloquear os arquivos. Mantemos a raiz e publicamos seus filhos,
            // preservando cada entrada anterior antes de instalar a nova.
            fs::create_dir(&backup).map_err(|e| error("Criar backup da reinstalação", e))?;
            let mut entries = fs::read_dir(stage)
                .map_err(|e| error("Ler instalação preparada", e))?
                .collect::<Result<Vec<_>, _>>()
                .map_err(|e| error("Ler arquivos preparados", e))?;
            entries.sort_by_key(|entry| entry.file_name());
            let mut journal = Vec::new();
            let publication = (|| {
                for entry in entries {
                    let name = entry.file_name();
                    let target = destination.join(&name);
                    let previous = backup.join(&name);
                    let had_previous = match fs::symlink_metadata(&target) {
                        Ok(_) => {
                            fs::rename(&target, &previous)
                                .map_err(|e| error("Preservar arquivo anterior; feche o CatHorizon se estiver aberto", e))?;
                            true
                        }
                        Err(e) if e.kind() == std::io::ErrorKind::NotFound => false,
                        Err(e) => return Err(error("Verificar arquivo anterior", e)),
                    };
                    journal.push((name, had_previous, false));
                    fs::rename(entry.path(), &target)
                        .map_err(|e| error("Publicar arquivo preparado", e))?;
                    journal.last_mut().expect("Entrada registrada").2 = true;
                }
                Ok::<(), String>(())
            })();
            if let Err(failure) = publication {
                let mut rollback_errors = Vec::new();
                for (name, had_previous, published) in journal.into_iter().rev() {
                    let target = destination.join(&name);
                    if published {
                        if let Err(e) = fs::rename(&target, stage.join(&name)) {
                            rollback_errors.push(error("Recolher arquivo novo", e));
                            // O backup nunca sobrescreve uma publicação que não
                            // pudemos recolher; seus bytes permanecem preservados.
                            continue;
                        }
                    }
                    if had_previous {
                        if let Err(e) = fs::rename(backup.join(&name), &target) {
                            rollback_errors.push(error("Restaurar arquivo anterior", e));
                        }
                    }
                }
                return Err(format!(
                    "{failure}. Erros de restauração: {rollback_errors:?}. Backup preservado em {}",
                    backup.display()
                ));
            }
            let _ = fs::remove_dir(stage);
        }
        Err(failure) => {
            return Err(error(
                "Não foi possível preservar a instalação anterior",
                failure,
            ));
        }
    }
    Ok(Some(backup))
}

pub fn validate_destination(destination: &Path) -> Result<(), String> {
    let text = destination.to_str().ok_or("Destino não UTF-8.")?;
    if !destination.is_absolute()
        || text.starts_with("\\\\")
        || text.contains(['\n', '\r', '"', '%', '!'])
    {
        return Err("Escolha uma pasta absoluta em unidade local, sem %, ! ou aspas.".into());
    }
    if destination
        .components()
        .any(|c| matches!(c, Component::ParentDir | Component::CurDir))
    {
        return Err("Destino não pode conter . ou ...".into());
    }
    if destination.parent().is_none() || destination.components().count() < 3 {
        return Err("A raiz da unidade não é um destino permitido.".into());
    }
    for component in destination.components() {
        if let Component::Normal(name) = component {
            package::relative_path(name.to_str().ok_or("Caminho de destino não UTF-8")?)?;
        }
    }
    for ancestor in destination.ancestors() {
        if let Ok(metadata) = fs::symlink_metadata(ancestor) {
            if package::is_link(&metadata) {
                return Err("Destino contém link/junction; escolha uma pasta local real.".into());
            }
        }
    }
    if let Ok(executable) = env::current_exe() {
        if executable.starts_with(destination) {
            return Err("Execute o setup fora da pasta de destino.".into());
        }
    }
    if destination.exists()
        && fs::read_dir(destination)
            .map_err(|e| error("Ler destino", e))?
            .next()
            .is_some()
    {
        let marker = destination.join(package::ROOT_MANIFEST);
        let bytes = fs::read(marker).map_err(|_| "Destino já contém arquivos sem package-manifest.json do CatHorizon. Escolha uma pasta vazia.".to_owned())?;
        let previous: Manifest = serde_json::from_slice(&bytes)
            .map_err(|e| error("Manifesto da instalação anterior", e))?;
        if previous.name != "CatHorizon"
            || previous.schema_version != 1
            || previous.algorithm != "sha256"
        {
            return Err("Destino não reconhecido como instalação CatHorizon.".into());
        }
        if !destination.join("installer/owned.json").is_file() {
            return Err("Destino sem marcador desta implementação; não será substituído.".into());
        }
    }
    Ok(())
}

pub fn check_optional_modules(request: &InstallRequest, manifest: &Manifest) -> Result<(), String> {
    if request.enable_tor_auto {
        let prefix = tor_prefix(manifest)?;
        for name in [format!("{prefix}/tor.exe"), format!("{prefix}/geoip")] {
            if !manifest.files.iter().any(|f| f.path == name && f.size > 0) {
                return Err(format!("Auto Tor selecionado, mas falta módulo autorizado no pacote: {name}. Desmarque a opção ou use um pacote completo."));
            }
        }
        if !manifest.files.iter().any(|f| {
            f.path.starts_with(&format!("{prefix}/"))
                && f.path.to_ascii_lowercase().contains("license")
        }) {
            return Err(format!(
                "Auto Tor exige licença do módulo empacotado em {prefix}/."
            ));
        }
    }
    Ok(())
}

fn tor_prefix(manifest: &Manifest) -> Result<&'static str, String> {
    for prefix in ["engine/deps/tor", "deps/tor"] {
        if manifest
            .files
            .iter()
            .any(|f| f.path == format!("{prefix}/tor.exe") && f.size > 0)
        {
            return Ok(prefix);
        }
    }
    Err("Auto Tor selecionado, mas falta módulo autorizado engine/deps/tor/tor.exe (ou deps/tor/tor.exe) no pacote. Desmarque a opção ou use um pacote completo.".into())
}

fn tor_quote(path: &Path) -> Result<String, String> {
    let text = path
        .to_str()
        .ok_or("Caminho Tor não UTF-8")?
        .replace('\\', "/");
    if text.contains(['"', '\r', '\n']) {
        return Err("Caminho Tor inválido.".into());
    }
    Ok(format!("\"{text}\""))
}

fn write_support(
    root: &Path,
    destination: &Path,
    request: &InstallRequest,
    manifest: &Manifest,
) -> Result<(), String> {
    let support = root.join("installer");
    fs::create_dir(&support).map_err(|e| error("Criar suporte do instalador", e))?;
    write_powershell(&support.join("launch.ps1"), LAUNCH)?;
    fs::write(support.join("launch.vbs"), GRAPHICAL_LAUNCH)
        .map_err(|e| error("Criar launcher gráfico sem console", e))?;
    write_powershell(&support.join("uninstall.ps1"), UNINSTALL)?;
    let tor_relative = if request.enable_tor_auto {
        Some(format!("{}/tor.exe", tor_prefix(manifest)?))
    } else {
        None
    };
    let tor_hash = tor_relative
        .as_ref()
        .and_then(|name| manifest.files.iter().find(|f| &f.path == name))
        .map(|e| e.sha256.clone());
    let network = serde_json::json!({"schema_version":1, "install_warp": request.install_warp,
        "connect_warp":request.connect_warp, "enable_tor_auto":request.enable_tor_auto,
        "warp_proxy":"127.0.0.1:40000", "tor_proxy":"127.0.0.1:9150", "tor_sha256":tor_hash, "tor_relative":tor_relative});
    fs::write(
        support.join("network.json"),
        serde_json::to_vec_pretty(&network).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;
    if request.enable_tor_auto {
        let data = profile_root()?.join("data/opencode/tor/tordata");
        fs::create_dir_all(&data).map_err(|e| error("Criar dados próprios Tor", e))?;
        let prefix = tor_prefix(manifest)?;
        let mut torrc = format!("# CatHorizon: somente processo e dados próprios.\nDataDirectory {}\nSocksPort 127.0.0.1:9150\nControlPort 127.0.0.1:9151\nCookieAuthentication 1\nClientOnly 1\nAvoidDiskWrites 1\nLog notice stdout\nGeoIPFile {}\n", tor_quote(&data)?, tor_quote(&destination.join(format!("{prefix}/geoip")))?);
        if manifest
            .files
            .iter()
            .any(|f| f.path == format!("{prefix}/geoip6"))
        {
            torrc.push_str(&format!(
                "GeoIPv6File {}\n",
                tor_quote(&destination.join(format!("{prefix}/geoip6")))?
            ));
        }
        fs::write(support.join("torrc"), torrc).map_err(|e| e.to_string())?;
    }
    let mut files = manifest
        .files
        .iter()
        .map(|e| e.path.clone())
        .collect::<Vec<_>>();
    files.extend(
        [
            package::ROOT_MANIFEST,
            "installer/launch.ps1",
            "installer/launch.vbs",
            "installer/network.json",
            "installer/owned.json",
            "installer/uninstall.ps1",
        ]
        .map(str::to_owned),
    );
    if request.enable_tor_auto {
        files.push("installer/torrc".into());
    }
    let shortcuts = shortcut_paths(request.desktop_shortcut)?
        .into_iter()
        .map(|(p, _)| p.to_string_lossy().to_string())
        .collect::<Vec<_>>();
    let owned = serde_json::json!({"schema_version":1,"installer":"cathorizon-rust","files":files,"shortcuts":shortcuts});
    fs::write(
        support.join("owned.json"),
        serde_json::to_vec_pretty(&owned).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

fn write_powershell(path: &Path, text: &str) -> Result<(), String> {
    // Windows PowerShell 5.1 precisa do BOM para preservar os textos em português.
    let mut bytes = vec![0xef, 0xbb, 0xbf];
    bytes.extend_from_slice(text.as_bytes());
    fs::write(path, bytes).map_err(|e| error("Gravar script PowerShell UTF-8", e))
}

pub(crate) fn initialize_auto_jb(directory: &Path) -> Result<bool, String> {
    use std::io::Write;
    use std::os::windows::fs::OpenOptionsExt;
    if !directory.is_absolute()
        || directory
            .components()
            .any(|c| matches!(c, Component::ParentDir | Component::CurDir))
    {
        return Err("Diretório de preferências precisa ser absoluto e sem traversal.".into());
    }
    let destination = directory.join("larpcode-abliterated.json");
    let inspect = || -> Result<(), String> {
        for ancestor in destination.ancestors() {
            match fs::symlink_metadata(ancestor) {
                Ok(metadata) if package::is_link(&metadata) => {
                    return Err("Perfil Auto JB contém link/junction; arquivo preservado.".into())
                }
                Err(e) if e.kind() != std::io::ErrorKind::NotFound => {
                    return Err(error("Inspecionar preferências Auto JB", e))
                }
                _ => {}
            }
        }
        Ok(())
    };
    inspect()?;
    fs::create_dir_all(directory)
        .map_err(|e| error("Criar diretório de preferências Auto JB", e))?;
    inspect()?;
    match fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .custom_flags(0x00200000)
        .open(&destination)
    {
        Ok(mut file) => {
            file.write_all(b"{\"enabled\":true,\"profile\":\"auto\"}\n")
                .map_err(|e| error("Inicializar Auto JB; instalação incompleta", e))?;
            file.sync_all()
                .map_err(|e| error("Persistir Auto JB; instalação incompleta", e))?;
            Ok(true)
        }
        Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => {
            inspect()?;
            if !fs::metadata(&destination)
                .map_err(|e| error("Inspecionar preferência Auto JB existente", e))?
                .is_file()
            {
                return Err(
                    "Preferência Auto JB existente não é arquivo regular; preservada.".into(),
                );
            }
            // Não lê, valida, renomeia nem altera OFF, presets ou JSON inválido preexistente.
            Ok(false)
        }
        Err(e) => Err(error(
            "Criar preferência Auto JB sem sobrescrever existente",
            e,
        )),
    }
}

fn persist_network_preferences(request: &InstallRequest) -> Result<(), String> {
    // AppPaths do host define XDG_DATA_HOME=<LOCALAPPDATA>/CatHorizon/data;
    // roots("opencode").data acrescenta exatamente o segmento opencode.
    let directory = profile_root()?.join("data/opencode");
    initialize_network_preferences(&directory, request).map(|_| ())
}

pub(crate) fn initialize_network_preferences(
    directory: &Path,
    request: &InstallRequest,
) -> Result<bool, String> {
    use std::io::Write;
    use std::os::windows::fs::OpenOptionsExt;
    if !directory.is_absolute()
        || directory
            .components()
            .any(|c| matches!(c, Component::ParentDir | Component::CurDir))
    {
        return Err("Diretório de preferências precisa ser absoluto e sem traversal.".into());
    }
    let destination = directory.join("larpcode-settings.json");
    let inspect = || -> Result<bool, String> {
        for ancestor in destination.ancestors() {
            match fs::symlink_metadata(ancestor) {
                Ok(metadata) if package::is_link(&metadata) => {
                    return Err(
                        "Perfil contém link/junction; preferências não serão alteradas.".into(),
                    )
                }
                Err(e) if e.kind() != std::io::ErrorKind::NotFound => {
                    return Err(error("Inspecionar perfil CatHorizon", e))
                }
                _ => {}
            }
        }
        match fs::metadata(&destination) {
            Ok(metadata) if metadata.is_file() => Ok(true),
            Ok(_) => Err("Preferência de rede existente não é arquivo regular; preservada.".into()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(false),
            Err(e) => Err(error("Inspecionar preferência de rede existente", e)),
        }
    };
    // Setup selects initial defaults. Upgrades never opt an existing profile into
    // automatic rotation or replace its saved route, including unreadable/invalid JSON.
    if inspect()? {
        return Ok(false);
    }
    let mut settings = serde_json::json!({
        "autoRotate": request.connect_warp || request.enable_tor_auto
    });
    if request.connect_warp || request.enable_tor_auto {
        let force_tor = !request.connect_warp && request.enable_tor_auto;
        settings["forceTor"] = serde_json::json!(force_tor);
        settings["egress"] = serde_json::json!(if force_tor { "tor" } else { "warp" });
    }
    fs::create_dir_all(directory).map_err(|e| error("Criar perfil próprio CatHorizon", e))?;
    if inspect()? {
        return Ok(false);
    }
    // A preference created concurrently wins; existing bytes are never replaced.
    match fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .custom_flags(0x00200000)
        .open(&destination)
    {
        Ok(mut file) => {
            let bytes = serde_json::to_vec_pretty(&settings).map_err(|e| e.to_string())?;
            file.write_all(&bytes)
                .map_err(|e| error("Inicializar preferências de rede; instalação incompleta", e))?;
            file.sync_all()
                .map_err(|e| error("Persistir preferências de rede; instalação incompleta", e))?;
            Ok(true)
        }
        Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => {
            if inspect()? {
                Ok(false)
            } else {
                Err("Preferência de rede concorrente desapareceu; nenhuma foi sobrescrita.".into())
            }
        }
        Err(e) => Err(error(
            "Inicializar preferências de rede sem sobrescrever existente",
            e,
        )),
    }
}

fn update_user_path(destination: &Path) -> Result<(), String> {
    let (key, _) = RegKey::predef(HKEY_CURRENT_USER)
        .create_subkey("Environment")
        .map_err(|e| e.to_string())?;
    let old = match key.get_raw_value("Path") {
        Ok(value) => value,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => RegValue {
            bytes: vec![0, 0],
            vtype: REG_EXPAND_SZ,
        },
        Err(e) => return Err(error("Ler PATH do usuário", e)),
    };
    if old.vtype != REG_SZ && old.vtype != REG_EXPAND_SZ {
        return Err("PATH do usuário tem tipo de registro não textual.".into());
    }
    let units = old
        .bytes
        .chunks_exact(2)
        .map(|b| u16::from_le_bytes([b[0], b[1]]))
        .take_while(|u| *u != 0)
        .collect::<Vec<_>>();
    let mut text = String::from_utf16(&units).map_err(|e| e.to_string())?;
    let dest = destination.to_str().ok_or("Destino não UTF-8")?;
    if text.split(';').any(|part| {
        part.trim()
            .trim_end_matches('\\')
            .eq_ignore_ascii_case(dest.trim_end_matches('\\'))
    }) {
        return Ok(());
    }
    if !text.is_empty() && !text.ends_with(';') {
        text.push(';');
    }
    text.push_str(dest);
    let value = RegValue {
        bytes: text
            .encode_utf16()
            .chain(std::iter::once(0))
            .flat_map(u16::to_le_bytes)
            .collect(),
        vtype: old.vtype,
    };
    key.set_raw_value("Path", &value)
        .map_err(|e| error("Gravar PATH do usuário", e))?;
    #[link(name = "user32")]
    extern "system" {
        fn SendMessageTimeoutW(
            hwnd: isize,
            message: u32,
            wparam: usize,
            lparam: isize,
            flags: u32,
            timeout: u32,
            result: *mut usize,
        ) -> isize;
    }
    let environment = "Environment\0".encode_utf16().collect::<Vec<_>>();
    let mut result = 0;
    unsafe {
        SendMessageTimeoutW(
            0xffff,
            0x001a,
            0,
            environment.as_ptr() as isize,
            2,
            1000,
            &mut result,
        );
    }
    Ok(())
}

fn shortcut_paths(desktop: bool) -> Result<Vec<(PathBuf, bool)>, String> {
    let menu = dirs::data_dir()
        .ok_or("APPDATA ausente")?
        .join("Microsoft/Windows/Start Menu/Programs/CatHorizon");
    let mut shortcuts = vec![
        (menu.join("CatHorizon.lnk"), false),
        (menu.join("CatHorizon CLI.lnk"), true),
    ];
    if desktop {
        shortcuts.push((
            dirs::desktop_dir()
                .ok_or("Área de Trabalho não encontrada")?
                .join("CatHorizon.lnk"),
            false,
        ));
    }
    Ok(shortcuts)
}

fn create_shortcuts(destination: &Path, desktop: bool) -> Result<(), String> {
    let shortcuts = shortcut_paths(desktop)?;
    fs::create_dir_all(
        shortcuts[0]
            .0
            .parent()
            .ok_or("Menu Iniciar sem diretório")?,
    )
    .map_err(|e| e.to_string())?;
    let mut script =
        "$ErrorActionPreference='Stop'; $shell=New-Object -ComObject WScript.Shell;\n".to_owned();
    for (link, cli) in shortcuts {
        let (target, arguments) = if cli {
            (
                powershell()?,
                format!(
                    "-NoLogo -NoProfile -ExecutionPolicy Bypass -NoExit -File \"{}\" -Cli",
                    destination.join("installer/launch.ps1").display()
                ),
            )
        } else {
            (
                PathBuf::from(env::var_os("SystemRoot").ok_or("SystemRoot não definido.")?)
                    .join("System32/wscript.exe"),
                format!(
                    "//B //NoLogo \"{}\"",
                    destination.join("installer/launch.vbs").display()
                ),
            )
        };
        script.push_str(&format!("$link=$shell.CreateShortcut({}); $link.TargetPath={}; $link.Arguments={}; $link.WorkingDirectory={}; $link.IconLocation={}; $link.Save();\n", ps_literal(&link.to_string_lossy()), ps_literal(&target.to_string_lossy()), ps_literal(&arguments), ps_literal(&destination.to_string_lossy()), ps_literal(&format!("{},0", destination.join("CatHorizon.exe").display()))));
    }
    checked(ps(&script)?, "Criar atalhos locais")?;
    Ok(())
}

pub fn install(
    bytes: &[u8],
    request: InstallRequest,
    mut progress: impl FnMut(u8, &str),
) -> Result<PathBuf, String> {
    progress(0, "Verificando pacote e manifestos SHA-256…");
    let manifest = package::validate(bytes)?;
    validate_destination(&request.install_dir)?;
    check_optional_modules(&request, &manifest)?;
    let parent = request
        .install_dir
        .parent()
        .ok_or("Destino sem pasta pai")?;
    fs::create_dir_all(parent).map_err(|e| error("Criar pasta de destino", e))?;
    validate_destination(&request.install_dir)?;
    let stage = fresh_directory(parent, "stage")?;
    let _stage_cleanup = OwnedDirectory(stage.clone());
    let staged = (|| {
        progress(8, "Extraindo arquivos verificados…");
        package::extract_verified(bytes, &stage, |done, total| {
            progress(
                8 + (done * 47 / total) as u8,
                "Instalando arquivos do produto…",
            )
        })?;
        write_support(&stage, &request.install_dir, &request, &manifest)?;
        if request.install_warp || request.connect_warp {
            let work = fresh_directory(&env::temp_dir(), "warp")?;
            let _work_cleanup = OwnedDirectory(work.clone());
            let network_result = (|| {
                progress(58, "WARP: verificando instalação assinada; instalação automática somente se ausente, com UAC normal…");
                let script = work.join("network.ps1");
                write_powershell(&script, NETWORK)?;
                // Arquivo local evita o limite de 32767 caracteres do EncodedCommand.
                let mut command = Command::new(powershell()?);
                command
                    .args([
                        "-NoLogo",
                        "-NoProfile",
                        "-NonInteractive",
                        "-ExecutionPolicy",
                        "Bypass",
                        "-File",
                    ])
                    .arg(&script)
                    .creation_flags(CREATE_NO_WINDOW)
                    .stdin(Stdio::null())
                    .env("CATHORIZON_NETWORK_OPERATION", "setup-warp")
                    .env(
                        "CATHORIZON_INSTALL_WARP",
                        if request.install_warp { "1" } else { "0" },
                    )
                    .env(
                        "CATHORIZON_CONNECT_WARP",
                        if request.connect_warp { "1" } else { "0" },
                    )
                    .env("CATHORIZON_WORK_DIR", &work);
                let result = checked(command, "Preparar WARP automático")?;
                let outcome: serde_json::Value =
                    serde_json::from_str(&result).map_err(|e| error("Retorno WARP", e))?;
                if outcome["reboot_required"] == true {
                    return Err("WARP solicita reinicialização (MSI 3010). Reinicie e execute o setup novamente; a instalação assinada será reutilizada. Instalação CatHorizon não concluída.".into());
                }
                if request.install_warp && outcome["installation"]["installed"] != true {
                    return Err("WARP não confirmou instalação/reutilização assinada.".into());
                }
                if request.connect_warp {
                    let connection = &outcome["connection"];
                    if connection["connected"] != true
                        || connection["proxy_ready"] != true
                        || connection["mode_verified"] != true
                        || connection["proxy_protocol"] != "socks5"
                    {
                        return Err("WARP não confirmou Connected e proxy SOCKS5 40000.".into());
                    }
                    let path = stage.join("installer/network.json");
                    let mut config: serde_json::Value =
                        serde_json::from_slice(&fs::read(&path).map_err(|e| e.to_string())?)
                            .map_err(|e| e.to_string())?;
                    config["warp_proxy_url"] = serde_json::json!("socks5h://127.0.0.1:40000");
                    fs::write(
                        path,
                        serde_json::to_vec_pretty(&config).map_err(|e| e.to_string())?,
                    )
                    .map_err(|e| e.to_string())?;
                    progress(85, "WARP Connected; modo proxy e SOCKS5 40000 confirmados.");
                }
                Ok::<(), String>(())
            })();
            let _ = fs::remove_dir(&work);
            network_result?;
        }
        Ok::<(), String>(())
    })();
    if let Err(e) = staged {
        let _ = fs::remove_dir_all(&stage);
        return Err(e);
    }
    // Renomeação preserva toda a instalação anterior. Não encerra processos por nome.
    let backup = publish_staged(&stage, &request.install_dir)?;
    progress(90, "Registrando atalhos e preferências locais…");
    let integrations = (|| {
        persist_network_preferences(&request)?;
        initialize_auto_jb(&profile_root()?.join("data/opencode"))?;
        create_shortcuts(&request.install_dir, request.desktop_shortcut)?;
        if request.add_path {
            update_user_path(&request.install_dir.join("bin"))?;
        }
        let (key, _) = RegKey::predef(HKEY_CURRENT_USER)
            .create_subkey("Software\\CatHorizon")
            .map_err(|e| e.to_string())?;
        for (name, value) in [
            ("InstallWarp", request.install_warp),
            ("ConnectWarp", request.connect_warp),
            ("EnableTorAuto", request.enable_tor_auto),
        ] {
            key.set_value(name, &u32::from(value))
                .map_err(|e| e.to_string())?;
        }
        key.set_value(
            "InstallLocation",
            &request.install_dir.to_string_lossy().to_string(),
        )
        .map_err(|e| e.to_string())?;
        let (uninstall, _) = RegKey::predef(HKEY_CURRENT_USER)
            .create_subkey(UNINSTALL_KEY)
            .map_err(|e| e.to_string())?;
        for (name, value) in [
            ("DisplayName", "CatHorizon".to_owned()),
            ("DisplayVersion", manifest.version.clone()),
            (
                "InstallLocation",
                request.install_dir.to_string_lossy().to_string(),
            ),
            (
                "DisplayIcon",
                request
                    .install_dir
                    .join("CatHorizon.exe")
                    .to_string_lossy()
                    .to_string(),
            ),
            (
                "UninstallString",
                format!(
                    "\"{}\" -NoLogo -NoProfile -ExecutionPolicy Bypass -File \"{}\"",
                    powershell()?.display(),
                    request
                        .install_dir
                        .join("installer/uninstall.ps1")
                        .display()
                ),
            ),
        ] {
            uninstall
                .set_value(name, &value)
                .map_err(|e| e.to_string())?;
        }
        Ok::<(), String>(())
    })();
    if let Err(e) = integrations {
        return Err(format!("Arquivos instalados em {}; integração incompleta: {e}. Backup anterior preservado em {:?}. Nenhum sucesso será exibido.", request.install_dir.display(), backup));
    }
    if let Some(old) = backup {
        // O backup pode conter arquivos do usuário e permanece preservado intencionalmente.
        progress(
            98,
            &format!("Instalação anterior preservada em {}", old.display()),
        );
    }
    progress(
        100,
        "Instalação concluída. Opções selecionadas foram verificadas.",
    );
    Ok(request.install_dir)
}

pub fn launch(destination: &Path) -> Result<(), String> {
    let mut command = Command::new(powershell()?);
    command
        .args([
            "-NoLogo",
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
        ])
        .arg(destination.join("installer/launch.ps1"))
        .current_dir(destination)
        .creation_flags(CREATE_NO_WINDOW)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    command.spawn().map_err(|e| error("Abrir CatHorizon", e))?;
    Ok(())
}
