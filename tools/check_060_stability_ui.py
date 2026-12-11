#!/usr/bin/env python3
"""Exercise 0.6.0 UI failure paths with disposable HTTP and browser fixtures."""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import threading
import urllib.parse

import check_050_frontend as base

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "source/packages/v5-web/assets/_assets"
DIRECTORY = "C:/fixture/GambiarraInfinite-workspace-nome-preservado-0123456789-ABCDEFGHIJKLMNOPQRSTUVWXYZ"
NAME = DIRECTORY.rsplit("/", 1)[-1]
SUBJECTS = [ASSETS / name for name in (
    "shell-LvijhyD3.js", "index-DwT3m3xH.js", "language-BrHO2Rsk.js",
    "cathorizon-studio.js", "cathorizon-studio.css", "route-DBga2CR2.js", "i18n-Ce8SjTLp.js",
    "index-DQ8o4doe.js", "shell-CmccDd-N.js", "language-B_v-O6-g.js", "br-CjnH2Nes.js", "br-DHLElVy-.js",
)]


class Handler(base.FrontendHandler):
    def do_GET(self):
        parsed = urllib.parse.urlsplit(self.path)
        path = parsed.path
        self.server.full_requests.append(("GET", self.path))
        if path == "/api/project":
            return self.reply([{"id": "global", "name": NAME, "canonical": DIRECTORY,
                "time": {"created": 1, "updated": 1, "active": 1}, "sandboxes": []}])
        if path == "/api/location":
            return self.reply({"directory": DIRECTORY, "project": {"id": "global", "canonical": DIRECTORY, "directory": DIRECTORY}})
        if path == "/_larpcode/marketplace/status":
            if self.server.status_failure:
                return self.reply({"ok": False, "error": {"message": "Fixture status unavailable"}}, 503)
            return self.reply({"ok": True, "configured": bool(self.server.marketplace_key),
                "keyPreview": "fixture-marketplace-preview" if self.server.marketplace_key else "", "jbDir": "C:/fixture/jb"})
        if path == "/_larpcode/marketplace/categories":
            return self.reply({"data": [{"slug": "public", "name": "Públicas"}]})
        if path in ("/_larpcode/marketplace/apis", "/_larpcode/marketplace/jailbreaks"):
            query = urllib.parse.parse_qs(parsed.query)
            apis = path.endswith("/apis")
            filtered = query.get("category") == ["public"]
            rows = ([{"slug": f"public-api-{i}", "name": f"API pública {i}", "category": {"slug": "public", "name": "Públicas"},
                "models": ["fixture-model"], "description": "Serviço de fixture"} for i in range(1, 2 if filtered else 4)] if apis else
                [{"slug": f"public-jb-{i}", "title": f"Perfil público {i}", "models": ["universal"],
                  "excerpt": "Metadados de fixture", "rating": None, "ratingCount": 0, "commentCount": 0,
                  "views": 0, "installed": False} for i in range(1, 7)])
            if apis and self.server.delay_apis:
                self.server.delay_apis = False
                self.server.api_started.set()
                self.server.api_release.wait(5)
            return self.reply({"data": rows, "pagination": {"page": 1, "totalPages": 1, "total": len(rows)},
                "source": "public-site", "refresh": {"status": self.server.cache_status, "automatic": True,
                    "checkedAt": 1796940000000, "nextCheckAt": 1796940060000, "retryAt": None, "error": None}})
        if path == "/_larpcode/jb":
            return self.reply({"ok": True, "items": [], "selection": "auto", "jbDir": "C:/fixture/jb"})
        if path == "/_larpcode/custom-providers":
            return self.reply({"ok": True, "providers": self.server.providers, "configPath": "C:/fixture/config/local.jsonc"})
        if path == "/_cathorizon/provider-proxy":
            return self.reply({"ok": True, "status": self.server.proxy_status})
        if path == "/_larpcode/gateway":
            return self.reply({"ok": True, "status": {"enabled": False, "running": False, "port": 4199,
                "baseURL": "http://127.0.0.1:4199/v1", "apiKey": "fixture-gateway-only", "models": []}, "models": []})
        if path.startswith("/docs/"):
            if path.endswith(".png"):
                return super().do_GET()
            return self.reply(b"<!doctype html><meta charset=utf-8><title>Fixture docs</title><p>CatHorizon docs</p>", content_type="text/html")
        return super().do_GET()

    def do_POST(self):
        path = urllib.parse.urlsplit(self.path).path
        self.server.full_requests.append(("POST", self.path))
        if path == "/_larpcode/marketplace/key":
            value = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", "0")), 65536)))
            self.server.marketplace_writes.append(value)
            self.server.marketplace_key = value.get("apiKey", "")
            return self.reply({"ok": True, "configured": bool(self.server.marketplace_key),
                "keyPreview": "fixture-marketplace-preview" if self.server.marketplace_key else "", "jbDir": "C:/fixture/jb"})
        if path.startswith("/_cathorizon/provider-proxy") or path == "/_larpcode/custom-providers":
            value = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", "0")), 65536)))
            if path.endswith("/probe"):
                self.server.probes.append(value)
                return self.reply({"ok": True, "models": [{"id": "fixture-model"}], "modelCalled": False})
            if path == "/_cathorizon/provider-proxy":
                self.server.proxy_writes.append(value)
                self.server.proxy_status.update(enabled=value["enabled"], running=value["enabled"], port=value["port"])
                if self.server.proxy_failure:
                    self.server.proxy_status.update(running=False, error="listener_unavailable")
                    return self.reply({"ok": False, "status": self.server.proxy_status}, 503)
                self.server.proxy_status.pop("error", None)
                return self.reply({"ok": True, "status": self.server.proxy_status})
            self.server.provider_writes.append(value)
            self.server.providers = [p for p in self.server.providers if p["id"] != value["id"]] + [value]
            return self.reply({"ok": True, "provider": value})
        return super().do_POST()


class Fixture(base.FrontendFixture):
    def __init__(self):
        super().__init__()
        self.RequestHandlerClass = Handler
        self.status_failure = self.delay_apis = self.proxy_failure = False
        self.api_started, self.api_release = threading.Event(), threading.Event()
        self.full_requests, self.probes, self.provider_writes, self.proxy_writes = [], [], [], []
        self.marketplace_key, self.marketplace_writes = "", []
        self.cache_status = "updated"
        self.providers = [{"id": "header-provider", "name": "Provedor com cabeçalho", "apiKey": "fixture-primary",
            "apiKeys": ["fixture-primary", "fixture-secondary"], "headers": {"x-fixture-route": "test-only"},
            "baseURL": "https://fixture.invalid/v1", "package": "@opencode/ai/providers/openai-compatible",
            "models": [{"id": "fixture-model"}], "imported": True}]
        self.proxy_status = {"enabled": False, "running": False, "configurationValid": True, "port": 4198,
            "baseURL": "http://127.0.0.1:4198", "providerCount": 0, "providers": []}
        for session in self.sessions.values():
            session["location"]["directory"] = DIRECTORY
        self.studio_state["mascot"] = {"enabled": False, "primary": "cat", "secondary": "dog", "duo": True,
            "scale": 1.2, "position": "left", "glow": False}


def main():
    from playwright.sync_api import expect, sync_playwright

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    output = args.output or Path(tempfile.mkdtemp(prefix="cathorizon-060-stability-ui-", dir=Path(os.environ["LOCALAPPDATA"]) / "Temp/opencode"))
    if args.output:
        output.mkdir(parents=True, exist_ok=False)
    report = {"schema_version": 1, "version": "0.6.0", "scope": "Full source frontend with local HTTP fixtures and isolated Chromium contexts",
        "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "checks": [], "screenshots": [], "page_errors": [],
        "console_errors": [], "external_requests": [], "expected_http_errors": []}
    identity = lambda: {p.relative_to(ROOT).as_posix(): {"sha256": hashlib.sha256(p.read_bytes()).hexdigest(), "bytes": p.stat().st_size} for p in SUBJECTS}
    report["inputs_before"] = identity()
    service = Fixture()
    worker = threading.Thread(target=service.serve_forever, daemon=True)
    worker.start()
    browser = context = playwright = None

    def check(name, work):
        try:
            evidence = work()
            report["checks"].append({"name": name, "passed": True, "evidence": evidence})
        except Exception as error:
            report["checks"].append({"name": name, "passed": False, "error": f"{type(error).__name__}: {str(error)[:800]}"})

    def shot(name):
        page.screenshot(path=str(output / name))
        report["screenshots"].append(name)

    def providers():
        if page.locator('[data-cathorizon-proxy-controls]').count() == 0:
            page.get_by_text("Provedores", exact=True).first.click()
        expect(page.locator('[data-cathorizon-proxy-controls]')).to_be_visible()

    def close_form():
        page.locator('[data-component="dialog-v2"] [data-slot="dialog-close-button"]').click()

    try:
        playwright = sync_playwright().start()
        if playwright:
            browser = playwright.chromium.launch(headless=True, args=["--disable-background-networking", "--disable-sync"])
            context = browser.new_context(locale="pt-BR", viewport={"width": 1440, "height": 1000}, service_workers="block")
            context.add_init_script("localStorage.setItem('cathorizon.onboarding.v1.state','skipped')")
            context.add_init_script("""(()=>{const start=window.setInterval.bind(window),stop=window.clearInterval.bind(window);
                window.__fixtureIntervals=new Map();window.setInterval=(fn,delay,...args)=>{const id=start(fn,delay,...args);window.__fixtureIntervals.set(id,delay);return id;};
                window.clearInterval=id=>{window.__fixtureIntervals.delete(id);return stop(id);};})()""")
            origin = f"http://127.0.0.1:{service.server_port}"
            def guard(route):
                if route.request.url.startswith(origin + "/"):
                    return route.continue_()
                report["external_requests"].append(urllib.parse.urlsplit(route.request.url).netloc)
                route.abort("blockedbyclient")
            context.route("**/*", guard)
            context.route_web_socket("**/*", lambda socket: socket.close(code=1008, reason="offline fixture"))
            page = context.new_page()
            page.set_default_timeout(8000)
            page.on("pageerror", lambda error: report["page_errors"].append(str(error)))
            def console(message):
                if message.type != "error":
                    return
                path = urllib.parse.urlsplit(message.location.get("url", "")).path
                target = "expected_http_errors" if path in ("/_larpcode/marketplace/status", "/_cathorizon/provider-proxy") and "503" in message.text else "console_errors"
                report[target].append(message.text[:500])
            page.on("console", console)
            page.goto(origin + "/", wait_until="domcontentloaded", timeout=20000)
            page.get_by_role("button", name=re.compile(r"^(Nova sessão|New session)$")).first.click()
            base.open_session(page, base.SESSION_ID)

            def workspace():
                label = page.locator('[data-slot="session-location-project"]')
                sizes = []
                try:
                    for width in [1440, 800, 390]:
                        page.set_viewport_size({"width": width, "height": 1000 if width != 390 else 844})
                        expect(label).to_have_text(NAME)
                        page.wait_for_function("""()=>{const n=document.querySelector('[data-slot="session-location-project"]');
                            if(!n)return false;const r=n.getBoundingClientRect();return r.width>0&&r.left>=0&&r.right<=innerWidth&&
                            n.scrollWidth<=n.clientWidth+1&&getComputedStyle(n).whiteSpace==='normal'}""", timeout=8000)
                        sizes.append(label.evaluate("n=>({viewport:innerWidth,client:n.clientWidth,scroll:n.scrollWidth,text:n.textContent})"))
                        shot(f"workspace-{width}.png")
                finally:
                    page.set_viewport_size({"width": 1440, "height": 1000})
                return sizes
            check("workspace_names_and_legacy_brand_in_paths_unchanged", workspace)

            def pet_off():
                expect(page.locator('.ch-pr-mascot-dock')).to_be_hidden()
                assert service.studio_writes == []
            check("saved_pet_off_does_not_write_on_load", pet_off)
            page.get_by_role("button", name="Marketplace", exact=True).last.click()
            providers()
            row = page.locator('[data-cathorizon-provider-row="header-provider"]')
            row.locator('[data-cathorizon-provider-action="edit"]').click()

            def headers():
                before = len(service.probes)
                page.locator('[data-cathorizon-provider-action="probe"]').click()
                expect(page.locator('[data-cathorizon-provider-action="probe"]')).to_be_enabled()
                assert len(service.probes) == before + 1
                assert service.probes[-1].get("headers") == {"x-fixture-route": "test-only"}
                assert not service.provider_writes
                return {"headers_preserved": True, "configuration_written": False}
            check("discovery_preserves_imported_provider_headers", headers)
            close_form()
            page.locator('[data-cathorizon-provider-action="add"]').click()

            def preset_pool():
                pool = page.locator('[data-cathorizon-provider-field="apiKeys"]')
                pool.fill("fixture-key-from-other-provider")
                page.locator('[data-cathorizon-provider-preset="freegg"]').click()
                expect(pool).to_have_value("")
                assert "0 chave(s)" in page.locator('[data-cathorizon-provider-form]').inner_text()
                assert not service.provider_writes
            check("changing_provider_preset_clears_old_key_pool", preset_pool)
            def docs_link():
                link = page.get_by_role("link", name="Documentação CatHorizon", exact=True)
                assert link.get_attribute("href") == "/docs/"
                with page.expect_popup() as opened:
                    link.click()
                popup = opened.value
                expect(popup).to_have_url(origin + "/docs/")
                popup.close()
                return {"absolute_destination_path": "/docs/", "same_origin": True}
            check("docs_anchor_opens_same_origin_absolute_path", docs_link)
            shot("provider-form.png")
            close_form()

            def proxy_failure():
                service.proxy_failure = True
                page.locator('[data-cathorizon-proxy="enabled"]').check()
                page.locator('[data-cathorizon-proxy-action="save"]').click()
                panel = page.locator('[data-cathorizon-proxy-controls]')
                expect(panel.locator('[role="alert"]')).not_to_be_empty()
                expect(panel.locator('[role="status"]')).to_contain_text("indisponível")
                assert "Em execução" not in panel.inner_text()
            check("failed_proxy_start_displays_returned_status", proxy_failure)
            service.proxy_failure = False
            page.locator('[data-cathorizon-proxy="enabled"]').uncheck()
            page.locator('[data-cathorizon-proxy-action="save"]').click()
            expect(page.locator('[data-cathorizon-proxy-action="save"]')).to_be_enabled()
            page.get_by_role("button", name="Marketplace", exact=True).last.click()
            expect(page.locator('.gb-market-card')).to_have_count(3)

            def marketplace_key_label():
                page.get_by_role("button", name="Chave opcional", exact=True).click()
                field = page.get_by_label("Chave do Marketplace externo (opcional)", exact=True)
                expect(field).to_be_visible()
                assert field.get_attribute("type") == "password"
                panel = page.locator('[data-cathorizon-marketplace-key]')
                expect(panel).to_contain_text("A chave dos modelos fica em Provedores")
                expect(panel).to_contain_text("catálogo público continua disponível sem chave")
                assert panel.get_by_role("link", name="Obter chave no Marketplace externo", exact=True).get_attribute("href") == "https://gambiarraapi.cloud"
                assert panel.get_by_role("link", name="Entender as chaves", exact=True).get_attribute("href") == "/docs/#marketplace"
                assert not service.marketplace_writes
                shot("marketplace-optional-key.png")
            check("marketplace_key_is_labeled_and_official_key_link_preserved", marketplace_key_label)

            def marketplace_key_storage():
                before = json.dumps(service.providers, sort_keys=True)
                writes = len(service.provider_writes)
                page.get_by_label("Chave do Marketplace externo (opcional)", exact=True).fill("gbr_fixture_marketplace_only")
                page.get_by_role("button", name="Salvar chave do Marketplace", exact=True).click()
                expect(page.get_by_label("Chave do Marketplace externo (opcional)", exact=True)).to_have_count(0)
                assert service.marketplace_key == "gbr_fixture_marketplace_only" and len(service.marketplace_writes) == 1
                page.get_by_role("button", name="Trocar chave do Marketplace", exact=True).click()
                page.get_by_role("button", name="Remover chave do Marketplace", exact=True).click()
                try:
                    expect(page.get_by_role("button", name="Chave opcional", exact=True)).to_be_visible()
                except Exception:
                    shot("marketplace-key-remove-failure.png")
                    report["key_remove_diagnostics"] = {"url": page.url,
                        "visible_text": page.locator('body').inner_text()[:3500],
                        "marketplace_writes": len(service.marketplace_writes),
                        "key_cleared": service.marketplace_key == ""}
                    raise
                expect(page.locator('.gb-market-card')).to_have_count(3)
                expect(page.locator('[data-cathorizon-market-action="refresh"]')).to_be_enabled()
                shot("marketplace-key-removed-controls.png")
                assert service.marketplace_key == "" and len(service.marketplace_writes) == 2
                assert len(service.provider_writes) == writes and json.dumps(service.providers, sort_keys=True) == before
                return {"marketplace_writes": 2, "provider_configuration_unchanged": True, "public_browsing_preserved": True}
            check("marketplace_key_save_remove_never_changes_model_credentials", marketplace_key_storage)
            if not report["checks"][-1]["passed"]:
                raise AssertionError("Marketplace key scenario failed; dependent catalog checks skipped")

            def pending_filter():
                service.delay_apis = True
                service.api_release.clear()
                page.locator('[data-cathorizon-market-action="refresh"]').click()
                assert service.api_started.wait(2)
                page.get_by_role("button", name="Públicas", exact=True).click()
                service.api_release.set()
                expect(page.locator('.gb-market-card')).to_have_count(1)
                assert any("category=public" in path for method, path in service.full_requests)
            check("filter_change_during_refresh_keeps_latest_selection", pending_filter)
            service.api_release.set()

            def cache():
                service.cache_status = "stale"
                page.locator('[data-cathorizon-market-action="refresh"]').click()
                expect(page.locator('.settings-tab-header')).to_contain_text("cópia em cache")
                shot("marketplace-cache.png")
            check("cached_catalog_is_labeled_without_overwriting_local_jbs", cache)
            service.cache_status = "updated"
            def automatic_refresh():
                before = sum("/marketplace/apis?" in path for method, path in service.full_requests)
                assert page.evaluate("[...window.__fixtureIntervals.values()].filter(delay=>delay===60000).length") == 1
                with page.expect_request(lambda request: "/marketplace/apis?" in request.url, timeout=65000):
                    page.wait_for_timeout(59000)
                expect(page.locator('[data-cathorizon-market-action="refresh"]')).to_be_enabled()
                assert sum("/marketplace/apis?" in path for method, path in service.full_requests) > before
                page.get_by_text("Provedores", exact=True).first.click()
                before = sum("/marketplace/apis?" in path for method, path in service.full_requests)
                assert page.evaluate("[...window.__fixtureIntervals.values()].filter(delay=>delay===60000).length") == 0
                page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
                page.wait_for_timeout(50)
                assert sum("/marketplace/apis?" in path for method, path in service.full_requests) == before
                return {"scheduled_interval_ms": 60000, "real_wait_ms": 59000, "refresh_after_unmount": False, "interval_cleared": True}
            check("catalog_refresh_runs_visible_and_stops_after_leaving", automatic_refresh)

            def status_failure():
                service.status_failure = True
                if page.locator('[data-cathorizon-proxy-controls]').count() == 0:
                    page.get_by_text("Provedores", exact=True).first.click()
                before = sum("/marketplace/apis?" in path for method, path in service.full_requests)
                page.get_by_role("button", name="Marketplace", exact=True).last.click()
                expect(page.locator('.gb-market-card')).to_have_count(3)
                assert sum("/marketplace/apis?" in path for method, path in service.full_requests) > before
                shot("marketplace-status-failure.png")
            check("public_catalog_still_loads_when_key_status_fails", status_failure)
            service.status_failure = False

            def paid_names():
                translations = [path for path in ASSETS.glob("*.js") if re.search(r"CatHorizon (?:Go|Console|Zen)", path.read_text(encoding="utf-8"))]
                result = page.evaluate("""async()=>{const mod=await import('/_assets/i18n-Ce8SjTLp.js');return {
                    translated:mod.r('CatHorizon Go · CatHorizon Console · CatHorizon Zen · {{path}}', {path:'C:/CatHorizon Go/GambiarraInfinite'}),
                    messages:mod.i().t('dialog.usageExceeded.freeTier.description')
                }}""")
                assert result["translated"] == "OpenCode Go · OpenCode Console · OpenCode Zen · C:/CatHorizon Go/GambiarraInfinite"
                assert "OpenCode Go" in result["messages"]
                assert translations
                dictionaries = page.evaluate("""async files=>{const shared=await import('/_assets/i18n-Ce8SjTLp.js');let count=0;for(const file of files){
                    if(file.startsWith('language-')||file.startsWith('i18n-'))continue;
                    const mod=await import('/_assets/'+file);for(const text of Object.values(mod.dict??{})){
                        if(typeof text==='string'&&/CatHorizon (Go|Console|Zen)/.test(text)){count++;if(/CatHorizon (Go|Console|Zen)/.test(shared.r(text)))throw Error(file);}
                    }}return count}""", [path.name for path in translations])
                assert dictionaries > 50
                return {"external_services_corrected_before_interpolation": True, "user_path_unchanged": True, "translation_files_covered": len(translations)}
            check("external_paid_services_keep_their_real_names", paid_names)
            def about():
                page.get_by_text("Sobre", exact=True).first.click()
                content = page.locator('.settings-about-content')
                expect(content).to_have_text("Aqui é o Brasil caralho")
                assert content.locator('img[alt="CatHorizon"]').evaluate("n=>n.complete&&n.naturalWidth>0")
                assert content.locator('a,button').count() == 0
                shot("about-own-brand.png")
            check("about_keeps_exact_message_cat_logo_and_no_promotions", about)
            check("no_page_or_unexpected_console_errors", lambda: (_ for _ in ()).throw(AssertionError("unexpected browser errors")) if report["page_errors"] or report["console_errors"] or report["external_requests"] else None)
            context.unroute_all(behavior="ignoreErrors")
            context.close()
            context = None
            browser.close()
            browser = None
    except Exception as error:
        report["harness_error"] = f"{type(error).__name__}: {str(error)[:1000]}"
        if context and context.pages:
            try:
                shot("harness-failure.png")
            except Exception:
                pass
    finally:
        if context:
            context.unroute_all(behavior="ignoreErrors")
            context.close()
        if browser:
            browser.close()
        if playwright:
            playwright.stop()
        service.api_release.set()
        service.shutdown()
        service.server_close()
        worker.join(timeout=2)
        report["inputs_after"] = identity()
        report["inputs_unchanged"] = report["inputs_before"] == report["inputs_after"]
        report["passed"] = sum(row["passed"] for row in report["checks"])
        report["failed"] = sum(not row["passed"] for row in report["checks"])
        report["success"] = not report["failed"] and not report.get("harness_error") and report["inputs_unchanged"]
        report["limits"] = ["Local fixtures do not prove installed WebView2, real provider inference, real proxy relay or external JB catalog availability."]
        (output / "result.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(json.dumps({"success": report["success"], "passed": report["passed"], "failed": report["failed"], "error": report.get("harness_error"), "output": str(output)}, ensure_ascii=False))
    return int(not report["success"])


if __name__ == "__main__":
    raise SystemExit(main())
