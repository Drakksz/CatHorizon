#!/usr/bin/env python3
"""Run read-only UI QA against a coordinator-started isolated compiled engine.

Never starts an engine or accesses a personal profile. Host/WebView2 ownership
and installation are deliberately not claimed by this Chromium-only check.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path

import check_050_installed_ui as qa


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--execute", action="store_true", required=True)
    parser.add_argument("--origin", required=True)
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--engine-sha256", required=True)
    parser.add_argument("--engine-pid", type=int, required=True)
    parser.add_argument("--compiled-inputs", type=Path, required=True)
    parser.add_argument("--compiled-inputs-sha256", required=True)
    parser.add_argument("--profile-root", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--require-pets", nargs="+", choices=("cat", "dog"), required=True)
    parser.add_argument("--version", choices=("0.5.0",), default="0.5.0")
    args = parser.parse_args()
    origin = qa.loopback_url(args.origin, origin_only=True)
    approved = Path(os.environ.get("LOCALAPPDATA", Path.home() / "AppData/Local")) / "Temp/opencode"
    qa.require(args.profile_root.absolute().is_relative_to(approved.absolute()), "Compiled QA accepts only a disposable Temp/opencode profile")
    qa.require(".." not in args.profile_root.parts, "Profile path cannot contain parent traversal")
    output = qa.private_output(args.output); output.mkdir(parents=True, exist_ok=False)
    report = {"schema_version": 1, "version": args.version, "status": "failed", "private": True,
              "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "installed_webview2": False,
              "processes_launched": False, "model_called": False, "network_rotation": False,
              "screenshots": [], "checks": [], "required_pets": args.require_pets,
              "stable_criteria": qa.STABLE_CRITERIA,
              "limits": ["Existing isolated compiled engine; not installation or native host validation."]}
    args.installed = False
    try:
        engine = qa.regular(args.engine)
        manifest = qa.regular(args.compiled_inputs)
        qa.require(qa.digest(engine) == args.engine_sha256.lower(), "Compiled engine hash differs")
        qa.require(qa.digest(manifest) == args.compiled_inputs_sha256.lower(), "Compiled manifest hash differs")
        if os.name == "nt":
            qa.require(qa.process_image(args.engine_pid) == engine, "Engine PID/image mismatch")
        expected = qa.expected_assets(json.loads(manifest.read_bytes()), args.engine_sha256, engine.stat().st_size, args.version)
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True, args=["--disable-background-networking", "--disable-sync"])
            try:
                context = browser.new_context(locale="pt-BR", viewport={"width": 1440, "height": 1000})
                page = context.new_page(); page.set_default_timeout(10000)
                # No preference seeding: a first-visit dialog must be dismissed by
                # the coordinator in the disposable profile, not by altering app state here.
                report["page_errors"] = []
                report["console_errors"] = []
                report["external_requests"] = []
                report["blocked_mutations"] = []
                route_state = qa.install_read_only_routes(page, origin, report)
                page.goto(origin, wait_until="domcontentloaded")
                qa.run_attached(args, context, page, origin, expected, output, report, route_state)
            finally:
                browser.close()  # Only the disposable Chromium created above.
    except Exception as error:
        report.update(status="failed", error=type(error).__name__ + ": " + str(error)[:1500])
    with (output / "result.json").open("x", encoding="utf-8") as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2); stream.write("\n")
    print(json.dumps({"status": report["status"], "checks": len(report["checks"]),
                      "report": str(output / "result.json"), "error": report.get("error")}, ensure_ascii=True))
    return int(report["status"] != "passed_read_only_ui")


if __name__ == "__main__":
    raise SystemExit(main())
