#!/usr/bin/env python3
"""Use the preserved installed-UI guards for the independently built 0.8.0.

Only this process's module instances receive the new expected version. The
historical harness, its receipts and published binaries remain unchanged.
"""
import check_070_session_runtime as lifecycle
import run_070_installed_ui as preserved


def main():
    lifecycle.VERSION = "0.8.0"
    preserved.VERSION = "0.8.0"
    return preserved.main()


if __name__ == "__main__":
    raise SystemExit(main())
