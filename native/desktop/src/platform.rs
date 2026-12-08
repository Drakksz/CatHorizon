use anyhow::{bail, ensure, Context, Result};
use std::{
    ffi::c_void,
    fs::File,
    io::{Read, Seek, SeekFrom},
    os::windows::{ffi::OsStrExt, io::AsRawHandle},
    path::Path,
    process::{Child, Command},
};
use windows_sys::Win32::{
    Foundation::{CloseHandle, HANDLE},
    System::{Com::CoTaskMemFree, JobObjects::*, Threading::GetCurrentProcess},
    UI::{
        Shell::{
            ILCreateFromPathW, SHOpenFolderAndSelectItems, SetCurrentProcessExplicitAppUserModelID,
            ShellExecuteW,
        },
        WindowsAndMessaging::SW_SHOWNORMAL,
    },
};

type HModule = *mut c_void;
type FarProc = *const c_void;
type DwmSetWindowAttributeFn = unsafe extern "system" fn(
    hwnd: isize,
    dw_attribute: u32,
    pv_attribute: *const c_void,
    cb_attribute: u32,
) -> i32;

const LOAD_LIBRARY_SEARCH_SYSTEM32: u32 = 0x0000_0800;
const DWMWA_USE_IMMERSIVE_DARK_MODE: u32 = 20;
const DWMWA_USE_IMMERSIVE_DARK_MODE_BEFORE_20H1: u32 = 19;

#[link(name = "kernel32")]
extern "system" {
    fn LoadLibraryExW(lp_lib_file_name: *const u16, h_file: HANDLE, dw_flags: u32) -> HModule;
    fn GetProcAddress(h_module: HModule, lp_proc_name: *const u8) -> FarProc;
    fn FreeLibrary(h_lib_module: HModule) -> i32;
    fn SetProcessWorkingSetSizeEx(
        h_process: HANDLE,
        dw_minimum_working_set_size: usize,
        dw_maximum_working_set_size: usize,
        flags: u32,
    ) -> i32;
}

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

pub fn set_app_user_model_id(app_id: &str) {
    let value = wide(std::ffi::OsStr::new(app_id));
    unsafe {
        let _ = SetCurrentProcessExplicitAppUserModelID(value.as_ptr());
    }
}

pub fn apply_dark_titlebar(hwnd: isize) {
    if hwnd == 0 {
        return;
    }
    let dll = wide(std::ffi::OsStr::new("dwmapi.dll"));
    unsafe {
        let module = LoadLibraryExW(
            dll.as_ptr(),
            std::ptr::null_mut(),
            LOAD_LIBRARY_SEARCH_SYSTEM32,
        );
        if module.is_null() {
            return;
        }
        let proc = GetProcAddress(module, b"DwmSetWindowAttribute\0".as_ptr());
        if !proc.is_null() {
            let func: DwmSetWindowAttributeFn = std::mem::transmute(proc);
            let dark: i32 = 1;
            let size = std::mem::size_of::<i32>() as u32;
            let hr = func(
                hwnd,
                DWMWA_USE_IMMERSIVE_DARK_MODE,
                (&dark as *const i32).cast(),
                size,
            );
            if hr < 0 {
                let _ = func(
                    hwnd,
                    DWMWA_USE_IMMERSIVE_DARK_MODE_BEFORE_20H1,
                    (&dark as *const i32).cast(),
                    size,
                );
            }
        }
        FreeLibrary(module);
    }
}

pub fn trim_working_set() {
    unsafe {
        let _ = SetProcessWorkingSetSizeEx(GetCurrentProcess(), usize::MAX, usize::MAX, 0);
    }
}

/// Validates that `path` is a regular PE32+ (64-bit) AMD64 Windows executable (`MZ`, `PE\0\0`, `0x8664`, `0x020b`).
pub fn validate_pe64(path: &Path) -> Result<()> {
    let mut file =
        File::open(path).with_context(|| format!("Open executable {}", path.display()))?;
    let metadata = file.metadata()?;
    ensure!(metadata.is_file(), "Executable target is not a file");
    let file_len = metadata.len();
    ensure!(file_len >= 64, "Executable file is truncated");

    let mut dos = [0u8; 64];
    file.read_exact(&mut dos)?;
    ensure!(
        &dos[0..2] == b"MZ",
        "Not a PE executable (missing MZ header)"
    );
    let e_lfanew = u32::from_le_bytes([dos[60], dos[61], dos[62], dos[63]]) as u64;
    ensure!(
        (0x40..=64 * 1024 * 1024).contains(&e_lfanew),
        "Invalid PE header offset"
    );
    ensure!(
        e_lfanew
            .checked_add(26)
            .is_some_and(|needed| needed <= file_len),
        "PE header extends past end of file"
    );

    file.seek(SeekFrom::Start(e_lfanew))?;
    let mut pe = [0u8; 26];
    file.read_exact(&mut pe)?;
    ensure!(&pe[0..4] == b"PE\0\0", "Missing PE signature");
    let machine = u16::from_le_bytes([pe[4], pe[5]]);
    ensure!(
        machine == 0x8664,
        "Installer is not an AMD64 (x64) executable (machine {machine:#06x})"
    );
    let optional_size = u16::from_le_bytes([pe[20], pe[21]]);
    ensure!(optional_size >= 2, "PE optional header is missing");
    let optional_magic = u16::from_le_bytes([pe[24], pe[25]]);
    ensure!(
        optional_magic == 0x020b,
        "Installer is not a PE32+ (64-bit) executable (magic {optional_magic:#06x})"
    );
    Ok(())
}

/// Launches a verified installer executable directly via CreateProcess as the current user (`asInvoker`).
pub fn spawn_as_invoker(exe: &Path) -> Result<()> {
    let mut command = Command::new(exe);
    if let Some(parent) = exe.parent() {
        command.current_dir(parent);
    }
    command
        .spawn()
        .with_context(|| format!("Launch verified installer {}", exe.display()))?;
    Ok(())
}
