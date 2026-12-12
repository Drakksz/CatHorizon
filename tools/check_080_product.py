#!/usr/bin/env python3
"""Reuse local product regressions and the new key panel on the exact 0.8.0 engine.

The preserved harness files remain unchanged. The current process specializes
their expected version and browser exercise; new output binds the new binaries.
"""
import check_070_product as preserved
import check_070_session_runtime as lifecycle
import check_080_compiled_panels as panels


def main():
    preserved.VERSION = "0.8.0"
    lifecycle.VERSION = "0.8.0"
    preserved.panels = panels
    return preserved.main()


if __name__ == "__main__":
    raise SystemExit(main())
