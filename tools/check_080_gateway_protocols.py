#!/usr/bin/env python3
"""Run preserved gateway contracts against the independently built 0.8.0 engine."""
import check_070_gateway_protocols as preserved
import check_070_session_runtime as lifecycle


def main():
    preserved.VERSION = "0.8.0"
    lifecycle.VERSION = "0.8.0"
    return preserved.main()


if __name__ == "__main__":
    raise SystemExit(main())
