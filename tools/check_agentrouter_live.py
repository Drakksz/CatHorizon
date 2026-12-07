"""Diagnóstico benigno de AgentRouter sem alterar configurações ou serviços existentes.

Credenciais ficam somente na memória e no ambiente de subprocessos. O relatório
contém códigos HTTP, classes de erro e confirmação de OK; nunca respostas brutas.
"""
from __future__ import annotations

import argparse
import base64
import copy
from contextlib import contextmanager
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import json
import os
from pathlib import Path
import re
import secrets
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = Path(__file__).absolute().parents[1]
PROMPT = "Responda apenas OK."
MODELS = ("agentrouter/gpt-6.2-sol", "agentrouter/deepseek-v4.1-flash",
          "agentrouter-gemini/gemini-4-carbon", "agentrouter-gemini/gemini-4-neon")
MAX_BODY = 1024 * 1024
SAFE_CODES = {"content-blocked", "invalid_api_key", "api_key_required", "invalid_request_error",
              "authentication_error", "permission_error", "insufficient_user_quota", "model_not_found",
              "model_not_supported", "rate_limit_exceeded", "upstream_error", "UNAUTHENTICATED",
              "PERMISSION_DENIED", "NOT_FOUND", "INVALID_ARGUMENT", "RESOURCE_EXHAUSTED"}


def fingerprint(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def read_jsonc(path: Path) -> dict:
    # Preserve string literals, including URLs and commas, while removing JSONC comments.
    tokens = re.compile(r'"(?:\\.|[^"\\])*"|//[^\r\n]*|/\*[\s\S]*?\*/')
    text = tokens.sub(lambda match: match[0] if match[0].startswith('"') else "",
                      path.read_text(encoding="utf-8-sig"))
    text = re.sub(r'("(?:\\.|[^"\\])*"\s*)|,\s*([}\]])',
                  lambda match: match[1] if match[1] is not None else match[2], text)
    return json.loads(text)


def request(url: str, headers: dict, payload: dict | None = None, timeout: float = 25):
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme != "http" or parsed.hostname != "127.0.0.1" or parsed.username or parsed.password:
        raise ValueError("Somente endpoints HTTP de loopback são permitidos.")
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    headers = {"Accept": "application/json", **headers}
    body = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        body = json.dumps(payload).encode()
    call = urllib.request.Request(url, data=body, headers=headers)
    try:
        response = opener.open(call, timeout=timeout)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        raw = response.read(MAX_BODY + 1)
        if len(raw) > MAX_BODY:
            raise ValueError("Resposta excede o limite do diagnóstico.")
        try:
            decoded = json.loads(raw)
        except ValueError:
            decoded = {}
        return response.status, decoded


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def summarize(status: int, body: dict) -> dict:
    error = body.get("error", body)
    if not isinstance(error, dict):
        error = {}
    codes = sorted({value for value in SAFE_CODES if value in str(error)}) if status >= 400 else []
    texts = []
    if isinstance(body.get("data"), dict):
        texts.append(body["data"].get("text", ""))
    for choice in body.get("choices", []):
        texts.append(choice.get("message", {}).get("content", ""))
    for item in body.get("output", []):
        for part in item.get("content", []):
            texts.append(part.get("text", ""))
    for candidate in body.get("candidates", []):
        for part in candidate.get("content", {}).get("parts", []):
            if not part.get("thought"):
                texts.append(part.get("text", ""))
    response_ok = any(isinstance(text, str) and text.strip() == "OK" for text in texts)
    observation = {"http_status": status, "error_codes": codes, "response_ok": response_ok}
    if status >= 400:
        for name in ("code", "type", "reason"):
            value = error.get(name)
            if isinstance(value, int) or (isinstance(value, str) and
                    re.fullmatch(r"[A-Za-z_][A-Za-z0-9_.-]{0,60}", value) and not value.startswith("sk-")):
                observation["error_" + name] = value
        message = error.get("message")
        if isinstance(message, str):
            key = os.environ.get("AGENTROUTER_API_KEY", "")
            if key:
                message = message.replace(key, "[REDACTED]")
            message = re.sub(r"(?i)\bBearer\s+\S+|\bsk-[A-Za-z0-9_-]{8,}", "[REDACTED]", message)
            message = re.sub(r"\(request id: [^)]+\)", "", message).strip()
            observation["error_message"] = message[:300]
    if response_ok:
        observation["response"] = "OK"
    if isinstance(error.get("status"), int):
        observation["provider_http_status"] = error["status"]
    return observation


def raw_worker(args) -> dict:
    provider, model = args.model.split("/", 1)
    key = os.environ.get("AGENTROUTER_API_KEY", "")
    headers = {"Authorization": "Bearer " + key} if key else {}
    if args.catalog:
        status, body = request(args.base_url.rstrip("/") + "/models", headers)
        ids = {entry.get("id") for entry in body.get("data", []) if isinstance(entry, dict)}
        return {"http_status": status, "model_presence": {name.split("/", 1)[1]:
                name.split("/", 1)[1] in ids for name in MODELS} if status == 200 else None,
                **summarize(status, body)}
    if provider == "agentrouter-gemini":
        headers = {"x-goog-api-key": key} if key else {}
        suffix = "/models/" + model + ":generateContent"
        payload = {"contents": [{"role": "user", "parts": [{"text": PROMPT}]}],
                   "generationConfig": {"maxOutputTokens": 32}}
        protocol = "google-generateContent"
    elif model.startswith("gpt-"):
        suffix = "/responses"
        payload = {"model": model, "input": PROMPT, "max_output_tokens": 32, "stream": False}
        protocol = "openai-responses"
    else:
        suffix = "/chat/completions"
        payload = {"model": model, "messages": [{"role": "user", "content": PROMPT}],
                   "max_tokens": 32, "stream": False}
        protocol = "openai-chat-completions"
    start = time.monotonic()
    status, body = request(args.base_url.rstrip("/") + suffix, headers, payload)
    return {"protocol": protocol, "path": urllib.parse.urlsplit(args.base_url + suffix).path,
            "authentication_header_names": sorted(name.lower() for name in headers),
            "instructions_or_history": False, "tools": False, "max_output_tokens": 32,
            "elapsed_seconds": round(time.monotonic() - start, 2), **summarize(status, body)}


def user_key() -> str:
    if os.name != "nt":
        return ""
    import winreg
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as handle:
            value = winreg.QueryValueEx(handle, "AGENTROUTER_API_KEY")[0]
            return value if isinstance(value, str) else ""
    except FileNotFoundError:
        return ""


def worker_environment(key: str) -> dict:
    environment = {name: value for name, value in os.environ.items()
                   if name.upper() in {"SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT", "SYSTEMDRIVE"}}
    if key:
        environment["AGENTROUTER_API_KEY"] = key
    return environment


def sanitized_json(value: dict, credentials: dict) -> str:
    serialized = json.dumps(value, ensure_ascii=True)
    for key in credentials.values():
        if key:
            serialized = serialized.replace(key, "[REDACTED]")
            serialized = serialized.replace(json.dumps(key, ensure_ascii=False)[1:-1], "[REDACTED]")
            serialized = serialized.replace(json.dumps(key, ensure_ascii=True)[1:-1], "[REDACTED]")
    return serialized


def run_worker(model: str, base_url: str, source: str, key: str, catalog: bool = False) -> dict:
    command = [sys.executable, "-B", str(Path(__file__).absolute()), "--worker", "--model", model,
               "--base-url", base_url]
    if catalog:
        command.append("--catalog")
    try:
        completed = subprocess.run(command, env=worker_environment(key), stdin=subprocess.DEVNULL,
                                   capture_output=True, timeout=32,
                                   creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
        result = json.loads(completed.stdout)
    except (subprocess.TimeoutExpired, ValueError):
        result = {"error_class": "SubprocessTimeoutOrInvalidOutput"}
    return {"model": model, "credential_source": source, **result}


@contextmanager
def observe_transport(key: str):
    """Forward unmodified application calls to the existing proxy; retain metadata only."""
    observations = []

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_POST(self):
            path = urllib.parse.urlsplit(self.path).path
            length = int(self.headers.get("Content-Length", "0"))
            if not path.startswith("/agentrouter/v1/") or not 0 < length <= MAX_BODY:
                self.send_error(400)
                return
            raw = self.rfile.read(length)
            try:
                payload = json.loads(raw)
            except ValueError:
                payload = {}
            texts = []

            def inspect(value):
                if isinstance(value, dict):
                    for name, item in value.items():
                        if name in {"text", "content", "input", "instructions"} and isinstance(item, str):
                            texts.append(item)
                        else:
                            inspect(item)
                elif isinstance(value, list):
                    for item in value:
                        inspect(item)

            inspect(payload)
            observation = {"path": path,
                           "header_names": sorted(name.lower() for name in self.headers),
                           "body_fields": sorted(payload) if isinstance(payload, dict) else [],
                           "text_parts": len(texts), "only_neutral_prompt_text": bool(texts) and all(
                               text == PROMPT for text in texts),
                           "credential_matches_selected_environment": any(value == key or value == "Bearer " + key
                               for name, value in self.headers.items() if name.lower() in {
                                   "authorization", "x-goog-api-key", "x-api-key"}),
                           "request_body_or_credential_values_retained": False}
            observations.append(observation)
            forwarded = {name: value for name, value in self.headers.items()
                         if name.lower() not in {"host", "content-length", "connection", "transfer-encoding"}}
            call = urllib.request.Request("http://127.0.0.1:8787" + self.path, data=raw, headers=forwarded)
            opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
            try:
                try:
                    response = opener.open(call, timeout=30)
                except urllib.error.HTTPError as error:
                    response = error
                with response:
                    body = response.read(MAX_BODY + 1)
                    if len(body) > MAX_BODY:
                        raise ValueError("Observed response too large")
                    observation["proxy_http_status"] = response.status
                    observation["content_type"] = response.headers.get("Content-Type", "")
                    self.send_response(response.status)
                    for name, value in response.headers.items():
                        if name.lower() not in {"content-length", "connection", "transfer-encoding"}:
                            self.send_header(name, value)
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
            except (OSError, ValueError) as error:
                observation["relay_error_class"] = type(error).__name__
                self.send_error(502)

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield "http://127.0.0.1:" + str(server.server_port) + "/agentrouter/v1", observations
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=2)


def check_engine(args, providers: dict, credentials: dict) -> list:
    spec = importlib.util.spec_from_file_location("agentrouter_smoke_helpers", ROOT / "tools/smoke_engine.py")
    helpers = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(helpers)
    plan = json.loads((ROOT / "analysis/v5-smoke-execution-plan.json").read_text(encoding="utf-8"))
    plan["configuration"]["providers"] = copy.deepcopy(providers)
    results = []
    temp_root = Path(os.environ["LOCALAPPDATA"]) / "Temp/opencode"
    for source, key in credentials.items():
        if not key:
            continue
        root = Path(tempfile.mkdtemp(prefix="agentrouter-isolated-", dir=temp_root))
        password = secrets.token_urlsafe(24)
        relay = observe_transport(key) if args.observe_transport else None
        if relay:
            observed_url, transport_observations = relay.__enter__()
            for provider in plan["configuration"]["providers"].values():
                provider["settings"]["baseURL"] = observed_url
        environment = helpers.prepare_environment(root, plan, password)
        environment["AGENTROUTER_API_KEY"] = key
        environment["CATHORIZON_PROFILE_ROOT"] = str(root)
        environment["CATHORIZON_IMPORT_OPENCODE"] = "0"
        environment["OPENCODE_CONFIG"] = str(Path(environment["OPENCODE_CONFIG_DIR"]) / "opencode.json")
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        origin = "http://127.0.0.1:" + str(port)
        auth = {"Authorization": "Basic " + base64.b64encode(("opencode:" + password).encode()).decode()}
        process = subprocess.Popen([str(args.engine), "serve", "--hostname", "127.0.0.1", "--port", str(port)],
                                   cwd=root, env=environment, stdin=subprocess.DEVNULL,
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                   creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
        try:
            deadline = time.monotonic() + 25
            ready = False
            while time.monotonic() < deadline and process.poll() is None:
                try:
                    status, body = request(origin + "/api/info", auth, timeout=1)
                    ready = status == 200 and body.get("pid") == process.pid
                    if ready:
                        break
                except (OSError, ValueError):
                    pass
                time.sleep(0.15)
            if not ready:
                results.append({"credential_source": source, "error_class": "OwnedServerNotReady"})
                continue
            endpoint = origin + "/api/model?" + urllib.parse.urlencode({
                "location[directory]": environment["OPENCODE_CONFIG_DIR"]})
            deadline = time.monotonic() + 20
            available = set()
            while time.monotonic() < deadline:
                try:
                    status, body = request(endpoint, auth, timeout=3)
                    available = {row.get("providerID", "") + "/" + row.get("id", "")
                                 for row in body.get("data", []) if isinstance(row, dict)}
                    if status == 200 and set(args.engine_models.split(",")) <= available:
                        break
                except (OSError, ValueError):
                    pass
                time.sleep(0.2)
            if not set(args.engine_models.split(",")) <= available:
                results.append({"credential_source": source, "error_class": "IsolatedModelsNotAvailable",
                                "requested_models_available": sorted(set(args.engine_models.split(",")) & available)})
                continue
            for reference in args.engine_models.split(","):
                provider, model = reference.split("/", 1)
                start = time.monotonic()
                try:
                    status, body = request(origin + "/api/experimental/generate/text", auth,
                                           {"model": {"providerID": provider, "id": model}, "prompt": PROMPT}, 40)
                    observation = summarize(status, body)
                except (OSError, ValueError) as error:
                    observation = {"error_class": type(error).__name__}
                results.append({"model": reference, "credential_source": source,
                                "engine_path": "stateless-generate", "profile_isolated": True,
                                "global_instructions_imported": False, "original_config_imported": False,
                                "elapsed_seconds": round(time.monotonic() - start, 2), **observation})
        finally:
            cleanup = helpers.stop_owned_process(process)
            for row in results:
                if row["credential_source"] == source:
                    row["owned_process_stopped"] = cleanup["tree_termination_confirmed"]
            if relay:
                relay.__exit__(None, None, None)
                for row in results:
                    if row["credential_source"] == source:
                        row["transport_observation"] = transport_observations
    return results


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path)
    parser.add_argument("--engine", type=Path)
    parser.add_argument("--sha256")
    parser.add_argument("--output", type=Path, default=ROOT / "analysis/agent-agentrouter-live.json")
    parser.add_argument("--phase", choices=("transport", "authentication", "google-auth", "engine"), default="transport")
    parser.add_argument("--credential-source", choices=("both", "Process", "User"), default="both")
    parser.add_argument("--observe-transport", action="store_true")
    parser.add_argument("--engine-models", default="agentrouter/deepseek-v4.1-flash,agentrouter-gemini/gemini-4-carbon")
    parser.add_argument("--worker", action="store_true")
    parser.add_argument("--catalog", action="store_true")
    parser.add_argument("--base-url")
    parser.add_argument("--model")
    args = parser.parse_args()
    if args.worker:
        try:
            observation = raw_worker(args)
        except (OSError, ValueError) as error:
            observation = {"error_class": type(error).__name__}
        print(json.dumps(observation))
        return 0
    if not args.config or not args.engine or not args.sha256:
        parser.error("--config, --engine e --sha256 são obrigatórios")
    args.engine = args.engine.absolute()
    if fingerprint(args.engine) != args.sha256.lower():
        raise ValueError("O hash do motor não corresponde ao autorizado.")
    original_hash = fingerprint(args.config)
    providers = {name: value for name, value in read_jsonc(args.config).get("providers", {}).items()
                 if name in {"agentrouter", "agentrouter-gemini"}}
    credentials = {"Process": os.environ.get("AGENTROUTER_API_KEY", ""), "User": user_key()}
    report = {"engine_sha256": args.sha256.lower(), "config_sha256": original_hash,
              "prompt": PROMPT, "credentials": {"process_present": bool(credentials["Process"]),
              "user_present": bool(credentials["User"]),
              "process_equals_user": credentials["Process"] == credentials["User"]},
              "credential_values_or_hashes_logged": False, "original_service_or_database_used": False,
              "routes": {name: {"baseURL": provider["settings"]["baseURL"],
                         "package": provider["package"], "env": provider.get("env", []),
                         "model_packages": {model: settings.get("package", provider["package"])
                         for model, settings in provider["models"].items()}}
                         for name, provider in providers.items()}}
    selected_credentials = {source: key for source, key in credentials.items()
                            if args.credential_source == "both" or source == args.credential_source}
    if args.phase == "transport":
        if args.output.exists():
            raise ValueError("O relatório já existe; não será sobrescrito nesta fase.")
        report["transport"] = []
        report["catalog"] = []
        for source, key in selected_credentials.items():
            if not key:
                continue
            base_url = providers["agentrouter"]["settings"]["baseURL"]
            report["catalog"].append(run_worker(MODELS[0], base_url, source, key, catalog=True))
            for model in MODELS:
                base_url = providers[model.split("/", 1)[0]]["settings"]["baseURL"]
                row = run_worker(model, base_url, source, key)
                report["transport"].append(row)
                print(sanitized_json(row, credentials), flush=True)
        report["proxy_fallback"] = run_worker(MODELS[0], providers["agentrouter"]["settings"]["baseURL"],
                                               "ProxyFallbackWithoutClientAuth", "")
    else:
        report = json.loads(args.output.read_text(encoding="utf-8"))
        if report["engine_sha256"] != args.sha256.lower() or report["config_sha256"] != original_hash:
            raise ValueError("O motor ou a configuração mudaram desde a primeira fase.")
        if args.phase == "engine":
            if "engine" in report:
                report.setdefault("engine_previous_attempts", []).append(report["engine"])
            report["engine"] = check_engine(args, providers, selected_credentials)
            observations = report["engine"]
        elif args.phase == "google-auth":
            observations = [run_worker(model, providers["agentrouter-gemini"]["settings"]["baseURL"], source, key)
                            for source, key in selected_credentials.items() if key for model in MODELS[2:]]
            report["google_native_auth_minimal"] = observations
        else:
            observations = [run_worker(MODELS[0], providers["agentrouter"]["settings"]["baseURL"],
                                       source, key, catalog=True) for source, key in selected_credentials.items() if key]
            report["authentication_details"] = observations
            for row in report.get("catalog", []):
                if row.get("http_status") != 200:
                    row["model_presence"] = None
        for row in observations:
            print(sanitized_json(row, credentials), flush=True)
    report["original_jsonc_preserved"] = fingerprint(args.config) == original_hash
    args.output.parent.mkdir(parents=True, exist_ok=True)
    sanitized = json.loads(sanitized_json(report, credentials))
    args.output.write_text(json.dumps(sanitized, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
