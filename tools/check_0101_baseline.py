#!/usr/bin/env python3
"""Recompute the 0.10.1 migration baseline from two local Git commits, read-only.

--show prints the projection for inspection. The default also checks the pinned
file, the historical delivery rows and the preserved local receipts. No fetch,
checkout, build, inventory writes or remote publication checks are performed.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
VERSION, PREVIOUS_VERSION = "0.10.1", "0.10.0"
BASELINE_REPORT = "analysis/release-0.10.1-baseline.json"
BASELINE_DOCUMENTATION_COMMIT = "912fde58df3c5b7edea42d72311c7dd75fe7d21e"
BASELINE_TAG_COMMIT = "65ac91141a94386aac0f016d7d8388ed890bdb9b"
INTEGRATION = "source/packages/v5-recovery/integration.json"
WEB = "source/packages/v5-web/provenance.json"
PREVIOUS_INPUTS_REPORT = "analysis/release-0.10.0-engine-inputs.json"
PUBLISHED_DOCS_REPORT = "analysis/release-0.10.0-docs-published.json"
FINAL_DOCS_REPORT = "analysis/release-0.10.0-docs-final.json"
PUBLICATION_REPORT = "analysis/release-0.10.0-publication-verification.json"
BRANCH_DOCUMENTS = ("analysis/version-0.10.0-validation.md", "analysis/release-0.10.0-release-notes.md")
SHARED_DOCUMENTS = ("AGENTS.md", "README.md", "USO.md", "ENTREGA.md", "docs/README.md", "docs/source-map.md")


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def canonical_sha256(value) -> str:
    return sha(json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode())


def snapshot(path: str, data: bytes) -> dict:
    blob = hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()
    return {"path": path, "sha256": sha(data), "bytes": len(data), "git_blob": blob}


def historical_delivery_path(name: str) -> bool:
    """Recognize dotted versions and tool suffixes such as 090, 0100 and 0101."""
    if not name.startswith(("analysis/", "tools/")):
        return False
    versions = re.findall(r"(?<![0-9.])([0-9]+)\.([0-9]+)\.([0-9]+)(?=$|[-_/.])", name)
    if name.startswith("tools/"):
        versions.extend(re.findall(r"(?:^|[_-])([0-9])([0-9]+)([0-9])(?=[_.-]|$)", Path(name).name))
    return any(tuple(map(int, version)) < (0, 10, 1) for version in versions)


def git_snapshots(root: Path) -> tuple[dict[tuple[str, str], bytes], bool]:
    """Read only immutable object names. GitHub-created tags need not exist locally."""
    if not (root / "github/.git").exists():
        raise ValueError("The local publication repository is required to recompute the baseline")
    git = ["git", "--no-optional-locks", "--no-replace-objects", "--no-lazy-fetch", "-C", str(root / "github")]

    def run(*args, data=None):
        return subprocess.run([*git, *args], input=data, capture_output=True, check=True, timeout=30).stdout

    docs, tag = BASELINE_DOCUMENTATION_COMMIT, BASELINE_TAG_COMMIT
    if run("rev-parse", "--verify", docs + "^").decode("ascii").strip() != tag:
        raise ValueError("The documentation commit does not follow the published 0.10.0 commit")
    ref = "refs/tags/v0.10.0"
    local_tag = bool(run("for-each-ref", "--format=%(refname)", ref).strip())
    if local_tag and run("rev-parse", "--verify", ref + "^{commit}").decode("ascii").strip() != tag:
        raise ValueError("The local v0.10.0 tag differs from the publication receipt")

    common = (INTEGRATION, WEB, PREVIOUS_INPUTS_REPORT, FINAL_DOCS_REPORT, *BRANCH_DOCUMENTS, *SHARED_DOCUMENTS)
    keys = [(commit, path) for commit in (docs, tag) for path in common]
    keys.extend([(docs, PUBLISHED_DOCS_REPORT), (docs, PUBLICATION_REPORT)])
    # Batch the reads; planning constructs several independent read journals.
    request = "".join(f"{commit}:{path}\n" for commit, path in keys).encode()
    stream = io.BytesIO(run("cat-file", "--batch", data=request))
    blobs = {}
    for key in keys:
        header = re.fullmatch(rb"([0-9a-f]{40}) blob ([0-9]+)\n", stream.readline())
        if not header:
            raise ValueError(f"Missing Git baseline blob: {key}")
        data = stream.read(int(header[2]))
        if stream.read(1) != b"\n" or snapshot(key[1], data)["git_blob"] != header[1].decode("ascii"):
            raise ValueError(f"Invalid Git baseline blob: {key}")
        blobs[key] = data
    if stream.read(1):
        raise ValueError("Unexpected trailing Git batch output")
    return blobs, local_tag


def project(blobs: dict[tuple[str, str], bytes]) -> dict:
    """Build the pin set from Git bytes, never from mutable local inventories."""
    docs, tag = BASELINE_DOCUMENTATION_COMMIT, BASELINE_TAG_COMMIT
    integration = json.loads(blobs[docs, INTEGRATION])
    web = json.loads(blobs[docs, WEB])
    manifest = snapshot(PREVIOUS_INPUTS_REPORT, blobs[tag, PREVIOUS_INPUTS_REPORT])
    if any(blobs[docs, path] != blobs[tag, path] for path in (WEB, PREVIOUS_INPUTS_REPORT, FINAL_DOCS_REPORT)):
        raise ValueError("Published web inventory, engine manifest or documentation freeze changed on the branch")
    if (integration["version"] != PREVIOUS_VERSION or web["version"] != PREVIOUS_VERSION
            or integration["sourceArchive"]["compiledInputManifest"] != PREVIOUS_INPUTS_REPORT):
        raise ValueError("Unexpected 0.10.0 publication inventories")
    history = [*integration["historicalProductReleases"], integration["previousProductRelease"]]
    rows = {r["path"].casefold(): r for r in integration["deliveryInputs"] if historical_delivery_path(r["path"])}
    sources = {r["path"]: r for r in integration["manualAdaptations"] if r.get("license") == "MIT"}
    assets = {r["path"]: r for r in web["files"] if r.get("license") == "MIT"}
    return {
        "schema_version": 1, "product": "CatHorizon", "version": VERSION,
        "scope": "Published 0.10.0 identities for migration only. No 0.10.1 build, validation or publication is implied.",
        "previous_product_version": PREVIOUS_VERSION, "previous_build_revision": integration["buildRevision"],
        "published_documentation_commit": docs, "published_tag_commit": tag,
        "previous_integration": snapshot(INTEGRATION, blobs[docs, INTEGRATION]),
        "tag_integration": snapshot(INTEGRATION, blobs[tag, INTEGRATION]),
        "previous_web_provenance": snapshot(WEB, blobs[docs, WEB]),
        "previous_compiled_manifest_sha256": manifest["sha256"],
        "previous_compiled_manifest_bytes": manifest["bytes"],
        "previous_compiled_manifest_git_blob": manifest["git_blob"],
        "published_docs_receipt": snapshot(PUBLISHED_DOCS_REPORT, blobs[docs, PUBLISHED_DOCS_REPORT]),
        "pre_publication_freeze": snapshot(FINAL_DOCS_REPORT, blobs[tag, FINAL_DOCS_REPORT]),
        "publication_receipt": snapshot(PUBLICATION_REPORT, blobs[docs, PUBLICATION_REPORT]),
        "documents": "Use docs-final.subjects for the tag and docs-published.subjects for the branch. Shared documents may change in 0.10.1.",
        "canonicalization": "SHA-256 of compact UTF-8 JSON with sorted keys. Historical delivery rows use casefolded paths; MIT rows use exact paths. Ordered history includes previousProductRelease.",
        "historical_delivery_inputs": len(rows), "historical_delivery_sha256": canonical_sha256(rows),
        "historical_releases_sha256": canonical_sha256(history),
        "mit_source": "Replay the pinned 0.10.0 registrations and exact authorship proofs over the 0.9.0 maps; verify both complete inventories.",
        "previous_manual_adaptations_mit_count": len(sources),
        "previous_manual_adaptations_mit_sha256": canonical_sha256(sources),
        "previous_web_mit_count": len(assets), "previous_web_mit_sha256": canonical_sha256(assets),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--show", action="store_true", help="Print Git-derived baseline JSON without writing it")
    args = parser.parse_args()
    blobs, local_tag = git_snapshots(ROOT)
    expected = project(blobs)
    if args.show:
        projected = (json.dumps(expected, indent=2) + "\n").encode()
        print(f"SHA-256 (UTF-8 LF): {sha(projected)}", file=sys.stderr)
        sys.stdout.buffer.write(projected)
        return 0
    sys.dont_write_bytecode = True
    import sync_0101_provenance as sync

    plan = sync.Plan(ROOT)
    if canonical_sha256(plan.baseline) != canonical_sha256(expected) or not plan.git_cross_verified or plan.writes:
        raise ValueError("The pinned 0.10.1 baseline does not match the published Git objects")
    print(json.dumps({
        "ok": True, "version": VERSION, "baseline_sha256": sha(plan.read(BASELINE_REPORT)),
        "documentation_commit": BASELINE_DOCUMENTATION_COMMIT, "tag_commit": BASELINE_TAG_COMMIT,
        "local_tag_ref_verified": local_tag, "git_blobs_verified": len(blobs),
        "historical_delivery_inputs": len(plan.pinned_historical_delivery), "historical_releases": len(plan.history),
        "previous_source_inputs": len(plan.previous_sources), "previous_web_inputs": len(plan.previous_web),
        "previous_mit_sources": len(plan.baseline_mit_source), "previous_mit_assets": len(plan.baseline_mit_web),
        "planned_writes": [], "remote_checked": False,
    }, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        print(json.dumps({"ok": False, "error": str(error)}), file=sys.stderr)
        raise SystemExit(1)
