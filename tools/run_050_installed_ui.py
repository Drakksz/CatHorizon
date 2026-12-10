#!/usr/bin/env python3
"""Launch only an owned installed CatHorizon for private, read-only WebView2 QA.

--execute is required for runtime. --self-test checks helpers without launching
anything, reading a personal profile, or using a browser/network connection.
"""
from __future__ import annotations

import argparse
from contextlib import ExitStack
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import time
from types import SimpleNamespace
import unittest
from unittest import mock

import check_050_installed_ui as qa


VERSION = "0.5.0"
SYSTEM_KEYS = {
    "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "PROGRAMFILES", "PROGRAMW6432",
    "PROGRAMFILES(X86)", "USERPROFILE", "HOME", "HOMEDRIVE", "HOMEPATH", "APPDATA",
    "LOCALAPPDATA", "TEMP", "TMP", "PROCESSOR_ARCHITECTURE", "NUMBER_OF_PROCESSORS", "OS",
}


def host_environment(source, port):
    qa.require(1 <= port <= 65535, "Invalid loopback CDP port")
    environment = {key: value for key, value in source.items() if key.upper() in SYSTEM_KEYS}
    system = source.get("SystemRoot", source.get("SYSTEMROOT", r"C:\Windows"))
    environment.update({
        "PATH": str(Path(system) / "System32"), "PATHEXT": ".COM;.EXE;.BAT;.CMD",
        "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS": f"--remote-debugging-port={port} --remote-debugging-address=127.0.0.1",
        "OPENCODE_DISABLE_MODELS_FETCH": "1", "OPENCODE_DISABLE_AUTOUPDATE": "1",
        "LARPCODE_RICH_PRESENCE": "0", "NO_PROXY": "127.0.0.1,localhost,::1", "DO_NOT_TRACK": "1",
    })
    return environment


def dismiss_onboarding(page):
    """Use the real dismiss button; no storage/config seeding or hidden DOM patch."""
    from playwright.sync_api import expect
    guide = page.get_by_role("dialog", name="Bem-vindo ao CatHorizon", exact=True)
    page.wait_for_function("""() => {
      try { if (localStorage.getItem('cathorizon.onboarding.v1.state')) return true; } catch {}
      const root = document.getElementById('cathorizon-onboarding');
      if (!root || !window.__CATHORIZON_ONBOARDING__) return false;
      return root.dataset.phase === 'welcome';
    }""", timeout=10000)
    if guide.is_visible():
        guide.get_by_role("button", name="Agora não", exact=True).click()
    expect(guide).to_be_hidden(timeout=10000)


def await_app(browser, owned, timeout=60):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        qa.require(owned.exit_code() is None, "Owned host exited before application readiness")
        pages = [page for context in browser.contexts for page in context.pages if not page.is_closed()]
        for page in pages:
            from urllib.parse import urlsplit
            uri = urlsplit(page.url)
            if uri.hostname == "127.0.0.1" and not uri.path.startswith("/auth/") and page.locator("#root").count():
                page.wait_for_function("() => document.getElementById('root')?.children.length > 0", timeout=10000)
                return page
        if pages:
            pages[0].wait_for_timeout(100)
        else:
            time.sleep(0.1)
    raise TimeoutError("Owned installed WebView2 application did not load")


def validate_hashes(args):
    for name in ("host_sha256", "engine_sha256", "compiled_inputs_sha256"):
        qa.require(re.fullmatch(r"[0-9a-fA-F]{64}", getattr(args, name) or ""), "Invalid explicit --" + name.replace("_", "-"))


def run(args):
    qa.require(os.name == "nt", "Installed UI runner requires Windows")
    validate_hashes(args)
    import check_studio_020 as infra
    import smoke_installer_ui as gui
    from playwright.sync_api import sync_playwright
    from urllib.parse import urlsplit, urlunsplit

    output = qa.private_output(args.output)
    output.mkdir(parents=True, exist_ok=False)
    report = {
        "version": VERSION, "private": True, "status": "failed", "execute_requested": True,
        "recorded_at_utc": datetime.now(timezone.utc).isoformat(),
        "installed_webview2": True, "model_called": False, "settings_written_by_harness": False,
        "network_rotation_requested": False, "screenshots": [], "checks": [],
        "limits": ["Normal host startup may prepare the saved network route; no rotation is requested by QA.",
                   "Screenshots and full evidence stay private. Installation/reinstallation are separate proofs."],
    }
    owned = page = before = None
    profile = Path(os.environ["LOCALAPPDATA"]) / "CatHorizon"
    installed = Path(os.environ["LOCALAPPDATA"]) / "Programs/CatHorizon"
    try:
        host = qa.regular(installed / "CatHorizon.exe")
        engine = qa.regular(installed / "engine/opencode-cli.exe")
        manifest = qa.regular(args.compiled_inputs)
        qa.require(qa.digest(manifest) == args.compiled_inputs_sha256.lower(), "Compiled-input manifest hash differs")
        expected = qa.expected_assets(json.loads(manifest.read_bytes()), args.engine_sha256, engine.stat().st_size, VERSION)
        # Refuse a conflicting installed instance; never terminate someone else's host/engine.
        for pid, row in qa.process_table().items():
            if row["name"].casefold() in {"cathorizon.exe", "opencode-cli.exe"}:
                qa.require(qa.process_image(pid) not in {host, engine}, "Installed CatHorizon is already open; no process was stopped")
        before = qa.profile_fingerprint(profile)
        port = infra.reserve_loopback_port({4199, 8787})
        environment = host_environment(os.environ, port)
        api = gui.Windows()
        with ExitStack() as stack:
            host_lock = stack.enter_context(gui.LockedImage(api, host))
            engine_lock = stack.enter_context(gui.LockedImage(api, engine))
            qa.require(host_lock.fingerprint() == args.host_sha256.lower(), "Installed host SHA-256 differs")
            qa.require(engine_lock.fingerprint() == args.engine_sha256.lower(), "Installed engine SHA-256 differs")
            owned = gui.OwnedGui(api, host, environment)
            try:
                owned.resume()
                endpoint, _ = gui.await_cdp(api, owned, port, time.monotonic() + 60)
                with gui.driver_environment(environment), sync_playwright() as playwright:
                    browser = playwright.chromium.connect_over_cdp(endpoint, timeout=15000)
                    page = await_app(browser, owned)
                    page.set_default_timeout(15000)
                    startup_errors = []
                    page.on("pageerror", lambda error: startup_errors.append(str(error)[:700]))
                    dismiss_onboarding(page)
                    uri = urlsplit(page.url)
                    origin = urlunsplit((uri.scheme, uri.netloc, "", "", ""))
                    qa.loopback_url(origin)
                    info = qa.json_get(page, "/api/info")
                    engine_pid = info.get("pid")
                    qa.require(type(engine_pid) is int and engine_pid in owned.pids(), "API engine PID is outside the owned Job")
                    qa.require(qa.process_image(engine_pid) == engine, "Owned engine runs an unexpected image")
                    qa.require(str(info.get("version", "")).split("+")[0] == VERSION, "Installed API version differs")
                    if urlsplit(page.url).path not in ("/", "/new-session"):
                        page.goto(origin + "/", wait_until="domcontentloaded")
                        dismiss_onboarding(page)
                    execution = SimpleNamespace(installed=True, version=VERSION, engine_pid=engine_pid,
                                                profile_root=profile, require_pets=["cat", "dog"],
                                                allow_personal_profile_read_only=True)
                    qa.run_attached(execution, page.context, page, origin, expected, output, report)
                    qa.require(not startup_errors, "Installed page error during onboarding/startup")
                    report["startup_page_errors"] = startup_errors
                    report["owned_engine_verified"] = True
                    # Exiting the driver only disconnects. The owned Job below closes the host.
            finally:
                closing, owned = owned, None
                report["cleanup"] = closing.close()
            qa.require(report["cleanup"].get("root_stopped"), "Owned host cleanup failed")
            qa.require(host_lock.fingerprint() == args.host_sha256.lower()
                       and engine_lock.fingerprint() == args.engine_sha256.lower(), "Installed image bytes changed")
        report["identity"] = {"host_sha256": args.host_sha256.lower(), "engine_sha256": args.engine_sha256.lower(),
                              "compiled_inputs_sha256": args.compiled_inputs_sha256.lower()}
    except Exception as error:
        report.update(status="failed", error=type(error).__name__ + ": " + str(error)[:1800])
    finally:
        if owned is not None:
            try:
                report["cleanup"] = owned.close()
            except Exception as error:
                report.update(status="failed", cleanup_error=type(error).__name__ + ": " + str(error)[:500])
        if before is not None:
            try:
                report["profile_preserved_across_owned_launch"] = before == qa.profile_fingerprint(profile)
                if not report["profile_preserved_across_owned_launch"]:
                    report.update(status="failed", preservation_error="Configuration or logical sessions changed; no automatic restore")
            except Exception as error:
                report.update(status="failed", preservation_error=type(error).__name__ + ": " + str(error)[:500])
        with (output / "runner-result.json").open("x", encoding="utf-8") as stream:
            json.dump(report, stream, ensure_ascii=False, indent=2)
            stream.write("\n")
    print(json.dumps({"status": report["status"], "checks": len(report["checks"]),
                      "report": str(output / "runner-result.json"), "error": report.get("error")}, ensure_ascii=True))
    return int(report["status"] != "passed_read_only_ui")


def self_test():
    class Helpers(unittest.TestCase):
        def test_environment_retains_paths_drops_credentials(self):
            source = {"LOCALAPPDATA": r"C:\Fixture\Local", "USERPROFILE": r"C:\Fixture",
                      "SystemRoot": r"C:\Windows", "PATH": "untrusted", "OPENAI_API_KEY": "private",
                      "OPENCODE_CONFIG_CONTENT": "private", "HTTP_PROXY": "private"}
            result = host_environment(source, 12345)
            self.assertEqual(result["LOCALAPPDATA"], source["LOCALAPPDATA"])
            self.assertEqual(result["USERPROFILE"], source["USERPROFILE"])
            self.assertNotIn("OPENAI_API_KEY", result)
            self.assertNotIn("OPENCODE_CONFIG_CONTENT", result)
            self.assertNotIn("HTTP_PROXY", result)
            self.assertEqual(result["OPENCODE_DISABLE_AUTOUPDATE"], "1")
            self.assertIn("--remote-debugging-address=127.0.0.1", result["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"])

        def test_invalid_identity_is_rejected_before_runtime(self):
            with self.assertRaises(AssertionError):
                validate_hashes(SimpleNamespace(host_sha256="bad", engine_sha256="a" * 64, compiled_inputs_sha256="b" * 64))
            with self.assertRaises(AssertionError):
                host_environment({}, 0)

        def test_onboarding_clicks_once_without_a_locator_handler(self):
            for visible in (True, False):
                with self.subTest(visible=visible):
                    page = mock.Mock()
                    guide = page.get_by_role.return_value
                    guide.is_visible.return_value = visible
                    with mock.patch("playwright.sync_api.expect") as expect:
                        dismiss_onboarding(page)
                    page.add_locator_handler.assert_not_called()
                    page.wait_for_function.assert_called_once()
                    if visible:
                        guide.get_by_role.assert_called_once_with("button", name="Agora não", exact=True)
                        guide.get_by_role.return_value.click.assert_called_once_with()
                    else:
                        guide.get_by_role.assert_not_called()
                    expect.assert_called_once_with(guide)
                    expect.return_value.to_be_hidden.assert_called_once_with(timeout=10000)

    return int(not unittest.TextTestRunner().run(unittest.defaultTestLoader.loadTestsFromTestCase(Helpers)).wasSuccessful())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--execute", action="store_true")
    parser.add_argument("--host-sha256")
    parser.add_argument("--engine-sha256")
    parser.add_argument("--compiled-inputs", type=Path)
    parser.add_argument("--compiled-inputs-sha256")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.self_test:
        return self_test()
    for name in ("execute", "host_sha256", "engine_sha256", "compiled_inputs", "compiled_inputs_sha256", "output"):
        if not getattr(args, name):
            parser.error("--" + name.replace("_", "-") + " is required for runtime")
    return run(args)


if __name__ == "__main__":
    raise SystemExit(main())
