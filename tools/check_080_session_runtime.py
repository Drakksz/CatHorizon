#!/usr/bin/env python3
"""Run the preserved session/UI regression with the exact 0.8.0 identity.

Each execution receives a new private output and the new engine/input hashes.
Historical source files and receipts keep their original versions and bytes.
"""
import check_070_session_runtime as preserved


def main():
    preserved.VERSION = "0.8.0"
    return preserved.main()


if __name__ == "__main__":
    raise SystemExit(main())
