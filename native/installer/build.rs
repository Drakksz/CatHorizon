#[allow(dead_code)]
#[path = "src/package.rs"]
mod package;

use std::{env, fs, io, path::Path, path::PathBuf, process::Command};

fn rc_quote(text: &str) -> String {
    format!("\"{}\"", text.replace('\\', "\\\\").replace('"', "\\\""))
}

fn embed_product_resources(out: &Path, version: &str) {
    let core = version.split(['-', '+']).next().expect("Versão ausente");
    let parts = core.split('.').collect::<Vec<_>>();
    assert!(
        (1..=4).contains(&parts.len()),
        "VERSIONINFO exige de 1 a 4 componentes numéricos: {version}"
    );
    let mut numeric = [0_u16; 4];
    for (index, part) in parts.iter().enumerate() {
        assert!(
            !part.is_empty() && part.bytes().all(|byte| byte.is_ascii_digit()),
            "VERSIONINFO exige versão numérica antes do sufixo: {version}"
        );
        numeric[index] = part
            .parse()
            .unwrap_or_else(|_| panic!("Componente VERSIONINFO fora de 0..65535: {version}"));
    }
    let numeric = numeric.map(|number| number.to_string()).join(",");
    let icon = PathBuf::from(env::var_os("CARGO_MANIFEST_DIR").expect("Crate ausente"))
        .join("../../assets/cathorizon.ico");
    assert!(
        icon.is_file(),
        "Ícone CatHorizon ausente: {}",
        icon.display()
    );
    let icon = rc_quote(icon.to_str().expect("Caminho ICO não UTF-8"));
    let version = rc_quote(version);
    // Metadados CatHorizon são novos; os sete PNGs do ICO recuperado permanecem intactos.
    // A identidade publicada usa a arte própria do gato em assets/cathorizon.ico.
    let resource = format!(
        r#"#pragma code_page(65001)
#include <winver.h>
LANGUAGE 0x16, 0x01
1 ICON {icon}
1 VERSIONINFO
 FILEVERSION {numeric}
 PRODUCTVERSION {numeric}
 FILEFLAGSMASK VS_FFI_FILEFLAGSMASK
 FILEFLAGS 0x0L
 FILEOS VOS_NT_WINDOWS32
 FILETYPE VFT_APP
 FILESUBTYPE 0x0L
BEGIN
 BLOCK "StringFileInfo"
 BEGIN
  BLOCK "041604B0"
  BEGIN
   VALUE "CompanyName", "CatHorizon"
   VALUE "FileDescription", "CatHorizon — Instalador"
   VALUE "FileVersion", {version}
   VALUE "InternalName", "CatHorizon-Setup"
   VALUE "OriginalFilename", "CatHorizon-Setup.exe"
   VALUE "ProductName", "CatHorizon"
   VALUE "ProductVersion", {version}
    VALUE "Comments", "CatHorizon; ícone de gato original sob licença MIT."
  END
 END
 BLOCK "VarFileInfo"
 BEGIN
  VALUE "Translation", 0x0416, 1200
 END
END
"#
    );
    let source = out.join("installer.rc");
    let compiled = out.join("installer.res");
    fs::write(&source, resource).expect("Gravar recursos Windows UTF-8");
    let result = Command::new("rc.exe")
        .args(["/nologo", "/c65001", "/fo"])
        .arg(&compiled)
        .arg(&source)
        .output()
        .expect("Windows SDK rc.exe ausente; execute pelo build_installer.ps1 ou ambiente MSVC x64 com SDK");
    assert!(
        result.status.success(),
        "Compilar ICON/VERSIONINFO falhou: {}{}",
        String::from_utf8_lossy(&result.stdout),
        String::from_utf8_lossy(&result.stderr)
    );
    println!(
        "cargo:rustc-link-arg-bin=CatHorizon-Setup={}",
        compiled.display()
    );
}

fn main() {
    for file in [
        "build.rs",
        "src/package.rs",
        "ui/index.html",
        "ui/window-icon.rgba",
        "../../assets/cathorizon.ico",
        "../../assets/icon-32.png",
    ] {
        println!("cargo:rerun-if-changed={file}");
    }
    println!("cargo:rerun-if-env-changed=CATHORIZON_INSTALLER_PAYLOAD");
    if env::var_os("CARGO_FEATURE_BUNDLED").is_none() {
        return;
    }
    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows")
        || env::var("CARGO_CFG_TARGET_ARCH").as_deref() != Ok("x86_64")
    {
        panic!("O instalador standalone exige Windows x64.");
    }
    let input = env::var_os("CATHORIZON_INSTALLER_PAYLOAD")
        .map(PathBuf::from)
        .unwrap_or_else(|| panic!("Payload real ausente: defina CATHORIZON_INSTALLER_PAYLOAD para dist/package ou ZIP com package-manifest.json na raiz. Para testar somente a biblioteca: cargo test --no-default-features --lib."));
    let input = input.canonicalize().expect("Payload não encontrado");
    let out = PathBuf::from(env::var_os("OUT_DIR").expect("OUT_DIR ausente"));
    let payload = out.join("cathorizon-payload.zip");
    if input.is_dir() {
        let files = package::directory_files(&input).expect("Diretório de payload inválido");
        let mut writer = zip::ZipWriter::new(fs::File::create(&payload).expect("Criar ZIP"));
        let options = zip::write::SimpleFileOptions::default()
            .compression_method(zip::CompressionMethod::Stored)
            .unix_permissions(0o644);
        for (relative, source) in files {
            println!("cargo:rerun-if-changed={}", source.display());
            writer
                .start_file(relative, options)
                .expect("Adicionar arquivo ao ZIP");
            io::copy(
                &mut fs::File::open(source).expect("Ler payload"),
                &mut writer,
            )
            .expect("Copiar payload");
        }
        writer.finish().expect("Finalizar ZIP");
    } else {
        println!("cargo:rerun-if-changed={}", input.display());
        fs::copy(&input, &payload).expect("Copiar ZIP de payload");
    }
    let bytes = fs::read(&payload).expect("Ler ZIP");
    let manifest = package::validate(&bytes).unwrap_or_else(|error| {
        panic!("Payload real inválido; nenhum setup será compilado: {error}")
    });
    let html = fs::read_to_string("ui/index.html").expect("HTML fiel ausente");
    for token in [
        "%INSTALL_DIR%",
        "%PACKAGE_VERSION%",
        "install_warp",
        "connect_warp",
        "enable_tor_auto",
        "desktop_shortcut",
        "add_path",
        "__onProgress",
        "__onDone",
        "__onError",
        "__onDirPicked",
    ] {
        assert!(html.contains(token), "Contrato HTML incompleto: {token}");
    }
    println!(
        "cargo:rustc-env=CATHORIZON_PACKAGE_VERSION={}",
        manifest.version
    );
    println!(
        "cargo:rustc-env=CATHORIZON_PAYLOAD_SHA256={}",
        package::sha256(&bytes)
    );
    embed_product_resources(&out, &manifest.version);
    // O processo principal permanece asInvoker; somente o MSI opcional solicita UAC.
    let manifest = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
 <trustInfo xmlns="urn:schemas-microsoft-com:asm.v3"><security><requestedPrivileges><requestedExecutionLevel level="asInvoker" uiAccess="false"/></requestedPrivileges></security></trustInfo>
 <application xmlns="urn:schemas-microsoft-com:asm.v3"><windowsSettings><longPathAware xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">true</longPathAware></windowsSettings></application>
</assembly>"#;
    let manifest_path = out.join("installer.manifest");
    fs::write(&manifest_path, manifest).expect("Gravar manifesto Windows");
    println!("cargo:rustc-link-arg-bin=CatHorizon-Setup=/MANIFEST:EMBED");
    println!(
        "cargo:rustc-link-arg-bin=CatHorizon-Setup=/MANIFESTINPUT:{}",
        manifest_path.display()
    );
}
