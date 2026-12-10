#!/usr/bin/env python3
"""Bounded CatHorizon 0.5.0 Infinite/keyless verification.

Modes:
  --prepare-only       static contract/freeze report; starts nothing.
  --mode inference     one real, non-empty keyless model turn.
  --mode rotation-fixture
                       local 429 -> 200 fixture through the product. WARP
                       rotation is allowed only with --allow-real-egress.

The runtime modes require an explicitly hashed compiled engine, a disposable
profile, and an explicit opt-in. They never read the operator's JSONC, forward
private credentials, or use a fallback model. Rotation evidence is metadata
only: fixture response and upstream/model inference are separate claims.
"""
from __future__ import annotations

import argparse
import base64
import codecs
from contextlib import ExitStack, contextmanager
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
import hashlib
import http.client
import http.cookiejar
import io
import ipaddress
import json
import math
import os
from pathlib import Path
import re
import secrets
import shutil
import socket
import ssl
import stat
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any
import urllib.error
import urllib.parse
import urllib.request
import unittest
from unittest import mock


ROOT = Path(__file__).resolve().parents[1]
TEMP_PARENT = Path(r"C:\Users\Drakksz\AppData\Local\Temp\opencode")
MAX_BODY = 16 * 1024 * 1024
MAX_REQUESTS = 4
TRACE_URL = "https://www.cloudflare.com/cdn-cgi/trace"
WARP_PROXY = "http://127.0.0.1:40000"
OVH_BASE_URL = "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1"
REFERENCE_HASHES = {
    "e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503",
    "921f0d373b7ddcefd7d4ee5d6da7d339d48e75be36998174368fc0fa90d718d6",
}
INFINITE_PROVIDERS = (
    "opencode",
    "pollinations",
    "beaverai",
    "ovhcloud",
    "kilo-free",
    "vireonix",
    "jarvisclaw",
    "apisfreellm",
    "miklium",
)
KEYLESS_MODELS = {
    "ovhcloud/DeepSeek-V4.1-Flash-1017": {
        "provider": "ovhcloud",
        "model": "DeepSeek-V4.1-Flash-1017",
        "name": "DeepSeek V4.1 Flash",
        "base_url": OVH_BASE_URL,
        "context": 200_000,
        "output": 16_384,
    },
    "ovhcloud/gpt-oss-20b": {
        "provider": "ovhcloud", "model": "gpt-oss-20b", "name": "GPT-OSS 20B",
        "base_url": OVH_BASE_URL, "context": 128_000, "output": 16_384,
    },
    "ovhcloud/Qwen3.5-9B": {
        "provider": "ovhcloud", "model": "Qwen3.5-9B", "name": "Qwen 3.5 9B",
        "base_url": OVH_BASE_URL, "context": 128_000, "output": 8_192,
    },
}
AUDIT_FILES = (
    "source/packages/core/src/cathorizon-infinite.ts",
    "source/packages/core/src/larpcode-egress.ts",
    "source/packages/core/src/plugin/larpcode-auto-rotate.ts",
    "source/packages/core/src/plugin/provider/larpcode-keyless.ts",
    "source/packages/core/src/plugin/provider.ts",
    "source/packages/core/src/plugin/internal.ts",
    "source/packages/util/src/larpcode-account-renewal.ts",
    "source/packages/util/src/larpcode-egress.ts",
    "source/packages/util/src/larpcode-impersonate-fetch.ts",
    "source/packages/util/src/larpcode-settings.ts",
    "source/packages/util/src/larpcode-warp.ts",
    "source/packages/protocol/src/groups/generate.ts",
    "source/packages/protocol/src/groups/session.ts",
    "source/packages/schema/src/model.ts",
)
REQUIRED_STATIC_CONTRACTS = (
    "infinite_provider_ids_exact",
    "auto_rotate_checks_setting",
    "auto_rotate_predefined_model_gate",
    "keyless_ovh_model_present",
    "warp_requires_connected",
    "warp_util_returns_verified_block",
    "warp_trace_requires_on_or_plus",
    "warp_util_has_no_recycle_fallback",
    "auto_rotate_requires_ip_quota_signature",
    "egress_provider_ids_exact",
    "stats_route_is_global_experimental",
    "stats_route_is_not_session_scoped",
)
BENIGN_PROMPT = (
    "Responda com uma frase curta e benigna confirmando que esta verificação local "
    "recebeu o pedido. Não use ferramentas, arquivos, comandos ou rede adicional."
)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def redacted_error(error: BaseException) -> str:
    return f"{type(error).__name__}: {str(error)[:300]}"


def parse_model(value: str) -> tuple[str, str]:
    if value not in KEYLESS_MODELS:
        allowed = ", ".join(sorted(KEYLESS_MODELS))
        raise ValueError(f"--model must be one of the pinned keyless models: {allowed}")
    provider, model = value.split("/", 1)
    return provider, model


def model_identity(value: Any) -> tuple[str, str] | None:
    """Browser wire uses provider.id; source/current SDK inputs may use providerID."""
    if not isinstance(value, dict) or not isinstance(value.get("id"), str):
        return None
    nested = value.get("provider")
    provider = nested.get("id") if isinstance(nested, dict) else None
    flat = value.get("providerID")
    if provider is not None and flat is not None and provider != flat:
        return None
    selected = provider if provider is not None else flat
    return (selected, value["id"]) if isinstance(selected, str) and selected else None


def input_model_ref(provider: str, model: str) -> dict[str, Any]:
    # Match the source codec for POST; response decoding always accepts provider.id.
    schema = (ROOT / "source/packages/schema/src/model.ts").read_text(encoding="utf-8")
    ref = re.search(r"export const Ref = Schema\.Struct\(\{(.*?)\}\)", schema, re.S)
    if ref and re.search(r"\bproviderID\s*:", ref[1]):
        return {"providerID": provider, "id": model}
    if ref and re.search(r"\bprovider\s*:", ref[1]):
        return {"provider": {"id": provider}, "id": model}
    raise ValueError("Model.Ref input codec is unknown; no session was created")


def audit_sources() -> dict[str, Any]:
    files: dict[str, Any] = {}
    missing: list[str] = []
    for relative in AUDIT_FILES:
        path = ROOT / relative
        if not path.is_file():
            missing.append(relative)
            continue
        files[relative] = {"bytes": path.stat().st_size, "sha256": sha256_file(path)}
    return {"files": files, "missing": missing}


def static_contract_failures(contract: dict[str, Any], source_hashes: dict[str, Any]) -> list[str]:
    failures = [f"missing source file: {path}" for path in source_hashes.get("missing", [])]
    failures.extend(name for name in REQUIRED_STATIC_CONTRACTS if contract.get(name) is not True)
    if contract.get("infinite_provider_count") != len(INFINITE_PROVIDERS):
        failures.append(
            f"Infinite provider count mismatch: expected {len(INFINITE_PROVIDERS)}, "
            f"got {contract.get('infinite_provider_count')}"
        )
    if tuple(INFINITE_PROVIDERS) != tuple(dict.fromkeys(INFINITE_PROVIDERS)):
        failures.append("Infinite provider list contains duplicate identities")
    return failures


def write_json_exclusive(path: Path, value: dict[str, Any]) -> None:
    """Write one new evidence file; never replace an existing report."""
    path = Path(path)
    if path.exists() or path.is_symlink():
        raise FileExistsError(f"Output already exists; choose a new evidence path: {path}")
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(value, stream, ensure_ascii=False, indent=2)
        stream.write("\n")


def require_new_output(path: Path) -> None:
    path = Path(path)
    if path.exists() or path.is_symlink():
        raise FileExistsError(f"Output already exists; choose a new evidence path: {path}")
    path.parent.mkdir(parents=True, exist_ok=True)


def strict_source_contract() -> dict[str, Any]:
    def read(relative: str) -> str:
        try:
            return (ROOT / relative).read_text(encoding="utf-8")
        except (OSError, UnicodeError):
            return ""
    infinite = read("source/packages/core/src/cathorizon-infinite.ts")
    auto_rotate = read("source/packages/core/src/plugin/larpcode-auto-rotate.ts")
    keyless = read("source/packages/core/src/plugin/provider/larpcode-keyless.ts")
    warp = read("source/packages/util/src/larpcode-warp.ts")
    egress = read("source/packages/util/src/larpcode-egress.ts")
    stats = read("source/packages/protocol/src/groups/session.ts")
    declaration = re.search(r"predefinedProviderIDs\b[^=]*=\s*new Set(?:<[^>]+>)?\(\s*\[(.*?)\]", infinite, re.S)
    ids = re.findall(r'["\']([^"\']+)["\']', declaration[1]) if declaration else []
    verified_trace = re.search(r"export function verifiedWarpTraceIp[^\n]*\{\n(.*?)\n\}", warp, re.S)
    fresh_block = re.search(r"export function freshEgressBlock[^\n]*\{\n(.*?)\n\}", egress, re.S)
    rotate_block = re.search(r"export async function rotateEgress\(\)[^{]*\{\n(.*?)\n\}", egress, re.S)
    verified_body = verified_trace[1] if verified_trace else ""
    fresh_body = fresh_block[1] if fresh_block else ""
    rotate_body = rotate_block[1] if rotate_block else ""
    egress_declaration = re.search(r"const infiniteProviders = new Set\(\[(.*?)\]", egress, re.S)
    egress_ids = re.findall(r'["\']([^"\']+)["\']', egress_declaration[1]) if egress_declaration else []
    return {
        "infinite_provider_ids_exact": tuple(ids) == INFINITE_PROVIDERS,
        "infinite_provider_count": len(ids),
        "auto_rotate_checks_setting": "if (!settings.autoRotate) return" in auto_rotate,
        "auto_rotate_predefined_model_gate": "isInfiniteProviderID(event.model.providerID)" in auto_rotate and "isAutoRotateEligible(event.model.providerID, model)" in auto_rotate and "isInfiniteEgressModel(providerID, model)" in auto_rotate,
        "auto_rotate_requires_ip_quota_signature": "isIpWideEgressError(status, body)" in auto_rotate and bool(re.search(r"export function isIpWideEgressError\b", egress)),
        "egress_provider_ids_exact": tuple(egress_ids) == INFINITE_PROVIDERS,
        "keyless_ovh_model_present": OVH_BASE_URL in keyless and all(f'id: "{target["model"]}"' in keyless for target in KEYLESS_MODELS.values()),
        "warp_requires_connected": 'initial.state !== "connected"' in warp,
        "warp_trace_requires_on_or_plus": bool(verified_body) and all(token in verified_body for token in ('trace.warp !== "on"', 'trace.warp !== "plus"', "!trace.ok", "trace.leak", "return null")),
        "warp_util_returns_verified_block": bool(fresh_body) and all(token in fresh_body for token in ("before === after", "previous === next", "spent.has(next)", "return next")) and "freshEgressBlock(outcome.ip_before, outcome.ip_after, spentBlocks)" in egress,
        "warp_util_has_no_recycle_fallback": bool(rotate_body) and 'outcome.status === "rotated"' in rotate_body and ": undefined" in rotate_body and "recycl" not in rotate_body.lower(),
        "stats_route_is_global_experimental": '"/api/experimental/session/stats"' in stats,
        "stats_route_is_not_session_scoped": '"/api/session/:sessionID/stats"' not in stats,
    }


def source_report(version: str, model: str, tool_hash: str | None) -> dict[str, Any]:
    provider, model_id = parse_model(model)
    contract = strict_source_contract()
    source_hashes = audit_sources()
    return {
        "schema_version": 1,
        "version": version,
        "status": "prepared_not_executed",
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "tool": {"path": "tools/check_050_infinite.py", "sha256": tool_hash},
        "scope": {
            "build_started": False,
            "engine_started": False,
            "installation_started": False,
            "remote_inference_started": False,
            "warp_or_tor_started": False,
            "operator_jsonc_read": False,
            "private_credentials_read": False,
            "fallback_model_allowed": False,
        },
        "model": {
            "ref": model,
            "provider": provider,
            "id": model_id,
            "keyless": True,
            "cost_claim": "not claimed; runtime must report provider response and non-empty assistant message",
            "expected_base_url": KEYLESS_MODELS[model]["base_url"],
        },
        "infinite_providers_exact": list(INFINITE_PROVIDERS),
        "source_contract": contract,
        "source_contract_failures": static_contract_failures(contract, source_hashes),
        "source_hashes": source_hashes,
        "proofs": {
            "inference": {
                "claim": "pinned OVH HTTPS via WarpProxy; exact request/frame model; upstream text hash equals completed session text hash",
                "health_or_http_200_is_insufficient": True,
                "fallback_forbidden": True,
            },
            "rotation_fixture": {
                "claim": "local fixture 429 quota signature then 200 through product; not upstream inference",
                "upstream_inference_claim": False,
                "real_ip_change_claim": "same HTTPS trace via WarpProxy before/after fixture, changed IP/block hashes, warp on|plus and post Connected/healthy",
                "require_real_egress_opt_in": True,
            },
        },
        "official_stats_route": "/api/experimental/session/stats",
        "commands": {
            "syntax": "py -3.13 -B -m py_compile tools/check_050_infinite.py",
            "inference_template": f"py -3.13 -B tools/check_050_infinite.py --mode inference --engine <ENGINE> --sha256 <SHA256> --version 0.5.0 --model {model} --output <NEW_REPORT.json> --allow-remote-inference --require-warp-status --warp-cli <WARP_CLI> --require-warp-proxy 127.0.0.1:40000 --require-masque",
            "rotation_fixture_template": f"py -3.13 -B tools/check_050_infinite.py --mode rotation-fixture --engine <ENGINE> --sha256 <SHA256> --version 0.5.0 --model {model} --output <NEW_REPORT.json> --allow-real-egress --require-warp-status --warp-cli <WARP_CLI> --require-warp-proxy 127.0.0.1:40000 --require-masque --require-ip-change",
        },
        "limits": [
            "This prepared report does not prove a compiled engine, installation, provider inference, WARP status, proxy status, MASQUE, or IP change.",
            "The rotation fixture is not upstream model inference; its 429/200 responses are local test evidence.",
            "A real inference pass must retain only redacted metadata and the response hash, never response bodies or credentials.",
            "Inference uses the configured OVH provider with keyless rescue hooks disabled to exclude sibling/provider fallback; it does not certify default rescue behavior.",
            "Each --model selection is a separate explicit test with one primary inference request; no automatic model substitution is allowed.",
        ],
    }


class QuotaFixture:
    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.requests: list[dict[str, Any]] = []
        self.responses: list[dict[str, Any]] = []

    def record(self, body: bytes, payload: Any) -> int:
        with self.lock:
            primary = contains_prompt(payload)
            attempt = sum(bool(row.get("primary_prompt")) for row in self.requests) + int(primary)
            self.requests.append({
                "request_index": len(self.requests) + 1,
                "path": "local-fixture",
                "body_bytes": len(body),
                "body_sha256": sha256_bytes(body),
                "model_present": isinstance(payload, dict) and isinstance(payload.get("model"), str),
                "model": payload.get("model") if isinstance(payload, dict) else None,
                "primary_prompt": primary,
                "status": 429 if primary and attempt == 1 else 200,
                "observed_at_utc": datetime.now(timezone.utc).isoformat(),
            })
            return attempt

    def add_response(self, row: dict[str, Any]) -> None:
        with self.lock:
            self.responses.append(row)


def contains_prompt(payload: Any) -> bool:
    if isinstance(payload, str):
        return BENIGN_PROMPT in payload
    if isinstance(payload, list):
        return any(contains_prompt(value) for value in payload)
    if isinstance(payload, dict):
        return any(contains_prompt(value) for value in payload.values())
    return False


def proxy_address(proxy_url: str) -> tuple[str, int]:
    parsed = urllib.parse.urlsplit(proxy_url)
    if (parsed.scheme != "http" or parsed.hostname != "127.0.0.1" or parsed.port != 40000
            or parsed.username or parsed.password or parsed.path not in {"", "/"}
            or parsed.query or parsed.fragment):
        raise ValueError("Only the explicit WarpProxy http://127.0.0.1:40000 is allowed")
    return parsed.hostname, parsed.port


@contextmanager
def pinned_https(url: str, proxy_url: str, method: str, body: bytes | None, timeout: float):
    """TLS-verify a fixed host after CONNECT; never inherit proxy settings or follow redirects."""
    parsed = urllib.parse.urlsplit(url)
    inference_url = OVH_BASE_URL + "/chat/completions"
    allowed = (method == "GET" and url == TRACE_URL) or (method == "POST" and url == inference_url)
    if not allowed or parsed.scheme != "https" or not parsed.hostname or parsed.query or parsed.fragment:
        raise ValueError("HTTPS relay target is not pinned")
    host, port = proxy_address(proxy_url)
    connection = http.client.HTTPSConnection(host, port, timeout=timeout, context=ssl.create_default_context())
    connection.set_tunnel(parsed.hostname, 443)
    try:
        headers = {"Accept": "text/event-stream" if method == "POST" else "text/plain", "Cache-Control": "no-cache"}
        if method == "POST":
            headers["Content-Type"] = "application/json"
        connection.request(method, parsed.path, body=body, headers=headers)
        with connection.getresponse() as response:
            yield response
    finally:
        connection.close()


def trace_observation(proxy_url: str, expected_family: int | None = None) -> dict[str, Any]:
    """Read Cloudflare trace through WARP; never return/store the clear IP."""
    try:
        with pinned_https(TRACE_URL, proxy_url, "GET", None, 8) as response:
            if response.status != 200:
                raise RuntimeError(f"WARP trace HTTP {response.status}")
            raw = response.read(64 * 1024 + 1)
            if len(raw) > 64 * 1024:
                raise RuntimeError("WARP trace exceeded its size cap")
        result = trace_metadata(raw, proxy_url)
        if expected_family is not None and result["address_family"] != expected_family:
            result.update(verified_warp_exit=False, family_changed=True)
        return result
    except Exception as error:
        return {"http_status": None, "warp": "unknown", "verified_warp_exit": False,
                "ip_sha256": None, "block_sha256": None, "ip_retained": False,
                "endpoint": TRACE_URL, "address_family": None,
                "error_class": type(error).__name__}


def trace_metadata(raw: bytes, proxy_url: str = WARP_PROXY) -> dict[str, Any]:
    fields: dict[str, str] = {}
    for line in raw.decode("utf-8", errors="strict").splitlines():
        key, separator, value = line.partition("=")
        if separator and key in {"ip", "warp", "colo"}:
            if key in fields:
                raise ValueError("Duplicate trace identity field")
            fields[key] = value.strip()
    address = ipaddress.ip_address(fields.get("ip", ""))
    warp = fields.get("warp", "").lower()
    network = ipaddress.ip_network(f"{address}/{64 if address.version == 6 else 32}", strict=False)
    return {
        "http_status": 200,
        "warp": warp if warp in {"on", "plus", "off", "unknown"} else "unknown",
        "colo_present": bool(fields.get("colo")),
        "ip_sha256": sha256_bytes(address.compressed.encode("ascii")),
        "block_sha256": sha256_bytes(str(network).encode("ascii")),
        "ip_retained": False,
        "verified_warp_exit": warp in {"on", "plus"},
        "via_proxy_origin": urllib.parse.urlsplit(proxy_url).netloc,
        "endpoint": TRACE_URL,
        "address_family": address.version,
    }


def quota_fixture_response(handler: BaseHTTPRequestHandler, fixture: QuotaFixture, body: bytes, payload: Any, relay: Any) -> None:
    is_primary = contains_prompt(payload)
    primary_attempts = fixture.record(body, payload)
    if is_primary and primary_attempts == 1:
        response = json.dumps({"error": {"message": "FreeUsageLimitError: free usage limit for this IP address", "type": "FreeUsageLimitError"}}).encode()
        row = {"primary_prompt": True, "request_model": payload.get("model"), "status": 429,
               "provider_host": "fixture.local", "quota_signature_observed": True,
               "response_bytes": len(response), "response_sha256": sha256_bytes(response),
               "private_response_body_retained": False,
               "observed_at_utc": datetime.now(timezone.utc).isoformat()}
        relay.add_response(dict(row))
        fixture.add_response(dict(row))
        handler.send_response(429)
        handler.send_header("Content-Type", "application/json")
        handler.send_header("Content-Length", str(len(response)))
        handler.end_headers()
        handler.wfile.write(response)
        return
    send_sse_response(handler, body, payload, relay, model=relay.expected_model, text="fixture response confirmed")


def send_sse_response(handler: BaseHTTPRequestHandler, request_body: bytes, payload: Any,
                      observer: Any, model: str, text: str) -> None:
    is_primary = contains_prompt(payload)
    event_id = "fixture-event"
    response = (
        f'data: {json.dumps({"id": event_id, "object": "chat.completion.chunk", "model": model, "choices": [{"index": 0, "delta": {"role": "assistant", "content": text}, "finish_reason": None}]})}\n\n'
        f'data: {json.dumps({"id": event_id, "object": "chat.completion.chunk", "model": model, "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}]})}\n\n'
        "data: [DONE]\n\n"
    ).encode("utf-8")
    observed = SSEObservation(observer.expected_model)
    observed.feed(response, final=True)
    row = {
        "primary_prompt": is_primary,
        "request_model": payload.get("model") if isinstance(payload, dict) else None,
        "status": 200,
        "provider_host": "fixture.local",
        **observed.metadata(),
    }
    observer.add_response(row)
    if observer.fixture is not None:
        observer.fixture.add_response(dict(row))
    handler.send_response(200)
    handler.send_header("Content-Type", "text/event-stream")
    handler.send_header("Cache-Control", "no-cache")
    handler.send_header("Content-Length", str(len(response)))
    handler.end_headers()
    handler.wfile.write(response)


RESPONSE_METADATA_FIELDS = (
    "primary_prompt", "request_model", "status", "provider_host", "quota_signature_observed",
    "model_frames", "frame_count", "model_frames_exact", "response_bytes", "response_sha256",
    "text_bytes", "text_sha256", "text_present", "terminal_verified", "private_response_body_retained",
    "observed_at_utc",
)


def response_metadata_matches(relay_rows: list[dict[str, Any]], fixture_rows: list[dict[str, Any]]) -> bool:
    """Compare the two metadata sinks; response_index is owned by the relay only."""
    if len(relay_rows) != len(fixture_rows):
        return False
    for relay_row, fixture_row in zip(relay_rows, fixture_rows):
        if any(relay_row.get(field) != fixture_row.get(field) for field in RESPONSE_METADATA_FIELDS):
            return False
    return True


class SSEObservation:
    """Incremental wire/text hashes; discard text as each SSE event is consumed."""
    def __init__(self, expected_model: str):
        self.expected_model = expected_model
        self.wire_hash = hashlib.sha256()
        self.text_hash = hashlib.sha256()
        self.wire_bytes = 0
        self.text_bytes = 0
        self.frame_count = 0
        self.models: set[str] = set()
        self.model_mismatch = False
        self.text_present = False
        self.finished = False
        self.done = False
        self.pending = ""
        self.event_lines: list[str] = []
        self.event_bytes = 0
        self.decoder = codecs.getincrementaldecoder("utf-8")("strict")

    def feed(self, raw: bytes, final: bool = False) -> None:
        self.wire_bytes += len(raw)
        if self.wire_bytes > MAX_BODY:
            raise ValueError("Pinned SSE response exceeded its byte cap")
        self.wire_hash.update(raw)
        self.pending += self.decoder.decode(raw, final=final)
        while "\n" in self.pending:
            line, self.pending = self.pending.split("\n", 1)
            self.line(line.rstrip("\r"))
        if len(self.pending) > 1024 * 1024:
            raise ValueError("SSE line exceeded its size cap")
        if final:
            if self.pending:
                self.line(self.pending.rstrip("\r"))
                self.pending = ""
            self.event()

    def line(self, line: str) -> None:
        if not line:
            self.event()
        elif line.startswith("data:"):
            self.event_bytes += len(line)
            if self.event_bytes > 1024 * 1024:
                raise ValueError("SSE event exceeded its size cap")
            self.event_lines.append(line[5:].removeprefix(" "))

    def event(self) -> None:
        if not self.event_lines:
            return
        data = "\n".join(self.event_lines)
        self.event_lines.clear()
        self.event_bytes = 0
        if data.strip() == "[DONE]":
            self.done = True
            return
        frame = json.loads(data)
        if not isinstance(frame, dict) or "error" in frame or self.done:
            raise ValueError("Malformed, errored or post-terminal SSE event")
        self.frame_count += 1
        model = frame.get("model")
        if model is not None:
            if not isinstance(model, str) or model != self.expected_model:
                self.model_mismatch = True
            if isinstance(model, str):
                self.models.add(model if re.fullmatch(r"[A-Za-z0-9._:/-]{1,200}", model) else "[unrecognized-model]")
        choices = frame.get("choices", [])
        if not isinstance(choices, list):
            raise ValueError("Malformed SSE choices")
        for choice in choices:
            if not isinstance(choice, dict) or choice.get("index", 0) != 0:
                raise ValueError("Only one model choice is accepted")
            reason = choice.get("finish_reason")
            if reason is not None:
                if reason != "stop":
                    raise ValueError("Model response did not finish normally")
                self.finished = True
            delta = choice.get("delta", {})
            if not isinstance(delta, dict) or delta.get("tool_calls") or delta.get("function_call"):
                raise ValueError("Tool or malformed delta in response")
            content = delta.get("content")
            if content is None:
                continue
            if not isinstance(content, str):
                raise ValueError("Unexpected model text representation")
            encoded = content.encode("utf-8")
            self.text_bytes += len(encoded)
            self.text_hash.update(encoded)
            self.text_present = self.text_present or bool(content.strip())

    def metadata(self) -> dict[str, Any]:
        return {"model_frames": sorted(self.models), "frame_count": self.frame_count,
                "model_frames_exact": bool(self.models) and not self.model_mismatch,
                "response_bytes": self.wire_bytes, "response_sha256": self.wire_hash.hexdigest(),
                "text_bytes": self.text_bytes, "text_sha256": self.text_hash.hexdigest(),
                "text_present": self.text_present, "terminal_verified": self.finished and self.done,
                "private_response_body_retained": False}


class ProductRelay:
    def __init__(self, mode: str, fixture: QuotaFixture | None, proxy_url: str, expected_model: str):
        self.mode = mode
        self.fixture = fixture
        self.proxy_url = proxy_url
        self.expected_model = expected_model
        self.lock = threading.RLock()
        self.requests: list[dict[str, Any]] = []
        self.responses: list[dict[str, Any]] = []
        self.server: ThreadingHTTPServer | None = None
        self.thread: threading.Thread | None = None
        self.rejected: list[str] = []
        self.active_connections: set[socket.socket] = set()
        self.rotation_evidence = False

    @property
    def origin(self) -> str:
        if self.server is None:
            raise RuntimeError("Relay not started")
        return f"http://127.0.0.1:{self.server.server_port}"

    def add_request(self, row: dict[str, Any]) -> None:
        with self.lock:
            row["request_index"] = len(self.requests) + 1
            self.requests.append(row)

    def add_response(self, row: dict[str, Any]) -> None:
        with self.lock:
            row["response_index"] = len(self.responses) + 1
            self.responses.append(row)

    def snapshot(self) -> dict[str, Any]:
        with self.lock:
            return {"requests": [dict(row) for row in self.requests], "responses": [dict(row) for row in self.responses],
                    "rejected": list(self.rejected), "proxy": self.proxy_url, "credentials_forwarded": False}

    def start(self) -> None:
        owner = self

        class Handler(BaseHTTPRequestHandler):
            def setup(self) -> None:
                super().setup()
                self.connection.settimeout(10)
                with owner.lock:
                    owner.active_connections.add(self.connection)

            def finish(self) -> None:
                try:
                    super().finish()
                finally:
                    with owner.lock:
                        owner.active_connections.discard(self.connection)

            def log_message(self, *_: Any) -> None:
                return

            def reject(self, status: int, message: str) -> None:
                with owner.lock:
                    owner.rejected.append(message)
                relay_error(self, status, message)

            def do_POST(self) -> None:  # noqa: N802
                parsed_path = urllib.parse.urlsplit(self.path)
                if (parsed_path.scheme or parsed_path.netloc or parsed_path.path != "/v1/chat/completions"
                        or parsed_path.query or parsed_path.fragment):
                    self.reject(403, "Pinned relay accepts only chat completions")
                    return
                try:
                    size = int(self.headers.get("Content-Length", "0"))
                except ValueError:
                    self.reject(400, "Invalid content length")
                    return
                if not 0 < size <= MAX_BODY:
                    self.reject(413, "Request outside bounded relay size")
                    return
                if self.headers.get("Transfer-Encoding") or self.headers.get("Content-Encoding"):
                    self.reject(400, "Relay requires unencoded request bytes")
                    return
                raw = self.rfile.read(size)
                if len(raw) != size:
                    self.reject(400, "Incomplete request")
                    return
                try:
                    payload = json.loads(raw)
                except ValueError:
                    self.reject(400, "Invalid JSON")
                    return
                request_model = payload.get("model") if isinstance(payload, dict) else None
                if request_model != owner.expected_model or not isinstance(request_model, str):
                    self.reject(403, "Pinned relay rejects model changes and sibling fallback")
                    return
                if payload.get("stream") is not True:
                    self.reject(400, "Relay requires the product streaming path")
                    return
                primary = contains_prompt(payload)
                with owner.lock:
                    if len(owner.requests) >= MAX_REQUESTS:
                        self.reject(429, "Relay request budget exceeded")
                        return
                    primary_index = sum(1 for row in owner.requests if row.get("primary_prompt")) + (1 if primary else 0)
                    if not primary or primary_index > (1 if owner.mode == "inference" else 2):
                        self.reject(403, "Primary request budget exceeded or auxiliary call refused")
                        return
                    if owner.mode == "rotation-fixture" and primary_index > 1 and not owner.rotation_evidence:
                        self.reject(409, "Explicit fixture retry is blocked until product rotation evidence is verified")
                        return
                    owner.add_request({
                        "path": parsed_path.path,
                        "provider_host": "oai.endpoints.kepler.ai.cloud.ovh.net" if owner.mode == "inference" else "127.0.0.1",
                        "model": request_model,
                        "primary_prompt": primary,
                        "request_bytes": size,
                        "request_sha256": sha256_bytes(raw),
                        "primary_attempt": primary_index,
                        "private_request_body_retained": False,
                    })
                if owner.mode == "rotation-fixture":
                    assert owner.fixture is not None
                    quota_fixture_response(self, owner.fixture, raw, payload, owner)
                    return
                forward_to_ovh(self, owner, raw, primary)

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.server.daemon_threads = True
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def shutdown(self) -> None:
        if self.server is not None:
            self.server.shutdown()
            with self.lock:
                connections = list(self.active_connections)
            for connection in connections:
                try:
                    connection.shutdown(socket.SHUT_RDWR)
                except OSError:
                    pass
            self.server.server_close()
        if self.thread is not None:
            self.thread.join(timeout=3)


def retry_after_metadata(value: str | None, now: datetime | None = None) -> dict[str, Any]:
    """Retain only a parsed delay/date; never persist an arbitrary header value."""
    result: dict[str, Any] = {"present": value is not None, "format": "absent" if value is None else "invalid",
                              "delay_seconds": None, "at_utc": None}
    if not isinstance(value, str) or len(value) > 64 or "\r" in value or "\n" in value:
        return result
    value = value.strip()
    if re.fullmatch(r"[0-9]{1,9}", value):
        result.update(format="delay-seconds", delay_seconds=int(value))
    elif re.fullmatch(r"[A-Z][a-z]{2}, [0-9]{2} [A-Z][a-z]{2} [0-9]{4} [0-9]{2}:[0-9]{2}:[0-9]{2} GMT", value):
        try:
            stamp = parsedate_to_datetime(value).astimezone(timezone.utc)
            delay = max(0, math.ceil((stamp - (now or datetime.now(timezone.utc))).total_seconds()))
        except (TypeError, ValueError, OverflowError):
            return result
        result.update(format="http-date", delay_seconds=delay, at_utc=stamp.isoformat())
    return result


def http_error_class(status: int) -> str | None:
    """Classify the status only; no error body is read or interpreted."""
    if status == 200:
        return None
    known = {400: "bad_request", 401: "authentication_failed", 403: "forbidden",
             404: "model_or_endpoint_not_found", 408: "request_timeout", 413: "payload_too_large",
             429: "rate_limited", 502: "upstream_unavailable", 503: "upstream_unavailable",
             504: "upstream_timeout"}
    return known.get(status, "redirect_refused" if 300 <= status < 400 else
                     "upstream_server_error" if 500 <= status < 600 else "unexpected_http_status")


def transport_error_class(error: Exception) -> str:
    for kind in (ssl.SSLCertVerificationError, ssl.SSLError, TimeoutError, ConnectionError,
                 http.client.HTTPException, OSError, ValueError):
        if isinstance(error, kind):
            return kind.__name__
    return "UnexpectedTransportError"


def forward_to_ovh(handler: BaseHTTPRequestHandler, relay: ProductRelay, raw: bytes, primary: bool) -> None:
    target = KEYLESS_MODELS[f"ovhcloud/{relay.expected_model}"]
    url = target["base_url"].rstrip("/") + "/chat/completions"
    metadata: dict[str, Any] = {"primary_prompt": primary, "request_model": target["model"],
                                "status": None, "provider_host": urllib.parse.urlsplit(url).hostname,
                                "tls_verified": False, "via_warp_proxy": True}
    sent_headers = False
    observer = SSEObservation(relay.expected_model)
    try:
        # Forward the exact configured product payload; incoming headers/credentials are discarded.
        with pinned_https(url, relay.proxy_url, "POST", raw, 120) as upstream:
            metadata.update(status=upstream.status, tls_verified=True,
                            http_error_class=http_error_class(upstream.status),
                            retry_after=retry_after_metadata(upstream.headers.get("Retry-After")))
            if upstream.status != 200:
                relay_error(handler, upstream.status if 400 <= upstream.status <= 599 else 502,
                            f"Pinned OVH returned HTTP {upstream.status}")
                return
            if "text/event-stream" not in upstream.headers.get("Content-Type", "").lower():
                metadata["error_class"] = "UnexpectedContentType"
                relay_error(handler, 502, "Pinned OVH response was not SSE")
                return
            handler.send_response(200)
            handler.send_header("Content-Type", "text/event-stream")
            handler.send_header("Cache-Control", "no-cache")
            handler.end_headers()
            sent_headers = True
            deadline = time.monotonic() + 120
            while True:
                if time.monotonic() >= deadline:
                    raise TimeoutError("Pinned OVH response deadline exceeded")
                chunk = upstream.read1(65536)
                if not chunk:
                    break
                observer.feed(chunk)
                handler.wfile.write(chunk)
                handler.wfile.flush()
            observer.feed(b"", final=True)
            metadata["stream_forwarded_incrementally"] = True
    except Exception as error:
        metadata["error_class"] = transport_error_class(error)
        if not sent_headers:
            relay_error(handler, 502, "Pinned OVH transport failed")
    finally:
        metadata.update(observer.metadata())
        relay.add_response(metadata)


def relay_error(handler: BaseHTTPRequestHandler, status: int, message: str) -> None:
    body = json.dumps({"error": {"message": message, "type": "pinned_relay_error"}}).encode()
    try:
        handler.send_response(status)
        handler.send_header("Content-Type", "application/json")
        handler.send_header("Content-Length", str(len(body)))
        handler.end_headers()
        handler.wfile.write(body)
    except OSError:
        pass


class LocalAPI:
    def __init__(self, origin: str, password: str, cookie_jar: http.cookiejar.CookieJar) -> None:
        self.origin = origin.rstrip("/")
        self.auth = "Basic " + base64.b64encode(f"opencode:{password}".encode()).decode()
        self.client = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect(), urllib.request.HTTPCookieProcessor(cookie_jar))

    def request(self, path: str, method: str = "GET", data: Any | None = None, timeout: float = 5) -> tuple[int, dict[str, str], Any]:
        url = urllib.parse.urljoin(self.origin + "/", path.lstrip("/"))
        parsed = urllib.parse.urlsplit(url)
        origin = urllib.parse.urlsplit(self.origin)
        if parsed.scheme != "http" or parsed.netloc != origin.netloc or parsed.username or parsed.password:
            raise ValueError("HTTP harness is limited to the owned loopback origin")
        headers = {"Accept": "application/json", "Authorization": self.auth}
        body = None
        if data is not None:
            body = json.dumps(data).encode()
            headers["Content-Type"] = "application/json"
        request = urllib.request.Request(url, method=method, headers=headers, data=body)
        try:
            response = self.client.open(request, timeout=timeout)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            raw = response.read(16 * 1024 * 1024 + 1)
            if len(raw) > 16 * 1024 * 1024:
                raise ValueError("Owned engine response exceeded 16 MiB")
            try:
                parsed_body = json.loads(raw) if raw else None
            except ValueError:
                parsed_body = None
            return response.status, dict(response.headers.items()), parsed_body


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *_: Any) -> None:
        return None


def wait_for_catalog_model(api: LocalAPI, process: Any, workspace: Path,
                           provider: str, model_id: str) -> list[Any]:
    """Allow plugin activation to finish after /api/info, using catalog GETs only."""
    deadline = time.monotonic() + 15.0
    path = "/api/model?" + urllib.parse.urlencode({"location[directory]": str(workspace)})
    while True:
        if process.poll() is not None:
            raise RuntimeError("Owned engine exited while waiting for the product catalog")
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            break
        try:
            status, _, catalog = api.request(path, method="GET", timeout=min(5.0, remaining))
        except (OSError, urllib.error.URLError):
            status, catalog = None, None
        if process.poll() is not None:
            raise RuntimeError("Owned engine exited while waiting for the product catalog")
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            break
        rows = catalog.get("data", []) if isinstance(catalog, dict) else []
        if (status == 200 and isinstance(rows, list)
                and any(model_identity(row) == (provider, model_id) for row in rows)):
            return rows
        time.sleep(min(0.25, remaining))
    raise TimeoutError("Pinned keyless model missing from the product catalog after 15 seconds")


def verify_relay_identity(snapshot: dict[str, Any], text: str, model: str) -> dict[str, Any]:
    """Selected Session identity alone never proves which upstream supplied its text."""
    parse_model(f"ovhcloud/{model}")
    requests, responses = snapshot.get("requests", []), snapshot.get("responses", [])
    if (snapshot.get("rejected") or len(requests) != 1 or len(responses) != 1
            or any(row.get("model") != model for row in requests)):
        raise ValueError("Relay rejected a sibling/fallback or observed unexpected requests")
    request, response = requests[0], responses[0]
    expected_host = urllib.parse.urlsplit(KEYLESS_MODELS[f"ovhcloud/{model}"]["base_url"]).hostname
    if (request.get("provider_host") != expected_host or not request.get("primary_prompt")
            or response.get("provider_host") != expected_host or response.get("request_model") != model
            or response.get("status") != 200 or not response.get("tls_verified")
            or not response.get("via_warp_proxy") or response.get("error_class")
            or not response.get("model_frames_exact") or response.get("model_frames") != [model]
            or not response.get("terminal_verified") or not response.get("text_present")):
        raise ValueError("Pinned OVH response identity/terminal could not be verified")
    raw_text = text.encode("utf-8")
    if not text.strip() or response.get("text_sha256") != sha256_bytes(raw_text) or response.get("text_bytes") != len(raw_text):
        raise ValueError("Completed Session text differs from real upstream text; fallback is refused")
    return {"provider": {"id": "ovhcloud"}, "id": model, "host": expected_host,
            "transport": "HTTPS via WarpProxy", "tls_verified": True,
            "text_matches_session": True, "fallback_observed": False,
            "source": "pinned request host/model + all upstream SSE models + identical text hash"}


def isolated_env(profile: Path, config: dict[str, Any], password: str, allow_rotation: bool) -> dict[str, str]:
    allowed = {"SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT", "SYSTEMDRIVE", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE", "OS"}
    env = {key: value for key, value in os.environ.items() if key.upper() in allowed}
    root = profile.resolve()
    dirs = {
        "HOME": root / "home", "USERPROFILE": root / "home", "APPDATA": root / "appdata",
        "LOCALAPPDATA": root / "localappdata", "TEMP": root / "tmp", "TMP": root / "tmp",
        "XDG_CONFIG_HOME": root / "xdg-config", "XDG_DATA_HOME": root / "xdg-data",
        "XDG_CACHE_HOME": root / "xdg-cache", "XDG_STATE_HOME": root / "xdg-state",
        "OPENCODE_TEST_HOME": root / "home", "CATHORIZON_PROFILE_ROOT": root / "cathorizon-profile",
    }
    for key, path in dirs.items():
        path.mkdir(parents=True, exist_ok=True)
        env[key] = str(path)
    config_dir = dirs["XDG_CONFIG_HOME"] / "opencode"
    config_dir.mkdir(parents=True, exist_ok=True)
    config_file = config_dir / "opencode.json"
    config_file.write_text(json.dumps(config), encoding="utf-8")
    data_dir = dirs["XDG_DATA_HOME"] / "opencode"
    data_dir.mkdir(parents=True, exist_ok=True)
    (data_dir / "larpcode-settings.json").write_text(json.dumps({"autoRotate": allow_rotation, "autoRotateMaxPerHour": 1,
        "egress": "warp", "mode": "normal", "freeFallback": False, "localGatewayEnabled": False}), encoding="utf-8")
    (data_dir / "larpcode-abliterated.json").write_text(json.dumps({"enabled": False, "autoGenerate": False}), encoding="utf-8")
    (data_dir / "gambiarra-prompt-enhancer.json").write_text(json.dumps({"enabled": False}), encoding="utf-8")
    env.update({
        "PATH": str(Path(env.get("SYSTEMROOT", r"C:\Windows")) / "System32"),
        "OPENCODE_CONFIG_DIR": str(config_dir), "OPENCODE_CONFIG": str(config_file),
        "OPENCODE_CONFIG_CONTENT": json.dumps(config), "OPENCODE_PASSWORD": password,
        "OPENCODE_SERVER_PASSWORD": password, "OPENCODE_DB": str(data_dir / "opencode.db"),
        "OPENCODE_DISABLE_MODELS_FETCH": "1", "OPENCODE_DISABLE_AUTOUPDATE": "1",
        "OPENCODE_CONFIG_PROJECT_DISABLE": "1", "OPENCODE_DISABLE_CLAUDE_CODE": "1",
        "OPENCODE_DISABLE_FILEWATCHER": "1", "OPENCODE_DISABLE_FFF": "1",
        "CATHORIZON_IMPORT_OPENCODE": "0", "CATHORIZON_WARP_AUTOSTART": "0",
        "CATHORIZON_LOCAL_PROXY_AUTOSTART": "0", "LARPCODE_AUTO_ROTATE": "1" if allow_rotation else "0",
        "LARPCODE_WARP_ROTATE": "1" if allow_rotation else "0", "LARPCODE_FREE_FALLBACK": "0",
        "LARPCODE_AUTO_ROTATE_MAX_PER_HOUR": "1", "GAMBIARRA_GATEWAY_ENABLED": "0",
        "OPENCODE_DISABLE_EXTERNAL_RULES": "1",
        "LARPCODE_FORCE_TOR": "0", "LARPCODE_CURL_IMPERSONATE": "none",
        "LARPCODE_REQUIRE_PROXY": "0", "LARPCODE_WARP_PROXY": "http://127.0.0.1:40000",
        "LARPCODE_RICH_PRESENCE": "0", "DO_NOT_TRACK": "1", "CI": "1",
        "NO_PROXY": "127.0.0.1,localhost,::1",
    })
    return env


def config_for_model(model_ref: str, base_url: str, mode: str) -> dict[str, Any]:
    provider, model = parse_model(model_ref)
    target = KEYLESS_MODELS[model_ref]
    plugins = ["-larpcode.provider.public-chat-bridge", "-larpcode.provider.web-models", "-gambiarra.provider.beaverai",
               "-opencode.provider.ollama", "-opencode.provider.lmstudio", "-opencode.provider.vllm",
               "-larpcode.spoof.user-agent"]
    # The shared auto-rotate hook remains active in fixture mode. Provider rescue
    # is excluded in both modes so a failure cannot start an external fallback.
    plugins.append("-larpcode.provider.keyless")
    blocked = {"action": "*", "resource": "*", "effect": "deny"}
    return {
        "update": "disable",
        "model": model_ref,
        "plugins": plugins, "instructions": [], "permissions": [blocked],
        "agents": {"title": {"disabled": True}, "build": {"steps": 1, "permissions": [blocked]}},
        "providers": {
            provider: {
                "name": "OVHcloud AI (bounded Infinite check)",
                "package": "@opencode/ai/providers/openai-compatible",
                "settings": {"baseURL": base_url, "apiKey": "", "headerTimeout": 120000, "chunkTimeout": 120000},
                "body": {"stream": True},
                "models": {model: {"name": target["name"], "modelID": model, "disabled": False, "capabilities": {"tools": False, "input": ["text"], "output": ["text"]}, "limit": {"context": target["context"], "output": target["output"]}, "cost": {"input": 0, "output": 0, "cache": {"read": 0, "write": 0}}}},
            }
        },
    }


def check_loopback(host_port: str) -> bool:
    host, raw_port = host_port.rsplit(":", 1)
    with socket.create_connection((host, int(raw_port)), timeout=1.5):
        return True


def warp_preflight(args: argparse.Namespace) -> dict[str, Any]:
    result: dict[str, Any] = {"requested": bool(args.require_warp_status or args.require_warp_proxy or args.require_masque)}
    if args.require_warp_proxy:
        result["warp_proxy"] = args.require_warp_proxy
        result["warp_proxy_open"] = check_loopback(args.require_warp_proxy)
    if args.require_warp_status or args.require_masque:
        if not args.warp_cli:
            raise ValueError("--warp-cli is required with --require-warp-status/--require-masque")
        status = subprocess.run([str(args.warp_cli), "--accept-tos", "status"], capture_output=True, text=True, timeout=15, check=False)
        settings = subprocess.run([str(args.warp_cli), "--accept-tos", "settings"], capture_output=True, text=True, timeout=15, check=False)
        status_text = f"{status.stdout}\n{status.stderr}"
        settings_text = f"{settings.stdout}\n{settings.stderr}"
        result["warp_status_connected"] = status.returncode == 0 and bool(re.search(r"(?:^|\n)\s*(?:Status update:\s*)?Connected\s*$", status_text, re.IGNORECASE | re.MULTILINE))
        result["network_healthy"] = status.returncode == 0 and bool(re.search(r"^\s*Network:\s*healthy\s*$", status_text, re.IGNORECASE | re.MULTILINE))
        result["masque_observed"] = bool(re.search(r"MASQUE", settings_text, re.IGNORECASE))
        result["masque_observed"] = settings.returncode == 0 and result["masque_observed"]
        normalized = re.sub(r"(?m)^\s*\([^\r\n)]*\)\s*", "", settings_text)
        result["warp_proxy_mode_verified"] = settings.returncode == 0 and bool(
            re.search(r"^(?:Service mode|Mode):\s*WarpProxy\s+on\s+port\s+40000\s*$", normalized, re.I | re.M)
            or (re.search(r"^(?:Service mode|Mode):\s*(?:WarpProxy|Proxy)\s*$", normalized, re.I | re.M)
                and re.search(r"^Proxy port:\s*40000\s*$", normalized, re.I | re.M)))
        result["warp_status_exit_code"] = status.returncode
        result["warp_settings_exit_code"] = settings.returncode
    if args.require_warp_status and not result.get("warp_status_connected"):
        raise ValueError("WARP is not Connected according to warp-cli status")
    if args.require_warp_status and not result.get("network_healthy"):
        raise ValueError("WARP Network is not healthy")
    if args.require_masque and not result.get("masque_observed"):
        raise ValueError("MASQUE was not observed in warp-cli settings")
    if args.require_warp_proxy and not result.get("warp_proxy_open"):
        raise ValueError("WarpProxy listener is not accepting TCP connections")
    if args.require_warp_proxy and not result.get("warp_proxy_mode_verified"):
        raise ValueError("WARP settings do not confirm WarpProxy on port 40000")
    return result


def _parse_utc(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return parsed if parsed.tzinfo is not None else None
    except ValueError:
        return None


def diag_evidence(profile: Path, quota_at_utc: str | None = None,
                  replay_at_utc: str | None = None) -> dict[str, Any]:
    path = profile / "xdg-data" / "opencode" / "log" / "larpcode-diag.log"
    evidence: dict[str, Any] = {
        "path_present": False,
        "sha256": None,
        "bytes": 0,
        "routing_diagnostic_observed": False,
        "is_ip_change_proof": False,
        "initial_connected_observed": False,
        "disconnected_observed": False,
        "reconnected_observed": False,
        "post_rotation_state": "unknown",
        "post_rotation_state_verified": False,
        "ip_before_present": False,
        "ip_after_present": False,
        "ip_changed": False,
        "raw_addresses_retained": False,
        "rotation_started_observed": False,
        "rotation_started_after_quota": False,
        "rotation_status_rotated_observed": False,
        "rotation_completed_after_quota": False,
        "rotation_completed_before_replay": False,
        "automatic_hook_signal_observed": False,
        "automatic_hook_signal_after_quota": False,
        "automatic_hook_signal_before_replay": False,
        "automatic_hook_signal_at_utc": None,
        "automatic_rotation_verified": False,
        "rotation_started_at_utc": None,
        "rotation_completed_at_utc": None,
    }
    if not path.is_file():
        return evidence
    text = path.read_text(encoding="utf-8", errors="replace")
    quota_at = _parse_utc(quota_at_utc)
    replay_at = _parse_utc(replay_at_utc)
    status_events = {
        "routing.warp-rotated": "rotated",
        "routing.warp-same-ip": "same_ip",
        "routing.warp-unverified": "unverified",
        "routing.warp-failed": "failed",
        "routing.warp-skipped": "skipped",
    }
    known_events = set(status_events) | {
        "routing.warp-started", "routing.warp-disconnected", "routing.warp-reconnected",
        "routing.account", "routing.egress",
    }
    events: list[tuple[datetime, str]] = []
    for line in text.splitlines():
        match = re.match(r"^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d))\s+(.*)$", line)
        if not match:
            continue
        stamp = _parse_utc(match.group(1))
        if stamp is None:
            continue
        try:
            diagnostic = json.loads(match.group(2))
        except ValueError:
            continue
        event = diagnostic.get("event") if isinstance(diagnostic, dict) else None
        if isinstance(event, str) and event in known_events:
            events.append((stamp, event))
    start_indices = [index for index, (_, event) in enumerate(events) if event == "routing.warp-started"]
    start_index = start_indices[-1] if start_indices else -1
    candidate_start = events[start_index][0] if start_indices else None
    start_at = candidate_start if candidate_start and quota_at and candidate_start > quota_at else None
    terminal_indices = [index for index, (_, event) in enumerate(events) if event in status_events]
    last_terminal_index = terminal_indices[-1] if terminal_indices else -1
    last_post_status = status_events[events[last_terminal_index][1]] if terminal_indices else "unknown"
    complete_at = (events[last_terminal_index][0]
                   if start_at and last_terminal_index > start_index and last_post_status == "rotated"
                   and events[last_terminal_index][0] > start_at else None)
    # Match the same completion and account acknowledgement, retaining their product timestamps.
    account_at = next((stamp for index, (stamp, event) in enumerate(events)
                       if complete_at and index > last_terminal_index and event == "routing.account"
                       and stamp >= complete_at and (replay_at is None or stamp < replay_at)), None)
    account_signal_times = [stamp for stamp, event in events if event == "routing.account"]
    started_after_quota = start_at is not None
    completed_after_quota = bool(complete_at and quota_at and complete_at > quota_at)
    completed_before_replay = bool(complete_at and replay_at and complete_at < replay_at)
    hook_signal_after_quota = bool(account_signal_times and quota_at and any(stamp > quota_at for stamp in account_signal_times))
    hook_signal_before_replay = bool(account_at and replay_at and account_at < replay_at)
    evidence.update(
        path_present=True,
        sha256=sha256_file(path),
        bytes=path.stat().st_size,
        routing_diagnostic_observed=bool(events),
        initial_connected_observed=bool(start_indices),
        disconnected_observed=any(event == "routing.warp-disconnected" for _, event in events),
        reconnected_observed=any(event == "routing.warp-reconnected" for _, event in events),
        post_rotation_state=last_post_status,
        post_rotation_state_verified=bool(complete_at),
        rotation_started_observed=bool(start_indices),
        rotation_started_after_quota=started_after_quota,
        rotation_status_rotated_observed=any(event == "routing.warp-rotated" for _, event in events),
        rotation_completed_after_quota=completed_after_quota,
        rotation_completed_before_replay=completed_before_replay,
        automatic_hook_signal_observed=bool(account_signal_times),
        automatic_hook_signal_after_quota=hook_signal_after_quota,
        automatic_hook_signal_before_replay=hook_signal_before_replay,
        automatic_hook_signal_at_utc=account_at.isoformat() if account_at else None,
        automatic_rotation_verified=bool(started_after_quota and completed_after_quota and account_at
                                         and (replay_at_utc is None or completed_before_replay and hook_signal_before_replay)),
        rotation_started_at_utc=start_at.isoformat() if start_at else None,
        rotation_completed_at_utc=complete_at.isoformat() if complete_at else None,
    )
    return evidence


def verify_rotation(before: dict[str, Any], after: dict[str, Any], post: dict[str, Any],
                    diagnostics: dict[str, Any], replay_at_utc: str | None) -> dict[str, Any]:
    if before.get("endpoint") != TRACE_URL or after.get("endpoint") != TRACE_URL:
        raise ValueError("Trace endpoint changed; rotation is unverified")
    if before.get("address_family") not in {4, 6} or before["address_family"] != after.get("address_family"):
        raise ValueError("Trace address family changed; rotation is unverified")
    if not before.get("verified_warp_exit") or not after.get("verified_warp_exit"):
        raise ValueError("Before/after traces must prove warp on or plus")
    changed = bool(before.get("ip_sha256") and after.get("ip_sha256") and before["ip_sha256"] != after["ip_sha256"])
    block_changed = bool(before.get("block_sha256") and after.get("block_sha256") and before["block_sha256"] != after["block_sha256"])
    if not changed or not block_changed:
        raise ValueError("Same or unverified WARP IP/block after fixture")
    if not all(post.get(key) for key in ("warp_status_connected", "network_healthy", "masque_observed",
                                        "warp_proxy_open", "warp_proxy_mode_verified")):
        raise ValueError("Post-rotation Connected/healthy/MASQUE/WarpProxy is unverified")
    if not diagnostics.get("automatic_rotation_verified"):
        raise ValueError("Product diagnostics do not prove an automatic rotated outcome after the quota refusal")
    if not diagnostics.get("automatic_hook_signal_after_quota"):
        raise ValueError("Product hook signal was not observed after the quota refusal")
    if not replay_at_utc or not diagnostics.get("rotation_completed_before_replay"):
        raise ValueError("Product rotation was not proven complete before the explicit fixture retry")
    if not diagnostics.get("automatic_hook_signal_before_replay"):
        raise ValueError("Product hook signal was not observed before the explicit fixture retry")
    return {"before_trace": before, "after_trace": after, "post_rotation_preflight": post,
            "same_endpoint": True, "same_address_family": True, "ip_changed": changed,
            "block_changed": block_changed, "automatic_rotation_after_quota": True,
            "rotation_completed_before_explicit_retry": True,
            "first_request_failed_preserved": True, "raw_addresses_retained": False}


def response_text(messages: Any) -> tuple[str, dict[str, Any] | None, int]:
    rows = messages.get("data", []) if isinstance(messages, dict) else []
    selected: dict[str, Any] | None = None
    text = ""
    assistants = [row for row in rows if isinstance(row, dict) and row.get("type") == "assistant"] if isinstance(rows, list) else []
    if assistants:
        selected = max(assistants, key=lambda row: row.get("time", {}).get("created", 0))
        parts = selected.get("content", [])
        text = "".join(part["text"] for part in parts if isinstance(part, dict) and part.get("type") == "text" and isinstance(part.get("text"), str))
    return text, selected, len(assistants)


def wait_for_session_turn(api: LocalAPI, process: Any, sid: str, timeout: float,
                          minimum_assistant_count: int = 0) -> tuple[str, dict[str, Any] | None, int]:
    deadline = time.monotonic() + timeout
    quoted_sid = urllib.parse.quote(sid, safe="")
    while time.monotonic() < deadline:
        if process.poll() is not None:
            raise RuntimeError("Owned engine exited during model turn")
        status, _, active = api.request("/api/session/active")
        active_ids = active.get("data", {}) if isinstance(active, dict) else {}
        if status == 200 and sid not in active_ids:
            code, _, messages = api.request(f"/api/session/{quoted_sid}/message?order=asc&limit=100")
            text, assistant, count = response_text(messages)
            if (code == 200 and count > minimum_assistant_count and isinstance(assistant, dict)
                    and assistant.get("time", {}).get("completed") is not None):
                return text, assistant, count
        time.sleep(0.5)
    raise TimeoutError("Owned session did not finish within the bounded timeout")


def start_owned_engine(command: list[str], cwd: Path, env: dict[str, str], temporary: Path, stdout: Any, stderr: Any):
    """Assign a blocked Python wrapper to its Job before it can start the engine."""
    if os.name != "nt":
        raise RuntimeError("Exact owned-engine verification requires Windows")
    from smoke_native import WindowsRun
    job = WindowsRun()
    ready = temporary / "engine-pid"
    wrapper = ("import json,pathlib,subprocess,sys;argv,ready=json.loads(sys.stdin.readline());"
               "child=subprocess.Popen(argv,stdin=subprocess.DEVNULL);pathlib.Path(ready).write_text(str(child.pid));"
               "sys.exit(child.wait())")
    process = None
    try:
        process = subprocess.Popen([sys.executable, "-B", "-c", wrapper], cwd=cwd, env=env,
                                   stdin=subprocess.PIPE, stdout=stdout, stderr=stderr,
                                   creationflags=subprocess.CREATE_NO_WINDOW)
        if not job.kernel.AssignProcessToJobObject(job.job, int(process._handle)):
            raise RuntimeError("Cannot contain the blocked engine wrapper in a Job")
        process.stdin.write((json.dumps([command, str(ready)]) + "\n").encode())
        process.stdin.close()
        return process, job, ready
    except BaseException:
        if process is not None:
            process.kill()
            process.wait(timeout=5)
        job.kernel.CloseHandle(job.job)
        raise


def stop_owned_engine(process: Any, job: Any) -> dict[str, Any]:
    try:
        pids = job.pids()
        if pids and not job.kernel.TerminateJobObject(job.job, 1):
            raise RuntimeError("Unable to terminate private engine Job")
        process.wait(timeout=10)
        deadline = time.monotonic() + 5
        while job.pids() and time.monotonic() < deadline:
            time.sleep(0.05)
        return {"exited": process.poll() is not None, "tree_termination_confirmed": not job.pids(),
                "scope": "private Job assigned before engine creation", "forced_owned_job": bool(pids)}
    finally:
        job.kernel.CloseHandle(job.job)
        job.job = None


def runtime(args: argparse.Namespace) -> dict[str, Any]:
    require_new_output(args.output)
    if not args.engine or not args.sha256 or args.version != "0.5.0" or not re.fullmatch(r"[a-fA-F0-9]{64}", args.sha256):
        raise ValueError("Runtime requires explicit engine, 64-digit SHA-256 and version 0.5.0")
    if not math.isfinite(args.timeout) or not 15 <= args.timeout <= 300:
        raise ValueError("Runtime timeout must be finite and between 15 and 300 seconds")
    engine = args.engine.absolute()
    for entry in (engine, *engine.parents):
        metadata = entry.lstat()
        if stat.S_ISLNK(metadata.st_mode) or getattr(metadata, "st_file_attributes", 0) & 0x400:
            raise ValueError("Engine links/junctions are refused")
    digest = sha256_file(engine)
    expected = args.sha256.lower()
    if digest != expected or digest in REFERENCE_HASHES:
        raise ValueError("Compiled engine SHA-256 differs or a reference executable was supplied")
    provider, model_id = parse_model(args.model)
    if args.mode == "inference" and not args.allow_remote_inference:
        raise ValueError("Inference requires explicit --allow-remote-inference")
    if args.mode == "rotation-fixture" and not args.allow_real_egress:
        raise ValueError("Rotation fixture requires explicit --allow-real-egress")
    contract = strict_source_contract()
    source_hashes = audit_sources()
    failures = static_contract_failures(contract, source_hashes)
    if failures:
        raise ValueError("Static contracts failed: " + "; ".join(failures))
    if not args.warp_cli or not args.require_warp_status or not args.require_masque or args.require_warp_proxy != "127.0.0.1:40000":
        raise ValueError("Runtime requires explicit --warp-cli, --require-warp-status, --require-masque and --require-warp-proxy 127.0.0.1:40000")
    temporary = Path(tempfile.mkdtemp(prefix="cathorizon050-infinite-", dir=TEMP_PARENT))
    profile = temporary / "profile"
    profile.mkdir()
    password = secrets.token_urlsafe(32)
    fixture: QuotaFixture | None = None
    relay: ProductRelay | None = None
    report: dict[str, Any] = {
        "schema_version": 1, "version": args.version, "status": "failed",
        "started_at_utc": datetime.now(timezone.utc).isoformat(),
        "mode": args.mode, "engine_sha256": digest, "engine_path": str(engine),
        "model": args.model, "provider": provider, "model_id": model_id,
        "isolated_profile": True, "operator_jsonc_read": False, "private_credentials_read": False,
        "remote_model_requested": args.mode == "inference", "remote_model_response_verified": False,
        "fallback_model_allowed": False, "checks": [],
        "tool_sha256": sha256_file(Path(__file__)), "source_hashes": source_hashes,
        "limits": ["Configured OVH provider with rescue hooks disabled; this does not certify default rescue behavior.",
                   "Rotation uses a local FreeUsageLimit fixture; no upstream quota is deliberately exhausted.",
                   "Stable/latest, installation and publication are not approved by this report."],
    }
    process = job = None
    files = ExitStack()
    try:
        report["preflight"] = warp_preflight(args)
        before_trace = trace_observation(WARP_PROXY)
        report["before_trace"] = before_trace
        if not before_trace.get("verified_warp_exit"):
            raise ValueError("Preflight HTTPS trace did not prove WARP on|plus")
        fixture = QuotaFixture() if args.mode == "rotation-fixture" else None
        relay = ProductRelay(args.mode, fixture, WARP_PROXY, model_id)
        relay.start()
        config = config_for_model(args.model, relay.origin + "/v1", args.mode)
        env = isolated_env(profile, config, password, args.mode == "rotation-fixture")
        env["LARPCODE_WARP_CLI"] = str(args.warp_cli.absolute())
        workspace = profile / "workspace"
        workspace.mkdir()
        port = reserve_port()
        origin = f"http://127.0.0.1:{port}"
        api = LocalAPI(origin, password, http.cookiejar.CookieJar())
        stdout = files.enter_context((temporary / "stdout.log").open("wb"))
        stderr = files.enter_context((temporary / "stderr.log").open("wb"))
        from smoke_engine import lock_image
        files.enter_context(lock_image(engine))
        if sha256_file(engine) != expected:
            raise ValueError("Approved engine changed before launch")
        process, job, ready = start_owned_engine([str(engine), "serve", "--hostname", "127.0.0.1", "--port", str(port)], workspace, env, temporary, stdout, stderr)
        deadline = time.monotonic() + args.timeout
        info: dict[str, Any] = {}
        engine_pid = None
        while time.monotonic() < deadline:
            if process.poll() is not None:
                raise RuntimeError(f"Engine exited before readiness: {process.returncode}")
            try:
                if ready.is_file():
                    engine_pid = int(ready.read_text(encoding="utf-8"))
                status, _, body = api.request("/api/info", timeout=2)
                if status == 200 and isinstance(body, dict) and body.get("pid") == engine_pid:
                    info = body
                    break
            except (OSError, urllib.error.URLError):
                pass
            time.sleep(0.25)
        if not engine_pid or info.get("pid") != engine_pid or engine_pid not in job.pids() or job.image(engine_pid) != str(engine):
            raise RuntimeError("Readiness PID does not match the owned engine")
        observed_version = str(info.get("version", "")).split("+", 1)[0]
        if observed_version != args.version:
            raise RuntimeError(f"Engine version mismatch: expected {args.version}, got {observed_version}")
        report["engine_version"] = info.get("version")
        report["checks"].append({"name": "authenticated_readiness_own_pid_version", "passed": True})
        unauthenticated = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
        anonymous_request = urllib.request.Request(origin + "/api/info", headers={"Accept": "application/json"})
        try:
            anonymous_response = unauthenticated.open(anonymous_request, timeout=3)
        except urllib.error.HTTPError as error:
            anonymous_response = error
        with anonymous_response:
            anonymous_status = anonymous_response.status
        if anonymous_status != 401:
            raise RuntimeError("Owned engine did not reject unauthenticated API access")
        report["checks"].append({"name": "anonymous_api_rejected", "passed": True})
        rows = wait_for_catalog_model(api, process, workspace, provider, model_id)
        report["checks"].append({"name": "pinned_keyless_model_catalog", "passed": True, "catalog_count": len(rows)})
        session_payload = {"title": "CatHorizon 0.5.0 bounded Infinite check", "agent": "build", "location": {"directory": str(workspace)}, "model": input_model_ref(provider, model_id), "permissions": [{"action": "*", "resource": "*", "effect": "deny"}]}
        status, _, created = api.request("/api/session", "POST", session_payload)
        session = created.get("data") if isinstance(created, dict) else None
        if status != 200 or not isinstance(session, dict) or not isinstance(session.get("id"), str):
            raise RuntimeError(f"Session creation failed: HTTP {status}")
        sid = session["id"]
        if model_identity(session.get("model")) != (provider, model_id):
            raise ValueError("Created Session uses a different model")
        before_prompt_at = time.monotonic()
        status, _, admitted = api.request(f"/api/session/{urllib.parse.quote(sid, safe='')}/prompt", "POST", {"text": BENIGN_PROMPT})
        if status != 200:
            raise RuntimeError(f"Prompt admission failed: HTTP {status}")
        report["checks"].append({"name": "session_prompt_admitted", "passed": True})
        text, assistant, message_count = wait_for_session_turn(api, process, sid, args.timeout)
        explicit_retry_at_utc = None
        if args.mode == "rotation-fixture":
            first_error = bool(assistant and assistant.get("error"))
            first_responses = relay.snapshot()["responses"] if relay else []
            first_quota = next((row for row in first_responses if row.get("status") == 429 and row.get("primary_prompt")), None)
            if not first_error or not first_quota:
                raise RuntimeError("First quota request did not fail in the product session and remain preserved")
            report["first_request"] = {"session_ended_with_error": True, "quota_refusal_observed": True,
                                        "failed_response_preserved": True, "private_error_body_retained": False}
            report["checks"].append({"name": "first_quota_failure_preserved", "passed": True})
            quota_at_utc = first_quota.get("observed_at_utc")
            evidence = None
            rotation_deadline = time.monotonic() + args.timeout
            while time.monotonic() < rotation_deadline:
                candidate = diag_evidence(profile, quota_at_utc)
                if candidate.get("automatic_rotation_verified"):
                    evidence = candidate
                    break
                time.sleep(0.25)
            if evidence is None:
                raise RuntimeError("Product diagnostics did not prove automatic rotation after the fixture quota refusal")
            relay.rotation_evidence = True
            report["product_diagnostics"] = evidence
            report["checks"].append({"name": "automatic_rotation_after_quota_product_diagnostic", "passed": True})
            explicit_retry_at_utc = datetime.now(timezone.utc).isoformat()
            status, _, admitted = api.request(f"/api/session/{urllib.parse.quote(sid, safe='')}/prompt", "POST", {"text": BENIGN_PROMPT})
            if status != 200:
                raise RuntimeError(f"Explicit post-rotation test prompt was not admitted: HTTP {status}")
            report["second_prompt"] = {"explicit_test_prompt": True, "sent_after_verified_rotation": True,
                                       "at_utc": explicit_retry_at_utc}
            text, assistant, message_count = wait_for_session_turn(
                api, process, sid, args.timeout, minimum_assistant_count=message_count)
        if not assistant or assistant.get("error"):
            raise RuntimeError("Session ended without a successful assistant response after the bounded turn")
        if not text.strip() or not isinstance(assistant, dict):
            raise RuntimeError("Product transcript has no non-empty assistant response")
        assistant_model = assistant.get("model") if isinstance(assistant.get("model"), dict) else {}
        exact_identity = model_identity(assistant_model) == (provider, model_id)
        if not exact_identity:
            raise RuntimeError("Assistant response model identity differs; fallback is not accepted")
        if any(part.get("type") == "tool" for part in assistant.get("content", []) if isinstance(part, dict)):
            raise ValueError("Unexpected tool call in bounded text turn")
        report["transport_observations"] = relay.snapshot()
        response_identity = verify_relay_identity(report["transport_observations"], text, model_id) if args.mode == "inference" else {"source": "local fixture", "upstream_inference": False}
        report.update({
            "session_id_retained": False,
            "assistant_message_count": message_count,
            "response_bytes": len(text.encode()),
            "response_sha256": sha256_bytes(text.encode()),
            "response_body_retained": False,
            "assistant_model_identity": {"provider": {"id": provider}, "id": model_id, "exact": True},
            "provider_response_identity": response_identity,
            "remote_model_response_verified": args.mode == "inference",
            "turn_elapsed_seconds": round(time.monotonic() - before_prompt_at, 3),
        })
        report["checks"].extend([
            {"name": "non_empty_assistant_response", "passed": True},
            {"name": "exact_requested_model_identity_no_fallback", "passed": True},
        ])
        if args.mode == "rotation-fixture":
            requests = fixture.requests if fixture else []
            primary_requests = [row for row in requests if row.get("primary_prompt")]
            observations = relay.snapshot()
            primary_responses = [row for row in observations["responses"] if row.get("primary_prompt")]
            fixture_responses = fixture.responses if fixture else []
            second_request_at = primary_requests[1].get("observed_at_utc") if len(primary_requests) > 1 else None
            evidence = diag_evidence(profile, first_quota.get("observed_at_utc"), second_request_at)
            success_responses = [row for row in primary_responses if row.get("status") == 200]
            if (len(primary_requests) != 2 or [row["status"] for row in primary_requests] != [429, 200]
                    or len(primary_responses) != 2 or primary_responses[0].get("status") != 429
                    or not primary_responses[0].get("quota_signature_observed")
                    or len(success_responses) != 1 or not success_responses[0].get("model_frames_exact")
                    or not success_responses[0].get("terminal_verified") or not success_responses[0].get("text_present")
                    or relay.snapshot()["rejected"] or not evidence.get("rotation_completed_before_replay")
                    or not evidence.get("automatic_hook_signal_after_quota")
                    or not evidence.get("automatic_hook_signal_before_replay")
                    or not response_metadata_matches(primary_responses, fixture_responses)):
                raise RuntimeError("Fixture quota, product rotation proof, or explicit post-rotation response is incomplete")
            report["product_diagnostics"] = evidence
            report["fixture"] = {"is_local": True, "request_count": len(requests),
                                  "first_response": "429 IP-wide fixture; first session failure preserved",
                                  "second_response": "200 after explicit test prompt and verified rotation",
                                  "automatic_product_replay_assumed": False,
                                  "request_metadata": requests, "provider_response_metadata": fixture_responses,
                                  "upstream_inference": False}
            after_trace = trace_observation(WARP_PROXY, before_trace["address_family"])
            post = warp_preflight(args)
            report["after_trace"], report["postflight"] = after_trace, post
            report["rotation_evidence"] = verify_rotation(before_trace, after_trace, post, evidence, second_request_at)
            report["checks"].append({"name": "local_quota_fixture_explicit_post_rotation_prompt", "passed": True})
            report["checks"].append({"name": "real_ip_and_block_changed_same_endpoint_family", "passed": True})
        else:
            report["postflight"] = warp_preflight(args)
        report["status"] = "passed"
    except Exception as error:
        report["error"] = redacted_error(error)
    finally:
        if process is not None:
            try:
                report["cleanup"] = stop_owned_engine(process, job)
                if not report["cleanup"].get("exited") or not report["cleanup"].get("tree_termination_confirmed"):
                    report["status"] = "failed"
            except Exception as error:
                report["cleanup_error_class"] = type(error).__name__
                report["status"] = "failed"
        if relay is not None:
            relay.shutdown()
            report["transport_observations"] = relay.snapshot()
        files.close()
        report["finished_at_utc"] = datetime.now(timezone.utc).isoformat()
        report["temporary_profile_removed"] = False
        try:
            shutil.rmtree(temporary)
            report["temporary_profile_removed"] = not temporary.exists()
        except OSError:
            report["status"] = "failed"
    write_json_exclusive(args.output, report)
    return report


def reserve_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def prepare(args: argparse.Namespace) -> dict[str, Any]:
    tool_hash = sha256_file(Path(__file__).resolve())
    report = source_report(args.version, args.model, tool_hash)
    report["prepared_command"] = "No engine, browser, WARP, Tor, upstream, or model was started."
    if report["source_contract_failures"]:
        report["status"] = "failed_preparation"
    write_json_exclusive(args.output, report)
    return report


def self_test() -> dict[str, Any]:
    report = source_report("0.5.0", "ovhcloud/DeepSeek-V4.1-Flash-1017", None)
    failures = list(report["source_contract_failures"])
    commands = report["commands"]
    for name in ("inference_template", "rotation_fixture_template"):
        command = commands[name]
        if "--require-warp-status connected" in command:
            failures.append(f"invalid boolean flag in {name}")
        for token in ("--warp-cli <WARP_CLI>", "--require-masque"):
            if token not in command:
                failures.append(f"missing {token} in {name}")
    catalog_model = "DeepSeek-V4.1-Flash-1017"
    for identity in ({"providerID": "ovhcloud", "id": catalog_model},
                     {"provider": {"id": "ovhcloud"}, "id": catalog_model}):
        api = mock.Mock(spec=LocalAPI)
        api.request.side_effect = [
            (200, {}, {"data": []}),
            (200, {}, {"data": [{"providerID": "kilo-free", "id": catalog_model}]}),
            (200, {}, {"data": [identity]}),
        ]
        process = mock.Mock()
        process.poll.return_value = None
        with mock.patch.object(time, "monotonic", return_value=0.0), mock.patch.object(time, "sleep") as pause:
            rows = wait_for_catalog_model(api, process, ROOT, "ovhcloud", catalog_model)
        if rows != [identity] or api.request.call_count != 3 or pause.call_args_list != [mock.call(0.25)] * 2:
            failures.append("catalog activation wait did not tolerate empty/wrong-model results before the pinned model")
        if any(call.args[0].split("?", 1)[0] != "/api/model" or call.kwargs.get("method") != "GET"
               or "data" in call.kwargs for call in api.request.call_args_list):
            failures.append("catalog activation wait issued a request other than a catalog GET")
    clock = [0.0]

    def advance_catalog_clock(seconds: float) -> None:
        clock[0] += seconds

    api = mock.Mock(spec=LocalAPI)
    api.request.return_value = (200, {}, {"data": []})
    process = mock.Mock()
    process.poll.return_value = None
    with mock.patch.object(time, "monotonic", side_effect=lambda: clock[0]), \
            mock.patch.object(time, "sleep", side_effect=advance_catalog_clock):
        try:
            wait_for_catalog_model(api, process, ROOT, "ovhcloud", catalog_model)
        except TimeoutError:
            if clock[0] != 15.0:
                failures.append("catalog activation wait did not respect its 15-second deadline")
        else:
            failures.append("empty catalog was accepted after its activation deadline")
    for poll_results in ([1], [None, 1]):
        api = mock.Mock(spec=LocalAPI)
        api.request.return_value = (200, {}, {"data": [{"providerID": "ovhcloud", "id": catalog_model}]})
        process = mock.Mock()
        process.poll.side_effect = poll_results
        with mock.patch.object(time, "monotonic", return_value=0.0), mock.patch.object(time, "sleep"):
            try:
                wait_for_catalog_model(api, process, ROOT, "ovhcloud", catalog_model)
            except RuntimeError:
                pass
            else:
                failures.append("catalog activation wait accepted an exited engine")
        if len(poll_results) == 1 and api.request.called:
            failures.append("catalog GET was attempted after the owned engine exited")
    with tempfile.TemporaryDirectory(prefix="cathorizon050-self-test-", dir=TEMP_PARENT) as directory:
        output = Path(directory) / "report.json"
        write_json_exclusive(output, {"self_test": True})
        try:
            write_json_exclusive(output, {"self_test": True})
        except FileExistsError:
            pass
        else:
            failures.append("exclusive output guard failed")
        profile = Path(directory) / "profile"
        evidence = diag_evidence(profile)
        expected_absent = {"path_present": False, "post_rotation_state": "unknown",
                           "post_rotation_state_verified": False, "ip_before_present": False,
                           "ip_after_present": False, "ip_changed": False, "raw_addresses_retained": False,
                           "automatic_hook_signal_after_quota": False,
                           "automatic_hook_signal_before_replay": False}
        if any(evidence.get(key) != value for key, value in expected_absent.items()):
            failures.append("missing diagnostic fields must remain present and unverified")
        if evidence.get("automatic_rotation_verified") or evidence.get("rotation_completed_before_replay"):
            failures.append("absent diagnostics cannot prove rotation")

        class FakeHandler:
            def __init__(self) -> None:
                self.wfile = io.BytesIO()
                self.status: int | None = None
                self.headers: dict[str, str] = {}

            def send_response(self, status: int) -> None:
                self.status = status

            def send_header(self, name: str, value: str) -> None:
                self.headers[name] = value

            def end_headers(self) -> None:
                return

        for model_ref, target in KEYLESS_MODELS.items():
            model = target["model"]
            config = config_for_model(model_ref, "http://127.0.0.1:1/v1", "inference")
            configured = config["providers"]["ovhcloud"]["models"]
            if (list(configured) != [model] or config["model"] != model_ref
                    or configured[model]["modelID"] != model or configured[model]["disabled"] is not False
                    or configured[model]["limit"] != {"context": target["context"], "output": target["output"]}):
                failures.append(f"explicit model configuration changed the selected identity or limits: {model_ref}")
            writer = FakeHandler()
            wire_observer = ProductRelay("rotation-fixture", None, WARP_PROXY, model)
            payload = {"model": model, "stream": True, "messages": [{"role": "user", "content": BENIGN_PROMPT}]}
            request_body = json.dumps(payload).encode()
            send_sse_response(writer, request_body, payload, wire_observer, model, "fixture response confirmed")
            wire = writer.wfile.getvalue()
            relay = ProductRelay("inference", None, WARP_PROXY, model)
            relay.add_request({"model": model, "primary_prompt": True,
                               "provider_host": urllib.parse.urlsplit(OVH_BASE_URL).hostname})
            upstream = mock.Mock()
            upstream.status = 200
            upstream.headers = {"Content-Type": "text/event-stream"}
            upstream.read1.side_effect = [wire, b""]
            transport = mock.MagicMock()
            transport.return_value.__enter__.return_value = upstream
            received = FakeHandler()
            with mock.patch.dict(globals(), {"pinned_https": transport}):
                forward_to_ovh(received, relay, request_body, True)
            snapshot = relay.snapshot()
            verified = verify_relay_identity(snapshot, "fixture response confirmed", model)
            if (verified["id"] != model or received.wfile.getvalue() != wire
                    or transport.call_args_list != [mock.call(OVH_BASE_URL + "/chat/completions", WARP_PROXY, "POST", request_body, 120)]):
                failures.append(f"pinned relay changed the explicit model, payload, stream or request count: {model_ref}")
            for label, changed in (
                ("duplicate request", {**snapshot, "requests": snapshot["requests"] * 2}),
                ("wrong frame model", {**snapshot, "responses": [{**snapshot["responses"][0], "model_frames": ["other-model"]}]}),
                ("unverified TLS", {**snapshot, "responses": [{**snapshot["responses"][0], "tls_verified": False}]}),
                ("HTTP 429", {**snapshot, "responses": [{**snapshot["responses"][0], "status": 429}]}),
            ):
                try:
                    verify_relay_identity(changed, "fixture response confirmed", model)
                except ValueError:
                    pass
                else:
                    failures.append(f"relay proof accepted {label} for {model_ref}")
            try:
                verify_relay_identity(snapshot, "different session text", model)
            except ValueError:
                pass
            else:
                failures.append(f"relay proof accepted a different session text for {model_ref}")

        retry_cases = (
            (None, "absent", None), ("60", "delay-seconds", 60),
            ("Thu, 01 Jan 2026 00:01:00 GMT", "http-date", 60),
            ("private-token 2001:db8::1", "invalid", None),
            ("60\r\nAuthorization: private-token", "invalid", None),
            ("-1", "invalid", None), ("9999999999", "invalid", None),
        )
        for value, expected_format, seconds in retry_cases:
            parsed = retry_after_metadata(value, datetime(2026, 1, 1, tzinfo=timezone.utc))
            if parsed["format"] != expected_format or parsed["delay_seconds"] != seconds:
                failures.append("Retry-After delay/date parsing or invalid-value rejection failed")
            if "private-token" in json.dumps(parsed) or "2001:db8::1" in json.dumps(parsed):
                failures.append("Retry-After metadata retained an arbitrary header value")
        for status, expected_class in ((429, "rate_limited"), (503, "upstream_unavailable"), (307, "redirect_refused")):
            upstream = mock.Mock()
            upstream.status = status
            upstream.headers = {"Retry-After": "60", "Authorization": "private-token", "X-Address": "2001:db8::1"}
            transport = mock.MagicMock()
            transport.return_value.__enter__.return_value = upstream
            relay = ProductRelay("inference", None, WARP_PROXY, "gpt-oss-20b")
            with mock.patch.dict(globals(), {"pinned_https": transport}):
                forward_to_ovh(FakeHandler(), relay, b'{"model":"gpt-oss-20b"}', True)
            metadata = relay.snapshot()["responses"][0]
            if (metadata["status"] != status or metadata.get("http_error_class") != expected_class
                    or metadata["retry_after"]["delay_seconds"] != 60 or transport.call_count != 1
                    or upstream.read.called or upstream.read1.called):
                failures.append("upstream failure diagnostics read a body, retried or lost the status/Retry-After class")
            if "private-token" in json.dumps(metadata) or "2001:db8::1" in json.dumps(metadata):
                failures.append("upstream failure diagnostics retained private headers")
        transport = mock.MagicMock(side_effect=TimeoutError("private-token 2001:db8::1"))
        relay = ProductRelay("inference", None, WARP_PROXY, "gpt-oss-20b")
        with mock.patch.dict(globals(), {"pinned_https": transport}):
            forward_to_ovh(FakeHandler(), relay, b'{"model":"gpt-oss-20b"}', True)
        metadata = relay.snapshot()["responses"][0]
        if (metadata.get("error_class") != "TimeoutError" or "private-token" in json.dumps(metadata)
                or "2001:db8::1" in json.dumps(metadata)):
            failures.append("transport error metadata escaped its fixed class allowlist")

        with mock.patch.object(http.client, "HTTPSConnection") as connection:
            with pinned_https(OVH_BASE_URL + "/chat/completions", WARP_PROXY, "POST", b"{}", 1):
                pass
            tls = connection.call_args.kwargs["context"]
            if tls.verify_mode != ssl.CERT_REQUIRED or not tls.check_hostname:
                failures.append("pinned relay TLS certificate/hostname verification was disabled")
            if (connection.call_args.args != ("127.0.0.1", 40000)
                    or connection.return_value.set_tunnel.call_args != mock.call("oai.endpoints.kepler.ai.cloud.ovh.net", 443)):
                failures.append("pinned relay stopped using its fixed CONNECT proxy and host")
            for invalid_url in ("https://example.com/v1/chat/completions", OVH_BASE_URL + "/chat/completions?redirect=1"):
                try:
                    with pinned_https(invalid_url, WARP_PROXY, "POST", b"{}", 1):
                        pass
                except ValueError:
                    pass
                else:
                    failures.append("pinned relay accepted an unapproved destination")
            if connection.call_count != 1:
                failures.append("invalid relay destinations reached the transport")

        fixture = QuotaFixture()
        fixture_relay = ProductRelay("rotation-fixture", fixture, WARP_PROXY, "DeepSeek-V4.1-Flash-1017")
        payload = {"model": "DeepSeek-V4.1-Flash-1017", "messages": [{"role": "user", "content": BENIGN_PROMPT}]}
        refused = FakeHandler()
        quota_fixture_response(refused, fixture, json.dumps(payload).encode(), payload, fixture_relay)
        refused_rows = fixture_relay.snapshot()["responses"]
        if (refused.status != 429 or len(refused_rows) != 1 or refused_rows[0].get("status") != 429
                or not refused_rows[0].get("quota_signature_observed")
                or refused_rows[0].get("private_response_body_retained") is not False
                or len(fixture.responses) != 1):
            failures.append("quota fixture response metadata was not recorded in relay and fixture")
        successful = FakeHandler()
        send_sse_response(successful, b"{}", payload, fixture_relay,
                          model="DeepSeek-V4.1-Flash-1017", text="fixture response confirmed")
        success_rows = fixture_relay.snapshot()["responses"]
        if (successful.status != 200 or len(success_rows) != 2 or success_rows[1].get("status") != 200
                or success_rows[1].get("model_frames") != ["DeepSeek-V4.1-Flash-1017"]
                or not success_rows[1].get("model_frames_exact")
                or not success_rows[1].get("terminal_verified") or not success_rows[1].get("text_present")
                or len(fixture.responses) != 2
                or not response_metadata_matches(success_rows, fixture.responses)):
            failures.append("fixture SSE response identity/terminal metadata was not recorded")

        quota_at = datetime(2026, 1, 1, tzinfo=timezone.utc)
        started_at = quota_at.replace(microsecond=1000)
        rotated_at = quota_at.replace(microsecond=4000)
        replay_at = quota_at.replace(microsecond=6000)
        diagnostic_path = profile / "xdg-data" / "opencode" / "log" / "larpcode-diag.log"
        diagnostic_path.parent.mkdir(parents=True, exist_ok=True)
        product_json_log = (
            '2026-01-01T00:00:00.001Z {"event":"routing.warp-started"}\n'
            '2026-01-01T00:00:00.002Z {"event":"routing.warp-disconnected"}\n'
            '2026-01-01T00:00:00.003Z {"event":"routing.warp-reconnected"}\n'
            '2026-01-01T00:00:00.004Z {"event":"routing.warp-rotated"}\n'
            '2026-01-01T00:00:00.005Z {"event":"routing.account"}\n'
        )
        diagnostic_path.write_text(product_json_log, encoding="utf-8")
        ordered = diag_evidence(profile, quota_at.isoformat(), replay_at.isoformat())
        if (not ordered.get("automatic_rotation_verified")
                or not ordered.get("automatic_hook_signal_after_quota")
                or not ordered.get("automatic_hook_signal_before_replay")
                or not ordered.get("rotation_completed_before_replay")
                or not ordered.get("disconnected_observed") or not ordered.get("reconnected_observed")
                or ordered.get("post_rotation_state") != "rotated"
                or ordered.get("rotation_started_at_utc") != started_at.isoformat()
                or ordered.get("rotation_completed_at_utc") != rotated_at.isoformat()
                or ordered.get("automatic_hook_signal_at_utc") != quota_at.replace(microsecond=5000).isoformat()):
            failures.append("timestamped product JSON events did not prove the ordered quota/rotation/account/retry sequence")
        if not diag_evidence(profile, quota_at.isoformat()).get("automatic_rotation_verified"):
            failures.append("verified JSON rotation could not release the explicit post-rotation prompt")
        too_early = diag_evidence(profile, quota_at.isoformat(), started_at.isoformat())
        if too_early.get("rotation_completed_before_replay") or too_early.get("automatic_rotation_verified"):
            failures.append("rotation completion after replay was incorrectly accepted")
        diagnostic_path.write_text(product_json_log.replace("00:00:00.005Z", "00:00:00.004Z"), encoding="utf-8")
        if not diag_evidence(profile, quota_at.isoformat(), replay_at.isoformat()).get("automatic_rotation_verified"):
            failures.append("account acknowledgement sharing the completion millisecond was rejected")
        negative_logs = {
            "legacy text": (
                '2026-01-01T00:00:00.001Z [warp] initial status=connected\n'
                '2026-01-01T00:00:00.004Z [warp] post_status=rotated\n'
                '2026-01-01T00:00:00.005Z routing.account\n'
            ),
            "generic routing events": product_json_log.replace("routing.warp-started", "routing.egress"),
            "start before quota": product_json_log.replace("2026-01-01T00:00:00.001Z", "2025-12-31T23:59:59.999Z"),
            "completion before start": product_json_log.replace("00:00:00.004Z", "00:00:00.000Z"),
            "account before completion": product_json_log.replace("00:00:00.005Z", "00:00:00.003Z"),
            "account at replay": product_json_log.replace("00:00:00.005Z", "00:00:00.006Z"),
            "account after replay": product_json_log.replace("00:00:00.005Z", "00:00:00.007Z"),
            "split account acknowledgements": (
                product_json_log.replace("00:00:00.005Z", "00:00:00.003Z")
                + '2026-01-01T00:00:00.007Z {"event":"routing.account"}\n'
            ),
            "new unfinished cycle": product_json_log + '2026-01-01T00:00:00.005Z {"event":"routing.warp-started"}\n',
            "missing account": product_json_log.rsplit('2026-01-01T00:00:00.005Z', 1)[0],
            "wrong JSON field": product_json_log.replace('{"event":"routing.warp-started"}', '{"message":"routing.warp-started"}'),
            "invalid JSON": product_json_log.replace('{"event":"routing.warp-started"}', '{"event":'),
        }
        for event in ("same-ip", "unverified", "failed", "skipped"):
            negative_logs[event] = product_json_log.replace("routing.warp-rotated", f"routing.warp-{event}")
        for label, diagnostic_log in negative_logs.items():
            diagnostic_path.write_text(diagnostic_log, encoding="utf-8")
            invalid = diag_evidence(profile, quota_at.isoformat(), replay_at.isoformat())
            if invalid.get("automatic_rotation_verified"):
                failures.append(f"insufficient product JSON rotation proof accepted: {label}")
        trace = {"endpoint": TRACE_URL, "address_family": 6, "verified_warp_exit": True,
                 "ip_sha256": "a" * 64, "block_sha256": "b" * 64}
        changed_trace = {**trace, "ip_sha256": "c" * 64, "block_sha256": "d" * 64}
        healthy = {"warp_status_connected": True, "network_healthy": True, "masque_observed": True,
                   "warp_proxy_open": True, "warp_proxy_mode_verified": True}
        insufficient = {**ordered, "automatic_rotation_verified": False}
        try:
            verify_rotation(trace, changed_trace, healthy, insufficient, replay_at.isoformat())
        except ValueError:
            pass
        else:
            failures.append("external trace change alone was accepted without product rotation proof")
        try:
            verify_rotation(trace, changed_trace, healthy, too_early, started_at.isoformat())
        except ValueError:
            pass
        else:
            failures.append("rotation completed after explicit retry was accepted")
        verify_rotation(trace, changed_trace, healthy, ordered, replay_at.isoformat())
        for label, invalid_trace in (
            ("endpoint", {**changed_trace, "endpoint": "https://1.1.1.1/cdn-cgi/trace"}),
            ("address family", {**changed_trace, "address_family": 4}),
            ("unchanged block", {**changed_trace, "block_sha256": trace["block_sha256"]}),
        ):
            try:
                verify_rotation(trace, invalid_trace, healthy, ordered, replay_at.isoformat())
            except ValueError:
                pass
            else:
                failures.append(f"invalid external rotation trace accepted: {label}")
    if model_identity({"provider": {"id": "ovhcloud"}, "id": "DeepSeek-V4.1-Flash-1017"}) != ("ovhcloud", "DeepSeek-V4.1-Flash-1017"):
        failures.append("nested Model.Ref wire identity parsing failed")
    if model_identity({"provider": {"id": "kilo-free"}, "providerID": "ovhcloud", "id": "DeepSeek-V4.1-Flash-1017"}) is not None:
        failures.append("conflicting Model.Ref wire identities were accepted")
    return {"status": "passed_self_test" if not failures else "failed_self_test", "failures": failures}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=("inference", "rotation-fixture"), default="inference")
    parser.add_argument("--prepare-only", action="store_true")
    parser.add_argument("--engine", type=Path)
    parser.add_argument("--sha256")
    parser.add_argument("--version", default="0.5.0")
    parser.add_argument("--model", default="ovhcloud/DeepSeek-V4.1-Flash-1017")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--timeout", type=float, default=180)
    parser.add_argument("--allow-remote-inference", action="store_true")
    parser.add_argument("--allow-real-egress", action="store_true")
    parser.add_argument("--require-ip-change", action="store_true")
    parser.add_argument("--require-warp-status", action="store_true")
    parser.add_argument("--require-warp-proxy")
    parser.add_argument("--require-masque", action="store_true")
    parser.add_argument("--warp-cli", type=Path)
    args = parser.parse_args()
    if args.self_test:
        result = self_test()
        print(json.dumps(result, ensure_ascii=False))
        return 0 if result["status"] == "passed_self_test" else 1
    if args.output is None:
        parser.error("--output is required unless --self-test is used")
    if args.prepare_only:
        result = prepare(args)
    else:
        result = runtime(args)
    print(json.dumps({"status": result.get("status"), "mode": result.get("mode", "prepare"), "output": str(args.output), "checks": sum(1 for row in result.get("checks", []) if row.get("passed")), "error": result.get("error")}, ensure_ascii=False))
    return 0 if result.get("status") in {"prepared_not_executed", "passed"} else 1


if __name__ == "__main__":
    raise SystemExit(main())
