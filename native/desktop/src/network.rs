use crate::paths::{reject_links, AppPaths};
use anyhow::{bail, Context, Result};
use std::{
    fs,
    io::Write,
    path::Path,
    process::{Command, Stdio},
    sync::atomic::{AtomicBool, Ordering},
    time::{Duration, Instant},
};

const SCRIPT: &str = include_str!("../../installer/src/windows/network.ps1");

// The desktop executable is also a launch target (Explorer, Start menu and
// portable payload). Preparing the connection cannot depend on launch.ps1 or
// on a plugin that is first loaded when a project opens.
pub fn prepare(paths: &AppPaths, package: &Path, stop: &AtomicBool) -> Result<()> {
    use std::os::windows::process::CommandExt;
    let directory = paths.cache.join("network");
    reject_links(&directory)?;
    fs::create_dir_all(&directory)?;
    let script = directory.join(format!("startup-{}.ps1", crate::random_hex(16)?));
    let mut file = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&script)?;
    file.write_all(b"\xef\xbb\xbf")?;
    file.write_all(SCRIPT.as_bytes())?;
    drop(file);
    let result = (|| -> Result<serde_json::Value> {
        let powershell = std::env::var_os("SystemRoot").context("SystemRoot is not set")?;
        let mut child = Command::new(
            Path::new(&powershell).join("System32/WindowsPowerShell/v1.0/powershell.exe"),
        )
        .args([
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
        ])
        .arg(&script)
        .env("CATHORIZON_NETWORK_OPERATION", "startup-warp")
        .env("CATHORIZON_PROFILE_ROOT", &paths.root)
        .env(
            "CATHORIZON_NETWORK_CONFIG",
            package.join("installer/network.json"),
        )
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .creation_flags(0x08000000)
        .spawn()
        .context("Iniciar conexão WARP")?;
        let deadline = Instant::now() + Duration::from_secs(90);
        while child.try_wait()?.is_none() {
            if stop.load(Ordering::Acquire) || Instant::now() >= deadline {
                let _ = child.kill();
                let _ = child.wait();
                bail!("Inicialização WARP cancelada ou excedeu 90 segundos.");
            }
            std::thread::sleep(Duration::from_millis(100));
        }
        let output = child.wait_with_output()?;
        anyhow::ensure!(
            output.status.success(),
            "WARP: {}",
            String::from_utf8_lossy(&output.stderr).trim()
        );
        let report: serde_json::Value =
            serde_json::from_slice(&output.stdout).context("Retorno WARP inválido")?;
        anyhow::ensure!(
            report["skipped"] == true
                || (report["connection"]["connected"] == true
                    && report["connection"]["proxy_ready"] == true
                    && report["gui"]["running"] == true),
            "WARP não confirmou conexão, proxy e interface."
        );
        Ok(report)
    })();
    let _ = fs::remove_file(&script);
    let report = match &result {
        Ok(report) => report.clone(),
        Err(error) => serde_json::json!({"ok": false, "error": format!("{error:#}")}),
    };
    fs::write(
        paths.root.join("network-startup.json"),
        serde_json::to_vec_pretty(&report)?,
    )?;
    result.map(|_| ())
}
