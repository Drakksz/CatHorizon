use crate::paths::{reject_links, AppPaths};
use anyhow::{bail, ensure, Context, Result};
use std::{
    fs::{self, File},
    io::{Read, Seek, SeekFrom, Write},
    path::Path,
    process::{Child, Command, Stdio},
    sync::atomic::{AtomicBool, Ordering},
    time::{Duration, Instant},
};

const SCRIPT: &str = include_str!("../../installer/src/windows/network.ps1");
const MAX_OUTPUT_BYTES: u64 = 64 * 1024;

struct NetworkChild(Child);

impl Drop for NetworkChild {
    fn drop(&mut self) {
        // Own only the bootstrap shell. WARP's persistent GUI and a reused proxy
        // must not be placed in the engine's kill-on-close job.
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn read_output(file: &mut File) -> Result<Vec<u8>> {
    file.seek(SeekFrom::Start(0))?;
    let mut bytes = Vec::new();
    file.take(MAX_OUTPUT_BYTES + 1).read_to_end(&mut bytes)?;
    ensure!(
        bytes.len() as u64 <= MAX_OUTPUT_BYTES,
        "Retorno WARP excedeu 64 KiB."
    );
    Ok(bytes)
}

fn validate_report(report: &serde_json::Value) -> Result<()> {
    ensure!(
        report["local_proxy"]["skipped"] != false || report["local_proxy"]["healthy"] == true,
        "O proxy local configurado não confirmou saúde."
    );
    ensure!(
        report["skipped"] == true
            || (report["connection"]["connected"] == true
                && report["connection"]["mode_verified"] == true
                && report["connection"]["proxy_ready"] == true
                && report["gui"]["running"] == true),
        "WARP não confirmou modo, conexão, proxy e interface."
    );
    Ok(())
}

// The desktop executable is also a launch target (Explorer, Start menu and
// portable payload). Preparing the connection cannot depend on launch.ps1 or
// on a plugin that is first loaded when a project opens.
pub fn prepare(paths: &AppPaths, package: &Path, stop: &AtomicBool) -> Result<()> {
    use std::os::windows::process::CommandExt;
    ensure!(
        !stop.load(Ordering::Acquire),
        "Inicialização WARP cancelada."
    );
    let directory = paths.cache.join("network");
    reject_links(&directory)?;
    fs::create_dir_all(&directory)?;
    reject_links(&directory)?;
    let mut script = tempfile::Builder::new()
        .prefix("startup-")
        .suffix(".ps1")
        .tempfile_in(&directory)?;
    script.write_all(b"\xef\xbb\xbf")?;
    script.write_all(SCRIPT.as_bytes())?;
    script.flush()?;
    // PowerShell must be able to open the script without sharing a write handle.
    let script = script.into_temp_path();
    let result = (|| -> Result<serde_json::Value> {
        ensure!(
            !stop.load(Ordering::Acquire),
            "Inicialização WARP cancelada."
        );
        // Files avoid both a full pipe blocking PowerShell and an inherited pipe
        // keeping wait_with_output blocked after the bootstrap shell has exited.
        let mut stdout = tempfile::tempfile_in(&directory)?;
        let mut stderr = tempfile::tempfile_in(&directory)?;
        let powershell = std::env::var_os("SystemRoot").context("SystemRoot is not set")?;
        let mut child = NetworkChild(
            Command::new(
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
            .arg(script.as_os_str())
            .env("CATHORIZON_NETWORK_OPERATION", "startup-warp")
            .env("CATHORIZON_PROFILE_ROOT", &paths.root)
            .env(
                "CATHORIZON_NETWORK_CONFIG",
                package.join("installer/network.json"),
            )
            .stdin(Stdio::null())
            .stdout(Stdio::from(stdout.try_clone()?))
            .stderr(Stdio::from(stderr.try_clone()?))
            .creation_flags(0x08000000)
            .spawn()
            .context("Iniciar conexão WARP")?,
        );
        let deadline = Instant::now() + Duration::from_secs(90);
        let status = loop {
            if stop.load(Ordering::Acquire) || Instant::now() >= deadline {
                bail!("Inicialização WARP cancelada ou excedeu 90 segundos.");
            }
            ensure!(
                stdout.metadata()?.len() <= MAX_OUTPUT_BYTES
                    && stderr.metadata()?.len() <= MAX_OUTPUT_BYTES,
                "Retorno WARP excedeu 64 KiB."
            );
            if let Some(status) = child.0.try_wait()? {
                break status;
            }
            std::thread::sleep(Duration::from_millis(100));
        };
        ensure!(
            status.success(),
            "WARP: {}",
            String::from_utf8_lossy(&read_output(&mut stderr)?).trim()
        );
        let report: serde_json::Value =
            serde_json::from_slice(&read_output(&mut stdout)?).context("Retorno WARP inválido")?;
        validate_report(&report)?;
        Ok(report)
    })();
    let report = match &result {
        Ok(report) => report.clone(),
        Err(error) => serde_json::json!({"ok": false, "error": format!("{error:#}")}),
    };
    let report_path = paths.root.join("network-startup.json");
    reject_links(&paths.root)?;
    reject_links(&report_path)?;
    let mut report_file = tempfile::NamedTempFile::new_in(&paths.root)?;
    report_file.write_all(&serde_json::to_vec_pretty(&report)?)?;
    report_file.as_file().sync_all()?;
    report_file
        .persist(&report_path)
        .context("Persist network startup report")?;
    result.map(|_| ())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn selected_warp_requires_mode_connection_proxy_and_gui() {
        let report = json!({
            "skipped": false,
            "connection": {"connected": true, "mode_verified": true, "proxy_ready": true},
            "gui": {"running": true}
        });
        validate_report(&report).unwrap();
        for field in ["connected", "mode_verified", "proxy_ready"] {
            let mut incomplete = report.clone();
            incomplete["connection"]
                .as_object_mut()
                .unwrap()
                .remove(field);
            assert!(validate_report(&incomplete).is_err(), "Missing {field}");
            incomplete["connection"][field] = json!(false);
            assert!(validate_report(&incomplete).is_err(), "False {field}");
        }
        let mut no_gui = report;
        no_gui["gui"]["running"] = json!(false);
        assert!(validate_report(&no_gui).is_err());
        assert!(validate_report(&json!({})).is_err());
    }

    #[test]
    fn explicit_skips_preserve_disabled_and_tor_startup() {
        for reason in [
            "autostart disabled",
            "Tor selected",
            "optimized connection disabled",
        ] {
            validate_report(&json!({"skipped": true, "reason": reason})).unwrap();
        }
        assert!(validate_report(&json!({"skipped": "true"})).is_err());
        assert!(validate_report(&json!({"skipped": true,
            "local_proxy": {"skipped": false, "healthy": true}}))
        .is_ok());
        for proxy in [
            json!({"skipped": false}),
            json!({"skipped": false, "healthy": false}),
        ] {
            assert!(validate_report(&json!({"skipped": true, "local_proxy": proxy})).is_err());
        }
    }

    #[test]
    fn bootstrap_output_is_rewound_and_bounded_without_waiting_for_eof() {
        let mut output = tempfile::tempfile().unwrap();
        output.write_all(b"{\"skipped\":true}").unwrap();
        // An inherited writer remains open; reading a regular file still finishes.
        let _inherited_writer = output.try_clone().unwrap();
        assert_eq!(read_output(&mut output).unwrap(), b"{\"skipped\":true}");
        output.set_len(MAX_OUTPUT_BYTES + 1).unwrap();
        assert!(read_output(&mut output).is_err());
    }
}
