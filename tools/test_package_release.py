#!/usr/bin/env python3
"""Testes de contrato do empacotador, usando somente arquivos sintéticos.

Executar de CatHorizon, sem criar __pycache__:
    python -B -I tools/test_package_release.py
    python -B -I tools/test_package_release.py --report-json analysis/package-validation.json --report-md analysis/package-validation.md

Nenhum PE é executado. Compilação Python, ZIPs e dados de teste ficam em
TemporaryDirectory. Os relatórios são as únicas saídas persistentes opcionais.
Falhas de contrato permanecem falhas de unittest, sem expectedFailure.
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import py_compile
import shutil
import struct
import subprocess
import sys
import tempfile
import unittest
from unittest import mock
import zipfile


SUBJECT_PATH = Path(__file__).with_name("package_release.py")
SPEC = importlib.util.spec_from_file_location("cathorizon_package_under_test", SUBJECT_PATH)
if SPEC is None or SPEC.loader is None:
    raise RuntimeError("Não foi possível carregar package_release.py.")
SUBJECT = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SUBJECT)


def sha256(data: bytes) -> str:
    """Calcula hashes independentes para conferir os manifestos do ZIP."""
    return hashlib.sha256(data).hexdigest()


def synthetic_pe(marker: bytes = b"sintetico") -> bytes:
    """Monta um PE32+ AMD64 mínimo; os testes nunca o iniciam."""
    data = bytearray(1024)
    data[:2] = b"MZ"
    struct.pack_into("<I", data, 0x3C, 0x80)
    struct.pack_into("<4sHHIIIHH", data, 0x80, b"PE\0\0", 0x8664, 1, 0, 0, 0, 0xF0, 0x22)
    optional = 0x98
    struct.pack_into("<H", data, optional, 0x20B)
    struct.pack_into("<I", data, optional + 4, 0x200)
    struct.pack_into("<I", data, optional + 16, 0x1000)
    struct.pack_into("<I", data, optional + 20, 0x1000)
    struct.pack_into("<Q", data, optional + 24, 0x140000000)
    struct.pack_into("<II", data, optional + 32, 0x1000, 0x200)
    struct.pack_into("<II", data, optional + 56, 0x2000, 0x200)
    struct.pack_into("<HH", data, optional + 68, 3, 0x8160)
    struct.pack_into("<QQQQ", data, optional + 72, 0x100000, 0x1000, 0x100000, 0x1000)
    struct.pack_into("<I", data, optional + 108, 16)
    section = optional + 0xF0
    struct.pack_into("<8sIIIIIIHHI", data, section, b".text\0\0\0", 1, 0x1000, 0x200, 0x200, 0, 0, 0, 0, 0x60000020)
    data[0x200] = 0xC3
    return bytes(data) + marker


class PackageReleaseContractTests(unittest.TestCase):
    """Exercita caminhos públicos e invariantes observáveis da publicação."""

    def setUp(self) -> None:
        self.temporary = tempfile.TemporaryDirectory(prefix="cathorizon-package-test-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.inputs = self.root / "inputs"
        self.inputs.mkdir()
        self.native = self.inputs / "native.exe"
        self.engine = self.inputs / "engine.exe"
        self.license = self.inputs / "LICENSE"
        self.native.write_bytes(synthetic_pe(b"desktop sintetico"))
        self.engine.write_bytes(synthetic_pe(b"motor sintetico"))
        self.license.write_text("Licença exclusiva do teste.\n", encoding="utf-8")
        self.output = self.root / "dist" / "release.zip"

    def arguments(self, **overrides: object) -> argparse.Namespace:
        """Usa uma licença temporária, nunca source/LICENSE do projeto."""
        values = {
            "native": self.native,
            "engine_cli": self.engine,
            "engine_deps": None,
            "whisper": None,
            "license": self.license,
            "stage": None,
            "output": self.output,
            "version": "0.0.0-contract-test",
        }
        values.update(overrides)
        return argparse.Namespace(**values)

    def snapshot_inputs(self) -> dict[str, str]:
        return {
            path.relative_to(self.inputs).as_posix(): sha256(path.read_bytes())
            for path in self.inputs.rglob("*") if path.is_file()
        }

    def assert_rejected(self, args: argparse.Namespace) -> None:
        """Uma recusa não pode publicar o ZIP de saída."""
        with self.assertRaises((OSError, ValueError)):
            SUBJECT.package(args)
        self.assertFalse(args.output.exists(), "A entrada recusada publicou um ZIP.")

    def make_directory_link(self, path: Path, target: Path) -> None:
        """Usa symlink ou junção local; remove somente a entrada criada."""
        try:
            path.symlink_to(target, target_is_directory=True)
        except OSError as error:
            if os.name != "nt":
                self.skipTest(f"Links indisponíveis: {error}")
            command = Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32" / "cmd.exe"
            result = subprocess.run(
                [str(command), "/d", "/c", "mklink", "/J", str(path), str(target)],
                capture_output=True, check=False,
            )
            if result.returncode != 0:
                self.skipTest("Sem permissão para criar symlink ou junção temporária.")

        def cleanup_link() -> None:
            try:
                if path.is_symlink():
                    path.unlink()
                else:
                    os.rmdir(path)
            except FileNotFoundError:
                pass

        self.addCleanup(cleanup_link)

    def test_zip_e_manifestos_conferem_tamanho_hash_e_conteudo(self) -> None:
        deps = self.inputs / "deps"
        (deps / "runtime").mkdir(parents=True)
        (deps / "runtime" / "config.json").write_bytes(b'{"fixture":true}\n')
        whisper = self.inputs / "whisper"
        whisper.mkdir()
        (whisper / "model.bin").write_bytes(b"modelo sintetico" * 70000)
        before = self.snapshot_inputs()
        result = SUBJECT.package(self.arguments(engine_deps=deps, whisper=whisper))
        self.assertEqual(result["sha256"], sha256(self.output.read_bytes()))
        with zipfile.ZipFile(self.output) as archive:
            self.assertIsNone(archive.testzip(), "Falha de CRC no ZIP.")
            self.assertEqual(len(archive.namelist()), len(set(archive.namelist())))
            manifest = json.loads(archive.read("package-manifest.json"))
            expected_names = set(archive.namelist()) - {"package-manifest.json"}
            self.assertEqual({record["path"] for record in manifest["files"]}, expected_names)
            for record in manifest["files"]:
                with self.subTest(path=record["path"]):
                    content = archive.read(record["path"])
                    self.assertEqual(record["size"], len(content))
                    self.assertEqual(record["sha256"], sha256(content))
            engine_manifest = json.loads(archive.read("engine/manifest.json"))
            expected_engine = {name.removeprefix("engine/") for name in expected_names if name.startswith("engine/") and name != "engine/manifest.json"}
            self.assertEqual({record["path"] for record in engine_manifest["files"]}, expected_engine)
            for record in engine_manifest["files"]:
                content = archive.read("engine/" + record["path"])
                self.assertEqual(record["size"], len(content))
                self.assertEqual(record["sha256"], sha256(content))
            self.assertEqual(archive.read("LICENSE"), self.license.read_bytes())
            self.assertEqual(archive.read("CatHorizon.exe"), self.native.read_bytes())
        self.assertEqual(self.snapshot_inputs(), before, "O empacotamento modificou entradas.")

    def test_zip_deterministico(self) -> None:
        SUBJECT.package(self.arguments())
        other = self.root / "second.zip"
        SUBJECT.package(self.arguments(output=other))
        self.assertEqual(self.output.read_bytes(), other.read_bytes())

    def test_launchers_compartilham_perfil_e_avisos_entram_no_manifesto(self) -> None:
        notices = self.inputs / "notices"
        notices.mkdir()
        notice = b"Aviso de dependencia sintetica.\n"
        (notices / "DEPENDENCIES.txt").write_bytes(notice)
        tor_notice = b"Licenca Tor sintetica para o contrato de pacote.\n"
        (notices / "Tor-LICENSE").write_bytes(tor_notice)
        deps = self.inputs / "network-deps"
        (deps / "tor").mkdir(parents=True)
        (deps / "tor" / "tor.exe").write_bytes(b"helper nao executado")
        SUBJECT.package(self.arguments(notices=notices, engine_deps=deps))
        with zipfile.ZipFile(self.output) as archive:
            launcher = archive.read("CatHorizon-CLI.cmd").decode("ascii")
            alias = archive.read("bin/cathorizon.cmd").decode("ascii")
            self.assertIn('set "XDG_ROOT=%LOCALAPPDATA%\\CatHorizon"', launcher)
            for role in ("CONFIG", "DATA", "CACHE", "STATE"):
                self.assertIn(f'set "XDG_{role}_HOME=%XDG_ROOT%\\{role.lower()}"', launcher)
            self.assertIn('set "OPENCODE_CONFIG_DIR=%XDG_CONFIG_HOME%\\opencode"', launcher)
            self.assertIn("LARPCODE_CURL_IMPERSONATE=", launcher)
            self.assertIn('if "%~1"=="-v" goto engine', launcher)
            self.assertIn('start-warp.ps1" >nul', launcher)
            self.assertIn('"%~dp0..\\CatHorizon-CLI.cmd" %*', alias)
            self.assertEqual(archive.read("notices/DEPENDENCIES.txt"), notice)
            self.assertEqual(archive.read("engine/deps/tor/LICENSE"), tor_notice)
            manifest = json.loads(archive.read("package-manifest.json"))
            records = {record["path"]: record for record in manifest["files"]}
            for name in ("bin/cathorizon.cmd", "notices/DEPENDENCIES.txt", "notices/CatHorizon-LICENSE", "engine/deps/tor/LICENSE"):
                self.assertEqual(records[name]["sha256"], sha256(archive.read(name)))

    def test_versao_padrao_le_source_version(self) -> None:
        expected = (SUBJECT.ROOT / "source" / "VERSION").read_text(encoding="utf-8").strip()
        self.assertEqual(SUBJECT.parser().get_default("version"), expected)

    def test_stage_corresponde_ao_zip(self) -> None:
        stage = self.root / "new-stage"
        SUBJECT.package(self.arguments(stage=stage))
        with zipfile.ZipFile(self.output) as archive:
            for name in archive.namelist():
                self.assertEqual(stage.joinpath(*name.split("/")).read_bytes(), archive.read(name))

    def test_caminhos_relativos_inseguros_recusados(self) -> None:
        unsafe = ("", "../escape", "/absolute", "C:/escape", "safe/../escape", "safe//file", "./file", "safe/./file", "safe/", "bad\x00name", r"safe\file")
        for name in unsafe:
            with self.subTest(path=repr(name)), self.assertRaises(ValueError):
                SUBJECT.relative_name(name)

    def test_colisao_de_maiusculas_recusada(self) -> None:
        mapping: dict[str, Path] = {}
        SUBJECT.add_file(mapping, "engine/deps/Runtime.bin", self.native)
        with self.assertRaises(ValueError):
            SUBJECT.add_file(mapping, "engine/deps/runtime.bin", self.engine)

    def test_arquivos_obrigatorios_ausentes_recusados(self) -> None:
        for argument in ("native", "engine_cli", "license"):
            with self.subTest(argument=argument):
                self.assert_rejected(self.arguments(**{argument: self.inputs / "ausente"}))

    def test_diretorios_opcionais_ausentes_recusados(self) -> None:
        for argument in ("engine_deps", "whisper"):
            with self.subTest(argument=argument):
                self.assert_rejected(self.arguments(**{argument: self.inputs / "ausente"}))

    def test_dll_e_arquitetura_incorreta_recusadas(self) -> None:
        for machine, flags in ((0x14C, 0x22), (0x8664, 0x2022), (0x8664, 0)):
            with self.subTest(machine=machine, flags=flags):
                content = bytearray(synthetic_pe())
                struct.pack_into("<H", content, 0x84, machine)
                struct.pack_into("<H", content, 0x96, flags)
                self.native.write_bytes(content)
                self.assert_rejected(self.arguments())

    def test_pe_truncado_recusado(self) -> None:
        """O COFF anuncia 240 bytes opcionais, mas o arquivo acaba antes deles."""
        self.native.write_bytes(synthetic_pe()[:0x80 + 26])
        self.assert_rejected(self.arguments())

    def test_magic_pe32_incompativel_com_amd64_recusada(self) -> None:
        content = bytearray(synthetic_pe())
        struct.pack_into("<H", content, 0x98, 0x10B)
        self.native.write_bytes(content)
        self.assert_rejected(self.arguments())

    def test_links_nas_entradas_explicitas_recusados(self) -> None:
        """Uma junção ancestral também deve ser recusada antes de resolve()."""
        link = self.root / "linked-inputs"
        self.make_directory_link(link, self.inputs)
        self.assert_rejected(self.arguments(native=link / "native.exe"))

    def test_link_na_raiz_de_dependencias_recusado(self) -> None:
        actual = self.inputs / "actual-deps"
        actual.mkdir()
        (actual / "runtime.bin").write_bytes(b"runtime sintetico")
        link = self.root / "linked-deps"
        self.make_directory_link(link, actual)
        self.assert_rejected(self.arguments(engine_deps=link))

    def test_link_aninhado_em_dependencias_recusado(self) -> None:
        deps = self.inputs / "deps-with-link"
        deps.mkdir()
        actual = self.inputs / "external-runtime"
        actual.mkdir()
        (actual / "runtime.bin").write_bytes(b"runtime externo sintetico")
        self.make_directory_link(deps / "alias", actual)
        self.assert_rejected(self.arguments(engine_deps=deps))

    def test_colisao_com_manifestos_gerados_recusada(self) -> None:
        """Injeta colisões na fronteira mapping/stage, sem tocar no produto."""
        for reserved in ("engine/manifest.json", "package-manifest.json"):
            with self.subTest(path=reserved):
                mapping = SUBJECT.build_mapping(self.arguments())
                mapping[reserved] = self.license
                with mock.patch.object(SUBJECT, "build_mapping", return_value=mapping):
                    self.assert_rejected(self.arguments())

    def test_manifesto_de_dependencia_nao_colide_com_manifesto_gerado(self) -> None:
        deps = self.inputs / "deps-manifest"
        deps.mkdir()
        payload = b'{"fixture":"dependency"}\n'
        (deps / "manifest.json").write_bytes(payload)
        SUBJECT.package(self.arguments(engine_deps=deps))
        with zipfile.ZipFile(self.output) as archive:
            self.assertEqual(archive.read("engine/deps/manifest.json"), payload)
            self.assertNotEqual(archive.read("engine/manifest.json"), payload)

    def test_colisao_entre_whisper_e_dependencias_recusada(self) -> None:
        deps = self.inputs / "overlap-deps"
        (deps / "whisper").mkdir(parents=True)
        (deps / "whisper" / "model.bin").write_bytes(b"um")
        whisper = self.inputs / "overlap-whisper"
        whisper.mkdir()
        (whisper / "model.bin").write_bytes(b"dois")
        self.assert_rejected(self.arguments(engine_deps=deps, whisper=whisper))

    def test_saida_existente_preservada(self) -> None:
        self.output.parent.mkdir()
        self.output.write_bytes(b"saida preexistente")
        with self.assertRaises(FileExistsError):
            SUBJECT.package(self.arguments())
        self.assertEqual(self.output.read_bytes(), b"saida preexistente")

    def test_stage_existente_preservado(self) -> None:
        stage = self.root / "existing-stage"
        stage.mkdir()
        marker = stage / "do-not-touch.txt"
        marker.write_bytes(b"preservar")
        self.assert_rejected(self.arguments(stage=stage))
        self.assertEqual(marker.read_bytes(), b"preservar")

    def test_saida_criada_antes_da_publicacao_nao_sobrescrita(self) -> None:
        """Simula outro produtor criando a saída depois da checagem inicial."""
        write_zip = SUBJECT.write_zip
        marker = b"artefato publicado por outro produtor"

        def publish_competing_output(stage: Path, temporary: Path) -> str:
            digest = write_zip(stage, temporary)
            with self.output.open("xb") as stream:
                stream.write(marker)
            return digest

        with mock.patch.object(SUBJECT, "write_zip", side_effect=publish_competing_output):
            try:
                SUBJECT.package(self.arguments())
            except (OSError, ValueError):
                pass
        self.assertEqual(
            self.output.read_bytes(), marker,
            "A publicação sobrescreveu uma saída criada por outro produtor.",
        )

    def test_temporario_preexistente_nao_removido(self) -> None:
        self.output.parent.mkdir()
        temporary = self.output.parent / f".{self.output.name}.{os.getpid()}.tmp"
        temporary.write_bytes(b"temporario de outra operacao")
        with self.assertRaises(FileExistsError):
            SUBJECT.package(self.arguments())
        self.assertTrue(temporary.exists(), "A limpeza apagou um temporário que não criou.")
        self.assertEqual(temporary.read_bytes(), b"temporario de outra operacao")

    def test_engine_referencia_exato_recusado(self) -> None:
        """Substitui só a constante em memória por um hash sintético conhecido."""
        with mock.patch.object(SUBJECT, "REFERENCE_ENGINE_HASH", sha256(self.engine.read_bytes())):
            self.assert_rejected(self.arguments())

    def test_engine_referencia_com_overlay_nao_rotulado_rebuild(self) -> None:
        """Adicionar bytes ao mesmo PE não é uma recompilação dos fontes."""
        reference = self.engine.read_bytes()
        self.engine.write_bytes(reference + b"overlay sem recompilacao")
        with mock.patch.object(SUBJECT, "REFERENCE_ENGINE_HASH", sha256(reference)):
            try:
                SUBJECT.package(self.arguments())
            except (OSError, ValueError):
                self.assertFalse(self.output.exists())
                return
        with zipfile.ZipFile(self.output) as archive:
            manifest = json.loads(archive.read("package-manifest.json"))
        self.assertNotEqual(
            manifest.get("engine_origin"), "rebuilt-source",
            "O mesmo motor com overlay foi declarado rebuilt-source sem recompilação.",
        )

    def test_help_sem_binarios_e_sem_saida(self) -> None:
        result = subprocess.run(
            [sys.executable, "-B", "-I", str(SUBJECT_PATH), "--help"],
            cwd=self.root, capture_output=True, check=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(b"--native", result.stdout)
        self.assertIn(b"--engine-cli", result.stdout)
        self.assertFalse(self.output.exists())

    def test_pycompile_somente_em_diretorio_temporario(self) -> None:
        destination = self.root / "package_release.pyc"
        py_compile.compile(str(SUBJECT_PATH), cfile=str(destination), doraise=True)
        self.assertTrue(destination.is_file())


FINDINGS = (
    {
        "id": "PKG-001", "severity": "P1", "lines": [211, 212, 291],
        "summary": "A publicação sobrescreve saída criada após a checagem inicial.",
        "cause": "exists() e os.replace() não formam uma publicação exclusiva; os.replace substitui o artefato concorrente.",
        "tests": ["test_saida_criada_antes_da_publicacao_nao_sobrescrita"],
    },
    {
        "id": "PKG-002", "severity": "P2", "lines": [167, 168, 175, 178, 181],
        "summary": "resolve(strict=True) elimina links das entradas antes da validação.",
        "cause": "Junções ou symlinks nos argumentos são resolvidos antes de checked_regular_file/checked_directory; o empacotador aceita os destinos.",
        "tests": ["test_links_nas_entradas_explicitas_recusados", "test_link_na_raiz_de_dependencias_recusado"],
    },
    {
        "id": "PKG-003", "severity": "P2", "lines": [285, 287, 292, 293, 294],
        "summary": "Uma falha ao abrir o temporário exclusivo apaga um arquivo preexistente.",
        "cause": "O nome temporário depende apenas de saída e PID; o finally remove o caminho mesmo quando write_zip falhou antes de criá-lo.",
        "tests": ["test_temporario_preexistente_nao_removido"],
    },
    {
        "id": "PKG-004", "severity": "P2", "lines": [148, 151, 152, 154, 155],
        "summary": "A validação aceita PE truncado e magic PE32 incompatível com AMD64.",
        "cause": "São exigidos somente 26 bytes após e_lfanew; SizeOfOptionalHeader, limites e magic PE32+ não são conferidos.",
        "tests": ["test_pe_truncado_recusado", "test_magic_pe32_incompativel_com_amd64_recusada"],
    },
    {
        "id": "PKG-005", "severity": "P2", "lines": [231, 232, 281],
        "summary": "Um overlay no motor de referência contorna o bloqueio e recebe origem rebuilt-source.",
        "cause": "Uma comparação com um único hash não comprova recompilação; o manifesto declara origem dos fontes incondicionalmente para qualquer outro hash.",
        "tests": ["test_engine_referencia_com_overlay_nao_rotulado_rebuild"],
    },
)


class RecordingResult(unittest.TextTestResult):
    """Registra resultados reais de unittest para relatórios reproduzíveis."""

    def __init__(self, *args: object, **kwargs: object) -> None:
        super().__init__(*args, **kwargs)
        self.records: list[dict[str, str]] = []

    def addSuccess(self, test: unittest.TestCase) -> None:
        super().addSuccess(test)
        self.records.append({"test": test.id().split(".")[-1], "status": "passed"})

    def addFailure(self, test: unittest.TestCase, err: tuple) -> None:
        super().addFailure(test, err)
        self.records.append({"test": test.id().split(".")[-1], "status": "failed", "detail": self._exc_info_to_string(err, test)})

    def addError(self, test: unittest.TestCase, err: tuple) -> None:
        super().addError(test, err)
        self.records.append({"test": test.id().split(".")[-1], "status": "error", "detail": self._exc_info_to_string(err, test)})

    def addSkip(self, test: unittest.TestCase, reason: str) -> None:
        super().addSkip(test, reason)
        self.records.append({"test": test.id().split(".")[-1], "status": "skipped", "detail": reason})


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report-json", type=Path)
    parser.add_argument("--report-md", type=Path)
    args = parser.parse_args()
    before = sha256(SUBJECT_PATH.read_bytes())
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(PackageReleaseContractTests)
    result = unittest.TextTestRunner(verbosity=2, resultclass=RecordingResult).run(suite)
    after = sha256(SUBJECT_PATH.read_bytes())
    failed = {record["test"] for record in result.records if record["status"] == "failed"}
    findings = [finding for finding in FINDINGS if any(test in failed for test in finding["tests"])]
    report = {
        "schema_version": 1,
        "subject": "tools/package_release.py",
        "subject_sha256_before": before,
        "subject_sha256_after": after,
        "subject_unchanged": before == after,
        "python": sys.version.split()[0],
        "command": "python -B -I tools/test_package_release.py --report-json analysis/package-validation.json --report-md analysis/package-validation.md",
        "tests_run": result.testsRun,
        "failures": len(result.failures),
        "errors": len(result.errors),
        "skipped": len(result.skipped),
        "successful": result.wasSuccessful() and before == after,
        "findings": findings,
        "tests": result.records,
        "limitations": [
            "Foram usados apenas PEs e dependências sintéticos temporários; nenhum executável de produto foi iniciado.",
            "O teste de referência substitui somente a constante de hash em memória; não usa nem altera o motor original.",
            "A disputa de publicação é reproduzida por um hook em write_zip; não depende de temporização probabilística.",
            "Colisões com manifestos gerados são injetadas na fronteira build_mapping/stage.",
            "A compilação Python grava o .pyc somente no diretório temporário; não foram repetidos testes do manifesto dos originais.",
        ],
    }
    if args.report_json is not None:
        args.report_json.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if args.report_md is not None:
        lines = [
            "# Validação do empacotador", "",
            f"Arquivo revisado: `tools/package_release.py`; SHA-256: `{before}`.",
            f"Arquivo preservado: {'sim' if before == after else 'NÃO'}.",
            f"Execução: {result.testsRun} testes, {len(result.failures)} falhas, {len(result.errors)} erros, {len(result.skipped)} ignorados.",
            "", "## Falhas reproduzidas", "",
        ]
        for finding in findings:
            locations = ", ".join(str(line) for line in finding["lines"])
            lines.extend([
                f"### {finding['id']} — {finding['severity']}: {finding['summary']}", "",
                f"Linhas: {locations}. {finding['cause']}", "",
                "Verificação: " + ", ".join(f"`{name}`" for name in finding["tests"]) + ".", "",
            ])
        lines.extend(["## Reprodução", "", "```powershell", report["command"], "```", "", "## Limitações", ""])
        lines.extend(f"- {limitation}" for limitation in report["limitations"])
        args.report_md.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return 0 if report["successful"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
