#!/usr/bin/env python3
"""Small publication contracts with inert bytes, a fake GH API and temporary paths."""
from __future__ import annotations

import copy
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

SPEC = importlib.util.spec_from_file_location("publication_0103_tests", Path(__file__).with_name("check_0103_publication.py"))
CHECK = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(CHECK)
COMMIT = "a" * 40


class FakeGitHub:
    def __init__(self, files):
        self.data = {name: path.read_bytes() for name, path in files.items()}
        self.assets = [{"name": name, "id": index + 1, "size": len(raw), "digest": "sha256:" + CHECK.hashlib.sha256(raw).hexdigest(),
                        "state": "uploaded", "browser_download_url": f"https://github.com/{CHECK.REPO}/releases/download/{CHECK.TAG}/{name}"}
                       for index, (name, raw) in enumerate(sorted(self.data.items()))]
        self.downloaded, self.asset_reads = [], 0
        self.corrupt, self.after_download, self.change_after_downloads = None, None, False

    def read(self, endpoint):
        if endpoint == "user":
            return {"login": "Drakksz"}
        if endpoint in {CHECK.PREFIX + "releases/tags/" + CHECK.TAG, CHECK.PREFIX + "releases/latest"}:
            return {"id": 42, "tag_name": CHECK.TAG, "draft": False, "prerelease": False, "html_url": CHECK.RELEASE_URL}
        if endpoint == CHECK.PREFIX + "git/ref/tags/" + CHECK.TAG:
            return {"object": {"type": "commit", "sha": COMMIT}}
        if endpoint == CHECK.PREFIX + "releases/42/assets?per_page=100":
            self.asset_reads += 1
            result = copy.deepcopy(self.assets)
            if self.change_after_downloads and self.asset_reads > 1:
                result[0]["id"] = 123456
            return result
        raise AssertionError("Unexpected endpoint")

    def download(self, asset_id, destination):
        row, = [row for row in self.assets if row["id"] == asset_id]
        name = row["name"]
        raw = self.data[name]
        if self.corrupt == name:
            raw = b"!" + raw[1:]
        destination.write_bytes(raw)
        self.downloaded.append(name)
        if self.after_download:
            self.after_download()


class PublicationContracts(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="cathorizon-0103-publication-test-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.directory, self.assets_dir = self.root / "distribution", self.root / "selection"
        self.directory.mkdir()
        self.assets_dir.mkdir()
        for name in sorted(CHECK.ARTIFACTS):
            # Inert strings, not executables or valid package archives.
            (self.directory / name).write_bytes(("synthetic " + name).encode())
        identities = {name: CHECK.identity(self.directory / name) for name in CHECK.ARTIFACTS}
        manifest = {"name": "CatHorizon", "version": CHECK.VERSION, "integrityVerified": True,
                    "integrityReport": "integrity-verification.json", "validatedInstallerSha256": identities["CatHorizon-Setup.exe"]["sha256"],
                    "artifacts": [{"path": name, "size": row["bytes"], "sha256": row["sha256"]}
                                  for name, row in sorted(identities.items())]}
        (self.directory / "release.json").write_bytes(json.dumps(manifest).encode())
        (self.directory / "SHA256SUMS").write_bytes("".join(f"{row['sha256']}  {name}\n" for name, row in sorted(identities.items())).encode())
        (self.directory / "integrity-verification.json").write_bytes(b'{"success":true}')
        for name in sorted(CHECK.DISTRIBUTION):
            (self.assets_dir / name).write_bytes((self.directory / name).read_bytes())
        (self.assets_dir / "release-notes.md").write_bytes(b"Synthetic release notes")
        (self.assets_dir / "validation.json").write_bytes(b'{"synthetic":true}')
        self.files = {path.name: path for path in self.assets_dir.iterdir()}
        self.api = FakeGitHub(self.files)

    def verify(self):
        return CHECK.verify(self.directory, self.assets_dir, COMMIT, 42, api=self.api)

    def test_all_assets_downloaded_and_manifests_compared_exactly(self):
        with mock.patch.object(CHECK, "same_bytes", wraps=CHECK.same_bytes) as comparison:
            result = self.verify()
        self.assertEqual((result["assets_count"], result["assets_matched"], result["assets_downloaded"]), (8, 8, 8))
        self.assertEqual(set(self.api.downloaded), self.files.keys())
        self.assertEqual(comparison.call_count, 2)
        self.assertTrue(result["success"] and result["downloaded_manifests_byte_equal"])
        self.assertEqual(set(result["manifest_byte_comparisons"]), CHECK.MANIFESTS)
        text = json.dumps(result)
        self.assertNotIn(str(self.root), text)
        for row in result["assets"]:
            self.assertEqual(row["sha256"], row["remote_sha256"])
            self.assertEqual(row["sha256"], row["downloaded_sha256"])
            self.assertTrue(row["download_url"].startswith("https://github.com/Drakksz/CatHorizon/releases/download/v0.10.3/"))

    def test_eight_or_nine_attachments_and_exact_remote_names(self):
        (self.assets_dir / "ninth.md").write_bytes(b"Optional ninth attachment")
        files = {path.name: path for path in self.assets_dir.iterdir()}
        result = CHECK.verify(self.directory, self.assets_dir, COMMIT, api=FakeGitHub(files))
        self.assertEqual(result["assets_downloaded"], 9)
        self.api.assets[-1]["name"] = "unselected.json"
        self.api.assets[-1]["browser_download_url"] = f"https://github.com/{CHECK.REPO}/releases/download/{CHECK.TAG}/unselected.json"
        (self.assets_dir / "ninth.md").unlink()
        with self.assertRaisesRegex(CHECK.VerificationError, "exact upload selection"):
            self.verify()
        self.assertEqual(self.api.downloaded, [])

    def test_bad_remote_digest_size_or_url_fail_before_download(self):
        for field, value in (("digest", None), ("digest", "sha256:" + "0" * 64), ("size", 12345),
                             ("browser_download_url", "https://example.invalid/private")):
            self.api = FakeGitHub(self.files)
            self.api.assets[0][field] = value
            with self.subTest(field=field, value=value), self.assertRaises(CHECK.VerificationError):
                self.verify()
            self.assertEqual(self.api.downloaded, [])

    def test_api_metadata_does_not_replace_downloaded_byte_verification(self):
        self.api.corrupt = "CatHorizon-Setup.exe"
        with self.assertRaisesRegex(CHECK.VerificationError, "Downloaded asset size or SHA-256 differs"):
            self.verify()

    def test_both_manifest_comparisons_are_required(self):
        with mock.patch.object(CHECK, "same_bytes", return_value=False), self.assertRaisesRegex(CHECK.VerificationError, "manifest bytes"):
            self.verify()

    def test_remote_mutation_during_downloads_is_rejected(self):
        self.api.change_after_downloads = True
        with self.assertRaisesRegex(CHECK.VerificationError, "publication changed"):
            self.verify()

    def test_local_mutation_during_downloads_is_rejected(self):
        self.api.after_download = lambda: (self.assets_dir / "release-notes.md").write_bytes(b"changed selection")
        with self.assertRaisesRegex(CHECK.VerificationError, "selection changed"):
            self.verify()

    def test_commit_mismatch_is_rejected(self):
        with self.assertRaisesRegex(CHECK.VerificationError, "different commit"):
            CHECK.verify(self.directory, self.assets_dir, "b" * 40, api=self.api)
        self.assertEqual(self.api.downloaded, [])

    def test_gh_environment_override_is_child_only_and_explicit_auth_wins(self):
        source = {"LOCALAPPDATA": r"C:\Users\operator\AppData\Local", "APPDATA": r"C:\Users\operator\AppData\Roaming",
                  "XDG_CONFIG_HOME": "c:/users/operator/appdata/local/CatHorizon/config/", "GH_DEBUG": "api"}
        original = dict(source)
        child = CHECK.child_environment(source)
        self.assertEqual(source, original)
        self.assertEqual(child["GH_CONFIG_DIR"], r"C:\Users\operator\AppData\Roaming\GitHub CLI")
        self.assertNotIn("GH_DEBUG", child)
        for key in ("GH_CONFIG_DIR", "GH_TOKEN", "GITHUB_TOKEN"):
            child = CHECK.child_environment({**source, key: "already-selected"})
            self.assertEqual(child.get(key), "already-selected")
            if key != "GH_CONFIG_DIR":
                self.assertNotIn("GH_CONFIG_DIR", child)

    def test_receipt_creation_is_exclusive_and_preserves_previous_bytes(self):
        report = self.verify()
        target = self.root / "receipt.json"
        with mock.patch.object(CHECK, "RECEIPT", target):
            CHECK.record(report)
            original = target.read_bytes()
            with self.assertRaises(FileExistsError):
                CHECK.record(report)
        self.assertEqual(target.read_bytes(), original)

    def test_checker_changes_only_the_0102_version_literals(self):
        directory = Path(__file__).parent
        old = (directory / "check_0102_publication.py").read_bytes()
        new = (directory / "check_0103_publication.py").read_bytes()
        self.assertEqual(new, old.replace(b"0.10.2", b"0.10.3").replace(b"0102", b"0103"))

    def test_all_nine_standard_0103_attachments_are_verified(self):
        for name in ("release-notes.md", "validation.json"):
            (self.assets_dir / name).unlink()
        supplementary = {"release-0.10.3-installation.json", "release-0.10.3-qa.json", "version-0.10.3-validation.md"}
        for name in supplementary:
            (self.assets_dir / name).write_bytes(("synthetic " + name).encode())
        files = {path.name: path for path in self.assets_dir.iterdir()}
        result = CHECK.verify(self.directory, self.assets_dir, COMMIT, 42, api=FakeGitHub(files))
        self.assertEqual((result["version"], result["tag"], result["assets_downloaded"]), ("0.10.3", "v0.10.3", 9))
        self.assertEqual({row["name"] for row in result["assets"]}, CHECK.DISTRIBUTION | supplementary)


if __name__ == "__main__":
    unittest.main()
