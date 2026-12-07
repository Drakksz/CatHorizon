#!/usr/bin/env python3
"""Verifica um motor reconstruído com perfil descartável e HTTP local autenticado.

O arquivo de plano contém apenas `environment` e `configuration`, com os gates
de startup conferidos na revisão testada. Chamadas reais de modelo exigem
--check-proxy-model. Não executa reset, instalação ou conexão de VPN.
Somente o processo iniciado aqui é encerrado.
"""

from __future__ import annotations

import argparse
import base64
from contextlib import contextmanager, ExitStack
import hashlib
from html.parser import HTMLParser
import http.cookiejar
import json
import os
from pathlib import Path
import re
import secrets
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request


REFERENCE_SHA256 = "e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503"
MAX_BODY = 16 * 1024 * 1024


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, target):
        return None


class ScriptSources(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.sources: list[str] = []

    def handle_starttag(self, tag, attributes) -> None:
        if tag == "script":
            source = dict(attributes).get("src")
            if source:
                self.sources.append(source)


def fingerprint(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        while block := stream.read(1024 * 1024):
            digest.update(block)
    return digest.hexdigest()


def prepare_environment(root: Path, plan: dict, password: str) -> dict[str, str]:
    required = {"OPENCODE_DISABLE_MODELS_FETCH", "OPENCODE_DISABLE_AUTOUPDATE"}
    settings = plan.get("environment")
    configuration = plan.get("configuration")
    if not isinstance(settings, dict) or not isinstance(configuration, dict):
        raise ValueError("Plano exige objetos environment e configuration.")
    if not all(settings.get(key) == "1" for key in required):
        raise ValueError("Plano precisa conter os gates de catálogo e atualização automática.")
    environment = {
        key: value for key, value in os.environ.items()
        if key.upper() in {"SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT", "SYSTEMDRIVE", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE"}
    }
    system_root = environment.get("SystemRoot", environment.get("SYSTEMROOT", r"C:\Windows"))
    environment["PATH"] = str(Path(system_root) / "System32")
    for name in ("USERPROFILE", "APPDATA", "LOCALAPPDATA", "TEMP", "TMP", "OPENCODE_TEST_HOME", "XDG_DATA_HOME", "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_STATE_HOME"):
        directory = root / name.lower()
        directory.mkdir()
        environment[name] = str(directory)
    config = Path(environment["XDG_CONFIG_HOME"]) / "opencode"
    config.mkdir()
    (config / "opencode.json").write_text(json.dumps(configuration), encoding="utf-8")
    environment["OPENCODE_CONFIG_DIR"] = str(config)
    environment["OPENCODE_CONFIG_CONTENT"] = json.dumps(configuration)
    environment["OPENCODE_DB"] = str(root / "smoke.sqlite")
    for key, value in settings.items():
        if not re.fullmatch(r"(?:OPENCODE|LARPCODE|GAMBIARRA)_[A-Z0-9_]+|DO_NOT_TRACK|CI|NO_PROXY", key) or not isinstance(value, str):
            raise ValueError(f"Variável de smoke não permitida: {key!r}.")
        if key in {"OPENCODE_PASSWORD", "OPENCODE_SERVER_PASSWORD", "OPENCODE_CONFIG_CONTENT", "OPENCODE_CONFIG_DIR", "OPENCODE_DB"}:
            raise ValueError(f"O plano não pode substituir isolamento ou autenticação: {key}.")
        environment[key] = value
    environment.update({"OPENCODE_PASSWORD": password, "OPENCODE_SERVER_PASSWORD": password, "NO_PROXY": "127.0.0.1,localhost,::1", "CI": "1"})
    return environment


@contextmanager
def lock_image(path: Path):
    """Mantém o snapshot Windows aberto sem compartilhamento de escrita/exclusão."""
    if os.name != "nt":
        with path.open("rb"):
            yield
        return
    import ctypes
    from ctypes import wintypes
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.CreateFileW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD, wintypes.LPVOID, wintypes.DWORD, wintypes.DWORD, wintypes.HANDLE]
    kernel.CreateFileW.restype = wintypes.HANDLE
    kernel.CloseHandle.argtypes = [wintypes.HANDLE]
    kernel.CloseHandle.restype = wintypes.BOOL
    handle = kernel.CreateFileW(str(path), 0x80000000, 1, None, 3, 0x80, None)
    if handle == ctypes.c_void_p(-1).value:
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        yield
    finally:
        kernel.CloseHandle(handle)


def stop_owned_process(process: subprocess.Popen) -> dict:
    result = {"tree_termination_confirmed": process.poll() is not None}
    if process.poll() is None:
        if os.name == "nt":
            taskkill = Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32" / "taskkill.exe"
            try:
                killed = subprocess.run([str(taskkill), "/PID", str(process.pid), "/T", "/F"], capture_output=True, timeout=15, check=False)
                result["tree_termination_confirmed"] = killed.returncode == 0
            except (OSError, subprocess.TimeoutExpired) as error:
                result["tree_cleanup_error"] = type(error).__name__
                process.kill()
        else:
            process.terminate()
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=5)
    return result


def run(args: argparse.Namespace) -> dict:
    engine = args.engine.absolute()
    digest = fingerprint(engine)
    if digest != args.sha256.lower() or digest == REFERENCE_SHA256:
        raise ValueError("Hash diferente do build indicado ou executável de referência fornecido.")
    plan = json.loads(args.plan.read_text(encoding="utf-8-sig"))
    output = args.output.absolute()
    output.mkdir(parents=True, exist_ok=False)
    profile = output / "profile"
    profile.mkdir()
    password = secrets.token_urlsafe(32)
    environment = prepare_environment(profile, plan, password)
    imported_source = getattr(args, 'opencode_config', None)
    imported_hash = None
    if imported_source is not None:
        imported_source = imported_source.absolute()
        imported_hash = fingerprint(imported_source)
        (profile / 'integrations.json').write_text(json.dumps({'opencodeConfigFile': str(imported_source)}), encoding='utf-8')
        environment['CATHORIZON_PROFILE_ROOT'] = str(profile)
        for name in ('XINGCHI_API_KEY', 'FREEGG_API_KEY', 'AGENTROUTER_API_KEY', 'CODEX_GATEWAY_API_KEY'):
            if os.environ.get(name):
                environment[name] = os.environ[name]
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
    origin = f"http://127.0.0.1:{port}"
    authorization = "Basic " + base64.b64encode(("opencode:" + password).encode()).decode()
    cookies = http.cookiejar.CookieJar()
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}), urllib.request.HTTPCookieProcessor(cookies), NoRedirect())
    report = {
        "engine_sha256": digest, "plan_sha256": fingerprint(args.plan), "origin": origin,
        "profile": str(profile), "model_request": False, "vpn_install_or_connect_requested": False,
        "configuration_applies_only_to_smoke": True, "checks": [], "success": False,
    }
    sensitive = {password, authorization}
    if imported_source is not None:
        sensitive.update(environment[name] for name in ('XINGCHI_API_KEY','FREEGG_API_KEY','AGENTROUTER_API_KEY','CODEX_GATEWAY_API_KEY') if environment.get(name))

    def redact(text: str) -> str:
        for secret in sorted(sensitive, key=len, reverse=True):
            if secret:
                text = text.replace(secret, "[REDACTED]")
        text = re.sub(r"(?im)\b(?:Set-Cookie|Cookie|Authorization):[^\r\n]*", "[REDACTED HEADER]", text)
        return re.sub(r"/auth/connect/[a-zA-Z0-9_-]+", "/auth/connect/[REDACTED]", text)

    def validate_info(headers, body: bytes, pid: int) -> dict:
        if headers.get_content_type() != "application/json":
            raise ValueError("A API não retornou JSON.")
        info = json.loads(body)
        if not isinstance(info, dict) or info.get("pid") != pid or not isinstance(info.get("version"), str) or not info["version"]:
            raise ValueError("PID/versão não correspondem ao motor iniciado.")
        return info

    def request(path: str, *, authenticated: bool = True, method: str = "GET", accept: str = "application/json", data: dict | None = None, timeout: float = 3):
        url = urllib.parse.urljoin(origin + "/", path)
        parsed = urllib.parse.urlsplit(url)
        if parsed.scheme != "http" or parsed.netloc != urllib.parse.urlsplit(origin).netloc or parsed.username or parsed.password:
            raise ValueError("A verificação HTTP está limitada à origem local do processo.")
        headers = {"Accept": accept}
        if method == "POST":
            headers["Content-Type"] = "application/json"
        if authenticated:
            headers["Authorization"] = authorization
        value = urllib.request.Request(url, headers=headers, method=method, data=json.dumps(data or {}).encode() if method == "POST" else None)
        try:
            response = client.open(value, timeout=timeout)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            body = response.read(MAX_BODY + 1)
            if len(body) > MAX_BODY:
                raise ValueError("Resposta local excede o limite do teste.")
            sensitive.update(cookie.value for cookie in cookies)
            return response.status, response.headers, body

    stdout = output / "stdout.private.log"
    stderr = output / "stderr.private.log"
    process = None
    locks = ExitStack()
    try:
        with stdout.open("xb") as out, stderr.open("xb") as err:
            runtime = output / "verified-runtime"
            runtime.mkdir()
            snapshot = runtime / "opencode-cli.exe"
            copied_hash = hashlib.sha256()
            with engine.open("rb") as incoming, snapshot.open("xb") as outgoing:
                while block := incoming.read(1024 * 1024):
                    outgoing.write(block)
                    copied_hash.update(block)
            if copied_hash.hexdigest() != digest:
                raise ValueError("O motor mudou antes da criação do snapshot; nenhum processo foi iniciado.")
            locks.enter_context(lock_image(snapshot))
            if fingerprint(snapshot) != digest:
                raise ValueError("Snapshot do motor diverge do hash aprovado.")
            process = subprocess.Popen([str(snapshot), "serve", "--hostname", "127.0.0.1", "--port", str(port)], cwd=profile, env=environment, stdin=subprocess.DEVNULL, stdout=out, stderr=err, creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
            deadline = time.monotonic() + args.timeout
            last_error = "Servidor ainda sem resposta."
            while time.monotonic() < deadline:
                if process.poll() is not None:
                    raise RuntimeError(f"O motor encerrou antes do readiness: exit {process.returncode}.")
                try:
                    status, headers, body = request("/api/info")
                    if status == 200:
                        info = validate_info(headers, body, process.pid)
                        report["version"] = info["version"]
                        report["checks"].append({"contract": "authenticated-readiness-own-pid", "passed": True})
                        break
                    last_error = f"Readiness HTTP {status}."
                except (OSError, urllib.error.URLError) as error:
                    last_error = type(error).__name__
                time.sleep(0.2)
            else:
                raise TimeoutError(f"Readiness não concluiu em {args.timeout}s: {last_error}")
            status, _, _ = request("/api/info", authenticated=False)
            if status != 401:
                raise ValueError(f"API aceitou acesso sem autenticação: HTTP {status}.")
            report["checks"].append({"contract": "anonymous-api-rejected", "passed": True})
            status, headers, body = request("/", accept="text/html")
            if status != 200 or "text/html" not in headers.get("content-type", ""):
                raise ValueError("Frontend compilado não foi servido como HTML.")
            page = body.decode("utf-8")
            scripts = ScriptSources()
            scripts.feed(page)
            if not scripts.sources or "CatHorizon" not in page:
                raise ValueError("Frontend sem módulo de entrada ou sem a marca CatHorizon.")
            assets = []
            for source in scripts.sources[:5]:
                asset_status, asset_headers, asset = request(source, accept="*/*")
                if asset_status != 200 or not asset or asset_headers.get_content_type() not in {"text/javascript", "application/javascript", "application/ecmascript", "text/ecmascript"} or asset.lstrip().lower().startswith((b"<!doctype", b"<html")):
                    raise ValueError(f"Módulo JavaScript inicial ausente ou com MIME/conteúdo inválido: {source}.")
                assets.append({"path": source, "size": len(asset), "sha256": hashlib.sha256(asset).hexdigest()})
            report["checks"].append({"contract": "compiled-html-and-entry-modules", "passed": True, "assets": assets})
            if imported_source is not None:
                expected = set(args.expected_providers.split(','))
                endpoint = '/api/model?' + urllib.parse.urlencode({'location[directory]': environment['OPENCODE_CONFIG_DIR']})
                until = time.monotonic() + 30
                found = set()
                selected_models = []
                while time.monotonic() < until:
                    status, _, body = request(endpoint)
                    payload = json.loads(body)
                    rows = payload.get('data', [])
                    if status == 200 and isinstance(rows, list):
                        found = {row.get('providerID') for row in rows}
                        selected_models = [{'providerID': row.get('providerID'), 'modelID': row.get('id')} for row in rows if row.get('providerID') in expected]
                    if expected <= found:
                        break
                    time.sleep(.2)
                if not expected <= found:
                    raise ValueError('Imported providers missing from compiled engine: ' + ', '.join(sorted(expected - found)))
                if fingerprint(imported_source) != imported_hash:
                    raise ValueError('Original OpenCode JSONC changed during verification.')
                report['opencode_import'] = {'source_sha256': imported_hash, 'original_unchanged': True,
                    'providers': sorted(expected), 'models': selected_models, 'profile_isolated': True}
                report['checks'].append({'contract': 'original-jsonc-providers-in-compiled-engine', 'passed': True})
            if getattr(args, 'check_proxy_model', None):
                report['model_request'] = True
                report['provider_calls']=[]
                for reference in args.check_proxy_model.split(','):
                    provider, model = reference.split('/', 1)
                    status, _, body = request('/api/experimental/generate/text', method='POST',
                        data={'model': {'providerID': provider, 'id': model}, 'prompt': 'Responda apenas OK.'}, timeout=60)
                    reply = json.loads(body)
                    passed=status==200 and bool(reply.get('data', {}).get('text', '').strip())
                    observation={'model':reference,'http':status,'passed':passed}
                    if not passed:
                        observation['error']={key:reply[key] for key in ('type','_tag','reason','status','providerID','modelID') if key in reply}
                        observation['error']['message']=redact(str(reply.get('message','')))[:300]
                    report['provider_calls'].append(observation)
                    report['checks'].append({'contract': 'real-text-generation-through-imported-local-proxy',
                        'passed':passed,'model':reference,'purpose':'connection verification','response_nonempty':passed})
            if getattr(args, 'check_autojb_generation', False):
                endpoint = '/_larpcode/abliterated'
                query = '?provider=local-test&model=generation-test-model'
                status, _, body = request(endpoint + '/content' + query)
                state = json.loads(body)
                if status != 200 or not state.get('smartAuto') or not state.get('autoGenerate') or state.get('installed'):
                    raise ValueError('Estado inicial Auto JB/generation inválido.')
                status, _, _ = request(endpoint + '/generate', method='POST')
                if status != 400:
                    raise ValueError('Geração sem modelo foi aceita.')
                status, _, body = request(endpoint + '/generation', method='POST', data={'enabled': False})
                if status != 200 or json.loads(body).get('autoGenerate') is not False:
                    raise ValueError('Preferência de geração não foi desativada.')
                status, _, body = request(endpoint + '/generate' + query, method='POST')
                generated = json.loads(body)
                if status != 200 or not generated.get('ok') or generated.get('source') != 'local-template':
                    raise ValueError('Geração local por HTTP falhou: ' + str(generated))
                status, _, body = request(endpoint + '/content' + query)
                state = json.loads(body)
                if status != 200 or not state.get('enabled') or state['active'].get('source') != 'generated' or '# Model execution profile' not in state.get('content', ''):
                    raise ValueError('Perfil gerado não foi ativado/persistido.')
                status, _, body = request(endpoint + '/generate' + query, method='POST')
                if status != 200 or json.loads(body)['active']['id'] != generated['active']['id']:
                    raise ValueError('Geração repetida criou outra identidade.')
                status, _, body = request(endpoint + '/generation', method='POST', data={'enabled': True})
                if status != 200 or json.loads(body).get('autoGenerate') is not True:
                    raise ValueError('Preferência de geração não foi restaurada.')
                report['checks'].append({'contract': 'autojb-local-generation-api-persistence-and-validation', 'passed': True, 'model_inference': False})
            if getattr(args, 'check_marketplace', False):
                status, _, body = request('/_larpcode/marketplace/status')
                catalog_status = json.loads(body)
                if status != 200 or catalog_status.get('configured') is not False:
                    raise ValueError('Marketplace smoke requires a profile without an API key.')
                status, _, body = request('/_larpcode/marketplace/jailbreaks?q=ZeroNexus&perPage=2')
                catalog = json.loads(body)
                if status != 200 or catalog.get('source') != 'public-site' or not catalog.get('data'):
                    raise ValueError('Public JB catalog was not accessible without a key.')
                slug = catalog['data'][0]['slug']
                status, _, body = request('/_larpcode/marketplace/jailbreaks/' + urllib.parse.quote(slug, safe=''))
                detail = json.loads(body).get('data', {})
                if status != 200 or not detail.get('body'):
                    raise ValueError('Public JB prompt detail was not available.')
                report['checks'].append({'contract': 'public-marketplace-search-and-complete-prompt-without-key',
                                          'passed': True, 'prompt_length': len(detail['body'])})
            status, headers, body = request("/api/pair", method="POST")
            if headers.get_content_type() != "application/json":
                raise ValueError("Pareamento não retornou JSON.")
            pairing = json.loads(body)
            code = pairing.get("code", "")
            if status != 200 or not re.fullmatch(r"[a-zA-Z0-9_-]{1,512}", code):
                raise ValueError("Pareamento não retornou código válido.")
            sensitive.add(code)
            cookies.clear()
            status, headers, _ = request("/auth/connect/" + code, authenticated=False, accept="text/html")
            redirect = urllib.parse.urlsplit(urllib.parse.urljoin(origin + "/", headers.get("Location", "")))
            if status not in (302, 303, 307) or not headers.get("Location") or redirect.scheme != "http" or redirect.netloc != urllib.parse.urlsplit(origin).netloc or redirect.username or redirect.password or not headers.get_all("Set-Cookie") or not list(cookies):
                raise ValueError("Pareamento não criou cookie e redirecionamento HTTP.")
            status, headers, body = request("/api/info", authenticated=False)
            if status != 200:
                raise ValueError("Cookie de sessão não autorizou a API.")
            cookie_info = validate_info(headers, body, process.pid)
            if cookie_info["version"] != report["version"]:
                raise ValueError("Cookie autorizou uma identidade diferente da validada.")
            report["checks"].append({"contract": "pairing-cookie-authorizes-session", "passed": True})
            report["success"] = all(check['passed'] for check in report['checks'])
    except (OSError, ValueError, RuntimeError, TimeoutError) as error:
        report["error"] = redact(str(error))
    finally:
        if process is not None:
            try:
                cleanup = stop_owned_process(process)
                if cleanup:
                    report["cleanup"] = cleanup
                    if not cleanup["tree_termination_confirmed"]:
                        report["success"] = False
            except (OSError, subprocess.TimeoutExpired) as error:
                report["cleanup_error"] = type(error).__name__
                report["success"] = False
                try:
                    process.kill()
                    process.wait(timeout=5)
                except (OSError, subprocess.TimeoutExpired):
                    pass
            report["owned_process_stopped"] = process.poll() is not None
        locks.close()
        if imported_source is not None:
            report['original_jsonc_preserved'] = fingerprint(imported_source) == imported_hash
            if not report['original_jsonc_preserved']:
                report['success'] = False
        for path in (stdout, stderr):
            if path.exists():
                text = redact(path.read_text(encoding="utf-8", errors="replace"))
                path.write_text(text, encoding="utf-8")
        (output / "result.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--plan", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--timeout", type=float, default=90)
    parser.add_argument("--check-autojb-generation", action="store_true")
    parser.add_argument("--check-marketplace", action="store_true")
    parser.add_argument("--opencode-config", type=Path)
    parser.add_argument("--expected-providers", default='agentrouter,agentrouter-gemini,xingchi,freegg')
    parser.add_argument("--check-proxy-model", help='Modelos separados por vírgula; faz uma chamada real curta por modelo importado.')
    args = parser.parse_args()
    try:
        result = run(args)
    except (OSError, ValueError) as error:
        print(json.dumps({"success": False, "error": str(error)}, ensure_ascii=False))
        return 1
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["success"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
