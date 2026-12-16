#![cfg_attr(windows, windows_subsystem = "windows")]

use anyhow::{bail, Context, Result};
use cathorizon_desktop::{manifest, paths::AppPaths};
use std::path::PathBuf;

fn main() {
    #[cfg(windows)]
    if std::env::args_os().len() > 1 {
        // CLI modes reuse the caller's console; launching the desktop creates none.
        unsafe {
            windows_sys::Win32::System::Console::AttachConsole(
                windows_sys::Win32::System::Console::ATTACH_PARENT_PROCESS,
            );
        }
    }
    if let Err(error) = run() {
        eprintln!("CatHorizon: {error:#}");
        #[cfg(windows)]
        if std::env::args_os().len() == 1 {
            rfd::MessageDialog::new()
                .set_title("CatHorizon")
                .set_description(format!("{error:#}"))
                .set_level(rfd::MessageLevel::Error)
                .show();
        }
        std::process::exit(1);
    }
}

fn run() -> Result<()> {
    let mut arguments = std::env::args_os().skip(1);
    let command = arguments.next();
    match command.as_deref().and_then(|arg| arg.to_str()) {
        Some("--version") => { anyhow::ensure!(arguments.next().is_none(), "Unexpected arguments"); println!("CatHorizon {}", cathorizon_desktop::BUILD_VERSION); }
        Some("--self-test") => { anyhow::ensure!(arguments.next().is_none(), "Unexpected arguments"); println!("{}", cathorizon_desktop::self_test()?); }
        Some("--help" | "-h") => println!("CatHorizon [--version | --self-test | --activate-existing | --request-exit | --extract-engine [--package-dir DIR] | --verify-engine DIR]\n--activate-existing restores this profile's desktop. --request-exit asks it to confirm exit (exit 3 if absent).\nEngine extraction reads DIR/engine/manifest.json and writes LOCALAPPDATA/CatHorizon/engine.\nNo engine is downloaded or recovered by this host."),
        #[cfg(windows)]
        Some("--request-exit") => {
            anyhow::ensure!(arguments.next().is_none(), "Unexpected arguments");
            if !cathorizon_desktop::desktop::request_exit()? {
                std::process::exit(3);
            }
        }
        #[cfg(windows)]
        Some("--activate-existing") => {
            anyhow::ensure!(arguments.next().is_none(), "Unexpected arguments");
            if !cathorizon_desktop::desktop::activate_existing()? {
                std::process::exit(3);
            }
        }
        Some("--verify-engine") => {
            let directory = PathBuf::from(arguments.next().context("--verify-engine requires a directory")?);
            anyhow::ensure!(arguments.next().is_none(), "Unexpected arguments");
            let manifest = manifest::Manifest::read(&directory)?;
            manifest.verify(&directory)?;
            println!("{}", serde_json::json!({"ok":true,"files":manifest.files.len(),"executed":false}));
        }
        Some("--extract-engine") => {
            let package = match arguments.next() {
                Some(flag) if flag == "--package-dir" => PathBuf::from(arguments.next().context("--package-dir requires a path")?),
                Some(_) => bail!("Expected --package-dir DIR"),
                None => std::env::current_exe()?.parent().context("Executable has no parent")?.to_owned(),
            };
            anyhow::ensure!(arguments.next().is_none(), "Unexpected arguments");
            let paths = AppPaths::discover()?;
            let extraction = manifest::extract(&package.join("engine"), &paths.engine)?;
            println!("{}", serde_json::to_string(&extraction)?);
        }
        None if command.is_none() => {
            #[cfg(windows)]
            {
                let adjacent = std::env::current_exe()?.parent().context("Executable has no parent")?.join("engine");
                cathorizon_desktop::desktop::run(AppPaths::discover()?, adjacent)?;
            }
            #[cfg(not(windows))]
            bail!("The desktop host requires Windows and WebView2");
        }
        _ => bail!("Unknown argument; use --help"),
    }
    Ok(())
}
