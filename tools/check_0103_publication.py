#!/usr/bin/env python3
"""Read-only v0.10.3 GitHub verification, downloading every selected asset.

The upload selection is exactly the 8 or 9 regular files in --assets-dir. The
six canonical distribution files must match --directory. --record exclusively
creates the public receipt; it never replaces an existing receipt or asset.
No upload, release edit, tag mutation, installation or token inspection occurs.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import ntpath
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import tempfile
from urllib.parse import quote

ROOT = Path(__file__).absolute().parents[1]
VERSION, TAG, REPO = "0.10.3", "v0.10.3", "Drakksz/CatHorizon"
PREFIX = f"repos/{REPO}/"
RECEIPT = ROOT / f"analysis/release-{VERSION}-publication-verification.json"
RELEASE_URL = f"https://github.com/{REPO}/releases/tag/{TAG}"
ARTIFACTS = {"CatHorizon-Setup.exe", "CatHorizon-Payload.zip", "CatHorizon-Source.zip"}
MANIFESTS = {"release.json", "SHA256SUMS"}
DISTRIBUTION = ARTIFACTS | MANIFESTS | {"integrity-verification.json"}
BLOCK = 1024 * 1024
SHA256 = re.compile(r"[0-9a-f]{64}")
COMMIT = re.compile(r"[0-9a-f]{40}")


class VerificationError(ValueError):
    """A public diagnostic whose text contains no remote body or local path."""


def require(condition, message):
    if not condition:
        raise VerificationError(message)


def asset_name(value):
    require(isinstance(value, str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,159}", value),
            "Asset names must be simple public filenames")
    require(not re.search(r"(?:^|[._-])(?:private|secrets?|credentials?|tokens?|backup|preimage)(?:[._-]|$)", value, re.I),
            "Private-looking filename refused in the upload selection")
    return value


def checked(path, directory=False):
    path = Path(path).absolute()
    for item in [*reversed(path.parents), path]:
        info = item.lstat()
        require(not stat.S_ISLNK(info.st_mode) and not getattr(info, "st_file_attributes", 0) & 0x400,
                "Links and reparse points are refused")
    require(stat.S_ISDIR(info.st_mode) if directory else stat.S_ISREG(info.st_mode),
            "Expected a regular directory" if directory else "Expected a regular file")
    return path


def identity(path):
    path = checked(path)
    before = path.stat()
    digest, size = hashlib.sha256(), 0
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(BLOCK), b""):
            digest.update(chunk)
            size += len(chunk)
    after = path.stat()
    fields = ("st_dev", "st_ino", "st_size", "st_mtime_ns", "st_ctime_ns")
    require(all(getattr(before, field) == getattr(after, field) for field in fields) and size == before.st_size,
            "Local file changed during hashing")
    return {"bytes": size, "sha256": digest.hexdigest()}


def read_json(path, maximum=BLOCK):
    require(checked(path).stat().st_size <= maximum, "JSON metadata exceeds its limit")
    try:
        document = json.loads(path.read_bytes())
    except (ValueError, UnicodeError):
        raise VerificationError("Invalid JSON metadata") from None
    require(isinstance(document, dict), "Expected a JSON object")
    return document


def local_selection(directory, assets_dir):
    directory, assets_dir = checked(directory, True), checked(assets_dir, True)
    files = {asset_name(path.name): checked(path) for path in assets_dir.iterdir()}
    require(len(files) in {8, 9} and len({name.casefold() for name in files}) == len(files),
            "Select exactly 8 or 9 distinct public release attachments")
    require(DISTRIBUTION <= files.keys(), "Upload selection lacks a canonical distribution file")
    selected = {name: identity(path) for name, path in sorted(files.items())}
    for name in sorted(DISTRIBUTION):
        require(identity(directory / name) == selected[name], "Canonical distribution differs: " + name)
    manifest = read_json(directory / "release.json")
    require(manifest.get("name") == "CatHorizon" and manifest.get("version") == VERSION
            and manifest.get("integrityVerified") is True and manifest.get("integrityReport") == "integrity-verification.json",
            "Wrong product, version or integrity declaration in release.json")
    rows = manifest.get("artifacts")
    require(isinstance(rows, list) and len(rows) == 3 and all(isinstance(row, dict) for row in rows),
            "release.json must declare the three product artifacts")
    declared = {}
    for row in rows:
        name = asset_name(row.get("path"))
        require(name not in declared and name in ARTIFACTS and type(row.get("size")) is int
                and isinstance(row.get("sha256"), str) and SHA256.fullmatch(row["sha256"]),
                "Invalid or duplicate product artifact declaration")
        declared[name] = {"bytes": row["size"], "sha256": row["sha256"]}
    require(declared == {name: selected[name] for name in ARTIFACTS}, "Artifact bytes differ from release.json")
    require(manifest.get("validatedInstallerSha256") == selected["CatHorizon-Setup.exe"]["sha256"],
            "Validated installer identity differs from release.json")
    sums_path = checked(directory / "SHA256SUMS")
    require(sums_path.stat().st_size <= 128 * 1024, "SHA256SUMS exceeds its limit")
    sums = {}
    try:
        for line in sums_path.read_bytes().decode("ascii").splitlines():
            match = re.fullmatch(r"([0-9a-fA-F]{64})  (.+)", line)
            require(match and match[2] not in sums, "Invalid or duplicate SHA256SUMS entry")
            sums[asset_name(match[2])] = match[1].lower()
    except UnicodeError:
        raise VerificationError("SHA256SUMS must be ASCII") from None
    require(sums == {name: selected[name]["sha256"] for name in ARTIFACTS}, "SHA256SUMS differs from the product artifacts")
    require(read_json(directory / "integrity-verification.json").get("success") is True,
            "Canonical integrity report did not pass")
    return directory, assets_dir, files, selected


def child_environment(source=None):
    """Reuse the existing GH login only in the child, keeping the parent intact."""
    env = dict(os.environ if source is None else source)
    explicit = any(env.get(key) for key in ("GH_CONFIG_DIR", "GH_TOKEN", "GITHUB_TOKEN"))
    if not explicit and env.get("LOCALAPPDATA") and env.get("APPDATA"):
        expected = ntpath.normcase(ntpath.normpath(ntpath.join(env["LOCALAPPDATA"], "CatHorizon", "config")))
        observed = ntpath.normcase(ntpath.normpath(env.get("XDG_CONFIG_HOME", "")))
        if observed == expected:
            env["GH_CONFIG_DIR"] = ntpath.join(env["APPDATA"], "GitHub CLI")
    env.pop("GH_DEBUG", None)
    env["GH_PROMPT_DISABLED"] = "1"
    return env


class GitHub:
    def __init__(self, download_timeout=1800):
        self.env = child_environment()
        self.download_timeout = download_timeout

    def command(self, endpoint, accept):
        require(endpoint == "user" or endpoint.startswith(PREFIX), "Unexpected GitHub endpoint")
        return ["gh", "api", "--hostname", "github.com", "--method", "GET", endpoint,
                "-H", "Accept: " + accept, "-H", "X-GitHub-Api-Version: 2022-11-28"]

    def read(self, endpoint):
        try:
            result = subprocess.run(self.command(endpoint, "application/vnd.github+json"), env=self.env,
                                    capture_output=True, timeout=90, check=False)
        except (OSError, subprocess.TimeoutExpired):
            raise VerificationError("GitHub API read could not complete") from None
        require(result.returncode == 0 and len(result.stdout) <= 2 * BLOCK, "GitHub API read failed or exceeded its limit")
        try:
            return json.loads(result.stdout)
        except (ValueError, UnicodeError):
            raise VerificationError("GitHub API returned invalid JSON") from None

    def download(self, asset_id, destination):
        require(type(asset_id) is int and asset_id > 0, "Invalid GitHub asset id")
        try:
            with destination.open("xb") as output:
                result = subprocess.run(self.command(PREFIX + f"releases/assets/{asset_id}", "application/octet-stream"),
                                        env=self.env, stdout=output, stderr=subprocess.DEVNULL,
                                        timeout=self.download_timeout, check=False)
        except (OSError, subprocess.TimeoutExpired):
            raise VerificationError("GitHub asset download could not complete") from None
        require(result.returncode == 0, "GitHub asset download failed")


def release_state(api, expected_id):
    release = api.read(PREFIX + "releases/tags/" + TAG)
    require(isinstance(release, dict) and type(release.get("id")) is int and release["id"] > 0
            and release.get("tag_name") == TAG and release.get("draft") is False and release.get("prerelease") is False
            and release.get("html_url") == RELEASE_URL, "Wrong published release state")
    require(expected_id is None or release["id"] == expected_id, "Wrong GitHub release id")
    latest = api.read(PREFIX + "releases/latest")
    require(isinstance(latest, dict) and latest.get("id") == release["id"], "v0.10.3 is not the latest stable release")
    return {key: release[key] for key in ("id", "tag_name", "draft", "prerelease", "html_url")}


def tag_commit(api):
    ref = api.read(PREFIX + "git/ref/tags/" + TAG)
    obj = ref.get("object") if isinstance(ref, dict) else None
    seen = set()
    for _ in range(5):
        require(isinstance(obj, dict) and isinstance(obj.get("sha"), str) and COMMIT.fullmatch(obj["sha"]),
                "Invalid tag target")
        if obj.get("type") == "commit":
            return obj["sha"]
        require(obj.get("type") == "tag" and obj["sha"] not in seen, "Unsupported or cyclic annotated tag")
        seen.add(obj["sha"])
        nested = api.read(PREFIX + "git/tags/" + obj["sha"])
        obj = nested.get("object") if isinstance(nested, dict) else None
    raise VerificationError("Annotated tag depth exceeds its limit")


def remote_assets(api, release_id):
    # A full page cannot equal the required 8/9 attachments. Reject it rather
    # than interpreting an incomplete page as a complete inventory.
    rows = api.read(PREFIX + f"releases/{release_id}/assets?per_page=100")
    require(isinstance(rows, list) and len(rows) in {8, 9}, "Unexpected remote attachment count")
    assets, identifiers = {}, set()
    for row in rows:
        require(isinstance(row, dict), "Invalid GitHub asset metadata")
        name = asset_name(row.get("name"))
        asset_id, size, digest = row.get("id"), row.get("size"), row.get("digest")
        url = f"https://github.com/{REPO}/releases/download/{TAG}/{quote(name, safe='')}"
        require(name.casefold() not in {key.casefold() for key in assets} and type(asset_id) is int and asset_id > 0
                and asset_id not in identifiers and type(size) is int and size >= 0 and row.get("state") == "uploaded"
                and isinstance(digest, str) and re.fullmatch(r"sha256:[0-9a-f]{64}", digest)
                and row.get("browser_download_url") == url, "Invalid or duplicate remote asset metadata")
        assets[name] = {"id": asset_id, "bytes": size, "sha256": digest[7:], "url": url}
        identifiers.add(asset_id)
    return assets


def same_bytes(left, right):
    with left.open("rb") as a, right.open("rb") as b:
        while True:
            x, y = a.read(BLOCK), b.read(BLOCK)
            if x != y:
                return False
            if not x:
                return True


def verify(directory, assets_dir, commit, release_id=None, *, api=None):
    require(isinstance(commit, str) and COMMIT.fullmatch(commit), "Supply the full lowercase expected commit SHA")
    require(release_id is None or type(release_id) is int and release_id > 0, "Invalid expected release id")
    directory, assets_dir, files, expected = local_selection(directory, assets_dir)
    api = api if api is not None else GitHub()
    account = api.read("user")
    require(isinstance(account, dict) and account.get("login") == "Drakksz", "Unexpected GitHub account")
    release = release_state(api, release_id)
    require(tag_commit(api) == commit, "Published tag points at a different commit")
    actual = remote_assets(api, release["id"])
    require(actual.keys() == expected.keys(), "Remote attachment list differs from the exact upload selection")
    for name, row in actual.items():
        require({key: row[key] for key in ("bytes", "sha256")} == expected[name], "Remote size or API digest differs: " + name)
    matches = []
    manifest_matches = {}
    with tempfile.TemporaryDirectory(prefix="cathorizon-0103-publication-") as temporary:
        for index, name in enumerate(sorted(expected)):
            remote = actual[name]
            downloaded = Path(temporary) / f"asset-{index}.bin"
            api.download(remote["id"], downloaded)
            observed = identity(downloaded)
            require(observed == expected[name], "Downloaded asset size or SHA-256 differs: " + name)
            if name in MANIFESTS:
                manifest_matches[name] = same_bytes(downloaded, files[name])
                require(manifest_matches[name], "Downloaded manifest bytes differ: " + name)
            matches.append({"name": name, **expected[name], "remote_size": remote["bytes"],
                            "remote_sha256": remote["sha256"], "downloaded_size": observed["bytes"],
                            "downloaded_sha256": observed["sha256"], "download_url": remote["url"], "matched": True})
            downloaded.unlink()
    require(release_state(api, release["id"]) == release and tag_commit(api) == commit
            and remote_assets(api, release["id"]) == actual, "GitHub publication changed during verification")
    require(local_selection(directory, assets_dir)[3] == expected, "Local release selection changed during verification")
    return {"schema_version": 1, "version": VERSION, "tag": TAG, "repository": REPO, "commit": commit,
            "release_id": release["id"], "release_url": RELEASE_URL, "draft": False, "prerelease": False, "is_latest": True,
            "success": True, "verified_at_utc": datetime.now(timezone.utc).isoformat(), "assets": matches,
            "assets_count": len(actual), "assets_matched": len(matches), "assets_downloaded": len(matches),
            "exact_attachment_list": True, "downloaded_manifests_byte_equal": all(manifest_matches.values()),
            "manifest_byte_comparisons": manifest_matches, "account_verified": True,
            "remote_metadata_rechecked_after_downloads": True, "local_inputs_rechecked_after_downloads": True,
            "scope": "Exact selected local distribution and public GitHub asset bytes; all remote assets downloaded and stream-hashed.",
            "limits": ["Package internals, product runtime, external model inference and installation are separate evidence.",
                       "GitHub reads and temporary downloads only; no release, asset or tag was modified."]}


def record(report):
    require(report.get("success") is True and report.get("tag") == TAG, "Refuse an unverified publication receipt")
    checked(RECEIPT.parent, True)
    raw = (json.dumps(report, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    with tempfile.TemporaryDirectory(prefix=".publication-0103-", dir=RECEIPT.parent) as temporary:
        staged = Path(temporary) / "receipt.json"
        with staged.open("xb") as output:
            output.write(raw)
            output.flush()
            os.fsync(output.fileno())
        # Exclusive link publication preserves any receipt that already exists.
        os.link(staged, RECEIPT)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--directory", type=Path, required=True, help="Canonical final dist/release-0.10.3 directory")
    parser.add_argument("--assets-dir", type=Path, required=True, help="Only the exact 8 or 9 selected upload attachments")
    parser.add_argument("--commit", required=True, help="Expected full release-tag commit SHA")
    parser.add_argument("--release-id", type=int, help="Expected GitHub release id, if already known")
    parser.add_argument("--download-timeout", type=int, default=1800, help="Per-asset gh download timeout in seconds")
    parser.add_argument("--record", action="store_true", help="Create the public receipt exclusively after all comparisons pass")
    args = parser.parse_args(argv)
    require(1 <= args.download_timeout <= 7200, "Download timeout must be between 1 and 7200 seconds")
    require(not args.record or not os.path.lexists(RECEIPT), "Publication receipt already exists; preserve it")
    report = verify(args.directory, args.assets_dir, args.commit, args.release_id, api=GitHub(args.download_timeout))
    if args.record:
        record(report)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except VerificationError as error:
        print(json.dumps({"schema_version": 1, "version": VERSION, "success": False, "error": str(error)}), file=sys.stderr)
        raise SystemExit(1)
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        # Never echo gh stderr, local absolute paths, account bodies or tokens.
        print(json.dumps({"schema_version": 1, "version": VERSION, "success": False,
                          "error": "Verification could not complete", "error_type": type(error).__name__}), file=sys.stderr)
        raise SystemExit(1)
