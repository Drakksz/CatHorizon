use crate::paths::AppPaths;
use anyhow::{ensure, Context, Result};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::Value;
use std::{
    io::Read,
    net::TcpListener,
    path::Path,
    process::{Child, Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc::Sender,
        Arc,
    },
    time::{Duration, Instant},
};

pub struct Sidecar {
    child: Child,
    #[cfg(windows)]
    job: Option<crate::platform::ProcessJob>,
}

#[derive(Debug)]
pub enum Status {
    Ready {
        url: String,
        username_compatibility: bool,
    },
    Failed(String),
    Stopped,
}

pub struct Connection {
    pub origin: String,
    pub username: String,
    pub password: String,
}

impl Connection {
    pub fn allocate() -> Result<Self> {
        let listener = TcpListener::bind(("127.0.0.1", 0))?;
        let port = listener.local_addr()?.port();
        // The engine CLI requires a port number, not an inherited listening socket.
        // Authenticated readiness and PID validation prevent a port race from being accepted.
        Ok(Self {
            origin: format!("http://127.0.0.1:{port}"),
            username: format!("cathorizon_{}", crate::random_hex(12)?),
            password: crate::random_hex(32)?,
        })
    }

    fn authorization(&self, username: &str) -> String {
        format!(
            "Basic {}",
            STANDARD.encode(format!("{username}:{}", self.password))
        )
    }
}

impl Sidecar {
    fn command(engine: &Path, paths: &AppPaths, connection: &Connection) -> Result<Command> {
        let port = url::Url::parse(&connection.origin)?
            .port()
            .context("Missing sidecar port")?
            .to_string();
        let mut command = Command::new(engine);
        command
            .args(["serve", "--hostname", "127.0.0.1", "--port", &port])
            .current_dir(&paths.root)
            .env("OPENCODE_SERVER_USERNAME", &connection.username)
            .env("OPENCODE_SERVER_PASSWORD", &connection.password)
            .env("OPENCODE_PASSWORD", &connection.password)
            .env("OPENCODE_CLIENT", "CatHorizon")
            .env("XDG_CONFIG_HOME", &paths.config)
            .env("XDG_DATA_HOME", &paths.data)
            .env("XDG_STATE_HOME", &paths.state)
            .env("XDG_CACHE_HOME", &paths.cache)
            .env("OPENCODE_CONFIG_DIR", paths.config.join("opencode"))
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        // Never inherit a different server lease, injected config, or a service registration.
        for name in [
            "OPENCODE_SERVER",
            "OPENCODE_SERVER_URL",
            "OPENCODE_CONFIG",
            "OPENCODE_CONFIG_CONTENT",
            "OPENCODE_SERVICE",
            "OPENCODE_SIMULATE",
        ] {
            command.env_remove(name);
        }
        // Resolve helpers relative to the selected engine, including an extracted installation.
        // Missing optional helpers leave inherited overrides unchanged, like the CLI launcher.
        let deps = engine
            .parent()
            .context("Engine executable has no parent")?
            .join("deps");
        for (name, relative) in [
            ("LARPCODE_TOR_BIN", "tor/tor.exe"),
            ("LARPCODE_TOR_GEOIP", "tor/geoip"),
            (
                "LARPCODE_CURL_IMPERSONATE",
                "impersonate/curl-impersonate.exe",
            ),
            (
                "LARPCODE_IMPERSONATE_BIN",
                "impersonate/curl-impersonate.exe",
            ),
        ] {
            let path = deps.join(relative);
            if path.is_file() {
                crate::paths::reject_links(&path)?;
                command.env(name, path);
            }
        }
        let whisper = deps.join("whisper");
        if whisper.is_dir() {
            crate::paths::reject_links(&whisper)?;
            command.env("GAMBIARRA_WHISPER_DIR", whisper);
        }
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            command.creation_flags(0x08000000); // CREATE_NO_WINDOW
        }
        Ok(command)
    }

    pub fn spawn(engine: &Path, paths: &AppPaths, connection: &Connection) -> Result<Self> {
        paths.create()?;
        let child = Self::command(engine, paths, connection)?
            .spawn()
            .with_context(|| format!("Start rebuilt engine {}", engine.display()))?;
        let mut sidecar = Self {
            child,
            #[cfg(windows)]
            job: None,
        };
        #[cfg(windows)]
        {
            sidecar.job = Some(crate::platform::ProcessJob::attach(&sidecar.child)?);
        }
        Ok(sidecar)
    }

    pub fn supervise(
        mut self,
        connection: Connection,
        stop: Arc<AtomicBool>,
        sender: Sender<Status>,
    ) {
        let result = self.wait_ready(&connection, &stop, Duration::from_secs(90));
        match result {
            Ok((url, compatibility)) => {
                if sender
                    .send(Status::Ready {
                        url,
                        username_compatibility: compatibility,
                    })
                    .is_err()
                {
                    return;
                }
                while !stop.load(Ordering::Acquire) {
                    match self.child.try_wait() {
                        Ok(Some(code)) => {
                            let _ = sender
                                .send(Status::Failed(format!("CatHorizon engine exited: {code}")));
                            return;
                        }
                        Err(error) => {
                            let _ = sender.send(Status::Failed(format!(
                                "Engine supervision failed: {error}"
                            )));
                            return;
                        }
                        Ok(None) => std::thread::sleep(Duration::from_millis(200)),
                    }
                }
            }
            Err(error) => {
                if !stop.load(Ordering::Acquire) {
                    let _ = sender.send(Status::Failed(format!("{error:#}")));
                }
            }
        }
        // Drop below kills the process tree, then reaps the immediate child.
        let _ = sender.send(Status::Stopped);
    }

    fn wait_ready(
        &mut self,
        connection: &Connection,
        stop: &AtomicBool,
        timeout: Duration,
    ) -> Result<(String, bool)> {
        let agent = ureq::AgentBuilder::new()
            .try_proxy_from_env(false)
            .redirects(0)
            .timeout_connect(Duration::from_millis(500))
            .timeout_read(Duration::from_secs(1))
            .timeout_write(Duration::from_secs(1))
            .timeout(Duration::from_secs(3))
            .build();
        let started = Instant::now();
        let mut last = "no readiness response".to_string();
        while started.elapsed() < timeout && !stop.load(Ordering::Acquire) {
            if let Some(code) = self.child.try_wait()? {
                anyhow::bail!("Rebuilt engine exited before readiness ({code})");
            }
            match readiness(&agent, connection, self.child.id()) {
                Ok(compatibility) => {
                    ensure!(
                        self.child.try_wait()?.is_none(),
                        "Engine exited during readiness"
                    );
                    let username = if compatibility {
                        "opencode"
                    } else {
                        &connection.username
                    };
                    // Readiness of the API alone is insufficient: packaging can omit the UI.
                    let frontend = agent
                        .get(&format!("{}/", connection.origin))
                        .set("Authorization", &connection.authorization(username))
                        .call()
                        .context("Compiled engine frontend is missing")?;
                    ensure!(
                        frontend.status() == 200
                            && frontend.header("content-type").is_some_and(|value| value
                                .to_ascii_lowercase()
                                .starts_with("text/html")),
                        "Engine root is not a compiled HTML frontend"
                    );
                    let mut html = String::new();
                    frontend
                        .into_reader()
                        .take(2 * 1024 * 1024 + 1)
                        .read_to_string(&mut html)?;
                    ensure!(html.len() <= 2 * 1024 * 1024 && html.contains("<html") && html.contains("<script"), "Compiled engine frontend is empty, oversized or has no application scripts");
                    let response = agent
                        .post(&format!("{}/api/pair", connection.origin))
                        .set("Authorization", &connection.authorization(username))
                        .send_json(serde_json::json!({}))
                        .context("Engine pairing unavailable")?;
                    let pair = read_json(response)?;
                    let code = pair
                        .get("code")
                        .and_then(Value::as_str)
                        .context("Engine returned no pairing code")?;
                    ensure!(
                        !code.is_empty()
                            && code.len() <= 512
                            && code
                                .bytes()
                                .all(|c| c.is_ascii_alphanumeric() || b"_-".contains(&c)),
                        "Invalid engine pairing code"
                    );
                    return Ok((
                        format!("{}/auth/connect/{code}", connection.origin),
                        compatibility,
                    ));
                }
                Err(error) => last = format!("{error:#}"),
            }
            std::thread::sleep(Duration::from_millis(200));
        }
        anyhow::bail!(
            "Engine did not become ready within {} seconds: {last}",
            timeout.as_secs()
        )
    }
}

fn read_json(response: ureq::Response) -> Result<Value> {
    ensure!(response.status() == 200, "Unexpected HTTP readiness status");
    let mut bytes = Vec::new();
    response.into_reader().take(65537).read_to_end(&mut bytes)?;
    ensure!(bytes.len() <= 65536, "Engine readiness JSON too large");
    serde_json::from_slice(&bytes).context("Engine did not return readiness JSON")
}

pub fn readiness(agent: &ureq::Agent, connection: &Connection, pid: u32) -> Result<bool> {
    let endpoint = format!("{}/api/info", connection.origin);
    // This checkout's ServerAuth fixes the username to opencode. The password remains
    // per-process random; the compatibility choice is explicitly surfaced to the host.
    let (response, compatibility) = match agent
        .get(&endpoint)
        .set(
            "Authorization",
            &connection.authorization(&connection.username),
        )
        .call()
    {
        Ok(response) => (response, false),
        Err(ureq::Error::Status(401, _)) => (
            agent
                .get(&endpoint)
                .set("Authorization", &connection.authorization("opencode"))
                .call()?,
            true,
        ),
        Err(error) => return Err(error.into()),
    };
    let info = read_json(response)?;
    ensure!(
        info.get("pid").and_then(Value::as_u64) == Some(pid as u64),
        "Readiness PID is not the launched engine"
    );
    ensure!(
        info.get("version")
            .and_then(Value::as_str)
            .is_some_and(|s| !s.is_empty()),
        "Readiness version missing"
    );
    Ok(compatibility)
}

impl Drop for Sidecar {
    fn drop(&mut self) {
        #[cfg(windows)]
        {
            self.job.take();
        }
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{collections::HashMap, ffi::OsString, fs};

    fn connection() -> Connection {
        Connection {
            origin: "http://127.0.0.1:46831".into(),
            username: "fixture-user".into(),
            password: "fixture-password".into(),
        }
    }

    #[test]
    fn command_wires_packaged_helpers_and_shared_profile_without_execution() {
        let temp = tempfile::tempdir().unwrap();
        let engine_root = temp.path().join("selected engine with spaces");
        let deps = engine_root.join("deps");
        for relative in [
            "tor/tor.exe",
            "tor/geoip",
            "impersonate/curl-impersonate.exe",
        ] {
            let path = deps.join(relative);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, b"fixture only; never executed").unwrap();
        }
        fs::create_dir(deps.join("whisper")).unwrap();
        let engine = engine_root.join("opencode-cli.exe");
        fs::write(&engine, b"fixture only; never executed").unwrap();
        let paths = AppPaths::under(temp.path().join("Local AppData/CatHorizon"));
        let command = Sidecar::command(&engine, &paths, &connection()).unwrap();
        assert_eq!(command.get_program(), engine.as_os_str());
        assert_eq!(command.get_current_dir(), Some(paths.root.as_path()));
        assert_eq!(
            command.get_args().collect::<Vec<_>>(),
            ["serve", "--hostname", "127.0.0.1", "--port", "46831"]
        );
        let environment: HashMap<_, _> = command
            .get_envs()
            .map(|(name, value)| (name.to_owned(), value.map(|value| value.to_owned())))
            .collect();
        for (name, expected) in [
            ("LARPCODE_TOR_BIN", deps.join("tor/tor.exe")),
            ("LARPCODE_TOR_GEOIP", deps.join("tor/geoip")),
            (
                "LARPCODE_CURL_IMPERSONATE",
                deps.join("impersonate/curl-impersonate.exe"),
            ),
            (
                "LARPCODE_IMPERSONATE_BIN",
                deps.join("impersonate/curl-impersonate.exe"),
            ),
            ("GAMBIARRA_WHISPER_DIR", deps.join("whisper")),
            ("XDG_CONFIG_HOME", paths.root.join("config")),
            ("XDG_DATA_HOME", paths.root.join("data")),
            ("XDG_STATE_HOME", paths.root.join("state")),
            ("XDG_CACHE_HOME", paths.root.join("cache")),
            (
                "OPENCODE_CONFIG_DIR",
                paths.root.join("config").join("opencode"),
            ),
        ] {
            assert_eq!(
                environment.get(&OsString::from(name)),
                Some(&Some(expected.into_os_string())),
                "{name}"
            );
        }
        assert_eq!(
            environment.get(&OsString::from("OPENCODE_SERVER_USERNAME")),
            Some(&Some("fixture-user".into()))
        );
        for name in ["OPENCODE_SERVER_PASSWORD", "OPENCODE_PASSWORD"] {
            assert_eq!(
                environment.get(&OsString::from(name)),
                Some(&Some("fixture-password".into()))
            );
        }
        assert!(
            !paths.root.exists(),
            "Command construction must not create a profile"
        );
    }

    #[test]
    fn command_does_not_advertise_missing_helpers_or_wrong_file_types() {
        let temp = tempfile::tempdir().unwrap();
        let engine_root = temp.path().join("another engine");
        fs::create_dir(&engine_root).unwrap();
        let engine = engine_root.join("opencode-cli.exe");
        fs::write(&engine, b"fixture only; never executed").unwrap();
        let paths = AppPaths::under(temp.path().join("profile/CatHorizon"));
        for wrong_types in [false, true] {
            if wrong_types {
                for relative in [
                    "tor/tor.exe",
                    "tor/geoip",
                    "impersonate/curl-impersonate.exe",
                ] {
                    fs::create_dir_all(engine_root.join("deps").join(relative)).unwrap();
                }
                fs::write(engine_root.join("deps/whisper"), b"not a directory").unwrap();
            }
            let command = Sidecar::command(&engine, &paths, &connection()).unwrap();
            let environment: HashMap<_, _> = command.get_envs().collect();
            for name in [
                "LARPCODE_TOR_BIN",
                "LARPCODE_TOR_GEOIP",
                "LARPCODE_CURL_IMPERSONATE",
                "LARPCODE_IMPERSONATE_BIN",
                "GAMBIARRA_WHISPER_DIR",
            ] {
                assert!(
                    !environment.contains_key(std::ffi::OsStr::new(name)),
                    "Unexpected helper override: {name}"
                );
            }
            assert!(!paths.root.exists());
        }
    }
}
