//! Per-profile election and payload-free requests to restore or ask to exit.
//! No PID file, IPC socket, window-title matching or commands from other processes.
use anyhow::{bail, ensure, Context, Result};
use sha2::{Digest, Sha256};
use std::{
    io,
    os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle},
    path::Path,
    ptr,
    time::{Duration, Instant},
};
use windows_sys::Win32::{
    Foundation::{ERROR_FILE_NOT_FOUND, HANDLE, HWND, WAIT_ABANDONED, WAIT_OBJECT_0, WAIT_TIMEOUT},
    System::Threading::{
        CreateEventW, CreateMutexW, OpenEventW, ReleaseMutex, SetEvent, WaitForSingleObject,
        EVENT_MODIFY_STATE,
    },
    UI::WindowsAndMessaging::{
        AllowSetForegroundWindow, EnumWindows, GetLastActivePopup, GetPropW,
        GetWindowThreadProcessId, IsIconic, IsWindowVisible, RemovePropW, SetForegroundWindow,
        SetPropW, ShowWindow, SW_RESTORE,
    },
};

fn name(root: &Path) -> Result<String> {
    crate::paths::reject_links(root)?;
    // GetFinalPathNameByHandle resolves short paths and alternate spellings on Windows.
    let path = root.canonicalize().context("Resolve desktop profile")?;
    let key = Sha256::digest(path.as_os_str().as_encoded_bytes());
    Ok(format!(r"Local\CatHorizon.Desktop.{key:x}"))
}

fn wide(value: &str) -> Vec<u16> {
    value.encode_utf16().chain(Some(0)).collect()
}

// All callers pass newly acquired, non-inheritable kernel handles (never HWNDs).
fn owned(handle: HANDLE) -> io::Result<OwnedHandle> {
    if handle.is_null() {
        return Err(io::Error::last_os_error());
    }
    Ok(unsafe { OwnedHandle::from_raw_handle(handle) })
}

/// The launching process can pass its foreground permission to the marked owner.
/// Windows can still deny foreground activation. Never grant ASFW_ANY.
unsafe extern "system" fn grant_foreground(hwnd: HWND, marker: isize) -> i32 {
    let registered = GetPropW(hwnd, marker as *const u16);
    if !registered.is_null() {
        let mut pid = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid != 0 && registered as usize == pid as usize {
            AllowSetForegroundWindow(pid);
            // A native modal dialog can be pumping messages instead of the Tao loop.
            let popup = GetLastActivePopup(hwnd);
            if !popup.is_null() && popup != hwnd && IsWindowVisible(popup) != 0 {
                let mut popup_pid = 0;
                GetWindowThreadProcessId(popup, &mut popup_pid);
                if popup_pid == pid {
                    SetForegroundWindow(popup);
                }
            }
            return 0;
        }
    }
    1
}

fn signal(marker: &[u16], channel: &[u16]) -> Result<bool> {
    let handle = unsafe { OpenEventW(EVENT_MODIFY_STATE, 0, channel.as_ptr()) };
    let event = match owned(handle) {
        Ok(event) => event,
        Err(error) if error.raw_os_error() == Some(ERROR_FILE_NOT_FOUND as i32) => {
            return Ok(false)
        }
        Err(error) => return Err(error).context("Open desktop activation event"),
    };
    // EnumWindows is synchronous; the UTF-16 marker lives throughout the callback.
    unsafe {
        EnumWindows(Some(grant_foreground), marker.as_ptr() as isize);
        ensure!(
            SetEvent(event.as_raw_handle()) != 0,
            "Signal desktop window"
        );
    }
    Ok(true)
}

/// Shortcut preflight: never create a profile or become a short-lived primary.
pub(crate) fn activate_existing(root: &Path) -> Result<bool> {
    if !root.try_exists()? {
        return Ok(false);
    }
    let marker = wide(&format!("{}.Activate", name(root)?));
    signal(&marker, &marker)
}

/// A pinned task may outlive the app. It must never launch another instance.
pub(crate) fn request_exit(root: &Path) -> Result<bool> {
    if !root.try_exists()? {
        return Ok(false);
    }
    let prefix = name(root)?;
    signal(
        &wide(&format!("{prefix}.Activate")),
        &wide(&format!("{prefix}.AskToExit")),
    )
}

/// Kept on the UI thread until the old engine, WebView and window are gone.
pub(crate) struct Lease(OwnedHandle);

impl Drop for Lease {
    fn drop(&mut self) {
        unsafe { ReleaseMutex(self.0.as_raw_handle()) };
    }
}

pub(crate) struct Activation {
    event: OwnedHandle,
    exit_event: OwnedHandle,
    marker: Vec<u16>,
    hwnd: HWND,
}

impl Activation {
    pub(crate) fn attach(&mut self, hwnd: isize) -> Result<()> {
        let hwnd = hwnd as HWND;
        let pid = std::process::id() as usize as HANDLE;
        ensure!(
            unsafe { SetPropW(hwnd, self.marker.as_ptr(), pid) } != 0,
            "Register desktop window"
        );
        self.hwnd = hwnd;
        Ok(())
    }

    fn requested(&self) -> bool {
        unsafe { WaitForSingleObject(self.event.as_raw_handle(), 0) == WAIT_OBJECT_0 }
    }

    pub(crate) fn exit_requested(&self) -> bool {
        unsafe { WaitForSingleObject(self.exit_event.as_raw_handle(), 0) == WAIT_OBJECT_0 }
    }

    pub(crate) fn restore_if_requested(&self) {
        if self.requested() {
            self.restore();
        }
    }

    pub(crate) fn restore(&self) {
        unsafe {
            // SW_RESTORE on an already maximized window would unmaximize it.
            if IsIconic(self.hwnd) != 0 {
                ShowWindow(self.hwnd, SW_RESTORE);
            }
            SetForegroundWindow(self.hwnd);
        }
    }
}

impl Drop for Activation {
    fn drop(&mut self) {
        if !self.hwnd.is_null() {
            unsafe { RemovePropW(self.hwnd, self.marker.as_ptr()) };
        }
    }
}

/// Only the mutex owner creates the auto-reset event. A simultaneous start can
/// signal it even before the first WebView exists; requests coalesce until read.
pub(crate) fn claim(root: &Path) -> Result<Option<(Lease, Activation)>> {
    let prefix = name(root)?;
    let mutex = wide(&format!("{prefix}.Owner"));
    let marker = wide(&format!("{prefix}.Activate"));
    let handle = owned(unsafe { CreateMutexW(ptr::null(), 0, mutex.as_ptr()) })
        .context("Create desktop instance mutex")?;
    let deadline = Instant::now() + Duration::from_secs(10);
    let mut wait = 0;
    loop {
        match unsafe { WaitForSingleObject(handle.as_raw_handle(), wait) } {
            WAIT_OBJECT_0 | WAIT_ABANDONED => break,
            WAIT_TIMEOUT => {
                if signal(&marker, &marker)? {
                    return Ok(None);
                }
                // The owner is between election and publication, or shutting down.
                ensure!(Instant::now() < deadline, "Desktop instance is busy");
                wait = 25;
            }
            _ => bail!("Wait for desktop instance: {}", io::Error::last_os_error()),
        }
    }
    let lease = Lease(handle);
    let event = owned(unsafe { CreateEventW(ptr::null(), 0, 0, marker.as_ptr()) })
        .context("Create desktop activation event")?;
    let exit_name = wide(&format!("{prefix}.AskToExit"));
    let exit_event = owned(unsafe { CreateEventW(ptr::null(), 0, 0, exit_name.as_ptr()) })
        .context("Create desktop exit request event")?;
    Ok(Some((
        lease,
        Activation {
            event,
            exit_event,
            marker,
            hwnd: ptr::null_mut(),
        },
    )))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{sync::Barrier, thread};

    #[test]
    fn shortcut_preflight_neither_creates_a_profile_nor_activates_a_neighbor() {
        let temp = tempfile::tempdir().unwrap();
        let first = temp.path().join("perfil A");
        let second = temp.path().join("perfil B");
        assert!(!activate_existing(&first).unwrap());
        assert!(!request_exit(&first).unwrap());
        assert!(!first.exists());
        std::fs::create_dir(&first).unwrap();
        std::fs::create_dir(&second).unwrap();
        let (_lease_a, a) = claim(&first).unwrap().unwrap();
        assert!(!activate_existing(&second).unwrap());
        let (_lease_b, b) = claim(&second).unwrap().unwrap();
        assert!(activate_existing(&first.join(".")).unwrap());
        assert!(a.requested());
        assert!(!a.requested());
        assert!(!b.requested());
        assert!(request_exit(&second).unwrap());
        assert!(!a.exit_requested());
        assert!(!b.requested());
        assert!(b.exit_requested());
        assert!(!b.exit_requested());
        assert!(activate_existing(&second).unwrap());
        assert!(b.requested());
        assert!(!a.requested());
    }

    #[test]
    fn concurrent_reopens_coalesce_before_the_first_window_is_ready() {
        let profile = tempfile::tempdir().unwrap();
        let root = profile.path();
        let (lease, activation) = claim(root).unwrap().unwrap();
        assert!(!activation.requested());
        // Mutex ownership is recursive on a single Windows thread. Contenders
        // must run on other threads, each using its own kernel handles.
        let start = Barrier::new(4);
        thread::scope(|scope| {
            for _ in 0..4 {
                scope.spawn(|| {
                    start.wait();
                    assert!(claim(root).unwrap().is_none());
                });
            }
        });
        assert!(activation.requested());
        assert!(!activation.requested());
        drop(activation);
        assert!(!activate_existing(root).unwrap());
        drop(lease);
        thread::scope(|scope| {
            scope.spawn(|| {
                let (_lease, next) = claim(root).unwrap().unwrap();
                assert!(!next.requested());
            });
        });
    }
}
