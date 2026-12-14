#!/usr/bin/env python3
"""Contraexemplos de integridade final usando somente arquivos temporários.

Uso a partir de CatHorizon:
    python -B -I tools/test_verify_release.py --report-json analysis/final-review.json --report-md analysis/final-review.md

Não executa produtos, builders, packagers, rede ou serviços. Cada teste parte
de uma entrega sintética aprovada e altera somente o contrato investigado,
recalculando os hashes externos para isolar a validação interna ausente.
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile


ROOT = Path(__file__).resolve().parents[1]
SUBJECT = ROOT / "tools" / "verify_release.py"
COORDINATOR = ROOT / "tools" / "build_release.ps1"
SPEC = importlib.util.spec_from_file_location("release_verifier_under_review", SUBJECT)
if SPEC is None or SPEC.loader is None:
    raise RuntimeError("Não foi possível carregar verify_release.py.")
VERIFIER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(VERIFIER)


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def encoded(value: dict) -> bytes:
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def record(name: str, data: bytes) -> dict:
    return {"path": name, "size": len(data), "sha256": sha256(data)}


def inspect_real_release(directory: Path) -> dict:
    """Cruza inventários e procedências sem recalcular hashes de grandes arquivos."""
    release = json.loads((directory / "release.json").read_text(encoding="utf-8-sig"))
    integrity = json.loads((directory / "integrity-verification.json").read_text(encoding="utf-8-sig"))
    native = json.loads((ROOT / "analysis" / "native-desktop.json").read_text(encoding="utf-8-sig"))
    smoke = json.loads((ROOT / "analysis" / "runtime-v5-01" / "result.json").read_text(encoding="utf-8-sig"))
    originals = json.loads((ROOT / "analysis" / "original-files.json").read_text(encoding="utf-8-sig"))
    issues: list[dict] = []

    def note(condition: bool, problem: str, detail: object = None) -> None:
        if not condition:
            issues.append({"problem": problem, "detail": detail})

    def same_facts(first: dict, second: dict) -> bool:
        return first["size"] == second["size"] and first["sha256"].lower() == second["sha256"].lower()

    def archive_index(archive: zipfile.ZipFile, manifest_name: str) -> tuple[dict, dict]:
        manifest = json.loads(archive.read(manifest_name))
        records = manifest["files"]
        index = {item["path"]: item for item in records}
        names = archive.namelist()
        note(len(names) == len(set(names)) == len({name.casefold() for name in names}), "ZIP contém nomes duplicados", archive.filename)
        note(len(index) == len(records) and set(names) == set(index) | {manifest_name}, "ZIP diverge do inventário", archive.filename)
        size_errors = [name for name, item in index.items() if archive.getinfo(name).file_size != item["size"]]
        note(not size_errors, "Tamanhos de entradas ZIP divergem dos manifestos", size_errors)
        return manifest, index

    artifact_index = {Path(item["path"]).name: item for item in release["artifacts"]}
    recorded_integrity = {item["name"]: item for item in integrity["artifacts"]}
    artifact_details = []
    for name, item in artifact_index.items():
        note((directory / name).stat().st_size == item["size"], "Tamanho final diverge de release.json", name)
        note(name in recorded_integrity and same_facts(item, recorded_integrity[name]), "Hashes registrados divergem entre release e integrity", name)
        artifact_details.append({"name": name, "size": item["size"], "sha256_recorded": item["sha256"], "whole_file_hash_recomputed": False})

    with zipfile.ZipFile(directory / "CatHorizon-Payload.zip") as archive:
        payload, payload_index = archive_index(archive, "package-manifest.json")
        inner_bytes = archive.read("engine/manifest.json")
        inner = json.loads(inner_bytes)
        inner_index = {"engine/" + item["path"]: item for item in inner["files"]}
        expected_engine = {name for name in payload_index if name.startswith("engine/") and name != "engine/manifest.json"}
        inner_errors = [name for name in expected_engine if name not in inner_index or not same_facts(payload_index[name], inner_index[name])]
        note(set(inner_index) == expected_engine and len(inner_index) == len(inner["files"]) and not inner_errors, "Manifesto interno do engine diverge do externo", inner_errors)
        note(payload_index["engine/manifest.json"]["sha256"] == sha256(inner_bytes), "Hash do manifesto engine diverge dos próprios bytes")
        engine = payload_index["engine/opencode-cli.exe"]
        host = payload_index.get("CatHorizon.exe")
        host_matches = host is not None and same_facts(host, native["artifact"])
        note(host_matches, "Host desktop no payload diverge da evidência de build")
        build_artifacts = release["sourceBuildEvidence"]["artifacts"]
        engine_matches = any(item["sha256"].lower() == engine["sha256"] and item["bytes"] == engine["size"] for item in build_artifacts)
        note(engine_matches, "Engine no payload não corresponde à evidência de compilação")
        note(smoke["engine_sha256"] == engine["sha256"] and smoke["version"] == payload["version"] and smoke["success"] is True, "Engine/versão divergem do smoke V5 concluído")
        note(engine["sha256"] != "e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503", "Engine de referência foi usado como produto")
        whisper = {"engine/" + item["path"].removeprefix("GambiarraInfinite/"): {"size": item["bytes"], "sha256": item["sha256"]} for item in originals["files"] if item["path"].startswith("GambiarraInfinite/deps/whisper/")}
        whisper_errors = [name for name, facts in whisper.items() if name not in payload_index or not same_facts(payload_index[name], facts)]
        note(len(whisper) == 16 and not whisper_errors, "Whisper difere do manifesto original já validado", whisper_errors)
        essentials = {
            "CatHorizon.exe", "CatHorizon-CLI.cmd", "bin/cathorizon.cmd", "LICENSE",
            "engine/opencode-cli.exe", "engine/manifest.json", "engine/deps/tor/tor.exe",
            "engine/deps/tor/geoip", "engine/deps/tor/geoip6", "engine/deps/tor/LICENSE",
            "engine/deps/impersonate/curl-impersonate.exe", "engine/deps/impersonate/LICENSE",
            "notices/Tor-LICENSE", "notices/RECOVERED-SOURCE.md", "notices/whisper.cpp-LICENSE",
            "notices/OpenAI-Whisper-LICENSE", "notices/SDL2-LICENSE.txt",
        }
        note(essentials <= payload_index.keys(), "Componente necessário ausente no payload", sorted(essentials - payload_index.keys()))
        tor_license_matches = same_facts(payload_index["engine/deps/tor/LICENSE"], payload_index["notices/Tor-LICENSE"])
        note(tor_license_matches, "Licença Tor diverge entre dependência e notices")
        recovered_notice = archive.read("notices/RECOVERED-SOURCE.md").decode("utf-8")

    with zipfile.ZipFile(directory / "CatHorizon-Source.zip") as archive:
        source, source_index = archive_index(archive, "source-manifest.json")
        origin_files = [
            "source/packages/v5-recovery/provenance.json", "source/packages/v5-recovery/integration.json",
            "source/packages/v5-recovery/resources.json", "source/packages/v5-web/provenance.json",
        ]
        metadata = {}
        for name in origin_files:
            raw = archive.read(name)
            note(source_index[name]["sha256"] == sha256(raw), "Hash da procedência arquivada não confere", name)
            metadata[name] = json.loads(raw)
        provenance = metadata[origin_files[0]]
        integration = metadata[origin_files[1]]
        resources = metadata[origin_files[2]]
        web = metadata[origin_files[3]]
        required = {"source/" + item["path"] for item in provenance["changes"]}
        required.update("source/" + item["path"] for item in resources["resources"])
        required.update("source/packages/v5-web/assets/" + item["path"] for item in web["files"])
        required.update("source/" + item["path"] for item in integration["manualAdaptations"])
        required.update({
            "source/packages/v5-web/provenance.json", "source/packages/v5-recovery/provenance.json",
            "source/packages/v5-recovery/resources.json", "source/script/smoke-v5.ps1",
            "source/script/check-v5.mjs", "source/LICENSE",
        })
        missing = sorted(required - source_index.keys())
        note(len(required) == integration["sourceArchive"]["requiredInputFiles"] and not missing, "Faltam inputs V5 requeridos ou contagem diverge", {"expected": integration["sourceArchive"]["requiredInputFiles"], "observed": len(required), "missing": missing})
        comparisons = [
            ("source/" + item["path"], item["finalSha256"], None)
            for item in integration["sourceModules"]
        ]
        comparisons.extend(("source/" + item["path"], item["sha256"], None) for item in integration["manualAdaptations"])
        comparisons.extend(("source/" + item["path"], item["sha256"], None) for item in resources["resources"])
        comparisons.extend(("source/packages/v5-web/assets/" + item["path"], item["sha256"], item["bytes"]) for item in web["files"])
        mismatches = [name for name, expected_hash, expected_size in comparisons if name not in source_index or source_index[name]["sha256"] != expected_hash or expected_size is not None and source_index[name]["size"] != expected_size]
        note(not mismatches, "Hash/size do manifesto de fontes diverge da procedência dos inputs", mismatches)
        own_components = {
            "native/desktop/Cargo.toml", "native/desktop/Cargo.lock", "native/desktop/build.rs",
            "native/desktop/src/main.rs", "native/desktop/ui/splash.html", "native/desktop/ui/window-icon.rgba",
            "native/installer/Cargo.toml", "native/installer/Cargo.lock", "native/installer/build.rs",
            "native/installer/src/main.rs", "assets/cathorizon.ico", "tools/build_release.ps1",
            "tools/package_release.py", "tools/make_source_archive.py", "tools/verify_release.py",
            "notices/RECOVERED-SOURCE.md", "LICENSE", "README.md",
        }
        note(own_components <= source_index.keys(), "Componente próprio necessário ausente no snapshot", sorted(own_components - source_index.keys()))
        forbidden = [name for name in source_index if set(part.casefold() for part in name.split("/")) & {".git", "node_modules", ".cathorizon-build", "target"}]
        note(not forbidden, "Dependências ou banco Git encontrados nos fontes", forbidden)
        original_hashes = {item["sha256"] for item in originals["files"] if item["path"] in {"GambiarraInfinite/GambiarraInfinite.exe", "GambiarraInfinite-V5-Setup.exe"}}
        original_hashes.add(provenance["artifact"]["sha256"])
        original_binaries = [name for name, item in source_index.items() if item["sha256"] in original_hashes]
        note(not original_binaries, "Executável original incluído como fonte", original_binaries)
        asset = smoke["checks"][2]["assets"][0]
        asset_path = "source/packages/v5-web/assets/" + asset["path"].lstrip("/")
        note(asset_path in source_index and same_facts(source_index[asset_path], asset), "Asset do smoke V5 diverge do snapshot de fontes", asset_path)
        versions_match = release["version"] == payload["version"] == integration["version"] == web["version"] == provenance["productVersion"]
        note(versions_match, "Versão do produto diverge entre as procedências")
        note(release["runtimeParityVerified"] is False and release["payload"]["parity_verified"] is False and integrity["runtime_parity_verified"] is False, "Paridade foi declarada sem comprovação")
        reference_origins = {
            "stored_source_fidelity": provenance["sourceMapFidelity"], "recovered_license_scope": provenance["licenses"],
            "web_representation": web["representation"], "host_origin": native["implementation_origin"],
            "recovered_notice_present": bool(recovered_notice.strip()),
        }

    return {
        "directory": str(directory), "material_issues": issues, "inventory_cross_checks_passed": not issues,
        "artifacts": artifact_details, "version": release["version"],
        "payload_files": len(payload_index), "source_files": len(source_index),
        "required_v5_inputs": len(required), "required_v5_inputs_missing": missing,
        "v5_hash_label_comparisons": len(comparisons), "v5_hash_label_mismatches": mismatches,
        "internal_engine_manifest_records": len(inner_index), "internal_engine_manifest_mismatches": inner_errors,
        "whisper_original_files_compared": len(whisper), "whisper_mismatches": whisper_errors,
        "engine_matches_source_build_and_smoke": engine_matches and smoke["engine_sha256"] == engine["sha256"],
        "engine_sha256_recorded": engine["sha256"], "host_matches_native_build_report": host_matches,
        "host_sha256_recorded": host["sha256"] if host else None,
        "tor_license_matches_notice": tor_license_matches, "origin": reference_origins,
        "runtime_parity_verified": False, "product_executed": False,
        "scope": "Leitura das tabelas ZIP, manifestos, quatro JSONs de procedência e avisos pequenos; hashes de grandes arquivos e embedding não foram repetidos. Os hashes de artefatos e bytes exatos embutidos são evidência do integrity-verification.json já existente.",
    }


class ReleaseCounterexamples(unittest.TestCase):
    def setUp(self) -> None:
        temporary_root = Path(os.environ.get("LOCALAPPDATA", tempfile.gettempdir())) / "Temp" / "opencode"
        self.temporary = tempfile.TemporaryDirectory(prefix="cathorizon-final-review-", dir=temporary_root if temporary_root.is_dir() else None)
        self.addCleanup(self.temporary.cleanup)
        self.directory = Path(self.temporary.name)
        self.engine = b"Motor sintetico, nunca executado."
        engine_manifest = {
            "schema_version": 1, "algorithm": "sha256",
            "files": [record("opencode-cli.exe", self.engine)],
        }
        self.payload = {
            "CatHorizon.exe": b"Desktop sintetico, nunca executado.",
            "CatHorizon-CLI.cmd": b"rem Fixture; nunca executar.\r\n",
            "bin/cathorizon.cmd": b"rem Alias sintetico; nunca executar.\r\n",
            "LICENSE": b"Licenca sintetica.\n",
            "notices/README.md": b"Avisos sinteticos.\n",
            "engine/opencode-cli.exe": self.engine,
            "engine/manifest.json": encoded(engine_manifest),
        }
        self.sources = {
            "README.md": b"Snapshot fonte publica e propria; nao e a fonte exata confirmada do V5.\n",
            "LICENSE": b"Licenca sintetica.\n",
            "source/LICENSE": b"Licenca sintetica do fork publico.\n",
            "source/packages/cli/src/index.ts": b"// Fonte publico sintetico.\n",
            "native/desktop/src/main.rs": b"// Fonte proprio sintetico.\n",
            "native/installer/src/main.rs": b"// Instalador proprio sintetico.\n",
            "tools/build_release.ps1": b"# Coordenador sintetico, nao executado.\n",
            "recovered/ui/index.html": b"<title>Recurso sintetico</title>",
            "recovered/installer/fixture.txt": b"Recurso sintetico do instalador.\n",
        }
        for name in (
            "AGENTS.md", "source/package.json", "source/bun.lock", "source/packages/cli/script/build.ts",
            "source/script/smoke-v5.ps1", "source/script/check-v5.mjs",
            "native/desktop/Cargo.toml", "native/desktop/Cargo.lock", "native/desktop/build.rs",
            "native/desktop/ui/splash.html", "native/desktop/ui/window-icon.rgba",
            "native/installer/Cargo.toml", "native/installer/Cargo.lock", "native/installer/build.rs",
            "native/installer/ui/index.html", "native/installer/ui/window-icon.rgba",
            "assets/cathorizon.ico", "assets/cathorizon-cat.svg", "assets/cathorizon-cat.png", "tools/build_source.ps1",
            "tools/build_native_desktop.ps1", "tools/build_installer.ps1", "tools/package_release.py",
            "tools/make_source_archive.py", "tools/verify_release.py", "notices/RECOVERED-SOURCE.md",
        ):
            self.sources[name] = b"Input sintetico de reconstrucao; nao executado.\n"
        source_name = "packages/cli/src/index.ts"
        source_hash = sha256(self.sources["source/" + source_name])
        asset = b"export const fixture = true;\n"
        self.sources["source/packages/v5-web/assets/_assets/entry.js"] = asset
        self.sources["source/packages/v5-recovery/provenance.json"] = encoded({
            "productVersion": "0.1.0", "changes": [{"path": source_name}],
        })
        self.sources["source/packages/v5-recovery/integration.json"] = encoded({
            "version": "0.1.0", "sourceModules": [{"path": source_name, "finalSha256": source_hash}],
            "manualAdaptations": [], "sourceArchive": {"requiredInputFiles": 8},
        })
        self.sources["source/packages/v5-recovery/resources.json"] = encoded({"resources": []})
        self.sources["source/packages/v5-web/provenance.json"] = encoded({
            "version": "0.1.0", "files": [{"path": "_assets/entry.js", "bytes": len(asset), "sha256": sha256(asset)}],
        })
        self.publish_fixture()
        initial = VERIFIER.verify(self.directory)
        self.assertTrue(initial["success"], "A entrega sintética inicial deve ser aprovada.")
        self.assertIs(initial["runtime_parity_verified"], False)

    def write_archive(self, filename: str, manifest_name: str, files: dict[str, bytes], *, payload: bool) -> None:
        manifest = {
            "schema_version": 1, "algorithm": "sha256", "name": "CatHorizon",
            "files": [record(name, data) for name, data in sorted(files.items())],
        }
        if payload:
            manifest.update({"version": "0.1.0", "architecture": "x86_64", "engine_origin": "caller-supplied", "engine_source_rebuild_verified": False})
        else:
            manifest.update({"upstream": "https://github.com/ArthurSimin/GambiarraInfinite", "upstream_commit": "0" * 40, "modified_working_tree": True})
        with zipfile.ZipFile(self.directory / filename, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            for name, data in files.items():
                archive.writestr(name, data)
            archive.writestr(manifest_name, encoded(manifest))

    def publish_fixture(self) -> None:
        """Recalcula ZIPs, embedding exato, release.json e SHA256SUMS."""
        self.write_archive("CatHorizon-Payload.zip", "package-manifest.json", self.payload, payload=True)
        self.write_archive("CatHorizon-Source.zip", "source-manifest.json", self.sources, payload=False)
        payload = (self.directory / "CatHorizon-Payload.zip").read_bytes()
        (self.directory / "CatHorizon-Setup.exe").write_bytes(b"Suporte sintetico; nao e um programa.\n" + payload + b"\nFim da fixture.")
        artifacts = []
        for name in ("CatHorizon-Payload.zip", "CatHorizon-Setup.exe", "CatHorizon-Source.zip"):
            data = (self.directory / name).read_bytes()
            artifacts.append({"path": str(self.directory / name), "size": len(data), "sha256": sha256(data)})
        release = {"name": "CatHorizon", "version": "0.1.0", "runtimeParityVerified": False, "artifacts": artifacts}
        (self.directory / "release.json").write_bytes(encoded(release))
        (self.directory / "SHA256SUMS").write_text("".join(item["sha256"] + "  " + Path(item["path"]).name + "\n" for item in artifacts), encoding="ascii")

    def assert_invalid_delivery_rejected(self, explanation: str) -> None:
        try:
            result = VERIFIER.verify(self.directory)
        except (OSError, ValueError, KeyError, StopIteration, zipfile.BadZipFile):
            return
        self.assertFalse(result.get("success"), explanation)

    def test_relatorio_distribuivel_independe_da_pasta_local(self) -> None:
        manifest = self.directory / "release.json"
        release = json.loads(manifest.read_bytes())
        for artifact in release["artifacts"]:
            artifact["path"] = Path(artifact["path"]).name
        manifest.write_bytes(encoded(release))
        output = self.directory / "integrity-verification.json"
        result = subprocess.run([sys.executable, "-I", "-B", "-X", "utf8", str(SUBJECT),
                                 str(self.directory), "--report", str(output)],
                                capture_output=True, check=True, timeout=30)
        local = json.loads(result.stdout)
        self.assertEqual(local["directory"], str(self.directory))
        self.assertEqual(json.loads(output.read_bytes()), {**local, "directory": "."})
        self.assertNotIn(self.directory.name, output.read_text(encoding="utf-8"))

    def test_manifesto_interno_engine_divergente_nao_aprova(self) -> None:
        inner = json.loads(self.payload["engine/manifest.json"])
        inner["files"][0]["sha256"] = "0" * 64
        self.payload["engine/manifest.json"] = encoded(inner)
        self.publish_fixture()
        self.assert_invalid_delivery_rejected("success=True apesar de engine/manifest.json conter hash diferente dos bytes reais de opencode-cli.exe.")

    def test_fontes_de_outra_versao_nao_aprovam(self) -> None:
        for name, key in (("v5-recovery/provenance.json", "productVersion"),
                          ("v5-recovery/integration.json", "version"),
                          ("v5-web/provenance.json", "version")):
            filename = "source/packages/" + name
            value = json.loads(self.sources[filename])
            value[key] = "5.0.0"
            self.sources[filename] = encoded(value)
        self.publish_fixture()
        self.assert_invalid_delivery_rejected("Os fontes 5.0.0 não podem validar o payload 0.1.0.")

    def test_payload_sem_desktop_nao_aprova(self) -> None:
        del self.payload["CatHorizon.exe"]
        self.publish_fixture()
        self.assert_invalid_delivery_rejected("success=True para o payload sem CatHorizon.exe, necessário ao aplicativo desktop.")

    def test_fontes_sem_codigo_publico_proprio_e_recursos_nao_aprovam(self) -> None:
        self.sources = {name: data for name, data in self.sources.items() if name in {"README.md", "LICENSE"}}
        self.publish_fixture()
        self.assert_invalid_delivery_rejected("success=True para CatHorizon-Source.zip contendo somente README.md e LICENSE, sem os componentes de reconstrução.")

    def test_asset_v5_declarado_ausente_nao_aprova(self) -> None:
        del self.sources["source/packages/v5-web/assets/_assets/entry.js"]
        self.publish_fixture()
        self.assert_invalid_delivery_rejected("O snapshot sem asset declarado na procedência não pode ser aprovado.")

    def test_modulo_v5_divergente_da_procedencia_nao_aprova(self) -> None:
        self.sources["source/packages/cli/src/index.ts"] += b"// Outra revisao.\n"
        self.publish_fixture()
        self.assert_invalid_delivery_rejected("O hash externo foi atualizado, mas a procedência V5 ainda aponta outra revisão.")


FINDINGS = (
    {
        "id": "FIN-001", "severity": "P2", "lines": [63, 66, 67, 69, 115],
        "summary": "O manifesto interno do engine não é validado.",
        "evidence": "engine/manifest.json declarava SHA-256 de zeros para opencode-cli.exe. O manifesto externo e os hashes da entrega foram atualizados corretamente; verify retornou success=True e inventory_verified=True.",
        "test": "test_manifesto_interno_engine_divergente_nao_aprova",
    },
    {
        "id": "FIN-002", "severity": "P2", "lines": [43, 44, 69, 115, 120],
        "summary": "Um payload sem o executável desktop recebe aprovação final.",
        "evidence": "CatHorizon.exe foi removido do ZIP e do manifesto; os hashes e o embedding foram recalculados. verify retornou success=True pois só exige engine/opencode-cli.exe na lista do payload.",
        "test": "test_payload_sem_desktop_nao_aprova",
    },
    {
        "id": "FIN-003", "severity": "P2", "lines": [43, 44, 52, 66, 116, 120],
        "summary": "Um arquivo de fontes sem componentes de reconstrução recebe aprovação final.",
        "evidence": "CatHorizon-Source.zip ficou somente com README.md e LICENSE. Código público, desktop, instalador, ferramentas e recursos necessários foram omitidos do ZIP e do manifesto. verify retornou success=True e sources.inventory_verified=True.",
        "test": "test_fontes_sem_codigo_publico_proprio_e_recursos_nao_aprovam",
    },
)


class RecordingResult(unittest.TextTestResult):
    def __init__(self, *args: object, **kwargs: object) -> None:
        super().__init__(*args, **kwargs)
        self.records: list[dict] = []

    def addSuccess(self, test: unittest.TestCase) -> None:
        super().addSuccess(test)
        self.records.append({"test": test.id().split(".")[-1], "status": "passed"})

    def addFailure(self, test: unittest.TestCase, error: tuple) -> None:
        super().addFailure(test, error)
        self.records.append({"test": test.id().split(".")[-1], "status": "failed", "detail": self._exc_info_to_string(error, test)})

    def addError(self, test: unittest.TestCase, error: tuple) -> None:
        super().addError(test, error)
        self.records.append({"test": test.id().split(".")[-1], "status": "error", "detail": self._exc_info_to_string(error, test)})


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report-json", type=Path)
    parser.add_argument("--report-md", type=Path)
    parser.add_argument("--inspect-release-only", type=Path, help="Acrescentar leitura de inventário real a relatório existente, sem repetir testes.")
    args = parser.parse_args()
    if args.inspect_release_only is not None:
        if args.report_json is None or args.report_md is None:
            parser.error("A leitura real exige --report-json e --report-md existentes.")
        report = json.loads(args.report_json.read_text(encoding="utf-8"))
        real = inspect_real_release(args.inspect_release_only)
        report["real_release"] = real
        report["real_release_command"] = "python -B -I tools/test_verify_release.py --inspect-release-only dist/release-5.0.0 --report-json analysis/final-review.json --report-md analysis/final-review.md"
        report["provenance_and_parity"]["source_scope"] = "Snapshot dos inputs próprios, da base pública e de fontes/JavaScript recuperados com origem por arquivo; frontend TSX e fontes nativos originais não recuperados. Não comprova identidade integral com os fontes V5 nem licença aberta sobre todo material recuperado."
        report["limitations"] = [value for value in report["limitations"] if not value.startswith("A validação da entrega real")]
        report["limitations"].append(real["scope"])
        args.report_json.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        original_md = args.report_md.read_text(encoding="utf-8")
        original_md = original_md.replace("Os contraexemplos mostram limites da aprovação por hashes e manifestos, sem demonstrar ocorrência dessas omissões na entrega real ainda em compilação.", "Os contraexemplos mostram limites da aprovação por hashes e manifestos. A conferência posterior da entrega concluída está registrada abaixo.")
        original_md = original_md.replace("Snapshot dos fontes públicos do fork e dos fontes próprios CatHorizon; não é fonte exata V5 confirmada.", report["provenance_and_parity"]["source_scope"])
        old_limit = "- A validação da entrega real e de seus componentes permanece fora desta execução: o build está em andamento e o sinal do ZIP final ainda não foi recebido. Não houve polling de arquivos.\n"
        original_md = original_md.replace(old_limit, "")
        lines = [
            "", "## Entrega real concluída: release-5.0.0", "",
            f"Conferência de inventários: {'aprovada, sem omissões materiais identificadas' if not real['material_issues'] else 'divergências identificadas'}. Versão {real['version']}; {real['payload_files']} arquivos de payload e {real['source_files']} de fontes.", "",
            f"Os {real['required_v5_inputs']} inputs necessários estão no snapshot. As {real['v5_hash_label_comparisons']} comparações de hashes/tamanhos entre manifestos de procedência e inventário não apresentaram divergências. Isso compara rótulos de hash; não recompila nem recalcula os hashes dos conteúdos grandes.", "",
            f"Manifesto interno do engine: {real['internal_engine_manifest_records']} registros compatíveis com o externo. Whisper: {real['whisper_original_files_compared']} arquivos compatíveis com o manifesto original já validado. Tor, licença e avisos necessários presentes. Engine e host correspondem aos hashes registrados nos respectivos builds; engine também corresponde ao smoke V5 concluído.", "",
            report["provenance_and_parity"]["source_scope"], "",
            "Todas as flags de paridade conferidas permanecem False. Os três limites sintéticos não foram observados nos inventários desta entrega.", "", real["scope"], "",
        ]
        for issue in real["material_issues"]:
            lines.append(f"- {issue['problem']}: {json.dumps(issue['detail'], ensure_ascii=False)}")
        lines.extend(["", "```powershell", report["real_release_command"], "```", ""])
        args.report_md.write_text(original_md + "\n".join(lines), encoding="utf-8")
        print(json.dumps({key: real[key] for key in ("material_issues", "version", "payload_files", "source_files", "required_v5_inputs", "required_v5_inputs_missing", "v5_hash_label_comparisons", "v5_hash_label_mismatches", "internal_engine_manifest_records", "whisper_original_files_compared", "engine_matches_source_build_and_smoke", "host_matches_native_build_report")}, ensure_ascii=True))
        return 1 if real["material_issues"] else 0
    paths = {"tools/verify_release.py": SUBJECT, "tools/build_release.ps1": COORDINATOR}
    before = {name: sha256(path.read_bytes()) for name, path in paths.items()}
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(ReleaseCounterexamples)
    result = unittest.TextTestRunner(verbosity=2, resultclass=RecordingResult).run(suite)
    after = {name: sha256(path.read_bytes()) for name, path in paths.items()}
    failed = {item["test"] for item in result.records if item["status"] == "failed"}
    findings = [finding for finding in FINDINGS if finding["test"] in failed]
    report = {
        "schema_version": 1,
        "command": "python -B -I tools/test_verify_release.py --report-json analysis/final-review.json --report-md analysis/final-review.md",
        "subjects_sha256_before": before, "subjects_sha256_after": after,
        "subjects_unchanged": before == after,
        "tests_run": result.testsRun, "failures": len(result.failures), "errors": len(result.errors),
        "successful": result.wasSuccessful() and before == after,
        "findings": findings, "tests": result.records,
        "provenance_and_parity": {
            "source_scope": "Snapshot dos fontes públicos do fork e dos fontes próprios CatHorizon; não é fonte exata V5 confirmada.",
            "runtime_parity_verified": False,
            "observed": "verify_release retorna runtime_parity_verified=False; build_release grava runtimeParityVerified=False. O coordenador vincula SourceBuildReport ao hash do engine fornecido e exige sucesso do verificador antes de integrityVerified=True.",
        },
        "limitations": [
            "A contagem inclui os contratos de rejeição e o teste de portabilidade do relatório de integridade.",
            "Todas as entradas e saídas dos testes são temporárias. O carrier sintético contém o payload exato e não é um executável; nenhum programa de produto foi iniciado.",
            "Nenhum builder, packager, arquivo original, serviço, provedor, modelo ou rede externa foi executado ou alterado.",
            "A validação da entrega real e de seus componentes é separada desta execução sintética.",
            "A leitura de build_release.ps1 foi estática; não houve execução do coordenador ou edição dos scripts revisados.",
        ],
    }
    if args.report_json is not None:
        args.report_json.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if args.report_md is not None:
        lines = ["# Revisão final da entrega", "", f"{result.testsRun} testes sintéticos; {len(result.failures)} falhas; {len(result.errors)} erros. Scripts preservados durante os testes: {'sim' if before == after else 'houve alteração externa'}.", "", "## Falhas reproduzidas", ""]
        for finding in findings:
            lines.extend([
                f"### {finding['id']} — {finding['severity']}: {finding['summary']}", "",
                "`tools/verify_release.py`, linhas " + ", ".join(str(line) for line in finding["lines"]) + ".", "",
                finding["evidence"], "", f"Verificação: `{finding['test']}`.", "",
            ])
        lines.extend([
            "## Origem e alcance", "", report["provenance_and_parity"]["source_scope"], "",
            report["provenance_and_parity"]["observed"], "",
            "Os contraexemplos testam a rejeição de entregas inconsistentes. A distribuição real requer verificação própria.", "",
            "## Reprodução", "", "```powershell", report["command"], "```", "",
            "## Hashes revisados", "",
        ])
        lines.extend(f"- `{name}`: `{value}`." for name, value in before.items())
        lines.extend(["", "## Limitações", ""])
        lines.extend(f"- {limitation}" for limitation in report["limitations"])
        args.report_md.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return 0 if report["successful"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
