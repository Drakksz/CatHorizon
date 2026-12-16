#!/usr/bin/env python3
"""Review source/packages changes against the published 0.10.0 documentation commit.

Run --dry-run first (the default). Repeat the same options with --write SHA256
only after the owners confirm the listed reasons, authorship and final bytes.
Paths are relative to source/. All entries bind the reviewed bytes, including
uncompiled tests. A reason alone never grants an MIT license.
This tool creates only the two 0.10.1 registration files, before the seal.
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
import sync_0101_provenance as sync

ROOT = Path(__file__).resolve().parents[1]
COMMIT = "912fde58df3c5b7edea42d72311c7dd75fe7d21e"
VERSION = "0.10.1"
ADAPTATIONS = sync.ADAPTATIONS_REPORT
AUTHORSHIP = "analysis/release-0.10.1-independent-authorship.json"
ASSETS = "packages/v5-web/assets/_assets/"
UPSTREAM = "packages/core/test/cathorizon-upstream.test.ts"
ENHANCER = "packages/core/test/cathorizon-0101-enhancer.test.ts"
NEW_SCOPES = {"cli", "core", "server", "tui", "v5-web"}
CODE = {".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".css", ".html", ".py", ".rs", ".ps1", ".sh"}

# Only exact new paths are admitted. The second test has an observed purpose,
# but no independent license claim unless its owner supplies a basis via --mit.
NEW = {
    UPSTREAM: "0.10.1 gateway retry budget and Retry-After regression tests",
    ENHANCER: "0.10.1 offline Enhancer tests for echoes, fallback, cancellation, deadlines and saved activation",
}
REASONS = {
    "packages/cli/script/v5-web-assets.ts": "0.10.1 standalone V5 inventory version check",
    "packages/core/src/cathorizon-prompt-enhancer.ts": "0.10.1 Portuguese phrasing for short local rewrite requests",
    "packages/core/src/gambiarra-prompt-enhancer.ts": "0.10.1 bound rewrite waits and distinguish cancellation, echoes and local fallback",
    "packages/core/src/model-retry.ts": "0.10.1 share one retry budget across upstream failure representations",
    "packages/core/src/session/runner/retry.ts": "0.10.1 preserve the upstream retry delay across runner hooks",
    "packages/core/src/session/runner/step.ts": "0.10.1 stop automatic upstream replay after output starts",
    "packages/server/src/handlers/gambiarra-prompt-enhancer.ts": "0.10.1 recheck automatic activation and propagate cancellation",
    ASSETS + "route-DBga2CR2.js": "0.10.1 persist the prompt review marker with the confirmed composer edit",
    "packages/tui/src/logo.ts": "0.10.1 terminal logo alignment",
    "packages/tui/src/component/logo.tsx": "0.10.1 terminal logo rendering and alignment",
    "packages/tui/src/mini/footer.ts": "0.10.1 reserve startup rows for the mini banner using terminal dimensions",
    "packages/tui/src/mini/footer.view.tsx": "0.10.1 render the mini startup art and center its header",
    "packages/tui/src/mini/splash.ts": "0.10.1 center the CatHorizon mini entry and exit banners independently of session metadata",
    "packages/tui/test/mini/footer.test.ts": "0.10.1 verify the centered CatHorizon mini header and its position in scrollback",
    "packages/tui/test/mini/splash.test.ts": "0.10.1 mini terminal banner and session continuation regressions",
    "packages/tui/test/logo.test.ts": "0.10.1 terminal wordmark width and alignment regressions",
    "packages/tui/src/util/presentation.ts": "0.10.1 terminal wordmark in the session summary",
    "packages/tui/test/util/presentation.test.ts": "0.10.1 terminal session summary formatting regressions",
    ASSETS + "cathorizon-workspace.js": "0.10.1 restore local tabs, previews, drafts and the active selection",
    ASSETS + "cathorizon-effort.js": "0.10.1 unify native effort choices, manual levels and automatic maximum",
    ASSETS + "cathorizon-studio.css": "0.10.1 responsive styles for the shared effort picker",
    ASSETS + "index-DQ8o4doe.js": "0.10.1 alternate V5 entry and desktop tab integration",
    ASSETS + "index-DwT3m3xH.js": "0.10.1 primary V5 entry and desktop tab integration",
    ASSETS + "logo-C5YwOsu_.js": "0.10.1 alternate composer integration with the shared effort picker",
    ASSETS + "logo-_3Tz97HL.js": "0.10.1 primary composer integration with the shared effort picker",
    "packages/v5-web/assets/docs/index.html": "0.10.1 embedded user guide and version update",
}

# These are proposals for the coordinator to review, not a filename heuristic.
# The two existing modules must also pass the published MIT inventory checks.
BASES = {
    UPSTREAM: "CatHorizon regression cases use synthetic provider errors to exercise the per-step budget, "
              "Retry-After and hook decisions through the imported retry interfaces.",
    ASSETS + "cathorizon-workspace.js":
        "Changes to the CatHorizon workspace controller observe committed local tabs and previews, validate "
        "restored selections and retain active editor state. The V5 entry points are separate adaptations.",
    ASSETS + "cathorizon-effort.js":
        "Changes to the CatHorizon effort controller share a single ordered choice list across the picker, "
        "keyboard, wheel and drag controls. Templates, icons and animation supplied by the V5 entries are excluded.",
}


def encode(value) -> bytes:
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def git(*args: str, working_source: bool = False) -> bytes:
    # Use only the publication index, even for new-file discovery. Disable lazy
    # fetching, optional index refreshes and the operator's global Git settings.
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith("GIT_")}
    env.update(GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1", GIT_TERMINAL_PROMPT="0")
    tree = "." if working_source else "github"
    command = ["git", "--no-optional-locks", "--no-lazy-fetch", "--no-replace-objects",
               "--git-dir=github/.git", "--work-tree=" + tree, "-c", "core.fsmonitor=false",
               "-c", "core.untrackedCache=false", "-c", "core.excludesFile=" + os.devnull, *args]
    return subprocess.run(command, cwd=ROOT, env=env, capture_output=True, check=True, timeout=90).stdout


def baseline():
    if git("rev-parse", "--verify", "HEAD^{commit}").decode().strip() != COMMIT:
        raise ValueError("Expected github/ at the 0.10.0 documentation commit " + COMMIT)
    if git("status", "--porcelain=v1", "--untracked-files=normal"):
        raise ValueError("The publication snapshot is not clean; preserve and review it first")
    # Do not rely on cached mtimes, text conversion or the mutable checkout for
    # either historical hashes or origin/license classification.
    manifest = json.loads(git("cat-file", "blob", COMMIT + ":source-manifest.json"))
    if manifest["algorithm"] != "sha256" or manifest["name"] != "CatHorizon" or manifest["schema_version"] != 1:
        raise ValueError("Unexpected source manifest")
    rows = [r for r in manifest["files"] if r["path"].startswith("source/packages/")]
    tracked = {r["path"].removeprefix("source/"): r for r in rows}
    paths = git("ls-tree", "-rz", "--name-only", COMMIT, "--", "source/packages/").decode().split("\0")
    if len(rows) != len({p.casefold() for p in tracked}) or {r["path"] for r in rows} != set(paths) - {""}:
        raise ValueError("Published package paths differ between the Git tree and source manifest")

    def inventory(path):
        data = git("cat-file", "blob", COMMIT + ":" + path)
        row = tracked[path.removeprefix("source/")]
        if (sync.sha(data), len(data)) != (row["sha256"], row["size"]):
            raise ValueError("Published inventory mismatch: " + path)
        return json.loads(data)

    integration, web = inventory(sync.INTEGRATION), inventory(sync.WEB)
    if integration["version"] != "0.10.0" or web["version"] != "0.10.0":
        raise ValueError("Unexpected baseline version")
    manual = {r["path"]: r for r in integration["manualAdaptations"]}
    assets = {sync.WEB_PREFIX + r["path"]: r for r in web["files"]}
    origins = integration["sourceModules"] + inventory(sync.CURRENT)["files"] + inventory(sync.RESOURCES)["resources"]
    recovered = {r["path"] for r in origins}
    forbidden = {r["sha256"] for r in rows}
    keys = ("sourceSha256", "recoveredSha256", "integratedSha256", "referenceSha256", "reference_sha256", "recovered_sha256")
    for r in [*origins, *manual.values(), *assets.values()]:
        forbidden.update(r[k] for k in keys if r.get(k))
    return tracked, manual, assets, recovered, forbidden


def options(values: list[str]) -> dict[str, str]:
    result = {}
    for value in values:
        path, _, text = value.partition("=")
        path, text = path.removeprefix("source/"), text.strip()
        if (not path.startswith("packages/") or "\\" in path or ":" in path or not text
                or any(part in {"", ".", ".."} or part.rstrip(" .") != part for part in path.split("/"))
                or any(ord(c) < 32 for c in path + text) or text.startswith("5.6.0 adaptation:")):
            raise ValueError("Expected packages/...=public text without control characters or origin directives")
        if path in result:
            raise ValueError("Duplicate option for " + path)
        result[path] = text
    return result


def changes(tracked, approved: set[str]):
    # Unknown additions are reported by name, without opening their contents.
    extra = git("ls-files", "-z", "--others", "--exclude-standard", "--", "source/packages/", working_source=True)
    added = {p.removeprefix("source/") for p in extra.decode().split("\0") if p and PurePosixPath(p).suffix.lower() in CODE}
    if len({p.casefold() for p in tracked.keys() | added}) != len(tracked) + len(added):
        raise ValueError("Duplicate or case-conflicting package paths")
    for name in sorted(tracked.keys() | added):
        if name in added:
            parts = PurePosixPath(name).parts
            if (name not in approved or len(parts) < 3 or parts[0] != "packages" or parts[1] not in NEW_SCOPES
                    or any(part.startswith(".") or part.casefold() in sync.BASE.EXPORTER.EXCLUDED_DIRECTORIES for part in parts)):
                yield name, "unknown-new", None
                continue
        try:
            data = sync.safe_file(ROOT / "source", name).read_bytes()
        except FileNotFoundError:
            yield name, "missing", None
            continue
        before = tracked.get(name)
        pair = (sync.sha(data), len(data))
        if before and pair == (before["sha256"], before["size"]):
            continue
        if "source/" + name in sync.WRITABLE:
            yield name, "managed-inventory", None
            continue
        yield name, "modified" if before else "new", {"sha256": pair[0], "bytes": pair[1]}


def provenance(name, manual, assets, recovered):
    # sync_040 accepts only a full independent claim or a reason-only entry.
    # The latter leaves all historical source and additional-reference fields
    # to the synchronizer, including unlicensed rows and recovered NOASSERTION.
    rows = [r for r in (manual.get(name), assets.get(name)) if r is not None]
    if name in recovered or any(r.get("license") == "NOASSERTION" or r.get("additionalReferenceVersion")
                                or r.get("sourcePath") or r.get("recoveredPath") for r in rows):
        return "NOASSERTION"
    if any(r.get("license") == "MIT" or r.get("origin") == sync.INDEPENDENT_METADATA["origin"] for r in rows):
        if (name not in manual or (name.startswith(sync.WEB_PREFIX) and name not in assets)
                or any(r.get(k) != v for r in rows for k, v in sync.INDEPENDENT_METADATA.items())):
            return "review-legacy-MIT"
        return "MIT"
    return "preserve"


def validate_proposals(registrations, outputs):
    """Run the seal's registration and exact-byte evidence parsers without creating a plan."""
    class Receipts:
        root = ROOT

        @staticmethod
        def read(name):
            return outputs[name]

        @staticmethod
        def document(name):
            return json.loads(outputs[name])

    sync.PREVIOUS.PREVIOUS.PREVIOUS.normalize_registrations(registrations)
    for name, raw in outputs.items():
        if sync.BASE.EXPORTER.public_report_content(name, raw, root=ROOT) != raw:
            raise ValueError("Use public, portable text for reasons and authorship evidence")
    for entry in registrations:
        if "authorshipEvidence" in entry:
            name = entry["path"]
            data = sync.safe_file(ROOT / "source", name).read_bytes()
            sync.authorship_evidence(Receipts(), name, data, entry["authorshipEvidence"])


def review(reasons, bases):
    tracked, manual, assets, recovered, forbidden = baseline()
    files, blocked, records, registrations = [], [], [], []
    explicit = reasons.keys() | bases.keys()
    delta = list(changes(tracked, NEW.keys() | explicit))
    # Reject a renamed copy of a recovered input edited in this very freeze,
    # regardless of the order in which the two paths sort.
    forbidden.update(identity["sha256"] for name, _, identity in delta
                     if identity and provenance(name, manual, assets, recovered) == "NOASSERTION")
    for name, status, identity in delta:
        row = {"path": name, "change": status}
        files.append(row)
        if identity is None:
            row["tag"] = status
            blocked.append(name)
            continue
        row.update(identity)
        if status == "modified":
            row["previous_sha256"] = tracked[name]["sha256"]
        tag = provenance(name, manual, assets, recovered)
        reason = reasons.get(name) or NEW.get(name) or REASONS.get(name) or bases.get(name)
        basis = bases.get(name) or BASES.get(name)
        if status == "new" and tag == "preserve":
            tag = "MIT" if basis else "new-no-claim"
        row.update(tag=tag, reason=reason)
        if basis:
            row["basis"] = basis
        if not reason:
            row["issue"] = "Supply --reason PATH=TEXT"
        elif not identity["bytes"]:
            row["issue"] = "Empty input"
        elif tag == "review-legacy-MIT":
            row["issue"] = "Review incomplete or conflicting legacy MIT metadata"
        elif basis and tag != "MIT":
            row["issue"] = "Cannot grant MIT to an existing non-independent input"
        elif tag == "MIT" and not basis:
            row["issue"] = "Supply --mit PATH=BASIS for the edited independent source"
        elif tag == "MIT" and identity["sha256"] in forbidden:
            row["issue"] = "Exact copy of a published or recovered input; review its origin"
        if "issue" in row:
            blocked.append(name)
            continue
        entry = {"path": name, "reason": reason, **identity}
        if tag == "MIT":
            entry.update(sync.INDEPENDENT_METADATA)
            records.append({"path": name, **identity, **sync.INDEPENDENT_METADATA,
                            "sourceRepresentation": "independently_authored_source", "recoveredCodeCopied": False,
                            "basis": basis})
        registrations.append(entry)

    unused = explicit - {r["path"] for r in files}
    if unused:
        raise ValueError("Option does not match a changed package path: " + ", ".join(sorted(unused)))
    if not any(r["path"] == UPSTREAM and r["change"] == "new" for r in files):
        blocked.append("Expected new input: " + UPSTREAM)
    if sync.safe_file(ROOT, "source/VERSION").read_text(encoding="utf-8").strip() != VERSION:
        blocked.append("Expected source/VERSION 0.10.1")
    if os.path.lexists(ROOT / sync.ENGINE_INPUTS_REPORT):
        blocked.append("Compiled manifest already present; registration is pre-build only")
    proof = encode({"schema_version": 1, "version": VERSION, "records": records})
    for entry in registrations:
        if entry.get("license") == "MIT":
            entry["authorshipEvidence"] = {"path": AUTHORSHIP, "sha256": sync.sha(proof)}
    outputs = {AUTHORSHIP: proof, ADAPTATIONS: encode(registrations)}
    if not blocked:
        validate_proposals(registrations, outputs)
    report = {"version": VERSION, "baseline_commit": COMMIT, "tracked_packages_files": len(tracked),
              "files": files, "blocked": blocked, "registrations": len(registrations), "mit_records": len(records),
              "confirmation": "--write confirms the reviewed reasons and independent MIT records, including no copied recovered code.",
              "output_sha256": {name: sync.sha(data) for name, data in outputs.items()}}
    report["review_sha256"] = None if blocked else sync.canonical_sha256(report)
    return report, outputs


def publish(outputs):
    """Stage both byte streams, then link exclusively. Never replace an earlier receipt."""
    directory = ROOT / "analysis"
    sync.BASE.EXPORTER.checked_directory(directory)
    if any(os.path.lexists(ROOT / name) for name in outputs):
        raise FileExistsError("Registration output already exists; preserve the previous freeze")
    with tempfile.TemporaryDirectory(dir=directory, prefix=".register-0101-") as temporary:
        staged = {}
        for name, data in outputs.items():
            path = Path(temporary) / Path(name).name
            with path.open("xb") as stream:
                stream.write(data)
                stream.flush()
                os.fsync(stream.fileno())
            staged[ROOT / name] = path
        created = []
        try:
            for target, path in staged.items():
                os.link(path, target)
                created.append(target)
        except BaseException:
            for target in created:
                if target.exists() and target.samefile(staged[target]) and target.read_bytes() == outputs[target.relative_to(ROOT).as_posix()]:
                    target.unlink()
            raise


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="List changes and proposed attributions without writing")
    mode.add_argument("--write", metavar="SHA256", help="Confirm the full reviewed set and its authorship; create both receipts")
    parser.add_argument("--reason", action="append", default=[], metavar="PATH=TEXT",
                        help="Override a public reason or explicitly include another new code file without claiming MIT")
    parser.add_argument("--mit", action="append", default=[], metavar="PATH=BASIS",
                        help="Provide owner-confirmed evidence for an independent new file or a previously independent MIT edit")
    args = parser.parse_args()
    if args.write is not None and not re.fullmatch("[0-9a-f]{64}", args.write):
        parser.error("--write requires the full lowercase SHA-256 from --dry-run")
    reasons, bases = options(args.reason), options(args.mit)
    report, outputs = review(reasons, bases)
    if args.write is not None:
        if report["review_sha256"] != args.write:
            raise ValueError("Blocked or changed input set; repeat --dry-run and review the current files")
        if review(reasons, bases) != (report, outputs):
            raise ValueError("Concurrent change during registration; repeat --dry-run")
        publish(outputs)
    report["written"] = list(outputs) if args.write else []
    print(json.dumps(report, indent=2))
    return int(bool(report["blocked"]))


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        print(json.dumps({"ok": False, "error": str(error)}), file=sys.stderr)
        raise SystemExit(1)
