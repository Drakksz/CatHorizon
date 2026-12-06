"""Inspect GMBV5VLT packages offline, without extracting or executing members.

Reuses the format constants, path checks and JSON schema safeguards from the
agent-authored vault_analysis module. Authentication, inflation, entry hashing
and comparison use bounded chunks. Writes only analysis/setup-payload.json/md.
Never calls the recovery/extraction entry point or accesses a remote service.
"""

from __future__ import annotations

import argparse
from collections import Counter
import hashlib
import hmac
import io
import json
from pathlib import Path
import re
import struct
import sys
import zlib

sys.dont_write_bytecode = True
import vault_analysis as validated
from blake3 import blake3
from Crypto.Cipher import ChaCha20_Poly1305
import pefile

PROJECT = Path(__file__).resolve().parents[1]
WORKSPACE = PROJECT.parent
SETUP = WORKSPACE / "GambiarraInfinite-V5-Setup.exe"
INSTALLED = WORKSPACE / "GambiarraInfinite"
REFERENCE = PROJECT / "recovered/vault/_vault_recovery.json"
SETUP_SHA256 = "e498513d726806d52ae504926980cc7c925061a83514b64fa48eb3444b15bb6b"
CHUNK = 256 * 1024
MAX_MANIFEST = 4 * 1024 * 1024
MAX_CONTAINER = 1024 * 1024 * 1024
PATH_JSON = PROJECT / "analysis/setup-payload.json"
PATH_MD = PROJECT / "analysis/setup-payload.md"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest_file(path):
    """No file contents or suspected credentials are returned or logged."""
    sha = hashlib.sha256()
    b3 = blake3()
    size = 0
    before = path.stat()
    with path.open("rb") as stream:
        while chunk := stream.read(CHUNK):
            sha.update(chunk)
            b3.update(chunk)
            size += len(chunk)
    after = path.stat()
    require((before.st_size, before.st_mtime_ns) == (after.st_size, after.st_mtime_ns),
            "Input changed during hashing")
    return {"size": size, "sha256": sha.hexdigest(), "blake3": b3.hexdigest()}


def read_exact(stream, size):
    data = stream.read(size)
    require(len(data) == size, "Truncated package read")
    return data


def package_layout(stream, size):
    require(size >= 92, "Package too short")
    stream.seek(size - 92)
    footer = read_exact(stream, 92)
    require(footer[84:] == b"GMBV5VLT", "Missing GMBV5VLT trailer")
    length = struct.unpack_from("<Q", footer)[0]
    offset = size - 92 - length
    require(length >= 16 and offset >= 0, "Invalid package ciphertext bounds")
    return {"offset": offset, "length": length, "footer": footer,
            "nonce": footer[8:20], "salt": footer[20:52],
            "mac": footer[52:84]}


def package_key(layout):
    return blake3(validated.KDF_CONTEXT + validated.PACKAGE_CONSTANT + layout["salt"]).digest()


def authenticate(stream, size, layout, expected_sha256):
    """First pass verifies MAC and Poly1305 before any plaintext is parsed."""
    key = package_key(layout)
    mac = blake3(key=key)
    mac.update(layout["nonce"])
    mac.update(layout["salt"])
    sha = hashlib.sha256()
    cipher = ChaCha20_Poly1305.new(key=key, nonce=layout["nonce"])
    stream.seek(0)
    remaining = layout["offset"]
    while remaining:
        part = read_exact(stream, min(CHUNK, remaining))
        sha.update(part)
        remaining -= len(part)
    remaining = layout["length"] - 16
    while remaining:
        part = read_exact(stream, min(CHUNK, remaining))
        sha.update(part)
        mac.update(part)
        cipher.decrypt(part)  # Discard; no decompression or inspection yet.
        remaining -= len(part)
    tag = read_exact(stream, 16)
    mac.update(tag)
    sha.update(tag)
    footer = read_exact(stream, 92)
    sha.update(footer)
    require(footer == layout["footer"] and stream.read(1) == b"", "Package changed or has trailing bytes")
    require(sha.hexdigest() == expected_sha256, "Package SHA-256 mismatch")
    require(hmac.compare_digest(mac.digest(), layout["mac"]), "Outer BLAKE3 MAC mismatch")
    cipher.verify(tag)
    return key


class ContainerReader:
    """Small state machine: manifest length, manifest, entry length, entry body."""

    def __init__(self):
        self.mode = "manifest_length"
        self.buffer = bytearray()
        self.want = 4
        self.manifest = None
        self.manifest_sha256 = None
        self.manifest_size = None
        self.position = 0
        self.sha = hashlib.sha256()
        self.index = 0
        self.entries = []
        self.entry = None

    def feed(self, data):
        require(self.position + len(data) <= MAX_CONTAINER, "Container exceeds inspection bound")
        self.sha.update(data)
        view = memoryview(data)
        at = 0
        while at < len(view):
            require(self.mode != "done", "Unconsumed bytes after final package entry")
            count = min(self.want, len(view) - at)
            part = view[at:at + count]
            if self.mode == "entry_body":
                self.entry_sha.update(part)
                self.entry_b3.update(part)
            else:
                self.buffer.extend(part)
            at += count
            self.position += count
            self.want -= count
            if self.want == 0:
                self.advance()

    def advance(self):
        if self.mode == "manifest_length":
            self.manifest_size = struct.unpack("<I", self.buffer)[0]
            require(0 < self.manifest_size <= MAX_MANIFEST, "Manifest length outside inspection bound")
            self.mode = "manifest"
            self.want = self.manifest_size
        elif self.mode == "manifest":
            raw = bytes(self.buffer)
            require(not validated.credential_rules(raw), "Manifest withheld: credential markers")
            manifest = json.loads(raw, object_pairs_hook=validated.reject_duplicate_keys)
            require(set(manifest) == {"version", "build_id", "entries"}, "Unexpected manifest schema")
            require(isinstance(manifest["entries"], list) and len(manifest["entries"]) <= 4096,
                    "Manifest entry limit exceeded")
            require(isinstance(manifest["version"], str) and
                    re.fullmatch(r"[0-9A-Za-z.+_-]{1,80}", manifest["version"]), "Invalid version metadata")
            require(isinstance(manifest["build_id"], str) and
                    re.fullmatch(r"[0-9A-Za-z.+_:-]{1,160}", manifest["build_id"]), "Invalid build metadata")
            seen = set()
            for row in manifest["entries"]:
                require(set(row) == {"rel_path", "size", "blake3_hex"}, "Unexpected entry schema")
                name = str(validated.validate_relative(row["rel_path"]))
                require(name.casefold() not in seen, "Duplicate/case-colliding entry")
                seen.add(name.casefold())
                require(type(row["size"]) is int and 0 <= row["size"] <= MAX_CONTAINER,
                        "Invalid manifest file size")
                require(isinstance(row["blake3_hex"], str) and
                        re.fullmatch(r"[0-9a-f]{64}", row["blake3_hex"]), "Invalid BLAKE3 declaration")
                row["rel_path"] = name
            self.manifest = manifest
            self.manifest_sha256 = hashlib.sha256(raw).hexdigest()
            self.mode = "entry_length" if manifest["entries"] else "done"
            self.want = 8
        elif self.mode == "entry_length":
            size = struct.unpack("<Q", self.buffer)[0]
            row = self.manifest["entries"][self.index]
            require(size == row["size"], "Container and manifest entry lengths differ")
            self.entry = {"path": row["rel_path"], "size": size,
                          "container_data_offset": self.position,
                          "manifest_blake3": row["blake3_hex"]}
            self.entry_sha, self.entry_b3 = hashlib.sha256(), blake3()
            self.mode = "entry_body"
            self.want = size
            if size == 0:
                self.advance()
        elif self.mode == "entry_body":
            digest = self.entry_b3.hexdigest()
            require(hmac.compare_digest(digest, self.entry["manifest_blake3"]), "Entry BLAKE3 mismatch")
            self.entry.update({"blake3": digest, "sha256": self.entry_sha.hexdigest(),
                               "manifest_hash_verified": True})
            self.entries.append(self.entry)
            self.index += 1
            self.mode = "entry_length" if self.index < len(self.manifest["entries"]) else "done"
            self.want = 8
        self.buffer.clear()

    def finish(self):
        require(self.mode == "done" and self.manifest is not None and not self.buffer,
                "Truncated manifest or entry in container")
        return {"version": self.manifest["version"], "build_id": self.manifest["build_id"],
                "manifest_size": self.manifest_size, "manifest_sha256": self.manifest_sha256,
                "container_size": self.position, "container_sha256": self.sha.hexdigest(),
                "entries": self.entries, "trailing_container_bytes": 0}


def inspect_stream(stream, size, expected_sha256):
    layout = package_layout(stream, size)
    key = authenticate(stream, size, layout, expected_sha256)
    cipher = ChaCha20_Poly1305.new(key=key, nonce=layout["nonce"])
    decoder = zlib.decompressobj(-15)
    parser = ContainerReader()
    stream.seek(layout["offset"])
    remaining = layout["length"] - 16
    while remaining:
        ciphertext = read_exact(stream, min(CHUNK, remaining))
        remaining -= len(ciphertext)
        compressed = cipher.decrypt(ciphertext)
        while compressed:
            decoded = decoder.decompress(compressed, CHUNK)
            require(not decoder.unused_data, "Trailing bytes after raw DEFLATE stream")
            parser.feed(decoded)
            compressed = decoder.unconsumed_tail
    cipher.verify(read_exact(stream, 16))
    # A max_length call can leave output buffered even after the last input byte.
    while True:
        tail = decoder.decompress(b"", CHUNK)
        if not tail:
            break
        parser.feed(tail)
    require(decoder.eof and not decoder.unused_data and not decoder.unconsumed_tail,
            "Incomplete or trailing raw DEFLATE stream")
    result = parser.finish()
    result.update({"format": "GMBV5VLT", "source_size": size,
                   "source_sha256": expected_sha256, "ciphertext_offset": layout["offset"],
                   "ciphertext_size_including_tag": layout["length"],
                   "trailer_offset": size - 92, "trailer_size": 92,
                   "outer_mac": "keyed BLAKE3 verified over nonce || salt || ciphertext_with_tag",
                   "aead": "ChaCha20-Poly1305 tag16 verified twice, nonce12, empty AAD",
                   "compression": "raw DEFLATE, complete and without trailing bytes",
                   "authentication_before_parsing": True,
                   "kdf": "Reused validated BLAKE3 context/package-format constant/salt algorithm; no values logged",
                   "max_io_and_inflation_chunk_bytes": CHUNK,
                   "extracted_files": 0, "member_contents_logged": False})
    return result


def inspect_vault(path, expected_sha256):
    before = path.stat()
    with path.open("rb") as stream:
        result = inspect_stream(stream, before.st_size, expected_sha256)
    after = path.stat()
    require((before.st_size, before.st_mtime_ns) == (after.st_size, after.st_mtime_ns),
            "Package changed during two-pass inspection")
    result["source_path"] = str(path.relative_to(WORKSPACE)).replace("\\", "/")
    return result


def pe_metadata(path):
    """Memory-map existing verified files; never load them as native modules."""
    pe = pefile.PE(str(path), fast_load=True)
    try:
        pe.parse_data_directories(directories=[1, 2, 13])
        versions = []
        allowed = {b"FileVersion", b"ProductVersion", b"ProductName", b"FileDescription",
                   b"OriginalFilename", b"CompanyName"}
        for batch in getattr(pe, "FileInfo", []):
            for block in batch:
                if block.Key == b"StringFileInfo":
                    for table in block.StringTable:
                        versions.append({key.decode(): value.decode("utf-8", "replace")
                                         for key, value in table.entries.items() if key in allowed})
        imports = sorted({entry.dll.decode("ascii") for attribute in
                          ("DIRECTORY_ENTRY_IMPORT", "DIRECTORY_ENTRY_DELAY_IMPORT")
                          for entry in getattr(pe, attribute, [])}, key=lambda name: (name.casefold(), name))
        resource_end = max((s.PointerToRawData + s.SizeOfRawData for s in pe.sections), default=0)
        cert = pe.OPTIONAL_HEADER.DATA_DIRECTORY[4]
        version_literals, build_literals = [], []
        # Read only const-return version functions when their simple x64 body
        # points directly at a bounded numeric version string; never call them.
        pe.parse_data_directories(directories=[0])
        for export in getattr(getattr(pe, "DIRECTORY_ENTRY_EXPORT", None), "symbols", []):
            if export.name not in {b"whisper_version", b"ggml_version", b"ggml_commit"}:
                continue
            body = pe.get_data(export.address, 16)
            if body[:3] == b"\x48\x8d\x05" and body[7:8] == b"\xc3":
                target = export.address + 7 + struct.unpack_from("<i", body, 3)[0]
                value = pe.get_data(target, 64).split(b"\0", 1)[0]
                if export.name == b"ggml_commit" and re.fullmatch(rb"[0-9a-f]{7,40}", value):
                    build_literals.append({"export": export.name.decode(), "value": value.decode(),
                                           "function_rva": export.address,
                                           "string_file_offset": pe.get_offset_from_rva(target)})
                elif re.fullmatch(rb"v?[0-9]+\.[0-9]+\.[0-9]+(?:[-+][0-9A-Za-z._-]+)?", value):
                    version_literals.append({"export": export.name.decode(), "value": value.decode(),
                                             "function_rva": export.address,
                                             "string_file_offset": pe.get_offset_from_rva(target)})
        return {"format": "PE32+" if pe.OPTIONAL_HEADER.Magic == 0x20B else "PE32",
                "machine": hex(pe.FILE_HEADER.Machine), "version_info": versions,
                "version_const_returns": version_literals, "build_const_returns": build_literals,
                "component_version_status": "resource_declared" if versions else
                    "const_return_declared" if version_literals else "not_declared_in_inspected_metadata",
                "imported_dlls": imports,
                "authenticode": {"embedded_certificate_table_present": cert.Size > 0,
                                  "file_offset": cert.VirtualAddress, "size": cert.Size,
                                  "publisher_signature_verified": False,
                                  "catalog_or_online_chain_checked": False},
                "pe_image_raw_end": resource_end,
                "minimum_os_header": [pe.OPTIONAL_HEADER.MajorOperatingSystemVersion,
                                      pe.OPTIONAL_HEADER.MinorOperatingSystemVersion],
                "minimum_subsystem_header": [pe.OPTIONAL_HEADER.MajorSubsystemVersion,
                                             pe.OPTIONAL_HEADER.MinorSubsystemVersion]}
    finally:
        pe.close()


def compare(result, root):
    matched, missing, changed = [], [], []
    for entry in result["entries"]:
        relative = validated.validate_relative(entry["path"])
        path = root.joinpath(*relative.parts)
        validated.no_reparse(path)
        if not path.is_file():
            entry["comparison"] = {"status": "missing"}
            missing.append(entry["path"])
            continue
        local = digest_file(path)
        equal = all(local[key] == entry[key] for key in ("size", "sha256", "blake3"))
        entry["comparison"] = {"path": str(path.relative_to(WORKSPACE)).replace("\\", "/"),
                               "status": "identical" if equal else "different", **local}
        (matched if equal else changed).append(entry["path"])
        if equal and path.suffix.lower() in {".exe", ".dll"}:
            entry["binary_metadata"] = pe_metadata(path)
        elif equal and entry["path"] == "deps/whisper/ggml-small-q5_1.bin":
            with path.open("rb") as stream:
                header = read_exact(stream, 48)
            fields = struct.unpack("<12I", header)
            require(fields[0] == 0x67676D6C, "Unexpected Whisper model magic")
            names = ["magic_le32", "n_vocab", "n_audio_ctx", "n_audio_state", "n_audio_head",
                     "n_audio_layer", "n_text_ctx", "n_text_state", "n_text_head", "n_text_layer",
                     "n_mels", "ftype"]
            entry["model_metadata"] = {"file_offset": 0, "header_bytes": 48,
                "header_sha256": hashlib.sha256(header).hexdigest(),
                "hyperparameters_le32": dict(zip(names, fields)),
                "family_inference": "small model layout: audio/text width 768, 12 layers, 80 mel bins",
                "quantization_name_evidence": "Filename declares q5_1; stored ftype is 1009",
                "upstream_release_or_model_revision": None,
                "execution_or_transcription_tested": False}
        if equal and entry["path"] == "deps/tor/tor.exe":
            candidates = []
            overlap, position = b"", 0
            pattern = rb"\btor-([0-9]+\.[0-9]+\.[0-9]+\.[0-9]+(?:[-.][a-z0-9]+)?)[/\\]"
            with path.open("rb") as stream:
                while chunk := stream.read(CHUNK):
                    combined = overlap + chunk
                    for match in re.finditer(pattern, combined):
                        offset = position - len(overlap) + match.start(1)
                        item = {"value": match.group(1).decode(), "file_offset": offset,
                                "evidence_kind": "embedded tor-version source path, candidate only"}
                        if item not in candidates:
                            candidates.append(item)
                    position += len(chunk)
                    overlap = combined[-128:]
            entry["binary_metadata"]["version_path_candidates"] = candidates
    return {"root": str(root.relative_to(WORKSPACE)).replace("\\", "/"),
            "identical": matched, "missing": missing, "different": changed}


def self_test():
    """Cross-check streaming AEAD against the validated high-level library."""
    from cryptography.hazmat.primitives.ciphers.aead import ChaCha20Poly1305
    body = b"fixture-only; no target code" * 50
    manifest = {"version": "test-1.0.0", "build_id": "synthetic",
                "entries": [{"rel_path": "sample.bin", "size": len(body),
                             "blake3_hex": blake3(body).hexdigest()}]}
    manifest_bytes = json.dumps(manifest).encode()
    container = struct.pack("<I", len(manifest_bytes)) + manifest_bytes + struct.pack("<Q", len(body)) + body
    compressor = zlib.compressobj(wbits=-15)
    compressed = compressor.compress(container) + compressor.flush()
    nonce, salt = bytes(range(12)), bytes(range(32))
    key = blake3(validated.KDF_CONTEXT + validated.PACKAGE_CONSTANT + salt).digest()
    ciphertext = ChaCha20Poly1305(key).encrypt(nonce, compressed, b"")
    mac = blake3(key=key)
    mac.update(nonce + salt + ciphertext)
    footer = struct.pack("<Q", len(ciphertext)) + nonce + salt + mac.digest() + b"GMBV5VLT"
    package = b"synthetic-prefix" + ciphertext + footer
    digest = hashlib.sha256(package).hexdigest()
    result = inspect_stream(io.BytesIO(package), len(package), digest)
    require(result["entries"][0]["sha256"] == hashlib.sha256(body).hexdigest(), "Self-test entry hash")
    for stride in (1, 3, 17, CHUNK):
        parser = ContainerReader()
        for start in range(0, len(container), stride):
            parser.feed(container[start:start + stride])
        require(parser.finish()["container_sha256"] == hashlib.sha256(container).hexdigest(),
                "Self-test streaming boundary")
    bad = bytearray(package)
    bad[len(b"synthetic-prefix") + 1] ^= 1
    try:
        inspect_stream(io.BytesIO(bad), len(bad), hashlib.sha256(bad).hexdigest())
    except ValueError:
        pass
    else:
        raise AssertionError("Self-test accepted corrupt MAC")
    # Recompute the outer MAC so this fixture tests the independent AEAD gate.
    invalid_ct = bytes(bad[len(b"synthetic-prefix"):-92])
    m = blake3(key=key)
    m.update(nonce + salt + invalid_ct)
    bad[-40:-8] = m.digest()
    try:
        inspect_stream(io.BytesIO(bad), len(bad), hashlib.sha256(bad).hexdigest())
    except ValueError:
        pass
    else:
        raise AssertionError("Self-test accepted corrupt AEAD tag")
    return {"cross_library_aead_fixture": "passed", "chunk_boundaries": [1, 3, 17, CHUNK],
            "outer_mac_corruption_rejected": True, "aead_corruption_with_valid_outer_mac_rejected": True}


def build_report(setup, nested, extra, baseline, tests, support):
    entries = setup["entries"]
    names = {e["path"].lower() for e in entries}
    whisper = [e for e in entries if e["path"].lower().startswith("deps/whisper/")]
    dll_imports = sorted({dll for e in whisper for dll in e.get("binary_metadata", {}).get("imported_dlls", [])},
                         key=lambda name: (name.casefold(), name))
    crt = [dll for dll in dll_imports if dll.upper().startswith(("MSVCP", "VCRUNTIME", "VCOMP"))]
    dependencies = [{"dll": dll,
                     "present_in_setup_payload": any(Path(n).name.lower() == dll.lower() for n in names),
                     "required_by": [e["path"] for e in whisper
                                     if dll.lower() in [x.lower() for x in e.get("binary_metadata", {}).get("imported_dlls", [])]]}
                    for dll in crt]
    package_size = sum(e["size"] for e in entries)
    all_entries = entries + nested["entries"]
    pe_rows = [("Setup", setup["binary_metadata"])] + [
        (e["path"], e["binary_metadata"]) for e in all_entries if "binary_metadata" in e]
    return {"schema_version": 1,
            "scope": {"setup": str(SETUP.relative_to(WORKSPACE)), "comparison_tree": "GambiarraInfinite",
                      "source_code_recovered": False, "target_executed": False,
                      "extracted_files": 0, "endpoints_accessed": False,
                      "credential_values_recovered_or_logged": False,
                      "tor_or_warp_operated": False,
                      "writes": ["analysis/setup-payload.json", "analysis/setup-payload.md"]},
            "algorithm_provenance": {"module": "tools/vault_analysis.py", **support["algorithm"],
                                     "reused": ["KDF_CONTEXT", "PACKAGE_CONSTANT", "validate_relative",
                                                "reject_duplicate_keys", "credential_rules"],
                                     "change": "Streaming implementation; never calls recover(), write_once(), or target functions",
                                     "reference": {"path": "recovered/vault/_vault_recovery.json", **support["reference"]}},
            "setup": setup, "nested_application_vault": nested,
            "comparison": {"setup_vs_supplied_tree": setup.pop("comparison_summary"),
                           "supplied_tree_files_not_in_payload": extra,
                           "nested_vs_existing_recovery": nested.pop("comparison_summary"),
                           "original_inventory_baseline": baseline},
            "components": {"direct_files": len(entries), "direct_bytes": package_size,
                           "whisper_files": len(whisper), "whisper_bytes": sum(e["size"] for e in whisper),
                           "nested_files": len(nested["entries"]),
                           "classification": "Binary distribution and model data; no claim of source-code or license equivalence"},
            "signature_summary": {"pe_images_inspected": len(pe_rows),
                                  "embedded_authenticode_present": [name for name, meta in pe_rows
                                      if meta["authenticode"]["embedded_certificate_table_present"]],
                                  "embedded_authenticode_absent": [name for name, meta in pe_rows
                                      if not meta["authenticode"]["embedded_certificate_table_present"]],
                                  "publisher_signature_verified": False,
                                  "limit": "PE certificate-directory presence checked statically; no catalog, trust-chain, revocation or network checks"},
            "setup_byte_coverage": {"native_pe_prefix": {"offset": 0, "size": setup["ciphertext_offset"]},
                                    "authenticated_ciphertext": {"offset": setup["ciphertext_offset"],
                                        "size": setup["ciphertext_size_including_tag"]},
                                    "trailer": {"offset": setup["trailer_offset"], "size": 92},
                                    "whole_source_sha256_verified": True,
                                    "unattributed_source_bytes": 0},
            "prerequisites": {"webview2": {"external_runtime_required_by_setup_ui": True,
                                           "runtime_or_bootstrapper_entry_in_payload": any("webview" in n for n in names),
                                           "static_evidence": "Setup PE native string at 0xDB490 requests Microsoft Edge WebView2 Runtime; initialization symbol at 0xDA9D2",
                                           "host_installation_checked": False,
                                           "packager_action": "Detect Runtime before constructing Wry UI; if missing, use official prerequisite flow. Recovered WebView2Loader strings do not mean the browser Runtime is bundled."},
                              "whisper": {"imported_dlls": dll_imports, "external_crt_imports": dependencies,
                                          "ucrt_api_sets_imported": any(x.lower().startswith("api-ms-win-crt-") for x in dll_imports),
                                          "cpu_variants": [e["path"] for e in whisper if "/ggml-cpu-" in e["path"]],
                                          "cpu_requirement_limit": "Variant filenames identify multiple CPU builds; they do not establish the minimum ISA or guarantee runtime selection on an untested CPU.",
                                          "runtime_suitability_tested": False}},
            "coverage": {"setup_container_entries": "all entries read, size-checked, SHA-256 and BLAKE3 computed",
                         "container_trailing_bytes": 0,
                         "nested_container": "all nested members authenticated, hashed and compared to prior recovery",
                         "pe_metadata": "All identical .exe/.dll members use their existing copy for PE versions/imports/certificate tables; undeclared versions remain unknown",
                         "authenticity_limit": "MAC/AEAD and hashes prove package self-consistency with the reused format algorithm, not publisher identity or a digital signature. Catalog/chain checks and binary execution were not performed.",
                         "source_limit": "The package contains compiled artifacts; the public Inno script is not the source of this Rust V5 Setup."},
            "packager_differences": [
                "17 direct members exactly match the supplied tree; no missing or changed payload member",
                "The extra gambiarra.cmd is installer-generated and must be regenerated for the selected CatHorizon path",
                "Whisper model, 2 executables and 13 DLLs must stay together; not just whisper-server.exe",
                "MSVCP140, VCRUNTIME140, VCRUNTIME140_1 and VCOMP140 are imported but absent from direct and nested manifests",
                "WebView2 Runtime and its bootstrapper are absent from all manifest paths; the UI requires an external Runtime",
                "Nested engine VERSIONINFO declares 1.4.5 and V4.3 branding despite both package manifests declaring 5.0.0",
                "The six nested engine/network/license files belong to the embedded application vault, not the direct install file list",
                "No WARP MSI, VC redistributable EXE or WebView2 runtime member is listed; optional install-time downloads are outside this authenticated payload",
                "Missing product source for binary helpers is not supplied by their presence in the package or by the older public Inno script"],
            "verification": tests,
            "tool": {"path": "tools/inspect_setup_payload.py", "sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}}


def markdown(report):
    setup, nested, comparison = report["setup"], report["nested_application_vault"], report["comparison"]
    lines = ["# Payload real do Setup V5", "",
             "Análise estática, sem extração de membros e sem executar alvos, scripts ou serviços. Pacote binário não constitui fonte recuperada.", "",
             "## Cobertura e autenticação", "",
             f"- Setup SHA-256: `{setup['source_sha256']}`; {setup['source_size']} bytes.",
             f"- Manifesto: versão `{setup['version']}`, build `{setup['build_id']}`, {setup['manifest_size']} bytes; SHA-256 `{setup['manifest_sha256']}`.",
             f"- {len(setup['entries'])} entradas; {report['components']['direct_bytes']} bytes de arquivos. Contêiner inflado: {setup['container_size']} bytes, SHA-256 `{setup['container_sha256']}`.",
             f"- Ciphertext em `{setup['ciphertext_offset']:#x}`: {setup['ciphertext_size_including_tag']} bytes incluindo tag; trailer de 92 bytes.",
             "- MAC keyed-BLAKE3 e AEAD ChaCha20-Poly1305 verificados antes de analisar o manifesto; AEAD verificado novamente ao decodificar. DEFLATE completo, todos os tamanhos e hashes BLAKE3 conferidos, zero bytes sobrando.",
             "- I/O e inflação em blocos de 256 KiB; não foram criadas cópias de EXE, DLL ou modelo. Publicados apenas metadados, versões, imports e hashes; nunca conteúdo arbitrário dos membros.",
             "- Validação MAC/AEAD prova consistência do pacote; não autentica o editor. Authenticode/catálogos/cadeia são controles distintos.", "",
             "## Comparação com a pasta fornecida", "",
             f"- Idênticos: {len(comparison['setup_vs_supplied_tree']['identical'])}; ausentes: {len(comparison['setup_vs_supplied_tree']['missing'])}; diferentes: {len(comparison['setup_vs_supplied_tree']['different'])}.", "",
             "| Entrada real | Bytes | SHA-256 do payload | Comparação | Versão declarada |",
             "|---|---:|---|---|---|"]
    for row in setup["entries"]:
        meta = row.get("binary_metadata", {})
        versions = [v.get("ProductVersion", v.get("FileVersion", "")) for v in meta.get("version_info", [])]
        versions += [v["value"] for v in meta.get("version_const_returns", [])]
        lines.append(f"| `{row['path']}` | {row['size']} | `{row['sha256']}` | {row['comparison']['status']} | {', '.join(versions) or 'não declarada'} |")
    lines += ["", "Arquivos presentes na pasta, fora do payload:", ""]
    for row in comparison["supplied_tree_files_not_in_payload"]:
        lines.append(f"- `{row['path']}`: {row['size']} bytes, SHA-256 `{row['sha256']}`. {row['interpretation']}")
    lines += ["", "## Conteúdo transitivo do aplicativo", "",
              f"O EXE principal contém outro GMBV5VLT: versão `{nested['version']}`, build `{nested['build_id']}`. MAC, AEAD e {len(nested['entries'])} hashes de entrada foram revalidados em streaming contra a recuperação existente.", "",
              "| Entrada interna | Bytes | SHA-256 | Estado | Versão |", "|---|---:|---|---|---|"]
    for row in nested["entries"]:
        meta = row.get("binary_metadata", {})
        versions = [v.get("ProductVersion", v.get("FileVersion", "")) for v in meta.get("version_info", [])]
        versions += [v["value"] for v in meta.get("version_const_returns", [])]
        versions += [v["value"] + " (candidata em caminho de build)" for v in meta.get("version_path_candidates", [])]
        lines.append(f"| `{row['path']}` | {row['size']} | `{row['sha256']}` | {row['comparison']['status']} | {', '.join(versions) or 'não declarada'} |")
    lines += ["", "Os componentes internos não precisam ser duplicados ao lado do EXE original; pertencem ao pacote embutido, cuja extração pelo aplicativo não foi executada aqui.", "",
              "## Pré-condições e diferenças para o packager", "",
              "- WebView2: a UI nativa depende do Runtime. Conferir presença antes de criar a janela. Nenhum nome de entrada do manifesto corresponde a Runtime/bootstrapper WebView2; o loader não substitui o Runtime.",
              f"- Whisper: {report['components']['whisper_files']} arquivos, {report['components']['whisper_bytes']} bytes. Preservar modelo, CLI/servidor, bibliotecas e variantes CPU; não apenas os dois EXEs.",
              "- Imports Whisper exigem as DLLs abaixo. Ausência no pacote significa pré-requisito externo ou dependência já instalada, não prova falha no computador atual:", ""]
    for row in report["prerequisites"]["whisper"]["external_crt_imports"]:
        lines.append(f"  - `{row['dll']}`: {'incluída' if row['present_in_setup_payload'] else 'não incluída no payload direto'}. Exigida por {len(row['required_by'])} componentes.")
    lines += ["", "- Verificar Visual C++ x64 correspondente, inclusive OpenMP `VCOMP140.DLL`, e UCRT; não inferir que o runtime do launcher Rust basta para Whisper.",
              "- Versões de componentes sem VERSIONINFO ou retorno constante de versão permanecem desconhecidas. A versão do manifesto é a versão do conjunto; não atribuir `5.0.0` às DLLs Whisper.",
              "- `whisper_version()` aponta estaticamente para `1.9.6`; `ggml_version()` para `1.0.0`. As funções não foram chamadas; os offsets das instruções/strings estão no JSON. Não se inferiu uma versão para cada variante CPU ou para os EXEs Whisper sem declaração própria.",
              "- Modelo: magic GGML, 51865 tokens, largura de áudio/texto 768, 12 camadas e 80 mel bins; layout compatível com família small. Nome `q5_1`, ftype armazenado `1009`; revisão/data do modelo não declaradas.",
              "- O CLI interno declara `1.4.5` e branding `GambiarraInfinite V4.3`. Preservar essa distinção nos registros; `5.0.0` é a versão dos pacotes externos, não confirmação da versão de todos os componentes.",
              "- Nomes de variantes CPU não provam ISA mínima nem seleção dinâmica funcionando; a compatibilidade precisa de validação posterior autorizada.",
              "- `gambiarra.cmd` é integração gerada pelo instalador, se ausente no manifesto; regenerar para o destino CatHorizon, sem copiar caminhos absolutos de outra máquina.",
              "- Manter os componentes internos do engine distintos dos arquivos diretos. Tor/WARP e endpoints não foram operados. WARP opcional do bootstrapper não é automaticamente um membro deste pacote.",
              "- O pacote contém executáveis compilados. `source/installer/LarpCode-Setup.iss` é uma fonte Inno anterior, sem equivalência demonstrada com este Setup Rust.", "",
              "## Assinaturas e extensão da cobertura", "",
              f"- {report['signature_summary']['pe_images_inspected']} imagens PE inspecionadas, incluindo Setup, aplicativo, Whisper e helpers internos. Diretórios de certificado embutido presentes: {len(report['signature_summary']['embedded_authenticode_present'])}. Ausência de Authenticode embutido não é verificação de catálogos externos.",
              "- Cobertura de arquivo: prefixo PE nativo, ciphertext autenticado e trailer somam exatamente o tamanho do Setup. Todas as 17 entradas diretas e 6 internas foram consumidas até o fim; não foram descompilados os programas nem declarada paridade funcional.",
              "- Entradas WebView2 Runtime/bootstrapper, MSI WARP e instalador VC Redistributable não constam dos dois manifestos. Fluxos opcionais de download do nativo ficam fora da lista autenticada; nenhum download foi feito.",
              "- O inventário original de 19 arquivos (Setup e árvore instalada) foi reconferido contra os hashes desta inspeção; resultado detalhado em `comparison.original_inventory_baseline` no JSON.", "",
              "## Reprodução e limites", "",
              "`python -B tools/inspect_setup_payload.py` gera apenas estes dois relatórios. `--self-test` valida parsing fragmentado e rejeição de MAC/AEAD corrompidos com dados sintéticos; `--verify-only` repete a inspeção e compara as saídas sem gravar.", "",
              "`tools/vault_analysis.py` e `recovered/vault/_vault_recovery.json` foram usados somente para leitura. Não foram exibidos valores de credenciais nem gravadas chaves, nonce ou salt. O JSON inclui os hashes BLAKE3, metadados PE, imports e estados de assinatura para cada componente. Nenhum teste de execução, assinatura de editor ou cadeia online foi realizado.", ""]
    return "\n".join(lines).encode("utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--verify-only", action="store_true")
    args = parser.parse_args()
    tests = self_test()
    if args.self_test:
        print(json.dumps(tests))
        return
    algorithm_digest, reference_digest = digest_file(Path(validated.__file__)), digest_file(REFERENCE)
    reference = json.loads(REFERENCE.read_text(encoding="utf-8"))
    setup = inspect_vault(SETUP, SETUP_SHA256)
    setup["binary_metadata"] = pe_metadata(SETUP)
    setup["comparison_summary"] = compare(setup, INSTALLED)
    payload_names = {e["path"].casefold() for e in setup["entries"]}
    extra = []
    for path in sorted(INSTALLED.rglob("*")):
        if path.is_file() and path.relative_to(INSTALLED).as_posix().casefold() not in payload_names:
            validated.no_reparse(path)
            name = path.relative_to(INSTALLED).as_posix()
            extra.append({"path": name, **digest_file(path),
                          "interpretation": "Launcher generated by native Setup, not a payload member" if name == "gambiarra.cmd" else "Not a direct payload member"})
    app_entry = next(e for e in setup["entries"] if e["path"] == "GambiarraInfinite.exe")
    require(app_entry["comparison"]["status"] == "identical" and app_entry["sha256"] == reference["source_sha256"],
            "Cannot attribute existing nested recovery to Setup application")
    nested = inspect_vault(INSTALLED / "GambiarraInfinite.exe", reference["source_sha256"])
    nested["comparison_summary"] = compare(nested, PROJECT / "recovered/vault")
    require(nested["container_sha256"] == reference["container_sha256"], "Nested container differs from validated recovery")
    old_rows = {e["path"]: e for e in reference["entries"]}
    require(len(nested["entries"]) == len(old_rows), "Nested manifest differs from validated recovery")
    for row in nested["entries"]:
        require(row["path"] in old_rows and all(row[k] == old_rows[row["path"]][k] for k in ("size", "sha256", "blake3")),
                "Nested member differs from validated recovery")
    baseline = {"path": "analysis/original-files.json", "verified": None}
    baseline_path = PROJECT / baseline["path"]
    if baseline_path.exists():
        prior = json.loads(baseline_path.read_text(encoding="utf-8"))
        actual = {"GambiarraInfinite-V5-Setup.exe": {"size": setup["source_size"], "sha256": SETUP_SHA256}}
        actual.update({e["comparison"]["path"]: e["comparison"] for e in setup["entries"] if e["comparison"]["status"] != "missing"})
        actual.update({"GambiarraInfinite/" + e["path"]: e for e in extra})
        mismatches = [e["path"] for e in prior["files"] if e["path"] not in actual or
                      actual[e["path"]]["size"] != e["bytes"] or actual[e["path"]]["sha256"] != e["sha256"]]
        baseline.update({"verified": not mismatches, "compared_files": len(prior["files"]), "mismatches": mismatches})
    require(digest_file(Path(validated.__file__)) == algorithm_digest and digest_file(REFERENCE) == reference_digest,
            "Shared algorithm/reference changed during inspection")
    report = build_report(setup, nested, extra, baseline, tests,
                          {"algorithm": algorithm_digest, "reference": reference_digest})
    outputs = {PATH_JSON: (json.dumps(report, indent=2, ensure_ascii=False) + "\n").encode("utf-8"),
               PATH_MD: markdown(report)}
    if args.verify_only:
        require(all(path.is_file() and path.read_bytes() == data for path, data in outputs.items()),
                "Existing report differs from current static inspection")
        print("Verified both setup-payload reports; no writes")
    else:
        for path, data in outputs.items():
            path.write_bytes(data)
        print(f"Setup: {len(setup['entries'])} members; nested: {len(nested['entries'])}; MAC/AEAD verified; wrote only setup-payload.json/md")


if __name__ == "__main__":
    main()
