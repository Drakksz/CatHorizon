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
import stat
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
ENGINE_INPUTS_REPORT = "analysis/release-0.3.0-engine-inputs.json"
COMPILED_SOURCE_MINIMUM = {
    "VERSION", "bun.lock", "packages/cli/script/build.ts", "packages/cli/script/opencode-pty.ts",
    "packages/core/src/models-dev/snapshot.txt", "packages/cli/src/index.ts", "packages/cli/src/photon-worker.ts",
}
CURRENT_EXPLICIT_INPUTS = {
    "source/VERSION", "source/packages/cli/script/opencode-pty.ts",
    "source/packages/core/src/models-dev/snapshot.txt",
}


def is_current_version(version: str) -> bool:
    match = re.fullmatch(r"(\d+)\.(\d+)\.(\d+)", version)
    return bool(match and tuple(map(int, match.groups())) >= (0, 3, 0))


def engine_inputs_report(version: str) -> str:
    """Select the build result for this release without reusing a previous one."""
    if not is_current_version(version):
        raise ValueError("Versão sem contrato de inputs compilados atuais.")
    return f"analysis/release-{version}-engine-inputs.json"


def compiled_records(document: dict, version: str) -> tuple[list[dict], list[dict]]:
    if (not isinstance(document, dict) or document.get("source_root") != "source"
            or not isinstance(document.get("version"), str) or document["version"].split("+")[0] != version):
        raise ValueError("Manifesto de compilação sem versão ou raiz source compatível.")
    engine = document.get("engine", {})
    if (not isinstance(engine, dict) or not isinstance(engine.get("sha256"), str)
            or not re.fullmatch(r"[0-9a-fA-F]{64}", engine["sha256"])
            or type(engine.get("bytes")) is not int or engine["bytes"] <= 0):
        raise ValueError("Manifesto de compilação sem hash/tamanho do motor final.")
    sources, web = document.get("source_inputs"), document.get("web_inputs")
    if not isinstance(sources, list) or not sources or not isinstance(web, list) or not web:
        raise ValueError("Manifesto de compilação sem source_inputs/web_inputs completos.")
    seen = set()
    for row in sources + web:
        if not isinstance(row, dict):
            raise ValueError("Input compilado inválido.")
        name, digest, size = row.get("path"), row.get("sha256"), row.get("bytes")
        if (not isinstance(name, str) or not name or "\\" in name or name.startswith("source/")
                or any(part in {"", ".", ".."} or ":" in part or any(ord(char) < 32 for char in part) for part in name.split("/"))
                or name.casefold() in seen or not isinstance(digest, str) or not re.fullmatch(r"[0-9a-fA-F]{64}", digest)
                or type(size) is not int or size < 0):
            raise ValueError("Input compilado com caminho, hash, tamanho ou duplicação inválidos.")
        seen.add(name.casefold())
    if not COMPILED_SOURCE_MINIMUM <= {row["path"] for row in sources}:
        raise ValueError("Manifesto de compilação omite inputs mínimos de fonte/documentação.")
    if any(not row["path"].startswith("packages/v5-web/assets/") for row in web):
        raise ValueError("web_inputs contém caminho fora dos assets incorporados.")
    return sources, web


def verify_compiled_inputs(archive: zipfile.ZipFile, index: dict, version: str) -> dict:
    report_name = engine_inputs_report(version)
    required_files(index, {report_name}, "Manifesto do motor compilado")
    document = read_json_entry(archive, report_name)
    sources, web = compiled_records(document, version)
    for row in sources + web:
        name = "source/" + row["path"]
        required_files(index, {name}, "Inputs do motor compilado")
        if index[name]["sha256"].lower() != row["sha256"].lower() or index[name]["size"] != row["bytes"]:
            raise ValueError(f"Fonte/web do ZIP diverge do motor compilado: {row['path']}.")
    assets = {row["path"] for row in web}
    archive_assets = {name.removeprefix("source/") for name in index if name.startswith("source/packages/v5-web/assets/")}
    if assets != archive_assets:
        raise ValueError("web_inputs não cobre exatamente todos os assets do ZIP.")
    return {"path": report_name, "sha256": index[report_name]["sha256"],
            "bytes": index[report_name]["size"], "engine": document["engine"],
            "source_inputs": len(sources), "web_inputs": len(web)}


def verify_engine_binding(payload: dict, compiled: dict, declared: dict) -> None:
    if (compiled["engine"]["sha256"].lower() != payload["engine_sha256"].lower()
            or compiled["engine"]["bytes"] != payload["engine_bytes"]):
        raise ValueError("Motor do payload diverge do manifesto de compilação dos fontes.")
    report_name = compiled.get("path", "")
    if (not re.fullmatch(r"analysis/release-\d+\.\d+\.\d+-engine-inputs\.json", report_name)
            or not isinstance(declared, dict) or declared.get("path") != report_name
            or declared.get("sha256", "").lower() != compiled["sha256"].lower()
            or declared.get("bytes") != compiled["bytes"]):
        raise ValueError("release.json/sourceBuildInputs diverge do manifesto dentro do Source ZIP.")


def verify_build_inputs_file(manifest: Path, engine: Path, source_root: Path, version: str) -> dict:
    document = json.loads(manifest.read_bytes())
    sources, web = compiled_records(document, version)
    if sha256(engine) != document["engine"]["sha256"].lower() or engine.stat().st_size != document["engine"]["bytes"]:
        raise ValueError("Motor fornecido diverge do manifesto de compilação.")
    for row in sources + web:
        target = source_root.joinpath(*row["path"].split("/"))
        for parent in [*reversed(target.parents), target]:
            metadata = parent.lstat()
            if stat.S_ISLNK(metadata.st_mode) or getattr(metadata, "st_file_attributes", 0) & 0x400:
                raise ValueError(f"Link recusado no input compilado: {row['path']}.")
        if not target.is_file() or sha256(target) != row["sha256"].lower() or target.stat().st_size != row["bytes"]:
            raise ValueError(f"Fonte/web local mudou após a compilação: {row['path']}.")
    provenance = json.loads((source_root / "packages/v5-web/provenance.json").read_bytes())
    if {row["path"] for row in web} != {"packages/v5-web/assets/" + row["path"] for row in provenance["files"]}:
        raise ValueError("Manifesto compilado não cobre todos os assets da procedência web.")
    return {"path": engine_inputs_report(version), "sha256": sha256(manifest), "bytes": manifest.stat().st_size,
            "engine": document["engine"], "source_inputs": len(sources), "web_inputs": len(web)}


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
    if (not isinstance(version, str) or not version or integration.get("version") != version
            or web.get("version") != version
            or is_current_version(version) and resources.get("version") != version):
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
    current_name = "source/packages/v5-recovery/current-integration.json"
    current_required = is_current_version(version)
    if current_required or current_name in index:
        required_files(index, {current_name}, "Procedência atual")
        current = read_json_entry(archive, current_name)
        rows = current.get("files")
        if (current.get("schema_version") != 1 or current.get("version") != version
                or current.get("reference_version") != "5.0.1"
                or current.get("reference_revision") != "5.0.1-recovered.2"
                or current.get("upstreamVersion") != "5.0.1"
                or current.get("hashes_synchronized") is not True
                or not isinstance(rows, list) or len(rows) != 1541):
            raise ValueError("Inventário atual 5.0.1 ausente, incompleto ou não sincronizado.")
        if any(doc.get("upstreamVersion") != "5.0.1" for doc in (provenance, integration, resources, web)):
            raise ValueError("Versões de origem atuais incompatíveis; preserve 5.0.0 apenas no histórico.")
        if integration.get("currentIntegrationSha256", "").lower() != index[current_name]["sha256"].lower():
            raise ValueError("Hash do inventário atual diverge de integration.json.")
        seen, recovered_modules, recovered_resources, dependencies = set(), set(), set(), set()
        for row in rows:
            name = row.get("path")
            if not isinstance(name, str) or name.casefold() in seen:
                raise ValueError("Caminho atual inválido ou duplicado.")
            seen.add(name.casefold())
            digest, size = row.get("final_sha256"), row.get("final_bytes")
            if (not isinstance(digest, str) or not re.fullmatch(r"[0-9a-fA-F]{64}", digest)
                    or type(size) is not int or size < 0 or row.get("upstreamVersion") != "5.0.1"):
                raise ValueError(f"Hash, tamanho ou origem final ausente: {name}.")
            origin = row.get("origin")
            if origin == "current_artifact_embedded_source_representation":
                recovered_modules.add(name)
            elif origin == "current_artifact_text_resource_restored_to_import_path":
                recovered_resources.add(name)
            elif origin == "reconciled_frozen_dependency_input":
                dependencies.add(name)
            else:
                raise ValueError(f"Origem atual desconhecida: {name}.")
            if origin != "reconciled_frozen_dependency_input" and row.get("license") != "NOASSERTION":
                raise ValueError(f"Licença recuperada indevidamente reclassificada: {name}.")
            required.add("source/" + name)
            expected.append(("source/" + name, digest, size))
        if (len(recovered_modules) != 1517 or len(recovered_resources) != 22
                or dependencies != {"bun.lock", "packages/plugin/package.json"}
                or recovered_modules != {row["path"] for row in modules}
                or recovered_modules != {row["path"] for row in changes}
                or recovered_resources != {row["path"] for row in text_resources}):
            raise ValueError("As 1517 origens, os 22 textos e as duas dependências não coincidem entre inventários.")
        delivery_inputs = integration.get("deliveryInputs")
        if not isinstance(delivery_inputs, list) or not delivery_inputs:
            raise ValueError("Inventário das ferramentas da integração atual ausente.")
        delivery_paths = set()
        for row in delivery_inputs:
            name = row.get("path")
            digest, size = row.get("sha256"), row.get("bytes")
            if (not isinstance(name, str) or not name.startswith(("tools/", "analysis/"))
                    or "\\" in name or any(part in {"", ".", ".."} or ":" in part or any(ord(char) < 32 for char in part) for part in name.split("/"))
                    or name.casefold() in delivery_paths
                    or not isinstance(digest, str) or not re.fullmatch(r"[0-9a-fA-F]{64}", digest)
                    or type(size) is not int or size < 0):
                raise ValueError("Ferramenta atual com caminho, hash ou tamanho inválido.")
            delivery_paths.add(name.casefold())
            required_files(index, {name}, "Ferramentas e relatórios atuais")
            required.add(name)
            expected.append((name, digest, size))
            if row.get("publicReportSanitized") is True:
                local_digest, local_size = row.get("localSha256"), row.get("localBytes")
                if (not isinstance(local_digest, str) or not re.fullmatch(r"[0-9a-fA-F]{64}", local_digest)
                        or type(local_size) is not int or local_size < 0):
                    raise ValueError(f"Sanitized report lacks its local pre-sanitization identity: {name}")
            if row.get("publicReportSanitized") is True:
                public = archive.read(name)
                text = public.decode("utf-8-sig")
                if not any(marker in text for marker in ("${PROJECT_ROOT}", "${USER_HOME}", "${REFERENCE_USER_HOME}")):
                    raise ValueError(f"Sanitized report missing path marker: {name}")
                if re.search(r"(?i)(?:[a-z]:[\\/]+users[\\/]+[^\\/]+[\\/]+(?:desktop|appdata)[\\/]+)", text):
                    raise ValueError(f"Public report retains a personal directory: {name}")
                if hashlib.sha256(public).hexdigest() != digest or len(public) != size:
                    raise ValueError(f"Sanitized report differs from its public inventory: {name}")
        if not {"tools/check_current_photon.build.ts", "tools/check_current_photon.runtime.ts",
                "tools/integrate_current_source.py", "tools/integrate_current_web.py", "tools/smoke_native.py",
                "analysis/release-0.3.0-photon-contract.json", "tools/sync_030_provenance.py",
                "tools/check_current_runtime.py", "tools/inspect_current_build.py",
                "tools/check_current_dependency_resolution.cjs", "analysis/release-0.3.0-pty-binding.json",
                "analysis/release-0.3.0-source-tests-coverage.json",
                "analysis/current-web-integration/report.json",
                "analysis/current-web-integration/pet-contracts.json",
                "analysis/current-tui-integration/report.json"} <= delivery_paths:
            raise ValueError("Ferramentas Photon ou sincronizador atual ausentes dos inputs.")
        if tuple(map(int, version.split("."))) >= (0, 4, 0) and not {
                "tools/sync_040_provenance.py", "tools/test_040_provenance.py"} <= delivery_paths:
            raise ValueError("Sincronizador e contratos 0.4.0 ausentes dos inputs de entrega.")
        if tuple(map(int, version.split("."))) >= (0, 5, 0) and not {
                "tools/sync_050_provenance.py", "tools/test_050_provenance.py"} <= delivery_paths:
            raise ValueError("Sincronizador e contratos 0.5.0 ausentes dos inputs de entrega.")
        if tuple(map(int, version.split("."))) >= (0, 6, 0) and not {
                "tools/sync_060_provenance.py", "tools/test_060_provenance.py"} <= delivery_paths:
            raise ValueError("Sincronizador e contratos 0.6.0 ausentes dos inputs de entrega.")
        if tuple(map(int, version.split("."))) >= (0, 7, 0) and not {
                "tools/sync_070_provenance.py", "tools/test_070_provenance.py"} <= delivery_paths:
            raise ValueError("Sincronizador e contratos 0.7.0 ausentes dos inputs de entrega.")
        if tuple(map(int, version.split("."))) >= (0, 8, 0) and not {
                "tools/sync_080_provenance.py", "tools/test_080_provenance.py"} <= delivery_paths:
            raise ValueError("Sincronizador e contratos 0.8.0 ausentes dos inputs de entrega.")
        if tuple(map(int, version.split("."))) >= (0, 8, 1) and not {
                "tools/sync_081_provenance.py"} <= delivery_paths:
            raise ValueError("Sincronizador 0.8.1 ausente dos inputs de entrega.")
        if tuple(map(int, version.split("."))) >= (0, 8, 2) and not {
                "tools/sync_082_provenance.py", "tools/test_082_provenance.py"} <= delivery_paths:
            raise ValueError("Sincronizador e contratos 0.8.2 ausentes dos inputs de entrega.")
        if tuple(map(int, version.split("."))) >= (0, 9, 0) and not {
                "tools/sync_090_provenance.py", "tools/test_090_provenance.py",
                "tools/check_090_questions.py", "tools/check_090_enhancer.py",
                "tools/check_090_visuals.py", "tools/test_090_review.cjs"} <= delivery_paths:
            raise ValueError("Sincronizador e testes do composer 0.9.0 ausentes dos inputs de entrega.")
        if tuple(map(int, version.split("."))) >= (0, 10, 0) and not {
                "tools/sync_0100_provenance.py", "tools/test_0100_provenance.py", "tools/check_0100_ui.py"} <= delivery_paths:
            raise ValueError("Sincronizador e testes de interface 0.10.0 ausentes dos inputs de entrega.")
        if tuple(map(int, version.split("."))) >= (0, 10, 1) and not {
                "tools/sync_0101_provenance.py", "tools/test_0101_provenance.py", "tools/check_0101_ui.py",
                "tools/check_0101_tabs.py", "tools/check_0101_enhancer.py", "tools/check_0101_runtime.py"} <= delivery_paths:
            raise ValueError("Sincronizador e regressões 0.10.1 ausentes dos inputs de entrega.")
        declared_reports = {name for name in delivery_paths if name.startswith("analysis/") and name.count("/") > 1}
        archived_reports = {name.casefold() for name in index if name.startswith("analysis/") and name.count("/") > 1}
        if declared_reports != archived_reports:
            raise ValueError("O ZIP contém relatórios ausentes ou não declarados em deliveryInputs.")
        browser_root = "packages/plugin-browser/src/external/"
        adapter = {row["path"]: row for row in adaptations if row.get("path", "").startswith(browser_root)}
        external_in_zip = {name.removeprefix("source/") for name in index if name.startswith("source/" + browser_root)}
        declared_independent = integration.get("independentSources", {})
        if (not adapter or set(adapter) != external_in_zip
                or set(declared_independent.get("files", [])) != set(adapter)
                or declared_independent.get("license") != "MIT"
                or declared_independent.get("licenseFile") != "LICENSE"):
            raise ValueError("Inventário do browser independente ausente ou incompatível com o ZIP.")
        if set(adapter) & recovered_modules:
            raise ValueError("Fonte recuperada não pode ser reclassificada como implementação independente.")
        for name, row in adapter.items():
            if (row.get("license") != "MIT" or row.get("origin") != "independent_cathorizon_implementation"
                    or row.get("licenseFile") != "LICENSE"):
                raise ValueError(f"Procedência MIT independente ausente: {name}.")
        if not {"packages/plugin-browser/src/connection.ts", "packages/plugin-browser/src/tools.ts",
                "packages/plugin-browser/README.md"} <= {row["path"] for row in adaptations}:
            raise ValueError("Adaptações da conexão, ferramentas ou documentação do browser ausentes.")
        for row in adaptations:
            if row["path"] in recovered_modules and row.get("license") not in {None, "NOASSERTION"}:
                raise ValueError(f"Adaptação recuperada reclassificada indevidamente: {row['path']}.")
        required.add("LICENSE")
        required_files(index, CURRENT_EXPLICIT_INPUTS, "Inputs atuais obrigatórios")
        declared_source_hashes = {"source/" + row["path"]: row["sha256"] for row in adaptations + text_resources}
        declared_source_hashes.update({"source/" + row["path"]: row["finalSha256"] for row in modules})
        if not CURRENT_EXPLICIT_INPUTS <= declared_source_hashes.keys():
            raise ValueError("VERSION, opencode-pty.ts ou models snapshot não possuem hashes na procedência atual.")
        if integration.get("sourceArchive", {}).get("compiledInputManifest") != engine_inputs_report(version):
            raise ValueError("Procedência não declara o manifesto pós-build do motor.")
        build_contract = integration.get("buildContract", {})
        restored_jsx = build_contract.get("restored_jsx_sources")
        if (build_contract.get("recoveredTransformedJsxCount") != 136
                or build_contract.get("transformedJsxLoaderCount") != 135
                or not isinstance(restored_jsx, list) or len(restored_jsx) != 1
                or restored_jsx[0].get("path") != "packages/cli/src/services/update-preflight.tsx"
                or restored_jsx[0].get("jsxLiteralCount") != 22
                or not restored_jsx[0].get("reason")
                or not any(row.get("path") == restored_jsx[0]["path"] for row in adaptations)):
            raise ValueError("Recovered JSX/Restored CatHorizon TSX build contract is incomplete.")
        required.add(current_name)
    input_count = integration.get("sourceArchive", {}).get("requiredInputFiles")
    if type(input_count) is not int or input_count != len(required):
        raise ValueError("A contagem de inputs V5 diverge da procedência de integração.")
    required_files(index, required, "Inputs V5")
    for name, digest, size in expected:
        record = index[name]
        if record["sha256"].lower() != digest.lower() or size is not None and record["size"] != size:
            raise ValueError(f"Input V5 diverge de sua procedência: {name}.")
    if current_required:
        verify_compiled_inputs(archive, index, version)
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
            if manifest_name == "source-manifest.json" and any(part.casefold() in {".git", "node_modules", ".cathorizon-build", ".current-build", "target"} for part in parts):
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
            result["engine_bytes"] = index["engine/opencode-cli.exe"]["size"]
            result["engine_manifest_verified"] = True
        elif manifest_name == "source-manifest.json":
            result["required_source_components_verified"] = True
            result["v5_inputs_verified"] = verify_source_inputs(archive, index)
            result["version"] = read_json_entry(archive, "source/packages/v5-recovery/provenance.json")["productVersion"]
            if is_current_version(result["version"]):
                result["compiled_build_inputs"] = verify_compiled_inputs(archive, index, result["version"])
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
    if is_current_version(sources["version"]):
        verify_engine_binding(payload, sources["compiled_build_inputs"], release.get("sourceBuildInputs"))
    return {"success": True, "directory": str(directory), "artifacts": verified, "payload": payload, "sources": sources, "embedding": embedding, "product_executed": False, "runtime_parity_verified": False}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, nargs="?")
    parser.add_argument("--report", type=Path)
    parser.add_argument("--source-build-inputs", type=Path)
    parser.add_argument("--engine", type=Path)
    parser.add_argument("--source-root", type=Path)
    parser.add_argument("--expected-version", default=(Path(__file__).resolve().parents[1] / "source/VERSION").read_text(encoding="utf-8-sig").strip())
    args = parser.parse_args()
    try:
        if args.source_build_inputs:
            if not args.engine or not args.source_root or args.directory:
                parser.error("--source-build-inputs exige --engine e --source-root, sem diretório de release.")
            result = verify_build_inputs_file(args.source_build_inputs, args.engine, args.source_root, args.expected_version)
            result["success"] = True
        else:
            if not args.directory:
                parser.error("Informe um diretório de release ou --source-build-inputs.")
            result = verify(args.directory)
    except (OSError, ValueError, KeyError, TypeError, StopIteration, zipfile.BadZipFile) as error:
        print(json.dumps({"success": False, "error": str(error)}, ensure_ascii=False))
        return 1
    if args.report:
        # A report shipped alongside its artifacts must not expose the build user's home.
        report = result
        if args.directory and args.report.parent.resolve() == args.directory.resolve():
            report = {**result, "directory": "."}
        with args.report.open("x", encoding="utf-8", newline="\n") as stream:
            json.dump(report, stream, ensure_ascii=False, indent=2)
            stream.write("\n")
    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
