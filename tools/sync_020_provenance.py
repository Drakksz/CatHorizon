#!/usr/bin/env python3
"""Synchronize CatHorizon product version and V5 provenance/integration manifests.

Default mode is --dry-run (read-only). Pass --apply to write updates cleanly
while preserving line endings, protocol WIRE_VERSION, third-party dependency
versions, upstreamVersion 5.0.0, and historical validation reports.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import subprocess
import sys
import tempfile
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
SOURCE_ROOT = ROOT / "source"
V5_WEB_ASSETS = SOURCE_ROOT / "packages" / "v5-web" / "assets"
V5_WEB_PROVENANCE = SOURCE_ROOT / "packages" / "v5-web" / "provenance.json"
V5_RECOVERY_PROVENANCE = SOURCE_ROOT / "packages" / "v5-recovery" / "provenance.json"
V5_RECOVERY_INTEGRATION = SOURCE_ROOT / "packages" / "v5-recovery" / "integration.json"
V5_RECOVERY_RESOURCES = SOURCE_ROOT / "packages" / "v5-recovery" / "resources.json"
REPARSE_POINT = getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400)
SEMVER_RE = re.compile(r"^\d+\.\d+\.\d+$")
BUILD_REV_RE = re.compile(r"^[0-9A-Za-z._-]{1,80}$")

FIXED_REQUIRED_INPUTS = {
    "source/packages/v5-web/provenance.json",
    "source/packages/v5-recovery/provenance.json",
    "source/packages/v5-recovery/resources.json",
    "source/script/smoke-v5.ps1",
    "source/script/check-v5.mjs",
    "source/LICENSE",
}


def checked_regular_file(path: Path) -> None:
    """Reject symlinks and Windows reparse points before reading or writing."""
    for item in [*reversed(path.parents), path]:
        if not item.exists() and not item.is_symlink():
            raise FileNotFoundError(f"Caminho ausente: {item}")
        info = item.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & REPARSE_POINT:
            raise ValueError(f"Link ou ponto de nova análise não permitido: {item}")
    if not path.is_file():
        raise ValueError(f"Esperado arquivo regular: {path}")


def checked_directory(path: Path) -> None:
    for item in [*reversed(path.parents), path]:
        info = item.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & REPARSE_POINT:
            raise ValueError(f"Link ou ponto de nova análise não permitido: {item}")
    if not path.is_dir():
        raise ValueError(f"Esperado diretório: {path}")


def walk_regular_files(root: Path) -> list[tuple[str, Path]]:
    """List regular files under root as sorted POSIX relative paths."""
    checked_directory(root)
    results: list[tuple[str, Path]] = []
    stack = [root]
    seen: set[str] = set()
    while stack:
        current = stack.pop()
        with os.scandir(current) as entries:
            children = sorted(entries, key=lambda entry: entry.name, reverse=True)
        for entry in children:
            path = Path(entry.path)
            info = entry.stat(follow_symlinks=False)
            if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & REPARSE_POINT:
                raise ValueError(f"Link ou ponto de nova análise não permitido: {path}")
            if stat.S_ISDIR(info.st_mode):
                stack.append(path)
                continue
            if not stat.S_ISREG(info.st_mode):
                raise ValueError(f"Tipo de arquivo não suportado: {path}")
            rel = path.relative_to(root).as_posix()
            if rel.casefold() in seen:
                raise ValueError(f"Caminho duplicado por diferença de maiúsculas: {rel}")
            seen.add(rel.casefold())
            results.append((rel, path))
    return sorted(results, key=lambda item: item[0])


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def detect_eol(raw: bytes) -> str:
    return "\r\n" if b"\r\n" in raw else "\n"


def serialize_json(data: Any, eol: str) -> bytes:
    text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    if eol == "\r\n":
        text = text.replace("\n", "\r\n")
    return text.encode("utf-8")


def effective_bytes(path: Path, planned: dict[Path, bytes]) -> bytes:
    if path in planned:
        return planned[path]
    checked_regular_file(path)
    return path.read_bytes()


def replace_exact_once(
    path: Path,
    pattern: str,
    replacement: str,
    *,
    flags: int = 0,
    label: str,
) -> tuple[bytes, bytes, bool]:
    checked_regular_file(path)
    raw = path.read_bytes()
    text = raw.decode("utf-8")
    matches = list(re.finditer(pattern, text, flags=flags))
    if len(matches) != 1:
        raise ValueError(
            f"Esperada exatamente 1 ocorrência de {label} em {path.relative_to(ROOT).as_posix()}; "
            f"encontradas {len(matches)}."
        )
    updated_text = re.sub(pattern, replacement, text, count=1, flags=flags)
    updated_bytes = updated_text.encode("utf-8")
    return raw, updated_bytes, updated_bytes != raw


def check_guards() -> dict[str, Any]:
    """Verify invariants that must never be altered by a product version bump."""
    app_ts = SOURCE_ROOT / "packages" / "core" / "src" / "app.ts"
    checked_regular_file(app_ts)
    app_text = app_ts.read_text(encoding="utf-8")
    wire_ok = 'const WIRE_VERSION = "2.3.0"' in app_text
    if not wire_ok:
        raise ValueError("Guarda falhou: WIRE_VERSION = \"2.3.0\" ausente em source/packages/core/src/app.ts.")

    root_pkg = SOURCE_ROOT / "package.json"
    desktop_pkg = SOURCE_ROOT / "packages" / "desktop" / "package.json"
    checked_regular_file(root_pkg)
    checked_regular_file(desktop_pkg)
    root_pkg_text = root_pkg.read_text(encoding="utf-8")
    desktop_pkg_text = desktop_pkg.read_text(encoding="utf-8")
    vite_plugin_ok = (
        '"@brendonovich/vite-plugin-opencode@0.1.3"' in root_pkg_text
        and '"@brendonovich/vite-plugin-opencode": "0.1.3"' in desktop_pkg_text
    )
    if not vite_plugin_ok:
        raise ValueError("Guarda falhou: @brendonovich/vite-plugin-opencode 0.1.3 não preservado.")

    return {
        "wire_version_preserved": wire_ok,
        "vite_plugin_opencode_0_1_3_preserved": vite_plugin_ok,
        "historical_reports_untouched": True,
    }


def plan_version_text_edits(version: str) -> tuple[dict[Path, bytes], list[dict[str, Any]]]:
    """Compute exact planned bytes for all product version files."""
    planned: dict[Path, bytes] = {}
    summary: list[dict[str, Any]] = []

    specs: list[tuple[Path, str, str, int, str]] = [
        (
            SOURCE_ROOT / "VERSION",
            r"^(\d+\.\d+\.\d+)(\r?\n?)$",
            rf"{version}\g<2>",
            0,
            "source/VERSION",
        ),
        (
            ROOT / "native" / "desktop" / "Cargo.toml",
            r'(\[package\]\r?\nname = "cathorizon-desktop"\r?\nversion = ")(\d+\.\d+\.\d+)(")',
            rf"\g<1>{version}\g<3>",
            re.MULTILINE,
            "native/desktop/Cargo.toml cathorizon-desktop version",
        ),
        (
            ROOT / "native" / "desktop" / "Cargo.lock",
            r'(\[\[package\]\]\r?\nname = "cathorizon-desktop"\r?\nversion = ")(\d+\.\d+\.\d+)(")',
            rf"\g<1>{version}\g<3>",
            re.MULTILINE,
            "native/desktop/Cargo.lock cathorizon-desktop version",
        ),
        (
            ROOT / "native" / "installer" / "Cargo.toml",
            r'(\[package\]\r?\nname = "cathorizon-installer"\r?\nversion = ")(\d+\.\d+\.\d+)(")',
            rf"\g<1>{version}\g<3>",
            re.MULTILINE,
            "native/installer/Cargo.toml cathorizon-installer version",
        ),
        (
            ROOT / "native" / "installer" / "Cargo.lock",
            r'(\[\[package\]\]\r?\nname = "cathorizon-installer"\r?\nversion = ")(\d+\.\d+\.\d+)(")',
            rf"\g<1>{version}\g<3>",
            re.MULTILINE,
            "native/installer/Cargo.lock cathorizon-installer version",
        ),
        (
            SOURCE_ROOT / "packages" / "cli" / "script" / "v5-web-assets.ts",
            r'(process\.env\.OPENCODE_VERSION \?\? ")(\d+\.\d+\.\d+)(")',
            rf"\g<1>{version}\g<3>",
            0,
            "v5-web-assets.ts fallback version",
        ),
        (
            ROOT / "tools" / "build_source.ps1",
            r"(\[string\]\$Version = ')(\d+\.\d+\.\d+)(')",
            rf"\g<1>{version}\g<3>",
            0,
            "tools/build_source.ps1 default version",
        ),
        (
            ROOT / "tools" / "build_release.ps1",
            r"(\[string\]\$Version = ')(\d+\.\d+\.\d+)(')",
            rf"\g<1>{version}\g<3>",
            0,
            "tools/build_release.ps1 default version",
        ),
        (
            ROOT / "tools" / "package_release.py",
            r'(result\.add_argument\("--version", default=")(\d+\.\d+\.\d+)("\))',
            rf"\g<1>{version}\g<3>",
            0,
            "tools/package_release.py default version",
        ),
        (
            V5_WEB_ASSETS / "_assets" / "dist-ChKk3hqX.js",
            r"(VITE_OPENCODE_VERSION: `)(\d+\.\d+\.\d+)(`)",
            rf"\g<1>{version}\g<3>",
            0,
            "dist-ChKk3hqX.js VITE_OPENCODE_VERSION",
        ),
        (
            V5_WEB_ASSETS / "_assets" / "index-DQ8o4doe.js",
            r"(AX = uX\(`)(\d+\.\d+\.\d+)(`\);)",
            rf"\g<1>{version}\g<3>",
            0,
            "index-DQ8o4doe.js AX = uX(...)",
        ),
    ]

    for path, pattern, replacement, flags, label in specs:
        old_raw, new_raw, changed = replace_exact_once(
            path, pattern, replacement, flags=flags, label=label
        )
        if changed:
            planned[path] = new_raw
        summary.append(
            {
                "path": path.relative_to(ROOT).as_posix(),
                "changed": changed,
                "before_sha256": sha256_bytes(old_raw),
                "after_sha256": sha256_bytes(new_raw),
            }
        )

    return planned, summary


def updated_web_transformation(rel: str, old_text: str, version: str) -> str:
    if rel == "_assets/index-DQ8o4doe.js":
        if re.search(r"CatHorizon version set to \d+\.\d+\.\d+", old_text):
            return re.sub(
                r"CatHorizon version set to \d+\.\d+\.\d+",
                f"CatHorizon version set to {version}",
                old_text,
            )
        return f"{old_text}; CatHorizon version set to {version}"
    if rel == "_assets/dist-ChKk3hqX.js":
        if re.search(r"CatHorizon version set to \d+\.\d+\.\d+", old_text):
            return re.sub(
                r"CatHorizon version set to \d+\.\d+\.\d+",
                f"CatHorizon version set to {version}",
                old_text,
            )
        if "; no original TSX recovered" in old_text:
            return old_text.replace(
                "; no original TSX recovered",
                f"; CatHorizon version set to {version}; no original TSX recovered",
            )
        return f"{old_text}; CatHorizon version set to {version}"
    if rel == "index.html":
        if re.search(r"CatHorizon \d+\.\d+\.\d+ asset hooks", old_text):
            return re.sub(
                r"CatHorizon \d+\.\d+\.\d+ asset hooks",
                f"CatHorizon {version} asset hooks",
                old_text,
            )
        return f"{old_text}; CatHorizon {version} asset hooks"
    return old_text


def plan_web_provenance(
    version: str,
    planned: dict[Path, bytes],
    *,
    allow_any_new_web_asset: bool,
) -> tuple[dict[str, Any], dict[str, Any]]:
    checked_regular_file(V5_WEB_PROVENANCE)
    raw = V5_WEB_PROVENANCE.read_bytes()
    eol = detect_eol(raw)
    doc = json.loads(raw.decode("utf-8-sig"))
    if doc.get("product") != "CatHorizon V5":
        raise ValueError("v5-web/provenance.json com product inesperado.")
    if doc.get("upstreamVersion") != "5.0.0":
        raise ValueError("v5-web/provenance.json não preserva upstreamVersion 5.0.0.")

    existing_by_path = {entry["path"]: dict(entry) for entry in doc["files"]}
    disk_files = walk_regular_files(V5_WEB_ASSETS)
    disk_paths = {rel for rel, _ in disk_files}

    removed = sorted(set(existing_by_path) - disk_paths)
    added: list[dict[str, Any]] = []
    modified: list[dict[str, Any]] = []
    next_files: list[dict[str, Any]] = []

    for rel, full_path in disk_files:
        data = effective_bytes(full_path, planned)
        digest = sha256_bytes(data)
        size = len(data)
        if rel in existing_by_path:
            entry = existing_by_path[rel]
            prev_sha = entry.get("sha256")
            prev_bytes = entry.get("bytes")
            prev_trans = entry.get("transformation", "")
            changed = (prev_sha != digest) or (prev_bytes != size)
            if changed:
                entry["sha256"] = digest
                entry["bytes"] = size
                entry["transformation"] = updated_web_transformation(rel, prev_trans, version)
                modified.append(
                    {
                        "path": rel,
                        "before_sha256": prev_sha,
                        "after_sha256": digest,
                        "before_bytes": prev_bytes,
                        "after_bytes": size,
                    }
                )
            next_files.append(entry)
        else:
            is_cathorizon_asset = rel.startswith("_assets/cathorizon-") or PurePosixPath(rel).name.startswith(
                "cathorizon-"
            )
            if not is_cathorizon_asset and not allow_any_new_web_asset:
                raise ValueError(
                    f"Novo asset web inesperado fora do prefixo cathorizon-*: {rel}. "
                    "Remova o arquivo ou passe --allow-any-new-web-asset."
                )
            entry = {
                "path": rel,
                "origin": f"cathorizon-{version}",
                "license": "MIT",
                "sha256": digest,
                "bytes": size,
                "transformation": (
                    f"Original CatHorizon {version} web asset (MIT; "
                    "OpenNexus-inspired designs attributed in notices/OpenNexus-LICENSE)"
                ),
            }
            added.append({"path": rel, "bytes": size, "sha256": digest, "origin": entry["origin"]})
            next_files.append(entry)

    next_files.sort(key=lambda item: item["path"])
    old_version = doc.get("version")
    doc["version"] = version
    doc["files"] = next_files

    new_raw = serialize_json(doc, eol)
    changed_manifest = new_raw != raw
    if changed_manifest:
        planned[V5_WEB_PROVENANCE] = new_raw

    report = {
        "changed": changed_manifest,
        "version_before": old_version,
        "version_after": version,
        "total_assets": len(next_files),
        "modified_assets": modified,
        "added_assets": added,
        "removed_assets": removed,
    }
    return doc, report


def parse_adaptation_specs(
    cli_specs: list[str],
    json_path: Path | None,
    version: str,
) -> list[tuple[str, str]]:
    parsed: list[tuple[str, str]] = []
    if json_path is not None:
        checked_regular_file(json_path)
        items = json.loads(json_path.read_text(encoding="utf-8-sig"))
        if not isinstance(items, list):
            raise ValueError("--register-adaptations-from deve conter uma lista JSON.")
        for item in items:
            if not isinstance(item, dict) or not isinstance(item.get("path"), str):
                raise ValueError("Entrada inválida em --register-adaptations-from.")
            rel = normalize_source_relpath(item["path"])
            reason = item.get("reason") or f"CatHorizon {version} adaptation"
            parsed.append((rel, str(reason)))

    for spec in cli_specs:
        if ":" in spec:
            raw_path, reason = spec.split(":", 1)
            reason = reason.strip() or f"CatHorizon {version} adaptation"
        else:
            raw_path = spec
            reason = f"CatHorizon {version} adaptation"
        parsed.append((normalize_source_relpath(raw_path), reason))
    return parsed


def normalize_source_relpath(raw_path: str) -> str:
    normalized = raw_path.strip().replace("\\", "/")
    if normalized.startswith("source/"):
        normalized = normalized[len("source/") :]
    posix = PurePosixPath(normalized)
    if (
        not normalized
        or posix.is_absolute()
        or any(part in ("", ".", "..") or ":" in part for part in posix.parts)
    ):
        raise ValueError(f"Caminho relativo de fonte inválido: {raw_path!r}")
    return posix.as_posix()


def discover_untracked_cathorizon_sources(tracked_paths: set[str]) -> list[str]:
    """Report untracked new source files under source/packages/*/src for visibility."""
    if not (SOURCE_ROOT / ".git").exists():
        return []
    proc = subprocess.run(
        ["git", "-C", str(SOURCE_ROOT), "ls-files", "--others", "--exclude-standard"],
        capture_output=True,
        text=True,
        check=True,
    )
    candidates = []
    for line in proc.stdout.splitlines():
        rel = line.strip().replace("\\", "/")
        if not rel or rel in tracked_paths:
            continue
        if rel.startswith("packages/") and "/src/" in rel and not rel.startswith("packages/v5-"):
            candidates.append(rel)
    return sorted(candidates)


def plan_recovery_manifests(
    version: str,
    build_revision: str | None,
    register_adaptations: list[tuple[str, str]],
    web_doc: dict[str, Any],
    planned: dict[Path, bytes],
) -> dict[str, Any]:
    checked_regular_file(V5_RECOVERY_PROVENANCE)
    checked_regular_file(V5_RECOVERY_INTEGRATION)
    checked_regular_file(V5_RECOVERY_RESOURCES)

    prov_raw = V5_RECOVERY_PROVENANCE.read_bytes()
    prov_eol = detect_eol(prov_raw)
    prov_doc = json.loads(prov_raw.decode("utf-8-sig"))
    if prov_doc.get("upstreamVersion") != "5.0.0":
        raise ValueError("v5-recovery/provenance.json não preserva upstreamVersion 5.0.0.")
    old_product_version = prov_doc.get("productVersion")
    prov_doc["productVersion"] = version
    new_prov_raw = serialize_json(prov_doc, prov_eol)
    prov_changed = new_prov_raw != prov_raw
    if prov_changed:
        planned[V5_RECOVERY_PROVENANCE] = new_prov_raw

    integ_raw = V5_RECOVERY_INTEGRATION.read_bytes()
    integ_eol = detect_eol(integ_raw)
    integ_doc = json.loads(integ_raw.decode("utf-8-sig"))
    if integ_doc.get("upstreamVersion") != "5.0.0":
        raise ValueError("v5-recovery/integration.json não preserva upstreamVersion 5.0.0.")
    old_integ_version = integ_doc.get("version")
    old_build_revision = integ_doc.get("buildRevision")
    integ_doc["version"] = version
    if build_revision is not None:
        integ_doc["buildRevision"] = build_revision

    source_modules_updated: list[dict[str, Any]] = []
    for item in integ_doc["sourceModules"]:
        rel = item["path"]
        data = effective_bytes(SOURCE_ROOT / rel, planned)
        digest = sha256_bytes(data)
        if item.get("finalSha256", "").lower() != digest:
            source_modules_updated.append(
                {
                    "path": rel,
                    "before_sha256": item.get("finalSha256"),
                    "after_sha256": digest,
                }
            )
            item["finalSha256"] = digest

    adaptations_by_path = {item["path"]: item for item in integ_doc["manualAdaptations"]}
    manual_adaptations_updated: list[dict[str, Any]] = []
    for item in integ_doc["manualAdaptations"]:
        rel = item["path"]
        data = effective_bytes(SOURCE_ROOT / rel, planned)
        digest = sha256_bytes(data)
        if item.get("sha256", "").lower() != digest:
            manual_adaptations_updated.append(
                {
                    "path": rel,
                    "before_sha256": item.get("sha256"),
                    "after_sha256": digest,
                }
            )
            item["sha256"] = digest

    manual_adaptations_added: list[dict[str, Any]] = []
    for rel, reason in register_adaptations:
        data = effective_bytes(SOURCE_ROOT / rel, planned)
        digest = sha256_bytes(data)
        if rel in adaptations_by_path:
            existing = adaptations_by_path[rel]
            prev_sha = existing.get("sha256")
            changed_existing = prev_sha != digest or existing.get("reason") != reason
            existing["sha256"] = digest
            existing["reason"] = reason
            if changed_existing and all(row["path"] != rel for row in manual_adaptations_updated):
                manual_adaptations_updated.append(
                    {"path": rel, "before_sha256": prev_sha, "after_sha256": digest}
                )
        else:
            entry = {"path": rel, "sha256": digest, "reason": reason}
            integ_doc["manualAdaptations"].append(entry)
            adaptations_by_path[rel] = entry
            manual_adaptations_added.append(entry)

    res_doc = json.loads(V5_RECOVERY_RESOURCES.read_text(encoding="utf-8-sig"))
    resource_mismatches: list[dict[str, Any]] = []
    for item in res_doc["resources"]:
        rel = item["path"]
        data = effective_bytes(SOURCE_ROOT / rel, planned)
        digest = sha256_bytes(data)
        if item.get("sha256", "").lower() != digest:
            resource_mismatches.append(
                {"path": rel, "expected_sha256": item.get("sha256"), "actual_sha256": digest}
            )
    if resource_mismatches:
        raise ValueError(
            "Divergência em source/packages/v5-recovery/resources.json: "
            + ", ".join(row["path"] for row in resource_mismatches)
        )

    # Exact formula from tools/verify_release.py::verify_source_inputs (lines 92-104)
    required = {"source/" + item["path"] for item in prov_doc["changes"]}
    expected: list[tuple[str, str, int | None]] = [
        ("source/" + item["path"], item["finalSha256"], None) for item in integ_doc["sourceModules"]
    ]
    expected.extend(
        ("source/" + item["path"], item["sha256"], None)
        for item in integ_doc["manualAdaptations"] + res_doc["resources"]
    )
    expected.extend(
        ("source/packages/v5-web/assets/" + item["path"], item["sha256"], item["bytes"])
        for item in web_doc["files"]
    )
    required.update(name for name, _, _ in expected)
    required.update(FIXED_REQUIRED_INPUTS)

    # Verify every single invariant that tools/verify_release.py checks
    for name in sorted(required):
        target = ROOT / name
        if target not in planned:
            checked_regular_file(target)
    for name, digest, size in expected:
        data = effective_bytes(ROOT / name, planned)
        actual_sha = sha256_bytes(data)
        if actual_sha != digest.lower() or (size is not None and len(data) != size):
            raise ValueError(f"Autoverificação de invariante falhou para {name}")

    old_required_count = integ_doc.get("sourceArchive", {}).get("requiredInputFiles")
    integ_doc.setdefault("sourceArchive", {})["requiredInputFiles"] = len(required)

    new_integ_raw = serialize_json(integ_doc, integ_eol)
    integ_changed = new_integ_raw != integ_raw
    if integ_changed:
        planned[V5_RECOVERY_INTEGRATION] = new_integ_raw

    tracked_source_paths = (
        {item["path"] for item in prov_doc["changes"]}
        | {item["path"] for item in integ_doc["sourceModules"]}
        | {item["path"] for item in integ_doc["manualAdaptations"]}
        | {item["path"] for item in res_doc["resources"]}
    )
    untracked_candidates = discover_untracked_cathorizon_sources(tracked_source_paths)

    return {
        "provenance_changed": prov_changed,
        "provenance_version_before": old_product_version,
        "provenance_version_after": version,
        "integration_changed": integ_changed,
        "integration_version_before": old_integ_version,
        "integration_version_after": version,
        "build_revision_before": old_build_revision,
        "build_revision_after": integ_doc.get("buildRevision"),
        "source_modules_updated": source_modules_updated,
        "manual_adaptations_updated": manual_adaptations_updated,
        "manual_adaptations_added": manual_adaptations_added,
        "resource_mismatches": resource_mismatches,
        "required_input_files_before": old_required_count,
        "required_input_files_after": len(required),
        "untracked_candidate_sources": untracked_candidates,
        "verify_invariants_passed": True,
    }


def write_atomic(path: Path, data: bytes) -> None:
    checked_regular_file(path)
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=path.parent)
    tmp_path = Path(tmp_name)
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(tmp_path, path)
    except BaseException:
        tmp_path.unlink(missing_ok=True)
        raise


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--dry-run",
        action="store_true",
        help="Modo padrão somente leitura: valida e imprime alterações planejadas sem editar arquivos.",
    )
    mode.add_argument(
        "--apply",
        action="store_true",
        help="Aplica atomicamente todas as atualizações de versão e procedência.",
    )
    mode.add_argument(
        "--check-only",
        action="store_true",
        help="Somente leitura; retorna código 1 se houver qualquer divergência pendente.",
    )
    parser.add_argument("--version", default="0.2.0", help="Versão SemVer alvo do CatHorizon (padrão: 0.2.0).")
    parser.add_argument(
        "--build-revision",
        default=None,
        help="Atualiza integration.json buildRevision (ex.: 20261208-010203-abcdef).",
    )
    parser.add_argument(
        "--register-adaptation",
        action="append",
        default=[],
        metavar="PATH[:REASON]",
        help="Registra ou atualiza um arquivo em integration.json manualAdaptations (caminho relativo a source/).",
    )
    parser.add_argument(
        "--register-adaptations-from",
        type=Path,
        default=None,
        help="Arquivo JSON com lista de objetos {path, reason} para registrar em manualAdaptations.",
    )
    parser.add_argument(
        "--allow-any-new-web-asset",
        action="store_true",
        help="Permite registrar novos arquivos em source/packages/v5-web/assets fora do prefixo cathorizon-*.",
    )
    return parser


def main() -> int:
    args = build_parser().parse_args()
    if not SEMVER_RE.fullmatch(args.version):
        print(json.dumps({"ok": False, "error": f"Versão SemVer inválida: {args.version!r}"}), file=sys.stderr)
        return 1
    if args.build_revision is not None and not BUILD_REV_RE.fullmatch(args.build_revision):
        print(
            json.dumps({"ok": False, "error": f"buildRevision inválido: {args.build_revision!r}"}),
            file=sys.stderr,
        )
        return 1

    try:
        guards = check_guards()
        adaptations = parse_adaptation_specs(
            args.register_adaptation, args.register_adaptations_from, args.version
        )
        planned, version_files = plan_version_text_edits(args.version)
        web_doc, web_report = plan_web_provenance(
            args.version, planned, allow_any_new_web_asset=args.allow_any_new_web_asset
        )
        recovery_report = plan_recovery_manifests(
            args.version, args.build_revision, adaptations, web_doc, planned
        )

        # Ensure historical analysis files are never in planned writes
        for target in planned:
            rel = target.relative_to(ROOT).as_posix()
            if rel.startswith("analysis/"):
                raise ValueError(f"Recusando alterar relatório histórico em analysis/: {rel}")

        written: list[str] = []
        if args.apply:
            for target in sorted(planned, key=lambda item: item.relative_to(ROOT).as_posix()):
                write_atomic(target, planned[target])
                written.append(target.relative_to(ROOT).as_posix())

        report = {
            "ok": True,
            "mode": "apply" if args.apply else ("check-only" if args.check_only else "dry-run"),
            "target_version": args.version,
            "guards": guards,
            "planned_write_count": len(planned),
            "planned_writes": sorted(target.relative_to(ROOT).as_posix() for target in planned),
            "written_files": written,
            "version_files": version_files,
            "web_provenance": web_report,
            "recovery": recovery_report,
        }
        print(json.dumps(report, ensure_ascii=False, indent=2))
        if args.check_only and planned:
            return 1
        return 0
    except Exception as error:
        print(json.dumps({"ok": False, "error": str(error)}, ensure_ascii=False), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
