#!/usr/bin/env python3
"""Exercise the 0.10.3 native host with the isolated 0.10.2 close/reopen checks.

Only --execute launches the explicitly pinned host and engine. The inherited
jobs, disposable profile, TCP guard and browser audit remain unchanged; no
firewall rules, installer or personal profile are used. New runs default to a
fresh analysis/qa-0103-native-<UTC> directory. Explorer gestures remain untested.
"""
from datetime import datetime, timezone
from unittest.mock import patch

import check_0102_native as previous

VERSION = '0.10.3'
qa = previous.qa
_arguments = qa.arguments


def arguments(argv=None):
    args = _arguments(argv)
    if args.output is None:
        args.output = qa.ROOT / 'analysis' / ('qa-0103-native-' +
                                              datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-%f'))
    return args


def bindings():
    return patch.multiple(qa, VERSION=VERSION, Desktop=previous.Desktop, exercise=previous.exercise,
                          environment=previous.environment, run=previous.run, arguments=arguments,
                          __file__=__file__, __doc__=__doc__)


def main():
    with bindings():
        return qa.main()


if __name__ == '__main__':
    raise SystemExit(main())
