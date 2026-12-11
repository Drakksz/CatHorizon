#!/usr/bin/env python3
"""Re-run installed WebView2 regressions on exact CatHorizon 0.6.0 artifacts.

Uses the preserved owned-process, read-only QA helpers. Results and screenshots
are new, private evidence; earlier 0.5.0 checks do not approve this executable.
"""
from __future__ import annotations

import argparse
from pathlib import Path

import run_050_installed_ui as runner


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
        return runner.self_test()
    for name in ("execute", "host_sha256", "engine_sha256", "compiled_inputs", "compiled_inputs_sha256", "output"):
        if not getattr(args, name):
            parser.error("--" + name.replace("_", "-") + " is required for runtime")
    # This changes only the imported harness module in this process, never the
    # historical tool on disk or a result recorded by the previous release.
    runner.VERSION = "0.6.0"
    runner.qa.STABLE_CRITERIA = {
        **runner.qa.STABLE_CRITERIA,
        "compiled_ui": "exact 0.6.0 engine/compiled-input hashes; existing menus, tokens, pets and access",
    }
    return runner.run(args)


if __name__ == "__main__":
    raise SystemExit(main())
