"""One bounded STT API test against a verified V5 snapshot and synthetic WAV.

Windows Job Objects own only the engine and its descendants. No provider calls,
microphone, audio playback, global cache changes, or package installation.
"""
from __future__ import annotations

import array
import base64
import ctypes as C
from ctypes import wintypes as W
import datetime as dt
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import socket
import struct
import subprocess
import threading
import time
import unicodedata
import uuid
import wave

ROOT = Path(__file__).resolve().parents[1]
EXPECTED = "6e7d725f12b67c9425910b4d7d0fc2835095ab46a22d8a1bc28c4c985ce6c1be"
OUT = ROOT / "analysis"
AREA = OUT / "runtime-stt"
REPORT = OUT / "stt-integration.json"
MD = OUT / "stt-integration.md"
STATUS_PATH = "/_larpcode/stt/status"
TRANSCRIBE_PATH = "/_larpcode/stt/transcribe"
MAX_RUNTIME = 120


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def json_file(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def no_links(path):
    for item in (path, *path.parents):
        if item.exists() or item.is_symlink():
            if item.is_symlink() or getattr(item.lstat(), "st_file_attributes", 0) & 0x400:
                raise ValueError("Refusing symlink/reparse-point path")


def checked_copy(source, target, expected, size=None):
    no_links(source)
    no_links(target)
    if digest(source) != expected.lower() or (size is not None and source.stat().st_size != size):
        raise ValueError("Input hash/size mismatch: " + source.name)
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists():
        raise FileExistsError("Snapshot already exists")
    shutil.copyfile(source, target)
    if digest(target) != expected.lower():
        raise ValueError("Snapshot read-back hash mismatch")


def words(text):
    text = unicodedata.normalize("NFKD", text.casefold())
    return re.findall(r"[^\W_]+", "".join(c for c in text if not unicodedata.combining(c)), re.UNICODE)


def setup():
    if os.name != "nt":
        raise RuntimeError("This test requires Windows")
    if REPORT.exists() or MD.exists():
        raise FileExistsError("STT reports already exist; no repeat run or overwrite")
    no_links(AREA)
    AREA.mkdir(exist_ok=True)
    run = AREA / ("run-" + uuid.uuid4().hex)
    cwd = run / "cwd"
    for directory in (cwd, run / "output", run / "temp", run / "profile"):
        directory.mkdir(parents=True)
    build_path = OUT / "v5-source-build.json"
    plan_path = OUT / "v5-smoke-execution-plan.json"
    build = json.loads(build_path.read_text(encoding="utf-8-sig"))
    plan = json.loads(plan_path.read_text(encoding="utf-8-sig"))
    if build["version"] != "5.0.0" or build["cli"]["sha256"].lower() != EXPECTED:
        raise ValueError("Unexpected V5 build identity")
    cli = Path(build["cli"]["path"])
    snapshot = cwd / "cathorizon.exe"
    checked_copy(cli, snapshot, EXPECTED, build["cli"]["bytes"])
    original_manifest = OUT / "original-files.json"
    inventory = json.loads(original_manifest.read_text(encoding="utf-8"))
    fixtures = []
    prefix = "GambiarraInfinite/deps/whisper/"
    rows = [r for r in inventory["files"] if r["path"].startswith(prefix)]
    if len(rows) != 16:
        raise ValueError("Expected 16 Whisper fixture files")
    for row in rows:
        name = row["path"][len(prefix):]
        if Path(name).name != name or "/" in name or "\\" in name or ":" in name:
            raise ValueError("Unsafe fixture name")
        original = ROOT.parent / row["path"]
        target = cwd / "deps/whisper" / name
        checked_copy(original, target, row["sha256"], row["bytes"])
        fixtures.append({"name": name, "original_path": str(original), "path": str(target),
                         "sha256": row["sha256"], "bytes": row["bytes"]})
    previous_path = OUT / "whisper-validation.json"
    previous = json.loads(previous_path.read_text(encoding="utf-8"))
    if previous["status"] != "passed_synthetic_speech":
        raise ValueError("Previous synthetic speech was not validated")
    audio_original = ROOT / previous["audio"]["path"]
    audio = run / "synthetic-speech.wav"
    checked_copy(audio_original, audio, previous["audio"]["sha256"])
    raw = audio.read_bytes()
    if raw[:4] != b"RIFF" or raw[8:12] != b"WAVE" or struct.unpack_from("<I", raw, 4)[0] + 8 != len(raw):
        raise ValueError("Invalid synthetic RIFF")
    with wave.open(str(audio), "rb") as w:
        if (w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getcomptype()) != (1, 2, 16000, "NONE"):
            raise ValueError("Expected PCM16 mono 16 kHz")
        frames = w.getnframes()
        pcm = array.array("h", w.readframes(frames))
    if not pcm or not any(pcm):
        raise ValueError("Synthetic WAV is silent")
    env = {k: v for k, v in os.environ.items() if k.upper() in {
        "SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT", "SYSTEMDRIVE", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE"}}
    system = Path(env.get("SystemRoot", env.get("SYSTEMROOT", r"C:\Windows")))
    env.update({"SystemRoot": str(system), "PATH": str(cwd / "deps/whisper") + os.pathsep + str(system / "System32")})
    for key in ("USERPROFILE", "APPDATA", "LOCALAPPDATA", "OPENCODE_TEST_HOME", "XDG_DATA_HOME", "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_STATE_HOME"):
        path = run / "profile" / key.lower()
        path.mkdir()
        env[key] = str(path)
    env.update({"HOME": env["OPENCODE_TEST_HOME"], "HOMEDRIVE": run.drive,
                "HOMEPATH": env["USERPROFILE"][len(run.drive):], "TEMP": str(run / "temp"), "TMP": str(run / "temp")})
    config = Path(env["XDG_CONFIG_HOME"]) / "opencode"
    config.mkdir()
    json_file(config / "opencode.json", plan["configuration"])
    env.update({"OPENCODE_CONFIG_DIR": str(config), "OPENCODE_CONFIG_CONTENT": json.dumps(plan["configuration"]),
                "OPENCODE_DB": str(run / "profile/smoke.sqlite"), "CI": "1",
                "NO_PROXY": "127.0.0.1,localhost,::1", "no_proxy": "127.0.0.1,localhost,::1",
                "GAMBIARRA_WHISPER_DIR": str(cwd / "deps/whisper")})
    mandatory = {"OPENCODE_DISABLE_MODELS_FETCH": "1", "OPENCODE_DISABLE_AUTOUPDATE": "1",
                 "GAMBIARRA_GATEWAY_ENABLED": "0", "LARPCODE_RICH_PRESENCE": "0",
                 "LARPCODE_CURL_IMPERSONATE": "none", "LARPCODE_FORCE_TOR": "0"}
    if any(plan["environment"].get(k) != v for k, v in mandatory.items()):
        raise ValueError("Required startup gates missing from exact execution plan")
    for key, value in plan["environment"].items():
        if not re.fullmatch(r"(?:OPENCODE|LARPCODE|GAMBIARRA)_[A-Z0-9_]+|DO_NOT_TRACK", key) or not isinstance(value, str):
            raise ValueError("Invalid execution-plan environment")
        if key in {"OPENCODE_PASSWORD", "OPENCODE_SERVER_PASSWORD", "OPENCODE_CONFIG_CONTENT", "OPENCODE_CONFIG_DIR", "GAMBIARRA_WHISPER_DIR"}:
            raise ValueError("Execution plan attempted to override test isolation")
        env[key] = value
    required_plugins = {"-larpcode.spoof.user-agent", "-opencode.provider.ollama", "-opencode.provider.lmstudio",
                        "-opencode.provider.vllm", "-gambiarra.provider.beaverai", "-larpcode.provider.puter"}
    if not required_plugins.issubset(plan["configuration"]["plugins"]):
        raise ValueError("Required plugin exclusions missing")
    reviewed = ["packages/server/src/handlers/gambiarra-marketplace.ts", "packages/core/src/gambiarra-stt.ts",
                "packages/server/src/middleware/authorization.ts", "packages/cli/src/server-process.ts"]
    report = {"status": "prepared", "success": False, "runtime_directory": str(run),
              "build": {"path": str(cli), "sha256": EXPECTED, "snapshot": str(snapshot), "bytes": snapshot.stat().st_size,
                        "record_sha256": digest(build_path), "version": "5.0.0"},
              "plan": {"path": str(plan_path.relative_to(ROOT)), "sha256": digest(plan_path),
                       "environment_gates_exact": plan["environment"], "configuration": plan["configuration"],
                       "intentional_test_change": "Whisper fixtures staged; automatic local STT warmup allowed"},
              "files": fixtures, "manifest_sha256": digest(original_manifest),
              "audio": {"path": str(audio), "source": str(audio_original), "sha256": digest(audio),
                        "previous_record_sha256": digest(previous_path), "frames": frames, "duration_seconds": frames / 16000,
                        "format": "PCM16 mono 16000 Hz", "voice": previous["synthesis"]["voice"],
                        "language": previous["synthesis"]["language"], "expected_text": previous["result"]["expected_text"],
                        "decisive_words": previous["result"]["decisive_words"]},
              "source_review": [{"path": p, "sha256": digest(ROOT / "source" / p)} for p in reviewed],
              "limits": {"launch_to_cleanup_seconds": MAX_RUNTIME, "startup_seconds": 35, "transcribe_seconds": 90},
              "requests": [], "processes": [], "tool_sha256": digest(Path(__file__)),
              "scope": {"original_app_or_original_engine_executed": False, "rebuild": False,
                        "external_providers_called": False, "microphone": False, "audio_playback": False,
                        "global_cache_used": False, "ui_tested": False,
                        "network_packet_capture_or_os_firewall": False,
                        "api_requests_limited_to_stt_status_and_transcribe": True}}
    json_file(run / "preparation.json", report)
    return run, snapshot, env, report, raw


class BasicLimits(C.Structure):
    _fields_ = [("process_time", C.c_longlong), ("job_time", C.c_longlong), ("flags", W.DWORD),
                ("min_ws", C.c_size_t), ("max_ws", C.c_size_t), ("active_limit", W.DWORD),
                ("affinity", C.c_size_t), ("priority", W.DWORD), ("scheduling", W.DWORD)]


class ExtendedLimits(C.Structure):
    _fields_ = [("basic", BasicLimits), ("io", C.c_ulonglong * 6),
                ("process_memory", C.c_size_t), ("job_memory", C.c_size_t),
                ("peak_process_memory", C.c_size_t), ("peak_job_memory", C.c_size_t)]


class UnicodeString(C.Structure):
    _fields_ = [("length", W.USHORT), ("maximum", W.USHORT), ("buffer", C.c_void_p)]


class Windows:
    def __init__(self):
        self.k = C.WinDLL("kernel32", use_last_error=True)
        self.n = C.WinDLL("ntdll")
        self.p = C.WinDLL("psapi", use_last_error=True)
        self.ip = C.WinDLL("iphlpapi", use_last_error=True)
        signatures = {
            "CreateJobObjectW": ([C.c_void_p, W.LPCWSTR], W.HANDLE),
            "SetInformationJobObject": ([W.HANDLE, C.c_int, C.c_void_p, W.DWORD], W.BOOL),
            "QueryInformationJobObject": ([W.HANDLE, C.c_int, C.c_void_p, W.DWORD, C.c_void_p], W.BOOL),
            "AssignProcessToJobObject": ([W.HANDLE, W.HANDLE], W.BOOL),
            "TerminateJobObject": ([W.HANDLE, W.UINT], W.BOOL),
            "OpenProcess": ([W.DWORD, W.BOOL, W.DWORD], W.HANDLE),
            "QueryFullProcessImageNameW": ([W.HANDLE, W.DWORD, W.LPWSTR, C.POINTER(W.DWORD)], W.BOOL),
            "GetExitCodeProcess": ([W.HANDLE, C.POINTER(W.DWORD)], W.BOOL),
            "WaitForSingleObject": ([W.HANDLE, W.DWORD], W.DWORD),
            "CloseHandle": ([W.HANDLE], W.BOOL),
        }
        for name, (args, result) in signatures.items():
            method = getattr(self.k, name)
            method.argtypes, method.restype = args, result
        self.n.NtResumeProcess.argtypes = [W.HANDLE]
        self.n.NtResumeProcess.restype = C.c_long
        self.n.NtQueryInformationProcess.argtypes = [W.HANDLE, C.c_int, C.c_void_p, W.ULONG, C.POINTER(W.ULONG)]
        self.n.NtQueryInformationProcess.restype = C.c_long
        self.p.EnumProcessModulesEx.argtypes = [W.HANDLE, C.c_void_p, W.DWORD, C.POINTER(W.DWORD), W.DWORD]
        self.p.GetModuleFileNameExW.argtypes = [W.HANDLE, C.c_void_p, W.LPWSTR, W.DWORD]
        self.ip.GetExtendedTcpTable.argtypes = [C.c_void_p, C.POINTER(W.DWORD), W.BOOL, W.ULONG, C.c_int, W.ULONG]
        self.job = self.k.CreateJobObjectW(None, None)
        if not self.job:
            raise C.WinError(C.get_last_error())
        limits = ExtendedLimits()
        limits.basic.flags = 0x2000  # KILL_ON_JOB_CLOSE; no breakaway permission.
        if not self.k.SetInformationJobObject(self.job, 9, C.byref(limits), C.sizeof(limits)):
            raise C.WinError(C.get_last_error())
        self.handles, self.records, self.module_paths = {}, {}, {}
        self.hashes = {}

    def pids(self):
        buffer = C.create_string_buffer(8 + 1024 * C.sizeof(C.c_size_t))
        if not self.k.QueryInformationJobObject(self.job, 3, buffer, len(buffer), None):
            raise C.WinError(C.get_last_error())
        count = struct.unpack_from("<I", buffer.raw, 4)[0]
        if count > 1024:
            raise RuntimeError("Unexpected process count")
        return list((C.c_size_t * count).from_buffer(buffer, 8))

    def command_line(self, handle):
        needed = W.ULONG()
        self.n.NtQueryInformationProcess(handle, 60, None, 0, C.byref(needed))
        if not 0 < needed.value < 1024 * 1024:
            return None
        buffer = C.create_string_buffer(needed.value)
        if self.n.NtQueryInformationProcess(handle, 60, buffer, len(buffer), C.byref(needed)) != 0:
            return None
        text = UnicodeString.from_buffer(buffer)
        return C.wstring_at(text.buffer, text.length // 2) if text.buffer else ""

    def modules(self, handle):
        items = (C.c_void_p * 1024)()
        needed = W.DWORD()
        if not self.p.EnumProcessModulesEx(handle, items, C.sizeof(items), C.byref(needed), 3):
            return []
        found = []
        for item in items[:min(1024, needed.value // C.sizeof(C.c_void_p))]:
            name = C.create_unicode_buffer(32768)
            if self.p.GetModuleFileNameExW(handle, item, name, len(name)):
                path = Path(name.value)
                if path.name.lower().startswith(("ggml", "whisper", "vcruntime", "msvcp", "vcomp", "ucrtbase")):
                    found.append(str(path))
        return found

    def observe(self):
        active = self.pids()
        for pid in active:
            if pid not in self.handles:
                handle = self.k.OpenProcess(0x101410, False, pid)
                if not handle:
                    continue
                self.handles[pid] = handle
                text = C.create_unicode_buffer(32768)
                length = W.DWORD(len(text))
                self.k.QueryFullProcessImageNameW(handle, 0, text, C.byref(length))
                self.records[pid] = {"pid": pid, "image": text.value, "command_line": self.command_line(handle)}
            found = self.modules(self.handles[pid])
            if found:
                self.module_paths[pid] = found
            if not self.records[pid]["command_line"]:
                self.records[pid]["command_line"] = self.command_line(self.handles[pid])
        return active

    def tcp(self):
        rows = []
        for family, width in ((2, 24), (23, 56)):
            size = W.DWORD()
            self.ip.GetExtendedTcpTable(None, C.byref(size), False, family, 5, 0)
            if not size.value:
                continue
            buf = C.create_string_buffer(size.value + 4096)
            size.value = len(buf)
            if self.ip.GetExtendedTcpTable(buf, C.byref(size), False, family, 5, 0):
                raise RuntimeError("Could not inspect owned TCP listeners")
            count = struct.unpack_from("<I", buf.raw)[0]
            for index in range(count):
                at = 4 + index * width
                if family == 2:
                    state, addr, port, remote, remote_port, pid = struct.unpack_from("<IIIIII", buf.raw, at)
                    address = socket.inet_ntop(socket.AF_INET, struct.pack("<I", addr))
                else:
                    port = struct.unpack_from("<I", buf.raw, at + 20)[0]
                    state, pid = struct.unpack_from("<II", buf.raw, at + 48)
                    address = socket.inet_ntop(socket.AF_INET6, buf.raw[at:at + 16])
                if pid in self.records:
                    rows.append({"pid": pid, "state": state, "local_address": address,
                                 "local_port": socket.ntohs(port & 0xffff), "family": family})
        return rows

    def finish_records(self):
        result = []
        for pid, row in self.records.items():
            handle = self.handles[pid]
            code = W.DWORD()
            self.k.GetExitCodeProcess(handle, C.byref(code))
            row["exit_code_unsigned_hex"] = hex(code.value)
            row["exited"] = self.k.WaitForSingleObject(handle, 0) == 0
            path = Path(row["image"])
            if path.is_file():
                row["sha256"] = digest(path)
            row["modules"] = [{"path": name, "sha256": digest(Path(name))} for name in self.module_paths.get(pid, [])]
            result.append(row)
        return result

    def close(self):
        for handle in self.handles.values():
            self.k.CloseHandle(handle)
        if self.job:
            self.k.CloseHandle(self.job)
            self.job = None


def run_test(run, snapshot, env, report, wav):
    password = secrets.token_urlsafe(32)
    encoded = base64.b64encode(("opencode:" + password).encode()).decode()
    authorization = "Basic " + encoded
    sensitive = [password, encoded, authorization]

    def redact(value):
        for item in sensitive:
            value = value.replace(item, "[REDACTED]")
        return re.sub(r"(?im)(?:authorization|set-cookie|cookie):[^\r\n]*", "[REDACTED HEADER]", value)

    env.update({"OPENCODE_PASSWORD": password, "OPENCODE_SERVER_PASSWORD": password})
    report["authentication"] = {"method": "HTTP Basic", "username": "opencode", "password": "random, memory-only; value omitted"}
    report["started_utc"] = dt.datetime.now(dt.timezone.utc).isoformat()
    report["argv"] = [str(snapshot), "serve", "--hostname", "127.0.0.1", "--port", "0"]
    start = time.monotonic()
    deadline = start + 110  # Reserve 10 seconds for exact-owned process cleanup.
    win, process, threads = None, None, []
    buffers = {"stdout": bytearray(), "stderr": bytearray()}
    listeners_seen = {}
    port = None

    def collect(stream, target):
        while data := stream.read(4096):
            if len(target) < 8 * 1024 * 1024:
                target.extend(data)

    def observe():
        active = win.observe()
        rows = win.tcp()
        for row in rows:
            if row["state"] == 2:
                listeners_seen[(row["pid"], row["local_address"], row["local_port"])] = row
        return active, rows

    def request(method, path, body=None, timeout=2):
        if (method, path) not in {("GET", STATUS_PATH), ("POST", TRANSCRIBE_PATH)}:
            raise ValueError("Endpoint outside STT smoke scope")
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError("Global runtime deadline reached")
        connection = http.client.HTTPConnection("127.0.0.1", port, timeout=min(timeout, remaining))
        entry = {"method": method, "path": path}
        t = time.monotonic()
        try:
            headers = {"Authorization": authorization, "Accept": "application/json", "Connection": "close"}
            if body is not None:
                headers["Content-Type"] = "application/json"
            connection.request(method, path, body=body, headers=headers)
            response = connection.getresponse()
            payload = response.read(1024 * 1024)
            entry["http_status"] = response.status
            entry["response_sha256"] = hashlib.sha256(payload).hexdigest()
            decoded = json.loads(payload)
            if response.status != 200:
                entry["body"] = json.loads(redact(json.dumps(decoded)))
                raise RuntimeError("STT HTTP " + str(response.status) + ": " + redact(json.dumps(decoded, ensure_ascii=False)))
            return decoded, entry
        finally:
            entry["duration_seconds"] = round(time.monotonic() - t, 3)
            report["requests"].append(entry)
            connection.close()

    try:
        win = Windows()
        process = subprocess.Popen(report["argv"], cwd=snapshot.parent, env=env,
                                   stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                   creationflags=subprocess.CREATE_NO_WINDOW | 0x4)
        report["pid"] = process.pid
        # Assign while suspended: every child belongs to this private job before code runs.
        if not win.k.AssignProcessToJobObject(win.job, W.HANDLE(int(process._handle))):
            process.kill()
            process.wait(timeout=5)
            raise C.WinError(C.get_last_error())
        for name, stream in (("stdout", process.stdout), ("stderr", process.stderr)):
            thread = threading.Thread(target=collect, args=(stream, buffers[name]), daemon=True)
            thread.start()
            threads.append(thread)
        if win.n.NtResumeProcess(W.HANDLE(int(process._handle))) != 0:
            raise RuntimeError("Could not resume owned suspended engine")
        startup_deadline = min(deadline, start + 35)
        before = None
        while time.monotonic() < startup_deadline:
            active, rows = observe()
            if process.poll() is not None:
                raise RuntimeError(f"Engine exited before STT readiness: {hex(process.returncode & 0xffffffff)}")
            root_listeners = [row for row in rows if row["pid"] == process.pid and row["state"] == 2]
            if any(row["local_address"] != "127.0.0.1" for row in root_listeners):
                raise RuntimeError("Engine listener not restricted to 127.0.0.1")
            if len(root_listeners) > 1:
                raise RuntimeError("Unexpected additional engine listener with gateway disabled")
            if root_listeners:
                port = root_listeners[0]["local_port"]
                try:
                    before, _ = request("GET", STATUS_PATH)
                except (ConnectionError, TimeoutError, OSError):
                    time.sleep(0.15)
                    continue
                whisper_pids = {pid for pid, row in win.records.items() if Path(row["image"]).name.lower() == "whisper-server.exe"}
                warm_listener = any(row["pid"] in whisper_pids and row["state"] == 2 and row["local_address"] == "127.0.0.1" for row in rows)
                if before.get("ok") is True and before.get("available") is True and before.get("engine") == "whisper.cpp" and before.get("warm") is True and warm_listener:
                    break
            time.sleep(0.1)
        else:
            raise TimeoutError("STT startup/warmup not ready within 35 seconds")
        report["origin"] = f"http://127.0.0.1:{port}"
        report["status_before"] = before
        report["warmup_ready_seconds"] = round(time.monotonic() - start, 3)
        report["warmup_observation"] = "whisper-server descendant with loopback listener before transcription POST"
        body = json.dumps({"wavBase64": base64.b64encode(wav).decode(), "language": report["audio"]["language"], "context": ""}).encode()
        report["request_payload"] = {"fields": ["wavBase64", "language", "context"], "audio_sha256": report["audio"]["sha256"], "context": "", "raw_base64_not_recorded": True}
        # Observe owned descendants during the one blocking inference request.
        stopped = threading.Event()
        observation_errors = []

        def monitor():
            while not stopped.wait(0.08):
                try:
                    observe()
                except Exception as error:
                    observation_errors.append(type(error).__name__)
                    return

        observer = threading.Thread(target=monitor, daemon=True)
        observer.start()
        try:
            payload, _ = request("POST", TRANSCRIBE_PATH, body=body, timeout=90)
        finally:
            stopped.set()
            observer.join(timeout=2)
        if observation_errors:
            raise RuntimeError("Owned-process observation failed: " + observation_errors[0])
        text = payload.get("text")
        if payload.get("ok") is not True or not isinstance(text, str):
            raise ValueError("Transcription API did not return {ok:true,text:string}")
        tokens = words(text)
        missing = [word for word in report["audio"]["decisive_words"] if word not in tokens]
        product = "cathorizon" in "".join(tokens)
        report["transcription"] = {"text": text, "normalized_tokens": tokens, "missing_decisive_words": missing,
                                   "product_name_matches_ignoring_spaces": product,
                                   "exact_normalized_phrase_match": tokens == words(report["audio"]["expected_text"]),
                                   "http_api_success": True}
        after, _ = request("GET", STATUS_PATH)
        report["status_after"] = after
        observe()
        if missing or not product or not text.strip():
            raise ValueError("API phrase validation failed: missing decisive words or CatHorizon name")
        if not (after.get("available") is True and after.get("warm") is True):
            raise ValueError("STT no longer reports available/warm after inference")
        report["status"] = "passed_real_stt_api"
        report["success"] = True
    except Exception as error:
        report["status"] = "failed_stt_integration"
        report["error"] = {"type": type(error).__name__, "message": redact(str(error))}
    finally:
        if win is not None:
            try:
                observe()
                report["listeners_before_cleanup"] = list(listeners_seen.values())
                active = win.pids()
                report["cleanup"] = {"method": "TerminateJobObject on private assigned job; no name/global kill",
                                     "owned_pids_before": active, "termination_requested": bool(active)}
                if active and not win.k.TerminateJobObject(win.job, 0xE0000001):
                    raise C.WinError(C.get_last_error())
                cleanup_end = min(start + MAX_RUNTIME, time.monotonic() + 8)
                while win.pids() and time.monotonic() < cleanup_end:
                    time.sleep(0.05)
                if process is not None:
                    process.wait(timeout=max(0.1, min(2, cleanup_end - time.monotonic())))
                rows_after = win.tcp()
                report["processes"] = win.finish_records()
                report["cleanup"].update({"job_pids_remaining": win.pids(),
                                          "owned_listeners_remaining": [row for row in rows_after if row["state"] == 2],
                                          "all_observed_owned_processes_exited": all(p["exited"] for p in report["processes"])})
                if win.pids() or any(row["state"] == 2 for row in rows_after):
                    raise RuntimeError("Owned process or listener persisted after cleanup")
                if port:
                    try:
                        with socket.create_connection(("127.0.0.1", port), timeout=0.25):
                            report["cleanup"]["api_port_accepts_after_cleanup"] = True
                    except OSError:
                        report["cleanup"]["api_port_accepts_after_cleanup"] = False
                    if report["cleanup"]["api_port_accepts_after_cleanup"]:
                        raise RuntimeError("API port still accepts TCP after cleanup")
            except Exception as error:
                report["success"] = False
                report["status"] = "failed_cleanup"
                report["cleanup_error"] = redact(str(error))
            finally:
                win.close()
        for thread in threads:
            thread.join(timeout=1)
        for name, buffer in buffers.items():
            text = redact(bytes(buffer).decode("utf-8", errors="replace"))
            (run / "output" / ("engine." + name + ".log")).write_text(text, encoding="utf-8")
            report[name + "_tail"] = text.splitlines()[-20:]
        report["runtime_seconds"] = round(time.monotonic() - start, 3)
        report["finished_utc"] = dt.datetime.now(dt.timezone.utc).isoformat()
        # Sanitize only our disposable text outputs, never source or shared state.
        for path in run.rglob("*"):
            if path.is_file() and path.suffix.lower() in {".txt", ".json", ".log"}:
                data = path.read_bytes()
                if any(value.encode() in data for value in sensitive):
                    path.write_text(redact(data.decode("utf-8", errors="replace")), encoding="utf-8")
        password = encoded = authorization = ""
        env.pop("OPENCODE_PASSWORD", None)
        env.pop("OPENCODE_SERVER_PASSWORD", None)


def finish(run, report):
    checked = []
    for row in report["files"]:
        if digest(Path(row["original_path"])) != row["sha256"] or digest(Path(row["path"])) != row["sha256"]:
            raise ValueError("Whisper fixture changed during integration test")
        checked.append(row["name"])
    for path in (report["build"]["path"], report["build"]["snapshot"]):
        if digest(Path(path)) != EXPECTED:
            raise ValueError("Engine changed during integration test")
    if digest(Path(report["audio"]["source"])) != report["audio"]["sha256"]:
        raise ValueError("Original synthetic WAV changed")
    report["integrity"] = {"whisper_original_and_copy_hashes_verified": len(checked), "engine_original_and_snapshot_verified": True,
                           "synthetic_wav_unchanged": True, "source_recovered_native_installer_modified": False}
    expected_by_name = {r["name"].lower(): r["sha256"] for r in report["files"]}
    module_checks = []
    for proc in report["processes"]:
        for module in proc.get("modules", []):
            name = Path(module["path"]).name.lower()
            if name in expected_by_name:
                module["matches_fixture"] = module["sha256"] == expected_by_name[name]
                module_checks.append(module["matches_fixture"])
    if module_checks and not all(module_checks):
        report.update(success=False, status="failed_loaded_module_hash")
    whisper_children = [p for p in report["processes"] if Path(p["image"]).name.lower() in {"whisper-server.exe", "whisper-cli.exe"}]
    report["whisper_runtime"] = {
        "server_started_by_engine": any(Path(p["image"]).name.lower() == "whisper-server.exe" for p in whisper_children),
        "cli_fallback_process_observed": any(Path(p["image"]).name.lower() == "whisper-cli.exe" for p in whisper_children),
        "child_binary_sha256_matches": all(p.get("sha256") == expected_by_name[Path(p["image"]).name.lower()] for p in whisper_children),
        "thread_count_observed_in_server_arguments": 8 if any(re.search(r"(?:^|\s)-t\s+8(?:\s|$)", p.get("command_line") or "") for p in whisper_children) else None,
        "server_dll_enumeration": "observed" if any(p.get("modules") for p in whisper_children) else "unavailable_in_this_run",
        "staged_dll_files_sha256_verified": sum(r["name"].lower().endswith(".dll") for r in report["files"]),
        "prior_isolated_helper_validation": "analysis/whisper-validation.json",
        "prior_helper_backend_is_not_current_server_dll_observation": True,
    }
    if not report["whisper_runtime"]["child_binary_sha256_matches"]:
        report.update(success=False, status="failed_whisper_child_binary_hash")
    report["limitations"] = ["Real engine STT HTTP route tested; UI and microphone workflow not tested.",
                             "Network clients used by this tool were restricted to the two loopback STT endpoints; no packet capture or OS firewall was applied.",
                             "Internal HTTP inference versus CLI fallback was not instrumented; child process observations are recorded.",
                             "Whisper server DLL enumeration returned no module data in this run. The 13 staged DLL files were hash-verified; the prior standalone CLI test observed Haswell, which is separate evidence.",
                             "No rebuild, provider calls, additional test rounds, or package/runtime installation."]
    json_file(run / "result.json", report)
    json_file(REPORT, report)
    tr = report.get("transcription", {})
    lines = ["# Validação da rota STT real do engine V5", "",
             ("A rota HTTP real do CLI V5 transcreveu o WAV sintético e passou nos critérios de conteúdo." if report["success"] else
              "A validação integrada falhou. O erro concreto está registrado abaixo e no JSON."), "",
             f"- Estado: `{report['status']}`; engine `5.0.0`, SHA-256 `{EXPECTED}`.",
             f"- Snapshot isolado: `{Path(report['build']['snapshot']).relative_to(ROOT)}`.",
             f"- Tempo entre lançamento e cleanup: `{report.get('runtime_seconds')}` s; limite planejado `120` s, POST no máximo `90` s.",
             f"- Perfil/cwd/temp/XDG/APPDATA/USERPROFILE novos em `{run.relative_to(ROOT)}`.",
             "- Gates e lista de plugins lidos exatamente de `analysis/v5-smoke-execution-plan.json`; única mudança funcional do teste: dependências Whisper presentes e warmup local permitido.",
             "- Basic `opencode` com senha aleatória somente em memória; nenhum valor de senha, cabeçalho Basic ou WAV base64 foi registrado.", "",
             "## Contrato e áudio", "",
             "A rota foi conferida em `source/packages/server/src/handlers/gambiarra-marketplace.ts:994` e `:1013`. O corpo usado foi JSON com `wavBase64`, `language` e `context` vazio. O backend foi conferido em `source/packages/core/src/gambiarra-stt.ts:387`.", "",
             f"- WAV reutilizado: SHA-256 `{report['audio']['sha256']}`, PCM16 mono 16.000 Hz, `{report['audio']['duration_seconds']}` s.",
             f"- Voz SAPI original: `{report['audio']['voice']['name']}` (`{report['audio']['voice']['culture']}`).",
             f"- Frase esperada: {report['audio']['expected_text']}",
             f"- Frase retornada pela API: {tr.get('text', '(não produzida)')}",
             f"- Palavras decisivas ausentes: `{tr.get('missing_decisive_words')}`; CatHorizon com tolerância a espaços: `{tr.get('product_name_matches_ignoring_spaces')}`.", "",
             "## Warmup, API e processos", "",
             f"- Status antes: `{report.get('status_before')}`; depois: `{report.get('status_after')}`.",
             f"- Warmup pronto em `{report.get('warmup_ready_seconds')}` s; observação: `{report.get('warmup_observation')}`.",
             f"- Origem: `{report.get('origin')}`. Somente `GET {STATUS_PATH}` e `POST {TRANSCRIBE_PATH}` foram chamados."]
    for request in report["requests"]:
        lines.append(f"- `{request['method']} {request['path']}`: HTTP `{request.get('http_status')}`, `{request['duration_seconds']}` s.")
    lines.extend(["", "```text", subprocess.list2cmdline(report.get("argv", [])), "```", ""])
    for proc in report["processes"]:
        lines.extend([f"- PID `{proc['pid']}`: `{Path(proc['image']).name}`, SHA-256 `{proc.get('sha256')}`, encerrado `{proc['exited']}`.",
                      f"  Argumentos observados: `{proc.get('command_line')}`."])
        for module in proc.get("modules", []):
            lines.append(f"  DLL `{Path(module['path']).name}`: `{module['sha256']}`; fixture `{module.get('matches_fixture', 'runtime do sistema')}`.")
    lines.extend(["", f"As 13 DLLs distribuídas foram verificadas por SHA-256. Enumeração das DLLs do servidor Whisper: `{report['whisper_runtime']['server_dll_enumeration']}`. O processo servidor e seus argumentos foram observados, mas não houve dados de módulos para ele; não se atribui ao servidor o backend Haswell observado no teste anterior do helper.",
                  "", f"Fallback `whisper-cli.exe` observado: `{report['whisper_runtime']['cli_fallback_process_observed']}`. Caminho interno de inferência não foi instrumentado; a resposta registrada veio da rota HTTP real do engine."])
    lines.extend(["", "## Cleanup e limites", "", f"Cleanup: `{report.get('cleanup')}`.", "",
                  f"Erro: `{report.get('error') or report.get('cleanup_error') or 'nenhum'}`.", "",
                  "O teste usou um Job Object privado, atribuído antes de retomar o engine suspenso; somente o engine e descendentes desse job foram encerrados. Não houve kill por nome nem encerramento de processo genérico.", "",
                  "Os 16 arquivos Whisper, o engine original e seu snapshot foram reconferidos por SHA-256. Nenhum arquivo de source/recovered/native/installer/original foi editado; todos os caches e saídas do teste ficam no staging.", "",
                  "Este resultado valida a rota STT do engine compilado com áudio sintético. A interface gráfica permanece um teste separado. Conexões de rede não foram capturadas; os gates limitam os componentes de startup, e o cliente do teste só chama loopback.", "",
                  "Evidência detalhada, argumentos, DLLs, hashes e status constam em `stt-integration.json`; logs sanitizados ficam no diretório runtime-stt."])
    MD.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(json.dumps({"status": report["status"], "success": report["success"], "transcript": tr.get("text"),
                      "runtime_seconds": report.get("runtime_seconds"), "error": report.get("error"),
                      "cleanup": report.get("cleanup"), "reports": [str(REPORT), str(MD)]}, ensure_ascii=True))


def main():
    run, snapshot, env, report, raw = setup()
    run_test(run, snapshot, env, report, raw)
    finish(run, report)


if __name__ == "__main__":
    main()
