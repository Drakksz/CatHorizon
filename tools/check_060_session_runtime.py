#!/usr/bin/env python3
"""Run the existing isolated session/SSE regression against exact 0.6.0 inputs.

Reuses the preserved 0.5.0 harness helpers. Every runtime result is produced
again using the supplied 0.6.0 executable and its exact compiled-input hashes.
"""
from __future__ import annotations

import argparse
from pathlib import Path

import check_050_session_runtime as regression


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--execute", action="store_true")
    parser.add_argument("--engine", type=Path)
    parser.add_argument("--engine-sha256")
    parser.add_argument("--compiled-inputs", type=Path)
    parser.add_argument("--compiled-inputs-sha256")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    args.version = "0.6.0"
    if args.self_test:
        return regression.self_test()
    for name in ("execute", "engine", "engine_sha256", "compiled_inputs", "compiled_inputs_sha256", "output"):
        if not getattr(args, name):
            parser.error("--" + name.replace("_", "-") + " is required for runtime")
    return regression.runtime(args)


if __name__ == "__main__":
    raise SystemExit(main())
