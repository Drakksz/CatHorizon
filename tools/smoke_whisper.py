"""Validate isolated whisper.cpp helpers with local, synthetic audio only.

No application CLI, Whisper server, microphone, audio device, provider or network
client is used. Only manifest-verified copies of whisper-cli.exe are executed.
"""
from __future__ import annotations

import argparse
import array
import ctypes
from ctypes import wintypes
import datetime as dt
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import sys
import time
import unicodedata
import uuid
import wave

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "analysis/original-files.json"
ORIGINAL = ROOT.parent / "GambiarraInfinite/deps/whisper"
AREA = ROOT / "analysis/runtime-whisper"
REPORT = ROOT / "analysis/whisper-validation.json"
MARKDOWN = ROOT / "analysis/whisper-validation.md"
TIMEOUT_SECONDS = 90
THREADS = 4
MODEL = "ggml-small-q5_1.bin"

SYNTHESIS = r'''
$ErrorActionPreference = 'Stop'
$result = @{ status = 'unavailable'; engine = 'System.Speech.Synthesis.SpeechSynthesizer'; audio_played = $false; microphone_used = $false }
$synth = $null
try {
    Add-Type -AssemblyName System.Speech
    $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $voices = @($synth.GetInstalledVoices() | Where-Object { $_.Enabled })
    $result.voices = @($voices | ForEach-Object { @{ name = $_.VoiceInfo.Name; culture = $_.VoiceInfo.Culture.Name } })
    $selected = $voices | Where-Object { $_.VoiceInfo.Culture.Name -eq 'pt-BR' } | Select-Object -First 1
    if (-not $selected) { $selected = $voices | Where-Object { $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq 'pt' } | Select-Object -First 1 }
    if ($selected) {
        $text = 'Este é um teste local de transcrição do CatHorizon.'
        $lang = 'pt'
        $decisive = @('teste', 'local', 'transcricao')
    } else {
        $selected = $voices | Where-Object { $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq 'en' } | Select-Object -First 1
        $text = 'This is a local transcription test for CatHorizon.'
        $lang = 'en'
        $decisive = @('local', 'transcription', 'test')
    }
    if (-not $selected) { throw 'No installed Portuguese or English System.Speech voice is enabled.' }
    $synth.SelectVoice($selected.VoiceInfo.Name)
    $synth.Rate = -1
    $synth.Volume = 100
    $format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo -ArgumentList @(
        16000,
        [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,
        [System.Speech.AudioFormat.AudioChannel]::Mono
    )
    $result.voice = @{ name = $synth.Voice.Name; culture = $synth.Voice.Culture.Name; rate = $synth.Rate }
    $result.expected_text = $text
    $result.language = $lang
    $result.decisive_words = $decisive
    $synth.SetOutputToWaveFile($env:WHISPER_SMOKE_AUDIO, $format)
    $synth.Speak($text)
    $synth.SetOutputToNull()
    $result.status = 'synthesized'
} catch {
    $result.error = $_.Exception.Message
} finally {
    if ($synth) { $synth.Dispose() }
}
$result | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $env:WHISPER_SMOKE_SYNTHESIS_RESULT -Encoding UTF8
'''


def sha_file(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def no_reparse(path):
    for item in (path, *path.parents):
        if item.exists() or item.is_symlink():
            stat = item.lstat()
            if item.is_symlink() or getattr(stat, "st_file_attributes", 0) & 0x400:
                raise ValueError("Refusing symlink/reparse-point test directory")


def fixture_records():
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    prefix = "GambiarraInfinite/deps/whisper/"
    rows = [row for row in data["files"] if row["path"].startswith(prefix)]
    if len(rows) != 16 or data["algorithm"] != "sha256":
        raise ValueError("Expected 16 Whisper files in SHA-256 inventory")
    for row in rows:
        name = row["path"][len(prefix):]
        if not name or Path(name).name != name or "/" in name or "\\" in name or ":" in name:
            raise ValueError("Invalid fixture path")
        row["name"] = name
    if {p.name for p in ORIGINAL.iterdir()} != {r["name"] for r in rows}:
        raise ValueError("Whisper tree no longer matches the 16-file inventory")
    return rows


def verify_file(path, row):
    no_reparse(path)
    actual = sha_file(path)
    if path.stat().st_size != row["bytes"] or actual != row["sha256"]:
        raise ValueError(f"Fixture SHA-256/size mismatch: {row['name']}")
    return actual


def clean_environment(run, helper):
    system = Path(os.environ.get("SystemRoot", r"C:\Windows"))
    env = {key: os.environ[key] for key in (
        "SYSTEMROOT", "SystemRoot", "WINDIR", "COMSPEC", "PATHEXT",
        "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE", "SYSTEMDRIVE",
    ) if key in os.environ}
    env.update({
        "SystemRoot": str(system), "WINDIR": str(system),
        "PATH": str(helper) + os.pathsep + str(system / "System32"),
        "USERPROFILE": str(run / "profile"), "HOME": str(run / "profile"),
        "HOMEDRIVE": run.drive, "HOMEPATH": str(run / "profile")[len(run.drive):],
        "APPDATA": str(run / "profile/AppData/Roaming"),
        "LOCALAPPDATA": str(run / "profile/AppData/Local"),
        "TEMP": str(run / "temp"), "TMP": str(run / "temp"),
        "XDG_DATA_HOME": str(run / "profile/data"),
        "XDG_CONFIG_HOME": str(run / "profile/config"),
        "XDG_CACHE_HOME": str(run / "profile/cache"),
        "XDG_STATE_HOME": str(run / "profile/state"),
        "OMP_NUM_THREADS": str(THREADS),
    })
    return env


def prepare():
    if os.name != "nt":
        raise RuntimeError("Windows SAPI validation requires Windows")
    if REPORT.exists() or MARKDOWN.exists():
        raise FileExistsError("Validation reports already exist; refusing overwrite")
    no_reparse(AREA)
    AREA.mkdir(exist_ok=True)
    run = AREA / ("run-" + uuid.uuid4().hex)
    helper = run / "cwd/whisper"
    directories = [helper, run / "temp", run / "output", run / "profile",
                   run / "profile/AppData/Roaming", run / "profile/AppData/Local",
                   *[run / "profile" / name for name in ("data", "config", "cache", "state")]]
    for directory in directories:
        directory.mkdir(parents=True, exist_ok=True)
    rows = fixture_records()
    # Every original is verified before any helper is executed or even copied.
    for row in rows:
        verify_file(ORIGINAL / row["name"], row)
    for row in rows:
        shutil.copyfile(ORIGINAL / row["name"], helper / row["name"])
        row["copy_sha256"] = verify_file(helper / row["name"], row)
        row["copy_path"] = str(helper / row["name"])
    state = {
        "schema_version": 1, "status": "prepared_not_executed",
        "manifest": str(MANIFEST.relative_to(ROOT)), "manifest_sha256": sha_file(MANIFEST),
        "tool": str(Path(__file__).relative_to(ROOT)), "tool_sha256": sha_file(Path(__file__)),
        "runtime_directory": str(run), "helper_directory": str(helper),
        "files": rows, "processes": [], "threads": THREADS,
        "helper_timeout_seconds": TIMEOUT_SECONDS,
        "isolation": {
            "environment_allowlist": True, "fresh_profile_temp_cwd": True,
            "credentials_inherited": False, "microphone_used": False,
            "audio_played": False, "network_client_used_by_test": False,
            "network_capture_used": False, "network_os_blocking_or_capture": False,
            "original_app_or_cli_executed": False, "whisper_server_executed": False,
            "process_cleanup": "only handles/PIDs created by this tool",
        },
        "limitations": [
            "This validates the isolated whisper.cpp CLI component, not the integrated V5 STT backend or desktop UI.",
            "Only the backend selected on this CPU is tested; copying/hashing nine CPU DLLs does not execute all ISA variants.",
            "Local files and installed SAPI voice are used; network traffic is not captured or firewalled by this test.",
        ],
    }
    write_json(run / "state.json", state)
    write_json(AREA / "active-run.json", {"run": str(run)})
    print(json.dumps({"status": state["status"], "runtime_directory": str(run),
                      "fixture_count": len(rows), "all_sha256_verified": True}))


def load_state():
    run = Path(json.loads((AREA / "active-run.json").read_text(encoding="utf-8"))["run"])
    if not run.resolve().is_relative_to(AREA.resolve()):
        raise ValueError("Test state escaped runtime directory")
    no_reparse(run)
    state = json.loads((run / "state.json").read_text(encoding="utf-8"))
    if sha_file(MANIFEST) != state["manifest_sha256"]:
        raise ValueError("Original inventory changed after preparation")
    for row in state["files"]:
        verify_file(Path(state["helper_directory"]) / row["name"], row)
    return state, run


def loaded_modules(process):
    """Observe modules in our own child process, never attach to unrelated PIDs."""
    psapi = ctypes.WinDLL("psapi", use_last_error=True)
    psapi.EnumProcessModulesEx.argtypes = [wintypes.HANDLE, ctypes.c_void_p, wintypes.DWORD,
                                         ctypes.POINTER(wintypes.DWORD), wintypes.DWORD]
    psapi.EnumProcessModulesEx.restype = wintypes.BOOL
    psapi.GetModuleFileNameExW.argtypes = [wintypes.HANDLE, ctypes.c_void_p,
                                         wintypes.LPWSTR, wintypes.DWORD]
    psapi.GetModuleFileNameExW.restype = wintypes.DWORD
    handles = (ctypes.c_void_p * 512)()
    required = wintypes.DWORD()
    handle = wintypes.HANDLE(int(process._handle))
    if not psapi.EnumProcessModulesEx(handle, handles, ctypes.sizeof(handles), ctypes.byref(required), 3):
        return []
    paths = []
    for index in range(min(len(handles), required.value // ctypes.sizeof(ctypes.c_void_p))):
        text = ctypes.create_unicode_buffer(32768)
        if psapi.GetModuleFileNameExW(handle, handles[index], text, len(text)):
            paths.append(text.value)
    return paths


def classify_failure(record, text):
    code = record["exit_code_unsigned_hex"]
    if record["timed_out"]:
        return "timeout_90s" if record["timeout_seconds"] == 90 else "timeout"
    if code == "0xc0000135":
        return "missing_dll_or_vc_runtime"
    if code == "0xc0000139":
        return "missing_dll_entrypoint"
    if code == "0xc000007b":
        return "bad_dll_image_or_architecture"
    if code == "0xc000001d":
        return "illegal_instruction_cpu_isa"
    if record["exit_code"] != 0:
        if re.search(r"failed to (?:load|open).*model|invalid model|bad magic", text, re.I):
            return "model_load_error"
        if re.search(r"failed to load.*(?:dll|backend)|cannot.*dll", text, re.I):
            return "dll_or_backend_load_error"
        return "nonzero_exit"
    return None


def execute(state, run, label, argv, env, timeout=TIMEOUT_SECONDS, observe_modules=False):
    stdout_path = run / "output" / (label + ".stdout.txt")
    stderr_path = run / "output" / (label + ".stderr.txt")
    if stdout_path.exists() or stderr_path.exists():
        raise FileExistsError("Refusing to overwrite prior process output")
    record = {"label": label, "argv": [str(arg) for arg in argv], "cwd": state["helper_directory"],
              "executable_sha256": sha_file(Path(argv[0])), "timeout_seconds": timeout,
              "started_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
              "stdout_path": str(stdout_path.relative_to(ROOT)),
              "stderr_path": str(stderr_path.relative_to(ROOT)), "timed_out": False,
              "terminated_pid": None}
    started = time.perf_counter()
    paths = set()
    with stdout_path.open("xb") as stdout, stderr_path.open("xb") as stderr:
        process = subprocess.Popen([str(arg) for arg in argv], cwd=state["helper_directory"],
                                   env=env, stdin=subprocess.DEVNULL, stdout=stdout, stderr=stderr,
                                   creationflags=subprocess.CREATE_NO_WINDOW)
        record["pid"] = process.pid
        try:
            while process.poll() is None:
                if observe_modules:
                    paths.update(loaded_modules(process))
                if time.perf_counter() - started >= timeout:
                    record["timed_out"] = True
                    record["terminated_pid"] = process.pid
                    process.kill()  # Popen holds the exact process we created, never a name search.
                    process.wait(timeout=10)
                    break
                time.sleep(0.05 if observe_modules else 0.1)
        finally:
            if process.poll() is None:
                record["terminated_pid"] = process.pid
                process.kill()
                process.wait(timeout=10)
    record.update({"duration_seconds": round(time.perf_counter() - started, 3),
                   "exit_code": process.returncode,
                   "exit_code_unsigned_hex": hex(process.returncode & 0xFFFFFFFF),
                   "process_exited": process.poll() is not None,
                   "stdout_sha256": sha_file(stdout_path), "stderr_sha256": sha_file(stderr_path)})
    selected = []
    helper = Path(state["helper_directory"]).resolve()
    by_name = {row["name"].lower(): row for row in state["files"]}
    for value in sorted(paths, key=str.lower):
        path = Path(value)
        if path.parent.resolve() == helper or path.name.lower().startswith(("vcruntime", "msvcp", "vcomp", "ucrtbase")):
            item = {"path": value, "sha256": sha_file(path)}
            if path.name.lower() in by_name:
                item["matches_fixture"] = item["sha256"] == by_name[path.name.lower()]["sha256"]
            selected.append(item)
    record["observed_component_and_vc_modules"] = selected
    record["observed_total_module_paths"] = len(paths)
    stdout_text = stdout_path.read_text(encoding="utf-8-sig", errors="replace")
    stderr_text = stderr_path.read_text(encoding="utf-8-sig", errors="replace")
    record["failure_category"] = classify_failure(record, stdout_text + "\n" + stderr_text)
    state["processes"].append(record)
    write_json(run / "state.json", state)
    return record, stdout_text, stderr_text


def help_stage():
    state, run = load_state()
    helper = Path(state["helper_directory"])
    record, out, err = execute(state, run, "whisper-help", [helper / "whisper-cli.exe", "--help"],
                               clean_environment(run, helper), timeout=20)
    text = out + "\n" + err
    flags = ["--model", "--file", "--language", "--threads", "--no-gpu", "--output-txt", "--output-file"]
    confirmed = {flag: next((line.strip() for line in text.splitlines()
                             if re.search(re.escape(flag) + r"(?:\s|,|$)", line)), None) for flag in flags}
    state["help"] = {"flags": confirmed, "exit_code": record["exit_code"],
                      "all_required_flags_present": all(confirmed.values())}
    if not all(confirmed.values()) or record["timed_out"] or record["exit_code"] != 0:
        state["status"] = "failed_helper_help_or_runtime"
    else:
        state["status"] = "help_confirmed"
    write_json(run / "state.json", state)
    print(json.dumps({"status": state["status"], "exit_code": record["exit_code"],
                      "failure_category": record["failure_category"], "flags": confirmed}, ensure_ascii=False))


def validate_wav(path):
    raw = path.read_bytes()
    if raw[:4] != b"RIFF" or raw[8:12] != b"WAVE" or struct.unpack_from("<I", raw, 4)[0] + 8 != len(raw):
        raise ValueError("Not a complete RIFF/WAVE file")
    cursor, fmt, data_bytes = 12, None, 0
    while cursor + 8 <= len(raw):
        name, size = struct.unpack_from("<4sI", raw, cursor)
        if cursor + 8 + size > len(raw):
            raise ValueError("Truncated RIFF chunk")
        if name == b"fmt ":
            fmt = struct.unpack_from("<HHIIHH", raw, cursor + 8)
        if name == b"data":
            data_bytes += size
        cursor += 8 + size + (size & 1)
    if fmt != (1, 1, 16000, 32000, 2, 16):
        raise ValueError(f"Unexpected RIFF PCM format: {fmt}")
    with wave.open(str(path), "rb") as audio:
        if (audio.getnchannels(), audio.getsampwidth(), audio.getframerate(), audio.getcomptype()) != (1, 2, 16000, "NONE"):
            raise ValueError("wave parser disagrees with PCM16 mono 16kHz")
        frames = audio.getnframes()
        pcm = array.array("h", audio.readframes(frames))
    if sys.byteorder != "little":
        pcm.byteswap()
    peak = max(map(abs, pcm), default=0)
    rms = math.sqrt(sum(value * value for value in pcm) / len(pcm)) if pcm else 0
    return {"path": str(path.relative_to(ROOT)), "sha256": sha_file(path), "riff_complete": True,
            "encoding": "PCM signed 16-bit little endian", "format_tag": 1, "channels": 1,
            "sample_rate": 16000, "bits_per_sample": 16, "frames": frames,
            "data_bytes": data_bytes, "duration_seconds": frames / 16000,
            "peak_absolute_sample": peak, "rms_sample": round(rms, 3), "is_digital_silence": peak == 0}


def normalized_words(text):
    folded = unicodedata.normalize("NFKD", text.casefold())
    folded = "".join(char for char in folded if not unicodedata.combining(char))
    return re.findall(r"[^\W_]+", folded, re.UNICODE)


def transcribe_stage():
    state, run = load_state()
    if not state.get("help", {}).get("all_required_flags_present"):
        raise ValueError("Required flags were not confirmed by the copied helper's help")
    helper = Path(state["helper_directory"])
    env = clean_environment(run, helper)
    synthesis_script = run / "synthesize.ps1"
    synthesis_script.write_text(SYNTHESIS, encoding="utf-8-sig")
    audio = run / "output/synthetic-speech.wav"
    synth_result = run / "output/synthesis.json"
    env["WHISPER_SMOKE_AUDIO"] = str(audio)
    env["WHISPER_SMOKE_SYNTHESIS_RESULT"] = str(synth_result)
    powershell = Path(env["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    synth, _, _ = execute(state, run, "sapi-synthesis", [powershell, "-NoLogo", "-NoProfile", "-NonInteractive", "-File", synthesis_script],
                           env, timeout=30)
    synthesis = json.loads(synth_result.read_text(encoding="utf-8-sig")) if synth_result.exists() else {
        "status": "unavailable", "error": "SAPI process did not produce synthesis metadata"}
    synthesis["script_sha256"] = sha_file(synthesis_script)
    speech = synthesis["status"] == "synthesized" and synth["exit_code"] == 0 and audio.exists()
    if not speech:
        audio = run / "output/silence.wav"
        with wave.open(str(audio), "wb") as output:
            output.setnchannels(1)
            output.setsampwidth(2)
            output.setframerate(16000)
            output.writeframes(bytes(2 * 16000 * 2))
    state["synthesis"] = synthesis
    state["audio"] = validate_wav(audio)
    if speech and (state["audio"]["is_digital_silence"] or state["audio"]["duration_seconds"] < 0.5):
        state["status"] = "failed_synthesis_no_speech_signal"
        write_json(run / "state.json", state)
        return
    output_base = run / "output/transcription"
    argv = [helper / "whisper-cli.exe", "--model", helper / MODEL,
            "--file", audio, "--language", synthesis.get("language", "en"),
            "--threads", str(THREADS), "--no-gpu", "--output-txt", "--output-file", output_base]
    record, out, err = execute(state, run, "whisper-transcription", argv, env, observe_modules=True)
    text_path = output_base.with_suffix(".txt")
    transcript = text_path.read_text(encoding="utf-8-sig", errors="replace").strip() if text_path.exists() else ""
    words = normalized_words(transcript)
    decisive = synthesis.get("decisive_words", []) if speech else []
    missing = [word for word in decisive if word not in words]
    component_modules = record["observed_component_and_vc_modules"]
    expected_match = bool(speech and decisive and not missing and transcript and record["exit_code"] == 0 and not record["timed_out"])
    state["result"] = {
        "test_kind": "synthetic_speech" if speech else "silence_only",
        "speech_recognition_tested": speech,
        "speech_recognition_passed": expected_match,
        "transcript": transcript, "normalized_transcript_tokens": words,
        "expected_text": synthesis.get("expected_text") if speech else None,
        "decisive_words": decisive, "missing_decisive_words": missing,
        "exact_normalized_text_match": words == normalized_words(synthesis["expected_text"]) if speech else None,
        "product_name_recognized": "cathorizon" in "".join(words) if speech else None,
        "output_txt_exists": text_path.exists(),
        "output_txt_sha256": sha_file(text_path) if text_path.exists() else None,
        "output_txt_path": str(text_path.relative_to(ROOT)) if text_path.exists() else None,
        "exit_code": record["exit_code"], "failure_category": record["failure_category"],
        "loaded_backend_lines": [line for line in err.splitlines() if re.search(r"load_backend|loaded CPU|system_info", line, re.I)],
        "model_load_lines": [line for line in err.splitlines() if re.search(r"loading model|model size|model type|ftype|n_(?:vocab|audio_layer|text_layer)|use gpu", line, re.I)],
        "diagnostic_error_lines": [line for line in (out + "\n" + err).splitlines()
                                   if re.search(r"error|failed|unsupported|illegal instruction|not found", line, re.I)][:25],
        "observed_fixture_modules_match": all(item.get("matches_fixture", True) for item in component_modules),
    }
    if expected_match and state["result"]["observed_fixture_modules_match"]:
        state["status"] = "passed_synthetic_speech"
    elif not speech and record["exit_code"] == 0:
        state["status"] = "silence_only_speech_not_validated"
    else:
        state["status"] = "failed_transcription_or_decisive_words"
        if not state["result"]["failure_category"]:
            state["result"]["failure_category"] = "missing_decisive_words_or_output" if missing or not transcript else "module_hash_mismatch"
    write_json(run / "state.json", state)
    print(json.dumps({"status": state["status"], "voice": synthesis.get("voice"),
                      "test_kind": state["result"]["test_kind"], "transcript": transcript,
                      "missing_decisive_words": missing, "duration_seconds": record["duration_seconds"],
                      "failure_category": state["result"]["failure_category"]}, ensure_ascii=False))


def finalize():
    state, run = load_state()
    for row in state["files"]:
        verify_file(ORIGINAL / row["name"], row)
        verify_file(Path(row["copy_path"]), row)
    state["final_integrity"] = {"original_and_copy_files_verified": 16,
                                "original_files_changed": False, "copied_files_changed": False}
    state["completed_utc"] = dt.datetime.now(dt.timezone.utc).isoformat()
    state["reporting_tool_sha256"] = sha_file(Path(__file__))
    state["all_recorded_processes_exited"] = all(row["process_exited"] for row in state["processes"])
    state["terminated_pids"] = [row["terminated_pid"] for row in state["processes"] if row["terminated_pid"] is not None]
    pe_path = run / "output/cli-pe-imports.json"
    if pe_path.exists():
        evidence = json.loads(pe_path.read_text(encoding="utf-8-sig"))
        if evidence.get("operation") != "inspect_pe_imports":
            raise ValueError("Unexpected PE import evidence operation")
        state["static_import_evidence"] = {
            "tool": "REA inspect-pe-imports", "path": str(pe_path.relative_to(ROOT)),
            "sha256": sha_file(pe_path), "evidence_id": evidence["evidence_id"],
            "limitations": evidence["limitations"],
        }
    write_json(run / "state.json", state)
    write_json(REPORT, state)
    result = state.get("result", {})
    synthesis = state.get("synthesis", {})
    audio = state.get("audio", {})
    voice = synthesis.get("voice", {})
    helper = next(row for row in state["files"] if row["name"] == "whisper-cli.exe")
    model = next(row for row in state["files"] if row["name"] == MODEL)
    passed = result.get("speech_recognition_passed", False)
    lines = ["# Validação isolada do componente whisper.cpp", "",
             ("A transcrição de fala sintética local passou nos critérios de palavras decisivas." if passed else
              "A transcrição de fala não foi validada com sucesso; consulte o resultado e os diagnósticos abaixo."), "",
             f"- Estado: `{state['status']}`.",
             f"- Fixtures: 16 arquivos copiados de `GambiarraInfinite/deps/whisper`, com tamanho e SHA-256 conferidos contra `analysis/original-files.json` antes da execução e novamente ao final.",
             f"- CLI: `whisper-cli.exe`, SHA-256 `{helper['sha256']}`.",
             f"- Modelo: `{MODEL}`, SHA-256 `{model['sha256']}`.",
             f"- Diretório isolado: `{run.relative_to(ROOT).as_posix()}`.",
             "- `whisper-server.exe` foi apenas copiado e verificado; não foi executado. O app/CLI Gambiarra original não foi executado.", "",
             "## Áudio e critério", "",
             f"- Síntese: `{synthesis.get('status', 'not_run')}`; voz `{voice.get('name', 'unavailable')}`, cultura `{voice.get('culture', 'unavailable')}`.",
             f"- Texto esperado: {synthesis.get('expected_text', 'Não há fala sintética disponível; somente silêncio, se registrado.')}",
             f"- Transcrição: {result.get('transcript', '(não produzida)') or '(vazia)'}",
             f"- Palavras decisivas: `{', '.join(result.get('decisive_words', []))}`; ausentes: `{', '.join(result.get('missing_decisive_words', [])) or 'nenhuma'}`.",
             f"- Igualdade após normalização: `{result.get('exact_normalized_text_match')}`; nome do produto reconhecido: `{result.get('product_name_recognized')}`.",
             f"- RIFF/WAVE: PCM16 little endian, mono, 16.000 Hz, validado por RIFF e `wave`: `{audio.get('riff_complete', False)}`.",
             f"- Duração de áudio: `{audio.get('duration_seconds')}` s; pico `{audio.get('peak_absolute_sample')}`; RMS `{audio.get('rms_sample')}`.",
             f"- SHA-256 do WAV: `{audio.get('sha256', 'not_available')}`.",
             "- Critério: exit code zero, arquivo de saída presente e todas as palavras decisivas após normalizar case, pontuação e acentos. Não foi fornecido prompt/contexto com a frase ao reconhecedor.", "",
             "## Processos e resultado", ""]
    for process in state["processes"]:
        lines.append(f"- `{process['label']}`: PID `{process['pid']}`, exit `{process['exit_code']}` (`{process['exit_code_unsigned_hex']}`), `{process['duration_seconds']}` s, timeout `{process['timed_out']}`.")
        lines.extend(["", "```text", subprocess.list2cmdline(process["argv"]), "```", ""])
    lines.extend([f"Threads: `{THREADS}`. Limite por transcrição: `{TIMEOUT_SECONDS}` s. Flags confirmados pelo `--help` da cópia verificada. GPU desativada com `--no-gpu`.", "",
                  f"Falha concreta: `{result.get('failure_category') or 'nenhuma registrada'}`.", ""])
    for label, key in (("Backend/ISA observado", "loaded_backend_lines"), ("Carga do modelo", "model_load_lines"), ("Erros reportados", "diagnostic_error_lines")):
        lines.extend([f"### {label}", "", "```text", "\n".join(result.get(key, [])) or "(sem linha correspondente)", "```", ""])
    for process in state["processes"]:
        if process["label"] == "whisper-transcription":
            lines.extend(["### Módulos observados no processo próprio", ""])
            for module in process["observed_component_and_vc_modules"]:
                lines.append(f"- `{Path(module['path']).name}`: SHA-256 `{module['sha256']}`; corresponde à fixture: `{module.get('matches_fixture', 'runtime do sistema')}`.")
    if state.get("static_import_evidence"):
        static = state["static_import_evidence"]
        lines.extend(["", f"Importações PE também registradas com REA: `{static['evidence_id']}`, arquivo `{static['path']}`. Os módulos efetivamente carregados acima são evidência de runtime separada do inventário estático."])
    lines.extend(["", "## Limites e preservação", "",
                  "Foram usados somente texto sintético, voz SAPI instalada e arquivos locais. A síntese escreveu diretamente em WAV, sem reprodução e sem microfone. O ambiente dos subprocessos usa allowlist e perfil/temp/cwd novos, sem herdar credenciais ou proxies. Não foram usados provedor, servidor Whisper, rede ou captura de tráfego pelo código do teste; não houve monitoramento ou bloqueio de rede pelo sistema operacional.", "",
                  "Os arquivos originais e suas cópias continuam com os 16 hashes esperados. Nenhum arquivo de `source`, `recovered` ou `native` foi editado. Somente PIDs criados por esta ferramenta podem ser encerrados em timeout.", "",
                  f"Todos os processos registrados encerraram: `{state['all_recorded_processes_exited']}`. PIDs encerrados pela ferramenta: `{state['terminated_pids']}`. Nenhum pacote ou runtime foi instalado.", "",
                  "Este resultado cobre o helper, o modelo e o backend selecionado nesta CPU. Não valida individualmente as nove variantes ISA. O backend STT integrado do V5 e a interface gráfica exigem testes posteriores; este não é um teste de ponta a ponta da UI.", "",
                  "O JSON registra hashes de todos os arquivos, módulos observados, argumentos, PIDs, tempos, logs e validação da frase. Evidência bruta e WAV sintético permanecem em `analysis/runtime-whisper`."])
    MARKDOWN.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(json.dumps({"status": state["status"], "json": str(REPORT.relative_to(ROOT)),
                      "markdown": str(MARKDOWN.relative_to(ROOT)), "original_and_copy_hashes_verified": 16}))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stage", choices=["prepare", "help", "transcribe", "finalize"])
    args = parser.parse_args()
    if args.stage == "prepare":
        prepare()
    elif args.stage == "help":
        help_stage()
    elif args.stage == "transcribe":
        transcribe_stage()
    else:
        finalize()


if __name__ == "__main__":
    main()
