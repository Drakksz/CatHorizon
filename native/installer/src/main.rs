#![windows_subsystem = "windows"]

#[cfg(windows)]
fn main() {
    let payload = include_bytes!(concat!(env!("OUT_DIR"), "/cathorizon-payload.zip"));
    if let Err(error) =
        cathorizon_installer::windows::gui::run(payload, env!("CATHORIZON_PAYLOAD_SHA256"))
    {
        rfd::MessageDialog::new()
            .set_title("CatHorizon — instalação")
            .set_description(error)
            .set_level(rfd::MessageLevel::Error)
            .show();
        std::process::exit(1);
    }
}

#[cfg(not(windows))]
fn main() {
    compile_error!("CatHorizon-Setup exige Windows x64.");
}
