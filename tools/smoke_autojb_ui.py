"""One real WebView2 Auto JB toggle/persistence contract, using disposable copies.

Reuse smoke_native.py read-only. Never run its five-route suite, rebuild product,
inherit credentials, install a browser, send a prompt or operate system WARP.
The first job proves OFF -> clicked ON. The second job reuses only this profile
to prove ON reload -> clicked OFF. Both jobs are bounded and owned exclusively.
"""
from __future__ import annotations

import argparse
import asyncio
from collections import Counter
import ctypes
from ctypes import wintypes as W
from datetime import datetime, timezone
import hashlib
import importlib.metadata
import importlib.util
import ipaddress
import json
import os
from pathlib import Path
import re
import socket
import sys
import tempfile
import time
import urllib.parse

PROJECT = Path(__file__).resolve().parent.parent
TEMP = Path(r"C:\Users\Drakksz\AppData\Local\Temp\opencode")
HOST_HASH = "2c103b53c8dece3e394919763e9746fdcb1089b76d37672ab65f62c2348fb19f"
ENGINE_HASH = "6e7d725f12b67c9425910b4d7d0fc2835095ab46a22d8a1bc28c4c985ce6c1be"
STATE = "/_larpcode/abliterated"
CONTENT = "/_larpcode/abliterated/content"
TOGGLE = 'button[data-slot="larpcode-abliterated-toggle"]'
REFS = {
    "state_get": "source/packages/server/src/handlers/larpcode-reset.ts:155",
    "state_post": "source/packages/server/src/handlers/larpcode-reset.ts:175",
    "enabled_query": "source/packages/server/src/handlers/larpcode-reset.ts:179",
    "content_get": "source/packages/server/src/handlers/larpcode-reset.ts:81",
    "content_post": "source/packages/server/src/handlers/larpcode-reset.ts:104",
    "route_mount": "source/packages/server/src/routes.ts:205",
    "location_get": "source/packages/protocol/src/groups/location.ts:36",
    "draft_precondition": "source/packages/app/src/new-session/route.tsx:25",
    "storage": "source/packages/core/src/larpcode-abliterated.ts:16",
    "deployed_click": "source/packages/v5-web/assets/_assets/logo-C5YwOsu_.js:8183",
    "deployed_toggle": "source/packages/v5-web/assets/_assets/logo-C5YwOsu_.js:8256",
    "host_profile": "native/desktop/src/sidecar.rs:75",
    "discord_gate": "source/packages/server/src/larpcode-discord-rpc.ts:281",
}


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def digest(file):
    value = hashlib.sha256()
    with Path(file).open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            value.update(chunk)
    return value.hexdigest()


def write_json(file, value):
    with Path(file).open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(value, stream, ensure_ascii=False, indent=2)
        stream.write("\n")


def utc():
    return datetime.now(timezone.utc).isoformat()


def load_infra(output):
    source = PROJECT / "tools/smoke_native.py"
    raw = source.read_bytes()
    snapshot = output / "smoke_native.import.snapshot.py"
    with snapshot.open("xb") as stream:
        stream.write(raw)
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location("autojb_ui_native_infra", snapshot)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module, {"source": str(source), "snapshot": str(snapshot),
                    "sha256_at_import": hashlib.sha256(raw).hexdigest(),
                    "import_is_snapshot_of_exact_bytes": True, "modified_by_this_tool": False}


def snapshot_state(file):
    if not file.exists():
        return {"path": str(file), "present": False, "enabled": False,
                "reason": "missing file means OFF in integrated source"}
    require(file.stat().st_size <= 32768, "Unexpected large Auto JB fixture state")
    value = json.loads(file.read_text("utf-8"))
    require(isinstance(value, dict) and isinstance(value.get("enabled"), bool), "Unexpected Auto JB state shape")
    return {"path": str(file), "present": True, "sha256": digest(file), "bytes": file.stat().st_size,
            "enabled": value["enabled"], "keys": sorted(value), "selection": value.get("profile"),
            "custom_content_present": "content" in value, "raw_json": value}


def force_owned_cleanup(infra, run):
    """Do not exercise WM_CLOSE while the other harness is diagnosing it."""
    if not run or not run.job:
        return {"already_closed": True}
    before = sorted(run.pids())
    records = [{"pid": pid, "image": run.image(pid)} for pid in before]
    require(run.kernel.TerminateJobObject(run.job, 0), "Could not terminate the exclusively owned smoke job")
    if run.process:
        run.kernel.WaitForSingleObject(run.process, 4000)
    end = time.monotonic() + 4
    remaining = sorted(run.pids())
    listeners = [row for row in infra.tcp_rows() if row["pid"] in before and row["state"] == 2]
    while (remaining or listeners) and time.monotonic() < end:
        time.sleep(.05)
        remaining = sorted(run.pids())
        listeners = [row for row in infra.tcp_rows() if row["pid"] in before and row["state"] == 2]
    run.kernel.CloseHandle(run.job)
    run.job = None
    if run.process:
        run.kernel.CloseHandle(run.process)
        run.process = None
    return {"owned_processes": records, "remaining_pids": remaining, "remaining_owned_listeners": listeners,
            "terminate_job_called": True, "wm_close_called": False,
            "scope": "only this suspended-start job and its descendants; never select by name",
            "graceful_exit_tested": False}


async def phase_ui(infra, run, environment, engine, port, output, phase, state_file, workspace, report):
    from playwright.async_api import async_playwright

    stop = asyncio.Event()
    seen, connections = {}, {}
    monitor_errors, page_errors, assets, blocked = [], [], [], []
    mutations, responses = [], []
    action = {"expected": None}
    origin = {"value": None}
    report.update(phase=phase, started=utc(), host_pid=run.pid,
                  observed_processes=[], observed_tcp=[], blocked_requests=blocked,
                  mutations=mutations, autojb_http_responses=responses, checks={})
    page = None

    def discover(rows=None, pids=None):
        pids = run.pids() if pids is None else pids
        rows = infra.tcp_rows() if rows is None else rows
        engine_pids = {pid for pid in pids if (run.image(pid) or "").lower() == str(engine).lower()}
        listeners = [row for row in rows if row["pid"] in engine_pids and row["state"] == 2]
        require(len({row["local_port"] for row in listeners}) <= 1, "Unexpected second engine listener")
        if listeners:
            require(all(row["local_address"] == "127.0.0.1" for row in listeners), "Engine listener escaped IPv4 loopback")
            found = f"http://127.0.0.1:{listeners[0]['local_port']}"
            require(origin["value"] in [None, found], "Engine origin changed inside a phase")
            origin["value"] = found

    async def monitor():
        while not stop.is_set():
            try:
                pids = run.pids()
                for pid in pids:
                    image = run.image(pid)
                    if not image:
                        continue
                    require(image.lower() in [str(engine).lower(), str(engine.parent.parent / "CatHorizon.exe").lower()]
                            or Path(image).name.lower() in ["msedgewebview2.exe", "conhost.exe"],
                            "Unexpected helper process in Auto JB smoke")
                    seen[pid] = {"pid": pid, "image": image}
                rows = infra.tcp_rows()
                discover(rows, pids)
                for row in rows:
                    if row["pid"] not in pids:
                        continue
                    connections[tuple(row.values())] = row
                    if row["state"] == 2:
                        require(ipaddress.ip_address(row["local_address"]).is_loopback, "Owned listener escaped loopback")
                        if row["local_port"] != port:
                            require((run.image(row["pid"]) or "").lower() == str(engine).lower(), "Unexpected helper listener")
                    elif row["remote_port"]:
                        require(ipaddress.ip_address(row["remote_address"]).is_loopback, "Observed owned TCP outside loopback")
                require(run.alive(), "Owned staged host exited before contract completed")
            except Exception as error:
                monitor_errors.append(infra.redact(error))
                if run.job:
                    run.kernel.TerminateJobObject(run.job, 1)
                return
            await asyncio.sleep(.15)

    async def pause(seconds):
        end = time.monotonic() + seconds
        while time.monotonic() < end:
            require(not monitor_errors, "; ".join(monitor_errors))
            await asyncio.sleep(.1)

    async def routing(route):
        request = route.request
        parsed = urllib.parse.urlsplit(request.url)
        discover()
        permit, why = infra.request_allowed(request.url, request.method, origin["value"])
        if request.method not in ["GET", "HEAD", "OPTIONS"]:
            local = False
            try:
                local = infra.origin_of(request.url) == origin["value"]
            except (RuntimeError, ValueError):
                pass
            query = urllib.parse.parse_qs(parsed.query)
            # Both Auto JB routes are recognized, but this contract authorizes
            # only the two actual toggle clicks, never a profile/editor write.
            autojb_route = parsed.path in [STATE, CONTENT]
            permit = (local and autojb_route and parsed.path == STATE and request.method == "POST"
                      and action["expected"] is not None and query == {"enabled": [str(action["expected"])]}
                      and not request.post_data)
            why = "authorized_real_toggle_click" if permit else "mutation_outside_two_explicit_clicks"
            if permit:
                mutations.append({"method": "POST", "path": STATE, "query": parsed.query,
                                  "expected_enabled": bool(action["expected"]), "action": "Playwright locator.click",
                                  "monotonic": round(time.monotonic(), 3)})
                action["expected"] = None
        if permit:
            await route.continue_()
        else:
            blocked.append({"method": request.method, "url": infra.clean_url(request.url), "reason": why})
            await route.abort("blockedbyclient")

    async def websocket(route):
        permit, reason = infra.request_allowed(route.url, "GET", origin["value"])
        if permit:
            route.connect_to_server()
        else:
            blocked.append({"method": "WS", "url": infra.clean_url(route.url), "reason": reason})
            await route.close(code=1008, reason="Only this job's loopback engine is authorized")

    async def get_json(path, parameters=None):
        return await page.evaluate("""async input => {
          const url = new URL(input.path, location.origin);
          for (const [key, value] of Object.entries(input.parameters || {})) url.searchParams.set(key, value);
          const r = await fetch(url, {credentials:'same-origin', cache:'no-store'});
          const type = r.headers.get('content-type') || '';
          return {path:input.path, status:r.status, content_type:type,
                  json:type.includes('json') ? await r.json() : null};
        }""", {"path": path, "parameters": parameters or {}})

    async def state_json(label, expected):
        result = await get_json(STATE)
        require(result["status"] == 200 and result["json"]["ok"] is True, "Auto JB GET did not return real JSON 200")
        require(result["json"]["enabled"] is expected, f"Auto JB HTTP state mismatch at {label}")
        require(result["json"].get("installed") == [] and result["json"].get("smartAuto") is False,
                "Fresh smoke must have no installed JB or marketplace key")
        responses.append({"label": label, **result})
        return result

    async def toggle_snapshot(expected):
        control = page.locator(TOGGLE)
        await control.wait_for(state="visible", timeout=18000)
        end = time.monotonic() + 18
        observed = None
        while time.monotonic() < end:
            observed = await control.evaluate("""e => ({tag:e.tagName, text:e.innerText,
              aria_pressed:e.getAttribute('aria-pressed'), data_jb_active:e.getAttribute('data-jb-active'),
              disabled:e.disabled, title:e.title, label:e.getAttribute('aria-label'),
              rect:{x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y,
                    width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}})""")
            if not observed["disabled"] and observed["aria_pressed"] == str(expected).lower() and observed["data_jb_active"] == str(expected).lower():
                break
            await pause(.15)
        require(observed and observed["aria_pressed"] == str(expected).lower()
                and observed["data_jb_active"] == str(expected).lower() and not observed["disabled"],
                f"Real toggle failed to render state {expected}")
        require("Auto JB" in observed["text"] and observed["rect"]["width"] > 0, "Auto JB control not visible")
        return observed

    async def checkpoint(label, expected):
        http = await state_json(label, expected)
        control = await toggle_snapshot(expected)
        disk = snapshot_state(state_file)
        require(disk["enabled"] is expected, "Persisted file does not match HTTP/UI state")
        snap = await infra.capture(page, output, label)
        require(snap["native"]["present"] and snap["native"]["implementation"] == "independent-cathorizon-host"
                and snap["title"] == "CatHorizon", "Expected actual native bridge and title")
        record = {"name": label, "enabled": expected, "http": http, "control": control, "file": disk,
                  "screenshot": str(output / f"{label}.png"), "dom": str(output / f"{label}.dom.json")}
        write_json(output / f"{label}.state.json", record)
        report.setdefault("states", []).append(record)
        return record

    async def click(expected, label):
        action["expected"] = int(expected)
        async with page.expect_response(lambda r: urllib.parse.urlsplit(r.url).path == STATE
                                        and r.request.method == "POST", timeout=18000) as wait:
            await page.locator(TOGGLE).click(timeout=15000)
        response = await wait.value
        value = await response.json()
        require(response.status == 200 and value == {"ok": True, "enabled": expected}, "Real click POST failed")
        responses.append({"label": label + "-post", "path": STATE, "query": urllib.parse.urlsplit(response.url).query,
                          "method": "POST", "status": response.status, "json": value})
        await checkpoint(label, expected)

    monitor_task = asyncio.create_task(monitor())
    previous = dict(os.environ)
    os.environ.clear()
    os.environ.update(environment)
    try:
        deadline = time.monotonic() + 75
        endpoint = None
        while time.monotonic() < deadline:
            rows = [row for row in infra.tcp_rows() if row["state"] == 2 and row["local_port"] == port]
            if rows:
                require(all(row["pid"] in run.pids() and Path(run.image(row["pid"]) or "").name.lower() == "msedgewebview2.exe"
                            and ipaddress.ip_address(row["local_address"]).is_loopback for row in rows), "CDP ownership mismatch")
                try:
                    endpoint = await asyncio.to_thread(infra.cdp_version, port)
                    report["cdp"] = {"origin": f"http://127.0.0.1:{port}", "owner_pids": sorted({r["pid"] for r in rows})}
                    break
                except (OSError, ValueError, RuntimeError):
                    pass
            await pause(.2)
        require(endpoint, "No CDP for disposable WebView2")
        async with async_playwright() as playwright:
            browser = await playwright.chromium.connect_over_cdp(endpoint, timeout=15000)
            require(len(browser.contexts) == 1, "Expected one disposable browser context")
            context = browser.contexts[0]
            await context.route("**/*", routing)
            await context.route_web_socket("**/*", websocket)
            await context.clear_permissions()
            for candidate in context.pages:
                candidate.on("pageerror", lambda e: page_errors.append(infra.redact(e)))
                candidate.on("requestfailed", lambda r: assets.append({"url": infra.clean_url(r.url), "error": r.failure})
                             if r.resource_type in ["script", "stylesheet"] else None)
                session = await context.new_cdp_session(candidate)
                await session.send("Network.enable")
                await session.send("Network.setBypassServiceWorker", {"bypass": True})
                for permission in ["microphone", "camera"]:
                    await session.send("Browser.setPermission", {"permission": {"name": permission}, "setting": "denied"})
            while time.monotonic() < deadline:
                discover()
                for candidate in context.pages:
                    try:
                        if origin["value"] and infra.origin_of(candidate.url) == origin["value"] and "/auth/connect/" not in candidate.url:
                            page = candidate
                            break
                    except (RuntimeError, ValueError):
                        pass
                if page:
                    break
                await pause(.2)
            require(page, "Real native frontend never completed pairing")
            page.set_default_timeout(18000)
            render_end = time.monotonic() + 25
            while time.monotonic() < render_end:
                if await page.evaluate("() => document.querySelector('#root')?.children.length > 0 && document.body.innerText.length > 80"):
                    break
                await pause(.2)
            identity = await get_json("/api/info")
            require(identity["status"] == 200 and identity["json"]["pid"] in run.pids()
                    and (run.image(identity["json"]["pid"]) or "").lower() == str(engine).lower(), "Readiness PID is not our engine")
            require(identity["json"]["version"].split("+")[0] == "5.0.0", "Unexpected engine version")
            report["engine_identity"] = {"status": identity["status"], "pid": identity["json"]["pid"], "version": identity["json"]["version"]}
            report["origin"] = origin["value"]
            await state_json(phase + "-before-draft", phase == "reload")
            location = await get_json("/api/location", {"location[directory]": str(workspace)})
            report["draft_fixture"] = {"workspace": str(workspace), "status": location["status"],
                                       "backend_session_created": False, "action": "GET /api/location then real Nova sessão/New session button"}
            require(location["status"] == 200, "Empty workspace GET location failed")
            await page.goto(origin["value"] + "/", wait_until="domcontentloaded", timeout=25000)
            await pause(1.5)
            await page.get_by_role("button", name=re.compile(r"^(Nova sessão|New session)$", re.I)).first.click()
            await page.locator(TOGGLE).wait_for(state="visible", timeout=20000)
            url = urllib.parse.urlsplit(page.url)
            require(url.path == "/new-session" and "draftId" in urllib.parse.parse_qs(url.query), "Composer has no real client draft")
            report["draft_fixture"]["draft_id_present"] = True
            if phase == "first":
                await checkpoint("01-initial-off", False)
                await click(True, "02-clicked-on")
            else:
                await checkpoint("03-reloaded-on", True)
                await click(False, "04-clicked-off")
            require(not list(workspace.iterdir()), "The synthetic workspace was modified")
            await pause(.4)
            require(not monitor_errors, "; ".join(monitor_errors))
            require(not page_errors and not assets, "UI script or page errors occurred")
            external = [row for row in blocked if row["reason"] == "outside_origin"]
            require(not external, "External renderer request was attempted")
            require(len(mutations) == 1, "Expected exactly one real toggle mutation per process phase")
            report["checks"] = {"real_composer": True, "json_http_matches_ui_and_disk": True,
                                "real_click_post_200": True, "workspace_remained_empty": True,
                                "no_page_errors": True, "no_external_renderer_requests": True,
                                "only_one_authorized_mutation": True}
            report["status"] = "passed"
    except Exception:
        report["status"] = "failed"
        if page and "/auth/connect/" not in page.url:
            try:
                await infra.capture(page, output, phase + "-failure")
            except Exception:
                pass
        raise
    finally:
        stop.set()
        await monitor_task
        os.environ.clear()
        os.environ.update(previous)
        report.update(finished=utc(), observed_processes=list(seen.values()), observed_tcp=list(connections.values()),
                      monitor_errors=monitor_errors, page_errors=page_errors, asset_errors=assets)


def publish(report, replace_failed=False):
    analysis = PROJECT / "analysis"
    targets = [analysis / "autojb-ui-validation.json", analysis / "autojb-ui-validation.md"]
    if replace_failed:
        previous = json.loads(targets[0].read_text("utf-8"))
        require(previous["status"] == "failed" and previous.get("error") == "Owned smoke processes/listeners remain",
                "Only the recorded cleanup snapshot failure can be finalized without rerunning UI")
    else:
        require(not any(p.exists() for p in targets), "Auto JB UI reports already exist; refuse overwrite")
    phases = report.get("phases", [])
    states = [state for phase in phases for state in phase.get("states", [])]
    passed = report["status"] in ["passed", "passed_after_cleanup_recheck"]
    state_rows = "\n".join(f"| {s['name']} | {s['enabled']} | {s['http']['status']} | {s['control']['aria_pressed']} | `{s['file'].get('sha256','ausente')}` |" for s in states)
    screenshots = "\n".join(f"- [{s['name']}.png](<{Path(s['screenshot']).as_posix()}>) · [DOM](<{Path(s['dom']).as_posix()}>)" for s in states)
    cleanup_note = ""
    if report.get("cleanup_recheck"):
        cleanup_note = ("A execução original concluiu os quatro estados e ambos os checks de UI, mas retornou código 1 "
                        "na limpeza: job vazio e um registro TCP CDP ainda presente na primeira leitura. O resultado "
                        "bruto de falha foi preservado. Uma conferência posterior somente por leitura confirmou todos "
                        "os PIDs encerrados, todas as portas de teste sem listeners e OFF no disco. Nenhuma UI foi "
                        "reexecutada. A ferramenta passou a aguardar também os listeners dentro do mesmo limite de "
                        "quatro segundos; essa correção de limpeza não foi submetida a nova execução do produto.")
    visual_note = ("Quatro capturas foram abertas e inspecionadas pelo agente: OFF cinza, ON vermelho, ON vermelho "
                   "após restart e OFF cinza novamente. A animação do título foi capturada em andamento no segundo "
                   "PNG; o controle e seu estado estão legíveis."
                   if isinstance(report.get("screenshots_visually_inspected"), list)
                   and len(report["screenshots_visually_inspected"]) == 4
                   else "A inspeção visual das capturas permanece pendente; o teste automático não a comprova.")
    markdown = f"""# Auto JB: contrato UI real ON/OFF e persistência

**{'Contrato passou' if passed else 'Contrato não concluído'}**. Status: `{report['status']}`. {report.get('error', '')}

Executado em `{report['started']}`, com cópias descartáveis do host `{HOST_HASH}` e engine `{ENGINE_HASH}`, versão 5.0.0. Nenhum rebuild, edição de produção ou execução de instalador. A ferramenta nova é `tools/smoke_autojb_ui.py`; `tools/smoke_native.py` foi importada a partir de uma cópia dos bytes lidos, sem alteração.

O teste usa Playwright CDP anexado à WebView2 real do host. Confere PID de `/api/info` contra o job e o snapshot do engine. Cria somente workspace vazio e aba cliente de rascunho pelo GET `/api/location?location[directory]=...` e botão real “Nova sessão”. Não cria sessão de inferência nem altera DOM/storage para simular estado.

## Estados observados

| Estado | enabled HTTP | HTTP | aria-pressed real | SHA-256 do arquivo Auto JB |
|---|---|---|---|---|
{state_rows}

{'O clique ON retornou JSON enabled=true e gravou o estado. Um único reinício do job descartável, mantendo seu perfil, carregou ON no novo processo e no composer. O clique OFF retornou enabled=false e persistiu false.' if passed else 'As etapas efetivamente concluídas estão na tabela e no JSON. Etapas restantes não foram aprovadas por inferência.'}

O reinício usa `TerminateJobObject` apenas no job criado por este harness; é intencional para provar recarga a partir do disco. Não exercita WM_CLOSE nem encerra processos por nome. Não toca a instância real do usuário nem os processos de outro harness. IDs, portas, limpeza e hashes dos estados constam no JSON. O desligamento OFF foi confirmado em JSON e no arquivo; não foi realizado terceiro boot para testar OFF.

{cleanup_note}

## Rotas e contenção

As rotas reais são GET/POST `/_larpcode/abliterated` e GET/POST `/_larpcode/abliterated/content`, sem prefixo `/api`. O toggle distribuído usa POST `?enabled=1|0`. Foram permitidos somente os dois POSTs dos cliques reais; nenhuma edição de perfil/conteúdo foi solicitada. Outras mutações, WARP, Tor, STT, marketplace, probes, reset e geração são bloqueados pelo interceptor CDP. Os POSTs automáticos bloqueados permanecem listados como tentativas bloqueadas, não operações executadas.

Plano: `analysis/v5-smoke-execution-plan.json`, hash `{report.get('plan_sha256','')}`. Ambiente construído por allowlist, XDG/LOCALAPPDATA/APPDATA novos, gates de startup antes do boot; nenhuma credencial herdada. Stage contém host/CLI e manifest, sem payload Whisper/Tor/curl. WebView usa argumentos do smoke aprovado: proxy loopback fechado com bypass local, resolver externo `~NOTFOUND`, DoH/QUIC desligados, background networking desligado; câmera/microfone negados via CDP, áudio mudo.

A observação de TCP por PID é amostrada aproximadamente a cada 150 ms e o interceptor começa após o attach CDP. Isso não é firewall nem auditoria completa de DNS/UDP ou tráfego pré-attach. WARP global e suas conexões não foram alterados nem usados como resultado deste contrato. A prova WARP informada pelo main permanece externa. Não há chamada de modelo, envio de prompt, áudio, instalação, rede de provedor ou avaliação de eficácia de jailbreak remoto.

## Capturas e revisão

{screenshots or 'Nenhum estado capturado com sucesso.'}

Capturas são da WebView de teste, com DOM sanitizado. Hashes de arquivos, perfil, script, infra importada, plano e referências source estão no JSON. Diretório de evidência: `{report['output']}`. Artefatos temporários foram preservados, sem remoção de perfil pessoal. {visual_note}

## Limites

Um contrato UI, duas fases no mesmo perfil e no máximo um reinício interno. Nenhuma repetição das cinco rotas do smoke anterior. A ferramenta não valida mudanças do instalador do agente 8, autoregistro WARP, todos os perfis, hooks de modelo ou comportamento de um provedor. Os 23 testes locais anteriores não foram repetidos. Falhas e passos pendentes constam explicitamente no resultado.
"""
    encoded = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    require(json.loads(encoded)["status"] == report["status"], "Invalid report JSON")
    require("\ufffd" not in encoded + markdown, "Report contains replacement characters")
    staged_json = Path(report["output"]) / f"autojb-ui-validation.{report['status']}.json"
    staged_md = Path(report["output"]) / f"autojb-ui-validation.{report['status']}.md"
    write_json(staged_json, report)
    with staged_md.open("x", encoding="utf-8", newline="\n") as stream:
        stream.write(markdown)
    if replace_failed:
        os.replace(staged_json, targets[0])
        os.replace(staged_md, targets[1])
    else:
        for staged, target in [(staged_json, targets[0]), (staged_md, targets[1])]:
            with target.open("xb") as stream:
                stream.write(staged.read_bytes())


def finalize_existing(evidence):
    """Read evidence and process/TCP tables only. Never start or restart the app."""
    evidence = evidence.resolve()
    report = json.loads(evidence.read_text("utf-8"))
    require(report["status"] == "failed" and report.get("error") == "Owned smoke processes/listeners remain",
            "Finalization is limited to the concrete cleanup snapshot failure")
    phases = report["phases"]
    states = [state for phase in phases for state in phase["states"]]
    require(len(phases) == 2 and all(phase["status"] == "passed" and all(phase["checks"].values()) for phase in phases),
            "Actual UI phases did not both pass")
    require([s["enabled"] for s in states] == [False, True, True, False], "Incomplete actual toggle sequence")
    require(phases[0]["engine_identity"]["pid"] != phases[1]["engine_identity"]["pid"], "Engine restart not demonstrated")
    require(states[1]["file"]["sha256"] == states[2]["file"]["sha256"], "ON state changed across restart")
    require([m["query"] for p in phases for m in p["mutations"]] == ["enabled=1", "enabled=0"], "Unexpected mutations")
    for record in report["artifacts"]:
        require(digest(record["path"]) == record["sha256"], "Evidence artifact changed")
    for record in report["inputs"].values():
        require(digest(record["input"]) == digest(record["snapshot"]) == record["sha256"], "Binary identity changed")
    require(report["inputs"]["host"]["sha256"] == HOST_HASH and report["inputs"]["engine"]["sha256"] == ENGINE_HASH,
            "Unexpected product binaries")
    require(not report["source_review_changed"], "Source revision changed during contract")
    spec = importlib.util.spec_from_file_location("autojb_ui_cleanup_readonly", Path(report["infra"]["snapshot"]))
    infra = importlib.util.module_from_spec(spec)
    sys.dont_write_bytecode = True
    spec.loader.exec_module(infra)
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.OpenProcess.argtypes = [W.DWORD, W.BOOL, W.DWORD]
    kernel.OpenProcess.restype = W.HANDLE
    kernel.WaitForSingleObject.argtypes = [W.HANDLE, W.DWORD]
    kernel.WaitForSingleObject.restype = W.DWORD
    kernel.CloseHandle.argtypes = [W.HANDLE]
    pids = {x["pid"] for p in phases for x in p["cleanup"]["owned_processes"]}
    alive = []
    for pid in pids:
        ctypes.set_last_error(0)
        handle = kernel.OpenProcess(0x100000, False, pid)
        if not handle:
            require(ctypes.get_last_error() == 87, "Cannot prove recorded PID exited")
            continue
        try:
            wait = kernel.WaitForSingleObject(handle, 0)
            require(wait in [0, 0x102], "Cannot read recorded process lifecycle")
            if wait == 0x102:
                alive.append(pid)
        finally:
            kernel.CloseHandle(handle)
    ports = {int(p["cdp"]["origin"].rsplit(":", 1)[1]) for p in phases}
    ports |= {int(p["origin"].rsplit(":", 1)[1]) for p in phases}
    listeners = [row for row in infra.tcp_rows() if row["state"] == 2
                 and (row["pid"] in pids or row["local_port"] in ports)]
    require(not alive and not listeners, "Owned process or test listener remains; retain failed result")
    final = snapshot_state(Path(states[-1]["file"]["path"]))
    require(final["enabled"] is False and final["sha256"] == states[-1]["file"]["sha256"], "Final OFF was not retained")
    report["raw_execution"] = {"path": str(evidence), "sha256": digest(evidence), "status": report["status"],
                               "exit_code": 1, "error": report.pop("error"), "runtime_runs": 1,
                               "internal_restart_count": 1, "ui_rerun_count": 0}
    report["cleanup_recheck"] = {"observed_at": utc(), "kind": "read_only_OpenProcess_and_TCP_ownership_table",
                                 "pids_checked": sorted(pids), "live_pids": alive, "test_ports": sorted(ports),
                                 "remaining_listeners": listeners, "global_processes_terminated": False}
    report["harness_correction"] = {"path": str(Path(__file__).resolve()), "sha256": digest(__file__),
                                    "executed_snapshot_sha256": report["script"]["sha256"],
                                    "change": "Bounded cleanup waits for listener rows as well as job PIDs; finalizer reads prior evidence only",
                                    "product_runtime_reexecuted_after_change": False}
    profile = Path(report["profile"])
    files = [{"path": p.relative_to(profile).as_posix(), "bytes": p.stat().st_size, "sha256": digest(p)}
             for p in sorted(profile.rglob("*")) if p.is_file()]
    report["profile_after_shutdown"] = {"path": str(profile), "files": files,
        "manifest_sha256": hashlib.sha256(json.dumps(files, sort_keys=True, separators=(",", ":")).encode("utf-8")).hexdigest(),
        "method": "SHA-256 of sorted JSON list of relative paths, byte lengths and file SHA-256; no profile content exported"}
    report["final_state"] = final
    report["screenshots_visually_inspected"] = [s["screenshot"] for s in states]
    report["contract_passed"] = True
    report["status"] = "passed_after_cleanup_recheck"
    report["finalized_at"] = utc()
    report["publication_before_finalization"] = {extension: digest(PROJECT / f"analysis/autojb-ui-validation.{extension}")
                                                for extension in ["json", "md"]}
    require(all(digest(PROJECT / file) == h for file, h in report["source_review_sha256"].items()), "Reviewed source changed")
    publish(report, replace_failed=True)
    print(json.dumps({"status": report["status"], "contract_passed": True, "actual_states": 4, "ui_reruns": 0,
                      "cleanup_live_pids": alive, "cleanup_listeners": listeners, "output": report["output"]}))
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--finalize-existing", type=Path,
                        help="Finalize only a recorded cleanup snapshot failure; no runtime or UI execution")
    args = parser.parse_args()
    require(os.name == "nt", "Windows WebView2 is required")
    if args.finalize_existing:
        return finalize_existing(args.finalize_existing)
    import playwright.async_api
    output = args.output.absolute() if args.output else Path(tempfile.mkdtemp(prefix="autojb-ui-v5-", dir=TEMP))
    if args.output:
        require(not output.exists(), "Evidence output must be new")
        output.mkdir()
    infra, infra_identity = load_infra(output)
    infra.no_links(output)
    plan_file = PROJECT / "analysis/v5-smoke-execution-plan.json"
    plan = infra.check_plan(plan_file)
    host_input = PROJECT / "dist/release-5.0.0/package/CatHorizon.exe"
    engine_input = PROJECT / "dist/release-5.0.0/package/engine/opencode-cli.exe"
    stage = output / "sandbox/stage/app"
    host, engine = stage / "CatHorizon.exe", stage / "engine/opencode-cli.exe"
    report = {"schema_version": 1, "status": "prepared", "started": utc(), "output": str(output),
              "script": {"path": str(Path(__file__).resolve()), "sha256": digest(__file__)},
              "infra": infra_identity, "plan_sha256": digest(plan_file), "playwright": importlib.metadata.version("playwright"),
              "references": REFS, "runtime_executed": False, "phases": [], "contract": "real UI OFF -> ON -> process restart -> ON -> OFF persisted",
              "models_called": False, "audio_used": False, "global_warp_changed": False, "production_changed": False,
              "delegation_used": False, "five_route_suite_repeated": False, "harness_retry_budget": 1,
              "screenshots_visually_inspected": False}
    reference_hashes = {}
    for ref in REFS.values():
        file, line = ref.rsplit(":", 1)
        text = (PROJECT / file).read_text("utf-8")
        require(1 <= int(line) <= len(text.splitlines()), "Source reference no longer exists")
        reference_hashes[file] = digest(PROJECT / file)
    report["source_review_sha256"] = reference_hashes
    try:
        report["inputs"] = {"host": infra.copy_verified(host_input, host, HOST_HASH),
                            "engine": infra.copy_verified(engine_input, engine, ENGINE_HASH)}
        write_json(engine.parent / "manifest.json", {"schema_version": 1, "algorithm": "sha256", "files": [{
            "path": "opencode-cli.exe", "size": engine.stat().st_size, "sha256": ENGINE_HASH}]})
        write_json(output / "execution-plan.snapshot.json", plan)
        with (output / "smoke_autojb_ui.snapshot.py").open("xb") as stream:
            stream.write(Path(__file__).read_bytes())
        with socket.socket() as reservation:
            reservation.bind(("127.0.0.1", 0))
            port = reservation.getsockname()[1]
        environment, profile, configuration = infra.make_environment(output, plan, port)
        report["environment"] = environment
        report["configuration"] = {"path": str(configuration), "sha256": digest(configuration), "written_before_boot": True}
        report["profile"] = str(profile)
        report["stage_without_payloads"] = infra.whisper_candidates(engine, profile, environment)
        require(not (engine.parent / "deps").exists(), "Unexpected helper payloads")
        state_file = profile / "data/opencode/larpcode-abliterated.json"
        require(not state_file.exists(), "Initial Auto JB profile must be genuinely fresh")
        workspace = output / "sandbox/workspace"
        workspace.mkdir()
        report["initial_state"] = snapshot_state(state_file)
        report["profile_before_boot_files"] = [{"path": str(p.relative_to(profile)), "sha256": digest(p)}
                                                for p in profile.rglob("*") if p.is_file()]
        for phase in ["first", "reload"]:
            phase_report = {}
            report["phases"].append(phase_report)
            if phase == "reload":
                require(snapshot_state(state_file)["enabled"] is True, "ON was not persisted before restart")
            run = infra.WindowsRun()
            try:
                run.launch(host, profile, environment)
                report["runtime_executed"] = True
                asyncio.run(asyncio.wait_for(phase_ui(infra, run, environment, engine, port, output, phase,
                                                     state_file, workspace, phase_report), timeout=150))
            finally:
                phase_report["cleanup"] = force_owned_cleanup(infra, run)
                require(not phase_report["cleanup"].get("remaining_pids")
                        and not phase_report["cleanup"].get("remaining_owned_listeners"), "Owned smoke processes/listeners remain")
            write_json(output / f"{phase}-result.json", phase_report)
        require(report["phases"][0]["engine_identity"]["pid"] != report["phases"][1]["engine_identity"]["pid"], "Restart did not yield a new engine PID")
        require(snapshot_state(state_file)["enabled"] is False, "OFF is not persisted at final check")
        report["final_state"] = snapshot_state(state_file)
        report["status"] = "passed"
    except (Exception, KeyboardInterrupt) as error:
        report["status"] = "failed"
        report["error"] = infra.redact(error)
    finally:
        for key, metadata in report.get("inputs", {}).items():
            metadata["input_unchanged"] = digest(metadata["input"]) == metadata["sha256"]
            metadata["snapshot_unchanged"] = digest(metadata["snapshot"]) == metadata["sha256"]
            if not metadata["input_unchanged"] or not metadata["snapshot_unchanged"]:
                report["status"] = "failed_integrity"
        report["infra"]["sha256_after_run"] = digest(PROJECT / "tools/smoke_native.py")
        report["infra"]["same_during_run"] = report["infra"]["sha256_after_run"] == infra_identity["sha256_at_import"]
        report["script"]["sha256_after_run"] = digest(__file__)
        report["source_review_changed"] = [file for file, h in reference_hashes.items() if digest(PROJECT / file) != h]
        report["finished"] = utc()
        report["artifacts"] = [{"path": str(p), "bytes": p.stat().st_size, "sha256": digest(p)}
                               for p in output.iterdir() if p.is_file()]
        write_json(output / "result.json", report)
    publish(report)
    print(json.dumps({"status": report["status"], "phases": len(report["phases"]),
                      "states": sum(len(p.get("states", [])) for p in report["phases"]),
                      "output": str(output), "report": "analysis/autojb-ui-validation.json"}, ensure_ascii=False))
    return 0 if report["status"] == "passed" else 1


if __name__ == "__main__":
    sys.exit(main())
