#!/usr/bin/env python3
"""Confere uma entrega final sem executar seus programas ou scripts.

Verifica os hashes de release.json, os inventários dos ZIPs e a presença dos
bytes exatos do payload no instalador compilado. Não comprova paridade runtime.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import mmap
from pathlib import Path
import re
import sys
import zipfile


BLOCK = 1024 * 1024
PAYLOAD_REQUIRED = {
    "CatHorizon.exe", "CatHorizon-CLI.cmd", "bin/cathorizon.cmd", "LICENSE",
    "engine/opencode-cli.exe", "engine/manifest.json",
}
SOURCE_REQUIRED = {
    "LICENSE", "README.md", "AGENTS.md", "source/LICENSE", "source/package.json", "source/bun.lock",
    "source/packages/cli/src/index.ts", "source/packages/cli/script/build.ts",
    "source/packages/v5-recovery/provenance.json", "source/packages/v5-recovery/integration.json",
    "source/packages/v5-recovery/resources.json", "source/packages/v5-web/provenance.json",
    "source/script/smoke-v5.ps1", "source/script/check-v5.mjs",
    "native/desktop/Cargo.toml", "native/desktop/Cargo.lock", "native/desktop/build.rs",
    "native/desktop/src/main.rs", "native/desktop/ui/splash.html", "native/desktop/ui/window-icon.rgba",
    "native/installer/Cargo.toml", "native/installer/Cargo.lock", "native/installer/build.rs",
    "native/installer/src/main.rs", "native/installer/ui/index.html", "native/installer/ui/window-icon.rgba",
    "assets/cathorizon.ico", "assets/cathorizon-cat.svg", "assets/cathorizon-cat.png",
    "tools/build_release.ps1", "tools/build_source.ps1",
    "tools/build_native_desktop.ps1", "tools/build_installer.ps1", "tools/package_release.py",
    "tools/make_source_archive.py", "tools/verify_release.py", "notices/RECOVERED-SOURCE.md",
}


def records_by_path(manifest: dict, label: str) -> dict[str, dict]:
    if not isinstance(manifest, dict) or type(manifest.get("schema_version")) is not int or manifest["schema_version"] != 1 or manifest.get("algorithm") != "sha256" or not isinstance(manifest.get("files"), list) or not manifest["files"]:
        raise ValueError(f"Esquema de manifesto inválido: {label}.")
    records = {}
    folded = set()
    for record in manifest["files"]:
        if not isinstance(record, dict):
            raise ValueError(f"Entrada inválida no manifesto: {label}.")
        name = record.get("path")
        if not isinstance(name, str) or not name or "\\" in name or any(part in {"", ".", ".."} or ":" in part or any(ord(char) < 32 for char in part) for part in name.split("/")):
            raise ValueError(f"Caminho inválido no manifesto: {label}.")
        if name.casefold() in folded or type(record.get("size")) is not int or record["size"] < 0 or not isinstance(record.get("sha256"), str) or not re.fullmatch(r"[0-9a-fA-F]{64}", record["sha256"]):
            raise ValueError(f"Hash, tamanho ou caminho duplicado no manifesto: {label}.")
        folded.add(name.casefold())
        records[name] = record
    return records


def required_files(index: dict, required: set[str], label: str) -> None:
    missing = sorted(required - index.keys())
    if missing:
        raise ValueError(f"{label} incompleto: {', '.join(missing)}.")


def read_json_entry(archive: zipfile.ZipFile, name: str) -> dict:
    entry = archive.getinfo(name)
    if entry.file_size > 8 * BLOCK:
        raise ValueError(f"JSON excede 8 MiB: {name}.")
    value = json.loads(archive.read(entry))
    if not isinstance(value, dict):
        raise ValueError(f"Esperado objeto JSON: {name}.")
    return value


def verify_source_inputs(archive: zipfile.ZipFile, index: dict) -> int:
    required_files(index, SOURCE_REQUIRED, "Arquivo de fontes")
    provenance = read_json_entry(archive, "source/packages/v5-recovery/provenance.json")
    integration = read_json_entry(archive, "source/packages/v5-recovery/integration.json")
    resources = read_json_entry(archive, "source/packages/v5-recovery/resources.json")
    web = read_json_entry(archive, "source/packages/v5-web/provenance.json")
    version = provenance.get("productVersion")
    if not isinstance(version, str) or not version or integration.get("version") != version or web.get("version") != version:
        raise ValueError("Versões da procedência V5 são incompatíveis.")
    changes = provenance.get("changes")
    modules = integration.get("sourceModules")
    adaptations = integration.get("manualAdaptations")
    text_resources = resources.get("resources")
    assets = web.get("files")
    if not all(isinstance(value, list) for value in (changes, modules, adaptations, text_resources, assets)) or not changes or not modules or not assets:
        raise ValueError("Listas de inputs da reconstrução V5 ausentes ou inválidas.")
    required = {"source/" + item["path"] for item in changes}
    expected = [("source/" + item["path"], item["finalSha256"], None) for item in modules]
    expected.extend(("source/" + item["path"], item["sha256"], None) for item in adaptations + text_resources)
    expected.extend(("source/packages/v5-web/assets/" + item["path"], item["sha256"], item["bytes"]) for item in assets)
    required.update(name for name, _, _ in expected)
    required.update({
        "source/packages/v5-web/provenance.json", "source/packages/v5-recovery/provenance.json",
        "source/packages/v5-recovery/resources.json", "source/script/smoke-v5.ps1",
        "source/script/check-v5.mjs", "source/LICENSE",
    })
    input_count = integration.get("sourceArchive", {}).get("requiredInputFiles")
    if type(input_count) is not int or input_count != len(required):
        raise ValueError("A contagem de inputs V5 diverge da procedência de integração.")
    required_files(index, required, "Inputs V5")
    for name, digest, size in expected:
        record = index[name]
        if record["sha256"].lower() != digest.lower() or size is not None and record["size"] != size:
            raise ValueError(f"Input V5 diverge de sua procedência: {name}.")
    return len(required)


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        while block := stream.read(BLOCK):
            digest.update(block)
    return digest.hexdigest()


def verify_archive(path: Path, manifest_name: str) -> dict:
    with zipfile.ZipFile(path) as archive:
        manifest = read_json_entry(archive, manifest_name)
        index = records_by_path(manifest, manifest_name)
        files = manifest["files"]
        names = archive.namelist()
        if len(names) != len(set(names)) or len(names) != len({name.casefold() for name in names}):
            raise ValueError(f"ZIP contém entradas duplicadas: {path.name}.")
        expected = {record["path"] for record in files}
        if len(expected) != len(files) or set(names) != expected | {manifest_name}:
            raise ValueError(f"Inventário não corresponde ao ZIP: {path.name}.")
        total = 0
        for record in files:
            name = record["path"]
            parts = name.split("/")
            if not name or "\\" in name or any(part in {"", ".", ".."} or ":" in part for part in parts):
                raise ValueError(f"Caminho inválido no manifesto: {name!r}.")
            if manifest_name == "source-manifest.json" and any(part.casefold() in {".git", "node_modules", ".cathorizon-build", "target"} for part in parts):
                raise ValueError(f"Dependência ou banco Git no arquivo de fontes: {name}.")
            item = archive.getinfo(name)
            if item.is_dir() or item.file_size != record["size"]:
                raise ValueError(f"Tamanho inválido: {name}.")
            digest = hashlib.sha256()
            count = 0
            with archive.open(item) as stream:
                while block := stream.read(BLOCK):
                    count += len(block)
                    digest.update(block)
            if count != record["size"] or digest.hexdigest() != record["sha256"].lower():
                raise ValueError(f"Hash divergente: {name}.")
            total += count
        result = {"archive": path.name, "files": len(files), "expanded_size": total, "inventory_verified": True}
        if manifest_name == "package-manifest.json":
            required_files(index, PAYLOAD_REQUIRED, "Payload")
            if manifest.get("name") != "CatHorizon" or not isinstance(manifest.get("version"), str) or not manifest["version"]:
                raise ValueError("Payload sem nome/versão CatHorizon válidos.")
            engine = records_by_path(read_json_entry(archive, "engine/manifest.json"), "engine/manifest.json")
            expected_engine = {name.removeprefix("engine/"): record for name, record in index.items() if name.startswith("engine/") and name != "engine/manifest.json"}
            if engine.keys() != expected_engine.keys():
                raise ValueError("Inventário interno do engine diverge do pacote.")
            for name, record in engine.items():
                outer = expected_engine[name]
                if record["size"] != outer["size"] or record["sha256"].lower() != outer["sha256"].lower():
                    raise ValueError(f"Manifesto interno do engine diverge: {name}.")
            result["version"] = manifest.get("version")
            result["engine_sha256"] = index["engine/opencode-cli.exe"]["sha256"]
            result["engine_manifest_verified"] = True
        elif manifest_name == "source-manifest.json":
            result["required_source_components_verified"] = True
            result["v5_inputs_verified"] = verify_source_inputs(archive, index)
            result["version"] = read_json_entry(archive, "source/packages/v5-recovery/provenance.json")["productVersion"]
        return result


def verify_embedded_payload(setup: Path, payload: Path) -> dict:
    length = payload.stat().st_size
    expected = sha256(payload)
    with payload.open("rb") as source:
        prefix = source.read(256)
    if len(prefix) < 256:
        raise ValueError("Payload pequeno demais para a verificação de embedding.")
    with setup.open("rb") as source, mmap.mmap(source.fileno(), 0, access=mmap.ACCESS_READ) as image:
        position = image.find(prefix)
        while position >= 0:
            if position + length <= len(image):
                digest = hashlib.sha256()
                for start in range(position, position + length, BLOCK):
                    digest.update(image[start:min(start + BLOCK, position + length)])
                if digest.hexdigest() == expected:
                    return {"payload_size": length, "payload_sha256": expected, "setup_file_offset": position, "exact_bytes_embedded": True}
            position = image.find(prefix, position + 1)
    raise ValueError("O setup não contém os bytes exatos do payload distribuído.")


def verify(directory: Path) -> dict:
    directory = directory.absolute()
    release = json.loads((directory / "release.json").read_text(encoding="utf-8-sig"))
    required = {"CatHorizon-Payload.zip", "CatHorizon-Setup.exe", "CatHorizon-Source.zip"}
    artifacts = release.get("artifacts", [])
    if len(artifacts) != len(required) or {Path(item["path"]).name for item in artifacts} != required:
        raise ValueError("release.json não contém exatamente os três artefatos esperados.")
    verified = []
    for item in artifacts:
        path = directory / Path(item["path"]).name
        actual = sha256(path)
        if path.stat().st_size != item["size"] or actual != item["sha256"].lower():
            raise ValueError(f"Artefato diverge de release.json: {path.name}.")
        verified.append({"name": path.name, "size": path.stat().st_size, "sha256": actual})
    checksums = {}
    for line in (directory / "SHA256SUMS").read_text(encoding="ascii").splitlines():
        match = re.fullmatch(r"([0-9a-fA-F]{64})  (.+)", line)
        if not match or match[2] in checksums:
            raise ValueError("SHA256SUMS inválido ou com entradas duplicadas.")
        checksums[match[2]] = match[1].lower()
    if checksums != {item["name"]: item["sha256"] for item in verified}:
        raise ValueError("SHA256SUMS diverge dos arquivos verificados.")
    payload = verify_archive(directory / "CatHorizon-Payload.zip", "package-manifest.json")
    sources = verify_archive(directory / "CatHorizon-Source.zip", "source-manifest.json")
    embedding = verify_embedded_payload(directory / "CatHorizon-Setup.exe", directory / "CatHorizon-Payload.zip")
    if payload["version"] != release.get("version"):
        raise ValueError("Versão do payload diverge de release.json.")
    if sources["version"] != release.get("version"):
        raise ValueError("Versão dos fontes diverge de release.json.")
    return {"success": True, "directory": str(directory), "artifacts": verified, "payload": payload, "sources": sources, "embedding": embedding, "product_executed": False, "runtime_parity_verified": False}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    try:
        result = verify(args.directory)
    except (OSError, ValueError, KeyError, TypeError, StopIteration, zipfile.BadZipFile) as error:
        print(json.dumps({"success": False, "error": str(error)}, ensure_ascii=False))
        return 1
    if args.report:
        with args.report.open("x", encoding="utf-8", newline="\n") as stream:
            json.dump(result, stream, ensure_ascii=False, indent=2)
            stream.write("\n")
    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
