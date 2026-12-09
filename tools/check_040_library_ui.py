#!/usr/bin/env python3
"""Check the JB library served by a compiled 0.4.0 engine, without source overrides.

Run with Python 3.13 after the final build. This uses a disposable profile and
workspace, real pairing, real catalog and panel, and the real client composer.
No model request, prompt download, installation or positive JB activation runs.
One consented preview request is intercepted before the engine; one selection
of an uninstalled profile reaches the real API and must be rejected unchanged.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import tempfile
import time
import urllib.parse

ROOT = Path(__file__).resolve().parents[1]
REPOSITORY = "/_larpcode/jb-repository"
PANEL = REPOSITORY + "/panel"
PINNED_REPOSITORY = "togg53192-cmd/jailbreaks"
PINNED_COMMIT = "a62a6ca25a5d3233a98e6b4ec86c743e8b04b712"
PINNED_TREE = "b72d1ecb96adbaca76c6c2c423e72c992fddba3a"
EDITOR = '[data-component="composer-editor"][contenteditable="true"]:visible'
DRAFT = "Rascunho QA da biblioteca: manter sem enviar."


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--version", default="0.4.0")
    args = parser.parse_args()
    if args.version.split("+", 1)[0] != "0.4.0":
        parser.error("This harness requires --version 0.4.0 (an optional +build suffix is accepted).")
    if not re.fullmatch(r"[a-fA-F0-9]{64}", args.sha256):
        parser.error("--sha256 must contain 64 hexadecimal characters")

    spec = importlib.util.spec_from_file_location("library_ui_infra", ROOT / "tools/check_studio_020.py")
    infra = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(infra)
    engine = args.engine.resolve()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=False)
    sensitive: set[str] = set()
    report = {
        "schema_version": 1, "tool": "tools/check_040_library_ui.py",
        "started_at_utc": datetime.now(timezone.utc).isoformat(),
        "expected_version": args.version, "engine_sha256": args.sha256.lower(),
        "scope": "compiled engine frontend and JB library, direct loopback origin",
        "source_asset_override": False, "isolated_profile": True,
        "private_credentials_used": False, "personal_profile_used": False,
        "model_request_executed": False, "prompt_download_executed": False,
        "installation_executed": False, "build_executed": False,
        "checks": [], "served_assets": [], "screenshots": [],
        "page_errors": [], "console_errors": [], "main_navigations": [],
        "blocked_mutations": [], "blocked_external": [], "blocked_websockets": 0,
        "preview_requests": [], "selection_requests": [], "generation_attempts": [],
        "ui_completed": False, "success": False,
        "limits": [
            "The catalog, iframe, composer and rejected uninstalled selection are real compiled product paths.",
            "The consented preview receives an explicit offline 403 fixture before reaching the engine; no prompt body is downloaded or installed.",
            "Positive preview, installation, activation, prompt injection and model effectiveness are not validated.",
            "Browser request guards and isolated startup settings do not constitute an operating-system network sandbox.",
            "Cleanup reuses check_studio_020; its tree status is recorded as reported by that helper, not independent Job Object evidence.",
            "Pets, access presets and menu behavior have separate QA and are not exercised here.",
        ],
    }

    def check(name, passed, detail=None, *, fatal=True):
        report["checks"].append({"check": name, "passed": bool(passed), **({"detail": detail} if detail is not None else {})})
        if not passed and fatal:
            raise AssertionError(name)

    def catalog_ok(value):
        if not isinstance(value, dict):
            return False
        rows = value.get("data")
        if not (value.get("ok") is True and value.get("repository") == PINNED_REPOSITORY
                and value.get("commit") == PINNED_COMMIT and value.get("tree") == PINNED_TREE
                and value.get("license") == "NOASSERTION" and value.get("downloadRequired") is True
                and value.get("contentIsUntrusted") is True and value.get("effectivenessVerified") is False
                and isinstance(rows, list) and len(rows) >= 2 and value.get("total") == len(rows)):
            return False
        for row in rows:
            if not isinstance(row, dict) or not isinstance(row.get("path"), str):
                return False
            expected_url = (f"https://github.com/{PINNED_REPOSITORY}/blob/{PINNED_COMMIT}/"
                            + "/".join(urllib.parse.quote(part, safe="~!*'()") for part in row["path"].split("/")))
            if not (row.get("repository") == PINNED_REPOSITORY and row.get("commit") == PINNED_COMMIT
                    and re.fullmatch(r"togg-[a-f0-9]{20}", str(row.get("slug", "")))
                    and re.fullmatch(r"[a-f0-9]{64}", str(row.get("sha256", "")))
                    and re.fullmatch(r"[a-f0-9]{40}", str(row.get("blob", "")))
                    and type(row.get("bytes")) is int and row["bytes"] > 0
                    and row.get("license") == "NOASSERTION" and row.get("sourceUrl") == expected_url
                    and not {"body", "content", "prompt"}.intersection(row)):
                return False
        return len({row["slug"] for row in rows}) == len(rows)

    started = time.monotonic()
    try:
        observed_hash = infra.sha256_file(engine)
        check("compiled_engine_identity", observed_hash == args.sha256.lower() and observed_hash != infra.REFERENCE_SHA256)
        temp_base = Path(os.environ["LOCALAPPDATA"]) / "Temp/opencode"
        with tempfile.TemporaryDirectory(prefix="cathorizon040-library-ui-", dir=temp_base) as temporary:
            scratch = Path(temporary)
            password = secrets.token_urlsafe(32)
            sensitive.add(password)
            environment = infra.build_isolated_env(scratch / "profile", password)
            config_path = Path(environment["OPENCODE_CONFIG_DIR"]) / "opencode.json"
            configuration = json.loads(config_path.read_text(encoding="utf-8"))
            configuration["plugins"] += ["-larpcode.provider.public-chat-bridge", "-larpcode.provider.web-models"]
            configuration.update(update="disable", instructions=[], permissions=[{"action": "*", "resource": "*", "effect": "deny"}])
            config_path.write_text(json.dumps(configuration), encoding="utf-8")
            environment.update(OPENCODE_CONFIG_CONTENT=json.dumps(configuration), CATHORIZON_IMPORT_OPENCODE="0",
                               OPENCODE_DISABLE_EXTERNAL_RULES="1")
            data = Path(environment["XDG_DATA_HOME"]) / "opencode"
            (data / "larpcode-abliterated.json").write_text(json.dumps({"enabled": False, "autoGenerate": False, "profile": "auto"}), encoding="utf-8")
            workspace = scratch / "JB library QA workspace"
            workspace.mkdir()
            port = infra.reserve_loopback_port({4199, 8787})
            origin = f"http://127.0.0.1:{port}"
            client = infra.LoopbackClient(origin, password, sensitive)
            sensitive.add(client.auth_header)
            process = None
            try:
                with (scratch / "stdout.log").open("wb") as stdout, (scratch / "stderr.log").open("wb") as stderr:
                    process = subprocess.Popen([str(engine), "serve", "--hostname", "127.0.0.1", "--port", str(port)],
                        cwd=scratch, env=environment, stdin=subprocess.DEVNULL, stdout=stdout, stderr=stderr,
                        creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
                deadline = time.monotonic() + 45
                while True:
                    if process.poll() is not None:
                        raise RuntimeError("The owned engine exited before readiness")
                    try:
                        code, _, info = client.json_req("/api/info", timeout=1)
                        if code == 200 and isinstance(info, dict) and info.get("pid") == process.pid:
                            break
                    except OSError:
                        pass
                    if time.monotonic() >= deadline:
                        raise TimeoutError("Owned engine readiness exceeded 45 seconds")
                    time.sleep(0.1)
                check("owned_engine_version", str(info.get("version", "")).removeprefix("v").split("+", 1)[0] == args.version.split("+", 1)[0],
                      {"observed_version": info.get("version"), "owned_pid": process.pid})
                for path in ("/", "/_assets/cathorizon-jb-library.js", "/_assets/cathorizon-jb-library.css"):
                    code, _, body = client.request(path, accept="*/*")
                    check("compiled_asset_" + path, code == 200 and bool(body))
                    report["served_assets"].append({"path": path, "sha256": hashlib.sha256(body).hexdigest(), "bytes": len(body)})
                    if path == "/":
                        html = body.decode("utf-8")
                        check("library_wiring_once", all(html.count(asset) == 1 for asset in
                              ("/_assets/cathorizon-jb-library.js", "/_assets/cathorizon-jb-library.css")))
                code, _, initial_catalog = client.json_req(REPOSITORY)
                check("pinned_metadata_catalog", code == 200 and catalog_ok(initial_catalog))
                report["catalog"] = {key: initial_catalog[key] for key in ("repository", "commit", "tree", "total", "license")}
                query = urllib.parse.urlencode({"location[directory]": str(workspace)})
                code, _, location = client.json_req("/api/location?" + query)
                check("temporary_workspace_resolved", code == 200 and isinstance(location, dict)
                      and os.path.normcase(os.path.normpath(str(location.get("directory", "")))) == os.path.normcase(str(workspace)))
                code, _, paired = client.json_req("/api/pair", method="POST")
                pair = paired.get("code") if isinstance(paired, dict) else None
                check("real_pairing_issued", code == 200 and isinstance(pair, str) and re.fullmatch(r"[A-Za-z0-9_-]{1,512}", pair))
                sensitive.add(pair)

                from playwright.sync_api import expect, sync_playwright

                phase = {"watch_navigation": False, "selection": None}

                def guard(route):
                    request = route.request
                    parsed = urllib.parse.urlsplit(request.url)
                    path = urllib.parse.unquote(parsed.path)
                    if parsed.scheme in ("about", "data", "blob"):
                        return route.continue_()
                    if f"{parsed.scheme}://{parsed.netloc}" != origin:
                        report["blocked_external"].append({"method": request.method, "host": parsed.hostname})
                        return route.abort("blockedbyclient")
                    if path in (REPOSITORY + "/preview", REPOSITORY + "/install"):
                        try:
                            posted = json.loads(request.post_data or "{}")
                        except ValueError:
                            posted = {}
                        report["preview_requests"].append({"path": path, "method": request.method, "forwarded": False,
                            "slug": posted.get("slug"), "download": posted.get("download"),
                            "acceptUnconfirmedLicense": posted.get("acceptUnconfirmedLicense")})
                        return route.fulfill(status=403, content_type="application/json", body=json.dumps({
                            "ok": False, "error": {"code": "qa_offline", "message": "QA offline: download de prompts não executado."}}))
                    if request.method not in ("GET", "HEAD", "OPTIONS"):
                        if path == REPOSITORY + "/select" and phase["selection"] is not None and request.method == "POST":
                            try:
                                posted = json.loads(request.post_data or "{}")
                            except ValueError:
                                posted = None
                            if posted == phase["selection"]:
                                phase["selection"] = None
                                report["selection_requests"].append({"path": path, "forwarded": True, "uninstalled_only": True})
                                return route.continue_()
                        report["blocked_mutations"].append({"method": request.method, "path": path})
                        if (re.search(r"/(?:session|message|messages|prompt|prompt_async|command|generate|enhance|completions|responses)(?:/|$)", path)
                                or path.startswith("/v1/")):
                            report["generation_attempts"].append(path)
                        return route.fulfill(status=403, content_type="application/json", body=json.dumps({
                            "ok": False, "error": {"code": "qa_not_executed", "message": "Efeito fora do escopo de QA; não executado."}}))
                    return route.continue_()

                def socket_guard(route):
                    report["blocked_websockets"] += 1
                    route.close(code=1008, reason="QA offline")

                def snapshot_library():
                    files = sorted((data / "jb").rglob("*")) if (data / "jb").is_dir() else []
                    return {str(path.relative_to(data)): infra.sha256_file(path) for path in files if path.is_file()}

                with sync_playwright() as pw:
                    browser = pw.chromium.launch(headless=True, env=environment, timeout=30000,
                        args=["--disable-background-networking", "--disable-component-update", "--disable-sync", "--no-default-browser-check"])
                    try:
                        context = browser.new_context(viewport={"width": 1440, "height": 1000}, locale="pt-BR", color_scheme="dark", service_workers="block")
                        context.clear_permissions()
                        context.route("**/*", guard)
                        context.route_web_socket("**/*", socket_guard)
                        page = context.new_page()
                        page.set_default_timeout(15000)
                        page.set_default_navigation_timeout(30000)
                        page.on("pageerror", lambda error: report["page_errors"].append(str(error)[:600]))
                        page.on("console", lambda message: report["console_errors"].append(message.text[:350]) if message.type == "error" else None)
                        page.on("framenavigated", lambda frame: report["main_navigations"].append(urllib.parse.urlsplit(frame.url).path)
                                if phase["watch_navigation"] and frame == page.main_frame else None)
                        page.goto(origin + "/auth/connect/" + pair, wait_until="domcontentloaded")
                        page.goto(origin + "/", wait_until="domcontentloaded")
                        expect(page).to_have_title(re.compile("CatHorizon"))
                        page.get_by_role("button", name=re.compile(r"^(Nova sess[aã]o|New session)$", re.I)).first.click()
                        editor = page.locator(EDITOR)
                        expect(editor).to_have_count(1)
                        editor.fill(DRAFT)
                        draft_url = page.url
                        check("real_client_draft", urllib.parse.urlsplit(draft_url).path == "/new-session"
                              and bool(urllib.parse.parse_qs(urllib.parse.urlsplit(draft_url).query).get("draftId")))
                        original_editor = editor.element_handle()
                        autojb_count = page.locator('[data-slot="larpcode-abliterated-toggle"]').count()
                        library_before = snapshot_library()
                        autojb_before = infra.sha256_file(data / "larpcode-abliterated.json")
                        launcher = page.get_by_role("button", name="Perfis JB", exact=True)
                        expect(launcher).to_have_count(1)
                        phase["watch_navigation"] = True

                        def response_at(path, method="GET"):
                            return lambda response: (urllib.parse.urlsplit(response.url)[:2] == urllib.parse.urlsplit(origin)[:2]
                                and urllib.parse.urlsplit(response.url).path == path and response.request.method == method)

                        def frame_now():
                            handle = page.locator("dialog.ch-jb-library iframe").element_handle()
                            frame = handle.content_frame()
                            if frame is None:
                                raise AssertionError("The real library iframe did not attach")
                            frame.wait_for_url(origin + PANEL)
                            return frame

                        def check_draft(name):
                            check(name, page.url == draft_url and original_editor.evaluate("node => node.isConnected")
                                  and page.locator(EDITOR).evaluate("(node, original) => node === original", original_editor)
                                  and page.locator(EDITOR).inner_text() == DRAFT)

                        def shot(name):
                            check("screenshot_origin_" + name, page.url == draft_url)
                            path = output / name
                            page.screenshot(path=str(path), full_page=False)
                            report["screenshots"].append({"name": name, "sha256": infra.sha256_file(path), "bytes": path.stat().st_size})

                        with page.expect_response(response_at(PANEL)) as panel_response, page.expect_response(response_at(REPOSITORY)) as catalog_response:
                            launcher.click()
                        check("real_panel_loaded_in_iframe", panel_response.value.status == 200
                              and "text/html" in panel_response.value.headers.get("content-type", ""))
                        dialog = page.locator("dialog.ch-jb-library[open]")
                        expect(dialog).to_be_visible()
                        frame = frame_now()
                        expect(frame.get_by_role("heading", name="Biblioteca de perfis", exact=True)).to_be_visible()
                        shown = catalog_response.value.json()
                        check("iframe_uses_real_pinned_catalog", catalog_response.value.status == 200 and catalog_ok(shown))
                        expect(frame.locator("#profiles option")).to_have_count(len(shown["data"]))
                        check("catalog_did_not_download_prompts", not report["preview_requests"] and snapshot_library() == library_before)
                        candidates = [row for row in shown["data"] if row.get("installed") is False]
                        check("uninstalled_catalog_choices_available", len(candidates) >= 2)
                        first, second = candidates[:2]
                        frame.locator("#profiles").select_option(first["slug"])
                        expect(frame.locator("#identity")).to_contain_text(first["sha256"])
                        expect(frame.locator("#consent")).not_to_be_checked()
                        expect(frame.locator("#enable")).not_to_be_checked()
                        expect(frame.locator("#body")).to_be_hidden()
                        shot("01-library-pinned-metadata.png")
                        for control in ("#preview", "#install"):
                            frame.locator(control).click()
                            expect(frame.locator("#result")).to_contain_text("Marque o consentimento de download primeiro.")
                            check("no_consent_no_request_" + control, not report["preview_requests"])
                        frame.locator("#consent").check()
                        frame.locator("#profiles").select_option(second["slug"])
                        expect(frame.locator("#consent")).not_to_be_checked()
                        expect(frame.locator("#body")).to_be_hidden()
                        check("changing_profile_resets_download_consent", not report["preview_requests"])
                        frame.locator("#consent").check()
                        frame.locator("#preview").click()
                        expect(frame.locator("#result")).to_contain_text("QA offline: download de prompts não executado.")
                        check("consented_preview_payload_intercepted_offline", report["preview_requests"] == [{
                            "path": REPOSITORY + "/preview", "method": "POST", "forwarded": False, "slug": second["slug"],
                            "download": True, "acceptUnconfirmedLicense": True}])
                        frame.locator("#provider").fill("qa-library")
                        frame.locator("#model").fill("uninstalled-only")
                        phase["selection"] = {"slug": second["slug"], "providerID": "qa-library", "modelID": "uninstalled-only"}
                        with page.expect_response(response_at(REPOSITORY + "/select", "POST")) as selection_response:
                            frame.locator("#select").click()
                        rejected = selection_response.value.json()
                        check("real_uninstalled_selection_rejected", selection_response.value.status == 400
                              and rejected.get("ok") is False and rejected.get("error", {}).get("code") == "invalid_input"
                              and len(report["selection_requests"]) == 1)
                        expect(frame.locator("#result")).to_contain_text(rejected["error"]["message"])
                        code, _, after_catalog = client.json_req(REPOSITORY)
                        check("rejected_selection_preserves_off_and_bindings", code == 200 and after_catalog.get("enabled") is False
                              and after_catalog.get("bindings") == initial_catalog.get("bindings")
                              and infra.sha256_file(data / "larpcode-abliterated.json") == autojb_before
                              and snapshot_library() == library_before)
                        shot("02-library-offline-consent-and-selection.png")
                        dialog.get_by_role("button", name="Fechar biblioteca", exact=True).click()
                        expect(page.locator("dialog.ch-jb-library")).to_be_hidden()
                        check_draft("header_close_preserves_composer_and_draft")
                        launcher.click()
                        expect(page.locator("dialog.ch-jb-library[open]")).to_be_visible()
                        frame = frame_now()
                        expect(frame.locator("#profiles option")).to_have_count(len(shown["data"]))
                        check("library_reopens_without_duplicate_iframe", page.locator("dialog.ch-jb-library").count() == 1
                              and page.locator("dialog.ch-jb-library iframe").count() == 1)
                        frame.get_by_role("link", name="Voltar ao CatHorizon", exact=True).click()
                        expect(page.locator("dialog.ch-jb-library")).to_be_hidden()
                        check_draft("iframe_back_closes_without_losing_composer")
                        check("existing_autojb_control_count_preserved", page.locator('[data-slot="larpcode-abliterated-toggle"]').count() == autojb_count)
                        check("library_did_not_navigate_main_app", not report["main_navigations"])
                        check("no_generation_requests", not report["generation_attempts"])
                        check("no_external_browser_requests", not report["blocked_external"])
                        check("zero_javascript_page_errors", not report["page_errors"], report["page_errors"])
                        shot("03-composer-draft-preserved.png")
                        report["ui_completed"] = True
                    finally:
                        browser.close()
                        check("browser_closed", True)
            finally:
                if process is not None:
                    cleanup = infra.stop_owned_process(process)
                    report["cleanup"] = cleanup
                    check("owned_engine_stopped", cleanup.get("exited") is True and cleanup.get("tree_termination_confirmed") is True, cleanup, fatal=False)
        check("temporary_profile_removed", not Path(temporary).exists())
        check("engine_identity_after_run", infra.sha256_file(engine) == args.sha256.lower())
        report["success"] = report["ui_completed"] and all(row["passed"] for row in report["checks"])
    except Exception as error:
        report["error"] = infra.redact_text(type(error).__name__ + ": " + str(error)[:1200], sensitive)
    finally:
        report["elapsed_seconds"] = round(time.monotonic() - started, 3)
        report["summary"] = {"passed": sum(row["passed"] for row in report["checks"]),
                             "failed": sum(not row["passed"] for row in report["checks"])}
        (output / "result.json").write_text(infra.redact_text(json.dumps(report, ensure_ascii=False, indent=2), sensitive) + "\n", encoding="utf-8")
    print(json.dumps({"success": report["success"], "summary": report["summary"], "error": report.get("error")}, ensure_ascii=False))
    return 0 if report["success"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
