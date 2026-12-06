"""Original extraction tool; this Python code is not recovered application code.

Recovered files are unchanged byte spans from the identified executable. HTML
and JavaScript spans contain native formatting bytes and are not reconstructed
runtime documents. This tool never executes the target or extracted scripts,
never visits URLs, and does not inspect or extract the opaque vault overlay.
Only recovered/ui/* and analysis/ui.json are written beneath this project.
Run with --verify-only to compare existing outputs without writing anything.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import struct
import zlib


SOURCE_SIZE = 155397534
SOURCE_SHA256 = "921f0d373b7ddcefd7d4ee5d6da7d339d48e75be36998174368fc0fa90d718d6"
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
PROJECT = Path(__file__).resolve().parent.parent
SOURCE = PROJECT.parent / "GambiarraInfinite" / "GambiarraInfinite.exe"
RECOVERED = PROJECT / "recovered" / "ui"
MANIFEST = PROJECT / "analysis" / "ui.json"


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def unique_offset(data: bytes, needle: bytes) -> int:
    offset = data.find(needle)
    require(offset >= 0, f"Missing expected boundary: {needle!r}")
    require(data.find(needle, offset + 1) < 0, f"Ambiguous boundary: {needle!r}")
    return offset


def png_info(data: bytes, offset: int, limit: int) -> tuple[int, dict]:
    require(data[offset:offset + 8] == PNG_SIGNATURE, "Invalid PNG signature")
    position = offset + 8
    chunks = []
    dimensions = None
    while position + 12 <= limit:
        size = struct.unpack_from(">I", data, position)[0]
        end = position + size + 12
        require(end <= limit, "PNG chunk exceeds selected bounds")
        kind = data[position + 4:position + 8]
        payload = data[position + 8:position + 8 + size]
        expected_crc = struct.unpack_from(">I", data, position + 8 + size)[0]
        require(zlib.crc32(kind + payload) & 0xFFFFFFFF == expected_crc,
                "PNG chunk CRC mismatch")
        chunks.append({"type": kind.decode("ascii"), "data_length": size})
        if kind == b"IHDR":
            require(size == 13 and dimensions is None, "Invalid PNG IHDR")
            width, height, depth, color, compression, filtering, interlace = (
                struct.unpack(">IIBBBBB", payload)
            )
            dimensions = {
                "width": width, "height": height, "bit_depth": depth,
                "color_type": color, "compression": compression,
                "filter_method": filtering, "interlace": interlace,
            }
        position = end
        if kind == b"IEND":
            require(size == 0 and dimensions is not None, "Invalid PNG end")
            return position, {
                **dimensions, "chunks": chunks, "all_chunk_crcs_valid": True,
            }
    raise ValueError("PNG has no complete IEND within selected bounds")


def pe_ui_resources(data: bytes) -> list[dict]:
    require(data[:2] == b"MZ", "Not a PE executable")
    pe = struct.unpack_from("<I", data, 0x3C)[0]
    require(data[pe:pe + 4] == b"PE\0\0", "Invalid PE signature")
    section_count = struct.unpack_from("<H", data, pe + 6)[0]
    optional_size = struct.unpack_from("<H", data, pe + 20)[0]
    optional = pe + 24
    magic = struct.unpack_from("<H", data, optional)[0]
    require(magic in (0x10B, 0x20B), "Unsupported PE optional header")
    directory = optional + (112 if magic == 0x20B else 96)
    resource_rva, resource_size = struct.unpack_from("<II", data, directory + 16)
    sections = []
    for index in range(section_count):
        position = optional + optional_size + index * 40
        virtual_size, rva, raw_size, raw_offset = struct.unpack_from(
            "<IIII", data, position + 8
        )
        sections.append((rva, virtual_size, raw_size, raw_offset))

    def file_offset(rva: int, length: int = 1) -> int:
        for base, virtual_size, raw_size, raw_offset in sections:
            delta = rva - base
            if 0 <= delta < max(virtual_size, raw_size):
                require(delta + length <= raw_size, "RVA exceeds stored section")
                result = raw_offset + delta
                require(result + length <= len(data), "RVA exceeds source")
                return result
        raise ValueError(f"Unmapped RVA: {rva:#x}")

    root = file_offset(resource_rva, resource_size)
    boundary = root + resource_size

    def resource_position(relative: int, length: int) -> int:
        position = root + relative
        require(root <= position and position + length <= boundary,
                "Resource directory reference exceeds bounds")
        return position

    def identifier(value: int) -> int | str:
        if not value & 0x80000000:
            return value
        position = resource_position(value & 0x7FFFFFFF, 2)
        size = struct.unpack_from("<H", data, position)[0] * 2
        resource_position(value & 0x7FFFFFFF, size + 2)
        return data[position + 2:position + 2 + size].decode("utf-16le")

    found = []

    def walk(relative: int, path: list, depth: int) -> None:
        require(depth <= 3, "Unexpected resource directory depth")
        position = resource_position(relative, 16)
        named, numbered = struct.unpack_from("<HH", data, position + 12)
        resource_position(relative, 16 + 8 * (named + numbered))
        for index in range(named + numbered):
            name, value = struct.unpack_from("<II", data, position + 16 + index * 8)
            current = path + [identifier(name)]
            if depth == 0 and current[0] not in (3, 14):
                continue
            if value & 0x80000000:
                walk(value & 0x7FFFFFFF, current, depth + 1)
            else:
                entry = resource_position(value, 16)
                rva, length, codepage, reserved = struct.unpack_from("<IIII", data, entry)
                require(len(current) == 3, "Unexpected resource leaf path")
                found.append({
                    "type_id": current[0], "name_id": current[1],
                    "language_id": current[2], "offset": file_offset(rva, length),
                    "length": length, "codepage": codepage,
                })

    walk(0, [], 0)
    return sorted(found, key=lambda item: (item["type_id"], str(item["name_id"]),
                                          item["language_id"]))


def native_site(data: bytes, resource_start: int, resource_end: int,
                preceding: bytes, following: bytes, field: str) -> dict:
    resource = data[resource_start:resource_end]
    start = unique_offset(resource, preceding) + len(preceding)
    end = resource.find(following, start)
    require(end > start, f"Missing native field terminator: {field}")
    raw = resource[start:end]
    return {
        "field_context": field,
        "resource_offset": start,
        "source_offset": resource_start + start,
        "source_offset_hex": hex(resource_start + start),
        "length": len(raw), "bytes_hex": raw.hex(),
        "sha256": sha256(raw),
        "observation": "Non-text bytes present unchanged in the source span.",
        "interpretation": "Candidate native formatting/substitution site; inferred from surrounding literals.",
        "runtime_substitution_value": None,
    }


def build_outputs(data: bytes) -> tuple[list[tuple[Path, bytes]], dict]:
    resources = []
    outputs = []

    def add(filename: str, offset: int, length: int, kind: str, **metadata) -> None:
        payload = data[offset:offset + length]
        require(len(payload) == length, "Truncated selected resource")
        path = RECOVERED / filename
        record = {
            "file": path.relative_to(PROJECT).as_posix(), "kind": kind,
            "source_offset": offset, "source_offset_hex": hex(offset),
            "source_end_exclusive": offset + length,
            "source_end_exclusive_hex": hex(offset + length),
            "length": length, "sha256": sha256(payload),
            "extraction": "Exact contiguous source bytes; no transformation.",
            "contains_native_format_bytes": False,
            "native_substitution_sites": [],
            **metadata,
        }
        resources.append(record)
        outputs.append((path, payload))

    splash_start = unique_offset(data, b'<!DOCTYPE html>\n<html lang="pt-BR">')
    splash_end = data.index(b"</html>", splash_start) + len(b"</html>")
    require(data[splash_end:splash_end + 1] == b"\0", "Unexpected splash end")
    splash_sites = [native_site(
        data, splash_start, splash_end, b'data:image/png;base64,',
        b'" alt="GambiarraInfinite V5"', "splash logo data URI payload",
    )]
    add("splash.template.raw.html", splash_start, splash_end - splash_start,
        "embedded_html_native_template", contains_native_format_bytes=True,
        native_substitution_sites=splash_sites, standalone_runtime_document=False,
        encoding="Contains non-UTF-8 bytes; preserved without decoding.",
        boundary={
            "start_anchor": '<!DOCTYPE html>\\n<html lang="pt-BR">',
            "end_anchor_inclusive": "</html>",
            "excluded_following_nul_offset": splash_end,
            "preceding_three_bytes_hex": data[splash_start - 3:splash_start].hex(),
            "scope": "HTML-shaped payload span, not the complete native formatter object.",
        })

    bridge_start = unique_offset(
        data, b"(function() {\n  if (window.__GAMBIARRA_RUST_INSTALLED__) return;"
    )
    bridge_end_marker = b"  }, true);\n})();"
    bridge_end = data.index(bridge_end_marker, bridge_start) + len(bridge_end_marker)
    require(data[bridge_end:bridge_end + 1] == b"\0", "Unexpected bridge end")
    bridge_sites = [
        native_site(data, bridge_start, bridge_end, b'    version: "',
                    b'",\n', "window.__GAMBIARRA_RUST__.version"),
        native_site(data, bridge_start, bridge_end, b'    shieldHash: "',
                    b'",\n', "window.__GAMBIARRA_RUST__.shieldHash"),
        native_site(data, bridge_start, bridge_end,
                    b'    appVersion: () => Promise.resolve("', b'"),\n',
                    "window.electron.larpcode.appVersion return value"),
    ]
    add("bridge.template.raw.js", bridge_start, bridge_end - bridge_start,
        "embedded_javascript_native_template", contains_native_format_bytes=True,
        native_substitution_sites=bridge_sites, standalone_runtime_document=False,
        encoding="Contains non-UTF-8 and NUL bytes; preserved without decoding.",
        boundary={
            "start_anchor": "(function() {\\n  if (window.__GAMBIARRA_RUST_INSTALLED__) return;",
            "end_anchor_inclusive": "  }, true);\\n})();",
            "excluded_following_nul_offset": bridge_end,
            "preceding_three_bytes_hex": data[bridge_start - 3:bridge_start].hex(),
            "scope": "IIFE-shaped payload span, not the complete native formatter object.",
        })

    logo_start = 0xECB83
    logo_end, info = png_info(data, logo_start, splash_start)
    require((info["width"], info["height"]) == (512, 512), "Unexpected logo dimensions")
    add("logo-512.png", logo_start, logo_end - logo_start, "embedded_png",
        png=info,
        association={
            "status": "inferred",
            "description": "PNG adjacent to splash template; runtime insertion into its logo field was not observed.",
        })

    icon_count = 0
    group_count = 0
    for item in pe_ui_resources(data):
        offset, length = item["offset"], item["length"]
        identity = {key: value for key, value in item.items()
                    if key not in ("offset", "length")}
        if item["type_id"] == 3:
            end, info = png_info(data, offset, offset + length)
            require(end == offset + length, "Icon resource has unexpected trailing bytes")
            name = (f"pe-icon-{item['name_id']}-{info['width']}x{info['height']}"
                    f"-lang-{item['language_id']}.png")
            add(name, offset, length, "pe_rt_icon_png", pe_resource=identity, png=info)
            icon_count += 1
        else:
            payload = data[offset:offset + length]
            reserved, kind, count = struct.unpack_from("<HHH", payload)
            require(reserved == 0 and kind == 1 and length == 6 + count * 14,
                    "Unexpected icon group layout")
            entries = []
            for index in range(count):
                width, height, colors, unused, planes, bits, size, icon_id = (
                    struct.unpack_from("<BBBBHHIH", payload, 6 + index * 14)
                )
                entries.append({
                    "width": width or 256, "height": height or 256,
                    "color_count": colors, "planes": planes, "bits_per_pixel": bits,
                    "image_length": size, "icon_resource_id": icon_id,
                })
            name = f"pe-group-icon-{item['name_id']}-lang-{item['language_id']}.bin"
            add(name, offset, length, "pe_rt_group_icon", pe_resource=identity,
                icon_entries=entries,
                note="Original RT_GROUP_ICON bytes; not a reconstructed ICO container.")
            group_count += 1
    require(icon_count == 7 and group_count == 1, "Unexpected selected UI resource count")

    manifest = {
        "schema_version": 1,
        "source": {
            "path": str(SOURCE), "length": len(data), "sha256": sha256(data),
            "opened_for_reading_only": True,
        },
        "extraction_tool": {
            "file": Path(__file__).resolve().relative_to(PROJECT).as_posix(),
            "sha256": sha256(Path(__file__).read_bytes()),
            "provenance": "Original analysis tool, not recovered target code.",
            "dependencies": "Python standard library only",
        },
        "constraints": {
            "target_executed": False, "extracted_javascript_executed": False,
            "network_requests_made": False, "vault_extracted": False,
            "names_or_identity_replaced": False,
            "native_markers_replaced": False,
        },
        "verification": {
            "method": "Each output is reread and compared byte-for-byte with its exact source slice; SHA-256 and lengths are also checked.",
            "source_identity_checked_before_and_after": True,
            "expected_source_sha256": SOURCE_SHA256,
            "all_resource_outputs_match_source": True,
        },
        "limitations": [
            "HTML and JavaScript are raw native-template payload spans, not captured runtime documents.",
            "Candidate substitution sites retain original binary bytes. No missing value was synthesized.",
            "Native format prefixes are recorded as adjacent bytes, not decoded or included in HTML/JavaScript spans.",
            "The 512px image's runtime association with the splash logo is inferred, not observed.",
            "Main frontend source, fonts, themes, screenshots, and opaque vault content are outside this extraction.",
        ],
        "resource_count": len(resources),
        "resources": resources,
    }
    return outputs, manifest


def check_output_path(path: Path) -> None:
    resolved = path.resolve()
    require(resolved.is_relative_to(PROJECT), f"Output escapes project: {path}")
    allowed = (path == MANIFEST or path.parent == RECOVERED)
    require(allowed, f"Output outside authorized paths: {path}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify-only", action="store_true")
    args = parser.parse_args()
    data = SOURCE.read_bytes()
    require(len(data) == SOURCE_SIZE and sha256(data) == SOURCE_SHA256,
            "Source identity differs from the authorized analyzed artifact")
    outputs, manifest = build_outputs(data)
    manifest_bytes = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    all_outputs = outputs + [(MANIFEST, manifest_bytes)]
    for path, expected in all_outputs:
        check_output_path(path)
        if path.exists():
            require(path.is_file() and path.read_bytes() == expected,
                    f"Existing output differs; refusing to overwrite: {path}")
        else:
            require(not args.verify_only, f"Missing output: {path}")
    if not args.verify_only:
        for path, expected in all_outputs:
            if not path.exists():
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(expected)
    for (path, expected), record in zip(outputs, manifest["resources"]):
        recovered = path.read_bytes()
        offset = record["source_offset"]
        require(recovered == data[offset:offset + record["length"]] == expected,
                f"Byte-for-byte verification failed: {path}")
        require(len(recovered) == record["length"] and sha256(recovered) == record["sha256"],
                f"Digest or length verification failed: {path}")
    require(MANIFEST.read_bytes() == manifest_bytes, "Manifest verification failed")
    current_source = SOURCE.read_bytes()
    require(current_source == data and sha256(current_source) == SOURCE_SHA256,
            "Original source changed during extraction or verification")
    print(json.dumps({
        "mode": "verify-only" if args.verify_only else "extract-and-verify",
        "resource_count": len(outputs), "all_resources_byte_identical": True,
        "original_source_byte_identical": True, "source_sha256": SOURCE_SHA256,
        "manifest": str(MANIFEST),
        "files": [{"file": item["file"], "offset": item["source_offset_hex"],
                   "length": item["length"], "sha256": item["sha256"]}
                  for item in manifest["resources"]],
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
