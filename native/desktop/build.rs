fn main() {
    // This host is independently implemented. Version metadata describes this build only.
    println!("cargo:rerun-if-changed=ui/splash.html");
    println!("cargo:rerun-if-changed=ui/window-icon.rgba");
    println!("cargo:rerun-if-changed=src/bridge.js");
    println!("cargo:rerun-if-env-changed=CATHORIZON_BUILD_REVISION");
    let revision = std::env::var("CATHORIZON_BUILD_REVISION").unwrap_or_else(|_| "local".into());
    assert!(
        revision.len() <= 80
            && revision
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || "._-".contains(c)),
        "Invalid build revision"
    );
    println!("cargo:rustc-env=CATHORIZON_BUILD_REVISION={revision}");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        embed_windows_resources();
    }
}

fn embed_windows_resources() {
    use std::{fs, path::PathBuf, process::Command};

    assert_eq!(
        std::env::var("CARGO_CFG_TARGET_ENV").as_deref(),
        Ok("msvc"),
        "The CatHorizon Windows host requires the MSVC toolchain"
    );
    println!("cargo:rerun-if-env-changed=RC");
    let manifest = PathBuf::from(std::env::var_os("CARGO_MANIFEST_DIR").unwrap());
    let icon = manifest.join("../../assets/cathorizon.ico");
    println!("cargo:rerun-if-changed={}", icon.display());
    assert!(
        icon.is_file(),
        "Missing CatHorizon cat icon: {}",
        icon.display()
    );
    // Forward slashes avoid RC string escape sequences. The resource is resolved from
    // this crate, so rebuilding from a source ZIP does not depend on the caller's cwd.
    let icon_path = icon
        .to_str()
        .expect("Icon path is not UTF-8")
        .replace('\\', "/");
    let version = env!("CARGO_PKG_VERSION");
    let major = env!("CARGO_PKG_VERSION_MAJOR");
    let minor = env!("CARGO_PKG_VERSION_MINOR");
    let patch = env!("CARGO_PKG_VERSION_PATCH");
    let source = format!(
        r#"#pragma code_page(65001)
LANGUAGE 9, 1
1 ICON "{icon_path}"

1 VERSIONINFO
FILEVERSION {major},{minor},{patch},0
PRODUCTVERSION {major},{minor},{patch},0
FILEFLAGSMASK 0x3fL
FILEFLAGS 0x0L
FILEOS 0x40004L
FILETYPE 0x1L
FILESUBTYPE 0x0L
BEGIN
    BLOCK "StringFileInfo"
    BEGIN
        BLOCK "040904b0"
        BEGIN
            VALUE "Comments", "Independently implemented CatHorizon host; not recovered original source.\0"
            VALUE "FileDescription", "CatHorizon - independent Windows host\0"
            VALUE "FileVersion", "{version}.0\0"
            VALUE "InternalName", "CatHorizon\0"
            VALUE "OriginalFilename", "CatHorizon.exe\0"
            VALUE "ProductName", "CatHorizon\0"
            VALUE "ProductVersion", "{version}\0"
        END
    END
    BLOCK "VarFileInfo"
    BEGIN
        VALUE "Translation", 0x0409, 1200
    END
END
"#
    );
    let output = PathBuf::from(std::env::var_os("OUT_DIR").unwrap());
    let rc_path = output.join("cathorizon.rc");
    let res_path = output.join("cathorizon.res");
    fs::write(&rc_path, source).expect("Write CatHorizon resource source");
    let compiler = std::env::var_os("RC").unwrap_or_else(|| "rc.exe".into());
    let result = Command::new(&compiler)
        .arg("/nologo")
        .arg("/fo")
        .arg(&res_path)
        .arg(&rc_path)
        .output()
        .expect(
            "Start Windows SDK rc.exe; use tools/build_native_desktop.ps1 or a VS developer shell",
        );
    assert!(
        result.status.success(),
        "Windows resource compilation failed: {}{}",
        String::from_utf8_lossy(&result.stdout),
        String::from_utf8_lossy(&result.stderr)
    );
    println!("cargo:rustc-link-arg-bin=CatHorizon={}", res_path.display());
}
