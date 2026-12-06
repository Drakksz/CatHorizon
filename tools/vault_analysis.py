"""Static-only, read-only PE inspection and constrained GMBV5VLT recovery.

Never imports, loads, or executes code from the analyzed artifact.
"""
from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import os
import re
import struct
import zlib
from pathlib import Path, PurePosixPath

SOURCE = Path(r"C:\Users\Drakksz\Desktop\Nova pasta (6)\GambiarraInfinite\GambiarraInfinite.exe")
EXPECTED_SHA256 = "921f0d373b7ddcefd7d4ee5d6da7d339d48e75be36998174368fc0fa90d718d6"
RECOVERY_ROOT = Path(__file__).resolve().parents[1] / "recovered" / "vault"
MAX_UNCOMPRESSED = 768 * 1024 * 1024
# Package-format constant reconstructed from immediate bytes in the native KDF.
# This is not an API key, account password, or authentication credential.
PACKAGE_CONSTANT = bytes.fromhex("60ed88603e5eb7c42c60bde88ff12d3f")
KDF_CONTEXT = b"gambiarra-infinite-v5-vault-kdf-v1"
SECRET_RULES = {
    "private_key": rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----",
    "openai_anthropic_token": rb"\bsk-(?:proj-|svcacct-|ant-)?[A-Za-z0-9_-]{32,}\b",
    "github_token": rb"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b",
    "aws_access_key": rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b",
    "google_api_key": rb"\bAIza[0-9A-Za-z_-]{35}\b",
    "slack_token": rb"\bxox[baprs]-[A-Za-z0-9-]{24,}\b",
    "literal_credential": rb'''(?i)["']?(?:api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password)["']?\s*[:=]\s*["'][A-Za-z0-9_./+=-]{24,}["']''',
}


def validate_relative(name):
    """Reject Windows traversal, ADS, device paths and ambiguous names."""
    if not isinstance(name, str) or not name or "\x00" in name:
        raise ValueError("Invalid entry path")
    normalized = name.replace("\\", "/")
    parts = normalized.split("/")
    reserved = {"CON", "PRN", "AUX", "NUL", "CONIN$", "CONOUT$"}
    reserved.update(prefix + digit for prefix in ("COM", "LPT") for digit in "123456789¹²³")
    if normalized.startswith("/") or any(
        not part or part in (".", "..") or part[-1] in " ."
        or any(ord(char) < 32 or char in '<>:"|?*' for char in part)
        or part.split(".", 1)[0].upper() in reserved for part in parts
    ):
        raise ValueError("Unsafe entry path")
    return PurePosixPath(*parts)


def no_reparse(path):
    for item in [path, *path.parents]:
        if item.exists() or item.is_symlink():
            info = item.lstat()
            if item.is_symlink() or getattr(info, "st_file_attributes", 0) & 0x400:
                raise ValueError("Refusing symlink/reparse-point extraction ancestor")


def write_once(relative, content):
    relative = validate_relative(str(relative))
    destination = RECOVERY_ROOT.joinpath(*relative.parts)
    no_reparse(destination)
    if not destination.resolve().is_relative_to(RECOVERY_ROOT.resolve()):
        raise ValueError("Extraction escaped fixed recovery root")
    destination.parent.mkdir(parents=True, exist_ok=True)
    no_reparse(destination.parent)
    if destination.exists():
        if hashlib.sha256(destination.read_bytes()).digest() != hashlib.sha256(content).digest():
            raise ValueError("Refusing to overwrite different existing recovery file")
        return "existing_verified"
    descriptor = os.open(destination, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, "wb") as output:
        output.write(content)
    if hashlib.sha256(destination.read_bytes()).digest() != hashlib.sha256(content).digest():
        raise ValueError("Recovered file read-back digest mismatch")
    return "written_verified"


def credential_rules(content):
    # Return rule names only. Never log suspected credential bytes or values.
    blocked = []
    for name, pattern in SECRET_RULES.items():
        for match in re.finditer(pattern, content):
            if name == "private_key":
                tail = bytes(content[match.end():match.end() + 8192])
                end = tail.find(b"-----END ")
                # Short paired headers in template literals cannot encode a key.
                if 0 <= end < 64:
                    continue
            if name == "literal_credential":
                value = re.search(rb'''["']([A-Za-z0-9_./+=-]{24,})["']$''', match.group()).group(1)
                if re.fullmatch(rb"(?i)(?:your[_-].*|.*(?:example|placeholder|replace[_-]?me|api[_-]?key[_-]?here).*|[x*_-]{24,})", value):
                    continue
            blocked.append(name)
            break
    return blocked


def reject_duplicate_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate JSON key")
        result[key] = value
    return result


def recover():
    from blake3 import blake3
    from cryptography.hazmat.primitives.ciphers.aead import ChaCha20Poly1305

    data, _ = read_source()
    trailer = data[-92:]
    if trailer[84:] != b"GMBV5VLT":
        raise ValueError("Wrong vault magic")
    size = struct.unpack_from("<Q", trailer)[0]
    offset = len(data) - 92 - size
    if offset != 0x179800 or size < 16:
        raise ValueError("Unexpected ciphertext range")
    nonce, salt, expected_mac = trailer[8:20], trailer[20:52], trailer[52:84]
    ciphertext = memoryview(data)[offset:-92]
    key = blake3(KDF_CONTEXT + PACKAGE_CONSTANT + salt).digest()
    mac = blake3(key=key)
    mac.update(nonce)
    mac.update(salt)
    mac.update(ciphertext)
    if not hmac.compare_digest(mac.digest(), expected_mac):
        raise ValueError("Outer keyed-BLAKE3 MAC mismatch")
    compressed = ChaCha20Poly1305(key).decrypt(nonce, ciphertext, b"")
    decoder = zlib.decompressobj(-15)
    recovered = decoder.decompress(compressed, MAX_UNCOMPRESSED + 1)
    if len(recovered) > MAX_UNCOMPRESSED or decoder.unconsumed_tail or not decoder.eof or decoder.unused_data:
        raise ValueError("Invalid, trailing, truncated or oversized raw DEFLATE stream")
    del compressed
    manifest_size = struct.unpack_from("<I", recovered)[0]
    if not 0 < manifest_size <= 4 * 1024 * 1024 or manifest_size + 4 > len(recovered):
        raise ValueError("Invalid manifest size")
    manifest_bytes = recovered[4:4 + manifest_size]
    if credential_rules(manifest_bytes):
        raise ValueError("Manifest contains credential markers; nothing extracted")
    manifest = json.loads(manifest_bytes, object_pairs_hook=reject_duplicate_keys)
    if set(manifest) != {"version", "build_id", "entries"} or not isinstance(manifest["entries"], list):
        raise ValueError("Unexpected manifest schema")
    if len(manifest["entries"]) > 4096:
        raise ValueError("Too many entries")
    cursor = 4 + manifest_size
    entries, seen = [], {"_vault_manifest.json", "_vault_recovery.json"}
    for entry in manifest["entries"]:
        if set(entry) != {"rel_path", "size", "blake3_hex"}:
            raise ValueError("Unexpected entry schema")
        path = validate_relative(entry["rel_path"])
        if str(path).casefold() in seen:
            raise ValueError("Duplicate/case-colliding entry path")
        seen.add(str(path).casefold())
        if cursor + 8 > len(recovered):
            raise ValueError("Truncated entry length")
        entry_size = struct.unpack_from("<Q", recovered, cursor)[0]
        cursor += 8
        if type(entry["size"]) is not int or entry_size != entry["size"] or cursor + entry_size > len(recovered):
            raise ValueError("Entry length mismatch")
        content = memoryview(recovered)[cursor:cursor + entry_size]
        digest = blake3(content).hexdigest()
        if not isinstance(entry["blake3_hex"], str) or not hmac.compare_digest(digest, entry["blake3_hex"]):
            raise ValueError("Entry BLAKE3 mismatch")
        rules = credential_rules(content)
        if any(part.lower() in {".env", "credentials", "credentials.json", "auth.json"} for part in path.parts):
            rules.append("credential_filename")
        entries.append({"path": str(path), "size": entry_size, "container_offset": cursor,
                        "blake3": digest, "sha256": hashlib.sha256(content).hexdigest(),
                        "credential_rules": rules})
        cursor += entry_size
    if cursor != len(recovered):
        raise ValueError("Unconsumed container bytes")
    # All paths, lengths and hashes are validated before the first write.
    no_reparse(RECOVERY_ROOT)
    for entry in entries:
        start = entry["container_offset"]
        if entry["credential_rules"]:
            entry["status"] = "withheld_credential_markers"
        else:
            write_once(entry["path"], memoryview(recovered)[start:start + entry["size"]])
            entry["status"] = "recovered_hash_verified"
    write_once("_vault_manifest.json", manifest_bytes)
    report = {"source_sha256": EXPECTED_SHA256, "format": "GMBV5VLT",
              "version": manifest["version"], "ciphertext_offset": offset,
              "ciphertext_size": size, "trailer_offset": len(data) - 92,
              "trailer_size": 92, "outer_mac": "keyed BLAKE3 verified",
              "kdf": "BLAKE3(context || package_constant_16 || salt_32)",
              "aead": "ChaCha20-Poly1305, nonce12, empty AAD, tag16 appended",
              "compression": "raw DEFLATE", "container_size": len(recovered),
              "container_sha256": hashlib.sha256(recovered).hexdigest(),
              "manifest_size": manifest_size, "entries": entries,
              "target_execution": False, "license_bypass": False,
              "credential_marker_review": {
                  "opencode-cli.exe": {
                      "short_paired_private_key_template_markers": 4,
                      "template_body_bytes_to_end": [10, 14, 17, 38],
                      "literal_placeholder_markers": 1,
                      "credential_values_logged": False,
                  }
              },
              "credential_scanning": "bounded static marker checks, not a proof of absence"}
    report_bytes = (json.dumps(report, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    write_once("_vault_recovery.json", report_bytes)
    if hashlib.sha256(SOURCE.read_bytes()).hexdigest() != EXPECTED_SHA256:
        raise ValueError("Original changed during recovery")
    print(report_bytes.decode("utf-8"))


def self_test_paths():
    invalid = ["../escape", "a/../../escape", r"C:\escape", r"\\server\share", "/absolute",
               "a:stream", "CON", "a/NUL.txt", "a/COM¹", "a/..", "a//b", "a/./b",
               "a/trailing.", "a/trailing ", "a\x00b", r"..\escape"]
    for name in invalid:
        try:
            validate_relative(name)
        except ValueError:
            continue
        raise AssertionError("Unsafe test path was accepted")
    for name in ["opencode-cli.exe", "deps/tor/geoip6", "deps/impersonate/LICENSE"]:
        validate_relative(name)
    print(json.dumps({"unsafe_paths_rejected": len(invalid), "safe_paths_accepted": 3}))


def read_source():
    import pefile

    data = SOURCE.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    if digest != EXPECTED_SHA256:
        raise ValueError("Source SHA-256 mismatch; refusing changed artifact")
    return data, pefile.PE(data=data, fast_load=False)


def runtime_functions(pe):
    return [(entry.struct.BeginAddress, entry.struct.EndAddress)
            for entry in pe.DIRECTORY_ENTRY_EXCEPTION]


def containing_function(pe, raw):
    rva = pe.get_rva_from_offset(raw)
    matches = [(start, end) for start, end in runtime_functions(pe)
               if start <= rva < end]
    if len(matches) != 1:
        raise ValueError(f"Expected one .pdata function for {raw:#x}: {matches}")
    return matches[0]


def inspect(raw, max_instructions):
    import capstone

    data, pe = read_source()
    start, end = containing_function(pe, raw)
    base = pe.OPTIONAL_HEADER.ImageBase
    offset = pe.get_offset_from_rva(start)
    print(json.dumps({
        "source_sha256": EXPECTED_SHA256,
        "image_base": hex(base),
        "text": [{"raw": hex(s.PointerToRawData), "rva": hex(s.VirtualAddress)}
                 for s in pe.sections if s.Name.rstrip(b"\0") == b".text"],
        "requested_raw": hex(raw),
        "function_rva": [hex(start), hex(end)],
        "function_raw": hex(offset),
        "function_bytes": end - start,
        "file_size": len(data),
        "trailer92_raw": hex(len(data) - 92),
        "trailer92_hex": data[-92:].hex(),
    }))
    md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_64)
    md.detail = True
    for index, instruction in enumerate(md.disasm(data[offset:offset + end-start], base+start)):
        if index >= max_instructions:
            print("[instruction limit]")
            break
        raw_offset = pe.get_offset_from_rva(instruction.address-base)
        print(f"raw={raw_offset:#x} va={instruction.address:#x} {instruction.mnemonic} {instruction.op_str}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["inspect", "recover", "self-test-paths"])
    parser.add_argument("--raw", type=lambda text: int(text, 0), default=0x5BE5B)
    parser.add_argument("--max-instructions", type=int, default=1000)
    args = parser.parse_args()
    if args.command == "inspect":
        inspect(args.raw, args.max_instructions)
    elif args.command == "recover":
        recover()
    else:
        self_test_paths()


if __name__ == "__main__":
    main()
