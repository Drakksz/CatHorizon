//! The taskbar button stays visible. Explorer's Exit task only signals the
//! existing profile. The notification icon also works with Jump Lists disabled.
use anyhow::{Context, Result};
use std::{cell::Cell, path::Path, ptr};
use windows::{
    core::{w, Interface, HSTRING, PROPVARIANT},
    Win32::{
        System::Com::{
            CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_INPROC_SERVER,
            COINIT_APARTMENTTHREADED,
        },
        UI::Shell::{
            Common::{IObjectArray, IObjectCollection},
            DestinationList, EnumerableObjectCollection, FOLDERID_LocalAppData,
            ICustomDestinationList, IShellLinkW,
            PropertiesSystem::{
                IPropertyStore, PSCoerceToCanonicalValue, PSGetPropertyKeyFromName, PROPERTYKEY,
            },
            SHGetKnownFolderPath, ShellLink, KF_FLAG_DEFAULT,
        },
    },
};
use windows_sys::Win32::{
    Foundation::{HWND, POINT},
    UI::{
        Shell::{
            DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass, Shell_NotifyIconW, NIF_ICON,
            NIF_MESSAGE, NIF_SHOWTIP, NIF_TIP, NIM_ADD, NIM_DELETE, NIM_SETVERSION, NIN_SELECT,
            NOTIFYICONDATAW, NOTIFYICON_VERSION_4,
        },
        WindowsAndMessaging::{
            AppendMenuW, CreatePopupMenu, DestroyMenu, GetCursorPos, PostMessageW,
            RegisterWindowMessageW, SendMessageW, SetForegroundWindow, TrackPopupMenu, ICON_BIG,
            ICON_SMALL, MF_STRING, TPM_NONOTIFY, TPM_RETURNCMD, TPM_RIGHTBUTTON, WM_APP,
            WM_CONTEXTMENU, WM_GETICON, WM_LBUTTONUP, WM_NCDESTROY, WM_NULL, WM_RBUTTONUP,
        },
    },
};

struct Apartment;
impl Drop for Apartment {
    fn drop(&mut self) {
        unsafe { CoUninitialize() }
    }
}

fn apartment() -> Result<Apartment> {
    unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED).ok()? };
    Ok(Apartment)
}

fn exit_link() -> Result<IShellLinkW> {
    let exe = HSTRING::from(std::env::current_exe()?.as_os_str());
    unsafe {
        let link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?;
        link.SetPath(&exe)?;
        link.SetArguments(w!("--request-exit"))?;
        link.SetIconLocation(&exe, 0)?;
        link.SetDescription(w!("Confirmar saída do CatHorizon"))?;
        let store: IPropertyStore = link.cast()?;
        let mut title = PROPERTYKEY::default();
        PSGetPropertyKeyFromName(w!("System.Title"), &mut title)?;
        let mut value = PROPVARIANT::from("Exit");
        PSCoerceToCanonicalValue(&title, &mut value)?;
        store.SetValue(&title, &value)?;
        store.Commit()?;
        Ok(link)
    }
}

fn register_jump_list(id: &str, profile: &Path) -> Result<()> {
    let _apartment = apartment()?;
    unsafe {
        // A temporary profile must never publish its disposable executable
        // to the signed-in user's Jump List. Explorer would use a different root.
        let folder = SHGetKnownFolderPath(&FOLDERID_LocalAppData, KF_FLAG_DEFAULT, None)?;
        let local = folder.to_string();
        CoTaskMemFree(Some(folder.0.cast()));
        if Path::new(&local?)
            .join("CatHorizon")
            .canonicalize()
            .ok()
            .as_deref()
            != Some(profile.canonicalize()?.as_path())
        {
            return Ok(());
        }
        let task = exit_link()?;
        let tasks: IObjectCollection =
            CoCreateInstance(&EnumerableObjectCollection, None, CLSCTX_INPROC_SERVER)?;
        tasks.AddObject(&task)?;
        let list: ICustomDestinationList =
            CoCreateInstance(&DestinationList, None, CLSCTX_INPROC_SERVER)?;
        list.SetAppID(&HSTRING::from(id))?;
        let mut slots = 0;
        let _removed: IObjectArray = list.BeginList(&mut slots)?;
        if let Err(error) = list.AddUserTasks(&tasks).and_then(|_| list.CommitList()) {
            let _ = list.AbortList();
            return Err(error.into());
        }
    }
    Ok(())
}

const NOTIFY: u32 = WM_APP + 0x434;
const ICON_ID: u32 = 1;
const OPEN: usize = 1;
const EXIT: usize = 2;
const KEY_SELECT: u32 = NIN_SELECT | 1;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Action {
    Restore,
    AskExit,
}

// One window per UI thread. No raw Rust reference crosses a nested Win32
// modal loop. Defer all WebView work to Tao's MainEventsCleared.
thread_local! {
    static PENDING: Cell<Option<Action>> = const { Cell::new(None) };
    static RECREATE: Cell<bool> = const { Cell::new(false) };
}

fn popup(hwnd: HWND) -> Option<Action> {
    unsafe {
        let mut point = POINT { x: 0, y: 0 };
        if GetCursorPos(&mut point) == 0 {
            return None;
        }
        let menu = CreatePopupMenu();
        if menu.is_null() {
            return None;
        }
        let choice = if AppendMenuW(menu, MF_STRING, OPEN, w!("Abrir CatHorizon").0) != 0
            && AppendMenuW(menu, MF_STRING, EXIT, w!("Exit").0) != 0
        {
            SetForegroundWindow(hwnd);
            TrackPopupMenu(
                menu,
                TPM_RETURNCMD | TPM_RIGHTBUTTON | TPM_NONOTIFY,
                point.x,
                point.y,
                0,
                hwnd,
                ptr::null(),
            ) as usize
        } else {
            0
        };
        DestroyMenu(menu);
        PostMessageW(hwnd, WM_NULL, 0, 0);
        match choice {
            OPEN => Some(Action::Restore),
            EXIT => Some(Action::AskExit),
            _ => None,
        }
    }
}

unsafe extern "system" fn callback(
    hwnd: HWND,
    msg: u32,
    wparam: usize,
    lparam: isize,
    id: usize,
    created: usize,
) -> isize {
    if msg == WM_NCDESTROY {
        RemoveWindowSubclass(hwnd, Some(callback), id);
    } else if msg != 0 && msg as usize == created {
        RECREATE.set(true);
    } else if msg == NOTIFY {
        // Explorer v4 packs the icon ID above the message. Older versions use wParam.
        let icon = (lparam as u32) >> 16;
        if icon == ICON_ID || (icon == 0 && wparam == ICON_ID as usize) {
            let action = match lparam as u32 & 0xffff {
                WM_CONTEXTMENU | WM_RBUTTONUP => popup(hwnd),
                WM_LBUTTONUP | NIN_SELECT | KEY_SELECT => Some(Action::Restore),
                _ => None,
            };
            // A trailing shell selection must not replace the Exit chosen in
            // the popup before Tao consumes it after the nested menu loop.
            if action.is_some() && PENDING.get() != Some(Action::AskExit) {
                PENDING.set(action);
            }
        }
        return 0;
    }
    DefSubclassProc(hwnd, msg, wparam, lparam)
}

pub struct Taskbar {
    data: NOTIFYICONDATAW,
    visible: bool,
    attached: bool,
}

impl Taskbar {
    pub fn attach(hwnd: isize, id: &'static str, profile: &Path) -> Self {
        let profile = profile.to_owned();
        let _ = std::thread::Builder::new()
            .name("taskbar".into())
            .spawn(move || {
                if let Err(error) = register_jump_list(id, &profile).context("Register Exit task") {
                    eprintln!("CatHorizon: {error:#}");
                }
            });
        let hwnd = hwnd as HWND;
        unsafe {
            let created = RegisterWindowMessageW(w!("TaskbarCreated").0);
            let attached = SetWindowSubclass(hwnd, Some(callback), 1, created as usize) != 0;
            let mut data: NOTIFYICONDATAW = std::mem::zeroed();
            data.cbSize = std::mem::size_of::<NOTIFYICONDATAW>() as u32;
            data.hWnd = hwnd;
            data.uID = ICON_ID;
            data.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP | NIF_SHOWTIP;
            data.uCallbackMessage = NOTIFY;
            // Borrow the existing CatHorizon cat icon for this window's lifetime.
            data.hIcon = SendMessageW(hwnd, WM_GETICON, ICON_SMALL as usize, 0) as _;
            if data.hIcon.is_null() {
                data.hIcon = SendMessageW(hwnd, WM_GETICON, ICON_BIG as usize, 0) as _;
            }
            for (dst, src) in data.szTip.iter_mut().zip("CatHorizon".encode_utf16()) {
                *dst = src;
            }
            Self {
                data,
                visible: false,
                attached,
            }
        }
    }

    pub fn update(&mut self, minimized: bool) -> Option<Action> {
        if RECREATE.replace(false) {
            self.visible = false;
        }
        if self.attached && minimized != self.visible {
            unsafe {
                if minimized {
                    if Shell_NotifyIconW(NIM_ADD, &self.data) != 0 {
                        self.data.Anonymous.uVersion = NOTIFYICON_VERSION_4;
                        Shell_NotifyIconW(NIM_SETVERSION, &self.data);
                    }
                } else {
                    Shell_NotifyIconW(NIM_DELETE, &self.data);
                }
            }
            // Retry a missing shell only after restore or TaskbarCreated.
            self.visible = minimized;
        }
        PENDING.take()
    }
}

impl Drop for Taskbar {
    fn drop(&mut self) {
        self.update(false);
        if self.attached {
            unsafe { RemoveWindowSubclass(self.data.hWnd, Some(callback), 1) };
        }
    }
}

#[test]
fn restore_notification_does_not_discard_a_pending_exit() {
    let mut taskbar = Taskbar {
        data: unsafe { std::mem::zeroed() },
        visible: false,
        attached: false,
    };
    for notification in [WM_LBUTTONUP, NIN_SELECT, KEY_SELECT] {
        PENDING.set(Some(Action::AskExit));
        let result = unsafe {
            callback(
                ptr::null_mut(),
                NOTIFY,
                ICON_ID as usize,
                ((ICON_ID << 16) | notification) as isize,
                1,
                0,
            )
        };
        assert_eq!(result, 0);
        assert_eq!(taskbar.update(false), Some(Action::AskExit));
        assert_eq!(taskbar.update(false), None);
    }
}

#[test]
fn explorer_task_only_asks_the_running_app_to_exit() -> Result<()> {
    let _apartment = apartment()?;
    let link = exit_link()?;
    let mut args = [0u16; 64];
    unsafe {
        link.GetArguments(&mut args)?;
        let store: IPropertyStore = link.cast()?;
        let mut title = PROPERTYKEY::default();
        PSGetPropertyKeyFromName(w!("System.Title"), &mut title)?;
        let value = store.GetValue(&title)?;
        assert_eq!(windows::core::BSTR::try_from(&value)?.to_string(), "Exit");
    }
    assert_eq!(
        String::from_utf16_lossy(&args).trim_end_matches('\0'),
        "--request-exit"
    );
    Ok(())
}
