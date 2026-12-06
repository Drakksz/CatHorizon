#!/usr/bin/env python3
"""Contraexemplos do harness, sem iniciar motores ou outros binários de produto.

Uso de CatHorizon:
    python -B -I tools/test_smoke_engine.py --report-json analysis/smoke-validation.json --report-md analysis/smoke-validation.md

Popen é substituído por um objeto Python. O único servidor é uma fixture HTTP
stdlib temporária em loopback. Nenhum teste chama main(), CLI ou o produto.
Os segredos usados aqui são marcadores sintéticos; corpos e tokens não são
incluídos nos diagnósticos. Cada teste cobre um contraexemplo independente.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
from http.server import BaseHTTPRequestHandler, HTTPServer
import importlib.util
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import threading
import unittest
from unittest import mock


PROJECT = Path(__file__).resolve().parents[1]
SUBJECT_PATH = PROJECT / "tools" / "smoke_engine.py"
BASELINE_PATH = PROJECT / "analysis" / "runtime-public-01" / "result.json"
SPEC = importlib.util.spec_from_file_location("smoke_under_review", SUBJECT_PATH)
if SPEC is None or SPEC.loader is None:
    raise RuntimeError("Não foi possível importar o harness.")
SUBJECT = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SUBJECT)


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


class FakeOwnedProcess:
    """Não representa nem sinaliza um processo do sistema operacional."""

    pid = 987654321

    def __init__(self) -> None:
        self.returncode = None
        self.stops = 0
        self.kills = 0
        self.launch_sha256: str | None = None

    def poll(self) -> int | None:
        return self.returncode

    def terminate(self) -> None:
        self.stops += 1
        self.returncode = 0

    def kill(self) -> None:
        self.kills += 1
        self.returncode = -1

    def wait(self, timeout: float | None = None) -> int:
        if self.returncode is None:
            raise subprocess.TimeoutExpired("processo sintetico", timeout)
        return self.returncode


class SmokeCounterexamples(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary = tempfile.TemporaryDirectory(prefix="cathorizon-smoke-fixture-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.engine = self.root / "never-executed.fixture"
        self.engine.write_bytes(b"Dados sinteticos; nao sao um executavel.")
        self.expected_hash = sha256(self.engine.read_bytes())
        self.plan = self.root / "plan.json"
        self.plan.write_text(json.dumps({
            "environment": {"OPENCODE_DISABLE_MODELS_FETCH": "1", "OPENCODE_DISABLE_AUTOUPDATE": "1"},
            "configuration": {},
        }), encoding="utf-8")
        self.output = self.root / "observations"
        self.process = FakeOwnedProcess()
        self.server: HTTPServer | None = None
        self.thread: threading.Thread | None = None
        self.requests: list[dict] = []
        self.escaped_connections = 0
        self.http_errors: list[str] = []
        self.addCleanup(self.stop_fixture)

    def stop_fixture(self) -> None:
        if self.server is not None:
            self.server.shutdown()
            self.server.server_close()
        if self.thread is not None:
            self.thread.join(timeout=2)

    def exercise(self, mode: str, *, cleanup_timeout: bool = False, mutate_engine: bool = False) -> dict:
        """Executa somente a lógica Python sob substituição estrita de Popen."""
        fixture = self
        password = "fixture-password-never-real"
        authorization = "Basic " + base64.b64encode(("opencode:" + password).encode()).decode()
        session = "fixture-session-never-real"
        pair_code = "fixture-pair-code-never-real"
        html = b'<!doctype html><title>CatHorizon</title><script type="module" src="/entry.js"></script>'
        state = {"pair_set_cookie": False, "final_response_html": False, "asset_is_html": False}

        class Handler(BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"

            def log_message(self, format: str, *args: object) -> None:
                pass

            def respond(self, status: int, body: bytes = b"", *, content_type: str = "application/json", cookie: bool = False, location: str | None = None) -> None:
                self.send_response(status)
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Connection", "close")
                if cookie:
                    self.send_header("Set-Cookie", f"session={session}; Path=/; HttpOnly; SameSite=Lax")
                if location is not None:
                    self.send_header("Location", location)
                self.end_headers()
                self.wfile.write(body)

            def do_GET(self) -> None:
                basic = self.headers.get("Authorization") == authorization
                has_cookie = f"session={session}" in self.headers.get("Cookie", "")
                fixture.requests.append({"path": self.path, "basic": basic, "cookie": has_cookie})
                if self.path == "/api/info":
                    if not basic and not has_cookie:
                        self.respond(401, b'{"error":"unauthorized"}')
                    elif has_cookie and not basic and mode == "cookie-api-html":
                        state["final_response_html"] = True
                        self.respond(200, b"<html>Login necessario</html>", content_type="text/html")
                    else:
                        self.respond(200, json.dumps({"pid": fixture.process.pid, "version": "fixture-only"}).encode())
                elif self.path == "/":
                    self.respond(200, html, content_type="text/html", cookie=mode == "old-cookie")
                elif self.path == "/entry.js":
                    fallback = mode == "html-instead-of-js"
                    state["asset_is_html"] = fallback
                    self.respond(200, html if fallback else b"export const fixture = true;", content_type="text/html" if fallback else "text/javascript")
                elif self.path == "/auth/connect/" + pair_code:
                    issue_cookie = mode != "old-cookie"
                    state["pair_set_cookie"] = issue_cookie
                    location = "https://fixture.invalid/unrelated" if mode == "external-redirect" else "/"
                    self.respond(302, cookie=issue_cookie, location=location)
                else:
                    self.respond(404, b'{"error":"not found"}')

            def do_POST(self) -> None:
                count = int(self.headers.get("Content-Length", "0"))
                self.rfile.read(count)
                if self.path == "/api/pair" and self.headers.get("Authorization") == authorization:
                    self.respond(200, json.dumps({"code": pair_code}).encode())
                else:
                    self.respond(401, b'{"error":"unauthorized"}')

        class FixtureServer(HTTPServer):
            def handle_error(self, request: object, client_address: object) -> None:
                fixture.http_errors.append("Erro interno na fixture HTTP.")

        def fake_popen(arguments: list[str], **kwargs: object) -> FakeOwnedProcess:
            launched = Path(arguments[0])
            if not launched.is_relative_to(self.root):
                raise RuntimeError("A fixture recusou um caminho de produto externo.")
            self.process.launch_sha256 = sha256(launched.read_bytes())
            port = int(arguments[arguments.index("--port") + 1])
            self.server = FixtureServer(("127.0.0.1", port), Handler)
            self.thread = threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True)
            self.thread.start()
            if cleanup_timeout:
                kwargs["stdout"].write((password + "\n" + authorization + "\n").encode())
                kwargs["stdout"].flush()
            if mode == "sensitive-logs":
                kwargs["stdout"].write(("/auth/connect/" + pair_code + "\nCookie: session=" + session + "\n").encode())
                kwargs["stdout"].flush()
            return self.process

        real_prepare = SUBJECT.prepare_environment

        def prepare(*args: object) -> dict:
            environment = real_prepare(*args)
            if mutate_engine:
                self.engine.write_bytes(b"Outros dados depois do hash; nunca executados.")
            return environment

        real_connect = socket.create_connection

        def restricted_connect(address: tuple, *args: object, **kwargs: object) -> socket.socket:
            if self.server is None or address[0] != "127.0.0.1" or address[1] != self.server.server_port:
                self.escaped_connections += 1
                raise OSError("A fixture bloqueou conexão fora do loopback autorizado.")
            return real_connect(address, *args, **kwargs)

        args = argparse.Namespace(engine=self.engine, sha256=self.expected_hash, plan=self.plan, output=self.output, timeout=2)
        raised = None
        report = None
        with mock.patch.object(SUBJECT.subprocess, "Popen", side_effect=fake_popen) as popen, \
             mock.patch.object(SUBJECT.secrets, "token_urlsafe", return_value=password), \
             mock.patch.object(SUBJECT, "prepare_environment", side_effect=prepare), \
             mock.patch.object(socket, "create_connection", side_effect=restricted_connect):
            if cleanup_timeout:
                cleanup = mock.patch.object(SUBJECT.subprocess, "run", side_effect=subprocess.TimeoutExpired("taskkill sintetico", 15))
            else:
                cleanup = mock.patch.object(SUBJECT, "stop_owned_process", side_effect=lambda process: process.terminate())
            with cleanup:
                try:
                    report = SUBJECT.run(args)
                except (OSError, ValueError, RuntimeError, subprocess.TimeoutExpired) as error:
                    raised = type(error).__name__
            self.assertEqual(popen.call_count, 0 if mutate_engine else 1, "Uma entrada adulterada deve ser recusada antes do lançamento.")
        self.assertEqual(self.escaped_connections, 0, "Houve tentativa de acesso fora da fixture local.")
        self.assertEqual(self.http_errors, [], "A fixture HTTP sofreu um erro não relacionado ao contrato.")
        if not cleanup_timeout and not mutate_engine:
            self.assertIsNone(raised, "Uma exceção não relacionada impediu o contraexemplo.")
            self.assertTrue(report["owned_process_stopped"])
            self.assertEqual(self.process.stops, 1, "O cleanup deve atingir somente o objeto criado, uma vez.")
            checks = {check["contract"] for check in report["checks"] if check["passed"]}
            self.assertIn("authenticated-readiness-own-pid", checks)
            self.assertIn("anonymous-api-rejected", checks)
        return {
            "report": report, "raised": raised, "state": state,
            "password": password, "authorization": authorization,
            "session": session, "pair_code": pair_code,
        }

    def test_html_de_fallback_nao_comprova_modulo_javascript(self) -> None:
        outcome = self.exercise("html-instead-of-js")
        self.assertTrue(outcome["state"]["asset_is_html"])
        self.assertFalse(outcome["report"]["success"], "O frontend passou com HTML text/html no lugar do módulo JavaScript.")

    def test_cookie_anterior_nao_comprova_pareamento(self) -> None:
        outcome = self.exercise("old-cookie")
        self.assertFalse(outcome["state"]["pair_set_cookie"])
        final = [request for request in self.requests if request["path"] == "/api/info"][-1]
        self.assertFalse(final["cookie"], "Cookie anterior não pode autorizar a prova de pareamento.")
        self.assertFalse(outcome["report"]["success"], "O pareamento passou sem criar cookie; reutilizou a sessão recebida no frontend.")

    def test_redirecionamento_externo_nao_comprova_connect_local(self) -> None:
        outcome = self.exercise("external-redirect")
        self.assertFalse(outcome["report"]["success"], "Connect redirecionou para outra origem e o contrato de pareamento passou.")

    def test_html_200_nao_comprova_api_autorizada_por_cookie(self) -> None:
        outcome = self.exercise("cookie-api-html")
        self.assertTrue(outcome["state"]["final_response_html"])
        self.assertFalse(outcome["report"]["success"], "Uma página HTML de login com HTTP 200 foi aceita como API autorizada por cookie.")

    def test_hash_reportado_corresponde_aos_bytes_na_criacao_do_processo(self) -> None:
        outcome = self.exercise("normal", mutate_engine=True)
        report = outcome["report"]
        self.assertTrue(
            not report["success"] or report["engine_sha256"] == self.process.launch_sha256,
            "O stub de Popen observou bytes diferentes do hash registrado no relatório aprovado.",
        )
        self.assertIsNone(self.process.launch_sha256, "O arquivo adulterado não deve chegar a Popen.")

    def test_contratos_validos_passam_com_snapshot_verificado(self) -> None:
        outcome = self.exercise("normal")
        self.assertTrue(outcome["report"]["success"])
        self.assertEqual(outcome["report"]["engine_sha256"], self.process.launch_sha256)

    def test_timeout_de_cleanup_nao_impede_fallback_redacao_e_relatorio(self) -> None:
        outcome = self.exercise("normal", cleanup_timeout=True)
        log = (self.output / "stdout.private.log").read_bytes()
        unsafe = outcome["password"].encode() in log or outcome["authorization"].encode() in log
        observations = {
            "exception_escaped": outcome["raised"] is not None,
            "fallback_stopped_owned_process": self.process.poll() is not None,
            "result_written": (self.output / "result.json").is_file(),
            "logs_redacted": not unsafe,
        }
        self.assertEqual(observations, {
            "exception_escaped": False, "fallback_stopped_owned_process": True,
            "result_written": True, "logs_redacted": True,
        }, "Timeout do taskkill interrompeu as garantias de cleanup e sanitização.")

    def test_tokens_de_cookie_e_pareamento_nao_permanecem_nos_logs(self) -> None:
        outcome = self.exercise("sensitive-logs")
        log = (self.output / "stdout.private.log").read_bytes()
        leaked = outcome["session"].encode() in log or outcome["pair_code"].encode() in log
        self.assertFalse(leaked, "A sanitização preservou tokens sintéticos de sessão e pareamento.")


FINDINGS = (
    {
        "id": "SMK-001", "severity": "P2", "lines": [192, 193, 196],
        "summary": "HTML de fallback é aceito como módulo inicial compilado.",
        "evidence": "A fixture serviu text/html em /entry.js, com o próprio index HTML no corpo. Todos os contratos e success=True foram registrados, embora um módulo de browser não possa carregar esse MIME.",
        "tests": ["test_html_de_fallback_nao_comprova_modulo_javascript"],
    },
    {
        "id": "SMK-002", "severity": "P2", "lines": [124, 125, 202, 203, 204],
        "summary": "Cookie prévio e redirecionamento externo não invalidam a conclusão de pareamento.",
        "evidence": "Dois contraexemplos passaram: connect sem Set-Cookie reutilizou sessão obtida no frontend; connect com Location em outra origem também resultou em success=True. NoRedirect impediu qualquer navegação externa durante o teste.",
        "tests": ["test_cookie_anterior_nao_comprova_pareamento", "test_redirecionamento_externo_nao_comprova_connect_local"],
    },
    {
        "id": "SMK-003", "severity": "P2", "lines": [205, 206, 207, 208],
        "summary": "HTTP 200 com HTML de login comprova indevidamente autorização da API por cookie.",
        "evidence": "Após connect, /api/info respondeu text/html com uma página de login, sem JSON, PID ou versão. O contrato pairing-cookie-authorizes-session e success=True foram registrados.",
        "tests": ["test_html_200_nao_comprova_api_autorizada_por_cookie"],
    },
    {
        "id": "SMK-004", "severity": "P2", "lines": [108, 109, 110, 127, 157],
        "summary": "O hash aprovado pode pertencer a bytes diferentes dos observados no lançamento.",
        "evidence": "O arquivo temporário foi substituído depois de fingerprint e antes de Popen. O stub observou o novo hash, mas o relatório aprovado manteve o antigo. Nenhum executável foi iniciado.",
        "tests": ["test_hash_reportado_corresponde_aos_bytes_na_criacao_do_processo"],
    },
    {
        "id": "SMK-005", "severity": "P1", "lines": [97, 100, 214, 218, 220],
        "summary": "Timeout de taskkill aborta fallback, sanitização e gravação do resultado.",
        "evidence": "TimeoutExpired sintético de subprocess.run propagou pelo finally; o objeto de processo continuou ativo, result.json não foi gravado e o log manteve senha/Authorization sintéticos em texto claro.",
        "tests": ["test_timeout_de_cleanup_nao_impede_fallback_redacao_e_relatorio"],
    },
    {
        "id": "SMK-006", "severity": "P2", "lines": [198, 199, 218, 219],
        "summary": "A redação de logs não remove os tokens de pareamento e sessão.",
        "evidence": "Com fluxo HTTP válido e cleanup concluído, stdout contendo o caminho auth/connect e Cookie: session preservou os tokens sintéticos; a redação cobre somente senha e Authorization completos.",
        "tests": ["test_tokens_de_cookie_e_pareamento_nao_permanecem_nos_logs"],
    },
)


class RecordingResult(unittest.TextTestResult):
    def __init__(self, *args: object, **kwargs: object) -> None:
        super().__init__(*args, **kwargs)
        self.records: list[dict] = []

    def addSuccess(self, test: unittest.TestCase) -> None:
        super().addSuccess(test)
        self.records.append({"test": test.id().split(".")[-1], "status": "passed"})

    def addFailure(self, test: unittest.TestCase, error: tuple) -> None:
        super().addFailure(test, error)
        self.records.append({"test": test.id().split(".")[-1], "status": "failed", "detail": self._exc_info_to_string(error, test)})

    def addError(self, test: unittest.TestCase, error: tuple) -> None:
        super().addError(test, error)
        self.records.append({"test": test.id().split(".")[-1], "status": "error", "detail": self._exc_info_to_string(error, test)})


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report-json", type=Path)
    parser.add_argument("--report-md", type=Path)
    args = parser.parse_args()
    before = sha256(SUBJECT_PATH.read_bytes())
    baseline_bytes = BASELINE_PATH.read_bytes()
    baseline = json.loads(baseline_bytes)
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(SmokeCounterexamples)
    result = unittest.TextTestRunner(verbosity=2, resultclass=RecordingResult).run(suite)
    after = sha256(SUBJECT_PATH.read_bytes())
    failed = {record["test"] for record in result.records if record["status"] == "failed"}
    findings = [finding for finding in FINDINGS if any(test in failed for test in finding["tests"])]
    report = {
        "schema_version": 1, "subject": "tools/smoke_engine.py",
        "subject_sha256_before": before, "subject_sha256_after": after,
        "subject_unchanged": before == after,
        "command": "python -B -I tools/test_smoke_engine.py --report-json analysis/smoke-validation.json --report-md analysis/smoke-validation.md",
        "python": sys.version.split()[0], "tests_run": result.testsRun,
        "failures": len(result.failures), "errors": len(result.errors),
        "successful": result.wasSuccessful() and before == after,
        "findings": findings, "tests": result.records,
        "baseline_evidence": {
            "path": "analysis/runtime-public-01/result.json", "sha256": sha256(baseline_bytes),
            "unchanged": BASELINE_PATH.read_bytes() == baseline_bytes,
            "success_recorded": baseline.get("success"),
            "passed_contracts": [check["contract"] for check in baseline.get("checks", []) if check.get("passed")],
            "owned_process_stopped_recorded": baseline.get("owned_process_stopped"),
            "scope": "Evidência do baseline público já concluído. Não demonstra que os contraexemplos ocorreram naquela execução nem estabelece paridade com o V5.",
        },
        "limitations": [
            "Popen foi substituído em todos os testes por um objeto Python; nenhum produto, builder ou script do fork foi executado e o smoke real não foi relançado.",
            "Somente fixtures HTTP stdlib em 127.0.0.1 foram iniciadas e encerradas; conexões fora da origem temporária foram bloqueadas antes da abertura.",
            "O cleanup normal dos contraexemplos HTTP usa um stub que atinge uma única vez o objeto criado. O teste de timeout usa stop_owned_process real com taskkill substituído por TimeoutExpired.",
            "Senha, Authorization, cookie e código de pareamento são marcadores sintéticos; corpos, cabeçalhos e tokens não são incluídos no relatório.",
            "Logs privados e perfis do baseline não foram lidos. Não houve acesso aos originais, source, native, recovered, builders ou ao arquivador corrigido.",
        ],
    }
    if args.report_json is not None:
        args.report_json.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if args.report_md is not None:
        lines = [
            "# Validação do harness HTTP", "",
            f"Revisão de `tools/smoke_engine.py`; SHA-256 `{before}`. Arquivo preservado: {'sim' if before == after else 'houve mudança externa'}.",
            f"Execução: {result.testsRun} contraexemplos; {len(result.failures)} falhas; {len(result.errors)} erros.", "",
            "## Falhas reproduzidas", "",
        ]
        for finding in findings:
            locations = ", ".join(str(line) for line in finding["lines"])
            lines.extend([
                f"### {finding['id']} — {finding['severity']}: {finding['summary']}", "",
                f"Linhas {locations}.", "", finding["evidence"], "",
                "Verificação: " + ", ".join(f"`{test}`" for test in finding["tests"]) + ".", "",
            ])
        lines.extend([
            "## Alcance da evidência existente", "",
            "runtime-public-01/result.json registra quatro contratos aprovados e owned_process_stopped=true no baseline público. O arquivo foi apenas lido e permaneceu preservado. Os testes demonstram limites do harness; não demonstram ocorrência dessas falhas no baseline e não estabelecem paridade ou identidade com o V5.", "",
            "## Reprodução", "", "```powershell", report["command"], "```", "",
            "## Limitações", "",
        ])
        lines.extend(f"- {limitation}" for limitation in report["limitations"])
        args.report_md.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return 0 if report["successful"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
