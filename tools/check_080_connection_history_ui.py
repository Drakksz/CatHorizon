#!/usr/bin/env python3
"""Exercise connection editing and OpenCode JSON import in isolated browser fixtures.

The source frontend is served over loopback. No engine, installed profile,
original JSONC, real credential, migration helper or remote endpoint is used.
All reports and screenshots are private and created under Temp/opencode.
"""
from __future__ import annotations

import argparse
import base64
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import threading
import tempfile
import urllib.parse
from types import SimpleNamespace

import check_060_stability_ui as base
from check_080_compiled_panels import ui_request_guard, KEY_PATH, PROVIDER_ID

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "source/packages/v5-web/assets/_assets"
TEMP = Path(os.environ["LOCALAPPDATA"]) / "Temp/opencode"
SUBJECTS = [ASSETS / name for name in (
    "cathorizon-session-import.js", "cathorizon-provider-feedback.js", "shell-LvijhyD3.js", "shell-CmccDd-N.js",
    "index-DwT3m3xH.js", "index-DQ8o4doe.js", "dialog-Dvko5aem.js", "dialog-D6Z3-lGJ.js", "logo-_3Tz97HL.js",
    "logo-C5YwOsu_.js", "cathorizon-provider-key.js", "cathorizon-local-management.js",
)]


def transfer():
    return {
        "info": {"id": "ses_source_fixture", "title": "Conversa de fixture", "source": {"instanceId": "fixture-origin"},
            "location": {"directory": "C:/fixture/original"}, "model": {"provider": {"id": "xingchi"}, "id": "gpt-6.1-sol"}},
        "messages": [
            {"id": "msg_fixture_user", "type": "user", "text": "private synthetic transcript"},
            {"id": "msg_fixture_assistant", "type": "assistant", "content": [{"type": "text", "text": "synthetic answer"}]},
            {"id": "msg_fixture_model", "type": "model-switched", "model": {"provider": {"id": "agentrouter"}, "id": "fixture-model"}},
        ],
    }


class Handler(base.Handler):
    def do_GET(self):
        path = urllib.parse.urlsplit(self.path).path
        if path == "/" and urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query).get("entry") == ["alternate"]:
            html = (ASSETS.parent / "index.html").read_text(encoding="utf-8")
            html = html.replace('data-cathorizon-entry="/_assets/index-DwT3m3xH.js"', 'data-cathorizon-entry="/_assets/index-DQ8o4doe.js"')
            return self.reply(html.encode("utf-8"), content_type="text/html")
        if path == "/_larpcode/custom-providers":
            public = [{key: value for key, value in provider.items() if key not in ("apiKey", "apiKeys", "headers")}
                | {"apiKeyPresent": True, "keyPoolConfigured": len(provider.get("apiKeys", [])) > 1,
                   "headerNames": list(provider.get("headers", {}))} for provider in self.server.providers]
            return self.reply({"ok": True, "providers": public, "configPath": "C:/fixture/config/local.jsonc"})
        if path == "/_cathorizon/provider-proxy/provider/key":
            provider_id = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query).get("id", [""])[0]
            self.server.key_reads.append(provider_id)
            return self.reply({"ok": True, "provider": {"id": provider_id, "apiKeyPresent": True,
                "keyOverridden": self.server.key_overridden, "canRestore": self.server.key_overridden,
                "keyPoolConfigured": self.server.key_pool}})
        if path == "/_larpcode/export/sources":
            return self.reply({"ok": True, "sources": []})
        if path == "/api/integration":
            return self.reply([{"id": provider["id"], "name": provider["name"], "metadata": {"source": "config"},
                "methods": [], "connections": []} for provider in self.server.providers])
        return super().do_GET()

    def do_POST(self):
        path = urllib.parse.urlsplit(self.path).path
        if path == "/_cathorizon/provider-proxy/provider/key":
            value = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", "0")), 16384)))
            self.server.key_writes.append(value)
            if self.server.key_pool:
                return self.reply({"ok": False, "error": {"code": "key_pool_configured", "message": "fixture-key-not-for-display"}}, 409)
            if self.server.key_failure:
                return self.reply({"ok": False, "error": {"code": "credential_sync_failed", "message": value.get("apiKey", "")}}, 500)
            self.server.key_overridden = value.get("restore") is not True
            return self.reply({"ok": True, "restored": value.get("restore") is True, "provider": {
                "id": value["id"], "apiKeyPresent": True, "keyOverridden": self.server.key_overridden,
                "canRestore": self.server.key_overridden, "keyPoolConfigured": False}})
        if path == "/_cathorizon/session-migration/import":
            size = int(self.headers.get("Content-Length", "0"))
            assert size < 64 * 1024 * 1024 + 65536
            value = json.loads(self.rfile.read(size))
            self.server.imports.append(value)
            if self.server.import_failure:
                return self.reply({"error": {"message": "do not display sk-fixture-upstream-secret"}}, 400)
            duplicate = self.server.imported
            self.server.imported = True
            session = base.base.fixture_session("ses_imported_fixture", title="Conversa importada de fixture")
            session["location"]["directory"] = value["location"]["directory"]
            self.server.sessions[session["id"]] = session
            return self.reply({"sessionID": "ses_imported_fixture", "imported": not duplicate, "alreadyImported": duplicate,
                "counts": {"messages": 3}, "warnings": self.server.import_warnings})
        if path == "/_larpcode/custom-providers" or path.endswith("/probe"):
            size = int(self.headers.get("Content-Length", "0"))
            value = json.loads(self.rfile.read(min(size, 65536)))
            if path.endswith("/probe"):
                self.server.probes.append(value)
            else:
                self.server.provider_writes.append(value)
            if self.server.provider_failure:
                return self.reply({"ok": False, "error": {"code": "credential_sync_failed" if self.server.sync_failure else "rejected",
                    "message": "do not display fixture-primary fixture-secondary sk-fixture-upstream-secret"}}, 500)
            if path.endswith("/probe"):
                return self.reply({"ok": True, "models": [{"id": "fixture-model"}], "modelCalled": False})
            current = next(provider for provider in self.server.providers if provider["id"] == value["id"])
            current.update(value)
            return self.reply({"ok": True, "provider": current})
        return super().do_POST()


class Fixture(base.Fixture):
    def __init__(self):
        super().__init__()
        self.RequestHandlerClass = Handler
        self.imports, self.imported = [], False
        self.import_warnings = ["do not display sk-fixture-warning-secret"]
        self.import_failure = self.provider_failure = self.sync_failure = False
        self.key_writes, self.key_reads = [], []
        self.key_overridden = self.key_pool = self.key_failure = False
        self.providers[0].update(id="xingchi", name="Xingchi", keyPresent=True, keyCount=2, keyOverridden=False)
        self.providers.append({**self.providers[0], "id": "agentrouter", "name": "AgentRouter"})


def main():
    from playwright.sync_api import expect, sync_playwright

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.output:
        output = args.output.resolve()
        if not output.is_relative_to(TEMP.resolve()):
            parser.error("Private output must be under Temp/opencode")
        output.mkdir(parents=True, exist_ok=False)
    else:
        output = Path(tempfile.mkdtemp(prefix="cathorizon-080-ui-aux2-", dir=TEMP))
    report = {"schema_version": 1, "version": "0.8.0", "owner": "auxiliary-2", "private": True,
        "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "checks": [], "screenshots": [],
        "page_errors": [], "console_errors": [], "external_requests": [], "expected_http_errors": [],
        "expected_blocked_external": [],
        "limits": ["Source frontend and synthetic loopback API only; no compiled engine, installation or real model.",
            "No personal profile, original JSONC, real credential, database backup or migration helper is opened.",
            "Backend preservation and canonical storage belong to separate provider/migration tests."]}
    identity = lambda: {p.relative_to(ROOT).as_posix(): {"sha256": hashlib.sha256(p.read_bytes()).hexdigest(), "bytes": p.stat().st_size} for p in SUBJECTS}
    report["inputs_before"] = identity()
    service = Fixture()
    worker = threading.Thread(target=service.serve_forever, daemon=True)
    worker.start()

    def check(name, work):
        try:
            evidence = work()
            report["checks"].append({"name": name, "passed": True, **({"evidence": evidence} if evidence is not None else {})})
        except Exception as error:
            # Browser assertions may quote input values: record only a bounded class.
            report["checks"].append({"name": name, "passed": False, "error_class": type(error).__name__})

    def assert_that(value):
        assert value

    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True, args=["--disable-background-networking", "--disable-sync"])
            try:
                context = browser.new_context(locale="pt-BR", viewport={"width": 1440, "height": 1000}, service_workers="block")
                context.add_init_script("localStorage.setItem('cathorizon.onboarding.v1.state','skipped')")
                origin = f"http://127.0.0.1:{service.server_port}"
                def guard(route):
                    if route.request.url.startswith(origin + "/"):
                        return route.continue_()
                    parsed = urllib.parse.urlsplit(route.request.url)
                    target = "expected_blocked_external" if parsed.scheme == "https" and parsed.netloc == "opencode.ai" and parsed.path == "/changelog.json" else "external_requests"
                    report[target].append({"host": parsed.netloc, "path": parsed.path})
                    route.abort("blockedbyclient")
                context.route("**/*", guard)
                context.route_web_socket("**/*", lambda socket: socket.close(code=1008, reason="offline fixture"))
                page = context.new_page()
                page.set_default_timeout(8000)
                page.on("pageerror", lambda error: report["page_errors"].append(type(error).__name__))
                def console(message):
                    if message.type != "error":
                        return
                    path = urllib.parse.urlsplit(message.location.get("url", "")).path
                    target = "expected_http_errors" if path in ("/_larpcode/custom-providers", "/_cathorizon/session-migration/import", "/_cathorizon/provider-proxy/provider/key") else "console_errors"
                    report[target].append({"path": path, "type": "browser-console-error"})
                page.on("console", console)
                page.goto(origin + "/", wait_until="domcontentloaded", timeout=20000)
                page.get_by_role("button", name="Marketplace", exact=True).last.click()
                page.get_by_text("Exportar / Importar", exact=True).first.click()
                panel = page.locator("[data-cathorizon-session-import]")
                expect(panel).to_be_visible()
                file = panel.locator("[data-cathorizon-import-file]")
                confirm = panel.locator('[data-cathorizon-import-action="confirm"]')
                preview = panel.locator("[data-cathorizon-import-preview]")
                error = panel.locator("[data-cathorizon-import-error]")
                status = panel.locator("[data-cathorizon-import-status]")
                directory = panel.locator("[data-cathorizon-import-directory]")
                check("settings_import_heading_and_explicit_confirmation", lambda: (expect(panel.get_by_role("heading", name="Importar conversas do OpenCode")).to_be_visible(), expect(confirm).to_be_disabled()))

                def choose(value, name="session.json"):
                    data = value if isinstance(value, bytes) else json.dumps(value).encode()
                    file.set_input_files({"name": name, "mimeType": "application/json", "buffer": data})

                def database():
                    choose(b"SQLite format 3\x00", "backup.db")
                    expect(error).to_contain_text("Backups")
                    expect(confirm).to_be_disabled()
                    assert service.imports == []
                check("database_backup_refused_without_upload", database)

                def malformed():
                    choose(b"{bad json")
                    expect(error).to_contain_text("Arquivo inválido")
                    expect(confirm).to_be_disabled()
                    assert service.imports == []
                check("malformed_json_refused_without_contents_in_error", malformed)

                def too_large():
                    before = len(service.imports)
                    page.evaluate("""()=>{const input=document.querySelector('[data-cathorizon-import-file]');
                        const file=new File(['small synthetic bytes'],'large.json',{type:'application/json'});
                        const dt=new DataTransfer();dt.items.add(file);input.files=dt.files;
                        Object.defineProperty(file,'size',{value:64*1024*1024+1});
                        file.arrayBuffer=()=>{window.__oversizeRead=true;throw Error('must not read')};
                        input.dispatchEvent(new Event('change',{bubbles:true}));}""")
                    expect(error).to_contain_text("64 MiB")
                    assert page.evaluate("window.__oversizeRead !== true") and len(service.imports) == before
                check("file_size_checked_before_reading_oversize_json", too_large)

                def large_current_export():
                    document = transfer()
                    document["messages"] = [{"id": "msg_large_" + str(index), "type": "compaction" if index < 7 else "user", "text": ""}
                        for index in range(2766)]
                    raw = json.dumps(document, separators=(",", ":")).encode()
                    padding = b"x" * (52_191_523 - len(raw))
                    marker = b'"text":""'
                    raw = raw.replace(marker, b'"text":"' + padding + b'"', 1)
                    assert len(raw) == 52_191_523
                    choose(raw)
                    expect(preview).to_contain_text("2766", timeout=20000)
                    expect(preview).to_contain_text("Compactações")
                    expect(preview).to_contain_text("7")
                    assert service.imports == []
                check("52191523_byte_synthetic_export_2766_messages_7_compactions_preview", large_current_export)

                def wrapped():
                    choose({"data": transfer()})
                    expect(preview).to_contain_text("Conversa de fixture")
                    expect(preview).to_contain_text("C:/fixture/original")
                    expect(preview).to_contain_text("xingchi")
                    expect(preview).to_contain_text("3")
                    expect(preview).not_to_contain_text("private synthetic transcript")
                    directory.fill("C:/fixture/destination")
                    expect(confirm).to_be_enabled()
                    assert service.imports == []
                check("wrapped_export_preview_metadata_only_no_upload", wrapped)

                def target():
                    directory.fill("relative/project")
                    expect(confirm).to_be_disabled()
                    directory.fill("C:/fixture/destination")
                    expect(confirm).to_be_enabled()
                check("destination_requires_absolute_directory", target)
                page.screenshot(path=str(output / "import-preview-desktop.png"))
                report["screenshots"].append("import-preview-desktop.png")

                def failed_import():
                    service.import_failure = True
                    confirm.click()
                    expect(error).to_contain_text("HTTP 400")
                    expect(error).not_to_contain_text("sk-fixture-upstream-secret")
                    expect(confirm).to_be_enabled()
                    assert len(service.imports) == 1
                    service.import_failure = False
                check("import_error_safe_and_retry_available", failed_import)

                def import_ok():
                    confirm.click()
                    expect(status).to_contain_text("Conversa importada com sucesso")
                    expect(status).to_contain_text("1 aviso")
                    expect(status).not_to_contain_text("sk-fixture-warning-secret")
                    expect(confirm).to_be_disabled()
                    assert len(service.imports) == 2
                    body = service.imports[-1]
                    assert body == {"source": {"format": "opencode-session-transfer", "instanceId": "fixture-origin"},
                        "location": {"directory": "C:/fixture/destination"}, "transcript": transfer()}
                check("confirmed_import_preserves_transcript_and_exact_contract", import_ok)

                def duplicate():
                    choose(transfer())
                    expect(confirm).to_be_enabled()
                    confirm.click()
                    expect(status).to_contain_text("já foi importada")
                    expect(confirm).to_be_disabled()
                    assert service.imports[-1]["transcript"] == transfer()
                check("plain_export_duplicate_reported_without_new_copy_claim", duplicate)

                def injection():
                    document = transfer()
                    document["info"]["title"] = '<img src=x onerror="window.__previewInjected=true"> sk-fixture-hidden-value'
                    document["info"]["source"] = {"instanceId": "invalid source / identity"}
                    choose(document)
                    expect(preview).to_contain_text("[chave ocultada]")
                    assert preview.locator("img").count() == 0
                    assert page.evaluate("window.__previewInjected !== true")
                    confirm.click()
                    expect(status).to_contain_text("já foi importada")
                    assert service.imports[-1]["source"]["instanceId"] == "opencode-local"
                check("preview_escapes_markup_masks_tokens_and_normalizes_source", injection)

                def mobile():
                    page.set_viewport_size({"width": 390, "height": 844})
                    panel.scroll_into_view_if_needed()
                    assert panel.evaluate("n=>n.getBoundingClientRect().width<=innerWidth && n.scrollWidth<=n.clientWidth+2")
                    page.screenshot(path=str(output / "import-preview-mobile.png"))
                    report["screenshots"].append("import-preview-mobile.png")
                    page.set_viewport_size({"width": 1440, "height": 1000})
                check("import_panel_fits_mobile_width", mobile)

                page.get_by_text("Provedores", exact=True).first.click()
                row = page.locator('[data-cathorizon-provider-row="xingchi"]')
                expect(row).to_be_visible()
                row.locator('[data-cathorizon-provider-action="key"]').click()
                key_panel = page.locator("[data-cathorizon-provider-key]")
                key_field = key_panel.locator("[data-cathorizon-key-value]")
                key_choice = key_panel.locator("[data-cathorizon-key-replace]")
                key_save = key_panel.locator('[data-cathorizon-key-action="save"]')
                key_status = key_panel.locator("[data-cathorizon-key-status]")
                def masked_empty():
                    expect(key_status).to_contain_text("Chave configurada")
                    expect(key_field).to_have_attribute("type", "password")
                    expect(key_field).to_have_value("")
                    expect(key_field).to_be_disabled()
                    expect(key_save).to_be_disabled()
                    assert service.key_reads[-1] == "xingchi" and not service.key_writes
                check("quick_key_status_empty_password_requires_replacement_choice", masked_empty)

                def cancel_key():
                    key_choice.check()
                    key_field.fill("fixture-new-primary")
                    key_choice.uncheck()
                    expect(key_field).to_have_value("")
                    expect(key_save).to_be_disabled()
                    assert not service.key_writes
                check("unchecking_key_replacement_clears_input_without_write", cancel_key)

                def safe_key_error():
                    service.key_failure = True
                    key_choice.check()
                    key_field.fill("fixture-error-secret")
                    key_save.click()
                    expect(key_panel.locator("[data-cathorizon-key-error]")).to_contain_text("Não foi possível concluir")
                    expect(key_panel).not_to_contain_text("fixture-error-secret")
                    expect(key_field).to_have_value("")
                    service.key_failure = False
                check("quick_key_failure_safe_clears_typed_secret", safe_key_error)

                def update_key():
                    key_field.fill("fixture-new-primary")
                    key_save.click()
                    expect(key_status).to_contain_text("Chave atualizada com sucesso")
                    expect(key_field).to_have_value("")
                    expect(key_choice).not_to_be_checked()
                    assert service.key_writes[-1] == {"id": "xingchi", "apiKey": "fixture-new-primary"}
                    page.screenshot(path=str(output / "provider-key-success.png"))
                    report["screenshots"].append("provider-key-success.png")
                check("quick_key_post_only_id_and_key_preserves_provider_configuration", update_key)

                def restore():
                    count = len(service.key_writes)
                    key_panel.locator('[data-cathorizon-key-action="restore"]').click()
                    assert len(service.key_writes) == count
                    key_panel.locator('[data-cathorizon-key-action="confirm-restore"]').click()
                    expect(key_status).to_contain_text("Credencial anterior restaurada")
                    assert service.key_writes[-1] == {"id": "xingchi", "restore": True}
                check("quick_key_restore_requires_explicit_confirmation", restore)

                def pool_conflict():
                    key_choice.check()
                    key_field.fill("fixture-do-not-replace-pool")
                    service.key_pool = True
                    key_save.click()
                    expect(key_panel.locator("[data-cathorizon-key-error]")).to_contain_text("várias chaves")
                    expect(key_save).to_be_disabled()
                    expect(key_field).to_have_value("")
                    expect(key_panel.locator('[data-cathorizon-key-action="advanced"]')).to_be_visible()
                    page.screenshot(path=str(output / "provider-key-pool-conflict.png"))
                    report["screenshots"].append("provider-key-pool-conflict.png")
                    service.key_pool = False
                check("quick_key_409_preserves_pool_and_offers_advanced_editor", pool_conflict)
                page.locator('[data-component="dialog-v2"] [data-slot="dialog-close-button"]').click()
                row.locator('[data-cathorizon-provider-action="edit"]').click()
                form = page.locator("[data-cathorizon-provider-form]")
                expect(form).to_be_visible()
                def layout():
                    primary = form.locator('[data-cathorizon-provider-field="apiKey"]')
                    additional = form.locator('[data-cathorizon-provider-field="apiKeys"]')
                    expect(primary).to_have_attribute("type", "password")
                    expect(primary).to_have_value("")
                    expect(additional).to_have_value("")
                    expect(primary).to_have_attribute("placeholder", "Deixe vazio para manter a chave atual")
                    assert primary.bounding_box()["y"] < additional.bounding_box()["y"]
                    page.screenshot(path=str(output / "provider-form-desktop.png"))
                    report["screenshots"].append("provider-form-desktop.png")
                check("primary_password_precedes_additional_pool", layout)

                def preserve_blank():
                    page.locator('[data-cathorizon-provider-action="save"]').click()
                    expect(form).to_be_hidden()
                    posted = service.provider_writes[-1]
                    assert not ({"apiKey", "apiKeys", "headers"} & posted.keys())
                    assert posted["package"] == service.providers[0]["package"]
                    assert posted["models"][0]["id"] == "fixture-model"
                    row.locator('[data-cathorizon-provider-action="edit"]').click()
                    expect(form).to_be_visible()
                check("full_edit_empty_keys_and_unknown_headers_omitted_preserve_settings", preserve_blank)

                def save_failure():
                    service.provider_failure = True
                    page.locator('[data-cathorizon-provider-action="save"]').click()
                    expect(form).to_contain_text("Não foi possível concluir o salvamento")
                    expect(form).not_to_contain_text("fixture-primary")
                    expect(form).not_to_contain_text("fixture-secondary")
                check("provider_save_error_never_reflects_credential_material", save_failure)

                def partial_failure():
                    service.sync_failure = True
                    page.locator('[data-cathorizon-provider-action="save"]').click()
                    expect(form).to_contain_text("a credencial não foi atualizada")
                    expect(form).not_to_contain_text("sk-fixture-upstream-secret")
                    expect(form).to_be_visible()
                check("credential_sync_failure_never_claims_save_success", partial_failure)
                page.locator('[data-component="dialog-v2"] [data-slot="dialog-close-button"]').click()

                def unicode_connections():
                    # Exercise the exact connection factories from both frozen chunks.
                    # Only their hook context is a facade; outgoing fetch headers are original.
                    password = "fixture-caf\u00e9-\U0001f511"
                    expected = "Basic " + base64.b64encode(("opencode:" + password).encode("utf-8")).decode("ascii")
                    factories = []
                    for name, symbols in [("shell-LvijhyD3.js", [("__ch_oa", "__ch__t", "__ch_h"), ("Pa", "Et", "h")]),
                            ("shell-CmccDd-N.js", [("oa", "_t", "h")])]:
                        source = (ASSETS / name).read_text(encoding="utf-8")
                        assert "Basic ${" not in source and "btoa(" not in source
                        for function, hook, memo in symbols:
                            start = source.index("function " + function + "() {")
                            end = source.index("\n}", start) + 2
                            factories.append({"source": source[start:end] + ";return " + function + "();", "hook": hook, "memo": memo})
                    observed = []
                    def verify(route):
                        observed.append({"method": route.request.method, "matches": route.request.headers.get("authorization") == expected})
                        route.continue_()
                    context.route(origin + "/_larpcode/custom-providers", verify)
                    try:
                        page.evaluate("""async ({password,factories})=>{
                            const {localManagementHeaders}=await import('/_assets/cathorizon-local-management.js');
                            for(const spec of factories){
                                const server={http:{url:location.origin,password}};
                                const factory=new Function(spec.hook,spec.memo,'localManagementHeaders',spec.source);
                                const connection=factory(()=>({list:[server]}),fn=>fn,localManagementHeaders);
                                await fetch('/_larpcode/custom-providers',{headers:connection.headers()});
                                await fetch('/_larpcode/custom-providers',{method:'POST',headers:{...connection.headers(),'content-type':'application/json'},
                                  body:JSON.stringify({id:'xingchi',name:'Xingchi',baseURL:'https://fixture.invalid/v1',package:'@opencode/ai/providers/openai-compatible',models:[{id:'fixture-model'}]})});
                            }
                        }""", {"password": password, "factories": factories})
                    finally:
                        context.unroute(origin + "/_larpcode/custom-providers", verify)
                    assert len(observed) == 6 and all(row["matches"] for row in observed)
                    return {"chunk_variants": 2, "connection_factories": 3, "original_header_requests": 6,
                        "scope": "Exact connection factory source with hook facade; synthetic accented/emoji password; no header injection"}
                check("utf8_legacy_management_factories_both_chunk_variants", unicode_connections)

                def warnings_and_open():
                    service.import_warnings = ["external_attachment_bytes_not_copied", "source_permissions_not_imported", "untrusted-sk-fixture-warning-secret"]
                    for variant in ("main", "alternate"):
                        if variant == "alternate":
                            page.goto(origin + "/?entry=alternate", wait_until="domcontentloaded")
                            page.get_by_role("button", name="Marketplace", exact=True).last.click()
                        page.get_by_text("Exportar / Importar", exact=True).first.click()
                        panel = page.locator("[data-cathorizon-session-import]")
                        panel.locator('[data-cathorizon-import-file]').set_input_files({"name": "session.json", "mimeType": "application/json", "buffer": json.dumps(transfer()).encode()})
                        panel.locator('[data-cathorizon-import-directory]').fill(base.DIRECTORY)
                        confirm = panel.locator('[data-cathorizon-import-action="confirm"]')
                        expect(confirm).to_be_enabled()
                        confirm.click()
                        status = panel.locator('[data-cathorizon-import-status]')
                        expect(status).to_contain_text("Anexos sem bytes não foram copiados.")
                        expect(status).to_contain_text("As permissões da origem não foram importadas.")
                        expect(status).to_contain_text("1 aviso(s) adicional(is)")
                        expect(status).not_to_contain_text("untrusted-sk-fixture-warning-secret")
                        open_button = panel.locator('[data-cathorizon-import-action="open"]')
                        expect(open_button).to_be_visible()
                        if variant == "main":
                            page.screenshot(path=str(output / "import-warning-open-main.png"))
                            report["screenshots"].append("import-warning-open-main.png")
                        with page.expect_response(lambda reply: urllib.parse.urlsplit(reply.url).path == "/api/session/ses_imported_fixture") as opened:
                            open_button.click()
                        expect(page).to_have_url(re.compile(r"/server/[^/]+/session/ses_imported_fixture$"))
                        assert opened.value.json()["data"]["id"] == "ses_imported_fixture"
                        expect(page.locator('[data-component="composer"]')).to_be_visible()
                        if variant == "main":
                            expect(page.locator('[data-slot="composer-usage"]')).to_have_attribute("data-session-id", "ses_imported_fixture")
                    return {"chunk_variants": 2, "fixed_warning_codes": 2, "unknown_codes_counted_only": 1,
                        "canonical_session_route_lookup_and_composer_checked": True, "backend": "loopback fixture",
                        "main_usage_session_binding_checked": True,
                        "alternate_limit": "The alternate frontend has no composer usage counter; its session lookup, route and real composer are checked."}
                check("fixed_warnings_and_settings_open_real_router_both_variants", warnings_and_open)

                def opener_facade():
                    result = page.evaluate("""async ()=>{
                        const {openImportedConversation}=await import('/_assets/cathorizon-session-import.js');
                        const server={http:{url:location.origin}},calls=[];
                        const session={id:'ses_callback_fixture',model:{provider:{id:'xingchi'},id:'fixture-model'}};
                        const context={sdk:{api:{session:{get:async input=>{calls.push(input.sessionID);return session}}}}};
                        let errors=0;
                        const dependencies={connection:()=>server,serverKey:s=>s.http.url,
                          contexts:{serverCtx:key=>{calls.push(key);return context}},
                          navigator:{openProjectSession:(s,d,value)=>calls.push(s===server&&d==='C:/fixture/destination'&&value===session)},onError:()=>errors++};
                        await openImportedConversation(dependencies,{sessionID:session.id,directory:'C:/fixture/destination'});
                        await openImportedConversation({...dependencies,contexts:{serverCtx:()=>undefined}},{sessionID:session.id,directory:'C:/fixture/destination'});
                        return {lookup:calls[1]===session.id,server:calls[0]===location.origin,navigated:calls[2]===true,errorFallback:errors===1};
                    }""")
                    assert all(result.values())
                    return {"canonical_navigator_arguments": True, "session_lookup_and_missing_context_fallback": True}
                check("import_opener_uses_canonical_server_session_context", opener_facade)

                def original_header_guard():
                    password = "fixture-caf\u00e9-\U0001f511"
                    expected = "Basic " + base64.b64encode(("opencode:" + password).encode("utf-8")).decode("ascii")
                    network = {"blocked_external": 0, "blocked_mutations": [], "key_posts": 0, "refused_original_auth": [], "verified_original_auth": 0}
                    guard = ui_request_guard(origin, expected, network, "fixture-replacement")
                    class Route:
                        def __init__(self, path, header, method="GET", body=None):
                            self.request = SimpleNamespace(url=origin + path, headers=header, method=method, post_data=json.dumps(body) if body else None)
                            self.forwarded = self.aborted = None
                        def abort(self, reason): self.aborted = reason
                        def continue_(self, **kwargs): self.forwarded = kwargs
                    for path in [KEY_PATH, "/_larpcode/custom-providers", "/_larpcode/export/sources", "/_cathorizon/session-migration/import"]:
                        for headers in ({}, {"authorization": "Basic invalid"}):
                            route = Route(path, headers);guard(route)
                            assert route.aborted and route.forwarded is None
                        route = Route(path, {"authorization": expected});guard(route)
                        assert route.forwarded == {} and route.aborted is None
                    route = Route(KEY_PATH, {"authorization": expected}, "POST", {"id": PROVIDER_ID, "apiKey": "fixture-replacement"});guard(route)
                    assert route.forwarded == {} and network["key_posts"] == 1
                    assert len(network["refused_original_auth"]) == 8
                    return {"bad_or_missing_headers_refused": 8, "management_forwards_without_replacement": 5}
                check("compiled_guard_refuses_bad_original_header_without_repair", original_header_guard)
                check("no_unexpected_external_attempts_or_page_errors", lambda: assert_that(not report["external_requests"] and not report["page_errors"]))
                check("saved_off_and_no_model_or_configuration_requests", lambda: assert_that(service.studio_writes == [] and service.jb["enabled"] is True))
                context.close()
            finally:
                browser.close()
    except Exception as error:
        report["fatal_error_class"] = type(error).__name__
    finally:
        service.shutdown()
        service.server_close()
        worker.join(timeout=3)
        report["inputs_after"] = identity()
        report["inputs_unchanged_during_run"] = report["inputs_before"] == report["inputs_after"]
        report["passed"] = sum(check["passed"] for check in report["checks"])
        report["failed"] = len(report["checks"]) - report["passed"]
        report["success"] = bool(report["checks"]) and report["failed"] == 0 and not report.get("fatal_error_class") and report["inputs_unchanged_during_run"]
        with (output / "report.json").open("x", encoding="utf-8") as stream:
            json.dump(report, stream, ensure_ascii=False, indent=2)
        print(json.dumps({"output": str(output), "success": report["success"], "passed": report["passed"], "failed": report["failed"],
            "failed_checks": [check["name"] for check in report["checks"] if not check["passed"]], "fatal_error_class": report.get("fatal_error_class")}))
    return int(not report["success"])


if __name__ == "__main__":
    raise SystemExit(main())
