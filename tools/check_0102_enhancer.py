#!/usr/bin/env python3
"""Run the existing 34 Enhancer browser cases with the 0.10.2 fallback wording.

The inherited behavior assertions and fixture API are unchanged. Only the three
legacy banner fragments below are translated to the product's explicit labels.
Source assets are the default; the inherited engine/manifest SHA-256 arguments
also support pinned compiled assets. No installed profile or model is used.
"""
from contextlib import contextmanager
import hashlib
from pathlib import Path
from unittest.mock import patch

import check_0101_enhancer as previous

VERSION = '0.10.2'
OUTPUT = previous.fixture.ROOT / 'analysis/qa-0102-enhancer'
BANNER_LABELS = {
    'Local': 'Revisão local sem IA',
    'IA indisponível': 'IA remota indisponível',
    'IA indisponível (HTTP 502)': 'IA remota indisponível (HTTP 502)',
}
_expect = previous.expect
_asset_reader = previous.asset_reader
_source_harness = Path(previous.__file__)


class BannerAssertions:
    def __init__(self, assertions):
        self.assertions = assertions

    def __getattr__(self, name):
        return getattr(self.assertions, name)

    def to_contain_text(self, expected, **kwargs):
        if isinstance(expected, str):
            expected = BANNER_LABELS.get(expected, expected)
        return self.assertions.to_contain_text(expected, **kwargs)


def expect(actual, message=None):
    return BannerAssertions(_expect(actual, message))


@contextmanager
def asset_reader(args, output, report):
    report['inherited_harness'] = {
        'path': 'tools/check_0101_enhancer.py',
        'sha256': hashlib.sha256(_source_harness.read_bytes()).hexdigest(),
        'banner_labels': BANNER_LABELS,
    }
    with _asset_reader(args, output, report) as read:
        yield read


def main():
    with patch.multiple(previous, VERSION=VERSION, OUTPUT=OUTPUT, expect=expect,
                        asset_reader=asset_reader, __file__=__file__, __doc__=__doc__):
        return previous.main()


if __name__ == '__main__':
    raise SystemExit(main())
