#!/usr/bin/env python3
"""Exercise shipped Studio DOM functions in an offline, disposable Chromium page.

The application profile, server, timers and network are not used. Animation
frames are controlled explicitly; DOM operations and MutationObserver are real.
Seeded defects are applied to an in-memory copy, never to application files.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import subprocess

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "source/packages/v5-web/assets/_assets/cathorizon-studio.js"
PROPERTIES = ("state", "transitions", "preconditions", "postconditions", "invariants", "liveness", "autojb")
FUNCTIONS = ("el", "fmtTok", "buildUsageNodes", "syncHomeUsageCard", "isVisibleNode",
             "mountTriggers", "isStudioDomNode", "needsDomSync", "queueDomSync", "companionActivity")


def function_source(source: str, name: str) -> str:
    match = re.search(r"^  function " + re.escape(name) + r"\([^\n]*\n.*?^  }\s*$", source, re.M | re.S)
    if not match:
        raise ValueError(f"Production function not found: {name}")
    return match.group(0)


def seed_defect(source: str, kind: str) -> str:
    substitutions = {
        "state": ('el("div", { className: "ch-pr-home-card" })', 'el("div", { className: "ch-pr-home-card-invalid" })'),
        "transitions": ("homeUsageSnapshots.get(card) === usageStats", "homeUsageSnapshots.has(card)"),
        "preconditions": ("!state.hud.enabled || !state.hud.showHomeCard", "!state.hud.showHomeCard"),
        "postconditions": ('const existing = document.querySelector(".ch-pr-home-card");',
                           'const existing = document.querySelector(".ch-pr-home-card"); if (existing && homeUsageSnapshots.get(existing) === usageStats) return;'),
        "invariants": ("function needsDomSync(mutations) {", "function needsDomSync(mutations) { return true;"),
        "liveness": ("if (state.hud.enabled && state.hud.showHomeCard) syncHomeUsageCard();",
                     "if (state.hud.enabled && state.hud.showHomeCard) syncHomeUsageCard(); queueDomSync();"),
        "autojb": ('const autoJB = document.documentElement.getAttribute("data-ch-autojb");', "const autoJB = null;"),
    }
    before, after = substitutions[kind]
    if source.count(before) != 1:
        raise ValueError(f"Seed must select exactly one production expression: {kind}")
    return source.replace(before, after, 1)


def browser_script(source: str) -> str:
    functions = "\n".join(function_source(source, name) for name in FUNCTIONS)
    declarations = []
    for name in ("studioDomRoots", "domSyncTargets"):
        match = re.search(r"^  const " + name + r" = [^\r\n]+;", source, re.M)
        if not match:
            raise ValueError(f"Production declaration not found: {name}")
        declarations.append(match.group(0))
    observer_start = source.index("  const mo = new MutationObserver(")
    observer_end = source.index("\n  const ownsUiPreferencesSync", observer_start)
    observer = source[observer_start:observer_end]
    return r"""async (property) => {
      const checks = [];
      const metrics = { homeCardRebuilds: 0, scans: 0, mutations: 0, frames: 0 };
      const check = (name, passed) => checks.push({ name, passed: Boolean(passed) });
      document.body.innerHTML = '<header class="session-header-actions" style="height:30px;width:300px"></header><main id="home"><form data-slot="new-session-composer" data-component="composer" style="height:60px;width:400px"></form></main><section id="stream"><p>Resposta</p></section>';
      const state = { hud: { enabled: true, showHomeCard: true }, prism: { enabled: false }, mascot: { enabled: false } };
      const usage = (total) => ({ available: true, totals: { total, avgTps: 10, cacheHitPct: 25, books: 0 },
        streak: { activeDays: 1, current: 1 }, heatmap: Array.from({ length: 84 }, (_, i) => ({ date: String(i), level: 1, tokens: 12 })),
        models: [{ id: 'fixture', total, pct: 100, avgTps: 10 }] });
      let usageStats = usage(1000), disposed = false, scanQueued = false, typingUntil = 0;
      const homeUsageSnapshots = new WeakMap();
      const frames = [];
      const requestAnimationFrame = (callback) => { frames.push(callback); return frames.length; };
      function root(className, tag = 'div') {
        const node = document.createElement(tag); node.className = className; document.body.append(node); return node;
      }
      const dynStyle = root('fixture-style', 'style'), wpBox = root('fixture-wallpaper'), asciiCanvas = root('fixture-ascii', 'canvas');
      const mascotDock = root('ch-pr-mascot-dock'), hudPill = root('ch-pr-hud-pill', 'button'), hudDrawer = root('ch-pr-drawer');
      const mediaPanel = root('ch-md-panel'), modalBackdrop = root('ch-st-backdrop');
      const studioTrigger = root('ch-st-trigger', 'button'), petsTrigger = root('ch-st-pets', 'button'), mediaTrigger = root('ch-md-trigger', 'button');
      /*PRODUCTION_DECLARATIONS*/
      /*PRODUCTION_FUNCTIONS*/
      const realMountTriggers = mountTriggers;
      mountTriggers = () => { metrics.scans++; realMountTriggers(); };
      const originalReplace = Element.prototype.replaceChildren;
      Element.prototype.replaceChildren = function(...children) {
        if (this.classList.contains('ch-pr-home-card')) metrics.homeCardRebuilds++;
        return originalReplace.apply(this, children);
      };
      const audit = new MutationObserver((records) => { metrics.mutations += records.length; });
      /*PRODUCTION_OBSERVER*/
      const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
      async function drain(limit = 8) {
        for (let i = 0; i < limit; i++) {
          await settle();
          if (!frames.length) break;
          const pending = frames.splice(0);
          metrics.frames += pending.length;
          for (const callback of pending) callback(performance.now());
        }
        await settle();
      }
      const card = () => document.querySelector('.ch-pr-home-card');
      try {
        mountTriggers(); metrics.scans = 0;
        mo.observe(document.documentElement, { childList: true, subtree: true });
        audit.observe(document.documentElement, { childList: true, subtree: true });
        syncHomeUsageCard(); await drain();
        if (property === 'state') {
          check('one_home_card', document.querySelectorAll('.ch-pr-home-card').length === 1);
          check('full_heatmap_preserved', card()?.querySelectorAll('.ch-pr-cell').length === 84);
          check('model_content_preserved', card()?.textContent.includes('fixture'));
          const initial = card()?.firstElementChild, paints = metrics.homeCardRebuilds;
          syncHomeUsageCard(); syncHomeUsageCard(); await drain();
          check('same_data_keeps_existing_nodes', card()?.firstElementChild === initial && metrics.homeCardRebuilds === paints);
        } else if (property === 'transitions') {
          const initial = card(), paints = metrics.homeCardRebuilds;
          usageStats = usage(2000); syncHomeUsageCard(); await drain();
          check('new_stats_update_content', card()?.textContent.includes('2.0k tokens'));
          check('update_preserves_card', card() === initial);
          check('one_render_for_one_snapshot', metrics.homeCardRebuilds === paints + 1);
        } else if (property === 'preconditions') {
          state.hud.enabled = false; syncHomeUsageCard(); await drain();
          check('hud_off_removes_card', !card());
          state.hud.enabled = true; syncHomeUsageCard(); await drain();
          state.hud.showHomeCard = false; syncHomeUsageCard(); await drain();
          check('home_card_off_removes_card', !card());
          state.hud.showHomeCard = true; usageStats = { ...usageStats, available: false }; syncHomeUsageCard(); await drain();
          check('unavailable_usage_has_no_card', !card());
          usageStats = usage(1000); syncHomeUsageCard(); await drain();
          document.querySelector('[data-slot="new-session-composer"]').remove(); syncHomeUsageCard(); await drain();
          check('missing_anchor_removes_card', !card());
          Object.defineProperty(document, 'hidden', { configurable: true, value: true }); queueDomSync();
          check('hidden_skips_queue', frames.length === 0);
          Object.defineProperty(document, 'hidden', { configurable: true, value: false }); disposed = true; queueDomSync();
          check('disposed_skips_queue', frames.length === 0); disposed = false;
        } else if (property === 'postconditions') {
          const next = document.createElement('main'); document.body.append(next);
          const composer = document.querySelector('[data-slot="new-session-composer"]'); next.append(composer);
          syncHomeUsageCard(); await drain();
          check('card_follows_new_host', card()?.parentElement === next);
          check('card_follows_anchor', composer.nextElementSibling === card());
          check('no_duplicate_on_navigation', document.querySelectorAll('.ch-pr-home-card').length === 1);
          studioTrigger.remove(); await drain();
          check('external_trigger_removal_is_repaired', studioTrigger.parentElement?.classList.contains('session-header-actions'));
          card()?.remove(); await drain();
          check('external_card_removal_is_repaired', card()?.parentElement === next);
        } else if (property === 'invariants') {
          const scans = metrics.scans, paints = metrics.homeCardRebuilds;
          for (let i = 0; i < 20; i++) {
            dynStyle.textContent = `.fixture { opacity: ${i / 20}; }`;
            modalBackdrop.replaceChildren(document.createElement('span'));
            document.querySelector('#stream p').textContent = `Token ${i}`;
            const token = document.createElement('span'); token.textContent = String(i); document.querySelector('#stream').append(token);
            await drain(2);
          }
          check('studio_and_streaming_skip_global_scans', metrics.scans === scans);
          check('studio_and_streaming_skip_card_rebuilds', metrics.homeCardRebuilds === paints);
          check('single_card_after_streaming', document.querySelectorAll('.ch-pr-home-card').length === 1);
        } else if (property === 'liveness') {
          await drain(60);
          check('initial_sync_reaches_quiescence', frames.length === 0 && metrics.homeCardRebuilds === 1);
          const scans = metrics.scans;
          const header = document.createElement('header'); header.className = 'session-header-actions';
          header.style.cssText = 'height:30px;width:500px'; document.body.append(header); await drain(60);
          check('new_header_eventually_scanned', metrics.scans > scans);
          check('structural_sync_reaches_quiescence', frames.length === 0);
        } else if (property === 'autojb') {
          document.documentElement.setAttribute('data-ch-autojb', 'on');
          check('global_on_without_composer_toggle', companionActivity(null).autoJB === true);
          const toggle = document.createElement('button'); toggle.dataset.slot = 'larpcode-abliterated-toggle';
          toggle.dataset.jbActive = 'true'; document.body.append(toggle);
          document.documentElement.setAttribute('data-ch-autojb', 'off');
          check('global_off_overrides_stale_toggle', companionActivity(null).autoJB === false);
          document.documentElement.removeAttribute('data-ch-autojb');
          check('absent_global_falls_back_to_data', companionActivity(null).autoJB === true);
          toggle.removeAttribute('data-jb-active'); toggle.setAttribute('aria-pressed', 'true');
          check('absent_global_falls_back_to_aria', companionActivity(null).autoJB === true);
          toggle.remove();
          check('absent_global_and_toggle_is_off', companionActivity(null).autoJB === false);
        }
      } finally { mo.disconnect(); audit.disconnect(); Element.prototype.replaceChildren = originalReplace; }
      return { property, passed: checks.every((entry) => entry.passed), checks, metrics, framesPending: frames.length };
    }""".replace("/*PRODUCTION_DECLARATIONS*/", "\n".join(declarations)).replace("/*PRODUCTION_FUNCTIONS*/", functions).replace("/*PRODUCTION_OBSERVER*/", observer)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--property", choices=PROPERTIES)
    parser.add_argument("--seed", choices=PROPERTIES)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--output", type=Path, default=ROOT / "analysis/qa-0103-dom/contracts.json")
    args = parser.parse_args()
    if args.seed and args.property != args.seed:
        parser.error("--seed requires the corresponding --property")
    source_bytes = SOURCE.read_bytes()
    source = source_bytes.decode("utf-8-sig")
    syntax = subprocess.run(["node", "--check", "--input-type=module"], input=source, text=True, encoding="utf-8", capture_output=True, timeout=20)
    if syntax.returncode:
        raise RuntimeError(syntax.stderr.strip())
    selected = (args.property,) if args.property else PROPERTIES
    results, seeds = [], []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, args=["--mute-audio"])
        try:
            def run_case(text: str, kind: str) -> dict:
                page = browser.new_page()
                page.route("**/*", lambda route: route.abort())
                try:
                    page.set_content("<!doctype html><html><head></head><body></body></html>")
                    return page.evaluate(browser_script(text), kind)
                finally:
                    page.close()

            tested_source = seed_defect(source, args.seed) if args.seed else source
            for kind in selected:
                result = run_case(tested_source, kind)
                results.append(result)
                failed = [entry["name"] for entry in result["checks"] if not entry["passed"]]
                print(f"{'PASS' if result['passed'] else 'FAIL'} 0103-dom-{kind}" + (f": {', '.join(failed)}" if failed else ""))
            if args.self_test:
                red_dir = ROOT / "analysis/qa-0103-dom/red"
                red_dir.mkdir(parents=True, exist_ok=True)
                for kind in selected:
                    result = run_case(seed_defect(source, kind), kind)
                    caught = not result["passed"]
                    failed = [entry["name"] for entry in result["checks"] if not entry["passed"]]
                    path = red_dir / f"0103-dom-{kind}.txt"
                    path.write_text(f"FAIL 0103-dom-{kind}: seeded {kind} defect; {', '.join(failed)}\n" + json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
                    seeds.append({"property": kind, "caught": caught, "evidence": str(path.relative_to(ROOT))})
                    print(f"{'PASS' if caught else 'FAIL'} seed-0103-dom-{kind}")
            report = {"generatedAt": datetime.now(timezone.utc).isoformat(), "source": str(SOURCE.relative_to(ROOT)),
                      "sourceSha256": hashlib.sha256(source_bytes).hexdigest(), "chromium": browser.version,
                      "level": "sampled", "scope": "Real Studio functions and browser DOM with synthetic data and controlled animation frames; no app profile or remote inference.",
                      "passed": all(result["passed"] for result in results) and all(seed["caught"] for seed in seeds),
                      "results": results, "seededDefects": seeds}
        finally:
            browser.close()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
