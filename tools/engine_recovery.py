"""Recover stored Bun source text without executing the artifact or recovered code.

The Bun sourcemap layout follows oven-sh/bun, tag bun-v1.3.9,
src/StandaloneModuleGraph.zig:1468-1535. This is a decoder, not a decompiler.
"""
from __future__ import annotations

import argparse
import collections
import hashlib
import json
import math
import os
import posixpath
import re
import struct
import subprocess
from pathlib import Path

import zstandard

ROOT = Path(__file__).resolve().parents[1]
ARTIFACT = ROOT / "recovered/vault/opencode-cli.exe"
EXPECTED_SHA256 = "e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503"
EVIDENCE = ROOT / "analysis/rea/engine-artifact.json"
DEST = ROOT / "recovered/engine-sources"
PUBLIC = ROOT / "source"
MAX_SOURCE_BYTES = 32 * 1024 * 1024
MAX_TOTAL_SOURCE_BYTES = 256 * 1024 * 1024
PATTERNS = {
    "private_key": rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----[\s\S]{0,8192}?-----END (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----",
    "openai_anthropic_token": rb"\bsk-(?:proj-|svcacct-|ant-)?[A-Za-z0-9_-]{32,}\b",
    "github_token": rb"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b",
    "aws_access_key": rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b",
    "google_api_key": rb"\bAIza[0-9A-Za-z_-]{35}\b",
    "slack_token": rb"\bxox[baprs]-[A-Za-z0-9-]{24,}\b",
    "huggingface_groq_token": rb"\b(?:hf_[A-Za-z0-9]{30,}|gsk_[A-Za-z0-9]{40,})\b",
    "jwt_literal": rb"\beyJ[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\b",
    "literal_credential": rb'''(?i)["']?(?:api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password)["']?\s*[:=]\s*["']([A-Za-z0-9_./+=-]{24,})["']''',
    "bearer_literal": rb"(?i)\bBearer ([A-Za-z0-9_./+=-]{32,})",
}
COMPILED = {name: re.compile(pattern) for name, pattern in PATTERNS.items()}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def no_links(path):
    for item in (path, *path.parents):
        if item.exists() or item.is_symlink():
            stat = item.lstat()
            if item.is_symlink() or getattr(stat, "st_file_attributes", 0) & 0x400:
                raise ValueError("Refusing symlink/reparse-point output")


def safe_path(relative):
    normalized = str(relative).replace("\\", "/")
    parts = normalized.split("/")
    devices = {"CON", "PRN", "AUX", "NUL", "CONIN$", "CONOUT$"}
    devices.update(p + d for p in ("COM", "LPT") for d in "123456789¹²³")
    if any(not p or p in (".", "..") or p[-1] in " ." or
           p.split(".", 1)[0].upper() in devices or
           any(ord(c) < 32 or c in '<>:"|?*' for c in p) for p in parts):
        raise ValueError("Unsafe output path")
    target = DEST.joinpath(*parts)
    no_links(target)
    if not target.resolve().is_relative_to(DEST.resolve()):
        raise ValueError("Output escaped recovery directory")
    return target


def write_new(relative, content):
    target = safe_path(relative)
    if target.exists():
        if sha(target.read_bytes()) != sha(content):
            raise ValueError("Refusing to overwrite different recovered content")
        return
    target.parent.mkdir(parents=True, exist_ok=True)
    no_links(target.parent)
    with target.open("xb") as output:
        output.write(content)
    if sha(target.read_bytes()) != sha(content):
        raise ValueError("Read-back hash mismatch")


def placeholder(value):
    if re.search(rb"(?i)(example|placeholder|replace[_-]?me|your[_-]|api[_-]?key[_-]?here|changeme|redacted|<[^>]+>)", value):
        return True
    return len(set(value)) <= 4 or bool(re.fullmatch(rb"(?i)(?:[x*_-]+|test[_-].*)", value))


def credentials(content):
    """Return locations only; do not log or persist matched credential values."""
    findings = []
    for rule, pattern in COMPILED.items():
        for match in pattern.finditer(content):
            value = match.group(1) if match.lastindex else match.group()
            if rule == "private_key":
                body = re.sub(rb"-----[^\r\n]+?-----", b"", value)
                body = body.replace(b"\\n", b"\n").replace(b"\\r", b"\r")
                if len(re.sub(rb"\s+", b"", body)) < 64:
                    continue
            elif placeholder(value):
                continue
            if rule in ("literal_credential", "bearer_literal"):
                counts = collections.Counter(value)
                entropy = -sum((n / len(value)) * math.log2(n / len(value)) for n in counts.values())
                if entropy < 3.0:
                    continue
            start = match.start(1) if match.lastindex else match.start()
            end = match.end(1) if match.lastindex else match.end()
            findings.append({"rule": rule, "byte_offset": start, "length": end - start,
                             "line": bytes(content[:start]).count(b"\n") + 1})
    return sorted(findings, key=lambda row: (row["byte_offset"], row["rule"]))


def redact(content, findings):
    # Merge overlapping matches before replacing; keep every newline and byte position.
    intervals = []
    for finding in findings:
        lo, hi = finding["byte_offset"], finding["byte_offset"] + finding["length"]
        if intervals and lo <= intervals[-1][1]:
            intervals[-1] = (intervals[-1][0], max(hi, intervals[-1][1]))
        else:
            intervals.append((lo, hi))
    if not intervals:
        return content
    result = bytearray(content)
    for lo, hi in intervals:
        for index in range(lo, hi):
            if result[index] not in (10, 13):
                result[index] = 88
    return bytes(result)


def inventory():
    bundle = json.loads(EVIDENCE.read_text(encoding="utf-8"))
    record = next(row for row in bundle["records"] if row["operation"] == "inventory_artifact")
    info = record["normalized_result"]
    root = next(row for row in info["occurrences"] if row["logical_path"] == ".")
    if root["format_metadata"]["kind"] != "bun-standalone":
        raise ValueError("Expected Bun standalone inventory")
    with ARTIFACT.open("rb") as source:
        identity = hashlib.file_digest(source, "sha256").hexdigest()
    if identity != EXPECTED_SHA256:
        raise ValueError("Artifact SHA-256 mismatch")
    nodes = {row["artifact_id"]: row for row in info["nodes"]}
    regions = [row for row in info["occurrences"]
               if row.get("format_metadata", {}).get("kind") == "bun-standalone-entry"]
    return record, root, nodes, regions


def region_bytes(source, occurrence, nodes):
    location = occurrence["source_location"]
    offset, size = location["offset"], location["length"]
    if offset < 0 or size < 0 or offset + size > source.seek(0, 2):
        raise ValueError("Region is outside artifact")
    source.seek(offset)
    content = source.read(size)
    if len(content) != size or sha(content) != nodes[occurrence["artifact_id"]]["sha256"]:
        raise ValueError("Region digest mismatch")
    return content


def decode_bunmap(content):
    if len(content) < 8:
        raise ValueError("Truncated Bun map")
    count, mappings_length = struct.unpack_from("<II", content)
    end_of_table = 8 + count * 16
    if count > 100000 or end_of_table + mappings_length > len(content):
        raise ValueError("Invalid Bun map pointer table")

    def string(offset):
        start, size = struct.unpack_from("<II", content, offset)
        if start < end_of_table + mappings_length or start + size > len(content):
            raise ValueError("Invalid Bun map string range")
        return start, content[start:start + size]

    for index in range(count):
        name_offset, name_bytes = string(8 + index * 8)
        compressed_offset, compressed = string(8 + count * 8 + index * 8)
        name = name_bytes.decode("utf-8")
        if compressed:
            declared_size = zstandard.frame_content_size(compressed)
            if declared_size not in (zstandard.CONTENTSIZE_UNKNOWN, zstandard.CONTENTSIZE_ERROR) and declared_size > MAX_SOURCE_BYTES:
                raise ValueError("Oversized embedded source")
            raw = zstandard.ZstdDecompressor().decompress(compressed, max_output_size=MAX_SOURCE_BYTES)
        else:
            raw = b""
        yield {"index": index, "source_name": name, "name_offset_in_map": name_offset,
               "compressed_offset_in_map": compressed_offset, "compressed_size": len(compressed),
               "compressed_sha256": sha(compressed), "content": raw}


def source_path(name):
    # These are source-map names relative to packages/cli, not extraction destinations.
    canonical = posixpath.normpath("packages/cli/" + name.replace("\\", "/"))
    if name == "opencode:opencode-app-assets":
        return "virtual/opencode-app-assets.ts", None
    if canonical.startswith(("packages/", "node_modules/")) and ":" not in canonical:
        safe_path("source-tree/" + canonical)
        return "source-tree/" + canonical, canonical
    return "unmapped/" + sha(name.encode("utf-8")) + ".txt", None


def sources_and_regions():
    record, root, nodes, regions = inventory()
    sources, region_findings, module_redactions, total = [], [], set(), 0
    with ARTIFACT.open("rb") as stream:
        for occurrence in regions:
            metadata = occurrence["format_metadata"]
            raw = region_bytes(stream, occurrence, nodes)
            if metadata["region"] != "sourcemap":
                found = credentials(raw)
                if found:
                    region_findings.append({"occurrence_id": occurrence["occurrence_id"],
                                            "module_index": metadata["index"], "region": metadata["region"],
                                            "findings": found})
                    module_redactions.add(metadata["index"])
                continue
            for recovered in decode_bunmap(raw):
                body = recovered.pop("content")
                total += len(body)
                if total > MAX_TOTAL_SOURCE_BYTES:
                    raise ValueError("Aggregate embedded source limit exceeded")
                output, public_path = source_path(recovered["source_name"])
                found = credentials(body)
                if found:
                    module_redactions.add(metadata["index"])
                recovered.update({"module_index": metadata["index"],
                                  "sourcemap_occurrence_id": occurrence["occurrence_id"],
                                  "sourcemap_executable_offset": occurrence["source_location"]["offset"],
                                  "source_sha256": sha(body), "size": len(body),
                                  "recovered_path": output, "public_path": public_path,
                                  "credential_findings": found,
                                  "content": body})
                sources.append(recovered)
    return record, root, nodes, regions, sources, region_findings, module_redactions


def preflight():
    record, root, nodes, regions, sources, hits, redacted_modules = sources_and_regions()
    blocked_ids, extraction_args = [], []
    for occurrence in regions:
        if occurrence["format_metadata"]["index"] in redacted_modules:
            blocked_ids.append(occurrence["occurrence_id"])
        else:
            extraction_args.extend(["--occurrence-id", occurrence["occurrence_id"]])
    scan = {"artifact_sha256": EXPECTED_SHA256, "inventory_evidence_id": record["evidence_id"],
            "region_count": len(regions), "source_count": len(sources),
            "source_bytes": sum(row["size"] for row in sources),
            "region_findings": hits,
            "source_findings": [{key: row[key] for key in ("source_name", "module_index", "credential_findings")}
                                for row in sources if row["credential_findings"]],
            "modules_requiring_redacted_export": sorted(redacted_modules),
            "raw_occurrences_withheld": blocked_ids,
            "rea_extraction_all_regions_allowed": not redacted_modules,
            "secrets_logged": False}
    path = ROOT / "analysis/rea/engine-preflight.json"
    if path.exists() and json.loads(path.read_text(encoding="utf-8")) != scan:
        raise ValueError("Preflight output already exists with different content")
    path.write_text(json.dumps(scan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"sources": len(sources), "source_bytes": scan["source_bytes"],
                      "region_count": len(regions), "redacted_modules": sorted(redacted_modules),
                      "source_findings_count": len(scan["source_findings"]), "raw_findings_count": len(hits)}))


def git(*args, input=None):
    return subprocess.run(["git", "-C", str(PUBLIC), *args], input=input, capture_output=True,
                          check=True).stdout


def compare_public(sources):
    commit = git("rev-parse", "HEAD").decode().strip()
    origin = git("config", "--get", "remote.origin.url").decode().strip()
    tree = git("ls-tree", "-r", "-z", "HEAD").split(b"\0")
    blobs = {}
    for row in tree:
        if row:
            header, path = row.split(b"\t", 1)
            _, kind, oid = header.split()
            if kind == b"blob":
                blobs[path.decode("utf-8")] = oid.decode("ascii")
    request = [row["public_path"] for row in sources if row["public_path"] in blobs]
    request = list(dict.fromkeys([*request, "LICENSE", "package.json", "VERSION", "packages/cli/script/build.ts"]))
    request = [p for p in request if p in blobs]
    payload = git("cat-file", "--batch", input=("\n".join(blobs[path] for path in request) + "\n").encode("ascii"))
    contents, cursor = {}, 0
    for path in request:
        end = payload.index(b"\n", cursor)
        _, kind, size = payload[cursor:end].split()
        if kind != b"blob":
            raise ValueError("Unexpected public Git object")
        start = end + 1
        contents[path] = payload[start:start + int(size)]
        cursor = start + int(size) + 1
    for row in sources:
        path = row["public_path"]
        if path is None:
            row["comparison"] = {"status": "virtual_build_source"}
        elif path.startswith("node_modules/"):
            row["comparison"] = {"status": "dependency_not_tracked_in_public_git"}
        elif path not in contents:
            row["comparison"] = {"status": "absent_from_public_head"}
        else:
            public_bytes = contents[path]
            exact = row["content"] == public_bytes
            normalized = row["content"].replace(b"\r\n", b"\n") == public_bytes.replace(b"\r\n", b"\n")
            work = PUBLIC.joinpath(*path.split("/"))
            working_hash = sha(work.read_bytes()) if work.is_file() else None
            row["comparison"] = {
                "status": "exact_match" if exact else "line_endings_only" if normalized else "different",
                "public_head_blob": blobs[path], "public_head_sha256": sha(public_bytes),
                "working_sha256": working_hash,
                "working_differs_from_public_head": working_hash != sha(public_bytes),
            }
    if git("rev-parse", "HEAD").decode().strip() != commit:
        raise ValueError("Public HEAD changed during read-only comparison")
    return {"remote": origin, "commit": commit, "comparison_basis": "immutable Git HEAD blobs",
            "working_tree_read_only": True, "git_objects_modified": False,
            "public_license_sha256": sha(contents["LICENSE"]),
            "public_root_version": json.loads(contents["package.json"])["version"],
            "version_file": contents.get("VERSION", b"").decode("utf-8").strip(),
            "counts": dict(collections.Counter(row["comparison"]["status"] for row in sources))}, contents


def recover():
    record, root, nodes, regions, sources, hits, redacted_modules = sources_and_regions()
    # REA exports only the preflight-approved stored regions. This decoder exports
    # decompressed source text and credential-redacted alternatives when needed.
    if not (DEST / "stored").is_dir():
        raise ValueError("Run preflight and REA extract-artifact into engine-sources/stored first")
    public, public_contents = compare_public(sources)
    seen = {}
    for row in sources:
        key = row["recovered_path"].casefold()
        if key in seen and seen[key] != row["source_sha256"]:
            raise ValueError("Case-colliding source paths")
        seen[key] = row["source_sha256"]
    for row in sources:
        body = redact(row.pop("content"), row["credential_findings"])
        row["output_sha256"] = sha(body)
        row["redacted"] = bool(row["credential_findings"])
        write_new(row["recovered_path"], body)
    modules = []
    grouped = collections.defaultdict(list)
    for occurrence in regions:
        grouped[occurrence["format_metadata"]["index"]].append(occurrence)
    with ARTIFACT.open("rb") as stream:
        for index, items in sorted(grouped.items()):
            content_item = next(o for o in items if o["format_metadata"]["region"] == "contents")
            metadata = content_item["format_metadata"]
            module = {"index": index, "source_name": metadata["source_name"],
                      "loader": metadata["loader_name"], "entry_point": metadata["entry_point"],
                      "has_readable_js": metadata["loader_name"] == "js" and content_item["declared_size"] > 0,
                      "has_bytecode": metadata["bytecode_bytes"] > 0,
                      "has_sourcemap": metadata["sourcemap_bytes"] > 0,
                      "source_count": sum(row["module_index"] == index for row in sources),
                      "regions": []}
            for occurrence in items:
                raw = region_bytes(stream, occurrence, nodes)
                region = occurrence["format_metadata"]["region"]
                relative = "stored/" + occurrence["logical_path"]
                output_hash = None
                status = "rea_extracted_hash_verified"
                if index in redacted_modules:
                    if region == "contents":
                        raw = redact(raw, credentials(raw))
                        relative = "redacted-stored/" + occurrence["logical_path"]
                        write_new(relative, raw)
                        output_hash = sha(raw)
                        status = "redacted_content_export"
                    else:
                        relative = None
                        status = "withheld_opaque_region_for_credential_protection"
                else:
                    exported = safe_path(relative)
                    if not exported.is_file() or sha(exported.read_bytes()) != sha(raw):
                        raise ValueError("REA extracted region does not match inventory")
                    output_hash = sha(raw)
                module["regions"].append({"region": region, "artifact_offset": occurrence["source_location"]["offset"],
                                          "size": occurrence["declared_size"],
                                          "artifact_sha256": nodes[occurrence["artifact_id"]]["sha256"],
                                          "recovered_path": relative, "output_sha256": output_hash,
                                          "occurrence_id": occurrence["occurrence_id"], "status": status})
            modules.append(module)
    # Preserve the public license as a separately identified reference; do not
    # pretend it was embedded in the executable or relicense recovered material.
    write_new("licenses/public-source-LICENSE.reference", public_contents["LICENSE"])
    result = {
        "artifact": {"path": str(ARTIFACT), "sha256": EXPECTED_SHA256, "size": ARTIFACT.stat().st_size},
        "method": "stored Bun module regions plus Zstandard source text from serialized Bun sourcemaps",
        "decompilation": False, "target_executed": False, "recovered_scripts_executed": False,
        "vault_modified": False, "public_source_modified": False,
        "inventory_evidence_id": record["evidence_id"],
        "rea_engine_artifact_bundle": str(EVIDENCE.relative_to(ROOT)),
        "bun_metadata": root["format_metadata"],
        "source_map_format_reference": {
            "url": "https://github.com/oven-sh/bun/blob/bun-v1.3.9/src/StandaloneModuleGraph.zig",
            "header": "u32le source_files_count, u32le map_bytes_length",
            "tables": "source name StringPointer[count], Zstandard source body StringPointer[count]; each pointer is u32le offset,length relative to map",
            "mapping_region": "VLQ bytes follow the pointer tables",
        },
        "summary": {"modules": len(modules), "stored_regions": len(regions),
                    "readable_js_modules": sum(row["has_readable_js"] for row in modules),
                    "bytecode_modules": sum(row["has_bytecode"] for row in modules),
                    "sourcemap_modules": sum(row["has_sourcemap"] for row in modules),
                    "sourcemap_texts": len(sources), "sourcemap_text_bytes": sum(row["size"] for row in sources),
                    "application_source_texts": sum(bool(row["public_path"] and row["public_path"].startswith("packages/")) for row in sources),
                    "dependency_source_texts": sum(bool(row["public_path"] and row["public_path"].startswith("node_modules/")) for row in sources),
                    "virtual_source_texts": sum(row["public_path"] is None for row in sources),
                    "redacted_source_texts": sum(row["redacted"] for row in sources)},
        "public_comparison": public, "modules": modules, "sources": sources,
        "credential_region_findings": hits,
        "gaps": [
            "Stored source text does not reconstruct the native Bun runtime, native addons, embedded executable dependencies or WASM from source.",
            "Sources recovered from sourcemaps cover the compiled module graph; unbundled build scripts, tests, manifests and development-only files may be absent.",
            "Bytecode is inventoried and preserved where safe; it was not decoded into source or executed.",
            "Readable bundled JavaScript is generated code; sourcemap source text is stored text, not generated decompiler output.",
            "No clean rebuild or behavior parity has been established; public-source build belongs to the other agent.",
            "Credential scanning uses bounded static patterns, not a proof of absence of every possible secret.",
            "Recovering source text does not grant an open-source license to the executable or all bundled components.",
        ],
    }
    report = ROOT / "analysis/engine-recovery.json"
    report.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"summary": result["summary"], "public_comparison": public,
                      "credential_region_findings": len(hits), "report": str(report)}))


def expand_assets():
    """Expand the indexed Brotli web archive and retain exact named resources."""
    import brotli

    report = ROOT / "analysis/engine-recovery.json"
    result = json.loads(report.read_text(encoding="utf-8"))
    module = next(row for row in result["modules"] if row["index"] == 681)
    region = next(row for row in module["regions"] if row["region"] == "contents")
    archive = safe_path(region["recovered_path"]).read_bytes()
    if sha(archive) != region["artifact_sha256"]:
        raise ValueError("Embedded app archive digest mismatch")
    index_size = struct.unpack_from("<I", archive)[0]
    if not 0 < index_size < 4 * 1024 * 1024:
        raise ValueError("Invalid app archive index length")
    pairs = []

    def unique_index(items):
        names = set()
        for name, value in items:
            if name.casefold() in names:
                raise ValueError("Duplicate app archive path")
            names.add(name.casefold())
            pairs.append((name, value))
        return dict(items)

    index = json.loads(archive[4:4 + index_size], object_pairs_hook=unique_index)
    body_offset = 4 + index_size
    checked, total = [], 0
    compressed_spans = []
    for name, location in index.items():
        target = "web-assets/" + name
        safe_path(target)
        if not isinstance(location, list) or len(location) != 2 or any(type(v) is not int or v < 0 for v in location):
            raise ValueError("Invalid app archive location")
        offset, size = location
        if body_offset + offset + size > len(archive):
            raise ValueError("App archive entry is out of range")
        compressed = archive[body_offset + offset:body_offset + offset + size]
        decoder = brotli.Decompressor()
        chunks, expanded = [], 0
        for start in range(0, size, 65536):
            chunk = decoder.process(compressed[start:start + 65536])
            expanded += len(chunk)
            if expanded > 64 * 1024 * 1024:
                raise ValueError("Oversized Brotli app entry")
            chunks.append(chunk)
        if not decoder.is_finished():
            raise ValueError("Truncated Brotli app entry")
        content = b"".join(chunks)
        total += len(content)
        if total > 512 * 1024 * 1024:
            raise ValueError("Oversized aggregate app archive")
        findings = credentials(content)
        checked.append({"path": target, "size": len(content), "source_sha256": sha(content),
                        "compressed_offset_in_archive": body_offset + offset, "compressed_size": size,
                        "compressed_sha256": sha(compressed), "credential_findings": findings,
                        "content": content})
        compressed_spans.append((offset, offset + size))
    cursor = 0
    for start, end in sorted(compressed_spans):
        if start != cursor:
            raise ValueError("Gapped or overlapping app archive entries")
        cursor = end
    if body_offset + cursor != len(archive):
        raise ValueError("Unconsumed app archive bytes")
    if any(row["credential_findings"] for row in checked):
        # The raw archive would contain the same secrets in compressed form.
        # Do not distribute it; stop before producing decompressed assets.
        raise ValueError("Credential markers in nested app archive; export requires redaction")
    for row in checked:
        content = row.pop("content")
        write_new(row["path"], content)
        row["output_sha256"] = sha(content)
    resources = []
    for module in result["modules"]:
        if module["loader"] == "js":
            continue
        region = next(row for row in module["regions"] if row["region"] == "contents")
        if not region["recovered_path"]:
            continue
        content = safe_path(region["recovered_path"]).read_bytes()
        filename = module["source_name"].removeprefix("B:/~BUN/root/")
        target = "resources/" + filename
        write_new(target, content)
        resources.append({"module_index": module["index"], "path": target,
                          "source_name": module["source_name"], "size": len(content),
                          "sha256": sha(content), "loader": module["loader"],
                          "artifact_offset": region["artifact_offset"],
                          "representation": "native_pe" if content[:2] == b"MZ" else
                                            "wasm" if content[:4] == b"\0asm" else
                                            "indexed_brotli_archive" if module["index"] == 681 else "stored_resource"})
    result["nested_app_archive"] = {
        "module_index": 681, "archive_sha256": sha(archive), "archive_size": len(archive),
        "format": "u32le index JSON length; index[path]=[offset,size]; independently Brotli-compressed bodies",
        "format_basis": "Recovered cli/src/app-archive.ts is byte-identical to public HEAD",
        "entries": len(checked), "decompressed_bytes": total,
        "extensions": dict(collections.Counter(Path(row["path"]).suffix for row in checked)),
        "source_maps": sum(row["path"].endswith(".map") for row in checked),
        "credential_findings": 0, "files": checked,
    }
    result["resources"] = resources
    result["summary"]["web_assets"] = len(checked)
    result["summary"]["web_asset_bytes"] = total
    result["gaps"].append("The nested web archive contains deployed JS/CSS/assets without .map files; its original UI source tree is not recovered from that archive.")
    report.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"web_assets": len(checked), "decompressed_bytes": total,
                      "source_maps": result["nested_app_archive"]["source_maps"],
                      "named_resources": len(resources), "credential_findings": 0}))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["preflight", "recover", "assets"])
    args = parser.parse_args()
    if args.command == "preflight":
        preflight()
    elif args.command == "recover":
        recover()
    else:
        expand_assets()


if __name__ == "__main__":
    main()
