#[cfg(windows)]
use cathorizon_desktop::{
    desktop::{self, WindowGeometry},
    platform,
};
use cathorizon_desktop::{
    file_dialog,
    ipc::{self, Response},
    manifest::{self, Manifest, ManifestFile},
    paths::AppPaths,
    sidecar::{self, Connection},
};
use serde_json::json;
use std::{
    fs,
    io::{Read, Write},
    net::TcpListener,
    path::Path,
    thread,
};

fn package(root: &Path) -> Manifest {
    fs::create_dir_all(root.join("resources")).unwrap();
    fs::write(
        root.join("opencode-cli.exe"),
        b"test fixture, never executable",
    )
    .unwrap();
    fs::write(root.join("resources/data.txt"), b"dependency retained").unwrap();
    let files = ["opencode-cli.exe", "resources/data.txt"]
        .into_iter()
        .map(|path| {
            let (size, sha256) = manifest::digest(&root.join(path)).unwrap();
            ManifestFile {
                path: path.into(),
                size,
                sha256,
            }
        })
        .collect();
    let manifest = Manifest {
        schema_version: 1,
        algorithm: "sha256".into(),
        files,
    };
    fs::write(
        root.join("manifest.json"),
        serde_json::to_vec(&manifest).unwrap(),
    )
    .unwrap();
    manifest
}

#[test]
fn rejects_windows_traversal_devices_ads_and_absolute_paths() {
    for path in [
        "",
        "../x",
        "a/../x",
        "a\\..\\x",
        "/x",
        "\\x",
        "C:\\x",
        "//server/x",
        "a//b",
        "a/./b",
        "a:stream",
        "NUL.txt",
        "folder/COM1",
        "a./b",
        "a /b",
        "a?b",
    ] {
        assert!(
            manifest::relative_path(path).is_err(),
            "Unexpected accepted path: {path}"
        );
    }
    assert!(manifest::relative_path("resources/fonts/font.woff2").is_ok());
}

#[test]
fn validates_duplicate_case_collisions_and_required_executable() {
    let temp = tempfile::tempdir().unwrap();
    let mut value = package(temp.path());
    value.files.push(ManifestFile {
        path: "OPENCODE-CLI.EXE".into(),
        ..value.files[0].clone()
    });
    assert!(value.validate().is_err());
    value.files.pop();
    value.files[0].path = "other.exe".into();
    assert!(value.validate().is_err());
}

#[test]
fn extraction_copies_listed_dependencies_and_preserves_previous_engine() {
    let temp = tempfile::tempdir().unwrap();
    let source = temp.path().join("package/engine");
    fs::create_dir_all(&source).unwrap();
    let expected = package(&source);
    fs::write(source.join("unlisted.dll"), b"must not be copied").unwrap();
    let destination = temp.path().join("app/engine");
    fs::create_dir_all(&destination).unwrap();
    fs::write(destination.join("previous-user-file"), b"preserve").unwrap();
    let profile = temp.path().join("profile");
    let installed = profile.join("CatHorizon/engine");
    fs::create_dir_all(installed.parent().unwrap()).unwrap();
    fs::rename(&destination, &installed).unwrap();
    let output = std::process::Command::new(env!("CARGO_BIN_EXE_CatHorizon"))
        .args(["--extract-engine", "--package-dir"])
        .arg(source.parent().unwrap())
        .env("LOCALAPPDATA", &profile)
        .output()
        .unwrap();
    assert!(
        output.status.success(),
        "{}",
        String::from_utf8_lossy(&output.stderr)
    );
    let result: serde_json::Value = serde_json::from_slice(&output.stdout).unwrap();
    let destination = installed;
    expected.verify(&destination).unwrap();
    assert_eq!(result["files"], 2);
    assert!(!destination.join("unlisted.dll").exists());
    assert_eq!(
        fs::read(Path::new(result["previous_engine"].as_str().unwrap()).join("previous-user-file"))
            .unwrap(),
        b"preserve"
    );
}

#[test]
fn hash_failure_does_not_modify_destination() {
    let temp = tempfile::tempdir().unwrap();
    let source = temp.path().join("package");
    fs::create_dir(&source).unwrap();
    package(&source);
    fs::write(source.join("resources/data.txt"), b"DEPENDENCY RETAINED").unwrap();
    let destination = temp.path().join("engine");
    fs::create_dir(&destination).unwrap();
    fs::write(destination.join("keep"), b"unchanged").unwrap();
    assert!(manifest::extract(&source, &destination).is_err());
    assert_eq!(fs::read(destination.join("keep")).unwrap(), b"unchanged");
    assert_eq!(fs::read_dir(&destination).unwrap().count(), 1);
}

#[test]
fn file_directory_collisions_are_rejected_before_copy() {
    let temp = tempfile::tempdir().unwrap();
    let mut value = package(temp.path());
    value.files.push(ManifestFile {
        path: "resources".into(),
        ..value.files[0].clone()
    });
    assert!(value.validate().is_err());
}

#[cfg(windows)]
#[test]
fn junction_destination_is_refused_without_touching_its_target() {
    let temp = tempfile::tempdir().unwrap();
    let source = temp.path().join("package");
    fs::create_dir(&source).unwrap();
    package(&source);
    let target = temp.path().join("existing-user-directory");
    fs::create_dir(&target).unwrap();
    fs::write(target.join("keep"), b"unchanged").unwrap();
    let junction = temp.path().join("engine");
    let output = std::process::Command::new("cmd.exe")
        .args(["/d", "/c", "mklink", "/J"])
        .arg(&junction)
        .arg(&target)
        .output()
        .unwrap();
    assert!(output.status.success(), "Could not create fixture junction");
    assert!(manifest::extract(&source, &junction).is_err());
    assert_eq!(fs::read(target.join("keep")).unwrap(), b"unchanged");
    assert_eq!(fs::read_dir(&target).unwrap().count(), 1);
    fs::remove_dir(junction).unwrap();
}

#[test]
fn recognizes_the_directory_only_ipc_method() {
    let request = r#"{"id":"ch_folder","method":"openDirectory","params":{"path":"C:\\Projetos"}}"#;
    assert!(ipc::parse(request).is_ok());
}

#[test]
fn desktop_actions_require_distinct_methods_and_no_arguments() {
    for method in ["minimize", "quit", "restart"] {
        let raw = json!({"id":"ch_window", "method":method, "params":{}});
        let request = ipc::parse(&raw.to_string()).unwrap();
        assert!(matches!(
            (method, request.method),
            ("minimize", ipc::Method::Minimize)
                | ("quit", ipc::Method::Quit)
                | ("restart", ipc::Method::Restart)
        ));
        ipc::no_arguments(request.params).unwrap();
        let mut invalid = raw;
        invalid["params"] = json!({"window": "other"});
        let invalid = ipc::parse(&invalid.to_string()).unwrap();
        assert!(ipc::no_arguments(invalid.params).is_err());
    }
    // close is a JS alias for minimize, never an additional shutdown opcode.
    assert!(ipc::parse(r#"{"id":"ch_window","method":"close"}"#).is_err());
}

#[cfg(windows)]
#[test]
fn shortcut_probe_distinguishes_absence_from_invalid_invocation_without_startup() {
    let temp = tempfile::tempdir().unwrap();
    let run = |args: &[&str]| {
        std::process::Command::new(env!("CARGO_BIN_EXE_CatHorizon"))
            .env("LOCALAPPDATA", temp.path())
            .arg("--activate-existing")
            .args(args)
            .output()
            .unwrap()
            .status
            .code()
    };
    assert_eq!(run(&[]), Some(3));
    assert_eq!(run(&["unexpected"]), Some(1));
    for (arguments, code) in [
        (&["--request-exit"][..], 3),
        (&["--request-exit", "extra"][..], 1),
    ] {
        let result = std::process::Command::new(env!("CARGO_BIN_EXE_CatHorizon"))
            .env("LOCALAPPDATA", temp.path())
            .args(arguments)
            .output()
            .unwrap();
        assert_eq!(result.status.code(), Some(code));
    }
    assert!(!temp.path().join("CatHorizon").exists());
}

#[cfg(windows)]
#[test]
fn open_directory_accepts_existing_folders_and_rejects_files_and_missing_paths() {
    use cathorizon_desktop::paths::local_existing_directory;

    let temp = tempfile::tempdir().unwrap();
    let folder = temp.path().join("Pasta com espaços");
    let file = temp.path().join("notas.txt");
    fs::create_dir(&folder).unwrap();
    fs::write(&file, b"test").unwrap();
    assert_eq!(
        local_existing_directory(folder.to_str().unwrap()).unwrap(),
        folder
    );
    assert!(local_existing_directory(file.to_str().unwrap()).is_err());
    assert!(local_existing_directory(temp.path().join("ausente").to_str().unwrap()).is_err());
    assert!(local_existing_directory(r"\\servidor\pasta").is_err());
}

#[test]
fn ipc_allowlist_and_envelope_are_strict() {
    assert!(
        ipc::parse(r#"{"id":"ch_1","method":"themeGet","params":{},"token":"private"}"#).is_ok()
    );
    for raw in [
        r#"{"id":"x","method":"executeShell","params":{}}"#,
        r#"{"id":"bad()","method":"restart","params":{}}"#,
        r#"{"id":"x","method":"restart","params":[]}"#,
        r#"{"id":"x","method":"restart","params":{},"extra":1}"#,
    ] {
        assert!(ipc::parse(raw).is_err());
    }
    assert!(ipc::no_arguments(json!({"command":"cmd.exe"})).is_err());
    let failure = Response::from_result("ch_1".into(), Err(anyhow::anyhow!("denied")));
    assert_eq!(
        serde_json::to_value(failure).unwrap(),
        json!({"id":"ch_1","ok":false,"result":null,"error":"denied"})
    );
    let success = Response::from_result("ch_2".into(), Ok(json!(["C:\\chosen"])));
    assert_eq!(
        serde_json::to_value(success).unwrap(),
        json!({"id":"ch_2","ok":true,"result":["C:\\chosen"],"error":null})
    );
}

#[test]
fn external_schemes_and_theme_values_are_validated() {
    for url in [
        "https://example.com/help",
        "http://127.0.0.1:4000",
        "mailto:user@example.com",
    ] {
        assert!(ipc::external_url(url).is_ok());
    }
    for url in [
        "javascript:alert(1)",
        "file:///C:/Windows/system32/cmd.exe",
        "shell:AppsFolder",
        "https://user:secret@example.com",
        "https://example.com/\n",
    ] {
        assert!(ipc::external_url(url).is_err());
    }
    assert!(ipc::theme_id("cathorizon-dark").is_ok());
    assert!(ipc::theme_id("../../config").is_err());
}

#[test]
fn dialog_arguments_reject_unknown_or_oversized_values() {
    assert!(serde_json::from_value::<ipc::DialogOptions>(json!({"command":"cmd.exe"})).is_err());
    let save: ipc::DialogOptions = serde_json::from_value(
        json!({"content":"real file content","filters":[{"name":"Text","extensions":["txt"]}]}),
    )
    .unwrap();
    assert!(save.validate(true).is_ok());
    assert!(save.validate(false).is_err());
    let picker: ipc::DialogOptions = serde_json::from_value(
        json!({"title":"Select JSON","multiple":true,"extensions":["json"]}),
    )
    .unwrap();
    assert!(picker.validate(false).is_ok());
    let export: ipc::DialogOptions = serde_json::from_value(
        json!({"defaultPath":"session.json","content":"{\n  \"title\": \"Sessão\"\n}"}),
    )
    .unwrap();
    assert!(export.validate(true).is_ok());
    assert_eq!(
        file_dialog::default_path("session.json").unwrap(),
        Path::new("session.json")
    );
    for hint in [
        "../session.json",
        "exports/session.json",
        "C:session.json",
        "\\\\server\\export.json",
    ] {
        let invalid: ipc::DialogOptions =
            serde_json::from_value(json!({"defaultPath":hint})).unwrap();
        assert!(
            invalid.validate(false).is_err(),
            "Unexpected path hint: {hint}"
        );
    }
    let invalid_extensions: ipc::DialogOptions =
        serde_json::from_value(json!({"extensions":["../exe"]})).unwrap();
    assert!(invalid_extensions.validate(false).is_err());
    let malicious: ipc::DialogOptions =
        serde_json::from_value(json!({"filters":[{"name":"bad","extensions":["../exe"]}]}))
            .unwrap();
    assert!(malicious.validate(false).is_err());
}

#[test]
fn save_file_returns_boolean_only_after_real_write_and_propagates_failure() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("chosen-session.json");
    let content = "{\n  \"title\": \"Sessão\"\n}\n";
    fs::write(&path, b"previous export").unwrap();
    assert_eq!(
        serde_json::to_value(file_dialog::save_selected(Some(&path), content).unwrap()).unwrap(),
        json!(true)
    );
    assert_eq!(fs::read_to_string(&path).unwrap(), content);
    assert_eq!(
        serde_json::to_value(file_dialog::save_selected(None, "cancelled content").unwrap())
            .unwrap(),
        json!(false)
    );
    assert_eq!(fs::read_to_string(&path).unwrap(), content);
    assert!(
        file_dialog::save_selected(Some(&temp.path().join("missing/export.json")), content)
            .is_err()
    );
    assert_eq!(fs::read_dir(temp.path()).unwrap().count(), 1);
}

#[test]
fn path_namespace_is_isolated() {
    let paths = AppPaths::under("C:/isolated/CatHorizon".into());
    for path in [
        &paths.config,
        &paths.data,
        &paths.state,
        &paths.cache,
        &paths.webview,
        &paths.engine,
    ] {
        assert!(path.starts_with(&paths.root));
    }
}

fn info_server(pid: u32, fallback: bool) -> (Connection, thread::JoinHandle<()>) {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let origin = format!("http://{}", listener.local_addr().unwrap());
    let thread = thread::spawn(move || {
        let rounds = if fallback { 2 } else { 1 };
        for index in 0..rounds {
            let (mut socket, _) = listener.accept().unwrap();
            socket
                .set_read_timeout(Some(std::time::Duration::from_secs(3)))
                .unwrap();
            let mut request = [0u8; 8192];
            let count = socket.read(&mut request).unwrap();
            let request = String::from_utf8_lossy(&request[..count]);
            assert!(request.starts_with("GET /api/info HTTP/1.1"));
            if fallback && index == 0 {
                socket.write_all(b"HTTP/1.1 401 Unauthorized\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").unwrap();
            } else {
                let body = json!({"pid":pid,"version":"fixture"}).to_string();
                write!(socket, "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", body.len(), body).unwrap();
            }
        }
    });
    (
        Connection {
            origin,
            username: "random-host-user".into(),
            password: "private-test-password".into(),
        },
        thread,
    )
}

#[test]
fn readiness_checks_exact_child_pid() {
    let (connection, thread) = info_server(1234, false);
    assert!(sidecar::readiness(&ureq::Agent::new(), &connection, 5678).is_err());
    thread.join().unwrap();
}

#[test]
fn readiness_surfaces_fixed_username_compatibility() {
    let (connection, thread) = info_server(1234, true);
    assert!(sidecar::readiness(&ureq::Agent::new(), &connection, 1234).unwrap());
    thread.join().unwrap();
}

#[test]
fn self_test_does_not_need_engine_or_profile() {
    let result = std::process::Command::new(env!("CARGO_BIN_EXE_CatHorizon"))
        .arg("--self-test")
        .output()
        .unwrap();
    assert!(result.status.success());
    let result: serde_json::Value = serde_json::from_slice(&result.stdout).unwrap();
    assert_eq!(result["ok"], true);
    assert_eq!(result["engine_started"], false);
    assert_eq!(result["profile_modified"], false);
}

#[test]
fn launch_verified_installer_ipc_and_version_validation_are_strict() {
    let parsed = ipc::parse(
        r#"{"id":"ch_upd","method":"launchVerifiedInstaller","params":{"version":"0.2.0"},"token":"tok"}"#,
    )
    .unwrap();
    let arg: ipc::VerifiedInstallerArgument = serde_json::from_value(parsed.params).unwrap();
    assert_eq!(arg.version, "0.2.0");
    assert!(serde_json::from_value::<ipc::VerifiedInstallerArgument>(
        json!({"version":"0.2.0","extra":true})
    )
    .is_err());

    for valid in ["0.2.0", "1.2.3-rc1", "2.10.4.1", "0.2.0-beta2"] {
        assert!(
            ipc::update_version(valid).is_ok(),
            "Expected valid version: {valid}"
        );
    }
    for invalid in [
        "",
        "v0.2.0",
        "0.2",
        "0.2.",
        "0.2.0-",
        "0.2.0..1",
        "../0.2.0",
        "0.2.0/../evil",
        "0.2.0\\evil",
        "0.2.0\0",
        "0.2.0 ",
        "0.2.0-rc.1",
        "0.2.0+meta",
    ] {
        assert!(
            ipc::update_version(invalid).is_err(),
            "Expected rejected version: {invalid}"
        );
    }
}

#[cfg(windows)]
fn synthetic_pe64(size: usize, machine: u16, optional_magic: u16) -> Vec<u8> {
    let mut bytes = vec![0u8; size.max(1024)];
    bytes[0..2].copy_from_slice(b"MZ");
    let pe_offset: u32 = 0x80;
    bytes[60..64].copy_from_slice(&pe_offset.to_le_bytes());
    let off = pe_offset as usize;
    bytes[off..off + 4].copy_from_slice(b"PE\0\0");
    bytes[off + 4..off + 6].copy_from_slice(&machine.to_le_bytes());
    bytes[off + 20..off + 22].copy_from_slice(&0x00F0u16.to_le_bytes());
    bytes[off + 24..off + 26].copy_from_slice(&optional_magic.to_le_bytes());
    bytes
}

#[cfg(windows)]
fn stage_update(
    paths: &AppPaths,
    version: &str,
    payload: &[u8],
    repo: &str,
    meta_version: &str,
    override_sha: Option<&str>,
) -> std::path::PathBuf {
    let dir = paths.cache.join("updates").join(version);
    fs::create_dir_all(&dir).unwrap();
    let setup = dir.join("CatHorizon-Setup.exe");
    fs::write(&setup, payload).unwrap();
    let (size, actual_sha) = manifest::digest(&setup).unwrap();
    let meta = json!({
        "version": meta_version,
        "file": "CatHorizon-Setup.exe",
        "sha256": override_sha.unwrap_or(&actual_sha),
        "size": size,
        "repo": repo,
        "verifiedAt": "2026-12-08T00:00:00Z"
    });
    fs::write(
        dir.join("verified.json"),
        serde_json::to_vec(&meta).unwrap(),
    )
    .unwrap();
    setup
}

#[cfg(windows)]
#[test]
fn pe64_validation_accepts_amd64_pe32_plus_and_rejects_invalid_binaries() {
    let temp = tempfile::tempdir().unwrap();
    let valid = temp.path().join("valid-x64.exe");
    fs::write(&valid, synthetic_pe64(2048, 0x8664, 0x020b)).unwrap();
    assert!(platform::validate_pe64(&valid).is_ok());

    let pe32 = temp.path().join("x86.exe");
    fs::write(&pe32, synthetic_pe64(2048, 0x014c, 0x010b)).unwrap();
    assert!(platform::validate_pe64(&pe32).is_err());

    let wrong_magic = temp.path().join("wrong-magic.exe");
    fs::write(&wrong_magic, synthetic_pe64(2048, 0x8664, 0x010b)).unwrap();
    assert!(platform::validate_pe64(&wrong_magic).is_err());

    let script = temp.path().join("not-pe.exe");
    fs::write(&script, b"@echo off\r\ncalc.exe\r\n").unwrap();
    assert!(platform::validate_pe64(&script).is_err());

    let truncated = temp.path().join("truncated.exe");
    fs::write(&truncated, b"MZshort").unwrap();
    assert!(platform::validate_pe64(&truncated).is_err());
}

#[cfg(windows)]
#[test]
fn verify_staged_installer_enforces_hash_pe64_repo_version_and_links() {
    let temp = tempfile::tempdir().unwrap();
    let paths = AppPaths::under(temp.path().join("CatHorizon"));
    paths.create().unwrap();

    // Valid staged installer passes
    let good_bytes = synthetic_pe64(4096, 0x8664, 0x020b);
    let expected = stage_update(
        &paths,
        "0.2.0",
        &good_bytes,
        "Drakksz/CatHorizon",
        "0.2.0",
        None,
    );
    assert_eq!(
        desktop::verify_staged_installer(&paths, "0.2.0").unwrap(),
        expected
    );

    // Tampered file bytes fail SHA-256 verification
    let mut tampered = good_bytes.clone();
    tampered[2048] ^= 0xFF;
    fs::write(&expected, &tampered).unwrap();
    assert!(desktop::verify_staged_installer(&paths, "0.2.0").is_err());

    // Wrong repository in verified.json fails
    stage_update(
        &paths,
        "0.2.1",
        &good_bytes,
        "RyanNXZ9/OpenNexus",
        "0.2.1",
        None,
    );
    assert!(desktop::verify_staged_installer(&paths, "0.2.1").is_err());

    // Mismatched version in verified.json fails
    stage_update(
        &paths,
        "0.2.2",
        &good_bytes,
        "Drakksz/CatHorizon",
        "0.2.9",
        None,
    );
    assert!(desktop::verify_staged_installer(&paths, "0.2.2").is_err());

    // Non-PE payload fails even when SHA-256 matches
    let non_pe = vec![b'A'; 4096];
    stage_update(
        &paths,
        "0.2.3",
        &non_pe,
        "Drakksz/CatHorizon",
        "0.2.3",
        None,
    );
    assert!(desktop::verify_staged_installer(&paths, "0.2.3").is_err());

    // Traversal version string fails
    assert!(desktop::verify_staged_installer(&paths, "../0.2.0").is_err());

    // Junction in updates directory is refused
    let outside = temp.path().join("outside-update");
    fs::create_dir_all(&outside).unwrap();
    let outside_setup = outside.join("CatHorizon-Setup.exe");
    fs::write(&outside_setup, &good_bytes).unwrap();
    let (size, sha) = manifest::digest(&outside_setup).unwrap();
    fs::write(
        outside.join("verified.json"),
        serde_json::to_vec(&json!({
            "version": "0.2.4",
            "file": "CatHorizon-Setup.exe",
            "sha256": sha,
            "size": size,
            "repo": "Drakksz/CatHorizon",
            "verifiedAt": "2026-12-08T00:00:00Z"
        }))
        .unwrap(),
    )
    .unwrap();
    let junction = paths.cache.join("updates").join("0.2.4");
    let link = std::process::Command::new("cmd.exe")
        .args(["/d", "/c", "mklink", "/J"])
        .arg(&junction)
        .arg(&outside)
        .output()
        .unwrap();
    assert!(link.status.success(), "Could not create fixture junction");
    assert!(desktop::verify_staged_installer(&paths, "0.2.4").is_err());
    fs::remove_dir(junction).unwrap();
}

#[cfg(windows)]
#[test]
fn window_geometry_clamps_bounds_and_persists_safely() {
    let temp = tempfile::tempdir().unwrap();
    let config = temp.path().join("config");
    fs::create_dir_all(&config).unwrap();

    assert_eq!(
        desktop::load_window_geometry(&config),
        WindowGeometry::default()
    );

    let clamped = WindowGeometry {
        width: 120.0,
        height: 99999.0,
        maximized: true,
    }
    .sanitized();
    assert_eq!(clamped.width, 640.0);
    assert_eq!(clamped.height, 4320.0);
    assert!(clamped.maximized);

    let saved = WindowGeometry {
        width: 1440.0,
        height: 900.0,
        maximized: false,
    };
    desktop::save_window_geometry(&config, saved).unwrap();
    assert_eq!(desktop::load_window_geometry(&config), saved);

    // Corrupt or oversized file falls back safely to defaults
    fs::write(config.join("window.json"), b"not-json").unwrap();
    assert_eq!(
        desktop::load_window_geometry(&config),
        WindowGeometry::default()
    );

    // Monitor clamping preserves sanitized() contract while fitting high-DPI / laptop displays
    let laptop_150 = WindowGeometry::default().clamped_to_monitor(1280.0, 720.0);
    assert_eq!(laptop_150.width, 1256.0);
    assert_eq!(laptop_150.height, 632.0);

    let full_hd_100 = WindowGeometry::default().clamped_to_monitor(1920.0, 1080.0);
    assert_eq!(full_hd_100.width, 1280.0);
    assert_eq!(full_hd_100.height, 800.0);

    let oversized = WindowGeometry {
        width: 2560.0,
        height: 1440.0,
        maximized: false,
    }
    .clamped_to_monitor(1366.0, 768.0);
    assert_eq!(oversized.width, 1342.0);
    assert_eq!(oversized.height, 680.0);

    let invalid_monitor = WindowGeometry::default().clamped_to_monitor(f64::NAN, -1.0);
    assert_eq!(invalid_monitor, WindowGeometry::default());
}

#[cfg(windows)]
#[test]
fn reject_links_skips_drive_prefix_and_handles_verbatim_paths() {
    use cathorizon_desktop::paths::reject_links;

    assert!(reject_links(Path::new("C:")).is_ok());
    let temp = tempfile::tempdir().unwrap();
    let file = temp.path().join("ok.txt");
    fs::write(&file, b"ok").unwrap();
    assert!(reject_links(&file).is_ok());
    let verbatim = Path::new(&format!(r"\\?\{}", file.display())).to_path_buf();
    assert!(reject_links(&verbatim).is_ok());
}

#[test]
fn manifest_verification_and_locate_honor_cancellation() {
    use std::sync::atomic::AtomicBool;

    let temp = tempfile::tempdir().unwrap();
    let engine = temp.path().join("engine");
    fs::create_dir(&engine).unwrap();
    let parsed = package(&engine);

    let active = AtomicBool::new(false);
    assert!(parsed.verify_cancellable(&engine, &active).is_ok());
    assert!(manifest::locate_cancellable(&temp.path().join("absent"), &engine, &active).is_ok());

    let cancelled = AtomicBool::new(true);
    assert!(parsed.verify_cancellable(&engine, &cancelled).is_err());
    assert!(manifest::digest_cancellable(&engine.join("opencode-cli.exe"), &cancelled).is_err());
    assert!(
        manifest::locate_cancellable(&temp.path().join("absent"), &engine, &cancelled).is_err()
    );
}
