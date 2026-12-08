#!/usr/bin/env python3
"""Static compliance, safety, version, protocol, and CSP gate for CatHorizon 0.2.0.

Scans CatHorizon runtime source/assets (`source/`, `native/`, `notices/`, and
`source/packages/v5-web/assets/`) without executing product binaries or making
network requests. Writes an optional JSON report (`--report`) and exits 0 only
when every check passes.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import sys
import time
import tomllib


ROOT = Path(__file__).resolve().parent.parent
SELF_REL = "tools/check_020_compliance.py"

MAX_FILE_BYTES = 16 * 1024 * 1024

SKIP_DIR_NAMES = {
    ".git",
    "node_modules",
    "target",
    ".cathorizon-build",
    "__pycache__",
    "test262",
    "test",
    "tests",
    "e2e",
    "component-tests",
    "test-browser",
}

TEXT_EXTENSIONS = {
    ".ts", ".tsx", ".js", ".mjs", ".cjs", ".jsx",
    ".json", ".jsonc", ".html", ".htm", ".css",
    ".rs", ".toml", ".ps1", ".vbs", ".cmd", ".bat", ".sh",
    ".md", ".txt", ".svg", ".xml", ".yml", ".yaml", ".py",
    ".manifest", ".rc",
}

EXPECTED_WIRE_VERSION = "2.3.0"
EXPECTED_INFINITE_PROVIDERS = [
    "opencode",
    "pollinations",
    "beaverai",
    "ovhcloud",
    "kilo-free",
    "vireonix",
    "jarvisclaw",
    "apisfreellm",
    "miklium",
]
EXPECTED_EXCLUDED_GATEWAY_PROVIDERS = [
    "xingchi",
    "freegg",
    "agentrouter",
    "agentrouter-gemini",
]

# (label, compiled regex) — all case-insensitive.
# `52436` uses non-digit boundaries so numeric offsets like `15243658` inside
# manifests do not trigger false positives while Exploit-DB #52436 / /52436 do.
# All 15 offensive/exploit/cheat/bloub terms plus explicit OpenNexus Discord
# invites have ZERO allowlist anywhere in the repository.
PROHIBITED_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("fodhelper", re.compile(r"fodhelper", re.I)),
    (
        r"ms-settings\Shell\Open\command",
        re.compile(r"ms-settings\\{1,2}Shell\\{1,2}Open\\{1,2}command", re.I),
    ),
    ("52436", re.compile(r"(?<!\d)52436(?!\d)", re.I)),
    ("bypassuac", re.compile(r"bypassuac", re.I)),
    ("cheatoffsets", re.compile(r"cheatoffsets", re.I)),
    ("alloffsets", re.compile(r"alloffsets", re.I)),
    ("unknowncheats", re.compile(r"unknowncheats", re.I)),
    ("wearedevs", re.compile(r"wearedevs", re.I)),
    ("arescentral.duckdns", re.compile(r"arescentral\.duckdns", re.I)),
    ("discord.gg/er49sMEQ48", re.compile(r"discord\.gg/er49sMEQ48", re.I)),
    ("discord.gg/codenexus", re.compile(r"discord\.gg/codenexus", re.I)),
    ("discord.gg", re.compile(r"discord\.gg", re.I)),
    ("bloub", re.compile(r"bloub", re.I)),
    ("Ryan Cheats", re.compile(r"Ryan\s+Cheats", re.I)),
    ("kdmapper", re.compile(r"kdmapper", re.I)),
    ("iqvw64e", re.compile(r"iqvw64e", re.I)),
    ("standard-phisher", re.compile(r"standard-phisher", re.I)),
    ("metasploit-mcp", re.compile(r"metasploit-mcp", re.I)),
    ("Tazmyan/LarpCode", re.compile(r"Tazmyan/LarpCode", re.I)),
]

RUNTIME_ONLY_PROHIBITED_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("RyanNXZ9/OpenNexus", re.compile(r"RyanNXZ9/OpenNexus", re.I)),
]

# Strict Option A legacy baseline allowlist: ONLY exact pre-existing upstream/V5
# files with per-file hit ceilings for generic `discord.gg` (never OpenNexus
# invites) and `Tazmyan/LarpCode`. Zero allowance for any `0.2.0` / `cathorizon-*`
# / `native/` / `updater.ts` / `doctor.ts` file or any offensive/cheat/bloub term.
LEGACY_DISCORD_ALLOWLIST: dict[str, int] = {
    "source/packages/app/src/shell/commands/desktop-menu.ts": 1,
    "source/packages/app/src/shell/errors/error.tsx": 1,
    "source/packages/core/src/usage-limits.ts": 1,
    "source/packages/core/src/plugin/abliterated-AGENTS.md": 8,
    "source/packages/util/src/larpcode-discord-rpc.ts": 1,
    "source/packages/v5-web/assets/_assets/index-DQ8o4doe.js": 6,
    "source/packages/v5-web/assets/_assets/shell-CmccDd-N.js": 1,
}

LEGACY_TAZMYAN_ALLOWLIST: dict[str, int] = {
    "source/packages/app/src/home/projects/controller.tsx": 1,
    "source/packages/app/src/settings/about/about.tsx": 1,
    "source/packages/app/src/settings/appearance/appearance.tsx": 1,
    "source/packages/app/src/settings/providers/extensions.tsx": 1,
    "source/packages/app/src/settings/workspaces/project-extensions.tsx": 1,
    "source/packages/app/src/shell/commands/desktop-menu.ts": 3,
    "source/packages/app/src/shell/titlebar/titlebar.tsx": 1,
    "source/packages/desktop/electron-builder.config.test.ts": 1,
    "source/packages/desktop/electron-builder.config.ts": 3,
    "source/packages/desktop/script/copy-metainfo.ts": 4,
    "source/packages/desktop/src/main/service/brand.ts": 1,
    "source/packages/desktop/src/main/service/updater.ts": 1,
    "source/packages/tui/src/app.tsx": 1,
    "source/packages/tui/src/component/error-component.tsx": 1,
}

LEGACY_TAZMYAN_I18N_RE = re.compile(r"^source/packages/app/src/runtime/i18n/[a-z]{2,3}\.ts$")


def _legacy_hit_ceiling(label: str, rel_posix: str) -> int:
    """Return max allowlisted legacy hits for (term, file), or 0 if disallowed."""
    if label == "discord.gg":
        return LEGACY_DISCORD_ALLOWLIST.get(rel_posix, 0)
    if label == "Tazmyan/LarpCode":
        if rel_posix in LEGACY_TAZMYAN_ALLOWLIST:
            return LEGACY_TAZMYAN_ALLOWLIST[rel_posix]
        if LEGACY_TAZMYAN_I18N_RE.fullmatch(rel_posix):
            return 1
    return 0


class ScriptTagCollector(HTMLParser):
    """Collect every <script> tag with attributes and inline body text."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=False)
        self.scripts: list[dict] = []
        self._active: dict | None = None
        self._buf: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() == "script":
            attr_map = {k.lower(): (v or "") for k, v in attrs}
            self._active = {
                "id": attr_map.get("id", ""),
                "src": attr_map.get("src", ""),
                "type": attr_map.get("type", ""),
                "attrs": attr_map,
                "line": self.getpos()[0],
            }
            self._buf = []

    def handle_data(self, data: str) -> None:
        if self._active is not None:
            self._buf.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "script" and self._active is not None:
            body = "".join(self._buf)
            self._active["inline_length"] = len(body.strip())
            self.scripts.append(self._active)
            self._active = None
            self._buf = []


def _line_of_offset(text: str, offset: int) -> int:
    return text.count("\n", 0, max(0, offset)) + 1


def _snippet(text: str, start: int, end: int, pad: int = 36) -> str:
    left = max(0, start - pad)
    right = min(len(text), end + pad)
    return re.sub(r"\s+", " ", text[left:right]).strip()[:160]


def _iter_runtime_files(root: Path, roots_rel: tuple[str, ...]):
    """Yield runtime text files under roots_rel, pruning skipped dirs in-place."""
    for rel in roots_rel:
        base = root / rel
        if not base.exists():
            continue
        for dirpath, dirs, files in os.walk(base):
            dirs[:] = sorted(
                d for d in dirs
                if d.lower() not in SKIP_DIR_NAMES and not d.lower().startswith(".cathorizon-build")
            )
            for fname in sorted(files):
                fpath = Path(dirpath) / fname
                rel_posix = fpath.relative_to(root).as_posix()
                if rel_posix == SELF_REL:
                    continue
                if rel_posix.startswith("analysis/"):
                    continue
                if fpath.suffix.lower() not in TEXT_EXTENSIONS:
                    continue
                try:
                    if fpath.is_symlink():
                        continue
                    size = fpath.stat().st_size
                except OSError:
                    continue
                if size <= 0 or size > MAX_FILE_BYTES:
                    continue
                yield fpath, rel_posix


def scan_prohibited(root: Path) -> dict:
    started = time.perf_counter()
    hits_by_term: dict[str, list[dict]] = {label: [] for label, _ in PROHIBITED_PATTERNS}
    total_hits_by_term: dict[str, int] = {label: 0 for label, _ in PROHIBITED_PATTERNS}
    legacy_counts_by_term: dict[str, int] = {}
    legacy_files: set[str] = set()
    scanned_files = 0

    for fpath, rel_posix in _iter_runtime_files(root, ("source/packages", "native")):
        try:
            raw = fpath.read_bytes()
        except OSError:
            continue
        if b"\x00" in raw[:4096]:
            continue
        scanned_files += 1
        text = raw.decode("utf-8", errors="ignore")
        for label, pattern in PROHIBITED_PATTERNS:
            matches = list(pattern.finditer(text))
            if not matches:
                continue
            ceiling = _legacy_hit_ceiling(label, rel_posix)
            legacy_used = min(len(matches), ceiling)
            if legacy_used > 0:
                legacy_counts_by_term[label] = legacy_counts_by_term.get(label, 0) + legacy_used
                legacy_files.add(rel_posix)
            for match in matches[legacy_used:]:
                total_hits_by_term[label] += 1
                if len(hits_by_term[label]) < 25:
                    hits_by_term[label].append({
                        "file": rel_posix,
                        "line": _line_of_offset(text, match.start()),
                        "match": match.group(0),
                        "snippet": _snippet(text, match.start(), match.end()),
                    })

    # Runtime-only prohibited terms across all of source/ and native/
    runtime_hits: dict[str, list[dict]] = {label: [] for label, _ in RUNTIME_ONLY_PROHIBITED_PATTERNS}
    runtime_counts: dict[str, int] = {label: 0 for label, _ in RUNTIME_ONLY_PROHIBITED_PATTERNS}
    runtime_scanned = 0

    for fpath, rel_posix in _iter_runtime_files(root, ("source", "native")):
        try:
            raw = fpath.read_bytes()
        except OSError:
            continue
        if b"\x00" in raw[:4096]:
            continue
        runtime_scanned += 1
        text = raw.decode("utf-8", errors="ignore")
        for label, pattern in RUNTIME_ONLY_PROHIBITED_PATTERNS:
            for match in pattern.finditer(text):
                runtime_counts[label] += 1
                if len(runtime_hits[label]) < 25:
                    runtime_hits[label].append({
                        "file": rel_posix,
                        "line": _line_of_offset(text, match.start()),
                        "match": match.group(0),
                        "snippet": _snippet(text, match.start(), match.end()),
                    })

    total_prohibited = sum(total_hits_by_term.values())
    total_legacy = sum(legacy_counts_by_term.values())
    total_runtime_only = sum(runtime_counts.values())
    elapsed = round(time.perf_counter() - started, 3)

    return {
        "prohibited_content_zero_hits": {
            "passed": total_prohibited == 0,
            "files_scanned": scanned_files,
            "total_hits": total_prohibited,
            "counts": {k: v for k, v in total_hits_by_term.items() if v > 0},
            "samples": {k: v for k, v in hits_by_term.items() if v},
            "legacy_baseline_hits": {
                "total": total_legacy,
                "by_term": legacy_counts_by_term,
                "files_count": len(legacy_files),
            },
            "elapsed_seconds": elapsed,
        },
        "runtime_no_opennexus_repo_reference": {
            "passed": total_runtime_only == 0,
            "files_scanned": runtime_scanned,
            "total_hits": total_runtime_only,
            "counts": {k: v for k, v in runtime_counts.items() if v > 0},
            "samples": {k: v for k, v in runtime_hits.items() if v},
        },
    }


def _read_text(path: Path) -> tuple[str | None, str | None]:
    if not path.is_file():
        return None, f"Missing file: {path.as_posix()}"
    try:
        return path.read_text(encoding="utf-8-sig"), None
    except OSError as exc:
        return None, f"Cannot read {path.as_posix()}: {exc}"


def _read_json(path: Path) -> tuple[dict | None, str | None]:
    text, err = _read_text(path)
    if err is not None:
        return None, err
    try:
        data = json.loads(text)
    except ValueError as exc:
        return None, f"Invalid JSON in {path.as_posix()}: {exc}"
    if not isinstance(data, dict):
        return None, f"Expected JSON object in {path.as_posix()}"
    return data, None


def _read_cargo_version(path: Path) -> tuple[str | None, str | None]:
    text, err = _read_text(path)
    if err is not None:
        return None, err
    try:
        parsed = tomllib.loads(text)
    except tomllib.TOMLDecodeError as exc:
        return None, f"Invalid TOML in {path.as_posix()}: {exc}"
    pkg = parsed.get("package")
    if not isinstance(pkg, dict) or not isinstance(pkg.get("version"), str):
        return None, f"Missing [package].version in {path.as_posix()}"
    return pkg["version"], None


def check_versions_and_invariants(root: Path, expected_version: str) -> dict:
    checks: dict[str, dict] = {}

    # 1. source/VERSION
    ver_text, err = _read_text(root / "source/VERSION")
    observed = ver_text.strip() if ver_text is not None else None
    checks["version_source_VERSION"] = {
        "passed": err is None and observed == expected_version,
        "expected": expected_version,
        "observed": observed,
        **({"error": err} if err else {}),
    }

    # 2. native/desktop/Cargo.toml & native/installer/Cargo.toml
    for key, rel in (
        ("version_native_desktop_cargo", "native/desktop/Cargo.toml"),
        ("version_native_installer_cargo", "native/installer/Cargo.toml"),
    ):
        obs, c_err = _read_cargo_version(root / rel)
        checks[key] = {
            "passed": c_err is None and obs == expected_version,
            "file": rel,
            "expected": expected_version,
            "observed": obs,
            **({"error": c_err} if c_err else {}),
        }

    # 3. Provenance & integration manifests
    for key, rel, field in (
        ("version_v5_web_provenance", "source/packages/v5-web/provenance.json", "version"),
        ("version_v5_recovery_provenance", "source/packages/v5-recovery/provenance.json", "productVersion"),
        ("version_v5_recovery_integration", "source/packages/v5-recovery/integration.json", "version"),
    ):
        data, j_err = _read_json(root / rel)
        obs = data.get(field) if isinstance(data, dict) else None
        checks[key] = {
            "passed": j_err is None and obs == expected_version,
            "file": rel,
            "field": field,
            "expected": expected_version,
            "observed": obs,
            **({"error": j_err} if j_err else {}),
        }

    # 4. WIRE_VERSION == "2.3.0" in source/packages/core/src/app.ts
    app_text, app_err = _read_text(root / "source/packages/core/src/app.ts")
    wire_match = re.search(r"""\bconst\s+WIRE_VERSION\s*=\s*["']([^"']+)["']""", app_text or "")
    wire_obs = wire_match.group(1) if wire_match else None
    checks["invariant_wire_version"] = {
        "passed": app_err is None and wire_obs == EXPECTED_WIRE_VERSION,
        "file": "source/packages/core/src/app.ts",
        "expected": EXPECTED_WIRE_VERSION,
        "observed": wire_obs,
        **({"error": app_err} if app_err else {}),
    }

    # 5. Exact 9 predefinedProviderIDs in source/packages/core/src/cathorizon-infinite.ts
    inf_text, inf_err = _read_text(root / "source/packages/core/src/cathorizon-infinite.ts")
    inf_block = re.search(
        r"predefinedProviderIDs\b[^=]*=\s*new\s+Set\s*\(\s*\[([\s\S]*?)\]\s*\)",
        inf_text or "",
    )
    inf_ids = re.findall(r"""["']([^"']+)["']""", inf_block.group(1)) if inf_block else []
    checks["invariant_infinite_9_providers"] = {
        "passed": (
            inf_err is None
            and len(inf_ids) == len(EXPECTED_INFINITE_PROVIDERS)
            and set(inf_ids) == set(EXPECTED_INFINITE_PROVIDERS)
        ),
        "file": "source/packages/core/src/cathorizon-infinite.ts",
        "expected": EXPECTED_INFINITE_PROVIDERS,
        "observed": inf_ids,
        **({"error": inf_err} if inf_err else {}),
    }

    # 6. Exact 4 excludedGatewayProviders in source/packages/server/src/gambiarra-local-gateway.ts
    gw_text, gw_err = _read_text(root / "source/packages/server/src/gambiarra-local-gateway.ts")
    gw_block = re.search(
        r"export\s+const\s+excludedGatewayProviders\s*=\s*\[([\s\S]*?)\]",
        gw_text or "",
    )
    gw_ids = re.findall(r"""["']([^"']+)["']""", gw_block.group(1)) if gw_block else []
    checks["invariant_gateway_4_excluded_providers"] = {
        "passed": (
            gw_err is None
            and len(gw_ids) == len(EXPECTED_EXCLUDED_GATEWAY_PROVIDERS)
            and set(gw_ids) == set(EXPECTED_EXCLUDED_GATEWAY_PROVIDERS)
        ),
        "file": "source/packages/server/src/gambiarra-local-gateway.ts",
        "expected": EXPECTED_EXCLUDED_GATEWAY_PROVIDERS,
        "observed": gw_ids,
        **({"error": gw_err} if gw_err else {}),
    }

    return checks


def check_attribution(root: Path) -> dict:
    checks: dict[str, dict] = {}

    lic_path = root / "notices/OpenNexus-LICENSE"
    lic_text, lic_err = _read_text(lic_path)
    has_mit = bool(lic_text and "MIT License" in lic_text)
    has_author = bool(lic_text and "RyanNXZ9" in lic_text)
    checks["attribution_opennexus_license"] = {
        "passed": lic_err is None and not lic_path.is_symlink() and has_mit and has_author,
        "file": "notices/OpenNexus-LICENSE",
        "has_mit_license": has_mit,
        "has_ryannxz9": has_author,
        **({"error": lic_err} if lic_err else {}),
    }

    for key, rel in (
        ("attribution_notices_readme", "notices/README.md"),
        ("attribution_notices_dependencies", "notices/DEPENDENCIES.md"),
    ):
        txt, err = _read_text(root / rel)
        referenced = bool(txt and "OpenNexus-LICENSE" in txt)
        checks[key] = {
            "passed": err is None and referenced,
            "file": rel,
            "references_opennexus_license": referenced,
            **({"error": err} if err else {}),
        }

    return checks


def check_csp(root: Path) -> dict:
    html_rel = "source/packages/v5-web/assets/index.html"
    studio_rel = "source/packages/v5-web/assets/_assets/cathorizon-studio.js"
    html_text, html_err = _read_text(root / html_rel)
    if html_err is not None:
        return {
            "csp_index_html_studio_external_script": {
                "passed": False,
                "file": html_rel,
                "error": html_err,
            },
            "csp_no_extra_inline_scripts": {
                "passed": False,
                "file": html_rel,
                "error": html_err,
            },
        }

    collector = ScriptTagCollector()
    collector.feed(html_text)
    collector.close()

    studio_scripts = [
        s for s in collector.scripts
        if s["src"] == "/_assets/cathorizon-studio.js" and s["inline_length"] == 0
    ]
    inline_scripts = [
        s for s in collector.scripts
        if (not s["src"]) or s["inline_length"] > 0
    ]
    unexpected_inline = [
        {"id": s["id"], "src": s["src"], "line": s["line"], "inline_length": s["inline_length"]}
        for s in inline_scripts
        if not (s["id"] == "lc-theme-preload-script" and not s["src"])
    ]
    studio_file = root / studio_rel
    studio_file_ok = studio_file.is_file() and not studio_file.is_symlink() and studio_file.stat().st_size > 0

    return {
        "csp_index_html_studio_external_script": {
            "passed": len(studio_scripts) == 1 and studio_file_ok,
            "file": html_rel,
            "expected_src": "/_assets/cathorizon-studio.js",
            "matching_script_tags": len(studio_scripts),
            "studio_asset_exists": studio_file_ok,
            "studio_asset_bytes": studio_file.stat().st_size if studio_file_ok else 0,
        },
        "csp_no_extra_inline_scripts": {
            "passed": len(unexpected_inline) == 0,
            "file": html_rel,
            "allowed_inline_id": "lc-theme-preload-script",
            "total_script_tags": len(collector.scripts),
            "inline_script_ids": [s["id"] for s in inline_scripts],
            "unexpected_inline_scripts": unexpected_inline,
        },
    }


def run_compliance(root: Path, expected_version: str) -> dict:
    checks: dict[str, dict] = {}
    checks.update(scan_prohibited(root))
    checks.update(check_versions_and_invariants(root, expected_version))
    checks.update(check_attribution(root))
    checks.update(check_csp(root))

    passed_count = sum(1 for c in checks.values() if c.get("passed") is True)
    failed_names = [name for name, c in checks.items() if c.get("passed") is not True]

    return {
        "schema_version": 1,
        "tool": "tools/check_020_compliance.py",
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "root": str(root),
        "expected_version": expected_version,
        "success": len(failed_names) == 0,
        "summary": {
            "total_checks": len(checks),
            "passed": passed_count,
            "failed": len(failed_names),
            "failed_checks": failed_names,
        },
        "checks": checks,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--root",
        type=Path,
        default=ROOT,
        help="CatHorizon repository root (default: parent of tools/).",
    )
    parser.add_argument(
        "--expected-version",
        default="0.2.0",
        help="Expected product version across VERSION, Cargo.toml, and manifests (default: 0.2.0).",
    )
    parser.add_argument(
        "--report",
        type=Path,
        help="Optional output path for the full JSON compliance report.",
    )
    args = parser.parse_args(argv)
    root = args.root.resolve()
    report = run_compliance(root, args.expected_version)

    if args.report is not None:
        out = args.report.resolve()
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report["success"] else 1


if __name__ == "__main__":
    sys.dont_write_bytecode = True
    raise SystemExit(main())
