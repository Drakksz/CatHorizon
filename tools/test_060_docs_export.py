#!/usr/bin/env python3
"""Verify public documentation selection and the actual ZIP with synthetic private data."""
from __future__ import annotations

import hashlib
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("docs_source_export", ROOT / "tools/make_source_archive.py")
EXPORT = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(EXPORT)
TEMP_PARENT = Path(os.environ["LOCALAPPDATA"]) / "Temp/opencode" if os.name == "nt" else None
PRIVATE_MARKER = b"SYNTHETIC_PRIVATE_DOC_EXPORT_MARKER"

PUBLIC_DOCS = {
    "docs/README.md": b"# Documentation\n",
    "docs/source-map.md": b"# Source map\n",
    "docs/guides/network.md": b"# Network\n",
    "docs/guides/authentication.md": b"# Authentication guide\n",
    "docs/guides/credentials.md": b"# Credential handling guide\n",
    "docs/guides/profiles.md": b"# Profile guide\n",
    "docs/guides/build.md": b"# Build guide\n",
    "docs/guides/config.md": b"# Configuration guide\n",
    "docs/guides/private-providers.md": b"# Private providers guide\n",
    "docs/guides/backups.md": b"# Backup guide\n",
    "docs/reference/api.schema.json": b'{"type":"object"}\n',
    "docs/reference/openapi.yaml": b"openapi: 3.1.0\n",
    "docs/reference/status.csv": b"code,meaning\n200,success\n",
    "docs/reference/usage.rst": b"Usage\n=====\n",
    "docs/reference/limits.txt": b"Public limits\n",
    "docs/site/index.html": b"<!doctype html><title>Public docs</title>\n",
    "docs/site/docs.css": b"body { color: black; }\n",
    "docs/site/docs.js": b"console.info('public documentation');\n",
    "docs/images/diagram.svg": b'<svg xmlns="http://www.w3.org/2000/svg"/>\n',
    "docs/images/public-backup-flow.svg": b'<svg xmlns="http://www.w3.org/2000/svg"/>\n',
    "docs/images/logo.PNG": b"\x89PNG\r\n\x1a\nsynthetic-public-image",
    "docs/downloads/guide.pdf": b"%PDF-1.7\nsynthetic-public-attachment\n",
}
PUBLIC_EXAMPLES = {
    "docs/examples/.env.example": b"API_KEY=replace-me\n",
    "docs/examples/.env.sample": b"API_KEY=replace-me\n",
    "docs/examples/.env.production.template": b"API_KEY=replace-me\n",
    "docs/examples/.ENV.DEV.EXAMPLE": b"API_KEY=replace-me\n",
    "docs/examples/config.example.json": b'{"apiKey":"replace-me"}\n',
    "docs/examples/auth.sample.yaml": b"token: replace-me\n",
    "docs/examples/integrations.template.jsonc": b'{"token":"replace-me"}\n',
}
PRIVATE_DOCS = (
    "docs/.env", "docs/.env.local", "docs/.env.production", "docs/.env.example.local",
    "docs/.envrc", "docs/integrations.json", "docs/INTEGRATIONS.JSON",
    "docs/config.json", "docs/config.local.jsonc", "docs/config/auth.yaml",
    "docs/auth.json", "docs/auth.yml", "docs/settings.toml", "docs/opencode.jsonc",
    "docs/credentials.json", "docs/provider-credentials.json", "docs/secrets.yaml",
    "docs/access-token.txt", "docs/cookies.json", "docs/profile.json",
    "docs/profile/auth.json", "docs/profiles/local/prompt.md", "docs/PrOfIlEs/README.md",
    "docs/credentials/README.md", "docs/secrets/notes.txt", "docs/private/capture.png",
    "docs/.config/auth.json", "docs/.ssh/id_rsa", "docs/.aws/credentials",
    "docs/evidence.private.log", "docs/evidence.PRIVATE.json", "docs/session.log",
    "docs/session.private.md", "docs/profile-backup/notes.md",
    "docs/profiles/examples/.env.example", "docs/private/config.example.json",
)
GENERATED_DOCS = (
    "docs/node_modules/generated.js", "docs/.cache/generated.txt", "docs/CACHE/entry.json",
    "docs/dist/index.html", "docs/BUILD/index.html", "docs/builds/result.md",
    "docs/target/generated.json", "docs/coverage/index.html", "docs/.next/output.js",
    "docs/__pycache__/bytecode.pyc", "docs/backups/guide.md", "docs/guide.backup.md",
    "docs/archives/profile.zip", "docs/archives/profile.tar.gz", "docs/data/profile.sqlite",
    "docs/helpers/engine.exe", "docs/helpers/module.dll", "docs/keys/signing.pem",
    "docs/keys/signing.key", "docs/guide.md.bak", "docs/guide.unknown",
)


class DocsExportContracts(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="cathorizon-docs-export-", dir=TEMP_PARENT)
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        tool = b"# synthetic public tool\n"
        contents = {
            "source/src/fixture.ts": b"export const fixture = true\n",
            "source/packages/v5-recovery/integration.json": json.dumps({
                "version": "0.6.0", "deliveryInputs": [{"path": "tools/fixture.py",
                    "sha256": hashlib.sha256(tool).hexdigest(), "bytes": len(tool)}],
            }).encode(),
            "native/fixture.rs": b"// fixture\n", "tools/fixture.py": tool,
            "notices/fixture.md": b"# Notice\n", "LICENSE": b"Fixture license\n",
            "README.md": b"# Product\n", "recovered/private.md": PRIVATE_MARKER,
            "dist/private.md": PRIVATE_MARKER,
            **PUBLIC_DOCS, **PUBLIC_EXAMPLES,
            **dict.fromkeys((*PRIVATE_DOCS, *GENERATED_DOCS), PRIVATE_MARKER),
        }
        for name, content in contents.items():
            target = self.root / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content)
        for patcher in (patch.object(EXPORT, "ROOT", self.root), patch.object(EXPORT, "git", side_effect=self.git)):
            patcher.start()
            self.addCleanup(patcher.stop)

    @staticmethod
    def git(*arguments):
        if arguments == ("ls-files", "-z", "--cached", "--others", "--exclude-standard"):
            return b"src/fixture.ts\0packages/v5-recovery/integration.json\0"
        if arguments == ("rev-parse", "HEAD"):
            return b"0123456789abcdef0123456789abcdef01234567\n"
        if arguments == ("status", "--porcelain=v1", "-z"):
            return b""
        raise AssertionError(f"Unexpected Git command: {arguments!r}")

    def test_own_docs_are_selected_while_generated_and_private_trees_stay_out(self):
        selected = dict(EXPORT.source_files())
        for name in ("docs/README.md", "docs/source-map.md", "docs/guides/network.md"):
            self.assertIn(name, selected)
            self.assertEqual(selected[name].read_bytes(), PUBLIC_DOCS[name])
        for name in ("docs/node_modules/generated.js", "docs/.cache/generated.txt", "recovered/private.md", "dist/private.md"):
            self.assertNotIn(name, selected)

    def test_public_guides_and_attachments_keep_exact_bytes(self):
        selected = dict(EXPORT.source_files())
        for name, content in PUBLIC_DOCS.items():
            with self.subTest(path=name):
                self.assertIn(name, selected)
                self.assertEqual(selected[name].read_bytes(), content)

    def test_private_configs_profiles_and_markers_are_excluded(self):
        selected = dict(EXPORT.source_files())
        for name in PRIVATE_DOCS:
            with self.subTest(path=name):
                self.assertNotIn(name, selected)

    def test_generated_trees_and_unsupported_attachments_are_excluded(self):
        selected = dict(EXPORT.source_files())
        for name in GENERATED_DOCS:
            with self.subTest(path=name):
                self.assertNotIn(name, selected)

    def test_env_examples_and_marked_config_examples_are_public(self):
        selected = dict(EXPORT.source_files())
        for name, content in PUBLIC_EXAMPLES.items():
            with self.subTest(path=name):
                self.assertIn(name, selected)
                self.assertEqual(selected[name].read_bytes(), content)

    def test_private_and_generated_directories_are_pruned_before_reading(self):
        original = EXPORT.os.scandir
        blocked = {self.root / "docs" / name for name in ("profile", "profiles", "PrOfIlEs", "private", "BUILD", "node_modules", ".cache")}

        def scandir(path):
            if Path(path) in blocked:
                raise AssertionError("Excluded synthetic directory was traversed")
            return original(path)

        with patch.object(EXPORT.os, "scandir", side_effect=scandir):
            self.assertIn("docs/guides/network.md", dict(EXPORT.source_files()))

    def test_zip_and_manifest_omit_private_paths_and_bytes(self):
        output = self.root / "dist/public-docs.zip"
        result = EXPORT.archive(output)
        self.assertEqual(result["sha256"], hashlib.sha256(output.read_bytes()).hexdigest())
        with zipfile.ZipFile(output) as archive:
            self.assertIsNone(archive.testzip())
            manifest = json.loads(archive.read("source-manifest.json"))
            records = {row["path"]: row for row in manifest["files"]}
            docs = {name for name in archive.namelist() if name.startswith("docs/")}
            self.assertEqual(docs, PUBLIC_DOCS.keys() | PUBLIC_EXAMPLES.keys())
            self.assertEqual(set(archive.namelist()), records.keys() | {"source-manifest.json"})
            for name in archive.namelist():
                content = archive.read(name)
                self.assertNotIn(PRIVATE_MARKER, content, name)
                if name in records:
                    self.assertEqual(records[name]["sha256"], hashlib.sha256(content).hexdigest())
                    self.assertEqual(records[name]["size"], len(content))
            for name, content in (PUBLIC_DOCS | PUBLIC_EXAMPLES).items():
                self.assertEqual(archive.read(name), content)


if __name__ == "__main__":
    unittest.main()
