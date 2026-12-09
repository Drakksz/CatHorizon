"""Capture the actual CatHorizon WebView2 with a disposable, gated V5 profile.

Default invocation launches the explicitly hashed rebuilt binaries. --prepare-only
creates the stage and evidence plan without launching either binary or Playwright.
Never imports recovered code, installs browsers, or changes Windows network policy.
"""

from __future__ import annotations

import argparse
import asyncio
import ctypes
from ctypes import wintypes as W
import hashlib
import ipaddress
import json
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


REQUIRED_ENV = {
    "OPENCODE_DISABLE_MODELS_FETCH": "1",
    "OPENCODE_DISABLE_AUTOUPDATE": "1",
    "OPENCODE_CONFIG_PROJECT_DISABLE": "1",
    "OPENCODE_DISABLE_CLAUDE_CODE": "1",
    "OPENCODE_DISABLE_FILEWATCHER": "1",
    "OPENCODE_DISABLE_FFF": "1",
    "LARPCODE_AUTO_ROTATE": "0",
    "LARPCODE_WARP_ROTATE": "0",
    "LARPCODE_FREE_FALLBACK": "0",
    "LARPCODE_FORCE_TOR": "0",
    "LARPCODE_CURL_IMPERSONATE": "none",
    "LARPCODE_REQUIRE_PROXY": "0",
    "GAMBIARRA_GATEWAY_ENABLED": "0",
    "GAMBIARRA_NATIVE_RUST": "1",
    "LARPCODE_RICH_PRESENCE": "0",
    "DO_NOT_TRACK": "1",
}
REQUIRED_PLUGINS = {
    "-larpcode.spoof.user-agent", "-opencode.provider.ollama",
    "-opencode.provider.lmstudio", "-opencode.provider.vllm",
    "-gambiarra.provider.beaverai", "-larpcode.provider.puter",
}
OPTIONAL_PLUGINS = {"-larpcode.provider.keyless", "-larpcode.provider.pollinations",
                    "-larpcode.provider.public-chat-bridge", "-larpcode.provider.web-models"}
ORIGINAL_HASHES = {
    "921f0d373b7ddcefd7d4ee5d6da7d339d48e75be36998174368fc0fa90d718d6",
    "e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503",
}
ROUTES = [
    ("01-home", "/", "#root"),
    ("02-new-session-autojb", "/new-session", "#root"),
    ("03-settings", "/settings?tab=general", ".settings-content, .settings-tab-body"),
    ("04-image", "/image", '[data-component="gambiarra-image-studio"]'),
    ("05-extensions", "/settings?tab=extensions", ".settings-content, .settings-tab-body"),
]
AUTOJB = '.gb-jb-toggle, [data-slot="larpcode-abliterated-toggle"], button[aria-label="Toggle Auto JB"]'


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def digest(path):
    value = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            value.update(chunk)
    return value.hexdigest()


def no_links(path):
    path = Path(path).absolute()
    for entry in [*reversed(path.parents), path]:
        try:
            metadata = entry.lstat()
        except FileNotFoundError:
            continue
        require(not stat.S_ISLNK(metadata.st_mode)
                and not getattr(metadata, "st_file_attributes", 0) & 0x400,
                f"Symlink/reparse point refused: {entry}")


def write_json(path, value):
    with Path(path).open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(value, stream, ensure_ascii=False, indent=2)
        stream.write("\n")


def clean_url(value):
    """Keep origins and paths only. Never persist credentials, queries or pairing codes."""
    try:
        parsed = urllib.parse.urlsplit(value)
        path = re.sub(r"/auth/connect/[^/]+", "/auth/connect/[redacted]", parsed.path)
        authority = parsed.hostname or ""
        if parsed.port:
            authority += f":{parsed.port}"
        return urllib.parse.urlunsplit((parsed.scheme, authority, path, "", ""))
    except (ValueError, TypeError):
        return "[unparseable URL]"


def redact(value):
    text = str(value)
    text = re.sub(r"(?:https?|wss?)://[^\s<>\"']+", lambda match: clean_url(match[0]), text)
    text = re.sub(r"(?i)\b(?:Basic|Bearer)\s+[A-Za-z0-9._~+/=-]+", "[redacted authorization]", text)
    text = re.sub(r"(?i)(?:password|api[_-]?key|auth[_-]?token|secret|cookie|authorization)\s*[:=]\s*[^\s,;}]+", "[redacted secret]", text)
    text = re.sub(r"\b[0-9a-fA-F]{48,}\b|\b[A-Za-z0-9_-]{40,}\b", "[redacted opaque value]", text)
    return text[:12000]


def check_plan(path):
    require(path.stat().st_size <= 65536, "Smoke plan is too large")
    plan = json.loads(path.read_text(encoding="utf-8"))
    require(isinstance(plan, dict), "Smoke plan must be an object")
    environment = plan.get("environment")
    require(isinstance(environment, dict), "Smoke plan must provide environment gates")
    require(all(environment.get(key) == value for key, value in REQUIRED_ENV.items()),
            "Smoke plan lacks a required V5 gate or changes its reviewed value")
    extras = {"CI": "1", "NO_PROXY": "127.0.0.1,localhost,::1", "no_proxy": "127.0.0.1,localhost,::1",
              "CATHORIZON_WARP_AUTOSTART": "0", "CATHORIZON_LOCAL_PROXY_AUTOSTART": "0"}
    require(all(key in REQUIRED_ENV or extras.get(key) == value for key, value in environment.items()),
            "Unreviewed environment override in smoke plan")
    configuration = plan.get("configuration")
    require(isinstance(configuration, dict) and set(configuration) == {"plugins"},
            "Only the reviewed plugin exclusions are accepted in configuration")
    plugins = configuration["plugins"]
    require(isinstance(plugins, list) and all(isinstance(item, str) for item in plugins),
            "Plugin exclusions must be strings")
    require(REQUIRED_PLUGINS <= set(plugins) <= REQUIRED_PLUGINS | OPTIONAL_PLUGINS,
            "Missing startup exclusions or unreviewed plugin changes")
    require(plan.get("whisper_dependencies_in_smoke_staging") is False,
            "Smoke plan must exclude Whisper dependencies")
    require(plan.get("distribution_features_changed") is False, "Distribution changes are not a smoke gate")
    return plan


def copy_verified(source, target, expected):
    no_links(source)
    require(source.is_file(), f"Input file absent: {source}")
    require(re.fullmatch(r"[a-fA-F0-9]{64}", expected) is not None, "Expected SHA-256 must contain 64 hex digits")
    expected = expected.lower()
    require(expected not in ORIGINAL_HASHES, "Original executables are forbidden; provide rebuilt artifacts")
    require(digest(source) == expected, f"Input SHA-256 mismatch: {source.name}")
    with source.open("rb") as stream:
        header = stream.read(64)
        require(header[:2] == b"MZ" and len(header) == 64, "Input is not a Windows executable")
        stream.seek(struct.unpack_from("<I", header, 60)[0])
        require(stream.read(6) == b"PE\0\0\x64\x86", "Expected x64 PE executable")
    target.parent.mkdir(parents=True, exist_ok=True)
    with source.open("rb") as stream, target.open("xb") as output:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            output.write(chunk)
        output.flush()
        os.fsync(output.fileno())
    require(digest(target) == expected and digest(source) == expected, "Snapshot changed while copying")
    return {"input": str(source), "snapshot": str(target), "size": target.stat().st_size, "sha256": expected}


def make_environment(output, plan, port):
    # Start from nothing: no inherited keys, proxy credentials, service lease, OTLP or config injection.
    buffer = ctypes.create_unicode_buffer(32768)
    windows = ctypes.WinDLL("kernel32", use_last_error=True)
    windows.GetWindowsDirectoryW.argtypes = [W.LPWSTR, W.UINT]
    windows.GetWindowsDirectoryW.restype = W.UINT
    require(windows.GetWindowsDirectoryW(buffer, len(buffer)) != 0, "Cannot resolve Windows directory")
    winroot = Path(buffer.value)
    sandbox = output / "sandbox"
    user = sandbox / "user"
    local = user / "AppData/Local"
    profile = local / "CatHorizon"
    # A closed loopback proxy prevents background HTTP(S) from taking a direct route
    # before CDP attaches. No proxy process or listener is created; the engine bypasses it.
    with socket.socket() as reservation:
        reservation.bind(("127.0.0.1", 0))
        closed_proxy_port = reservation.getsockname()[1]
    environment = {
        "SystemRoot": str(winroot), "WINDIR": str(winroot),
        "SystemDrive": winroot.drive, "ComSpec": str(winroot / "System32/cmd.exe"),
        "PATH": os.pathsep.join([str(winroot / "System32"), str(winroot)]),
        "USERPROFILE": str(user), "HOME": str(user), "HOMEDRIVE": user.drive,
        "HOMEPATH": str(user)[len(user.drive):], "OPENCODE_TEST_HOME": str(user),
        "LOCALAPPDATA": str(local), "APPDATA": str(user / "AppData/Roaming"),
        "PROGRAMDATA": str(sandbox / "ProgramData"), "TEMP": str(sandbox / "temp"),
        "TMP": str(sandbox / "temp"), "XDG_CONFIG_HOME": str(profile / "config"),
        "XDG_DATA_HOME": str(profile / "data"), "XDG_STATE_HOME": str(profile / "state"),
        "XDG_CACHE_HOME": str(profile / "cache"), "OPENCODE_CONFIG_DIR": str(profile / "config/opencode"),
        "GAMBIARRA_WHISPER_DIR": str(sandbox / "empty-whisper"),
        "CI": "1", "NO_PROXY": "127.0.0.1,localhost,::1", "PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD": "1",
        "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS": (
            f"--remote-debugging-port={port} --remote-debugging-address=127.0.0.1 "
            "--disable-background-networking --disable-component-update --disable-sync "
            "--disable-domain-reliability --dns-prefetch-disable --no-first-run --mute-audio "
            f"--proxy-server=http://127.0.0.1:{closed_proxy_port} "
            "--proxy-bypass-list=127.0.0.1;localhost;[::1] "
            '--host-resolver-rules="MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost" '
            "--dns-over-https-mode=off --disable-quic"
        ),
    }
    environment.update(plan["environment"])
    for key in ["USERPROFILE", "LOCALAPPDATA", "APPDATA", "PROGRAMDATA", "TEMP", "TMP",
                "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_STATE_HOME", "XDG_CACHE_HOME",
                "OPENCODE_CONFIG_DIR", "GAMBIARRA_WHISPER_DIR"]:
        Path(environment[key]).mkdir(parents=True, exist_ok=True)
    configuration = Path(environment["OPENCODE_CONFIG_DIR"]) / "opencode.json"
    write_json(configuration, plan["configuration"])
    return environment, profile, configuration


def whisper_candidates(engine, profile, environment):
    parent = engine.parent
    local = Path(environment["LOCALAPPDATA"])
    candidates = [Path(environment["GAMBIARRA_WHISPER_DIR"]),
                  profile / "installer/deps/whisper", profile / "deps/whisper"]
    candidates += [parent / suffix for suffix in
                   ["../../../deps/whisper", "../../deps/whisper", "../deps/whisper", "deps/whisper"]]
    candidates += [local / "Programs" / name / "deps/whisper"
                   for name in ["GambiarraCode", "GambiarraInfinite", "LarpCode", "CatHorizon"]]
    result = []
    for candidate in candidates:
        candidate = Path(os.path.abspath(candidate))
        no_links(candidate)
        entries = [] if not candidate.exists() else list(candidate.iterdir())
        require(not entries, f"Whisper discovery candidate is not empty: {candidate}")
        result.append({"path": str(candidate), "absent_or_empty": True})
    return result


class WindowsRun:
    """Own a suspended-start job tree; never select processes by executable name to terminate them."""

    def __init__(self):
        self.kernel = ctypes.WinDLL("kernel32", use_last_error=True)
        self.user = ctypes.WinDLL("user32", use_last_error=True)
        k = self.kernel
        for name, restype, arguments in [
            ("CreateJobObjectW", W.HANDLE, [ctypes.c_void_p, W.LPCWSTR]),
            ("SetInformationJobObject", W.BOOL, [W.HANDLE, ctypes.c_int, ctypes.c_void_p, W.DWORD]),
            ("QueryInformationJobObject", W.BOOL, [W.HANDLE, ctypes.c_int, ctypes.c_void_p, W.DWORD, ctypes.c_void_p]),
            ("AssignProcessToJobObject", W.BOOL, [W.HANDLE, W.HANDLE]),
            ("TerminateJobObject", W.BOOL, [W.HANDLE, W.UINT]),
            ("OpenProcess", W.HANDLE, [W.DWORD, W.BOOL, W.DWORD]),
            ("CloseHandle", W.BOOL, [W.HANDLE]),
            ("WaitForSingleObject", W.DWORD, [W.HANDLE, W.DWORD]),
            ("ResumeThread", W.DWORD, [W.HANDLE]),
            ("QueryFullProcessImageNameW", W.BOOL, [W.HANDLE, W.DWORD, W.LPWSTR, ctypes.POINTER(W.DWORD)]),
        ]:
            function = getattr(k, name); function.restype = restype; function.argtypes = arguments

        class Basic(ctypes.Structure):
            _fields_ = [("process_time", ctypes.c_int64), ("job_time", ctypes.c_int64),
                        ("flags", W.DWORD), ("min_ws", ctypes.c_size_t), ("max_ws", ctypes.c_size_t),
                        ("active", W.DWORD), ("affinity", ctypes.c_size_t),
                        ("priority", W.DWORD), ("scheduling", W.DWORD)]
        class Extended(ctypes.Structure):
            _fields_ = [("basic", Basic), ("io", ctypes.c_uint64 * 6),
                        ("process_memory", ctypes.c_size_t), ("job_memory", ctypes.c_size_t),
                        ("peak_process", ctypes.c_size_t), ("peak_job", ctypes.c_size_t)]
        self.job = k.CreateJobObjectW(None, None)
        require(self.job, "Create smoke process job failed")
        limits = Extended(); limits.basic.flags = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        if not k.SetInformationJobObject(self.job, 9, ctypes.byref(limits), ctypes.sizeof(limits)):
            k.CloseHandle(self.job); self.job = None
            raise RuntimeError("Set smoke job limits failed")
        self.process = None; self.pid = None
        self.close_request = None

    def launch(self, executable, cwd, environment):
        class Startup(ctypes.Structure):
            _fields_ = [("cb", W.DWORD), ("reserved", W.LPWSTR), ("desktop", W.LPWSTR),
                        ("title", W.LPWSTR), ("x", W.DWORD), ("y", W.DWORD),
                        ("cx", W.DWORD), ("cy", W.DWORD), ("chars_x", W.DWORD),
                        ("chars_y", W.DWORD), ("fill", W.DWORD), ("flags", W.DWORD),
                        ("show", W.WORD), ("reserved_size", W.WORD),
                        ("reserved_data", ctypes.c_void_p), ("stdin", W.HANDLE),
                        ("stdout", W.HANDLE), ("stderr", W.HANDLE)]
        class Process(ctypes.Structure):
            _fields_ = [("process", W.HANDLE), ("thread", W.HANDLE), ("pid", W.DWORD), ("tid", W.DWORD)]
        create = self.kernel.CreateProcessW
        create.restype = W.BOOL
        create.argtypes = [W.LPCWSTR, W.LPWSTR, ctypes.c_void_p, ctypes.c_void_p, W.BOOL,
                           W.DWORD, ctypes.c_void_p, W.LPCWSTR, ctypes.POINTER(Startup), ctypes.POINTER(Process)]
        startup = Startup(); startup.cb = ctypes.sizeof(startup)
        info = Process()
        command = ctypes.create_unicode_buffer(subprocess.list2cmdline([str(executable)]))
        block = ctypes.create_unicode_buffer("\0".join(f"{key}={value}" for key, value in
                                                    sorted(environment.items(), key=lambda pair: pair[0].upper())) + "\0\0")
        require(create(str(executable), command, None, None, False, 0x4 | 0x400,
                       block, str(cwd), ctypes.byref(startup), ctypes.byref(info)),
                f"CreateProcessW failed ({ctypes.get_last_error()})")
        self.process = info.process; self.pid = info.pid
        try:
            if not self.kernel.AssignProcessToJobObject(self.job, info.process):
                terminate = self.kernel.TerminateProcess
                terminate.argtypes = [W.HANDLE, W.UINT]; terminate.restype = W.BOOL
                terminate(info.process, 1)
                raise RuntimeError("Cannot assign the suspended host to its smoke job")
            require(self.kernel.ResumeThread(info.thread) != 0xffffffff, "Cannot resume staged host")
        finally:
            self.kernel.CloseHandle(info.thread)

    def alive(self):
        return bool(self.process and self.kernel.WaitForSingleObject(self.process, 0) == 0x102)

    def pids(self):
        buffer = ctypes.create_string_buffer(8 + 8192 * ctypes.sizeof(ctypes.c_size_t))
        require(self.kernel.QueryInformationJobObject(self.job, 3, buffer, len(buffer), None),
                "Cannot enumerate own smoke job")
        count = struct.unpack_from("<I", buffer.raw, 4)[0]
        require(count <= 8192, "Smoke job process list exceeds bound")
        code = "Q" if ctypes.sizeof(ctypes.c_size_t) == 8 else "I"
        return set(struct.unpack_from("<" + code * count, buffer.raw, 8))

    def image(self, pid):
        handle = self.kernel.OpenProcess(0x1000, False, pid)
        if not handle:
            return None
        try:
            size = W.DWORD(32768); value = ctypes.create_unicode_buffer(size.value)
            return value.value if self.kernel.QueryFullProcessImageNameW(handle, 0, value, ctypes.byref(size)) else None
        finally:
            self.kernel.CloseHandle(handle)

    def window_records(self):
        result = []
        callback_type = ctypes.WINFUNCTYPE(W.BOOL, W.HWND, W.LPARAM)
        self.user.GetWindowThreadProcessId.argtypes = [W.HWND, ctypes.POINTER(W.DWORD)]
        self.user.GetWindowThreadProcessId.restype = W.DWORD
        self.user.GetWindowTextW.argtypes = [W.HWND, W.LPWSTR, ctypes.c_int]
        self.user.GetClassNameW.argtypes = [W.HWND, W.LPWSTR, ctypes.c_int]
        self.user.IsWindowVisible.argtypes = [W.HWND]; self.user.IsWindowVisible.restype = W.BOOL
        self.user.GetWindow.argtypes = [W.HWND, W.UINT]; self.user.GetWindow.restype = W.HWND
        self.user.GetAncestor.argtypes = [W.HWND, W.UINT]; self.user.GetAncestor.restype = W.HWND
        self.user.GetWindowLongPtrW.argtypes = [W.HWND, ctypes.c_int]
        self.user.GetWindowLongPtrW.restype = ctypes.c_ssize_t
        self.user.PostMessageW.argtypes = [W.HWND, W.UINT, W.WPARAM, W.LPARAM]
        self.user.PostMessageW.restype = W.BOOL
        @callback_type
        def callback(hwnd, _):
            pid = W.DWORD(); thread = self.user.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
            if pid.value == self.pid:
                title = ctypes.create_unicode_buffer(512); self.user.GetWindowTextW(hwnd, title, len(title))
                classname = ctypes.create_unicode_buffer(256); self.user.GetClassNameW(hwnd, classname, len(classname))
                result.append({"hwnd": int(hwnd), "pid": pid.value, "thread_id": thread,
                               "title": redact(title.value), "class": classname.value,
                               "visible": bool(self.user.IsWindowVisible(hwnd)),
                               "owner": int(self.user.GetWindow(hwnd, 4) or 0),
                               "root": int(self.user.GetAncestor(hwnd, 2) or 0),
                               "child_style": bool(self.user.GetWindowLongPtrW(hwnd, -16) & 0x40000000)})
            return True
        self.user.EnumWindows.argtypes = [callback_type, W.LPARAM]
        self.user.EnumWindows.restype = W.BOOL
        require(self.user.EnumWindows(callback, 0), "Cannot enumerate host top-level windows")
        return result

    def request_close(self):
        records = self.window_records()
        candidates = [entry for entry in records if entry["pid"] == self.pid
                      and entry["title"] == "CatHorizon" and entry["class"] == "Window Class"
                      and entry["visible"] and entry["owner"] == 0
                      and entry["root"] == entry["hwnd"] and not entry["child_style"]]
        require(len(candidates) == 1, "Expected exactly one visible unowned top-level Tao host window")
        target = candidates[0]
        ctypes.set_last_error(0)
        posted = bool(self.user.PostMessageW(target["hwnd"], 0x10, 0, 0))
        self.close_request = {"message": "WM_CLOSE", "target": target,
                              "enumerated_top_level_host_windows": records, "posted": posted,
                              "win32_error": ctypes.get_last_error() if not posted else 0}
        require(posted, "Could not post WM_CLOSE to the matched Tao host window")
        return self.close_request

    def windows(self, close=False):
        records = self.window_records()
        if close:
            self.request_close()
        return [entry["title"] for entry in records if entry["title"]]

    def cleanup(self):
        if not self.job:
            return {"already_closed": True}
        before = sorted(self.pids())
        graceful = bool(self.close_request and not self.alive())
        if self.alive():
            self.request_close()
            graceful = self.kernel.WaitForSingleObject(self.process, 5000) == 0
        forced = bool(self.pids())
        if forced:
            require(self.kernel.TerminateJobObject(self.job, 0), "Cannot terminate own smoke job")
        if self.process:
            self.kernel.WaitForSingleObject(self.process, 5000)
        deadline = time.monotonic() + 5
        remaining = sorted(self.pids())
        while remaining and time.monotonic() < deadline:
            time.sleep(.05)
            remaining = sorted(self.pids())
        self.kernel.CloseHandle(self.job); self.job = None
        if self.process:
            self.kernel.CloseHandle(self.process); self.process = None
        return {"owned_pids_before_cleanup": before, "host_closed_gracefully": graceful,
                "terminate_job_called": forced, "close_request": self.close_request,
                "remaining_job_pids_at_close": remaining,
                "scope": "only the suspended-start smoke job; host job handles its engine; no process-name termination"}


def tcp_rows():
    """Read TCP ownership without process command lines, credentials or WMI subprocesses."""
    function = ctypes.WinDLL("iphlpapi").GetExtendedTcpTable
    function.argtypes = [ctypes.c_void_p, ctypes.POINTER(W.ULONG), W.BOOL, W.ULONG, ctypes.c_int, W.ULONG]
    function.restype = W.DWORD
    result = []
    for family, width in [(socket.AF_INET, 24), (socket.AF_INET6, 56)]:
        size = W.ULONG(0)
        status = function(None, ctypes.byref(size), False, family, 5, 0)
        require(status in [0, 122], "Cannot size TCP ownership table")
        for _ in range(3):
            require(4 <= size.value <= 16 * 1024 * 1024, "Invalid TCP ownership table size")
            buffer = ctypes.create_string_buffer(size.value)
            status = function(buffer, ctypes.byref(size), False, family, 5, 0)
            if status != 122:
                break
        require(status == 0, "Cannot read TCP ownership table")
        count = struct.unpack_from("<I", buffer.raw)[0]
        require(4 + count * width <= len(buffer), "Truncated TCP ownership table")
        for index in range(count):
            row = buffer.raw[4 + index * width:4 + (index + 1) * width]
            if family == socket.AF_INET:
                state, local, port, remote, remote_port, pid = struct.unpack("<6I", row)
                local = socket.inet_ntop(family, struct.pack("<I", local))
                remote = socket.inet_ntop(family, struct.pack("<I", remote))
            else:
                local = socket.inet_ntop(family, row[:16]); remote = socket.inet_ntop(family, row[24:40])
                port = struct.unpack_from("<I", row, 20)[0]
                remote_port, state, pid = struct.unpack_from("<3I", row, 44)
            result.append({"pid": pid, "state": state, "local_address": local,
                           "local_port": socket.ntohs(port & 65535), "remote_address": remote,
                           "remote_port": socket.ntohs(remote_port & 65535)})
    return result


def origin_of(value):
    parsed = urllib.parse.urlsplit(value)
    require(parsed.scheme in ["http", "ws"] and parsed.hostname == "127.0.0.1"
            and parsed.port and not parsed.username and not parsed.password,
            "Expected an explicit loopback origin")
    return f"http://127.0.0.1:{parsed.port}"


def request_allowed(url, method, origin):
    try:
        parsed = urllib.parse.urlsplit(url)
        if parsed.scheme in ["data", "blob", "about"]:
            return True, "internal"
        if not origin or origin_of(url) != origin:
            return False, "outside_origin"
        if method not in ["GET", "HEAD", "OPTIONS"]:
            return False, "mutation"
        if (parsed.path.startswith(("/api/", "/_larpcode/"))
                and re.search(r"/(?:marketplace|stt|gateway|warp[^/]*|tor|rich-presence|reset[^/]*|rotate[^/]*|probe[^/]*|generate[^/]*|import[^/]*|export[^/]*)(?:/|$)", parsed.path, re.I)):
            return False, "disallowed_operation"
        return True, "local_read"
    except (RuntimeError, ValueError):
        return False, "outside_origin"


class Evidence:
    def __init__(self, output):
        self.output = output; self.count = 0; self.external = []; self.errors = []; self.asset_errors = []

    def event(self, kind, **fields):
        if self.count >= 10000:
            if self.count == 10000:
                self.count += 1
                with (self.output / "events.jsonl").open("a", encoding="utf-8") as stream:
                    stream.write('{"kind":"log_truncated","maximum_entries":10000}\n')
            return
        self.count += 1
        entry = {"time_monotonic": round(time.monotonic(), 3), "kind": kind, **fields}
        with (self.output / "events.jsonl").open("a", encoding="utf-8") as stream:
            stream.write(json.dumps(entry, ensure_ascii=False) + "\n")


DOM_SNAPSHOT = """() => {
  const root = document.querySelector('#root');
  const text = (root?.innerText || document.body?.innerText || '').slice(0, 18000);
  const elements = Array.from((root || document.body || document.documentElement).querySelectorAll('*')).slice(0, 1200).map(e => ({
    tag: e.tagName, role: e.getAttribute('role'), label: e.getAttribute('aria-label'),
    component: e.getAttribute('data-component'), action: e.getAttribute('data-action'),
    slot: e.getAttribute('data-slot'),
    text: /^(BUTTON|A|H[1-6]|LABEL|LEGEND)$/.test(e.tagName) ? e.innerText?.slice(0,160) : undefined
  }));
  return {title: document.title, url: location.href, ready: document.readyState,
    rootChildren: root?.children.length || 0, text, elements,
    native: {present: !!window.__GAMBIARRA_RUST__,
      implementation: window.__CATHORIZON_NATIVE__?.implementation,
      version: window.__CATHORIZON_NATIVE__?.version},
    scripts: Array.from(document.scripts).filter(s => s.src).map(s => s.src)};
}"""


def sanitize_tree(value):
    if isinstance(value, str):
        return redact(value)
    if isinstance(value, list):
        return [sanitize_tree(item) for item in value]
    if isinstance(value, dict):
        return {key: (clean_url(item) if key == "url" else sanitize_tree(item)) for key, item in value.items()}
    return value


async def capture(page, output, name):
    snapshot = await page.evaluate(DOM_SNAPSHOT)
    write_json(output / f"{name}.dom.json", sanitize_tree(snapshot))
    mask = page.locator('input[type="password"], input[name*="token" i], input[name*="key" i]')
    await page.screenshot(path=str(output / f"{name}.png"), full_page=False, mask=[mask], timeout=15000)
    return snapshot


def cdp_version(port):
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(f"http://127.0.0.1:{port}/json/version", timeout=1) as response:
        body = response.read(65537)
    require(len(body) <= 65536, "CDP discovery reply exceeds bound")
    value = json.loads(body)
    endpoint = value.get("webSocketDebuggerUrl", "")
    require(origin_of(endpoint) == f"http://127.0.0.1:{port}", "CDP endpoint escaped loopback")
    return endpoint


async def run_ui(run, environment, staged_host, staged_engine, port, output, report, timeout, close_only=False, expected_engine_version="5.0.0"):
    from playwright.async_api import async_playwright

    evidence = Evidence(output)
    allowed = {"origin": None}
    stop = asyncio.Event(); monitor_error = []
    expected_close = asyncio.Event()
    seen = {}; connections = {}; initial_browser = None

    def refresh_origin(rows=None, pids=None):
        pids = run.pids() if pids is None else pids
        engine_pids = {pid for pid in pids if (run.image(pid) or "").lower() == str(staged_engine).lower()}
        rows = tcp_rows() if rows is None else rows
        listeners = [row for row in rows if row["pid"] in engine_pids and row["state"] == 2]
        require(len({row["local_port"] for row in listeners}) <= 1, "Unexpected second engine listener (gateway or helper)")
        if listeners:
            require(all(row["local_address"] == "127.0.0.1" for row in listeners), "Engine listener escaped IPv4 loopback")
            origin = f"http://127.0.0.1:{listeners[0]['local_port']}"
            require(allowed["origin"] in [None, origin], "Engine origin changed during smoke")
            allowed["origin"] = origin

    async def monitor():
        while not stop.is_set():
            try:
                pids = run.pids()
                for pid in pids:
                    image = run.image(pid)
                    if not image:
                        continue
                    name = Path(image).name.lower()
                    expected = [str(staged_host).lower(), str(staged_engine).lower()]
                    if environment.get("CATHORIZON_WARP_AUTOSTART") == "0":
                        # The verified host still runs its bounded startup script
                        # to read the disabled setting. It is inside this job only.
                        expected.append(str(Path(environment["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe").lower())
                    require(image.lower() in expected or name in ["msedgewebview2.exe", "conhost.exe"],
                            f"Unexpected helper process created in smoke job: {name}")
                    seen[pid] = {"pid": pid, "image": image}
                rows = tcp_rows()
                refresh_origin(rows, pids)
                for row in rows:
                    if row["pid"] not in pids:
                        continue
                    key = tuple(row.values()); connections[key] = row
                    if row["state"] == 2:
                        require(ipaddress.ip_address(row["local_address"]).is_loopback,
                                "An owned listener is not bound to loopback")
                        if row["local_port"] == port:
                            continue
                        image = run.image(row["pid"])
                        require(image and image.lower() == str(staged_engine).lower(),
                                "Unexpected owned listener outside CDP and the engine")
                    elif row["remote_port"]:
                        require(ipaddress.ip_address(row["remote_address"]).is_loopback,
                                "Observed an owned TCP connection outside loopback")
                require(expected_close.is_set() or run.alive(), "Staged host exited during UI smoke")
            except Exception as error:
                monitor_error.append(redact(error))
                # Stop the owned job immediately if its process/listener constraints fail.
                if run.job:
                    run.kernel.TerminateJobObject(run.job, 1)
                return
            await asyncio.sleep(.15)

    async def checked_wait(seconds):
        end = time.monotonic() + seconds
        while time.monotonic() < end:
            require(not monitor_error, "; ".join(monitor_error))
            await asyncio.sleep(.1)

    async def handle_route(route):
        if allowed["origin"] is None:
            refresh_origin()
        permit, reason = request_allowed(route.request.url, route.request.method, allowed["origin"])
        if permit:
            await route.continue_()
        else:
            record = {"url": clean_url(route.request.url), "method": route.request.method, "reason": reason}
            evidence.event("request_aborted", **record)
            if reason == "outside_origin":
                evidence.external.append(record)
            await route.abort("blockedbyclient")

    async def route_handler(route):
        try:
            await handle_route(route)
        except Exception as error:
            if "Target page, context or browser has been closed" in str(error):
                evidence.event("route_target_closed", url=clean_url(route.request.url))
                return
            evidence.errors.append(redact(error))
            raise

    async def websocket_handler(route):
        permit, reason = request_allowed(route.url, "GET", allowed["origin"])
        if permit:
            route.connect_to_server()
        else:
            record = {"url": clean_url(route.url), "reason": reason}
            evidence.external.append(record); evidence.event("websocket_aborted", **record)
            await route.close(code=1008, reason="Smoke permits only the engine origin")

    def on_page(page):
        def failed(request):
            record = {"url": clean_url(request.url), "error": redact(request.failure)}
            if request.resource_type in ["script", "stylesheet"]:
                evidence.asset_errors.append(record)
            evidence.event("requestfailed", **record)
        def response(response):
            record = {"url": clean_url(response.url), "status": response.status}
            if response.status >= 400 and response.request.resource_type in ["script", "stylesheet"]:
                evidence.asset_errors.append(record)
            evidence.event("response", **record)
        page.on("console", lambda message: evidence.event("console", level=message.type, text=redact(message.text)))
        page.on("pageerror", lambda error: (evidence.errors.append(redact(error)), evidence.event("pageerror", text=redact(error))))
        page.on("requestfailed", failed)
        page.on("response", response)

    task = asyncio.create_task(monitor())
    old_environment = dict(os.environ)
    os.environ.clear(); os.environ.update(environment)
    try:
        deadline = time.monotonic() + timeout
        endpoint = None
        while time.monotonic() < deadline:
            require(not monitor_error, "; ".join(monitor_error))
            owners = [row for row in tcp_rows() if row["state"] == 2 and row["local_port"] == port]
            if owners:
                require(all(row["pid"] in run.pids()
                            and Path(run.image(row["pid"]) or "").name.lower() == "msedgewebview2.exe"
                            and ipaddress.ip_address(row["local_address"]).is_loopback
                            for row in owners), "CDP port is owned by a different process or exposed outside loopback")
                try:
                    endpoint = await asyncio.to_thread(cdp_version, port)
                    report["cdp"] = {"origin": f"http://127.0.0.1:{port}", "owner_pids": sorted({row["pid"] for row in owners})}
                    break
                except (OSError, ValueError, RuntimeError):
                    pass
            await checked_wait(.2)
        require(endpoint, "CDP unavailable for the staged WebView2; no substitute browser or HTML is used")
        async with async_playwright() as playwright:
            browser = await playwright.chromium.connect_over_cdp(endpoint, timeout=15000)
            require(len(browser.contexts) == 1, "Expected exactly the staged WebView2 browser context")
            context = browser.contexts[0]
            await context.route("**/*", route_handler)
            require(hasattr(context, "route_web_socket"), "Playwright >=1.48 is required for WebSocket routing")
            await context.route_web_socket("**/*", websocket_handler)
            await context.clear_permissions()
            guard_sessions = []
            async def page_network_guard(page):
                session = await context.new_cdp_session(page)
                guard_sessions.append(session)
                await session.send("Network.enable")
                await session.send("Network.setBypassServiceWorker", {"bypass": True})
                for permission in ["microphone", "camera"]:
                    await session.send("Browser.setPermission", {"permission": {"name": permission}, "setting": "denied"})
            guard_tasks = []
            def added_page(page):
                on_page(page)
                guard_tasks.append(asyncio.create_task(page_network_guard(page)))
            context.on("page", added_page)
            for page in context.pages:
                on_page(page)
                await page_network_guard(page)
            page = None
            while time.monotonic() < deadline:
                require(not monitor_error, "; ".join(monitor_error))
                refresh_origin()
                candidates = context.pages
                if candidates and not initial_browser:
                    initial_browser = clean_url(candidates[0].url)
                for candidate in candidates:
                    try:
                        if allowed["origin"] and origin_of(candidate.url) == allowed["origin"] and "/auth/connect/" not in candidate.url:
                            page = candidate; break
                    except (RuntimeError, ValueError):
                        pass
                if page:
                    break
                await checked_wait(.2)
            if not page and context.pages and "/auth/connect/" not in context.pages[0].url:
                try:
                    await capture(context.pages[0], output, "failure-real-webview-startup")
                except Exception:
                    pass
            require(page, "The real WebView did not reach the engine frontend after pairing")
            page.set_default_timeout(15000)
            try:
                # Playwright wait_for_function evaluates the predicate through eval in
                # the main world, which this app's CSP forbids. Direct function calls
                # through Runtime.callFunctionOn do not weaken CSP or require unsafe-eval.
                render_deadline = time.monotonic() + 30
                rendered = False
                while time.monotonic() < render_deadline:
                    rendered = await page.evaluate("() => document.querySelector('#root')?.children.length > 0 && document.body.innerText.length > 80")
                    if rendered:
                        break
                    await checked_wait(.2)
                require(rendered, "The real frontend did not render content within 30 seconds")
            except Exception:
                await capture(page, output, "failure-real-webview-render")
                raise
            report["origin"] = allowed["origin"]
            report["first_observed_page"] = initial_browser
            report["native_window_titles"] = run.windows()
            report["checks"] = {"native_window_title": "CatHorizon" in run.windows(), "autojb_visible": False}
            api = await page.evaluate("""async () => {
              const r = await fetch('/api/info', {credentials:'same-origin'});
              if (!r.ok) return {status:r.status};
              const j = await r.json(); return {status:r.status, pid:j.pid, version:j.version};
            }""")
            require(api.get("status") == 200 and api.get("pid") in run.pids()
                    and (run.image(api["pid"]) or "").lower() == str(staged_engine).lower(),
                    "Readiness PID is not the staged engine process")
            require(api.get("version", "").split("+")[0] == expected_engine_version,
                    f"Engine version differs from expected {expected_engine_version}")
            report["engine_identity"] = api
            if close_only:
                snapshot = await capture(page, output, "ready-before-wm-close")
                require(snapshot["native"]["implementation"] == "independent-cathorizon-host"
                        and snapshot["title"] == "CatHorizon" and snapshot["rootChildren"] > 0,
                        "Expected the actual ready CatHorizon UI before WM_CLOSE")
                require(not monitor_error, "; ".join(monitor_error))
                owned_before = sorted(run.pids())
                listeners_before = [row for row in tcp_rows() if row["pid"] in owned_before and row["state"] == 2]
                diagnostic = {"close_limit_seconds": 30, "ui_ready": True,
                              "owned_pids_before_close": owned_before, "listeners_before_close": listeners_before}
                report["close_diagnostic"] = diagnostic
                expected_close.set()
                started = time.monotonic()

                async def close_timer():
                    await asyncio.sleep(.1)
                    diagnostic["request"] = run.request_close()
                    diagnostic["posted_after_seconds"] = round(time.monotonic() - started, 3)

                timer = asyncio.create_task(close_timer())
                try:
                    await timer
                    wait = await asyncio.to_thread(run.kernel.WaitForSingleObject, run.process, 29900)
                    diagnostic["host_exited"] = wait == 0
                    diagnostic["host_exit_elapsed_seconds"] = round(time.monotonic() - started, 3)
                    run.kernel.GetExitCodeProcess.argtypes = [W.HANDLE, ctypes.POINTER(W.DWORD)]
                    run.kernel.GetExitCodeProcess.restype = W.BOOL
                    code = W.DWORD()
                    require(run.kernel.GetExitCodeProcess(run.process, ctypes.byref(code)), "Cannot read own host exit code")
                    diagnostic["host_exit_code"] = code.value
                    while run.pids() and time.monotonic() - started < 30:
                        await asyncio.sleep(.05)
                    diagnostic["remaining_job_pids"] = sorted(run.pids())
                    diagnostic["remaining_owned_listeners"] = [row for row in tcp_rows()
                                                               if row["pid"] in owned_before and row["state"] == 2]
                    diagnostic["total_elapsed_seconds"] = round(time.monotonic() - started, 3)
                    diagnostic["terminate_job_used_during_diagnostic"] = False
                    report["checks"] = {"ready_ui": True, "matched_tao_window": True,
                                        "normal_exit_zero": wait == 0 and code.value == 0,
                                        "descendants_closed": not diagnostic["remaining_job_pids"],
                                        "listeners_closed": not diagnostic["remaining_owned_listeners"],
                                        "within_close_limit": diagnostic["total_elapsed_seconds"] <= 30,
                                        "no_monitor_failure": not monitor_error}
                    require(all(report["checks"].values()), "Bounded matched-window close diagnostic failed")
                finally:
                    if not timer.done():
                        timer.cancel()
                        await asyncio.gather(timer, return_exceptions=True)
                return
            report["states"] = []
            try:
                for name, path, selector in ROUTES:
                    require(not monitor_error, "; ".join(monitor_error))
                    if name == "02-new-session-autojb":
                        # The shipped DraftRoute requires a real draft tab. Resolve an
                        # empty test directory through the actual GET location API, then
                        # let the actual New session button open its client-side draft.
                        # Do not fabricate storage, DOM, sessions, providers or models.
                        workspace = output / "sandbox/workspace"
                        workspace.mkdir(exist_ok=True)
                        location = await page.evaluate("""async directory => {
                          const u = new URL('/api/location', location.origin);
                          u.searchParams.set('location[directory]', directory);
                          const r = await fetch(u, {credentials:'same-origin'});
                          return {status:r.status};
                        }""", str(workspace))
                        report["draft_fixture"] = {"workspace": str(workspace), "location_status": location["status"],
                                                   "action": "GET location then actual New session button; client-side draft only"}
                        require(location["status"] == 200, "Synthetic workspace could not be resolved")
                        await page.goto(allowed["origin"] + "/", wait_until="domcontentloaded", timeout=30000)
                        await checked_wait(2)
                        await page.get_by_role("button", name=re.compile(r"^(Nova sessão|New session)$", re.I)).first.click()
                        await checked_wait(2)
                    else:
                        await page.goto(allowed["origin"] + path, wait_until="domcontentloaded", timeout=30000)
                    await page.locator(selector).first.wait_for(state="visible", timeout=25000)
                    await checked_wait(1.5)
                    snapshot = await capture(page, output, name)
                    expected = urllib.parse.urlsplit(path)
                    actual = urllib.parse.urlsplit(page.url)
                    query_valid = ("draftId" in urllib.parse.parse_qs(actual.query) if name == "02-new-session-autojb"
                                   else actual.query == expected.query)
                    valid = (actual.path == expected.path and query_valid
                             and "CatHorizon" in snapshot["title"] and snapshot["rootChildren"] > 0
                             and snapshot["native"]["present"]
                             and snapshot["native"]["implementation"] == "independent-cathorizon-host"
                             and str(snapshot["native"].get("version", "")).split("+")[0] == "5.0.0"
                             and bool(snapshot["scripts"]) and len(snapshot["text"].strip()) > 80)
                    visible = await page.locator(AUTOJB).evaluate_all("nodes => nodes.some(n => !!(n.offsetWidth || n.offsetHeight))")
                    report["checks"]["autojb_visible"] |= bool(visible)
                    if name == "05-extensions":
                        valid = valid and bool(re.search(r"Extens|Plugins|Skills|MCP", snapshot["text"], re.I))
                    report["states"].append({"name": name, "url": clean_url(page.url), "rendered": valid,
                                             "autojb_visible": bool(visible),
                                             "screenshot": f"{name}.png", "dom": f"{name}.dom.json"})
                    report["checks"][name] = valid
            except Exception:
                if "/auth/connect/" not in page.url:
                    try:
                        await capture(page, output, "failure-real-webview")
                    except Exception:
                        pass
                raise
            if guard_tasks:
                await asyncio.gather(*guard_tasks)
            await checked_wait(2)
            report["checks"]["no_external_renderer_requests"] = not evidence.external
            report["checks"]["no_pageerrors"] = not evidence.errors
            report["checks"]["all_application_assets_loaded"] = not evidence.asset_errors
            require(not monitor_error, "; ".join(monitor_error))
            require(all(report["checks"].values()), "One or more actual UI checks failed; inspect screenshots and sanitized DOM/logs")
    finally:
        stop.set(); await task
        os.environ.clear(); os.environ.update(old_environment)
        report["observed_processes"] = list(seen.values())
        report["observed_tcp"] = list(connections.values())
        report["monitor_errors"] = monitor_error
        report["blocked_external_requests"] = evidence.external
        report["page_errors"] = evidence.errors
        report["asset_errors"] = evidence.asset_errors
        report["network_scope"] = (
            "CDP context aborts outside the exact engine origin after attachment; process TCP ownership is sampled. "
            "This is not an OS firewall or a complete DNS/UDP/pre-attachment audit. No Windows security policy was changed."
        )


def prepare(args):
    require(os.name == "nt", "This smoke tool requires Windows")
    output = Path(os.path.abspath(args.output))
    no_links(output)
    require(not output.exists(), "--output must name a NEW directory; existing evidence is never overwritten")
    host = Path(os.path.abspath(args.host)); engine = Path(os.path.abspath(args.engine_cli))
    plan_path = Path(os.path.abspath(args.plan)); no_links(plan_path)
    plan = check_plan(plan_path)
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0)); port = listener.getsockname()[1]
    output.mkdir(parents=False)
    report = {"schema_version": 1, "status": "prepared_runtime_not_run", "runtime_executed": False,
              "tool_sha256": digest(__file__), "plan_input": str(plan_path), "plan_sha256": digest(plan_path),
              "output": str(output), "inputs": {}, "limitations": [
                  "Only attached CDP renderer traffic is intercepted; application gates are not a system network sandbox.",
                  "No UI action selects models, generates, probes, resets, imports, exports or records audio.",
                  "No source/recovered program is imported by this tool; only supplied verified snapshots may run."]}
    try:
        with (output / "smoke_native.snapshot.py").open("xb") as snapshot:
            snapshot.write(Path(__file__).read_bytes())
        stage = output / "sandbox/stage/app"
        report["inputs"]["host"] = copy_verified(host, stage / "CatHorizon.exe", args.host_sha256)
        report["inputs"]["engine"] = copy_verified(engine, stage / "engine/opencode-cli.exe", args.engine_sha256)
        manifest = stage / "engine/manifest.json"
        write_json(manifest, {"schema_version": 1, "algorithm": "sha256", "files": [{
            "path": "opencode-cli.exe", "size": report["inputs"]["engine"]["size"], "sha256": args.engine_sha256.lower()}]})
        report["engine_manifest"] = {"path": str(manifest), "sha256": digest(manifest)}
        write_json(output / "execution-plan.snapshot.json", plan)
        environment, profile, configuration = make_environment(output, plan, port)
        report["configuration"] = {"path": str(configuration), "sha256": digest(configuration), "written_before_boot": True}
        report["planned_environment"] = environment  # Constructed allowlist only; never dump os.environ or child credentials.
        report["whisper_candidates"] = whisper_candidates(stage / "engine/opencode-cli.exe", profile, environment)
        report["stage_contains_only_host_and_cli"] = True
        write_json(output / "preparation.json", report)
        return output, stage, profile, environment, port, report
    except Exception as error:
        report.update(status="preparation_failed", error=redact(error))
        write_json(output / "result.json", report)
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", type=Path, required=True)
    parser.add_argument("--engine-cli", type=Path, required=True)
    parser.add_argument("--host-sha256", required=True)
    parser.add_argument("--engine-sha256", required=True)
    parser.add_argument("--plan", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True, help="New evidence directory; never removed by this tool")
    parser.add_argument("--expected-engine-version", default="5.0.0", help="Expected API product version; defaults to historical V5 smoke target")
    parser.add_argument("--prepare-only", action="store_true", help="Prepare snapshots/profile only; do not start binaries or CDP")
    parser.add_argument("--close-only", action="store_true", help="Validate one ready UI and matched top-level Tao WM_CLOSE within 30 seconds; do not repeat route suite")
    parser.add_argument("--timeout", type=int, default=120, help="CDP/frontend startup timeout, 10..180 seconds")
    args = parser.parse_args()
    require(10 <= args.timeout <= 180, "--timeout must be in 10..180")
    output, stage, profile, environment, port, report = prepare(args)
    if args.prepare_only:
        write_json(output / "result.json", report)
        print(json.dumps({"status": report["status"], "runtime_executed": False, "output": str(output)}))
        return 0
    run = None
    try:
        # Import check before creating any target process; attachment installs no browser.
        import playwright.async_api
        import importlib.metadata
        report["playwright_version"] = importlib.metadata.version("playwright")
        run = WindowsRun()
        run.launch(stage / "CatHorizon.exe", profile, environment)
        report["runtime_executed"] = True; report["host_pid"] = run.pid
        report["mode"] = "matched_window_close_only" if args.close_only else "ui_routes"
        asyncio.run(asyncio.wait_for(run_ui(run, environment, stage / "CatHorizon.exe",
                                           stage / "engine/opencode-cli.exe", port, output, report, args.timeout, args.close_only,
                                           args.expected_engine_version),
                                    timeout=args.timeout + 240))
        report["status"] = "passed"
    except (Exception, KeyboardInterrupt) as error:
        report.update(status="failed", error=redact(error))
    finally:
        if run:
            try:
                report["cleanup"] = run.cleanup()
                if report["cleanup"].get("remaining_job_pids_at_close"):
                    report.update(status="failed", cleanup_error="Owned processes did not terminate before closing the job")
            except Exception as error:
                report.update(status="failed", cleanup_error=redact(error))
        for record in report["inputs"].values():
            try:
                record["input_unchanged_after_run"] = digest(record["input"]) == record["sha256"]
            except OSError:
                record["input_unchanged_after_run"] = False
            if not record["input_unchanged_after_run"]:
                report.update(status="failed", input_integrity_error=True)
        artifacts = []
        for path in sorted(output.glob("*")):
            if path.is_file():
                artifacts.append({"path": path.name, "size": path.stat().st_size, "sha256": digest(path)})
        report["evidence_artifacts"] = artifacts
        write_json(output / "result.json", report)
    print(json.dumps({"status": report["status"], "runtime_executed": report["runtime_executed"], "output": str(output)}))
    return 0 if report["status"] == "passed" else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:
        print(redact(error), file=sys.stderr)
        sys.exit(2)
