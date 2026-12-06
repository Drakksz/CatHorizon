"""Recover verified UI resources from the GambiarraInfinite V5 PE installer.

This original Python tool only reads the known installer and writes the exact
resources, an unmodified recovered template span, reproducible provenance
records, and a derived HTML template in CatHorizon/native/installer/ui. It does
not execute the installer or extracted code, access network resources, alter
the supplied source, or decode the authenticated opaque payload. Use
--verify-only to compare files without writing any of them.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import struct
import xml.etree.ElementTree as ET
import zlib

PROJECT = Path(__file__).resolve().parent.parent
SOURCE = PROJECT.parent / "GambiarraInfinite-V5-Setup.exe"
SOURCE_SHA256 = "e498513d726806d52ae504926980cc7c925061a83514b64fa48eb3444b15bb6b"
SOURCE_SIZE = 345_701_668
RECOVERED = PROJECT / "recovered" / "installer"
NATIVE_UI = PROJECT / "native" / "installer" / "ui"
ANALYSIS = PROJECT / "analysis"
JSON_OUT = ANALYSIS / "installer.json"
REPORT_OUT = ANALYSIS / "installer.md"

HTML_START = 0xF7DEC
HTML_END = 0xFD666
LOGO_OFFSET = 0xDCDFB
ICO_SIZES = (16, 24, 32, 48, 64, 128, 256)
MANIFEST_TEXT = (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
    '<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0" '
    'xmlns:asmv3="urn:schemas-microsoft-com:asm.v3" >\n'
    ' <asmv3:application>\n'
    '  <asmv3:windowsSettings xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">\n'
    '   <longPathAware>true</longPathAware>\n'
    '  </asmv3:windowsSettings>\n'
    ' </asmv3:application>\n'
    ' <trustInfo xmlns="urn:schemas-microsoft-com:asm.v2">\n'
    '  <security>\n'
    '   <requestedPrivileges>\n'
    '    <requestedExecutionLevel level="asInvoker" uiAccess="false"/>\n'
    '   </requestedPrivileges>\n'
    '  </security>\n'
    ' </trustInfo>\n'
    '</assembly>\n'
)


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def require(ok: bool, message: str) -> None:
    if not ok:
        raise ValueError(message)


def chunk_image(data: bytes, start: int, boundary: int) -> tuple[int, dict]:
    require(data[start:start + 8] == b"\x89PNG\r\n\x1a\n", "Invalid PNG header")
    pos = start + 8
    info: dict = {}
    while pos + 12 <= boundary:
        length = struct.unpack_from(">I", data, pos)[0]
        end = pos + length + 12
        require(end <= boundary, "PNG chunk overruns its bounded source")
        kind = data[pos + 4:pos + 8]
        payload = data[pos + 8:pos + 8 + length]
        expected_crc = struct.unpack_from(">I", data, pos + 8 + length)[0]
        require((zlib.crc32(kind + payload) & 0xFFFFFFFF) == expected_crc,
                "PNG chunk CRC mismatch")
        if kind == b"IHDR":
            require(length == 13 and not info, "Invalid or duplicate IHDR")
            width, height, depth, color, comp, filt, interlace = struct.unpack(
                ">IIBBBBB", payload
            )
            info = {
                "width": width, "height": height, "bit_depth": depth,
                "color_type": color, "compression": comp,
                "filter_method": filt, "interlace": interlace,
            }
        pos = end
        if kind == b"IEND":
            require(length == 0 and info, "Invalid PNG IEND")
            return pos, info
    raise ValueError("PNG is missing an in-bounds IEND")


def parse_pe_resources(data: bytes) -> tuple[list[dict], dict, dict]:
    require(data[:2] == b"MZ", "Installer has no DOS/PE signature")
    pe = struct.unpack_from("<I", data, 0x3C)[0]
    require(data[pe:pe + 4] == b"PE\0\0", "Invalid PE signature")
    section_count = struct.unpack_from("<H", data, pe + 6)[0]
    timestamp = struct.unpack_from("<I", data, pe + 8)[0]
    optional_size = struct.unpack_from("<H", data, pe + 20)[0]
    optional = pe + 24
    magic = struct.unpack_from("<H", data, optional)[0]
    require(magic in (0x10B, 0x20B), "Unsupported PE optional header")
    image_base = struct.unpack_from("<I" if magic == 0x10B else "<Q", data,
                                    optional + (28 if magic == 0x10B else 24))[0]
    directory_start = optional + (96 if magic == 0x10B else 112)
    resource_rva, resource_size = struct.unpack_from("<II", data, directory_start + 16)
    security_offset, security_size = struct.unpack_from("<II", data, directory_start + 32)
    sections = []
    for i in range(section_count):
        at = optional + optional_size + i * 40
        name = data[at:at + 8].split(b"\0", 1)[0].decode("ascii", "replace")
        virtual_size, rva, raw_size, raw_offset = struct.unpack_from("<IIII", data, at + 8)
        sections.append({"name": name, "rva": rva, "virtual_size": virtual_size,
                         "raw_size": raw_size, "raw_offset": raw_offset})

    def file_offset(rva: int, size: int = 1) -> int:
        for section in sections:
            delta = rva - section["rva"]
            if 0 <= delta and delta + size <= section["raw_size"]:
                result = section["raw_offset"] + delta
                require(result + size <= len(data), "Mapped resource exceeds input")
                return result
        raise ValueError(f"Resource RVA {rva:#x} is not backed by PE data")

    root = file_offset(resource_rva, resource_size)
    limit = root + resource_size

    def relative(offset: int, size: int) -> int:
        pos = root + offset
        require(root <= pos and pos + size <= limit, "PE resource reference out of bounds")
        return pos

    def ident(value: int) -> int | str:
        if not value & 0x80000000:
            return value
        pos = relative(value & 0x7FFFFFFF, 2)
        count = struct.unpack_from("<H", data, pos)[0]
        raw = relative((value & 0x7FFFFFFF) + 2, count * 2)
        return data[raw:raw + count * 2].decode("utf-16le")

    entries: list[dict] = []
    payloads: dict[tuple[int, int, int], bytes] = {}

    def walk(rel: int, parts: tuple, depth: int) -> None:
        require(depth <= 3, "Unexpected PE resource tree depth")
        pos = relative(rel, 16)
        named, ids = struct.unpack_from("<HH", data, pos + 12)
        for index in range(named + ids):
            at = relative(rel + 16 + index * 8, 8)
            raw_id, target = struct.unpack_from("<II", data, at)
            key = parts + (ident(raw_id),)
            if target & 0x80000000:
                walk(target & 0x7FFFFFFF, key, depth + 1)
                continue
            require(len(key) == 3, "Unexpected PE resource path")
            descriptor = relative(target, 16)
            rva, size, codepage, _ = struct.unpack_from("<IIII", data, descriptor)
            source_off = file_offset(rva, size)
            blob = data[source_off:source_off + size]
            key3 = (key[0], key[1], key[2])
            entries.append({"path": list(key), "rva": rva, "file_offset": source_off,
                            "size": size, "codepage": codepage,
                            "sha256": sha256(blob)})
            payloads[key3] = blob

    require(resource_rva != 0 and resource_size > 0, "Missing PE resources")
    walk(0, (), 0)
    metadata = {
        "pe_offset": pe, "pe_machine": hex(struct.unpack_from("<H", data, pe + 4)[0]),
        "pe_timestamp_unix": timestamp, "pe32_plus": magic == 0x20B,
        "image_base": hex(image_base), "sections": sections,
        "overlay_offset": max((s["raw_offset"] + s["raw_size"] for s in sections), default=0),
        "security_directory_offset": security_offset,
        "security_directory_size": security_size,
        "manifest": {"resource_type": 24, "resource_id": 1, "language": 1033,
                     "file_offset": next(e["file_offset"] for e in entries
                                           if e["path"] == [24, 1, 1033]),
                     "size": len(payloads[(24, 1, 1033)])},
    }
    return entries, payloads, metadata


def describe_template(data: bytes, raw_html: bytes, resources: list[dict]) -> tuple[dict, dict]:
    html_start = raw_html.find(b"<!DOCTYPE html>")
    require(html_start == 0, "Template start marker is not at requested PE offset")
    html_end = raw_html.find(b"</html>")
    require(html_end >= 0, "Template closing marker missing")
    html_end += len(b"</html>")
    require(data[HTML_START + html_end:HTML_START + html_end + 1] == b"\0",
            "Template end boundary changed")
    template = raw_html[:html_end]
    logo_start = data.find(b"\x89PNG\r\n\x1a\n", 0, 0x16BC00)
    logo_end, logo_info = chunk_image(data, logo_start, 0x16BC00)
    logo = data[logo_start:logo_end]
    require(logo_start == LOGO_OFFSET and logo_info["width"] == 512
            and logo_info["height"] == 512, "Installer logo identity changed")

    # These are source-file positions, before any expansion changes a length.
    # Each descriptor also includes the length prefix for the next literal.
    slots = [
        (0xFAA7D, b"\xc0\x80\x53\x02", 0, "logo_base64", 595),
        (0xFACD4, b"\xc8\x00\x00\x80\x65\x07", 0, "logo_base64", 1893),
        (0xFB43F, b"\xc0\x02", 1, "install_dir_html_attribute", 2),
        (0xFB443, b"\xc8\x01\x00\x80\x45\x04", 1, "install_dir_html_text", 1093),
        (0xFB88E, b"\xc0\x80\xd4\x1d", 2, "install_dir_json", 7636),
    ]
    require(data[HTML_START - 3:HTML_START] == b"\x80\x91\x2c",
            "Initial Rust literal-length prefix changed")
    require(slots[0][0] - HTML_START == 11409,
            "Initial Rust literal length changed")
    logo_base64 = base64.b64encode(logo)
    replacement_values = {
        "logo_base64": logo_base64,
        "install_dir_html_attribute": b"%INSTALL_DIR%",
        "install_dir_html_text": b"%INSTALL_DIR%",
        "install_dir_json": json.dumps("%INSTALL_DIR%").encode("utf-8"),
    }
    pieces = []
    literal_records = []
    substitution_records = []
    cursor = HTML_START
    for index, (offset, marker, argument, name, next_length) in enumerate(slots):
        require(data[offset:offset + len(marker)] == marker,
                f"Rust formatter descriptor changed at {offset:#x}")
        literal = data[cursor:offset]
        literal.decode("utf-8", errors="strict")
        pieces.append(literal)
        literal_records.append({"file_offset": cursor, "size": len(literal),
                                "sha256": sha256(literal)})
        replacement = replacement_values[name]
        pieces.append(replacement)
        next_offset = slots[index + 1][0] if index + 1 < len(slots) else HTML_END
        require(next_offset - offset - len(marker) == next_length,
                "Next literal length disagrees with native format stream")
        substitution_records.append({
            "name": name, "argument_index": argument,
            "raw_relative_offsets": [offset - HTML_START],
            "raw_file_offsets": [offset], "raw_file_offset_hex": hex(offset),
            "before_hex": marker.hex(), "before_sha256": sha256(marker),
            "after_size": len(replacement), "after_sha256": sha256(replacement),
            "after_value": ("base64 of unchanged recovered/installer/logo.png"
                            if name == "logo_base64" else replacement.decode("utf-8")),
            "next_literal_size": next_length,
            "evidence": ("Native argument 0: PNG bytes at 0xDCDFB, length 0x1AFDB, "
                         "base64 encoding call at RVA 0x24180."
                         if argument == 0 else
                         "Native argument 1: chained replacements for &, <, >, double quote "
                         "at RVA 0x2430A-0x243E9; used for title and text."
                         if argument == 1 else
                         "Native argument 2: quoted JSON string serializer called at RVA "
                         "0x244A9; serializer at RVA 0x339E0 writes quotes and escapes."),
        })
        cursor = offset + len(marker)
    literal = data[cursor:HTML_END]
    literal.decode("utf-8", errors="strict")
    pieces.append(literal)
    literal_records.append({"file_offset": cursor, "size": len(literal),
                            "sha256": sha256(literal)})
    result = b"".join(pieces)
    require(result.decode("utf-8") and result.endswith(b"</html>"),
            "Transformed HTML is not complete valid UTF-8 ending at the raw closing tag")
    require(b"GambiarraInfinite" in result, "Expected product strings absent")
    visible_rename = []
    visible_spans = [
        (b"<title>GambiarraInfinite V5</title>", b"<title>CatHorizon V5</title>"),
        (b"<span>GambiarraInfinite V5</span>", b"<span>CatHorizon V5</span>"),
        (b'alt="GambiarraInfinite V5"', b'alt="CatHorizon V5"'),
        (b'<div class="hero-title">GambiarraInfinite</div>',
         b'<div class="hero-title">CatHorizon</div>'),
        (b">Abrir GambiarraInfinite</button>", b">Abrir CatHorizon</button>"),
        (b">Abrir rapidamente digitando gambiarra</span>",
         b">Abrir rapidamente digitando cathorizon</span>"),
    ]
    for before, after in visible_spans:
        require(template.count(before) == 1 and result.count(before) == 1,
                f"Visible product span is missing or ambiguous: {before!r}")
        original_offset = HTML_START + template.index(before)
        result = result.replace(before, after, 1)
        visible_rename.append({"before": before.decode("utf-8"),
                               "after": after.decode("utf-8"), "count": 1,
                               "raw_file_offset": original_offset,
                               "scope": "visible HTML title, text, or image alt attribute"})
    result.decode("utf-8")

    def block(document: bytes, opening: bytes, closing: bytes) -> bytes:
        begin = document.index(opening) + len(opening)
        return document[begin:document.index(closing, begin)]

    require(block(result, b"<style>", b"</style>") ==
            block(template, b"<style>", b"</style>"), "Recovered CSS changed")
    expected_script = block(template, b"<script>", b"</script>").replace(
        b"\xc0\x80\xd4\x1d", replacement_values["install_dir_json"], 1)
    require(block(result, b"<script>", b"</script>") == expected_script,
            "JavaScript changed beyond the confirmed native path initializer")
    require(not re.search(rb"[\x00-\x08\x0b\x0c\x0e-\x1f]", result),
            "Unresolved native formatting/control bytes in derived HTML")

    def collect_png_images() -> list[dict]:
        found = []
        cursor = 0
        while True:
            pos = data.find(b"\x89PNG\r\n\x1a\n", cursor, 0x16BC00)
            if pos < 0:
                break
            end, info = chunk_image(data, pos, 0x16BC00)
            record = {"file_offset": pos, "size": end - pos, "sha256": sha256(data[pos:end]),
                      **info, "resource_entry": None}
            match = next((e for e in resources if e["file_offset"] == pos
                          and e["size"] == end - pos), None)
            if match:
                record["resource_entry"] = match["path"]
            found.append(record)
            cursor = end
        return found

    template_info = {
        "start_file_offset": HTML_START, "end_file_offset_exclusive": HTML_START + html_end,
        "file_size": html_end, "raw_file_sha256": sha256(template),
        "raw_template_output": "recovered/installer/template.raw.bin",
        "format_stream_output": "recovered/installer/template.format.bin",
        "format_stream_file_offset": HTML_START - 3,
        "format_stream_size": HTML_END - HTML_START + 4,
        "literal_segments": literal_records,
        "html_wrapper_reconstructed_from_unique_markers": True,
        "wrapper_known_limitation": "The recovered substring is embedded inside Rust formatter metadata; raw bytes preserve formatting placeholders and are intentionally not presented as usable HTML.",
    }
    transformation_info = {
        "output": "native/installer/ui/index.html",
        "rendering_claim": "All native HTML literal segments are preserved except six scoped product-text replacements. CSS is byte-identical; JavaScript differs only in the recovered path initializer. No visual execution or parity claim.",
        "substitutions": substitution_records,
        "product_rename": visible_rename,
        "version": {"before": "V5", "after": "V5", "scope": "Version token remains unchanged; recovered VersionInfo is 5.0.0."},
        "preserved_controls": [
            {"id": "optNet", "label": "Conexão otimizada", "default_checked": True,
             "behavior": "kept visible in original options state; value supplies install_warp, connect_warp, and enable_tor_auto"},
            {"id": "optDesktop", "label": "Atalhos no Windows", "default_checked": True,
             "behavior": "value supplies desktop_shortcut"},
            {"id": "optPath", "label": "Comando no Terminal", "default_checked": True,
             "behavior": "value supplies add_path"},
        ],
        "options_panel_transition": "Original behavior preserved: optNet is visible and checked in options; starting installation replaces the complete options panel with progress. No feature or checkbox is removed or selectively hidden.",
        "checks": {"css_byte_identical": True,
                   "javascript_identical_except_path_initializer": True,
                   "unresolved_formatter_segments": [],
                   "target_or_extracted_scripts_executed": False},
        "install_destination": {"source": "CatHorizon V5 installer selectedInstallDir Rust formatting placeholder; standalone original HTML default unavailable.",
                                 "output": "%INSTALL_DIR% runtime placeholder",
                                 "evidence": "installed path displayed by JS __onDirPicked; startInstall submits selectedInstallDir in install_dir; native code initializes selected path and accepts pick_dir.",
                                 "integration": "Main resolves %LOCALAPPDATA%\\Programs\\CatHorizon and fills the runtime token before loading the page.",
                                 "escaping": "First replace the complete JavaScript literal \"%INSTALL_DIR%\" with JSON serialization of the resolved path; then replace the remaining HTML tokens with &, <, >, double quote escaped in that order.",
                                 "limitations": "The HTML does not resolve environment variables; it requires the host-provided install path."},
        "product_ui_rename": "Only the six listed visible HTML/title/alt spans were renamed; no IPC identifiers were renamed.",
        "source_object_bytes_sha256": sha256(template),
        "derived_html_sha256": sha256(result),
        "derived_html_size": len(result),
    }
    return ({"raw": template, "logo": logo, "derived": result,
              "images": collect_png_images()},
            {"template": template_info, "transformation": transformation_info})


def contract(raw: bytes) -> dict:
    start = raw.find(b"startInstall() {")
    require(start >= 0, "Install command builder not found")
    serialized = raw[start:raw.find(b"\n    }", start)]
    fields = re.findall(rb"^\s*(cmd|install_warp|connect_warp|enable_tor_auto|desktop_shortcut|add_path|install_dir):\s*([^,}\n]+)", serialized, re.M)
    require([(k.decode(), v.decode().strip()) for k, v in fields] == [
        ("cmd", '"install"'), ("install_warp", "netOn"), ("connect_warp", "netOn"),
        ("enable_tor_auto", "netOn"),
        ("desktop_shortcut", 'document.getElementById("optDesktop").checked'),
        ("add_path", 'document.getElementById("optPath").checked'),
        ("install_dir", "selectedInstallDir"),
    ], "Install JSON contract changed")
    plain_messages = re.findall(rb"window\.ipc\.postMessage\('([^']+)'\)", raw)
    require(set(plain_messages) == {b"drag", b"minimize", b"close", b"pick_dir", b"launch"},
            "Plain-string IPC message set changed")
    callback_names = re.findall(rb"window\.(__on\w+)\s*=", raw)
    require(set(callback_names) == {b"__onDirPicked", b"__onProgress", b"__onDone", b"__onError"},
            "Native-to-UI callback set changed")
    return {
        "evidence": "Exact sender strings and callback definitions in recovered template.raw.bin; native initialization bridge at file offset 0xDC510, extracted as ipc_bridge.js.",
        "source_anchors": {
            needle.decode("ascii"): {"raw_file_offset": HTML_START + raw.index(needle),
                                     "raw_file_offset_hex": hex(HTML_START + raw.index(needle))}
            for needle in [b"function startInstall()", b"window.__onDirPicked =",
                           b"window.__onProgress =", b"window.__onDone =", b"window.__onError ="]
        },
        "transport": {"sender": "window.ipc.postMessage(string)",
                      "bridge": "Object.defineProperty(window, 'ipc', { value: Object.freeze({ postMessage: s=> window.chrome.webview.postMessage(s) }) });",
                      "initialization": "Host injects the extracted bridge before the page scripts; index.html deliberately has no simulated host or success handler."},
        "ui_to_native_ipc": [
            {"message": "drag", "trigger": "mousedown on title bar unless event target is a button", "arguments": "none"},
            {"message": "minimize", "trigger": "minimize button", "arguments": "none"},
            {"message": "close", "trigger": "close button; cancel button; successful completion replaces cancel label with Fechar", "arguments": "none"},
            {"message": "pick_dir", "trigger": "Alterar destination folder", "arguments": "none"},
            {"message": "launch", "trigger": "post-install open-app button", "arguments": "none"},
            {"message": "JSON", "trigger": "install button; serialized schema below", "arguments": {
                "cmd": {"type": "string", "value": "install"},
                "install_warp": {"type": "boolean", "source": "optNet.checked"},
                "connect_warp": {"type": "boolean", "source": "optNet.checked"},
                "enable_tor_auto": {"type": "boolean", "source": "optNet.checked"},
                "desktop_shortcut": {"type": "boolean", "source": "optDesktop.checked"},
                "add_path": {"type": "boolean", "source": "optPath.checked"},
                "install_dir": {"type": "string", "source": "selectedInstallDir; initialized by native before UI load; updated by __onDirPicked"},
            }},
        ],
        "native_to_ui_callbacks": [
            {"callback": "window.__onDirPicked(newPath)", "semantics": "non-empty path updates displayed destination and selectedInstallDir; null/empty ignored"},
            {"callback": "window.__onProgress(pct, msg)", "semantics": "display percent and progress text"},
            {"callback": "window.__onDone()", "semantics": "completion state; show launch button"},
            {"callback": "window.__onError(err)", "semantics": "display Erro: + err; re-enable cancel and install"},
        ],
        "limitations": [
            "Recovered web document does not identify the native implementation of drag, close, path picker, launch, or install commands.",
            "Native callback payload types, percentage bounds, message ordering, cancellation semantics, error taxonomy, validation rules and filesystem effects are not fully recoverable from this UI template.",
            "The WebView2 IPC transport evidence is native WebView2 API use plus the recovered window.chrome.webview.postMessage bridge; no target execution was performed.",
        ],
        "caller_confirmed_backend_scope": {
            "path": "native/installer/src",
            "responsible_agent": "agent8 ses_db3fea718ffeT9vdmHHvYleqBf",
            "preserved_optional_fields": ["install_warp", "connect_warp", "enable_tor_auto"],
            "msi_execution_gate": "Validate the MSI Authenticode signature before execution.",
            "verification_status": "Caller-directed integration for separate backend work; no backend implementation or verification performed by this UI recovery task.",
        },
    }


def render_report(manifest: dict) -> bytes:
    source = manifest["source"]
    pe = manifest["pe"]
    transform = manifest["transformation"]
    behavior = manifest["installation_behavior_static_evidence"]
    lines = [
        "# Recuperação estática do instalador CatHorizon",
        "",
        "## Procedência",
        "",
        f"- Entrada: `{source['path']}`; {source['size']} bytes.",
        f"- SHA-256: `{source['sha256']}`.",
        "- Executável e scripts extraídos não foram executados; endpoints não foram acessados.",
        "- Original não foi alterado. O payload opaco não foi extraído nem descriptografado.",
        "- `source/installer/LarpCode-Setup.iss` é fonte pública Inno de um instalador anterior. Não é fonte nem prova de equivalência do instalador V5 Rust.",
        "",
        "## Identificação",
        "",
        f"- PE x64: máquina `{pe['pe_machine']}`, base `{pe['image_base']}`, overlay em `{pe['overlay_offset']:#x}`.",
        "- Evidências de Rust, Tao 0.31.1, Wry 0.48.1 e WebView2; UI local em HTML/CSS/JavaScript dentro de janela nativa.",
        "- Recursos Inno/Nullsoft não identificados. Texto `NSIS` no overlay não identifica o instalador.",
        "- Assinatura Authenticode embutida: não constatada (diretório Security PE vazio).",
        "",
        "## Recursos recuperados",
        "",
        f"- Template bruto: `recovered/installer/template.raw.bin`, começa no PE `0x{HTML_START:x}` e termina logo após `</html>` em `0x{HTML_END:x}`; preserva bytes de formatação Rust.",
        f"- SHA-256 bruto: `{transform['source_object_bytes_sha256']}`.",
        "- Logo PNG 512×512 RGBA: extraído de `0xDCDFB`; PNG intacto. Ícones 16, 24, 32, 48, 64, 128 e 256 px e manifesto XML extraídos dos recursos PE.",
        "- Manifesto: `asInvoker`, `longPathAware=true`; sem versão mínima de Windows declarada.",
        "- `recovered/installer/manifest.xml` guarda os bytes exatos do recurso XML. Sete `icon-<px>.png` guardam cada recurso RT_ICON sem conversão.",
        "- `icon-group.bin` e `version-info.bin` preservam os recursos PE originais. `installer.ico` é remontado do grupo e dos sete PNGs originais; só o cabeçalho e os offsets ICO são gerados.",
        "- `template.format.bin` preserva também os três bytes de prefixo e o terminador do formato nativo. `ipc_bridge.js` preserva os 122 bytes reais da ponte WebView2; nenhum script foi executado.",
        "",
        "## HTML CatHorizon e transformações",
        "",
        f"- Documento derivado: `native/installer/ui/index.html`; SHA-256 `{transform['derived_html_sha256']}`; {transform['derived_html_size']} bytes.",
        "- CSS idêntico byte a byte. JavaScript idêntico, exceto o inicializador do destino. Estrutura, controles, canvas e animações vêm dos segmentos literais reais; não foram redesenhados.",
        "- Cinco inserções foram reconstruídas a partir dos offsets originais, sem deslocamento causado pelo base64: `0xFAA7D` e `0xFACD4` recebem o mesmo PNG codificado; `0xFB43F` e `0xFB443` recebem destino escapado para HTML; `0xFB88E` recebe o destino serializado em JSON.",
        "- Nome visível `GambiarraInfinite` e comando minúsculo `gambiarra` renomeados para CatHorizon. Versão `V5`/`5.0.0` mantida.",
        "- O helper nativo monta o destino com segmentos `LOCALAPPDATA`, `Programs` e `GambiarraInfinite` (RVA `0x31F90–0x32249`; literais nos recursos de string). Equivalente CatHorizon: `%LOCALAPPDATA%\\Programs\\CatHorizon`.",
        "- `%INSTALL_DIR%` é token de integração; main resolve `%LOCALAPPDATA%\\Programs\\CatHorizon`. Primeiro substitua o literal JavaScript inteiro `\"%INSTALL_DIR%\"` pelo caminho serializado em JSON. Depois substitua os dois tokens HTML restantes pelo caminho escapado, nesta ordem: `&`, `<`, `>`, `\"`. Não insira um caminho Windows bruto dentro do literal JavaScript.",
        "- `optNet` “Conexão otimizada” continua presente e marcado por padrão. Mantém os três flags originais `install_warp`, `connect_warp`, `enable_tor_auto`, todos derivados do mesmo checkbox. `optDesktop` e `optPath` também ficam preservados e marcados por padrão.",
        "- Auto WARP mantém o rótulo original “Conexão otimizada”; não há remoção ou ocultação seletiva. A transição original troca o painel inteiro de opções pelo progresso ao instalar; preservada para fidelidade.",
        "- Integração informada pelo caller: backend separado em `native/installer/src`, agente `agent8 ses_db3fea718ffeT9vdmHHvYleqBf`; manter os três campos opcionais e validar assinatura Authenticode do MSI antes da execução. Estado/implementação pertencem ao trabalho desse backend, fora desta recuperação UI.",
        "",
        "### Contrato de mensagens observado",
        "",
        "Mensagens UI → nativo via `window.ipc.postMessage`, ponte para `window.chrome.webview.postMessage`:",
        "",
        "- Host deve injetar `recovered/installer/ipc_bridge.js` antes dos scripts da página. Nenhum fallback fictício ou simulação de instalação foi incluído.",
        "- `drag`: arrasto da titlebar fora de botões; sem argumento.",
        "- `minimize`: minimizar; sem argumento.",
        "- `close`: fechar ou cancelar; sem argumento.",
        "- `pick_dir`: abrir seletor; sem argumento. Callback `window.__onDirPicked(newPath)` atualiza texto e estado ao receber caminho não vazio.",
        "- `launch`: abrir aplicativo após sucesso; sem argumento.",
        "- JSON do botão Instalar: `cmd: \"install\"`, `install_warp`, `connect_warp` e `enable_tor_auto` leem o mesmo checkbox `optNet`; `desktop_shortcut` lê `optDesktop`; `add_path` lê `optPath`; `install_dir` contém `selectedInstallDir`.",
        "- Nativo → UI: `window.__onProgress(pct, msg)` atualiza porcentagem e mensagem; `window.__onDone()` mostra sucesso/ação Abrir; `window.__onError(err)` mostra erro e reabilita botões.",
        "- Template não estabelece schemas tipados, faixa/limites de porcentagem, validação de caminho, ordenação garantida, cancelamento durante execução nem efeitos internos do backend. Esses detalhes seguem desconhecidos.",
        "",
        "## Instalação e remoção declaradas no nativo",
        "",
        f"- Destino padrão: `{behavior['default_destination']['value']}`; o instalador aceita destino alternativo e verifica escrita.",
        "- Preparação encerra `GambiarraInfinite`, `electron`, `opencode-cli` e `whisper-server`, procura processos sob o diretório escolhido, limpa backup `.old.*` e certos arquivos antigos `LarpCode`.",
        "- Fluxo embutido: extrair e verificar pacote, instalar executável e módulos locais de voz, gravar `gambiarra.cmd`, atalhos do Menu Iniciar GUI/CLI e atalho de Área de Trabalho condicional, incluir PATH por usuário opcional e registrar versão 5.0.0 em HKCU.",
        "- Template original vincula os três flags WARP/Tor a um checkbox. O backend planejado deve torná-los opcionais e validar a assinatura Authenticode do MSI antes de executar; requisito registrado a pedido do caller, sem alegar implementação verificada nesta etapa.",
        "- Árvore fornecida não contém executável separado de desinstalação. `UninstallString` PowerShell encerra `GambiarraInfinite` e `opencode-cli`, remove diretório, atalhos e registro.",
        "- Remoção declarada não apaga o PATH inserido, chaves `GambiarraCode`, WARP, dados fora da instalação ou processo `whisper-server`.",
        "- Há mensagem nativa de falha de inicialização do WebView2 em `0xDB490`. Dependências dentro do payload não foram inventariadas nesta tarefa.",
        "",
        "## Limites e reprodução",
        "",
        "- Overlay começa no offset `0x16BC00`; trailer de 92 bytes termina com `GMBV5VLT` e declara comprimento de payload coerente com o overlay.",
        "- Marcadores estáticos incluem `VaultManifest`, `VaultEntryMeta`, `blake3_hex`, DEFLATE e falhas de autenticação. 7-Zip 26.06 não reconheceu o arquivo como archive. Nenhuma rotina de extração, chave ou autenticação foi contornada.",
        "- Ferramenta `tools/recover_installer.py` valida SHA-256 e tamanho de entrada, percorre recursos PE com limites, valida CRC e dimensões PNG, confere o manifesto, verifica unicidade dos tokens de formatação e gera arquivo de evidência. `--verify-only` compara saídas sem escrevê-las.",
        "- Reprodução a partir de `CatHorizon`: `python -B .\\tools\\recover_installer.py`; conferência: `python -B .\\tools\\recover_installer.py --verify-only`. A ferramenta recusa sobrescrever um recurso ou HTML alterado externamente após a recuperação registrada, incluindo a injeção de destino pelo main.",
        "- A extração não prova paridade executada/renderizada. A aparência tem estrutura HTML fiel e dados de formatação comprovados; o caminho inicial final exige integração com backend CatHorizon.",
        "- Correções desta revisão: offsets agora são sempre anteriores à expansão do base64; o inicializador é identificado como JSON, e a transição original para progresso foi restaurada. A verificação compara CSS, JavaScript e contrato IPC com o bruto sem executar os scripts.",
        "",
        "## Arquivos produzidos",
        "",
    ]
    for path, entry in manifest["outputs"].items():
        lines.append(f"- `{path}` — {entry['size']} bytes; SHA-256 `{entry['sha256']}`.")
    lines.extend([
        f"- `analysis/installer.json` — inventário estruturado completo; SHA-256 `{sha256((json.dumps(manifest, indent=2, ensure_ascii=False) + chr(10)).encode('utf-8'))}`.",
        "- Referência completa de offsets, hashes, recursos, substituições e contrato: `analysis/installer.json`.",
        "",
    ])
    return "\n".join(lines).encode("utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=SOURCE)
    parser.add_argument("--verify-only", action="store_true",
                        help="verify existing outputs against current source without writing files")
    args = parser.parse_args()
    source_path = args.source.resolve()
    source = source_path.read_bytes()
    require(len(source) == SOURCE_SIZE and sha256(source) == SOURCE_SHA256,
            "Installer identity differs from the statically analyzed input")
    resources, pe_blobs, pe_metadata = parse_pe_resources(source)
    raw_template_span = source[HTML_START:HTML_END]
    require(raw_template_span.startswith(b"<!DOCTYPE html>")
            and raw_template_span.endswith(b"</html>"),
            "Original template raw boundaries changed")
    raw_template, derived = describe_template(source, raw_template_span, resources)
    pe_manifest = pe_blobs[(24, 1, 1033)]
    require(pe_manifest.decode("utf-8") == MANIFEST_TEXT,
            "PE manifest differs from the verified manifest text")
    ET.fromstring(pe_manifest)

    artifacts: dict[str, bytes] = {
        "recovered/installer/template.raw.bin": raw_template["raw"],
        "recovered/installer/template.format.bin": source[HTML_START - 3:HTML_END + 1],
        "recovered/installer/logo.png": raw_template["logo"],
        "recovered/installer/manifest.xml": pe_manifest,
        "native/installer/ui/index.html": raw_template["derived"],
    }
    bridge_offset = 0xDC510
    bridge = b"Object.defineProperty(window, 'ipc', { value: Object.freeze({ postMessage: s=> window.chrome.webview.postMessage(s) }) });"
    require(source[bridge_offset:bridge_offset + len(bridge)] == bridge,
            "Native WebView2 IPC bridge bytes changed")
    artifacts["recovered/installer/ipc_bridge.js"] = bridge
    artifacts["recovered/installer/icon-group.bin"] = pe_blobs[(14, 1, 1033)]
    artifacts["recovered/installer/version-info.bin"] = pe_blobs[(16, 1, 1033)]
    icons: list[dict] = []
    for index, size in enumerate(ICO_SIZES, start=1):
        entry = next(e for e in resources if e["path"] == [3, index, 1033])
        png = pe_blobs[(3, index, 1033)]
        end, info = chunk_image(png, 0, len(png))
        require(end == len(png) and info["width"] == size and info["height"] == size,
                f"Unexpected {size}x{size} PE icon payload")
        name = f"recovered/installer/icon-{size}.png"
        artifacts[name] = png
        icons.append({"resource": entry, "output": name,
                       "format": "PNG bytes, extracted unchanged from RT_ICON resource",
                       "dimensions": [size, size]})

    group = pe_blobs[(14, 1, 1033)]
    reserved, kind, count = struct.unpack_from("<HHH", group)
    require((reserved, kind, count) == (0, 1, len(ICO_SIZES)) and len(group) == 6 + 14 * count,
            "Unexpected icon group structure")
    ico_directory = bytearray(struct.pack("<HHH", reserved, kind, count))
    ico_images = []
    ico_offset = 6 + 16 * count
    for i in range(count):
        width, height, colors, reserved_byte, planes, bits, size, resource_id = (
            struct.unpack_from("<BBBBHHIH", group, 6 + i * 14))
        image = pe_blobs[(3, resource_id, 1033)]
        require(size == len(image), "Icon group length differs from PNG payload")
        ico_directory.extend(struct.pack("<BBBBHHII", width, height, colors,
                                         reserved_byte, planes, bits, size, ico_offset))
        ico_images.append(image)
        ico_offset += size
    artifacts["recovered/installer/installer.ico"] = bytes(ico_directory) + b"".join(ico_images)

    def code_evidence(rva: int, end: int, description: str) -> dict:
        section = next(s for s in pe_metadata["sections"]
                       if s["rva"] <= rva and end <= s["rva"] + s["raw_size"])
        offset = section["raw_offset"] + rva - section["rva"]
        blob = source[offset:offset + end - rva]
        return {"rva": hex(rva), "end_rva_exclusive": hex(end),
                "file_offset": offset, "size": len(blob),
                "sha256": sha256(blob), "bytes_hex": blob.hex(),
                "static_observation": description}

    original_contract = contract(raw_template_span)
    contract(raw_template["derived"])
    window_size = list(struct.unpack_from("<dd", source, 0xD7C60))
    require(window_size == [880.0, 610.0], "Native window-size vector changed")

    manifest_obj = {
        "schema_version": 2,
        "purpose": "offline installer UI/resource recovery for original CatHorizon implementation",
        "method": {"kind": "original read-only Python PE resource parser and offset-checked byte-span recovery",
                   "target_executed": False, "extracted_code_executed": False,
                   "network_or_endpoint_access": False, "opaque_payload_extracted_or_decrypted": False,
                   "software_installed": False, "source_modified": False},
        "source": {"path": str(source_path), "name": source_path.name,
                   "size": len(source), "sha256": sha256(source),
                   "version_metadata": {"ProductName": "GambiarraInfinite", "ProductVersion": "5.0.0",
                                        "FileVersion": "5.0.0.0", "CompanyName": "GambiarraInfinite",
                                        "FileDescription": "GambiarraInfinite Setup"},
                   "v5_relationship": "This is the provided GambiarraInfinite-V5-Setup.exe. The public source/installer/LarpCode-Setup.iss is an older, distinct Inno Setup script and is not evidence of how this V5 Rust installer was built."},
        "pe": pe_metadata,
        "installer_identification": {"observed": "Native x64 PE; Rust artifacts and native installer source path; Tao 0.31.1, Wry 0.48.1, WebView2.",
                                     "not_found_in_whole_file_search": ["Inno Setup", "Nullsoft"],
                                     "NSIS_string_at": "0x34762a9 in opaque overlay; not sufficient to identify NSIS",
                                     "conclusion": "Custom Rust/Wry/WebView2 installer, not identified as Inno or NSIS"},
        "resources": {"entries": resources, "manifest": pe_metadata["manifest"],
                      "manifest_sha256": sha256(pe_manifest), "png_images_in_pe": raw_template["images"],
                      "icons": icons, "standalone_logo": {"file_offset": LOGO_OFFSET,
                          "size": len(raw_template["logo"]), "sha256": sha256(raw_template["logo"]),
                           "format": "512x512 RGBA PNG in PE .rdata, before the opaque overlay", "output": "recovered/installer/logo.png"},
                      "ico": {"output": "recovered/installer/installer.ico",
                              "provenance": "ICO directory rebuilt from unchanged RT_GROUP_ICON fields and unchanged RT_ICON PNGs; not a contiguous source byte span."},
                      "ipc_bridge": {"file_offset": bridge_offset, "size": len(bridge),
                                     "sha256": sha256(bridge), "output": "recovered/installer/ipc_bridge.js"}},
        "template": derived["template"], "transformation": derived["transformation"],
        "native_reconstruction_evidence": [
            code_evidence(0x24169, 0x24185, "PNG source pointer, 0x1AFDB byte length, base64 encoder call."),
            code_evidence(0x2430A, 0x243E9, "Four chained HTML escapes: &, <, >, double quote."),
            code_evidence(0x2447B, 0x244AE, "Native path string passed to serializer at RVA 0x339E0."),
            code_evidence(0x339E0, 0x33A0F, "Serializer writes initial double quote; later branches emit JSON escape sequences."),
            code_evidence(0x24591, 0x245FC, "Three argument pointers passed to native format stream at file offset 0xF7DE9."),
        ],
        "window_size_static_candidate": {"file_offset": 0xD7C60,
            "bytes_hex": source[0xD7C60:0xD7C70].hex(),
            "width": window_size[0], "height": window_size[1],
            "use_site_rva": "0x221C0",
            "interpretation": "Likely initial logical window size from native construction; rendered size and DPI behavior were not observed."},
        "ui_message_contract": original_contract,
        "installation_behavior_static_evidence": {
            "default_destination": {"value": "%LOCALAPPDATA%\\Programs\\GambiarraInfinite",
                                     "evidence": "Rust helper x64 RVA 0x31f90; startInstall sends selectedInstallDir at HTML file offset 0xFD219.",
                                     "fallback_literal": "C:\\GambiarraInfinite at PE file offset 0xFD717; exceptional branch semantics not confirmed."},
            "principal_install_flow": ["stop named processes; additionally search process images under selected installation directory",
                "remove *.old.* under selected directory and LarpCode\\integrity-cache-*.json under LOCALAPPDATA",
                "wait 800 ms and test destination write permission using .gb-write-probe-*.tmp",
                "extract and integrity-check private application package",
                "write launcher gambiarra.cmd", "create Start Menu GUI and CLI shortcuts; conditionally create Desktop shortcut",
                "append selected shortcut directory to per-user PATH if add_path is true",
                "register version 5.0.0 in HKCU uninstall registry key"],
            "process_names_stopped": ["GambiarraInfinite", "electron", "opencode-cli", "whisper-server"],
            "old_shortcuts_and_start_menu_entries_removed": ["LarpCode.lnk", "GambiarraCode.lnk", "GambiarraInfinite V4.lnk",
                "GambiarraInfinite V4.1.lnk", "GambiarraInfinite V4.2.lnk", "GambiarraInfinite V4.3.lnk",
                "Electron.lnk", "LarpCode", "GambiarraCode", "GambiarraInfinite V4", "GambiarraInfinite V4.3"],
            "optional_network_flow": {"all_ui_network_flags_share_optNet": True,
                "caller_directed_backend_requirement": "Keep install_warp/connect_warp/enable_tor_auto optional and validate MSI Authenticode signature before execution; backend is separate work in native/installer/src.",
                "backend_owner": "agent8 ses_db3fea718ffeT9vdmHHvYleqBf",
                "status": "Required by caller; implementation not verified in this UI recovery task.",
                "warp_component": "Downloads Cloudflare_WARP_V5.msi from two embedded URL templates, minimum 1,000,001 bytes, invokes msiexec /passive /norestart; no endpoint accessed.",
                "warp_proxy": "warp-cli registration new, mode proxy, port 40000, connect.",
                "registry_side_effects": "HKCU\\Software\\GambiarraCode WarpInstalledBySetup and WarpInstalledAt."},
            "uninstall": {"physical_uninstaller_in_supplied_GambiarraInfinite_tree": False,
                "method": "UninstallString PowerShell in HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\GambiarraInfiniteV5",
                "actions": ["stop GambiarraInfinite and opencode-cli processes", "recursively remove installation directory",
                            "remove user Desktop shortcut and Start Menu product directory", "remove uninstall registry key"],
                "not_removed_by_embedded_command": ["user PATH entry", "HKCU\\Software\\GambiarraCode flags", "Cloudflare WARP installation", "app data outside install directory", "whisper-server process"]},
        },
        "opaque_overlay": {"start_file_offset": pe_metadata["overlay_offset"],
            "end_file_offset_exclusive": len(source), "size": len(source) - pe_metadata["overlay_offset"],
            "footer_file_offset": len(source) - 92, "footer_size": 92,
            "payload_length_little_endian_at_footer": struct.unpack_from("<Q", source, len(source) - 92)[0],
            "trailing_magic": source[-8:].decode("ascii"),
            "static_format_markers": ["VaultManifest", "VaultEntryMeta", "rel_path", "size", "blake3_hex", "version", "build_id", "entries", "VAULT_AEAD_AUTH_FAILED", "flate2", "miniz_oxide"],
            "limitation": "7-Zip list failed to recognize archive. No extractor, decryption, key recovery, authenticity override, or payload entry inspection was performed."},
        "public_inno_source": {"path": "source/installer/LarpCode-Setup.iss", "observed_app_name": "LarpCode",
            "observed_engine": "Electron", "relationship": "Older, distinct Inno installer source; must not be represented as the V5 Rust installer source or implementation."},
        "outputs": {name: {"size": len(payload), "sha256": sha256(payload)}
                    for name, payload in artifacts.items()},
    }
    manifest_obj["tool_source_sha256"] = sha256(Path(__file__).read_bytes())
    manifest_data = (json.dumps(manifest_obj, indent=2, ensure_ascii=False) + "\n").encode("utf-8")

    files_to_write = dict(artifacts)
    files_to_write["analysis/installer.json"] = manifest_data
    files_to_write["analysis/installer.md"] = render_report(manifest_obj)
    if args.verify_only:
        failures = []
        for relative, payload in files_to_write.items():
            path = PROJECT / relative
            if not path.is_file():
                failures.append(f"missing {relative}")
            elif path.read_bytes() != payload:
                failures.append(f"mismatch {relative}")
        require(not failures, "Verification failed: " + "; ".join(failures))
        print(f"Verified {len(files_to_write)} output files against {source_path}")
        return 0

    previous = {}
    if JSON_OUT.is_file():
        previous = json.loads(JSON_OUT.read_text(encoding="utf-8")).get("outputs", {})
    # Main owns runtime path injection after this recovery task. Never silently
    # overwrite that integration or any other concurrent artifact modification.
    for relative, payload in artifacts.items():
        path = PROJECT / relative
        if path.is_file() and path.read_bytes() != payload:
            old = previous.get(relative)
            require(old is not None and sha256(path.read_bytes()) == old["sha256"],
                    f"Preserve modified output: {relative}; recovery would overwrite external edits")
    for relative, payload in files_to_write.items():
        path = PROJECT / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(payload)
    require(sha256(source_path.read_bytes()) == SOURCE_SHA256,
            "Source identity changed during extraction")
    print(f"Wrote {len(files_to_write)} verified resource/UI/evidence files; source SHA-256 unchanged")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
