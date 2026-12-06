use anyhow::{bail, Context, Result};
use std::{
    os::windows::{ffi::OsStrExt, io::AsRawHandle},
    path::Path,
    process::Child,
};
use windows_sys::Win32::{
    Foundation::{CloseHandle, HANDLE},
    System::{Com::CoTaskMemFree, JobObjects::*},
    UI::{
        Shell::{ILCreateFromPathW, SHOpenFolderAndSelectItems, ShellExecuteW},
        WindowsAndMessaging::SW_SHOWNORMAL,
    },
};

fn wide(value: &std::ffi::OsStr) -> Vec<u16> {
    value.encode_wide().chain(Some(0)).collect()
}

pub fn open(value: &std::ffi::OsStr) -> Result<()> {
    let value = wide(value);
    let verb = wide(std::ffi::OsStr::new("open"));
    let result = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            verb.as_ptr(),
            value.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWNORMAL,
        )
    } as isize;
    anyhow::ensure!(
        result > 32,
        "Windows could not open the target (ShellExecuteW {result})"
    );
    Ok(())
}

pub fn open_path(path: &Path) -> Result<()> {
    // No command-line arguments or shell interpreter are exposed to the renderer.
    if path.is_file() {
        let extension = path
            .extension()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        anyhow::ensure!(
            ![
                "exe",
                "com",
                "cmd",
                "bat",
                "ps1",
                "vbs",
                "vbe",
                "js",
                "jse",
                "wsf",
                "wsh",
                "msi",
                "msp",
                "scr",
                "lnk",
                "url",
                "hta",
                "cpl",
                "pif",
                "scf",
                "reg",
                "msc",
                "inf",
                "application",
                "appref-ms",
                "settingcontent-ms",
                "search-ms"
            ]
            .contains(&extension.as_str()),
            "Executable/script shortcuts cannot be launched by openPath; use revealPath"
        );
    }
    open(path.as_os_str())
}

pub fn reveal(path: &Path) -> Result<()> {
    let value = wide(path.as_os_str());
    unsafe {
        let pidl = ILCreateFromPathW(value.as_ptr());
        if pidl.is_null() {
            bail!("Windows cannot resolve the path for revealPath");
        }
        let result = SHOpenFolderAndSelectItems(pidl, 0, std::ptr::null(), 0);
        CoTaskMemFree(pidl.cast());
        anyhow::ensure!(result >= 0, "revealPath failed (HRESULT {result:#x})");
    }
    Ok(())
}

/// Closing the job kills the sidecar process tree, including on host termination.
pub struct ProcessJob(HANDLE);
unsafe impl Send for ProcessJob {}

impl ProcessJob {
    pub fn attach(child: &Child) -> Result<Self> {
        unsafe {
            let handle = CreateJobObjectW(std::ptr::null(), std::ptr::null());
            if handle.is_null() {
                return Err(std::io::Error::last_os_error()).context("Create sidecar job");
            }
            let job = Self(handle);
            let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
            info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            anyhow::ensure!(
                SetInformationJobObject(
                    handle,
                    JobObjectExtendedLimitInformation,
                    (&info as *const JOBOBJECT_EXTENDED_LIMIT_INFORMATION).cast(),
                    std::mem::size_of_val(&info) as u32
                ) != 0,
                "Set sidecar job limits: {}",
                std::io::Error::last_os_error()
            );
            anyhow::ensure!(
                AssignProcessToJobObject(handle, child.as_raw_handle() as HANDLE) != 0,
                "Assign sidecar job: {}",
                std::io::Error::last_os_error()
            );
            Ok(job)
        }
    }
}

impl Drop for ProcessJob {
    fn drop(&mut self) {
        unsafe {
            CloseHandle(self.0);
        }
    }
}
