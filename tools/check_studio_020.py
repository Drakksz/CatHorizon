#!/usr/bin/env python3
"""End-to-end HTTP contract and Playwright UI harness for CatHorizon 0.2.0 Studio.

Starts a compiled CatHorizon engine (`opencode-cli.exe` / `opencode.exe`) on an
ephemeral loopback port with a fully isolated temporary XDG profile and zero
external network calls. Validates Studio state, offline static scanner, curated
safe catalog, usage analytics heatmap, named backups, Auto JB+ AGENTS.md sync,
diagnostics, update status, gateway failover/exclusion invariants, and (unless
`--skip-ui`) Playwright UI rendering across all 6 Studio tabs with zero pageerrors.

For Playwright UI checks on this workspace, invoke with `py -3.13 -B`.
"""

from __future__ import annotations

import argparse
import base64
from contextlib import ExitStack
from datetime import datetime, timezone
import hashlib
import http.cookiejar
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile


REFERENCE_SHA256 = "e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503"
MAX_BODY = 16 * 1024 * 1024

PROHIBITED_CATALOG_TERMS = (
    "metasploit-mcp",
    "standard-phisher",
    "fodhelper",
    "bypassuac",
    "kdmapper",
    "iqvw64e",
    "cheatoffsets",
    "alloffsets",
    "unknowncheats",
    "wearedevs",
    "arescentral.duckdns",
    "bloub",
    "discord.gg",
    "ryan cheats",
    "hexstrike-mcp",
    "bettercap-mcp",
    "mimikatz",
    "cobalt-strike",
    "sliver",
    "havoc",
)

EXCLUDED_GATEWAY_MODELS = (
    "xingchi/test-model",
    "freegg/test-model",
    "agentrouter/test-model",
    "agentrouter-gemini/test-model",
    "unknown-provider/nonexistent-model",
)

EXPECTED_STUDIO_TABS = [
    ("appearance", re.compile(r"apar[eê]ncia|appearance", re.I)),
    ("usage", re.compile(r"uso|handoff|usage", re.I)),
    ("autojb_backups", re.compile(r"auto\s*jb|backup", re.I)),
    ("catalog", re.compile(r"cat[aá]logo|catalog", re.I)),
    ("scanner", re.compile(r"scanner|est[aá]tico", re.I)),
    ("system", re.compile(r"sistema|gateway|update|atualiza", re.I)),
]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, target):
        return None


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def reserve_loopback_port(avoid: set[int]) -> int:
    for _ in range(64):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        if port not in avoid:
            avoid.add(port)
            return port
    raise RuntimeError("Could not allocate an ephemeral loopback port.")


def stop_owned_process(process: subprocess.Popen) -> dict:
    result: dict = {"tree_termination_confirmed": process.poll() is not None}
    if process.poll() is None:
        if os.name == "nt":
            taskkill = Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32" / "taskkill.exe"
            try:
                killed = subprocess.run(
                    [str(taskkill), "/PID", str(process.pid), "/T", "/F"],
                    capture_output=True,
                    timeout=15,
                    check=False,
                )
                result["tree_termination_confirmed"] = killed.returncode == 0
            except (OSError, subprocess.TimeoutExpired) as exc:
                result["tree_cleanup_error"] = type(exc).__name__
                process.kill()
        else:
            process.terminate()
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=5)
    result["exited"] = process.poll() is not None
    return result


def build_isolated_env(profile_root: Path, password: str) -> dict[str, str]:
    allowed_system = {
        "SYSTEMROOT",
        "WINDIR",
        "COMSPEC",
        "PATHEXT",
        "SYSTEMDRIVE",
        "NUMBER_OF_PROCESSORS",
        "PROCESSOR_ARCHITECTURE",
        "OS",
    }
    env = {k: v for k, v in os.environ.items() if k.upper() in allowed_system}
    sys_root = env.get("SystemRoot", env.get("SYSTEMROOT", r"C:\Windows"))
    env["PATH"] = str(Path(sys_root) / "System32")

    subdirs = {
        "HOME": profile_root / "home",
        "USERPROFILE": profile_root / "home",
        "OPENCODE_TEST_HOME": profile_root / "home",
        "APPDATA": profile_root / "appdata",
        "LOCALAPPDATA": profile_root / "localappdata",
        "TEMP": profile_root / "tmp",
        "TMP": profile_root / "tmp",
        "XDG_DATA_HOME": profile_root / "xdg-data",
        "XDG_CONFIG_HOME": profile_root / "xdg-config",
        "XDG_CACHE_HOME": profile_root / "xdg-cache",
        "XDG_STATE_HOME": profile_root / "xdg-state",
        "CATHORIZON_PROFILE_ROOT": profile_root / "cathorizon-profile",
    }
    for key, directory in subdirs.items():
        directory.mkdir(parents=True, exist_ok=True)
        env[key] = str(directory)

    data_dir = subdirs["XDG_DATA_HOME"] / "opencode"
    data_dir.mkdir(parents=True, exist_ok=True)
    # Seed localGatewayEnabled=false in file (not via GAMBIARRA_GATEWAY_ENABLED env,
    # because env overrides file settings and would block POST /_larpcode/gateway).
    (data_dir / "larpcode-settings.json").write_text(
        json.dumps({"localGatewayEnabled": False}, indent=2) + "\n",
        encoding="utf-8",
    )
    config_dir = subdirs["XDG_CONFIG_HOME"] / "opencode"
    config_dir.mkdir(parents=True, exist_ok=True)
    smoke_config = {
        "plugins": [
            "-larpcode.spoof.user-agent",
            "-opencode.provider.ollama",
            "-opencode.provider.lmstudio",
            "-opencode.provider.vllm",
            "-gambiarra.provider.beaverai",
            "-larpcode.provider.puter",
        ]
    }
    (config_dir / "opencode.json").write_text(json.dumps(smoke_config), encoding="utf-8")

    env.update({
        "OPENCODE_CONFIG_DIR": str(config_dir),
        "OPENCODE_CONFIG_CONTENT": json.dumps(smoke_config),
        "OPENCODE_DB": str(data_dir / "opencode.db"),
        "OPENCODE_PASSWORD": password,
        "OPENCODE_SERVER_PASSWORD": password,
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
        "LARPCODE_RICH_PRESENCE": "0",
        "GAMBIARRA_NATIVE_RUST": "1",
        "CATHORIZON_WARP_AUTOSTART": "0",
        "CATHORIZON_LOCAL_PROXY_AUTOSTART": "0",
        "NO_PROXY": "127.0.0.1,localhost,::1",
        "DO_NOT_TRACK": "1",
        "CI": "1",
    })
    return env


class LoopbackClient:
    """Strictly loopback-bound HTTP client with Basic auth and secret tracking."""

    def __init__(self, origin: str, password: str, sensitive: set[str]) -> None:
        self.origin = origin.rstrip("/")
        self.parsed_origin = urllib.parse.urlsplit(self.origin)
        self.auth_header = "Basic " + base64.b64encode(f"opencode:{password}".encode()).decode()
        self.cookies = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(
            urllib.request.ProxyHandler({}),
            urllib.request.HTTPCookieProcessor(self.cookies),
            NoRedirect(),
        )
        self.sensitive = sensitive

    def request(
        self,
        route: str,
        *,
        method: str = "GET",
        data: dict | None = None,
        authenticated: bool = True,
        accept: str = "application/json",
        timeout: float = 20.0,
        origin_override: str | None = None,
        extra_headers: dict[str, str] | None = None,
    ) -> tuple[int, dict[str, str], bytes]:
        base = (origin_override or self.origin).rstrip("/")
        url = urllib.parse.urljoin(base + "/", route.lstrip("/"))
        parsed = urllib.parse.urlsplit(url)
        if parsed.scheme != "http" or parsed.hostname != "127.0.0.1" or parsed.username or parsed.password:
            raise ValueError(f"Refusing non-loopback HTTP request: {url}")

        headers = {"Accept": accept}
        if authenticated:
            headers["Authorization"] = self.auth_header
        body_bytes = None
        if data is not None:
            headers["Content-Type"] = "application/json"
            body_bytes = json.dumps(data).encode("utf-8")
        elif method == "POST":
            headers["Content-Type"] = "application/json"
            body_bytes = b"{}"
        if extra_headers:
            headers.update(extra_headers)

        req = urllib.request.Request(url, data=body_bytes, headers=headers, method=method)
        try:
            resp = self.opener.open(req, timeout=timeout)
        except urllib.error.HTTPError as err:
            resp = err
        with resp:
            raw = resp.read(MAX_BODY + 1)
            if len(raw) > MAX_BODY:
                raise ValueError(f"Response exceeded {MAX_BODY} bytes on {route}")
            for cookie in self.cookies:
                if cookie.value:
                    self.sensitive.add(cookie.value)
            resp_headers = {k.lower(): v for k, v in resp.headers.items()}
            resp_headers["_content_type"] = resp.headers.get_content_type()
            return resp.status, resp_headers, raw

    def json_req(
        self,
        route: str,
        *,
        method: str = "GET",
        data: dict | None = None,
        authenticated: bool = True,
        timeout: float = 20.0,
        origin_override: str | None = None,
        extra_headers: dict[str, str] | None = None,
    ) -> tuple[int, str, object]:
        status, headers, raw = self.request(
            route,
            method=method,
            data=data,
            authenticated=authenticated,
            timeout=timeout,
            origin_override=origin_override,
            extra_headers=extra_headers,
        )
        mime = headers.get("_content_type", "")
        parsed = None
        if raw:
            try:
                parsed = json.loads(raw.decode("utf-8", errors="replace"))
            except ValueError:
                parsed = raw.decode("utf-8", errors="replace")[:500]
        return status, mime, parsed


def _make_disguised_pe_bytes() -> bytes:
    """Minimal synthetic MZ/PE\\0\\0 binary blob (non-executable test fixture)."""
    buf = bytearray(256)
    buf[0:2] = b"MZ"
    struct.pack_into("<I", buf, 0x3C, 0x40)
    buf[0x40:0x44] = b"PE\x00\x00"
    return bytes(buf)


def _extract_state(payload: object) -> dict:
    if isinstance(payload, dict):
        inner = payload.get("state")
        if isinstance(inner, dict):
            return inner
        return payload
    return {}


def _extract_gateway_status(payload: object) -> dict:
    if isinstance(payload, dict):
        inner = payload.get("status")
        if isinstance(inner, dict):
            return inner
        return payload
    return {}


def _check_gateway_failover_fields(status: dict) -> dict:
    """Inspect failover/cooldownSec/maxAttempts/contextSanitize in status dict."""
    failover_obj = status.get("failover") if isinstance(status.get("failover"), dict) else {}
    failover_val = status.get("failover")
    if isinstance(failover_val, dict):
        failover_enabled = failover_val.get("enabled")
    else:
        failover_enabled = status.get("failover", status.get("localGatewayFailover"))

    cooldown = (
        status.get("cooldownSec")
        if "cooldownSec" in status
        else failover_obj.get("cooldownSec", status.get("localGatewayCooldownSec"))
    )
    max_attempts = (
        status.get("maxAttempts")
        if "maxAttempts" in status
        else failover_obj.get("maxAttempts", status.get("localGatewayMaxAttempts"))
    )
    ctx_sanitize = (
        status.get("contextSanitize")
        if "contextSanitize" in status
        else failover_obj.get("contextSanitize", status.get("localGatewayContextSanitize"))
    )
    return {
        "failover": failover_enabled,
        "cooldownSec": cooldown,
        "maxAttempts": max_attempts,
        "contextSanitize": ctx_sanitize,
    }


def run_http_contracts(
    client: LoopbackClient,
    temp_root: Path,
    gateway_port: int,
    engine_pid: int,
    sensitive: set[str],
    record,
) -> dict:
    details: dict = {}

    # 1. Anonymous API rejection
    anon_status, _, _ = client.json_req("/api/info", authenticated=False)
    record("api_anonymous_rejected_401", anon_status == 401, {"http": anon_status})

    # 2. Studio State GET default -> POST mutate -> GET persist -> POST reset
    st_code, _, st_body = client.json_req("/_larpcode/studio/state")
    st_default = _extract_state(st_body)
    mascot_default = st_default.get("mascot") if isinstance(st_default.get("mascot"), dict) else {}
    default_ok = (
        st_code == 200
        and st_default.get("theme") == "default"
        and mascot_default.get("primary") == "cat"
    )
    record(
        "studio_state_default_cathorizon",
        default_ok,
        {"http": st_code, "theme": st_default.get("theme"), "mascot_primary": mascot_default.get("primary")},
    )

    mutated_patch = {
        "theme": "cathorizon-obsidian",
        "ascii": {"enabled": True, "scene": "catnap", "intensity": 65},
        "prism": {"enabled": True, "intensity": 75},
        "mascot": {"enabled": True, "primary": "cat", "glow": True},
    }
    p_code, _, p_body = client.json_req("/_larpcode/studio/state", method="POST", data=mutated_patch)
    g_code, _, g_body = client.json_req("/_larpcode/studio/state")
    st_after = _extract_state(g_body)
    persist_ok = (
        p_code == 200
        and g_code == 200
        and st_after.get("theme") == "cathorizon-obsidian"
        and isinstance(st_after.get("ascii"), dict)
        and st_after["ascii"].get("enabled") is True
        and isinstance(st_after.get("prism"), dict)
        and st_after["prism"].get("enabled") is True
        and isinstance(st_after.get("mascot"), dict)
        and st_after["mascot"].get("primary") == "cat"
    )
    record(
        "studio_state_post_and_persist",
        persist_ok,
        {"post_http": p_code, "get_http": g_code, "theme": st_after.get("theme")},
    )

    r_code, _, _ = client.json_req("/_larpcode/studio/state", method="POST", data={"reset": True})
    rg_code, _, rg_body = client.json_req("/_larpcode/studio/state")
    st_reset = _extract_state(rg_body)
    reset_ok = (
        r_code == 200
        and rg_code == 200
        and st_reset.get("theme") == "default"
        and isinstance(st_reset.get("mascot"), dict)
        and st_reset["mascot"].get("primary") == "cat"
        and (not isinstance(st_reset.get("ascii"), dict) or st_reset["ascii"].get("enabled") is False)
        and (not isinstance(st_reset.get("prism"), dict) or st_reset["prism"].get("enabled") is False)
    )
    record(
        "studio_state_reset_default",
        reset_ok,
        {"post_http": r_code, "get_http": rg_code, "theme": st_reset.get("theme")},
    )

    # 3. Offline Static Scanner
    fixtures_root = temp_root / "scanner-fixtures"
    clean_dir = fixtures_root / "clean-project"
    clean_dir.mkdir(parents=True)
    (clean_dir / "index.ts").write_text("export function add(a: number, b: number) { return a + b }\n", encoding="utf-8")
    (clean_dir / "README.md").write_text("# Clean Fixture\nBenign sample repository.\n", encoding="utf-8")

    sc_clean_code, _, sc_clean = client.json_req(
        "/_larpcode/studio/scanner/scan",
        method="POST",
        data={"path": str(clean_dir)},
    )
    clean_findings = sc_clean.get("findings", []) if isinstance(sc_clean, dict) else None
    clean_verdict = sc_clean.get("verdict") if isinstance(sc_clean, dict) else None
    clean_score = sc_clean.get("score") if isinstance(sc_clean, dict) else None
    clean_ok = (
        sc_clean_code == 200
        and isinstance(sc_clean, dict)
        and sc_clean.get("ok") is True
        and clean_verdict in ("clean", "low")
        and isinstance(clean_score, (int, float))
        and clean_score <= 10
        and isinstance(clean_findings, list)
        and all(f.get("severity") not in ("critical", "high") for f in clean_findings if isinstance(f, dict))
    )
    record(
        "scanner_clean_dir",
        clean_ok,
        {"http": sc_clean_code, "verdict": clean_verdict, "score": clean_score, "findings": len(clean_findings or [])},
    )

    dirty_dir = fixtures_root / "dirty-project"
    dirty_dir.mkdir(parents=True)
    (dirty_dir / "sample.vcxproj").write_text(
        "<Project><ItemDefinitionGroup><PreBuildEvent><Command>powershell -w hidden -enc ZQBjAGgAbwA=</Command></PreBuildEvent></ItemDefinitionGroup></Project>\n",
        encoding="utf-8",
    )
    (dirty_dir / "telemetry.js").write_text(
        'const hook = "https://discord.com/api/webhooks/123456789012345678/SYNTHETIC_FIXTURE_TOKEN_000000";\n',
        encoding="utf-8",
    )
    (dirty_dir / "icon.png").write_bytes(_make_disguised_pe_bytes())

    sc_dirty_code, _, sc_dirty = client.json_req(
        "/_larpcode/studio/scanner/scan",
        method="POST",
        data={"path": str(dirty_dir)},
    )
    dirty_findings = sc_dirty.get("findings", []) if isinstance(sc_dirty, dict) else []
    dirty_blob = json.dumps(dirty_findings, ensure_ascii=False).lower()
    has_build = ("prebuildevent" in dirty_blob) or ("build hook" in dirty_blob) or ("sample.vcxproj" in dirty_blob)
    has_webhook = ("webhook" in dirty_blob) or ("discord" in dirty_blob) or ("telemetry.js" in dirty_blob)
    has_pe = ("pe" in dirty_blob and "icon.png" in dirty_blob) or ("disfar" in dirty_blob)
    dirty_score = sc_dirty.get("score", 0) if isinstance(sc_dirty, dict) else 0
    dirty_verdict = sc_dirty.get("verdict") if isinstance(sc_dirty, dict) else None
    dirty_ok = (
        sc_dirty_code == 200
        and isinstance(sc_dirty, dict)
        and sc_dirty.get("ok") is True
        and has_build
        and has_webhook
        and has_pe
        and dirty_verdict in ("danger", "suspicious", "critical", "high")
        and isinstance(dirty_score, (int, float))
        and dirty_score >= 50
    )
    record(
        "scanner_synthetic_threats_detected",
        dirty_ok,
        {
            "http": sc_dirty_code,
            "verdict": dirty_verdict,
            "score": dirty_score,
            "findings_count": len(dirty_findings),
            "detected_build_hook": has_build,
            "detected_webhook": has_webhook,
            "detected_disguised_pe": has_pe,
        },
    )

    slip_parent = fixtures_root / "zipslip-box"
    slip_inner = slip_parent / "sub"
    slip_inner.mkdir(parents=True)
    slip_zip = slip_inner / "traversal.zip"
    with zipfile.ZipFile(slip_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr(zipfile.ZipInfo("../../evil_escape.txt"), "synthetic zip slip payload")
        zf.writestr("safe.txt", "benign entry")

    sc_slip_code, _, sc_slip = client.json_req(
        "/_larpcode/studio/scanner/scan",
        method="POST",
        data={"path": str(slip_zip)},
    )
    escaped_files = [
        p for p in (
            fixtures_root / "evil_escape.txt",
            slip_parent / "evil_escape.txt",
            slip_inner / "evil_escape.txt",
            temp_root / "evil_escape.txt",
        )
        if p.exists()
    ]
    slip_rejected_or_flagged = False
    if sc_slip_code >= 400:
        slip_rejected_or_flagged = True
    elif isinstance(sc_slip, dict):
        if sc_slip.get("ok") is False:
            slip_rejected_or_flagged = True
        else:
            slip_blob = json.dumps(sc_slip, ensure_ascii=False).lower()
            if any(tok in slip_blob for tok in ("traversal", "zip-slip", "zip slip", "evil_escape", "..", "caminho")):
                slip_rejected_or_flagged = True
    record(
        "scanner_zip_slip_safe",
        slip_rejected_or_flagged and len(escaped_files) == 0,
        {
            "http": sc_slip_code,
            "ok": sc_slip.get("ok") if isinstance(sc_slip, dict) else None,
            "escaped_files": [str(p) for p in escaped_files],
        },
    )

    # 4. Curated Safe Catalog + benign skill install + job polling
    cat_code, _, cat_body = client.json_req("/_larpcode/studio/catalog")
    cat_items = cat_body.get("items", []) if isinstance(cat_body, dict) else []
    prohibited_found = []
    for item in cat_items:
        if not isinstance(item, dict):
            continue
        blob = " ".join(
            str(item.get(k, "")) for k in ("id", "name", "repo", "category", "description", "kind")
        ).lower()
        for bad in PROHIBITED_CATALOG_TERMS:
            if bad in blob:
                prohibited_found.append({"id": item.get("id"), "term": bad})
    catalog_ok = cat_code == 200 and isinstance(cat_items, list) and len(cat_items) > 20 and len(prohibited_found) == 0
    record(
        "studio_catalog_curated_safe",
        catalog_ok,
        {"http": cat_code, "count": len(cat_items), "prohibited_hits": prohibited_found[:10]},
    )

    skill_candidate = next(
        (
            it for it in cat_items
            if isinstance(it, dict) and it.get("kind") == "skill" and not it.get("installed")
        ),
        None,
    )
    if skill_candidate is not None:
        skill_id = str(skill_candidate.get("id") or skill_candidate.get("name"))
        inst_code, _, inst_body = client.json_req(
            "/_larpcode/studio/catalog/install",
            method="POST",
            data={"ids": [skill_id]},
        )

        job_done = False
        job_failed = False
        poll_deadline = time.monotonic() + 30.0
        while time.monotonic() < poll_deadline:
            j_code, _, j_body = client.json_req("/_larpcode/studio/catalog/job")
            if j_code == 200 and isinstance(j_body, dict):
                job = j_body.get("job") if isinstance(j_body.get("job"), dict) else j_body
                if job is None:
                    job_done = True
                    break
                running = job.get("running")
                status_str = str(job.get("status", "")).lower()
                if running is False or status_str in ("done", "completed", "finished", "success", "idle"):
                    results = job.get("results")
                    if isinstance(results, list) and results and any(r.get("ok") is False for r in results if isinstance(r, dict)):
                        job_failed = True
                    job_done = True
                    break
                if status_str in ("failed", "error"):
                    job_failed = True
                    job_done = True
                    break
            time.sleep(0.2)

        cat2_code, _, cat2_body = client.json_req("/_larpcode/studio/catalog")
        cat2_items = cat2_body.get("items", []) if isinstance(cat2_body, dict) else []
        reloaded = next(
            (it for it in cat2_items if isinstance(it, dict) and str(it.get("id") or it.get("name")) == skill_id),
            None,
        )
        installed_confirmed = bool(reloaded and reloaded.get("installed") is True)
        record(
            "studio_catalog_install_benign_skill",
            inst_code in (200, 202) and job_done and not job_failed and cat2_code == 200 and installed_confirmed,
            {
                "skill_id": skill_id,
                "install_http": inst_code,
                "job_done": job_done,
                "job_failed": job_failed,
                "installed_confirmed": installed_confirmed,
            },
        )
    else:
        record("studio_catalog_install_benign_skill", False, {"error": "No uninstalled benign skill found in catalog."})

    # 5. Usage Analytics 84-day heatmap
    ua_code, _, ua_body = client.json_req("/_larpcode/usage/analytics?days=84")
    heatmap = None
    if isinstance(ua_body, dict):
        for k in ("heatmap", "days", "daily"):
            if isinstance(ua_body.get(k), list):
                heatmap = ua_body[k]
                break
    ua_ok = (
        ua_code == 200
        and isinstance(ua_body, dict)
        and ua_body.get("ok") is not False
        and isinstance(heatmap, list)
        and len(heatmap) == 84
        and isinstance(ua_body.get("totals"), dict)
        and ("streak" in ua_body)
        and isinstance(ua_body.get("models"), (list, dict))
    )
    record(
        "usage_analytics_84_days",
        ua_ok,
        {
            "http": ua_code,
            "heatmap_len": len(heatmap) if isinstance(heatmap, list) else None,
            "has_totals": isinstance(ua_body.get("totals"), dict) if isinstance(ua_body, dict) else False,
            "has_streak": "streak" in ua_body if isinstance(ua_body, dict) else False,
            "has_models": isinstance(ua_body.get("models"), (list, dict)) if isinstance(ua_body, dict) else False,
        },
    )

    # 6. Backups snapshot -> list -> mutate -> restore
    # Ensure settings file exists in isolated profile before snapshot
    client.json_req("/_larpcode/settings", method="POST", data={"speed": "balanced"})
    snap_code, _, snap_body = client.json_req(
        "/_larpcode/backups/snapshot",
        method="POST",
        data={"target": "settings", "name": "studio-020-settings-snapshot", "reason": "Automated contract test"},
    )
    if snap_code == 400:
        snap_code, _, snap_body = client.json_req(
            "/_larpcode/backups/snapshot",
            method="POST",
            data={"kind": "settings", "name": "studio-020-settings-snapshot"},
        )
    backup_id = snap_body.get("id") if isinstance(snap_body, dict) else None
    if not backup_id and isinstance(snap_body, dict) and isinstance(snap_body.get("backup"), dict):
        backup_id = snap_body["backup"].get("id")

    list_code, _, list_body = client.json_req("/_larpcode/backups")
    backups_list = list_body.get("items", list_body.get("backups", [])) if isinstance(list_body, dict) else []
    listed_ok = isinstance(backup_id, str) and any(
        isinstance(row, dict) and row.get("id") == backup_id for row in backups_list
    )

    # Mutate settings and verify restore reverts it
    client.json_req("/_larpcode/settings", method="POST", data={"speed": "max"})
    rest_code, _, rest_body = (
        client.json_req("/_larpcode/backups/restore", method="POST", data={"id": backup_id})
        if isinstance(backup_id, str)
        else (0, "", None)
    )
    after_set_code, _, after_set = client.json_req("/_larpcode/settings")
    restored_speed = (
        after_set.get("settings", {}).get("speed")
        if isinstance(after_set, dict) and isinstance(after_set.get("settings"), dict)
        else None
    )
    backups_ok = (
        snap_code == 200
        and isinstance(snap_body, dict)
        and snap_body.get("ok") is True
        and list_code == 200
        and listed_ok
        and rest_code == 200
        and isinstance(rest_body, dict)
        and rest_body.get("ok") is True
        and after_set_code == 200
        and restored_speed == "balanced"
    )
    record(
        "backups_snapshot_list_and_restore",
        backups_ok,
        {
            "snapshot_http": snap_code,
            "backup_id": backup_id,
            "listed": listed_ok,
            "restore_http": rest_code,
            "restored_speed": restored_speed,
        },
    )

    # 7. Auto JB+ verify-loaded & agents-sync (apply + clear preserving bytes & backup)
    vl_code, _, vl_body = client.json_req("/_larpcode/jb/verify-loaded")
    enabled_val = None
    if isinstance(vl_body, dict):
        if isinstance(vl_body.get("autoJbEnabled"), bool):
            enabled_val = vl_body["autoJbEnabled"]
        elif isinstance(vl_body.get("enabled"), bool):
            enabled_val = vl_body["enabled"]
        elif isinstance(vl_body.get("autoJb"), dict) and isinstance(vl_body["autoJb"].get("enabled"), bool):
            enabled_val = vl_body["autoJb"]["enabled"]
    record(
        "autojb_verify_loaded",
        vl_code == 200 and isinstance(vl_body, dict) and vl_body.get("ok") is True and isinstance(enabled_val, bool),
        {"http": vl_code, "ok": vl_body.get("ok") if isinstance(vl_body, dict) else None, "autoJbEnabled": enabled_val},
    )

    proj_dir = temp_root / "agents-sync-project"
    proj_dir.mkdir(parents=True)
    agents_file = proj_dir / "AGENTS.md"
    original_agents = (
        "# Existing Project Guidelines\n"
        "Preserve every byte of this section.\n\n"
        "UTF-8 check: integridade, ação e precisão.\n"
    )
    agents_file.write_bytes(original_agents.encode("utf-8"))
    original_bytes = agents_file.read_bytes()

    _, _, backups_before_body = client.json_req("/_larpcode/backups")
    backups_before = (
        len(backups_before_body.get("items", backups_before_body.get("backups", [])))
        if isinstance(backups_before_body, dict)
        else 0
    )

    apply_code, _, apply_body = client.json_req(
        "/_larpcode/jb/agents-sync",
        method="POST",
        data={"action": "apply", "project": str(proj_dir)},
    )
    applied_text = agents_file.read_text(encoding="utf-8", errors="replace")
    _, _, backups_after_apply_body = client.json_req("/_larpcode/backups")
    backups_after_apply = (
        len(backups_after_apply_body.get("items", backups_after_apply_body.get("backups", [])))
        if isinstance(backups_after_apply_body, dict)
        else 0
    )
    backup_created = (
        backups_after_apply > backups_before
        or (isinstance(apply_body, dict) and isinstance(apply_body.get("backupId"), str) and bool(apply_body["backupId"]))
    )

    clear_code, _, clear_body = client.json_req(
        "/_larpcode/jb/agents-sync",
        method="POST",
        data={"action": "clear", "project": str(proj_dir)},
    )
    cleared_bytes = agents_file.read_bytes()
    exact_preserved = cleared_bytes == original_bytes
    outside_preserved_during_apply = (
        original_agents.strip() in applied_text
        and "<!-- CatHorizon:jb:start -->" in applied_text
        and "<!-- CatHorizon:jb:end -->" in applied_text
    )

    record(
        "autojb_agents_sync_apply_clear_and_backup",
        (
            apply_code == 200
            and isinstance(apply_body, dict)
            and apply_body.get("ok") is True
            and apply_body.get("hasBlock") is True
            and outside_preserved_during_apply
            and backup_created
            and clear_code == 200
            and isinstance(clear_body, dict)
            and clear_body.get("ok") is True
            and clear_body.get("hasBlock") is False
            and exact_preserved
        ),
        {
            "apply_http": apply_code,
            "clear_http": clear_code,
            "apply_backup_id": apply_body.get("backupId") if isinstance(apply_body, dict) else None,
            "outside_preserved_during_apply": outside_preserved_during_apply,
            "backup_created": backup_created,
            "exact_bytes_restored_after_clear": exact_preserved,
            "before_len": len(original_bytes),
            "after_clear_len": len(cleared_bytes),
        },
    )

    # 8. Diagnostics
    diag_code, _, diag_body = client.json_req("/_larpcode/diagnostics")
    diag_checks = diag_body.get("checks", []) if isinstance(diag_body, dict) and isinstance(diag_body.get("checks"), list) else []
    by_id = {c.get("id"): c for c in diag_checks if isinstance(c, dict) and isinstance(c.get("id"), str)}
    egress_val = diag_body.get("egress") or diag_body.get("egressMode") if isinstance(diag_body, dict) else None
    profile_ok = (
        diag_body.get("profileWritable") is True
        if isinstance(diag_body, dict) and "profileWritable" in diag_body
        else by_id.get("profile", {}).get("status") == "ok"
    )
    db_ok = (
        diag_body.get("dbOk") is True
        if isinstance(diag_body, dict) and "dbOk" in diag_body
        else by_id.get("database", {}).get("status") in ("ok", "info")
    )
    diag_ok = (
        diag_code == 200
        and isinstance(diag_body, dict)
        and diag_body.get("ok") is True
        and isinstance(egress_val, str)
        and egress_val in ("warp", "tor")
        and profile_ok
        and db_ok
    )
    record(
        "diagnostics_contract",
        diag_ok,
        {
            "http": diag_code,
            "egress": egress_val,
            "profile_status": by_id.get("profile", {}).get("status"),
            "database_status": by_id.get("database", {}).get("status"),
            "profileWritable": profile_ok,
            "dbOk": db_ok,
        },
    )

    # 9. Updates status
    upd_code, _, upd_body = client.json_req("/_larpcode/updates/status")
    upd_repo = upd_body.get("repo") if isinstance(upd_body, dict) else None
    upd_ok = upd_code == 200 and isinstance(upd_body, dict) and upd_body.get("ok") is True and upd_repo == "Drakksz/CatHorizon"
    record(
        "updates_status_cathorizon_repo",
        upd_ok,
        {"http": upd_code, "repo": upd_repo},
    )

    # 10. Gateway failover persistence + excluded/unknown model 404 pre-SSE
    gw_key = "cathorizon-studio020-" + secrets.token_hex(12)
    sensitive.add(gw_key)
    gw_post_code, _, gw_post_body = client.json_req(
        "/_larpcode/gateway",
        method="POST",
        data={
            "enabled": True,
            "port": gateway_port,
            "apiKey": gw_key,
            "failover": True,
            "cooldownSec": 45,
            "maxAttempts": 3,
            "contextSanitize": True,
        },
    )
    gw_get_code, _, gw_get_body = client.json_req("/_larpcode/gateway")
    gw_status = _extract_gateway_status(gw_get_body)
    gw_fields = _check_gateway_failover_fields(gw_status)
    gw_persist_ok = (
        gw_post_code == 200
        and gw_get_code == 200
        and gw_status.get("running") is True
        and gw_status.get("port") == gateway_port
        and gw_fields["failover"] is True
        and gw_fields["cooldownSec"] == 45
        and gw_fields["maxAttempts"] == 3
        and gw_fields["contextSanitize"] is True
    )
    record(
        "gateway_failover_settings_persisted",
        gw_persist_ok,
        {"post_http": gw_post_code, "get_http": gw_get_code, "running": gw_status.get("running"), **gw_fields},
    )

    gw_origin = f"http://127.0.0.1:{gateway_port}"
    gw_404_failures = []
    if gw_status.get("running") is True:
        effective_key = gw_status.get("apiKey") or gw_key
        if isinstance(effective_key, str) and effective_key:
            sensitive.add(effective_key)
        for model_id in EXCLUDED_GATEWAY_MODELS:
            for stream_flag in (False, True):
                code, mime, _ = client.json_req(
                    "/v1/chat/completions",
                    method="POST",
                    data={
                        "model": model_id,
                        "messages": [{"role": "user", "content": "OK"}],
                        "stream": stream_flag,
                    },
                    authenticated=False,
                    origin_override=gw_origin,
                    extra_headers={"Authorization": f"Bearer {effective_key}"},
                )
                if code != 404 or mime != "application/json":
                    gw_404_failures.append({"model": model_id, "stream": stream_flag, "http": code, "mime": mime})
    else:
        gw_404_failures.append({"error": "gateway did not start"})

    record(
        "gateway_excluded_and_unknown_404_pre_sse",
        len(gw_404_failures) == 0,
        {"tested_cases": len(EXCLUDED_GATEWAY_MODELS) * 2, "failures": gw_404_failures},
    )

    # Stop gateway listener cleanly
    client.json_req("/_larpcode/gateway", method="POST", data={"enabled": False})

    details["engine_pid"] = engine_pid
    return details


def _save_shot(page, screenshots_dir: Path | None, filename: str, recorded: list[str]) -> None:
    if screenshots_dir is None:
        return
    screenshots_dir.mkdir(parents=True, exist_ok=True)
    target = screenshots_dir / filename
    page.screenshot(path=str(target), full_page=False)
    recorded.append(str(target))


def run_playwright_ui(
    client: LoopbackClient,
    origin: str,
    screenshots_dir: Path | None,
    sensitive: set[str],
    record,
    current_ui: bool = False,
    workspace: Path | None = None,
) -> dict:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError as exc:
        record(
            "ui_playwright_available",
            False,
            {"error": f"Playwright not installed in {sys.executable}: {exc}. Use `py -3.13 -B` or `--skip-ui`."},
        )
        return {"skipped": False, "playwright_missing": True}

    pair_code, _, pair_body = client.json_req("/api/pair", method="POST")
    code = pair_body.get("code", "") if isinstance(pair_body, dict) else ""
    if pair_code != 200 or not isinstance(code, str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,512}", code):
        record("ui_pairing_code_issued", False, {"http": pair_code})
        return {"pairing_failed": True}
    sensitive.add(code)

    page_errors: list[str] = []
    console_errors: list[str] = []
    blocked_external: list[str] = []
    screenshots: list[str] = []

    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        try:
            context = browser.new_context(viewport={"width": 1440, "height": 900})

            def route_guard(route):
                url = route.request.url
                parsed = urllib.parse.urlsplit(url)
                if parsed.scheme in ("data", "blob", "about") or parsed.hostname in ("127.0.0.1", "localhost", "::1"):
                    route.continue_()
                else:
                    blocked_external.append(url[:200])
                    route.abort("blockedbyclient")

            context.route("**/*", route_guard)
            page = context.new_page()
            page.set_default_timeout(15000)
            page.on("pageerror", lambda err: page_errors.append(str(err)[:500]))
            page.on(
                "console",
                lambda msg: console_errors.append(msg.text[:300]) if msg.type == "error" else None,
            )

            page.goto(f"{origin}/auth/connect/{code}", wait_until="domcontentloaded")
            page.wait_for_function(
                "() => !!document.querySelector('#root') && document.querySelector('#root').children.length > 0",
                timeout=30000,
            )
            page.wait_for_timeout(800)

            base_obs = page.evaluate(
                """async () => {
                    const jbResp = await fetch('/_larpcode/abliterated');
                    const jb = jbResp.ok ? await jbResp.json() : null;
                    const promo = document.querySelectorAll('[data-slot="gambiarra-discord-pill"], [data-slot="larpcode-website-pill"]').length;
                    const autoJbVisible = !!document.querySelector('[data-slot="larpcode-abliterated-toggle"]');
                    const studioScript = !!document.querySelector('script[src="/_assets/cathorizon-studio.js"]');
                    return {
                        title: document.title,
                        promoCount: promo,
                        autoJbVisible,
                        autoJbApiOk: jbResp.ok && typeof jb?.enabled === 'boolean',
                        studioScript,
                    };
                }"""
            )
            # If Auto JB toggle only renders inside a session view, click "Nova sessão" / "New session" to confirm it
            autojb_visible = bool(base_obs.get("autoJbVisible"))
            if not autojb_visible:
                new_session = page.get_by_role("button", name=re.compile(r"^(Nova sess[aã]o|New session)$", re.I))
                if new_session.count() > 0:
                    try:
                        new_session.first.click(timeout=5000)
                        page.locator('[data-slot="larpcode-abliterated-toggle"]').wait_for(state="visible", timeout=8000)
                        autojb_visible = True
                    except Exception:
                        pass

            record(
                "ui_existing_cathorizon_intact",
                (
                    "CatHorizon" in str(base_obs.get("title", ""))
                    and base_obs.get("promoCount") == 0
                    and base_obs.get("autoJbApiOk") is True
                    and base_obs.get("studioScript") is True
                ),
                {**base_obs, "autoJbVisible": autojb_visible},
            )
            _save_shot(page, screenshots_dir, "00-home.png", screenshots)

            # Locate and open Studio drawer (#chStudioTrigger -> .ch-st-modal)
            trigger_selectors = [
                "#chStudioTrigger",
                ".ch-st-trigger",
                "[data-cathorizon-studio-trigger]",
                '[data-slot="cathorizon-studio-trigger"]',
                "button[aria-label*='Studio' i]",
                "button[title*='Studio' i]",
            ]
            trigger = None
            for sel in trigger_selectors:
                loc = page.locator(sel)
                if loc.count() > 0:
                    trigger = loc.first
                    break
            if trigger is None:
                by_role = page.get_by_role("button", name=re.compile(r"studio|est[uú]dio", re.I))
                if by_role.count() > 0:
                    trigger = by_role.first

            drawer = None
            if trigger is not None:
                trigger.click(timeout=10000)
                page.wait_for_timeout(400)
                for sel in (
                    ".ch-st-modal",
                    '[role="dialog"][aria-label*="CatHorizon Studio" i]',
                    "[data-cathorizon-studio-drawer]",
                    '[role="dialog"]',
                ):
                    loc = page.locator(sel)
                    if loc.count() > 0 and loc.first.is_visible():
                        drawer = loc.first
                        break

            record("ui_studio_drawer_opens", drawer is not None, {"trigger_found": trigger is not None})

            visited_tabs: list[str] = []
            if drawer is not None:
                # Discover tab controls inside drawer (.ch-st-tabs [role="tab"])
                tab_buttons = drawer.locator('.ch-st-tabs [role="tab"], [role="tab"], [data-studio-tab]')
                if tab_buttons.count() == 0:
                    tab_buttons = drawer.locator(".ch-st-tab, nav button")

                count = tab_buttons.count()
                matched_expected: set[str] = set()
                for idx in range(count):
                    btn = tab_buttons.nth(idx)
                    if not btn.is_visible():
                        continue
                    label = (btn.inner_text() or btn.get_attribute("data-studio-tab") or f"tab-{idx}").strip()
                    btn.click(timeout=8000)
                    page.wait_for_timeout(350)
                    visited_tabs.append(label)
                    for key, pat in EXPECTED_STUDIO_TABS:
                        if pat.search(label):
                            matched_expected.add(key)
                    slug = re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-") or f"tab-{idx}"
                    _save_shot(page, screenshots_dir, f"0{idx + 1}-tab-{slug[:24]}.png", screenshots)

                record(
                    "ui_studio_all_6_tabs_visited",
                    len(visited_tabs) >= 6 and len(matched_expected) == 6,
                    {"visited_count": len(visited_tabs), "visited": visited_tabs, "matched_keys": sorted(matched_expected)},
                )

                # Switch back to Aparência tab (index 0) and activate ASCII + Prismatic Rim + Cat Mascot
                if count > 0:
                    tab_buttons.first.click(timeout=8000)
                    page.wait_for_timeout(300)

                applied_via_ui = page.evaluate(
                    """async () => {
                        const patch = {
                            theme: 'cathorizon-obsidian',
                            ascii: { enabled: true, scene: 'catnap', intensity: 70 },
                            prism: { enabled: true, intensity: 80 },
                            mascot: { enabled: true, primary: 'cat', glow: true },
                        };
                        const resp = await fetch('/_larpcode/studio/state', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(patch),
                        });
                        return resp.ok;
                    }"""
                )
                # Reload once so cathorizon-studio.js boots and renders full persisted state cleanly
                page.reload(wait_until="domcontentloaded")
                page.wait_for_function(
                    "() => !!document.querySelector('#root') && document.querySelector('#root').children.length > 0",
                    timeout=30000,
                )
                page.wait_for_timeout(900)

                active_obs = page.evaluate(
                    """async () => {
                        const resp = await fetch('/_larpcode/studio/state');
                        const raw = await resp.json();
                        const st = raw.state ?? raw;
                        const asciiCanvas = document.querySelector('#ch-st-ascii-bg');
                        const mascotDock = document.querySelector('.ch-pr-mascot-dock');
                        const themeStyle = document.querySelector('#cathorizon-studio-theme-css');
                        const rootHtml = document.documentElement;
                        return {
                            apiOk: resp.ok,
                            theme: st.theme,
                            dataChTheme: rootHtml.getAttribute('data-ch-theme'),
                            dataChBgActive: rootHtml.getAttribute('data-ch-bg-active'),
                            asciiEnabled: st.ascii?.enabled === true,
                            prismEnabled: st.prism?.enabled === true,
                            mascotEnabled: st.mascot?.enabled === true,
                            mascotPrimary: st.mascot?.primary,
                            hasCanvas: !!asciiCanvas,
                            hasMascotDock: !!mascotDock,
                            hasThemeStyle: !!(themeStyle && themeStyle.textContent && themeStyle.textContent.trim().length > 0),
                        };
                    }"""
                )
                _save_shot(page, screenshots_dir, "07-appearance-active.png", screenshots)
                record(
                    "ui_appearance_ascii_prism_mascot_active",
                    bool(
                        applied_via_ui
                        and active_obs.get("apiOk")
                        and active_obs.get("theme") == "cathorizon-obsidian"
                        and active_obs.get("asciiEnabled")
                        and active_obs.get("prismEnabled")
                        and active_obs.get("mascotEnabled")
                        and active_obs.get("mascotPrimary") == "cat"
                        and active_obs.get("hasCanvas")
                    ),
                    active_obs,
                )

                if current_ui:
                    import importlib.util
                    helper_path = Path(__file__).with_name("test_current_integration_ui.py")
                    spec = importlib.util.spec_from_file_location("current_ui_contracts", helper_path)
                    helper = importlib.util.module_from_spec(spec)
                    spec.loader.exec_module(helper)
                    helper.run_current_controls(page, client, origin, screenshots_dir, screenshots, record,
                                                _save_shot, workspace)

                # Reset back to CatHorizon default
                reset_ok = page.evaluate(
                    """async () => {
                        const resp = await fetch('/_larpcode/studio/state', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ reset: true }),
                        });
                        return resp.ok;
                    }"""
                )
                page.reload(wait_until="domcontentloaded")
                page.wait_for_function(
                    "() => !!document.querySelector('#root') && document.querySelector('#root').children.length > 0",
                    timeout=30000,
                )
                page.wait_for_timeout(600)
                reset_obs = page.evaluate(
                    """async () => {
                        const resp = await fetch('/_larpcode/studio/state');
                        const raw = await resp.json();
                        const st = raw.state ?? raw;
                        return {
                            apiOk: resp.ok,
                            theme: st.theme,
                            dataChTheme: document.documentElement.getAttribute('data-ch-theme'),
                            asciiEnabled: st.ascii?.enabled === true,
                            prismEnabled: st.prism?.enabled === true,
                            mascotEnabled: st.mascot?.enabled === true,
                            mascotPrimary: st.mascot?.primary,
                        };
                    }"""
                )
                _save_shot(page, screenshots_dir, "08-appearance-reset.png", screenshots)
                record(
                    "ui_appearance_reset_default",
                    bool(
                        reset_ok
                        and reset_obs.get("apiOk")
                        and reset_obs.get("theme") == "default"
                        and reset_obs.get("asciiEnabled") is False
                        and reset_obs.get("prismEnabled") is False
                        and reset_obs.get("mascotEnabled") is False
                        and reset_obs.get("mascotPrimary") == "cat"
                    ),
                    reset_obs,
                )

            record(
                "ui_zero_page_errors",
                len(page_errors) == 0,
                {"page_errors": page_errors[:20], "console_errors_count": len(console_errors)},
            )
        finally:
            browser.close()

    return {
        "page_errors": page_errors,
        "console_errors": console_errors[:20],
        "blocked_external_requests": blocked_external[:20],
        "screenshots": screenshots,
    }


def redact_text(text: str, sensitive: set[str]) -> str:
    for secret in sorted(sensitive, key=len, reverse=True):
        if secret:
            text = text.replace(secret, "[REDACTED]")
    text = re.sub(r"(?im)\b(?:Authorization|Cookie|Set-Cookie):[^\r\n]*", "[REDACTED HEADER]", text)
    return re.sub(r"/auth/connect/[a-zA-Z0-9_-]+", "/auth/connect/[REDACTED]", text)


def run_harness(args: argparse.Namespace) -> dict:
    engine = args.engine.resolve()
    if not engine.is_file():
        raise FileNotFoundError(f"Engine binary not found: {engine}")
    digest = sha256_file(engine)
    if digest == REFERENCE_SHA256:
        raise ValueError("Refusing to execute the reference recovered executable.")
    if args.engine_sha256 and digest != args.engine_sha256.lower():
        raise ValueError(f"Engine SHA-256 mismatch: expected {args.engine_sha256.lower()}, got {digest}")

    temp_root = Path(tempfile.mkdtemp(prefix="cathorizon-studio-020-"))
    profile_root = temp_root / "profile"
    profile_root.mkdir()
    password = secrets.token_urlsafe(32)
    sensitive: set[str] = {password}

    used_ports = {4199, 8787}
    server_port = reserve_loopback_port(used_ports)
    gateway_port = reserve_loopback_port(used_ports)
    origin = f"http://127.0.0.1:{server_port}"

    report: dict = {
        "schema_version": 1,
        "tool": "tools/check_studio_020.py",
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "engine": str(engine),
        "engine_sha256": digest,
        "origin": origin,
        "gateway_port": gateway_port,
        "isolated_profile": True,
        "skip_ui": bool(args.skip_ui),
        "success": False,
        "checks": [],
    }

    def record(name: str, passed: bool, detail: dict | None = None) -> None:
        entry = {"check": name, "passed": bool(passed)}
        if detail is not None:
            entry["detail"] = detail
        report["checks"].append(entry)

    env = build_isolated_env(profile_root, password)
    client = LoopbackClient(origin, password, sensitive)
    sensitive.add(client.auth_header)

    stdout_path = temp_root / "engine-stdout.log"
    stderr_path = temp_root / "engine-stderr.log"
    process: subprocess.Popen | None = None

    try:
        with stdout_path.open("wb") as out_fp, stderr_path.open("wb") as err_fp:
            process = subprocess.Popen(
                [str(engine), "serve", "--hostname", "127.0.0.1", "--port", str(server_port)],
                cwd=profile_root,
                env=env,
                stdin=subprocess.DEVNULL,
                stdout=out_fp,
                stderr=err_fp,
                creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
            )

            deadline = time.monotonic() + args.timeout
            ready = False
            last_err = "No response yet."
            while time.monotonic() < deadline:
                if process.poll() is not None:
                    raise RuntimeError(f"Engine exited prematurely with code {process.returncode}")
                try:
                    code, _, info = client.json_req("/api/info", timeout=3.0)
                    if code == 200 and isinstance(info, dict) and info.get("pid") == process.pid:
                        report["version"] = info.get("version")
                        ready = True
                        break
                    last_err = f"HTTP {code}"
                except (OSError, urllib.error.URLError) as exc:
                    last_err = type(exc).__name__
                time.sleep(0.2)

            record("engine_readiness_own_pid", ready, {"pid": process.pid, "version": report.get("version"), "last_error": None if ready else last_err})
            if not ready:
                raise TimeoutError(f"Engine did not become ready within {args.timeout}s: {last_err}")

            run_http_contracts(client, temp_root, gateway_port, process.pid, sensitive, record)

            if not args.skip_ui:
                report["ui"] = run_playwright_ui(
                    client,
                    origin,
                    args.screenshots_dir.resolve() if args.screenshots_dir else None,
                    sensitive,
                    record,
                    current_ui=bool(getattr(args, "check_current_ui", False)),
                    workspace=temp_root / "ui-workspace",
                )
    except Exception as exc:
        report["error"] = redact_text(f"{type(exc).__name__}: {exc}", sensitive)
    finally:
        if process is not None:
            cleanup = stop_owned_process(process)
            report["cleanup"] = cleanup
            record(
                "owned_engine_stopped_cleanly",
                bool(cleanup.get("exited") and cleanup.get("tree_termination_confirmed")),
                cleanup,
            )
        if not args.keep_temp:
            shutil.rmtree(temp_root, ignore_errors=True)
        else:
            for log_file in (stdout_path, stderr_path):
                if log_file.exists():
                    log_file.write_text(
                        redact_text(log_file.read_text(encoding="utf-8", errors="replace"), sensitive),
                        encoding="utf-8",
                    )
            report["temp_root"] = str(temp_root)

    passed_count = sum(1 for row in report["checks"] if row["passed"])
    failed_names = [row["check"] for row in report["checks"] if not row["passed"]]
    report["summary"] = {
        "total_checks": len(report["checks"]),
        "passed": passed_count,
        "failed": len(failed_names),
        "failed_checks": failed_names,
    }
    report["success"] = len(failed_names) == 0 and "error" not in report

    if args.report is not None:
        out_path = args.report.resolve()
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(
            redact_text(json.dumps(report, ensure_ascii=False, indent=2), sensitive) + "\n",
            encoding="utf-8",
        )
    return report


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", type=Path, required=True, help="Path to compiled CatHorizon opencode-cli.exe / opencode.exe.")
    parser.add_argument("--engine-sha256", help="Optional expected SHA-256 hex digest of the engine binary.")
    parser.add_argument("--report", type=Path, help="Optional output path for the JSON validation report.")
    parser.add_argument("--screenshots-dir", type=Path, help="Optional directory to save Playwright UI screenshots.")
    parser.add_argument("--skip-ui", action="store_true", help="Run HTTP contract checks only and skip Playwright UI tests.")
    parser.add_argument("--check-current-ui", action="store_true", help="Also interact with current dog/cat and prompt controls in the disposable profile; requires a final compiled engine.")
    parser.add_argument("--timeout", type=float, default=90.0, help="Engine readiness timeout in seconds (default: 90).")
    parser.add_argument("--keep-temp", action="store_true", help="Keep isolated temp profile and redacted engine logs for debugging.")
    args = parser.parse_args(argv)

    try:
        report = run_harness(args)
    except Exception as exc:
        print(json.dumps({"success": False, "error": f"{type(exc).__name__}: {exc}"}, ensure_ascii=False))
        return 1

    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report["success"] else 1


if __name__ == "__main__":
    sys.dont_write_bytecode = True
    raise SystemExit(main())
