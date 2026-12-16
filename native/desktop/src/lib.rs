#[cfg(windows)]
pub mod desktop;
pub mod file_dialog;
#[cfg(windows)]
mod instance;
pub mod ipc;
pub mod manifest;
#[cfg(windows)]
pub mod network;
pub mod paths;
#[cfg(windows)]
pub mod platform;
pub mod sidecar;
#[cfg(windows)]
mod taskbar;

pub const BUILD_VERSION: &str = concat!(
    env!("CARGO_PKG_VERSION"),
    "+",
    env!("CATHORIZON_BUILD_REVISION")
);

pub fn random_hex(bytes: usize) -> anyhow::Result<String> {
    let mut value = vec![0u8; bytes];
    getrandom::fill(&mut value)
        .map_err(|error| anyhow::anyhow!("OS randomness unavailable: {error}"))?;
    Ok(value.iter().map(|byte| format!("{byte:02x}")).collect())
}

pub fn self_test() -> anyhow::Result<serde_json::Value> {
    anyhow::ensure!(
        manifest::relative_path("../engine.exe").is_err(),
        "Traversal check failed"
    );
    anyhow::ensure!(
        ipc::parse(r#"{"id":"test","method":"executeShell","params":{}}"#).is_err(),
        "Method allowlist check failed"
    );
    anyhow::ensure!(random_hex(32)?.len() == 64, "Randomness check failed");
    Ok(
        serde_json::json!({"ok":true,"host_version":BUILD_VERSION,"engine_started":false,"profile_modified":false,"source":"independently implemented CatHorizon host"}),
    )
}
