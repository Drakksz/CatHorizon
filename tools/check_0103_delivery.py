#!/usr/bin/env python3
"""Exercise the 0.10.3 public QA inventory gate offline with in-memory ZIPs.

The positive fixture is read from the immutable historical Git blob. This runs
no product, build, installer, publication or full distribution verification.
"""
from __future__ import annotations

import hashlib
import io
from pathlib import Path
import subprocess
import unittest
import zipfile

import run_0103_delivery as delivery


class PublicQaInventoryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.name = 'analysis/qa-0102-host-exit.json'
        snapshot = Path(__file__).resolve().parents[1] / 'github'
        cls.original = subprocess.run(
            ['git', '--no-optional-locks', '-C', str(snapshot), 'show',
             f'{delivery.HISTORICAL_PUBLIC_QA_COMMIT}:{cls.name}'],
            check=True, capture_output=True).stdout

    def check_gate(self, data, *, name=None, record=None, extra=None):
        name = name or self.name
        if record is None:
            record = {'path': name, 'size': len(data),
                      'sha256': hashlib.sha256(data).hexdigest()}
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, 'w') as archive:
            archive.writestr(name, data)
            if extra is not None:
                archive.writestr(extra, b'{}')
        with zipfile.ZipFile(buffer) as archive:
            return delivery.check_public_qa_inventory(archive, {name: record})

    def test_exact_historical_blob_passes(self):
        accepted = self.check_gate(self.original)
        self.assertEqual(accepted, [dict(
            path=self.name, bytes=4195,
            sha256='1992af58b58069135dc8436e4de20847ff599c14b6fb541a83293e09b24797e9',
            source_commit='b233a6bfa7ea95f50b65355f71008c8e127687a0')])

    def test_new_0103_qa_is_rejected(self):
        with self.assertRaisesRegex(ValueError, 'Private QA inventory'):
            self.check_gate(b'{}', name='analysis/qa-0103-runtime.json')

    def test_unlisted_0103_qa_is_rejected(self):
        with self.assertRaisesRegex(ValueError, 'Private QA inventory'):
            self.check_gate(self.original, extra='analysis/qa-0103-runtime.json')

    def test_modified_historical_receipt_is_rejected(self):
        changed = bytes([self.original[0] ^ 1]) + self.original[1:]
        with self.assertRaisesRegex(ValueError, 'Historical public QA manifest identity differs'):
            self.check_gate(changed)

    def test_forged_historical_manifest_is_rejected(self):
        changed = bytes([self.original[0] ^ 1]) + self.original[1:]
        record = {'path': self.name, 'size': len(self.original),
                  'sha256': hashlib.sha256(self.original).hexdigest()}
        with self.assertRaisesRegex(ValueError, 'Historical public QA bytes differ'):
            self.check_gate(changed, record=record)


if __name__ == '__main__':
    unittest.main(verbosity=2)
