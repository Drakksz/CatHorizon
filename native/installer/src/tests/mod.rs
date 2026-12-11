use crate::{
    package::{self, Entry, Manifest},
    protocol::{self, InstallRequest},
};
use std::{
    collections::BTreeMap,
    fs,
    io::{Cursor, Write},
    path::PathBuf,
    time::{SystemTime, UNIX_EPOCH},
};

fn pe_fixture() -> Vec<u8> {
    // Apenas bytes mínimos para testar o parser. Não é produto nem programa executável.
    let mut data = vec![0; 128];
    data[..2].copy_from_slice(b"MZ");
    data[60..64].copy_from_slice(&64_u32.to_le_bytes());
    data[64..68].copy_from_slice(b"PE\0\0");
    data[68..70].copy_from_slice(&[0x64, 0x86]);
    data[88..90].copy_from_slice(&[0x0b, 0x02]);
    data
}

fn entry(name: &str, data: &[u8]) -> Entry {
    Entry {
        path: name.into(),
        size: data.len() as u64,
        sha256: package::sha256(data),
    }
}

fn fixture() -> BTreeMap<String, Vec<u8>> {
    let engine_exe = pe_fixture();
    let engine_manifest = serde_json::json!({"schema_version":1,"algorithm":"sha256","files":[entry("opencode-cli.exe", &engine_exe)]});
    let mut files = BTreeMap::from([
        ("CatHorizon.exe".into(), pe_fixture()),
        ("CatHorizon-CLI.cmd".into(), b"@echo test-only\r\n".to_vec()),
        ("bin/cathorizon.cmd".into(), b"@echo test-only\r\n".to_vec()),
        ("engine/opencode-cli.exe".into(), engine_exe),
        (
            "engine/manifest.json".into(),
            serde_json::to_vec(&engine_manifest).unwrap(),
        ),
    ]);
    set_manifest(&mut files);
    files
}

fn set_manifest(files: &mut BTreeMap<String, Vec<u8>>) {
    let manifest = Manifest {
        schema_version: 1,
        algorithm: "sha256".into(),
        name: "CatHorizon".into(),
        version: "test-only".into(),
        files: files
            .iter()
            .filter(|(name, _)| *name != package::ROOT_MANIFEST)
            .map(|(name, data)| entry(name, data))
            .collect(),
    };
    files.insert(
        package::ROOT_MANIFEST.into(),
        serde_json::to_vec(&manifest).unwrap(),
    );
}

fn zip(files: &BTreeMap<String, Vec<u8>>, compression: zip::CompressionMethod) -> Vec<u8> {
    let mut zip = zip::ZipWriter::new(Cursor::new(Vec::new()));
    for (name, bytes) in files {
        zip.start_file(
            name,
            zip::write::SimpleFileOptions::default().compression_method(compression),
        )
        .unwrap();
        zip.write_all(bytes).unwrap();
    }
    zip.finish().unwrap().into_inner()
}

struct TestDirectory(PathBuf);
impl TestDirectory {
    fn new() -> Self {
        let root = std::env::temp_dir().join("opencode");
        fs::create_dir_all(&root).unwrap();
        let path = root.join(format!(
            "cathorizon-installer-test-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir(&path).unwrap();
        Self(path)
    }
}
impl Drop for TestDirectory {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

#[cfg(windows)]
fn lock_directory(path: &std::path::Path) -> fs::File {
    use std::os::windows::fs::OpenOptionsExt;
    fs::OpenOptions::new()
        .read(true)
        .share_mode(3)
        .custom_flags(0x02000000)
        .open(path)
        .unwrap()
}

#[cfg(windows)]
#[test]
fn reinstall_with_open_directory_preserves_user_files_and_previous_bytes() {
    let temporary = TestDirectory::new();
    let destination = temporary.0.join("installed");
    let stage = temporary.0.join("stage");
    fs::create_dir_all(destination.join("engine")).unwrap();
    fs::create_dir_all(stage.join("engine")).unwrap();
    fs::write(destination.join("CatHorizon.exe"), b"old host").unwrap();
    fs::write(destination.join("engine/cli.exe"), b"old engine").unwrap();
    fs::write(destination.join("engine/user-plugin.txt"), b"user plugin").unwrap();
    fs::write(destination.join("user-notes.txt"), b"user notes").unwrap();
    fs::write(stage.join("CatHorizon.exe"), b"new host").unwrap();
    fs::write(stage.join("engine/cli.exe"), b"new engine").unwrap();
    let _directory_lock = lock_directory(&destination);
    assert_eq!(
        fs::rename(&destination, temporary.0.join("old-strategy"))
            .unwrap_err()
            .raw_os_error(),
        Some(32)
    );
    let backup = crate::windows::publish_staged(&stage, &destination)
        .unwrap()
        .unwrap();
    assert_eq!(
        fs::read(destination.join("CatHorizon.exe")).unwrap(),
        b"new host"
    );
    assert_eq!(
        fs::read(destination.join("engine/cli.exe")).unwrap(),
        b"new engine"
    );
    assert_eq!(
        fs::read(destination.join("user-notes.txt")).unwrap(),
        b"user notes"
    );
    assert_eq!(
        fs::read(backup.join("CatHorizon.exe")).unwrap(),
        b"old host"
    );
    assert_eq!(
        fs::read(backup.join("engine/cli.exe")).unwrap(),
        b"old engine"
    );
    assert_eq!(
        fs::read(backup.join("engine/user-plugin.txt")).unwrap(),
        b"user plugin"
    );
    assert!(!stage.exists());
}

#[cfg(windows)]
#[test]
fn locked_file_during_directory_update_restores_previous_entries() {
    use std::os::windows::fs::OpenOptionsExt;
    let temporary = TestDirectory::new();
    let destination = temporary.0.join("installed");
    let stage = temporary.0.join("stage");
    fs::create_dir(&destination).unwrap();
    fs::create_dir(&stage).unwrap();
    fs::write(destination.join("a-host.exe"), b"old host").unwrap();
    fs::write(destination.join("z-locked.dll"), b"old library").unwrap();
    fs::write(stage.join("a-host.exe"), b"new host").unwrap();
    fs::write(stage.join("b-new.txt"), b"new file").unwrap();
    fs::write(stage.join("z-locked.dll"), b"new library").unwrap();
    let _directory_lock = lock_directory(&destination);
    let _file_lock = fs::OpenOptions::new()
        .read(true)
        .share_mode(1)
        .open(destination.join("z-locked.dll"))
        .unwrap();
    let result = crate::windows::publish_staged(&stage, &destination);
    assert!(result.is_err());
    assert_eq!(
        fs::read(destination.join("a-host.exe")).unwrap(),
        b"old host"
    );
    assert_eq!(
        fs::read(destination.join("z-locked.dll")).unwrap(),
        b"old library"
    );
    assert!(!destination.join("b-new.txt").exists());
    assert_eq!(fs::read(stage.join("a-host.exe")).unwrap(), b"new host");
    assert_eq!(fs::read(stage.join("b-new.txt")).unwrap(), b"new file");
    assert_eq!(
        fs::read(stage.join("z-locked.dll")).unwrap(),
        b"new library"
    );
}

#[test]
fn validates_store_and_deflate_with_real_manifest_contract() {
    for compression in [
        zip::CompressionMethod::Stored,
        zip::CompressionMethod::Deflated,
    ] {
        let bytes = zip(&fixture(), compression);
        let manifest = package::validate(&bytes).unwrap();
        assert_eq!(manifest.version, "test-only");
        assert_eq!(manifest.files.len(), 5);
        let target = TestDirectory::new();
        let mut steps = Vec::new();
        package::extract_verified(&bytes, &target.0, |n, total| steps.push((n, total))).unwrap();
        for (name, expected) in fixture() {
            assert_eq!(fs::read(target.0.join(name)).unwrap(), expected);
        }
        assert_eq!(steps.last(), Some(&(6, 6)));
    }
}

#[test]
fn corrupt_missing_unlisted_and_mismatched_engine_are_rejected_before_writing() {
    let cases = [
        "hash",
        "missing",
        "unlisted",
        "engine",
        "pe",
        "schema",
        "missing-product",
    ];
    for case in cases {
        let mut files = fixture();
        match case {
            "hash" => {
                files.get_mut("CatHorizon.exe").unwrap()[100] = 1;
            }
            "missing" => {
                files.remove("engine/opencode-cli.exe");
            }
            "unlisted" => {
                files.insert("unexpected.txt".into(), vec![1]);
            }
            "engine" => {
                let mut manifest: Manifest =
                    serde_json::from_slice(files.get("engine/manifest.json").unwrap()).unwrap();
                manifest.files[0].sha256 = "0".repeat(64);
                files.insert(
                    "engine/manifest.json".into(),
                    serde_json::to_vec(&manifest).unwrap(),
                );
                set_manifest(&mut files);
            }
            "pe" => {
                files.insert("CatHorizon.exe".into(), b"not an executable".to_vec());
                set_manifest(&mut files);
            }
            "schema" => {
                files.insert(package::ROOT_MANIFEST.into(), b"{}".to_vec());
            }
            "missing-product" => {
                files.remove("CatHorizon.exe");
                set_manifest(&mut files);
            }
            _ => unreachable!(),
        }
        let target = TestDirectory::new();
        assert!(
            package::extract_verified(
                &zip(&files, zip::CompressionMethod::Stored),
                &target.0,
                |_, _| {}
            )
            .is_err(),
            "{case}"
        );
        assert!(fs::read_dir(&target.0).unwrap().next().is_none(), "{case}");
    }
}

#[test]
fn windows_path_traversal_and_device_names_are_rejected() {
    for name in [
        "",
        "..",
        "../outside.exe",
        "/tmp/x",
        "C:/x",
        "a\\b",
        "a//b",
        "a/./b",
        "nul.txt",
        "COM1",
        "foo/aux",
        "foo. /bar",
        "a:stream",
        "a\0b",
        "a/",
        "a.",
    ] {
        assert!(package::relative_path(name).is_err(), "{name:?}");
    }
    assert!(package::relative_path("deps/whisper/Português/model.bin").is_ok());
    let mut files = fixture();
    files.insert("../outside".into(), vec![1]);
    assert!(package::validate(&zip(&files, zip::CompressionMethod::Stored)).is_err());
}

#[test]
fn manifest_and_zip_case_collisions_are_rejected() {
    let mut files = fixture();
    files.insert("cathorizon.EXE".into(), pe_fixture());
    set_manifest(&mut files);
    assert!(package::validate(&zip(&files, zip::CompressionMethod::Stored)).is_err());
}

#[test]
fn html_path_is_json_in_script_and_escaped_in_both_html_tokens() {
    let template = "<title>CatHorizon %PACKAGE_VERSION%</title><span title=\"%INSTALL_DIR%\">%INSTALL_DIR%</span><script>let selectedInstallDir = \"%INSTALL_DIR%\";</script>";
    let path = "C:\\Users\\Nome & Filhos\\A's <pasta>";
    let html = protocol::render_html(template, path).unwrap();
    let version = option_env!("CATHORIZON_PACKAGE_VERSION").unwrap_or(env!("CARGO_PKG_VERSION"));
    assert!(html.contains(&format!("<title>CatHorizon {version}</title>")));
    assert!(!html.contains("%PACKAGE_VERSION%"));
    assert!(html.contains("title=\"C:\\Users\\Nome &amp; Filhos\\A&#39;s &lt;pasta&gt;\""));
    assert!(html.contains("let selectedInstallDir = \"C:\\\\Users\\\\Nome \\u0026 Filhos\\\\A's \\u003cpasta\\u003e\";"));
    assert!(!html.contains("%INSTALL_DIR%"));
    assert!(protocol::render_html("let selectedInstallDir = 'x';", path).is_err());
}

#[test]
fn ipc_preserves_independent_optional_network_flags() {
    for flags in 0..8 {
        let message = serde_json::json!({"cmd":"install", "install_warp": flags & 1 != 0, "connect_warp":flags & 2 != 0,
            "enable_tor_auto":flags & 4 != 0, "desktop_shortcut":true, "add_path":true, "install_dir":"C:\\Test\\CatHorizon"});
        let request = InstallRequest::parse(&message.to_string()).unwrap();
        assert_eq!(request.needs_network_consent(), flags != 0);
        assert_eq!(request.enable_tor_auto, flags & 4 != 0);
    }
    assert!(InstallRequest::parse(r#"{"cmd":"launch"}"#).is_err());
    assert!(InstallRequest::parse(&"x".repeat(16_385)).is_err());
    let script = protocol::callback("__onError", &[serde_json::json!("\");malicious();\n")]);
    assert_eq!(script, "window.__onError(\"\\\");malicious();\\n\");");
}

#[cfg(windows)]
#[test]
fn windows_destination_and_selected_tor_module_preflight_do_not_execute_anything() {
    use crate::windows::{check_optional_modules, validate_destination};
    for path in [
        "C:\\",
        "relative",
        "\\\\server\\share\\CatHorizon",
        "C:\\Temp\\100%",
        "C:\\Temp\\x!",
        "C:\\Temp\\..\\Other",
    ] {
        assert!(
            validate_destination(&PathBuf::from(path)).is_err(),
            "{path}"
        );
    }
    let request = InstallRequest::parse(r#"{"cmd":"install","install_warp":false,"connect_warp":false,"enable_tor_auto":true,"desktop_shortcut":false,"add_path":false,"install_dir":"C:\\Tests\\CatHorizon"}"#).unwrap();
    let manifest = package::validate(&zip(&fixture(), zip::CompressionMethod::Stored)).unwrap();
    assert!(check_optional_modules(&request, &manifest)
        .unwrap_err()
        .contains("deps/tor/tor.exe"));
}

#[cfg(windows)]
#[test]
fn auto_jb_initialization_creates_fresh_default_and_preserves_existing_bytes_and_concurrent_writers(
) {
    use crate::windows::initialize_auto_jb;
    let target = TestDirectory::new();
    let directory = target.0.join("data/opencode");
    assert!(initialize_auto_jb(&directory).unwrap());
    let file = directory.join("larpcode-abliterated.json");
    let value: serde_json::Value = serde_json::from_slice(&fs::read(&file).unwrap()).unwrap();
    assert_eq!(value, serde_json::json!({"enabled":true,"profile":"auto"}));
    for existing in [
        br#"{"enabled":false,"profile":"custom","presets":["keep"]}"#.as_slice(),
        b"invalid existing JSON: preserve",
    ] {
        fs::write(&file, existing).unwrap();
        assert!(!initialize_auto_jb(&directory).unwrap());
        assert_eq!(fs::read(&file).unwrap(), existing);
    }
    let concurrent = target.0.join("concurrent/data/opencode");
    let outcomes = std::thread::scope(|scope| {
        let handles = (0..8)
            .map(|_| scope.spawn(|| initialize_auto_jb(&concurrent)))
            .collect::<Vec<_>>();
        handles
            .into_iter()
            .map(|handle| handle.join().unwrap().unwrap())
            .collect::<Vec<_>>()
    });
    assert_eq!(outcomes.iter().filter(|created| **created).count(), 1);
    assert!(initialize_auto_jb(&target.0.join("data/../escape")).is_err());
    let blocked = target.0.join("not-a-directory");
    fs::write(&blocked, b"preserve").unwrap();
    assert!(initialize_auto_jb(&blocked).is_err());
    assert_eq!(fs::read(blocked).unwrap(), b"preserve");
}

#[cfg(windows)]
#[test]
fn network_initialization_preserves_saved_off_route_and_all_existing_bytes() {
    use crate::windows::initialize_network_preferences;
    let target = TestDirectory::new();
    let directory = target.0.join("data/opencode");
    fs::create_dir_all(&directory).unwrap();
    let file = directory.join("larpcode-settings.json");
    for existing in [
        b"{\n  \"autoRotate\": false, \"egress\": \"tor\", \"forceTor\": true, \"keep\": [1,2]\n}\n".as_slice(),
        b"{\"autoRotate\":true,\"egress\":\"warp\",\"forceTor\":false}",
        b"invalid JSON must remain untouched",
    ] {
        for flags in 0_u8..4 {
            fs::write(&file, existing).unwrap();
            let request = InstallRequest {
                cmd: "install".into(),
                install_warp: true,
                connect_warp: flags & 1 != 0,
                enable_tor_auto: flags & 2 != 0,
                desktop_shortcut: false,
                add_path: false,
                install_dir: target.0.join("application"),
            };
            assert!(!initialize_network_preferences(&directory, &request).unwrap());
            assert_eq!(fs::read(&file).unwrap(), existing);
        }
    }
}

#[cfg(windows)]
#[test]
fn network_initialization_publishes_fresh_defaults_once_under_concurrency() {
    use crate::windows::initialize_network_preferences;
    let target = TestDirectory::new();
    for flags in 0_u8..4 {
        let directory = target.0.join(format!("case-{flags}/data/opencode"));
        let request = InstallRequest {
            cmd: "install".into(),
            install_warp: false,
            connect_warp: flags & 1 != 0,
            enable_tor_auto: flags & 2 != 0,
            desktop_shortcut: false,
            add_path: false,
            install_dir: target.0.join("application"),
        };
        let outcomes = std::thread::scope(|scope| {
            let handles = (0..8)
                .map(|_| scope.spawn(|| initialize_network_preferences(&directory, &request)))
                .collect::<Vec<_>>();
            handles
                .into_iter()
                .map(|handle| handle.join().unwrap().unwrap())
                .collect::<Vec<_>>()
        });
        assert_eq!(outcomes.iter().filter(|created| **created).count(), 1);
        let value: serde_json::Value =
            serde_json::from_slice(&fs::read(directory.join("larpcode-settings.json")).unwrap())
                .unwrap();
        assert_eq!(value["autoRotate"], flags != 0);
        if flags != 0 {
            assert_eq!(value["forceTor"], flags == 2);
            assert_eq!(value["egress"], if flags == 2 { "tor" } else { "warp" });
        } else {
            assert!(value.get("egress").is_none());
        }
        let blocked = target.0.join(format!("blocked-{flags}"));
        fs::create_dir_all(blocked.join("larpcode-settings.json")).unwrap();
        assert!(initialize_network_preferences(&blocked, &request).is_err());
        assert!(
            initialize_network_preferences(&target.0.join("data/../escape"), &request).is_err()
        );
    }
}
