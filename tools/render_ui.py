"""Render the recovered splash as HTML; this Python file is original tooling.

This is not code recovered from the target and never executes the target, HTML,
or JavaScript. It verifies the immutable extraction manifest, executable,
template and real PNG; then makes only the logged branding and image-byte-span
substitutions. It writes only native/desktop/ui/splash.html and
analysis/ui-transformations.json. Existing differing outputs are never
overwritten. Run with --verify-only for a no-write reproducibility check.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
from pathlib import Path


PROJECT = Path(__file__).resolve().parent.parent
RECOVERY_MANIFEST = PROJECT / "analysis" / "ui.json"
TRANSFORMATION_MANIFEST = PROJECT / "analysis" / "ui-transformations.json"
OUTPUT_HTML = PROJECT / "native" / "desktop" / "ui" / "splash.html"
BRAND_SOURCE = b"GambiarraInfinite"
BRAND_TARGET = b"CatHorizon"
LOGO_MARKER = bytes.fromhex("c080f215")
SOURCE_SHA256 = "921f0d373b7ddcefd7d4ee5d6da7d339d48e75be36998174368fc0fa90d718d6"
EXPECTED_SPLASH_BRAND_OFFSETS = [0x92, 0xB9A, 0xBDC, 0x1F1B]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def hash_file(path: Path) -> tuple[int, str]:
    digest = hashlib.sha256()
    length = 0
    with path.open("rb") as stream:
        while chunk := stream.read(1024 * 1024):
            length += len(chunk)
            digest.update(chunk)
    return length, digest.hexdigest()


def allowed_output(path: Path) -> None:
    resolved = path.resolve()
    require(resolved.is_relative_to(PROJECT.resolve()), f"Output escaped CatHorizon: {path}")
    require(path in (OUTPUT_HTML, TRANSFORMATION_MANIFEST),
            f"Output is not authorized: {path}")


def get_resource(manifest: dict, relative: str) -> dict:
    records = [record for record in manifest["resources"]
               if record["file"] == relative]
    require(len(records) == 1, f"Expected exactly one resource record: {relative}")
    return records[0]


def read_verified_resource(manifest: dict, relative: str) -> tuple[dict, bytes]:
    record = get_resource(manifest, relative)
    path = PROJECT / Path(relative)
    require(path.resolve().is_relative_to(PROJECT.resolve()), "Resource path escapes project")
    data = path.read_bytes()
    require(len(data) == record["length"], f"Recovered resource length mismatch: {relative}")
    require(sha256(data) == record["sha256"], f"Recovered resource SHA-256 mismatch: {relative}")
    return record, data


def transform(recovery: dict, recovered_tool_path: Path) -> tuple[bytes, dict]:
    require(recovery["source"]["sha256"] == SOURCE_SHA256,
            "Extraction manifest identifies a different source")
    source = Path(recovery["source"]["path"]).resolve()
    expected_source = (PROJECT.parent / "GambiarraInfinite" / "GambiarraInfinite.exe").resolve()
    require(source == expected_source, f"Unexpected source path: {source}")
    source_length, source_hash = hash_file(source)
    require(source_length == recovery["source"]["length"] and source_hash == SOURCE_SHA256,
            "Original executable identity mismatch")
    require(recovery["constraints"]["vault_extracted"] is False,
            "This task must not use vault-extracted resources")

    splash_record, splash = read_verified_resource(
        recovery, "recovered/ui/splash.template.raw.html"
    )
    _, logo = read_verified_resource(recovery, "recovered/ui/logo-512.png")
    require(splash_record["kind"] == "embedded_html_native_template",
            "Unexpected splash resource type")
    logo_record = get_resource(recovery, "recovered/ui/logo-512.png")
    require(logo_record["png"]["width"] == 512 and logo_record["png"]["height"] == 512,
            "Logo asset is not the recorded 512x512 PNG")
    require(logo_record["association"]["status"] == "inferred",
            "The 512px PNG-to-splash association was not recorded as inferred")

    brand_offsets = []
    cursor = 0
    while True:
        offset = splash.find(BRAND_SOURCE, cursor)
        if offset < 0:
            break
        brand_offsets.append(offset)
        cursor = offset + len(BRAND_SOURCE)
    require(brand_offsets == EXPECTED_SPLASH_BRAND_OFFSETS,
            f"Splash name occurrences differ from recorded positions: {brand_offsets}")
    rendered = splash
    for offset in reversed(brand_offsets):
        rendered = rendered[:offset] + BRAND_TARGET + rendered[offset + len(BRAND_SOURCE):]

    sites = splash_record["native_substitution_sites"]
    require(len(sites) == 1, "Expected the one manifest-recorded native logo site")
    site = sites[0]
    marker_offset = site["resource_offset"]
    marker_length = site["length"]
    marker = bytes.fromhex(site["bytes_hex"])
    require(marker == LOGO_MARKER and marker_length == len(LOGO_MARKER),
            "Logo bytes differ from the measured native marker")
    require(splash_record["source_offset"] + marker_offset == site["source_offset"],
            "Logo marker source offset does not match the manifest")
    require(sha256(marker) == site["sha256"], "Logo marker digest does not match the manifest")

    source_uri_prefix = b'data:image/png;base64,'
    source_uri_suffix = b'" alt="GambiarraInfinite V5" />'
    require(splash[marker_offset - len(source_uri_prefix):marker_offset] == source_uri_prefix,
            "Original logo-data anchor mismatch")
    require(splash[marker_offset + marker_length:
                   marker_offset + marker_length + len(source_uri_suffix)] == source_uri_suffix,
            "Original logo-data closing anchor mismatch")

    uri_anchor = source_uri_prefix + marker + b'" alt="CatHorizon V5" />'
    require(rendered.count(uri_anchor) == 1, "Transformed logo site is missing or ambiguous")
    output_site = rendered.index(uri_anchor) + len(source_uri_prefix)
    encoded_logo = base64.b64encode(logo)
    rendered = (rendered[:output_site] + encoded_logo +
                rendered[output_site + len(marker):])
    require(rendered.count(encoded_logo) == 1, "Embedded PNG base64 is missing or ambiguous")
    require(b"GambiarraInfinite" not in rendered, "Original brand remains in splash output")
    require(b"CatHorizon" in rendered, "Requested brand missing from splash output")
    try:
        rendered.decode("utf-8", errors="strict")
    except UnicodeDecodeError as error:
        raise ValueError(f"Rendered HTML is not UTF-8: {error}") from error

    source_search_end = splash_record["source_end_exclusive"]
    source_bytes = source.read_bytes()
    require(source_bytes[splash_record["source_offset"]:source_search_end] == splash,
            "Extracted splash no longer matches the original executable span")
    release_string_offset = 0xEB3D0
    require(source_bytes[release_string_offset:release_string_offset + 5] == b"5.0.0",
            "Previously observed 5.0.0 diagnostic literal moved or changed")
    bridge_record, bridge = read_verified_resource(
        recovery, "recovered/ui/bridge.template.raw.js"
    )
    require(bridge_record["contains_native_format_bytes"] is True,
            "Bridge's native-template status differs from the extraction manifest")
    bridge_sites = bridge_record["native_substitution_sites"]
    for bridge_site in bridge_sites:
        start = bridge_site["resource_offset"]
        field = bridge[start:start + bridge_site["length"]]
        require(bridge_site["source_offset"] == bridge_record["source_offset"] + start,
                "Bridge native field source range mismatch")
        require(field.hex() == bridge_site["bytes_hex"] and
                sha256(field) == bridge_site["sha256"],
                "Bridge native field differs from recovered bytes")
    require(b"5.0.0" not in bridge, "Unexpected literal 5.0.0 inside recovered bridge")

    rendered_hash = sha256(rendered)
    transformation_manifest = {
        "schema_version": 1,
        "status": "splash rendered; bridge deliberately omitted",
        "tool": {
            "file": recovered_tool_path.relative_to(PROJECT).as_posix(),
            "sha256": sha256(recovered_tool_path.read_bytes()),
            "provenance": "Original deterministic transformation tool, not target source or recovered code.",
            "execution": "Python script itself only; target and extracted HTML/JavaScript were not executed.",
        },
        "source": {
            "file": str(source), "length": source_length,
            "sha256": source_hash,
            "original_file_modified": False,
        },
        "input_manifest": {
            "file": "analysis/ui.json",
            "sha256": sha256(RECOVERY_MANIFEST.read_bytes()),
        },
        "inputs": {
            "splash": {
                "file": splash_record["file"], "source_offset": splash_record["source_offset_hex"],
                "length": len(splash), "sha256": sha256(splash),
                "read_only": True,
            },
            "logo": {
                "file": logo_record["file"], "source_offset": logo_record["source_offset_hex"],
                "length": len(logo), "sha256": sha256(logo),
                "dimensions": [512, 512], "read_only": True,
                "runtime_splash_association": "inferred; PNG is adjacent to the splash template",
            },
        },
        "output": {
            "file": OUTPUT_HTML.relative_to(PROJECT).as_posix(),
            "length": len(rendered), "sha256": rendered_hash,
            "encoding": "UTF-8; no BOM",
            "logo_data_uri": {
                "output_relative_offset": output_site,
                "png_base64_length": len(encoded_logo),
                "decoded_png_sha256": sha256(logo),
                "decoded_png_equals_recovered_asset": True,
            },
        },
        "transformations": [
            {
                "operation": "replace_exact_visible_brand_text",
                "from": BRAND_SOURCE.decode("ascii"), "to": BRAND_TARGET.decode("ascii"),
                "occurrences": [
                    {"input_relative_offset": offset, "context": context}
                    for offset, context in zip(brand_offsets, [
                        "HTML document title", "logo image alt text (V5 suffix preserved)",
                        "visible splash title text", "animated title target",
                    ])
                ],
                "other_source_bytes_changed": False,
            },
            {
                "operation": "replace_manifest_bounded_native_logo_bytes_with_real_png_data",
                "source_marker_hex": site["bytes_hex"],
                "source_marker_sha256": site["sha256"],
                "source_marker_length": marker_length,
                "source_resource_offset": hex(marker_offset),
                "source_executable_offset": site["source_offset_hex"],
                "source_context": "data:image/png;base64, [exact four-byte native field] \" alt=\"GambiarraInfinite V5\" />",
                "output_relative_offset": output_site,
                "replacement": "Base64 of recovered/ui/logo-512.png, independently verified against its manifest SHA-256.",
                "no other_non_text_bytes_repaired_or_removed": True,
            },
        ],
        "bridge": {
            "output_created": False,
            "raw_file": bridge_record["file"],
            "raw_sha256": bridge_record["sha256"],
            "native_fields_retained_unmodified": [
                {
                    "field": item["field_context"],
                    "source_offset": item["source_offset_hex"],
                    "length": item["length"], "raw_hex": item["bytes_hex"],
                    "runtime_value": None,
                }
                for item in bridge_sites
            ],
            "version_literal_observed": {
                "text": "5.0.0", "source_offset": hex(release_string_offset),
                "context": "Native WebView2 runtime initialization-error string.",
                "proves_js_metadata_value": False,
            },
            "reason_omitted": [
                "Recovered bridge contains non-UTF-8 native fields in its version, shieldHash, and appVersion expressions.",
                "The observed 5.0.0 literal is in a separate runtime error string; no evidence binds it to either bridge version expression.",
                "The actual shield hash, formatter encoding/field widths, and CatHorizon backend injection contract are unverified.",
                "Replacing or removing these bytes, assigning null defaults, or inventing an injection ABI would exceed the proven transformation boundary.",
            ],
            "raw_recovered_bridge_modified": False,
        },
        "verification": {
            "source_executable_sha256_rechecked": True,
            "resource_lengths_and_sha256_checked": True,
            "logo_png_integrity_checked_against_recovery_manifest": True,
            "native_marker_offsets_bytes_and_sha256_checked": True,
            "branding_occurrence_offsets_checked": True,
            "output_matches_deterministic_transform_byte_for_byte": True,
            "original_executable_and_recovered_files_modified": False,
            "target_or_original_app_executed": False,
            "javascript_executed": False,
            "network_or_extracted_endpoints_accessed": False,
            "vault_or_installer_touched": False,
        },
        "limitations": [
            "This reconstructs only the embedded splash, not the absent main-frontend source or other screens.",
            "The exact runtime value of the embedded 512x512 image's native logo substitution was not observed; using the adjacent verified PNG is an explicit inference from the requested reconstruction.",
            "No runnable bridge is delivered; version/hash values and backend injection ABI remain unknown.",
            "The document is statically reconstructed, not validated by executing it in a browser.",
        ],
    }
    return rendered, transformation_manifest


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify-only", action="store_true")
    args = parser.parse_args()
    recovery = json.loads(RECOVERY_MANIFEST.read_text(encoding="utf-8"))
    rendered, details = transform(recovery, Path(__file__).resolve())
    manifest_bytes = (json.dumps(details, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    planned = [(OUTPUT_HTML, rendered), (TRANSFORMATION_MANIFEST, manifest_bytes)]
    for path, expected in planned:
        allowed_output(path)
        if path.exists():
            require(path.is_file() and path.read_bytes() == expected,
                    f"Refusing to overwrite differing output: {path}")
        else:
            require(not args.verify_only, f"Output missing: {path}")
    if not args.verify_only:
        for path, expected in planned:
            if not path.exists():
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(expected)
    for path, expected in planned:
        actual = path.read_bytes()
        require(actual == expected, f"Output byte verification failed: {path}")
        require(sha256(actual) == sha256(expected), f"Output SHA-256 verification failed: {path}")
    require(hash_file(Path(recovery["source"]["path"])) ==
            (recovery["source"]["length"], SOURCE_SHA256),
            "Original executable changed during rendering/verification")
    print(json.dumps({
        "mode": "verify-only" if args.verify_only else "render-and-verify",
        "files": [
            {"path": path.relative_to(PROJECT).as_posix(), "length": len(expected),
             "sha256": sha256(expected), "byte_identical": True}
            for path, expected in planned
        ],
        "bridge_created": False,
        "original_executable_and_recovered_resources_modified": False,
        "target_and_javascript_executed": False,
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
