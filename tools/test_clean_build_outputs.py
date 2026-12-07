"""Verifica os limites da limpeza de artefatos antes de usá-la em builds reais."""
import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

SPEC = importlib.util.spec_from_file_location('cleanup', Path(__file__).with_name('clean_build_outputs.py'))
cleanup = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(cleanup)


class CleanupTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='cathorizon-cleanup-test-',
            dir=Path(os.environ['LOCALAPPDATA']) / 'Temp/opencode')
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        (self.root / 'source/.cathorizon-build').mkdir(parents=True)
        (self.root / 'source/VERSION').write_text('0.1.1', encoding='utf-8')
        (self.root / 'dist').mkdir()
        for name in ('20261206-100000-aaaaaa', '20261206-110000-bbbbbb'):
            path = self.root / 'source/.cathorizon-build' / name
            path.mkdir()
            (path / 'build-result.json').write_text(json.dumps({'buildRevision': name}), encoding='utf-8')
            (path / 'engine.exe').write_bytes(b'generated binary')
        for name in ('release-0.1.0', 'release-0.1.1'):
            path = self.root / 'dist' / name / 'package'
            path.mkdir(parents=True)
            (path / 'package-manifest.json').write_text('{"name":"CatHorizon"}', encoding='utf-8')
        (self.root / 'dist/release-user-files').mkdir()
        self.old = self.root / 'source/.cathorizon-build/20261206-100000-aaaaaa'
        self.latest = self.root / 'source/.cathorizon-build/20261206-110000-bbbbbb'

    def run_cleanup(self, *arguments):
        output = io.StringIO()
        with patch.object(cleanup, 'ROOT', self.root), patch('sys.argv', ['cleanup', '--keep-builds', '1', *arguments]), contextlib.redirect_stdout(output):
            cleanup.main()
        return json.loads(output.getvalue())

    def test_dry_run_preserves_every_directory(self):
        report = self.run_cleanup()
        self.assertEqual(report['removed_bytes'], 0)
        self.assertTrue(self.old.exists())
        self.assertTrue((self.root / 'dist/release-0.1.0').exists())

    def test_execute_preserves_latest_current_release_and_unidentified_files(self):
        report = self.run_cleanup('--execute')
        self.assertGreater(report['removed_bytes'], 0)
        self.assertFalse(self.old.exists())
        self.assertTrue(self.latest.exists())
        self.assertTrue((self.root / 'dist/release-0.1.1').exists())
        self.assertTrue((self.root / 'dist/release-user-files').exists())
        self.assertTrue((self.root / 'analysis/build-output-history/source/.cathorizon-build' / self.old.name / 'build-result.json').is_file())

    def test_invalid_tree_stops_all_deletion(self):
        inspect = cleanup.regular_tree
        def checked(path):
            if path.name == 'release-0.1.0':
                raise ValueError('Link ou junção preservado')
            return inspect(path)
        with patch.object(cleanup, 'regular_tree', side_effect=checked), self.assertRaises(ValueError):
            self.run_cleanup('--execute')
        self.assertTrue(self.old.exists())
        self.assertTrue((self.root / 'dist/release-0.1.0').exists())

    def test_paths_outside_project_are_rejected(self):
        with patch.object(cleanup, 'ROOT', self.root), self.assertRaises(ValueError):
            cleanup.regular_tree(self.root.parent)


if __name__ == '__main__':
    unittest.main()
