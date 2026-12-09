#!/usr/bin/env python3
"""Capture a final CatHorizon installer's real WebView without installing it.

Requires Windows, Python 3.13 and the already installed Playwright package.
Runs only when explicitly invoked. It neither builds a setup nor installs
dependencies. A caller-supplied final distribution SHA-256 is mandatory.
The matching CatHorizon-Payload.zip must be beside the final setup.
"""

from __future__ import annotations

import argparse
from contextlib import contextmanager, ExitStack
import csv
import ctypes
from ctypes import wintypes as w
import hashlib
import json
import ntpath
import os
from pathlib import Path
import re
import socket
import stat
import struct
import subprocess
import sys
import time
import urllib.parse
import urllib.request
import zipfile


PROJECT = Path(__file__).absolute().parents[1]
FINAL_NAME = "CatHorizon-Setup.exe"
ORIGINAL_HASHES = {
    "e498513d726806d52ae504926980cc7c925061a83514b64fa48eb3444b15bb6b",
    "921f0d373b7ddcefd7d4ee5d6da7d339d48e75be36998174368fc0fa90d718d6",
    "e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503",
}
# Normalized Function.prototype.toString() bodies from the recovered installer UI.
FUNCTION_HASHES = {
    "startInstall": "3e3eed9c17af621c8bccff77694ffc81f71f1548325345a62f068954eee1e611",
    "spawnShock": "dc08da450c371c71477ad2dc4c80ab7aae32aef2b51c5b6aa73691ce64b2ebc4",
}
MAX_CDP_BODY = 1024 * 1024


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def write_json(path: Path, value: object) -> None:
    with path.open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(value, stream, ensure_ascii=False, indent=2)
        stream.write("\n")


def safe_path(path: Path, *, must_exist: bool) -> Path:
    """Reject network/device paths and reparse points, including ancestors."""
    path = path.absolute()
    text = str(path)
    require(not text.startswith(("\\\\", "//")), "Network/device path refused.")
    require(not any(c in text for c in '\x00\r\n"'), "Unsafe path characters.")
    require(not any(part in (".", "..") or part.endswith((".", " ")) for part in path.parts), "Ambiguous Windows path.")
    require(":" not in text[2:], "Alternate data stream refused.")
    for item in (*reversed(path.parents), path):
        try:
            info = item.lstat()
        except FileNotFoundError:
            continue
        require(not stat.S_ISLNK(info.st_mode) and not getattr(info, "st_file_attributes", 0) & 0x400,
                f"Symlink/reparse point refused: {item}")
    if must_exist:
        require(path.is_file(), f"Input file not found: {path}")
    return path


class Windows:
    """Small Win32 surface: file locks, version data, owned job and GUI metrics."""

    def __init__(self) -> None:
        self.kernel = ctypes.WinDLL("kernel32", use_last_error=True)
        self.user = ctypes.WinDLL("user32", use_last_error=True)
        self.version = ctypes.WinDLL("version", use_last_error=True)
        self.ip = ctypes.WinDLL("iphlpapi", use_last_error=True)
        self.callback_type = ctypes.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
        self.configure(self.kernel, "CreateFileW", [w.LPCWSTR, w.DWORD, w.DWORD, w.LPVOID, w.DWORD, w.DWORD, w.HANDLE], w.HANDLE)
        self.configure(self.kernel, "ReadFile", [w.HANDLE, w.LPVOID, w.DWORD, ctypes.POINTER(w.DWORD), w.LPVOID], w.BOOL)
        self.configure(self.kernel, "SetFilePointerEx", [w.HANDLE, ctypes.c_longlong, w.LPVOID, w.DWORD], w.BOOL)
        self.configure(self.kernel, "CloseHandle", [w.HANDLE], w.BOOL)
        self.configure(self.kernel, "CreateJobObjectW", [w.LPVOID, w.LPCWSTR], w.HANDLE)
        self.configure(self.kernel, "SetInformationJobObject", [w.HANDLE, ctypes.c_int, w.LPVOID, w.DWORD], w.BOOL)
        self.configure(self.kernel, "QueryInformationJobObject", [w.HANDLE, ctypes.c_int, w.LPVOID, w.DWORD, w.LPVOID], w.BOOL)
        self.configure(self.kernel, "AssignProcessToJobObject", [w.HANDLE, w.HANDLE], w.BOOL)
        self.configure(self.kernel, "TerminateJobObject", [w.HANDLE, w.UINT], w.BOOL)
        self.configure(self.kernel, "CreateProcessW", [w.LPCWSTR, w.LPWSTR, w.LPVOID, w.LPVOID, w.BOOL, w.DWORD, w.LPVOID, w.LPCWSTR, w.LPVOID, w.LPVOID], w.BOOL)
        self.configure(self.kernel, "ResumeThread", [w.HANDLE], w.DWORD)
        self.configure(self.kernel, "WaitForSingleObject", [w.HANDLE, w.DWORD], w.DWORD)
        self.configure(self.kernel, "GetExitCodeProcess", [w.HANDLE, ctypes.POINTER(w.DWORD)], w.BOOL)
        self.configure(self.kernel, "TerminateProcess", [w.HANDLE, w.UINT], w.BOOL)
        self.configure(self.user, "EnumWindows", [self.callback_type, w.LPARAM], w.BOOL)
        self.configure(self.user, "GetWindowThreadProcessId", [w.HWND, ctypes.POINTER(w.DWORD)], w.DWORD)
        self.configure(self.user, "IsWindowVisible", [w.HWND], w.BOOL)
        self.configure(self.user, "GetClientRect", [w.HWND, ctypes.POINTER(w.RECT)], w.BOOL)
        self.configure(self.user, "GetWindowTextW", [w.HWND, w.LPWSTR, ctypes.c_int], ctypes.c_int)
        self.configure(self.user, "GetDpiForWindow", [w.HWND], w.UINT)
        self.configure(self.user, "PostMessageW", [w.HWND, w.UINT, w.WPARAM, w.LPARAM], w.BOOL)
        self.configure(self.user, "SetThreadDpiAwarenessContext", [w.HANDLE], w.HANDLE)
        self.configure(self.version, "GetFileVersionInfoSizeW", [w.LPCWSTR, ctypes.POINTER(w.DWORD)], w.DWORD)
        self.configure(self.version, "GetFileVersionInfoW", [w.LPCWSTR, w.DWORD, w.DWORD, w.LPVOID], w.BOOL)
        self.configure(self.version, "VerQueryValueW", [w.LPCVOID, w.LPCWSTR, ctypes.POINTER(w.LPVOID), ctypes.POINTER(w.UINT)], w.BOOL)
        self.configure(self.ip, "GetExtendedTcpTable", [w.LPVOID, ctypes.POINTER(w.DWORD), w.BOOL, w.ULONG, ctypes.c_int, w.ULONG], w.DWORD)

    @staticmethod
    def configure(library, name, arguments, result) -> None:
        function = getattr(library, name)
        function.argtypes = arguments
        function.restype = result

    @staticmethod
    def check(result) -> None:
        if not result:
            raise ctypes.WinError(ctypes.get_last_error())

    def metadata(self, path: Path) -> dict:
        ignored = w.DWORD()
        size = self.version.GetFileVersionInfoSizeW(str(path), ctypes.byref(ignored))
        self.check(size)
        buffer = ctypes.create_string_buffer(size)
        self.check(self.version.GetFileVersionInfoW(str(path), 0, size, buffer))
        pointer, length = w.LPVOID(), w.UINT()
        self.check(self.version.VerQueryValueW(buffer, "\\VarFileInfo\\Translation", ctypes.byref(pointer), ctypes.byref(length)))
        translations = ctypes.string_at(pointer, length.value)
        require(len(translations) >= 4 and len(translations) % 4 == 0, "Invalid PE version translation table.")
        language, codepage = struct.unpack_from("<HH", translations)
        result = {}
        for key in ("ProductName", "FileDescription", "OriginalFilename", "FileVersion", "ProductVersion"):
            query = f"\\StringFileInfo\\{language:04x}{codepage:04x}\\{key}"
            self.check(self.version.VerQueryValueW(buffer, query, ctypes.byref(pointer), ctypes.byref(length)))
            result[key] = ctypes.wstring_at(pointer, length.value).rstrip("\x00")
        require(result["ProductName"] == "CatHorizon" and result["OriginalFilename"].casefold() == FINAL_NAME.casefold(), "Input is not the final branded CatHorizon installer.")
        require(result["FileDescription"].startswith("CatHorizon"), "CatHorizon file description missing.")
        version = result["ProductVersion"]
        require(version == result["FileVersion"] and bool(re.fullmatch(r"\d+(?:\.\d+){1,3}(?:[-+][A-Za-z0-9.+-]+)?", version)), "Final product version is invalid.")
        require(not re.search(r"test|fixture|synthe|icon-check|link-only", version, re.I), "Synthetic/test installer refused.")
        return result

    def listeners(self, port: int) -> list[dict]:
        size = w.DWORD()
        code = self.ip.GetExtendedTcpTable(None, ctypes.byref(size), False, 2, 3, 0)
        require(code in (0, 122), f"GetExtendedTcpTable sizing failed: {code}")
        buffer = ctypes.create_string_buffer(max(size.value, 4))
        code = self.ip.GetExtendedTcpTable(buffer, ctypes.byref(size), False, 2, 3, 0)
        require(code == 0, f"GetExtendedTcpTable failed: {code}")
        data = buffer.raw[:size.value]
        count = struct.unpack_from("<I", data)[0]
        require(len(data) >= 4 + count * 24, "Truncated TCP owner table.")
        rows = []
        for index in range(count):
            _, address, net_port, _, _, pid = struct.unpack_from("<6I", data, 4 + index * 24)
            if socket.ntohs(net_port & 0xffff) == port:
                rows.append({"address": socket.inet_ntoa(struct.pack("<I", address)), "port": port, "pid": pid})
        return rows

    def windows(self, pid: int) -> list[dict]:
        found = []

        @self.callback_type
        def visit(handle, _):
            owner = w.DWORD()
            self.user.GetWindowThreadProcessId(handle, ctypes.byref(owner))
            if owner.value == pid and self.user.IsWindowVisible(handle):
                title, rectangle = ctypes.create_unicode_buffer(512), w.RECT()
                self.user.GetWindowTextW(handle, title, len(title))
                if self.user.GetClientRect(handle, ctypes.byref(rectangle)):
                    dpi = self.user.GetDpiForWindow(handle) or 96
                    width, height = rectangle.right - rectangle.left, rectangle.bottom - rectangle.top
                    found.append({"hwnd": int(handle), "pid": pid, "title": title.value,
                                  "client_physical": [width, height], "dpi": dpi,
                                  "client_logical": [round(width * 96 / dpi, 2), round(height * 96 / dpi, 2)]})
            return True

        self.check(self.user.EnumWindows(visit, 0))
        return found


class LockedImage:
    def __init__(self, api: Windows, path: Path) -> None:
        self.api, self.path = api, path
        # GENERIC_READ / FILE_SHARE_READ: no writer/deleter while held.
        self.handle = api.kernel.CreateFileW(str(path), 0x80000000, 1, None, 3, 0x00200000 | 0x08000000, None)
        if self.handle == ctypes.c_void_p(-1).value:
            raise ctypes.WinError(ctypes.get_last_error())

    def blocks(self):
        self.api.check(self.api.kernel.SetFilePointerEx(self.handle, 0, None, 0))
        buffer, count = ctypes.create_string_buffer(1024 * 1024), w.DWORD()
        while True:
            self.api.check(self.api.kernel.ReadFile(self.handle, buffer, len(buffer), ctypes.byref(count), None))
            if not count.value:
                return
            yield buffer.raw[:count.value]

    def fingerprint(self) -> str:
        digest = hashlib.sha256()
        for block in self.blocks():
            digest.update(block)
        return digest.hexdigest()

    def copy(self, destination: Path) -> str:
        digest = hashlib.sha256()
        with destination.open("xb") as stream:
            for block in self.blocks():
                stream.write(block)
                digest.update(block)
            stream.flush()
            os.fsync(stream.fileno())
        return digest.hexdigest()

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.api.kernel.CloseHandle(self.handle)


class OwnedGui:
    """Create suspended, assign a private kill-on-close Job, then explicitly resume."""

    def __init__(self, api: Windows, executable: Path, environment: dict[str, str]) -> None:
        class BasicLimits(ctypes.Structure):
            _fields_ = [("process_time", ctypes.c_longlong), ("job_time", ctypes.c_longlong),
                        ("flags", w.DWORD), ("min_ws", ctypes.c_size_t), ("max_ws", ctypes.c_size_t),
                        ("active", w.DWORD), ("affinity", ctypes.c_size_t), ("priority", w.DWORD), ("scheduling", w.DWORD)]

        class Limits(ctypes.Structure):
            _fields_ = [("basic", BasicLimits), ("io", ctypes.c_ulonglong * 6),
                        ("process_memory", ctypes.c_size_t), ("job_memory", ctypes.c_size_t),
                        ("peak_process", ctypes.c_size_t), ("peak_job", ctypes.c_size_t)]

        class Startup(ctypes.Structure):
            _fields_ = [("cb", w.DWORD), ("reserved", w.LPWSTR), ("desktop", w.LPWSTR), ("title", w.LPWSTR),
                        ("x", w.DWORD), ("y", w.DWORD), ("width", w.DWORD), ("height", w.DWORD),
                        ("xchars", w.DWORD), ("ychars", w.DWORD), ("fill", w.DWORD), ("flags", w.DWORD),
                        ("show", w.WORD), ("reserved_size", w.WORD), ("reserved_ptr", w.LPVOID),
                        ("stdin", w.HANDLE), ("stdout", w.HANDLE), ("stderr", w.HANDLE)]

        class ProcessInfo(ctypes.Structure):
            _fields_ = [("process", w.HANDLE), ("thread", w.HANDLE), ("pid", w.DWORD), ("tid", w.DWORD)]

        self.api, self.process, self.thread, self.pid = api, None, None, None
        self.job = api.kernel.CreateJobObjectW(None, None)
        api.check(self.job)
        try:
            limits = Limits()
            limits.basic.flags = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE; no breakaway.
            api.check(api.kernel.SetInformationJobObject(self.job, 9, ctypes.byref(limits), ctypes.sizeof(limits)))
            require(all("\x00" not in key + value for key, value in environment.items()), "NUL in child environment.")
            block = ctypes.create_unicode_buffer("\x00".join(f"{key}={value}" for key, value in sorted(environment.items(), key=lambda pair: pair[0].upper())) + "\x00\x00")
            startup, info = Startup(), ProcessInfo()
            startup.cb = ctypes.sizeof(startup)
            argv = ctypes.create_unicode_buffer(subprocess.list2cmdline([str(executable)]))
            api.check(api.kernel.CreateProcessW(str(executable), argv, None, None, False,
                                               0x4 | 0x400 | 0x200, block, str(executable.parent),
                                               ctypes.byref(startup), ctypes.byref(info)))
            self.process, self.thread, self.pid = info.process, info.thread, info.pid
            api.check(api.kernel.AssignProcessToJobObject(self.job, self.process))
        except BaseException:
            if self.process:
                api.kernel.TerminateProcess(self.process, 1)  # Only the still-suspended process just created.
                api.kernel.CloseHandle(self.process)
            if self.thread:
                api.kernel.CloseHandle(self.thread)
            api.kernel.CloseHandle(self.job)
            raise

    def resume(self) -> None:
        if self.api.kernel.ResumeThread(self.thread) == 0xffffffff:
            raise ctypes.WinError(ctypes.get_last_error())
        self.api.kernel.CloseHandle(self.thread)
        self.thread = None

    def pids(self) -> set[int]:
        buffer = ctypes.create_string_buffer(8 + 4096 * ctypes.sizeof(ctypes.c_size_t))
        self.api.check(self.api.kernel.QueryInformationJobObject(self.job, 3, buffer, len(buffer), None))
        count = struct.unpack_from("<I", buffer, 4)[0]
        require(count <= 4096, "Owned job process list exceeds capture limit.")
        return set((ctypes.c_size_t * count).from_buffer(buffer, 8))

    def exit_code(self) -> int | None:
        if self.api.kernel.WaitForSingleObject(self.process, 0) == 0x102:
            return None
        code = w.DWORD()
        self.api.check(self.api.kernel.GetExitCodeProcess(self.process, ctypes.byref(code)))
        return code.value

    def close(self) -> dict:
        result = {"scope": "private Job Object containing only the created installer and its descendants", "wm_close_sent": False, "forced_owned_job": False}
        try:
            if self.exit_code() is None:
                for window in self.api.windows(self.pid):
                    result["wm_close_sent"] |= bool(self.api.user.PostMessageW(window["hwnd"], 0x10, 0, 0))
                self.api.kernel.WaitForSingleObject(self.process, 3000)
            if self.pids():
                self.api.check(self.api.kernel.TerminateJobObject(self.job, 1))
                result["forced_owned_job"] = True
                self.api.kernel.WaitForSingleObject(self.process, 3000)
            result["root_exit_code"] = self.exit_code()
            result["root_stopped"] = result["root_exit_code"] is not None
        finally:
            if self.thread:
                self.api.kernel.CloseHandle(self.thread)
            self.api.kernel.CloseHandle(self.process)
            # KILL_ON_JOB_CLOSE also removes any remaining owned WebView descendants.
            self.api.kernel.CloseHandle(self.job)
        return result


def child_environment(output: Path, port: int) -> dict[str, str]:
    root = output / "sandbox"
    profile = root / "user"
    local, roaming, temporary = profile / "AppData/Local", profile / "AppData/Roaming", root / "temp"
    home = local / "CatHorizon"
    system = Path(os.environ.get("SystemRoot", r"C:\Windows"))
    environment = {name: os.environ[name] for name in
                   ("SystemRoot", "WINDIR", "SystemDrive", "ComSpec", "ProgramFiles", "ProgramW6432",
                    "ProgramFiles(x86)", "PROCESSOR_ARCHITECTURE", "NUMBER_OF_PROCESSORS") if name in os.environ}
    environment.update({
        "PATH": str(system / "System32"), "PATHEXT": ".COM;.EXE;.BAT;.CMD",
        "USERPROFILE": str(profile), "HOME": str(profile),
        "HOMEDRIVE": profile.drive, "HOMEPATH": str(profile)[len(profile.drive):],
        "LOCALAPPDATA": str(local), "APPDATA": str(roaming),
        "TEMP": str(temporary), "TMP": str(temporary), "TMPDIR": str(temporary),
        "XDG_CONFIG_HOME": str(home / "config"), "XDG_DATA_HOME": str(home / "data"),
        "XDG_STATE_HOME": str(home / "state"), "XDG_CACHE_HOME": str(home / "cache"),
        "OPENCODE_CONFIG_DIR": str(home / "config/opencode"),
        "WEBVIEW2_USER_DATA_FOLDER": str(home / "installer-webview"),
        "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS": f"--remote-debugging-port={port} --remote-debugging-address=127.0.0.1",
        "NO_PROXY": "127.0.0.1,localhost,::1", "DO_NOT_TRACK": "1",
    })
    for name in ("USERPROFILE", "LOCALAPPDATA", "APPDATA", "TEMP", "XDG_CONFIG_HOME", "XDG_DATA_HOME",
                 "XDG_STATE_HOME", "XDG_CACHE_HOME", "OPENCODE_CONFIG_DIR", "WEBVIEW2_USER_DATA_FOLDER"):
        Path(environment[name]).mkdir(parents=True, exist_ok=True)
    return environment


@contextmanager
def driver_environment(environment: dict[str, str]):
    """Keep the newly created Playwright driver in the disposable profile too."""
    previous = dict(os.environ)
    try:
        os.environ.clear()
        os.environ.update(environment)
        # This installed Playwright supports WebView targets reported as CDP "other".
        # Driver-only option; it does not weaken Chromium sandbox or Web security.
        os.environ["PW_CHROMIUM_ATTACH_TO_OTHER"] = "1"
        yield
    finally:
        os.environ.clear()
        os.environ.update(previous)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *_):
        return None


def await_cdp(api: Windows, owned: OwnedGui, port: int, deadline: float) -> tuple[str, list[dict]]:
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    last_error = "The owned WebView has not exposed a CDP listener."
    while time.monotonic() < deadline:
        require(owned.exit_code() is None, f"Installer exited before CDP attachment: exit={owned.exit_code()}.")
        listeners = api.listeners(port)
        if listeners:
            require(all(row["address"] == "127.0.0.1" and row["pid"] in owned.pids() for row in listeners),
                    f"CDP port is not exclusive to the owned job on loopback: {listeners}")
            try:
                with client.open(f"http://127.0.0.1:{port}/json/version", timeout=1) as response:
                    body = response.read(MAX_CDP_BODY + 1)
                require(len(body) <= MAX_CDP_BODY, "CDP discovery body exceeds 1 MiB.")
                endpoint = json.loads(body)["webSocketDebuggerUrl"]
                uri = urllib.parse.urlsplit(endpoint)
                require(uri.scheme == "ws" and uri.hostname == "127.0.0.1" and uri.port == port
                        and not uri.username and not uri.password, "CDP advertised an unexpected WebSocket address.")
                return endpoint, listeners
            except (OSError, ValueError, KeyError) as error:
                last_error = f"{type(error).__name__}: {error}"
        time.sleep(0.1)
    raise TimeoutError(f"CDP unavailable at 127.0.0.1:{port}: {last_error}")


READ_UI = r"""() => ({
    title: document.title, heading: document.getElementById('mainHead')?.textContent,
    brand: document.querySelector('.tb-brand span')?.textContent,
    viewport: [innerWidth, innerHeight], device_pixel_ratio: devicePixelRatio,
    checkboxes: [...document.querySelectorAll('input[type=checkbox]')].map(e=>({id:e.id,checked:e.checked})),
    destination: document.getElementById('destPath')?.textContent,
    destination_title: document.getElementById('destPath')?.title,
    selected_destination: typeof selectedInstallDir==='string' ? selectedInstallDir : null,
    logos: [...document.querySelectorAll('.tb-brand img,.logo-img')].map(e=>({complete:e.complete,width:e.naturalWidth,height:e.naturalHeight})),
    start_install: typeof startInstall==='function' ? Function.prototype.toString.call(startInstall) : null,
    spawn_shock: typeof spawnShock==='function' ? Function.prototype.toString.call(spawnShock) : null,
    options_visible: !!document.getElementById('optionsPane') && getComputedStyle(document.getElementById('optionsPane')).display!=='none',
    install_disabled: document.getElementById('installBtn')?.disabled,
    launch_visible: !!document.getElementById('launchBtn') && getComputedStyle(document.getElementById('launchBtn')).display!=='none'
})"""


CAPTURE_IPC = r"""({expectedStart,expectedShock}) => {
    const start=window.startInstall, shock=window.spawnShock;
    if (Function.prototype.toString.call(start)!==expectedStart || Function.prototype.toString.call(shock)!==expectedShock)
        throw new Error('UI function changed since the verified preflight. No function was invoked.');
    const descriptor=Object.getOwnPropertyDescriptor(window,'ipc');
    if (!descriptor || !('value' in descriptor)) throw new Error('Wry IPC descriptor missing.');
    // Wry freezes its wrapper. Replace only the JavaScript method it delegates to,
    // without ever invoking the saved native postMessage method.
    const bridge=window.chrome?.webview;
    if(!bridge || typeof bridge.postMessage!=='function' ||
       Function.prototype.toString.call(window.ipc.postMessage).replace(/\s+/g,'')!=='s=>window.chrome.webview.postMessage(s)')
        throw new Error('Unknown Wry transport wrapper. startInstall was not invoked.');
    const transportDescriptor=Object.getOwnPropertyDescriptor(bridge,'postMessage');
    if((transportDescriptor && (!('value' in transportDescriptor) || (!transportDescriptor.configurable && !transportDescriptor.writable))) ||
       (!transportDescriptor && !Object.isExtensible(bridge)))
        throw new Error('Transport method cannot be captured safely. startInstall was not invoked.');
    const originalTransport=bridge.postMessage;
    if (typeof shocks==='undefined' || !Array.isArray(shocks)) throw new Error('Known canvas state missing.');
    const ids=['optionsPane','progressBox','installBtn','cancelBtn'];
    const saved=ids.map(id=>{const e=document.getElementById(id); if(!e)throw new Error('Missing '+id);
        return {e,attributes:[...e.attributes].map(a=>[a.name,a.value]),disabled:e.disabled};});
    const boxes=[...document.querySelectorAll('input[type=checkbox]')].map(e=>({e,checked:e.checked}));
    const oldShocks=shocks.slice(), messages=[];
    const capture=message=>messages.push(String(message));
    const before=document.documentElement.outerHTML;
    let restored=false;
    try {
        Object.defineProperty(bridge,'postMessage',transportDescriptor?{...transportDescriptor,value:capture}:{value:capture,configurable:true,writable:true});
        if(bridge.postMessage!==capture)throw new Error('Transport capture replacement failed.');
        for (const enabled of [true,false]) {
            document.getElementById('optNet').checked=enabled;
            const count=messages.length;
            start(); // Original verified function; its only IPC destination is capture above.
            if(messages.length!==count+1)throw new Error('Expected exactly one captured install message.');
        }
    } finally {
        if(transportDescriptor)Object.defineProperty(bridge,'postMessage',transportDescriptor);
        else delete bridge.postMessage;
        for(const item of saved){for(const a of [...item.e.attributes])item.e.removeAttribute(a.name);
            for(const [name,value] of item.attributes)item.e.setAttribute(name,value);
            if(typeof item.disabled==='boolean')item.e.disabled=item.disabled;}
        for(const item of boxes)item.e.checked=item.checked;
        shocks.splice(0,shocks.length,...oldShocks);
        restored=window.ipc===descriptor.value && bridge.postMessage===originalTransport && document.documentElement.outerHTML===before
            && boxes.every(item=>item.e.checked===item.checked)
            && shocks.length===oldShocks.length && shocks.every((item,i)=>item===oldShocks[i]);
        if(!restored)throw new Error('Could not restore all intercepted IPC/DOM/checkbox/canvas state.');
    }
    return {messages,restored,native_transport_invoked:false,button_clicked:false,
            original_function_invocations:2,canvas_shocks_restored:true,
            capture_layer:'window.chrome.webview.postMessage JavaScript method; frozen Wry wrapper unchanged'};
}"""


def same_windows_path(left: str, right: str) -> bool:
    return ntpath.normcase(ntpath.normpath(left)) == ntpath.normcase(ntpath.normpath(right))


def payload_identity(setup: Path, payload: Path, metadata: dict) -> dict:
    """Read the version only from a payload proven to be embedded in this setup."""
    from verify_release import verify_embedded_payload

    embedding = verify_embedded_payload(setup, payload)
    with zipfile.ZipFile(payload) as archive:
        manifests = [entry for entry in archive.infolist() if entry.filename.casefold() == "package-manifest.json"]
        require(len(manifests) == 1 and manifests[0].filename == "package-manifest.json",
                "Payload must contain one unambiguous root package-manifest.json.")
        entry = manifests[0]
        require(0 < entry.file_size <= 4 * 1024 * 1024, "Payload manifest exceeds its 4 MiB limit or is empty.")
        with archive.open(entry) as stream:
            body = stream.read(4 * 1024 * 1024 + 1)
        require(len(body) == entry.file_size, "Payload manifest size mismatch.")
    manifest = json.loads(body)
    require(isinstance(manifest, dict) and type(manifest.get("schema_version")) is int
            and manifest["schema_version"] == 1 and manifest.get("algorithm") == "sha256"
            and manifest.get("name") == "CatHorizon", "Invalid branded payload manifest.")
    version = manifest.get("version")
    require(isinstance(version, str) and 0 < len(version) <= 128
            and bool(re.fullmatch(r"\d+(?:\.\d+){1,3}(?:[-+][A-Za-z0-9.+-]+)?", version)),
            "Invalid payload product version.")
    require(version == metadata.get("ProductVersion") == metadata.get("FileVersion")
            and metadata.get("ProductName") == manifest["name"],
            "Payload brand/version differs from the locked setup's Windows metadata.")
    label = f"{manifest['name']} {version}"
    return {"name": manifest["name"], "version": version, "title": label, "brand": label,
            "payload": str(payload), "manifest": entry.filename,
            "manifest_sha256": hashlib.sha256(body).hexdigest(), **embedding}


def capture_ui(api: Windows, owned: OwnedGui, endpoint: str, output: Path,
               environment: dict[str, str], timeout: float, report: dict, events: list[dict]) -> None:
    from playwright.sync_api import sync_playwright

    def event(kind: str, data: dict) -> None:
        if len(events) < 500:
            events.append({"kind": kind, "observed_monotonic": time.monotonic(), "data": data})

    with driver_environment(environment), sync_playwright() as playwright:
        browser = playwright.chromium.connect_over_cdp(endpoint, timeout=timeout * 1000)
        browser_session = browser.new_browser_cdp_session()
        targets = browser_session.send("Target.getTargets")["targetInfos"]
        report["cdp_target_inventory"] = targets
        report["playwright_driver_options"] = {"PW_CHROMIUM_ATTACH_TO_OTHER": "1", "applies_to": "Playwright driver only"}
        write_json(output / "cdp-targets.json", targets)
        deadline = time.monotonic() + timeout
        page = None
        while time.monotonic() < deadline:
            require(owned.exit_code() is None, "Installer exited while waiting for its WebView page.")
            for context in browser.contexts:
                for candidate in context.pages:
                    if not candidate.is_closed() and candidate.locator('#mainHead').count() == 1:
                        require(page in (None, candidate), "More than one installer page matched.")
                        page = candidate
            if page:
                break
            # Allow the Playwright connection to dispatch events while waiting.
            if browser.contexts and browser.contexts[0].pages:
                browser.contexts[0].pages[0].wait_for_timeout(100)
            else:
                time.sleep(0.1)
        if page is None:
            report["native_windows"] = api.windows(owned.pid)
            report["cdp_pages_at_failure"] = [{"url": item.url} for context in browser.contexts for item in context.pages]
            candidates = [item for context in browser.contexts for item in context.pages if not item.is_closed()]
            require(len(candidates) == 1, "CDP attached, but no unique real WebView page could be captured. See cdp-targets.json.")
            page = candidates[0]
            report["missing_installer_dom"] = True
            # Preserve the actual blank/error target; never inject HTML or navigate it.
        page.set_default_timeout(timeout * 1000)
        session = page.context.new_cdp_session(page)
        session.on("Runtime.consoleAPICalled", lambda data: event("console", data))
        session.on("Runtime.exceptionThrown", lambda data: event("exception", data))
        session.on("Log.entryAdded", lambda data: event("browser_log", data))
        session.on("Network.requestWillBeSent", lambda data: event("request", {"url": data.get("request", {}).get("url", "")[:2048]}))
        session.send("Runtime.enable")
        session.send("Log.enable")
        session.send("Network.enable")
        report["console_observation"] = "Runtime.enable replays available buffered console messages; Log/Network observed only since CDP attachment. No OS-wide network/registry tracing."
        if not report.get("missing_installer_dom"):
            page.wait_for_function("document.getElementById('mainHead')?.textContent==='Instalar.' && [...document.images].every(e=>e.complete && e.naturalWidth>0)")
        observed = page.evaluate(READ_UI)
        write_json(output / "initial-dom.json", observed)
        report["ui_observed"] = observed
        expected_destination = str(Path(environment["LOCALAPPDATA"]) / "Programs/CatHorizon")
        checks = {
            "document_title_cathorizon": observed["title"] == report["expected_product"]["title"],
            "brand_cathorizon_version": observed.get("brand") == report["expected_product"]["brand"],
            "heading_instalar": observed["heading"] == "Instalar.",
            "viewport_880x610_without_emulation": observed["viewport"] == [880, 610],
            "three_original_checkboxes_checked": observed["checkboxes"] == [
                {"id": "optNet", "checked": True}, {"id": "optDesktop", "checked": True}, {"id": "optPath", "checked": True}],
            "destination_uses_disposable_localappdata": all(isinstance(observed[key], str) and same_windows_path(observed[key], expected_destination)
                                                           for key in ("destination", "destination_title", "selected_destination")),
            "both_logos_loaded": len(observed["logos"]) == 2 and all(image["complete"] and image["width"] > 0 and image["height"] > 0 for image in observed["logos"]),
            "initial_options_ready": observed["options_visible"] and not observed["install_disabled"] and not observed["launch_visible"],
        }
        native = [window for window in api.windows(owned.pid) if "CatHorizon" in window["title"]]
        report["native_windows"] = native
        # Tao's frameless Windows host includes its 1 px edge on each side.
        # The actual WebView viewport and PNG must still be exactly 880x610.
        checks["native_host_contains_real_880x610_webview"] = len(native) == 1 and all(
            expected <= actual <= expected + 2 for actual, expected in zip(native[0]["client_logical"], (880, 610)))
        report["checks"] = checks
        # Capture the real unmodified initial page, even if a visual assertion fails.
        html = page.content()
        require(len(html.encode("utf-8")) <= 4 * 1024 * 1024, "Unexpected DOM larger than 4 MiB.")
        (output / "initial.html").write_text(html, encoding="utf-8")
        page.screenshot(path=str(output / "initial.png"), full_page=False, scale="css", animations="allow")
        header = (output / "initial.png").read_bytes()[:24]
        require(header[:8] == b"\x89PNG\r\n\x1a\n", "WebView screenshot is not a PNG.")
        report["screenshot"] = {"path": "initial.png", "dimensions": list(struct.unpack_from(">II", header, 16)),
                                "source": "actual attached WebView page", "scale": "css", "viewport_emulated": False}
        require(all(checks.values()) and report["screenshot"]["dimensions"] == [880, 610],
                "Initial UI assertions failed: " + ", ".join(key for key, value in checks.items() if not value))
        for name, key in (("startInstall", "start_install"), ("spawnShock", "spawn_shock")):
            body = observed[key]
            require(isinstance(body, str) and hashlib.sha256(body.replace("\r\n", "\n").encode()).hexdigest() == FUNCTION_HASHES[name],
                    f"{name} differs from the known recovered body. IPC test was not invoked.")
        # Screenshot capture can transiently normalize browser styles. Compare the
        # IPC round trip with the DOM immediately before it, after that capture.
        before_ipc = page.content()
        (output / "before-ipc.html").write_text(before_ipc, encoding="utf-8")
        ipc = page.evaluate(CAPTURE_IPC, {"expectedStart": observed["start_install"], "expectedShock": observed["spawn_shock"]})
        write_json(output / "ipc-capture.json", ipc)
        report["ipc"] = ipc
        expected_keys = {"cmd", "install_warp", "connect_warp", "enable_tor_auto", "desktop_shortcut", "add_path", "install_dir"}
        require(ipc["restored"] and len(ipc["messages"]) == 2, "IPC capture/restoration failed.")
        for enabled, message in zip((True, False), ipc["messages"]):
            value = json.loads(message)
            require(set(value) == expected_keys and value["cmd"] == "install" and same_windows_path(value["install_dir"], expected_destination), "Captured IPC schema/destination differs.")
            require(all(value[name] is enabled for name in ("install_warp", "connect_warp", "enable_tor_auto"))
                    and value["desktop_shortcut"] is True and value["add_path"] is True, "Captured optional flags differ.")
        restored_dom = page.content()
        (output / "restored.html").write_text(restored_dom, encoding="utf-8")
        report["dom_comparison"] = {"initial_sha256": hashlib.sha256(html.encode()).hexdigest(),
                                    "before_ipc_sha256": hashlib.sha256(before_ipc.encode()).hexdigest(),
                                    "restored_sha256": hashlib.sha256(restored_dom.encode()).hexdigest()}
        require(restored_dom == before_ipc, "DOM changed after IPC restoration.")
        report["checks"]["ipc_three_flags_true_and_false_without_native_transport"] = True
        report["checks"]["dom_restored_after_capture"] = True
        session.detach()
        # Stopping the Playwright driver disconnects CDP. Do not send Browser.close.


def write_console(output: Path, events: list[dict]) -> None:
    write_json(output / "console.json", events)
    with (output / "console.csv").open("x", encoding="utf-8-sig", newline="") as stream:
        writer = csv.writer(stream, quoting=csv.QUOTE_ALL)
        writer.writerow(("kind", "observed_monotonic", "data_json"))
        for entry in events:
            cells = [entry["kind"], str(entry["observed_monotonic"]), json.dumps(entry["data"], ensure_ascii=False)]
            writer.writerow(["'" + cell if re.match(r"^[\s]*[=+\-@]", cell) else cell for cell in cells])


def run(args: argparse.Namespace) -> tuple[dict, int]:
    require(os.name == "nt" and sys.version_info[:2] == (3, 13), "Use Windows and the already installed Python 3.13 interpreter.")
    require(bool(re.fullmatch(r"[0-9a-fA-F]{64}", args.expected_sha256)), "A final distribution SHA-256 (64 hexadecimal characters) is required.")
    expected = args.expected_sha256.lower()
    require(expected not in ORIGINAL_HASHES, "An original/reference input hash is forbidden.")
    source = safe_path(args.exe, must_exist=True)
    require(source.name.casefold() == FINAL_NAME.casefold(), f"Input must be the final distribution {FINAL_NAME}.")
    forbidden = [PROJECT / name for name in ("source", "recovered", "native")]
    forbidden.append(PROJECT.parent / "GambiarraInfinite")
    require(not any(source.is_relative_to(folder) for folder in forbidden), "Original/source/recovered/build-tree inputs are forbidden.")
    output = safe_path(args.output, must_exist=False)
    require(output.parent.is_dir(), "Output parent must already exist; choose a new child directory.")
    require(not output.exists(), "--output must be a NEW directory; existing outputs are never overwritten.")
    output.mkdir(exist_ok=False)
    report = {"schema_version": 1, "status": "failed", "phase": "preflight", "installation_executed": False,
              "launch_executed": False, "folder_picker_opened": False, "product_modified": False,
              "input": {"path": str(source), "expected_sha256": expected}, "output": str(output),
              "checks": {}, "errors": [], "synthetic_setup_built": False,
              "limits": ["Environment redirection is not a separate Windows account or registry hive.",
                         "No registry/PATH/VPN writes are requested by this workflow; incidental OS/WebView behavior is not traced.",
                         "Input identity is checked against the caller's expected final hash; this alone does not prove source provenance.",
                         "No installation, engine startup, WARP/Tor connectivity or parity with the original is tested."]}
    events, owned, api = [], None, None

    def cleanup_owned() -> None:
        nonlocal owned
        if owned is not None:
            process, owned = owned, None
            report["cleanup"] = process.close()
            require(report["cleanup"]["root_stopped"], "The created installer did not stop during owned cleanup.")

    try:
        with ExitStack() as stack:
            api = Windows()
            # Obtain physical client metrics without changing target DPI or viewport.
            old_dpi = api.user.SetThreadDpiAwarenessContext(ctypes.c_void_p(-4))
            if old_dpi:
                stack.callback(api.user.SetThreadDpiAwarenessContext, old_dpi)
            original = stack.enter_context(LockedImage(api, source))
            actual = original.fingerprint()
            report["input"]["actual_sha256"] = actual
            require(actual == expected and actual not in ORIGINAL_HASHES, "Input SHA-256 mismatch; no executable was started.")
            snapshot_dir = output / "snapshot"
            snapshot_dir.mkdir()
            snapshot = snapshot_dir / FINAL_NAME
            require(original.copy(snapshot) == expected, "Snapshot copy hash mismatch.")
            image = stack.enter_context(LockedImage(api, snapshot))
            require(image.fingerprint() == expected, "Locked snapshot SHA-256 mismatch.")

            def verify_image_bytes() -> None:
                report["input"]["unchanged_after_run"] = original.fingerprint() == expected
                report["snapshot"]["unchanged_after_run"] = image.fingerprint() == expected
                require(report["input"]["unchanged_after_run"] and report["snapshot"]["unchanged_after_run"],
                        "Executable bytes changed during capture.")

            report["snapshot"] = {"path": str(snapshot), "sha256": expected, "windows_write_delete_denied_during_run": True}
            stack.callback(verify_image_bytes)
            report["metadata"] = api.metadata(snapshot)
            payload = safe_path(source.with_name("CatHorizon-Payload.zip"), must_exist=True)
            stack.enter_context(LockedImage(api, payload))
            report["expected_product"] = payload_identity(snapshot, payload, report["metadata"])
            try:
                import playwright.sync_api  # Existing package only. Never pip/browser install.
            except ImportError as error:
                raise RuntimeError("Playwright is missing from this Python 3.13 environment; no installation was attempted.") from error
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as reservation:
                reservation.bind(("127.0.0.1", 0))
                port = reservation.getsockname()[1]
                environment = child_environment(output, port)
                report["child_environment"] = environment
                report["argv"] = [str(snapshot)]
                report["phase"] = "create_suspended_owned_gui"
                owned = OwnedGui(api, snapshot, environment)
                # Registered after the image locks: cleanup runs before either lock is released.
                stack.callback(cleanup_owned)
                report["created_pid"] = owned.pid
                report["job_assigned_before_resume"] = True
            # The reservation is released immediately before the owned GUI starts.
            owned.resume()
            report["phase"] = "cdp_discovery"
            endpoint, listeners = await_cdp(api, owned, port, time.monotonic() + args.timeout_seconds)
            report["cdp"] = {"endpoint": endpoint, "listeners": listeners, "loopback_owner_verified": True}
            report["phase"] = "capture_real_webview"
            capture_ui(api, owned, endpoint, output, environment, args.timeout_seconds, report, events)
            console_errors = [entry for entry in events if entry["kind"] == "exception"
                              or entry["kind"] == "console" and entry["data"].get("type") in ("error", "assert")
                              or entry["kind"] == "browser_log" and entry["data"].get("entry", {}).get("level") == "error"]
            report["checks"]["no_observed_console_errors"] = not console_errors
            require(not console_errors, "Console/JavaScript errors were observed; see console.json.")
            destination = Path(environment["LOCALAPPDATA"]) / "Programs/CatHorizon"
            report["checks"]["no_product_installed_in_disposable_destination"] = not destination.exists()
            require(not destination.exists(), "Unexpected installation destination was created.")
            report["status"] = "passed"
            report["phase"] = "complete"
    except Exception as error:
        report["status"] = "failed"
        report["errors"].append({"type": type(error).__name__, "message": str(error), "phase": report["phase"]})
    finally:
        if owned is not None:
            try:
                cleanup_owned()
            except Exception as error:
                report["status"] = "failed"
                report["errors"].append({"type": type(error).__name__, "message": str(error), "phase": "owned_process_cleanup"})
        write_console(output, events)
        write_json(output / "ui-checks.json", report["checks"])
        write_json(output / "report.json", report)
    return report, 0 if report["status"] == "passed" else 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--exe", required=True, type=Path, help="Final CatHorizon-Setup.exe distribution file; never an original or fixture.")
    parser.add_argument("--expected-sha256", required=True, help="SHA-256 from the final distribution verification, supplied by main.")
    parser.add_argument("--output", required=True, type=Path, help="NEW evidence directory; parent must exist.")
    parser.add_argument("--timeout-seconds", type=float, default=30, help="Each CDP/UI stage timeout, 1..60 seconds.")
    args = parser.parse_args()
    try:
        require(1 <= args.timeout_seconds <= 60, "Timeout must be between 1 and 60 seconds.")
        report, code = run(args)
    except Exception as error:
        print(json.dumps({"status": "failed_preflight", "error_type": type(error).__name__, "error": str(error),
                          "installation_executed": False, "product_modified": False}, ensure_ascii=False))
        return 1
    print(json.dumps({"status": report["status"], "phase": report["phase"], "output": report["output"],
                      "installation_executed": False, "product_modified": False, "errors": report["errors"]}, ensure_ascii=False))
    return code


if __name__ == "__main__":
    raise SystemExit(main())
