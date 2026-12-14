#!/usr/bin/env python3
"""Valida a entrega com uma cópia do arquivador e um repositório Git temporário.

Uso, a partir de CatHorizon:
    python -B -I tools/test_delivery.py --report-json analysis/delivery-validation.json --report-md analysis/delivery-validation.md

Não executa builders, scripts do fork, binários de produto ou os originais.
build_release.ps1 é lido e analisado pela AST do PowerShell, sem ser invocado.
Falhas de contrato são falhas reais de unittest, sem expectedFailure.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest import mock
import zipfile


PROJECT = Path(__file__).resolve().parents[1]
ARCHIVER_PATH = PROJECT / "tools" / "make_source_archive.py"
RELEASE_PATH = PROJECT / "tools" / "build_release.ps1"
ARCHIVER_BYTES = ARCHIVER_PATH.read_bytes()
GIT = Path(r"C:\Program Files\Git\cmd\git.exe")
POWERSHELL = Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32" / "WindowsPowerShell" / "v1.0" / "powershell.exe"
ORIGIN = "Snapshot dos fontes públicos do fork, das modificações locais e dos fontes próprios CatHorizon; não é a fonte exata confirmada do V5."
STATIC_EVIDENCE: dict = {}


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def powershell_literal(value: str) -> str:
    """Escapa uma string literal, sem interpolação de código ou variáveis."""
    return "'" + value.replace("'", "''") + "'"


class SourceArchiveTests(unittest.TestCase):
    """Todos os arquivos, commits e links destes testes são temporários."""

    def setUp(self) -> None:
        self.temporary = tempfile.TemporaryDirectory(prefix="cathorizon-delivery-test-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name) / "project"
        self.root.mkdir()
        self.source = self.root / "source"
        self.source.mkdir()
        self.output = self.root / "dist" / "sources.zip"
        self.script = self.root / "tools" / "make_source_archive.py"
        self.write("tools/make_source_archive.py", ARCHIVER_BYTES)
        self.write("native/desktop/src/main.rs", b"// Fonte proprio sintetico.\n")
        self.write("notices/fixture.txt", b"Aviso sintetico.\n")
        self.write("recovered/ui/asset.svg", b"<svg/>")
        self.write("recovered/installer/asset.txt", b"Recurso sintetico.\n")
        self.write("LICENSE", b"Licenca sintetica.\n")
        self.write("README.md", (ORIGIN + "\n").encode("utf-8"))
        self.write("source/.gitignore", b".ignored-cache/\nnode_modules/\n.cathorizon-build/\n")
        self.write("source/src/tracked.ts", b"export const fixture = 'commit';\n")
        self.write("source/removed.ts", b"// Removido na arvore de trabalho.\n")
        # Modern exports require an explicit integration inventory. Keep the
        # disposable tree valid before exercising archive/rollback counterexamples.
        self.write("source/packages/v5-recovery/integration.json", json.dumps({
            "version": "0.6.0", "deliveryInputs": [{
                "path": "tools/make_source_archive.py", "sha256": digest(ARCHIVER_BYTES),
                "bytes": len(ARCHIVER_BYTES),
            }],
        }).encode("utf-8"))
        environment = {key: value for key, value in os.environ.items() if not key.upper().startswith("GIT_")}
        global_config = self.root / "empty-gitconfig"
        global_config.write_bytes(b"")
        environment.update({
            "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": str(global_config),
            "GIT_TERMINAL_PROMPT": "0", "GIT_OPTIONAL_LOCKS": "0",
            "GIT_AUTHOR_NAME": "Teste CatHorizon", "GIT_COMMITTER_NAME": "Teste CatHorizon",
            "GIT_AUTHOR_EMAIL": "fixture@example.invalid", "GIT_COMMITTER_EMAIL": "fixture@example.invalid",
            "GIT_AUTHOR_DATE": "2026-12-06T00:00:00+00:00", "GIT_COMMITTER_DATE": "2026-12-06T00:00:00+00:00",
        })
        self.environment = environment
        environment_patch = mock.patch.dict(os.environ, environment, clear=True)
        environment_patch.start()
        self.addCleanup(environment_patch.stop)
        template = self.root / "empty-git-template"
        template.mkdir()
        self.git("init", "--quiet", "--template=" + str(template))
        self.git("add", "--all")
        self.git("commit", "--quiet", "--no-verify", "-m", "Base sintetica")
        self.commit = self.git("rev-parse", "HEAD").decode("ascii").strip()
        self.modified = b"export const fixture = 'modificado';\n"
        self.write("source/src/tracked.ts", self.modified)
        self.write("source/src/new.ts", b"// Fonte novo nao ignorado.\n")
        (self.source / "removed.ts").unlink()
        specification = importlib.util.spec_from_file_location("temporary_archiver", self.script)
        if specification is None or specification.loader is None:
            raise RuntimeError("Não foi possível carregar a cópia temporária do arquivador.")
        self.module = importlib.util.module_from_spec(specification)
        specification.loader.exec_module(self.module)
        self.assertEqual(self.module.ROOT, self.root)

    def write(self, relative: str, contents: bytes) -> Path:
        path = self.root.joinpath(*relative.split("/"))
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(contents)
        return path

    def git(self, *arguments: str) -> bytes:
        completed = subprocess.run(
            [str(GIT), "-c", "core.autocrlf=false", *arguments],
            cwd=self.source, env=self.environment, check=True, capture_output=True,
        )
        return completed.stdout

    def cli(self, output: Path | None = None) -> subprocess.CompletedProcess:
        return subprocess.run(
            [sys.executable, "-B", "-I", str(self.script), "--output", str(output or self.output)],
            cwd=self.root, env=self.environment, capture_output=True, check=False,
        )

    def make_directory_link(self, path: Path, target: Path) -> None:
        try:
            path.symlink_to(target, target_is_directory=True)
        except OSError as error:
            if os.name != "nt":
                self.skipTest(f"Links temporários indisponíveis: {error}")
            command = Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32" / "cmd.exe"
            result = subprocess.run([str(command), "/d", "/c", "mklink", "/J", str(path), str(target)], capture_output=True, check=False)
            if result.returncode:
                self.skipTest("Sem permissão para symlink ou junção temporária.")

        def cleanup_link() -> None:
            try:
                if path.is_symlink():
                    path.unlink()
                else:
                    os.rmdir(path)
            except FileNotFoundError:
                pass

        self.addCleanup(cleanup_link)

    def assert_refused(self) -> None:
        result = self.cli()
        self.assertNotEqual(result.returncode, 0, "O arquivador aceitou a entrada insegura.")
        self.assertFalse(self.output.exists(), "Uma entrada recusada deixou um arquivo publicado.")

    def test_cli_snapshot_manifesto_hash_e_fonte_modificada(self) -> None:
        before = {
            relative: path.read_bytes()
            for relative, path in self.module.source_files()
        }
        completed = self.cli()
        self.assertEqual(completed.returncode, 0, completed.stderr)
        result = json.loads(completed.stdout)
        self.assertEqual(result["sha256"], digest(self.output.read_bytes()))
        with zipfile.ZipFile(self.output) as archive:
            self.assertIsNone(archive.testzip())
            manifest = json.loads(archive.read("source-manifest.json"))
            records = manifest["files"]
            self.assertEqual(manifest["upstream_commit"], self.commit)
            self.assertTrue(manifest["modified_working_tree"])
            self.assertEqual({record["path"] for record in records}, set(before))
            self.assertEqual(set(archive.namelist()), set(before) | {"source-manifest.json"})
            self.assertEqual(archive.read("source/src/tracked.ts"), self.modified)
            self.assertIn("source/src/new.ts", archive.namelist())
            self.assertNotIn("source/removed.ts", archive.namelist())
            for record in records:
                data = archive.read(record["path"])
                self.assertEqual(record["size"], len(data))
                self.assertEqual(record["sha256"], digest(data))
                self.assertEqual(data, before[record["path"]])
            self.assertEqual(archive.read("README.md"), (ORIGIN + "\n").encode("utf-8"))
        self.assertEqual({relative: path.read_bytes() for relative, path in self.module.source_files()}, before)

    def test_diretorios_excluidos_e_ignorados_nao_entram(self) -> None:
        for relative in (
            "source/node_modules/vendor.bin", "source/.cathorizon-build/result.bin",
            "source/.ignored-cache/cache.bin", "source/dist/generated.bin",
            "native/desktop/node_modules/vendor.bin", "native/desktop/.cathorizon-build/result.bin",
            "native/desktop/.git/config", "tools/__pycache__/compiled.pyc",
            "recovered/vault/original.exe",
        ):
            self.write(relative, b"excluir")
        self.git("add", "--force", "node_modules/vendor.bin", ".cathorizon-build/result.bin", "dist/generated.bin")
        self.module.archive(self.output)
        with zipfile.ZipFile(self.output) as archive:
            forbidden = {".git", "node_modules", ".cathorizon-build", "dist", "__pycache__"}
            leaked = [name for name in archive.namelist() if set(name.split("/")) & forbidden or name.startswith("recovered/vault/") or ".ignored-cache/" in name]
        self.assertEqual(leaked, [])

    def test_relatorios_de_procedencia_entram_sem_perfis_ou_logs(self) -> None:
        report = b'{"source":"synthetic fixture","secrets":false}\n'
        self.write("analysis/source-build.json", report)
        self.write("analysis/README.md", b"Procedencia sintetica.\n")
        self.write("analysis/github-preparation.json", b'{"files":0}\n')
        self.write("analysis/qa-090-enhancer/run-private/report.json", b"nao incluir")
        self.write("analysis/runtime/profile/private.json", b"nao incluir")
        self.write("analysis/stdout.private.log", b"nao incluir")
        self.module.archive(self.output)
        with zipfile.ZipFile(self.output) as archive:
            self.assertEqual(archive.read("analysis/source-build.json"), report)
            self.assertIn("analysis/README.md", archive.namelist())
            self.assertNotIn("analysis/github-preparation.json", archive.namelist())
            self.assertNotIn("analysis/qa-090-enhancer/run-private/report.json", archive.namelist())
            self.assertNotIn("analysis/runtime/profile/private.json", archive.namelist())
            self.assertNotIn("analysis/stdout.private.log", archive.namelist())

    def test_relatorios_publicos_anonimizam_caminhos_inclusive_json_aninhado(self) -> None:
        original = json.dumps({
            "project": str(self.root / "analysis" / "result.json"),
            "outside": str(Path.home() / "AppData" / "Local" / "example"),
            "nested": json.dumps({"path": str(self.root / "nested")}),
            "url": "https://github.com/Drakksz/CatHorizon", "count": 38, "passed": True,
        }).encode("utf-8")
        report = self.write("analysis/public-paths.json", original)
        exported = self.module.public_report_content("analysis/public-paths.json", original)
        value = json.loads(exported)
        self.assertTrue(value["project"].startswith("${PROJECT_ROOT}"))
        self.assertTrue(value["outside"].startswith("${USER_HOME}"))
        self.assertTrue(json.loads(value["nested"])["path"].startswith("${PROJECT_ROOT}"))
        self.assertEqual((value["count"], value["passed"]), (38, True))
        self.assertEqual(value["url"], "https://github.com/Drakksz/CatHorizon")
        self.assertEqual(self.module.public_report_content("analysis/public-paths.json", exported), exported)
        self.module.archive(self.output)
        with zipfile.ZipFile(self.output) as archive:
            self.assertEqual(archive.read("analysis/public-paths.json"), exported)
            entry = next(item for item in json.loads(archive.read("source-manifest.json"))["files"]
                if item["path"] == "analysis/public-paths.json")
            self.assertEqual((entry["size"], entry["sha256"]), (len(exported), digest(exported)))
        self.assertEqual(report.read_bytes(), original)

    def test_exclusoes_source_independem_de_maiusculas_no_windows(self) -> None:
        self.write("source/NODE_MODULES/vendor.bin", b"dependencia instalada")
        self.write("source/.CATHORIZON-BUILD/result.bin", b"saida de compilacao")
        self.git("add", "--force", "NODE_MODULES/vendor.bin", ".CATHORIZON-BUILD/result.bin")
        self.module.archive(self.output)
        with zipfile.ZipFile(self.output) as archive:
            leaked = [name for name in archive.namelist() if set(part.casefold() for part in name.split("/")) & {"node_modules", ".cathorizon-build"}]
        self.assertEqual(leaked, [], "Diretórios excluídos entraram no snapshot com outra capitalização.")

    def test_exclusoes_native_independem_de_maiusculas_no_windows(self) -> None:
        for relative in ("native/NODE_MODULES/vendor.bin", "native/.CATHORIZON-BUILD/result.bin", "native/.GIT/config"):
            self.write(relative, b"excluir")
        self.module.archive(self.output)
        with zipfile.ZipFile(self.output) as archive:
            leaked = [name for name in archive.namelist() if set(part.casefold() for part in name.split("/")) & {".git", "node_modules", ".cathorizon-build"}]
        self.assertEqual(leaked, [], "Diretórios excluídos entraram nos fontes próprios com outra capitalização.")

    def test_arquivo_git_de_worktree_nao_entra(self) -> None:
        self.write("native/desktop/.git", b"gitdir: C:/fixture/repositorio/.git/worktrees/desktop\n")
        self.module.archive(self.output)
        with zipfile.ZipFile(self.output) as archive:
            self.assertNotIn("native/desktop/.git", archive.namelist(), "O ponteiro Git de worktree foi distribuído.")

    def test_link_aninhado_recusado_sem_modificar_destino(self) -> None:
        target = self.root / "external-link-target"
        target.mkdir()
        data = target / "marker.txt"
        data.write_bytes(b"destino preservado")
        link = self.root / "native" / "desktop" / "alias"
        self.make_directory_link(link, target)
        self.assert_refused()
        self.assertEqual(data.read_bytes(), b"destino preservado")
        self.assertTrue(link.exists())

    def test_link_em_source_recusado_sem_modificar_destino(self) -> None:
        target = self.root / "external-source-target"
        target.mkdir()
        data = target / "source.ts"
        data.write_bytes(b"// Destino preservado.\n")
        link = self.source / "linked-source"
        self.make_directory_link(link, target)
        self.assert_refused()
        self.assertEqual(data.read_bytes(), b"// Destino preservado.\n")

    def test_link_vazio_na_raiz_native_recusado(self) -> None:
        native = self.root / "native"
        original = self.root / "own-native-sources"
        native.rename(original)
        target = self.root / "empty-link-target"
        target.mkdir()
        self.make_directory_link(native, target)
        self.assert_refused()

    def test_erro_de_leitura_de_diretorio_interrompe_publicacao(self) -> None:
        private = self.root / "native" / "desktop" / "unreadable"
        private.mkdir()
        source = private / "required.rs"
        source.write_bytes(b"// Fonte necessario.\n")
        real_scandir = os.scandir

        def restricted_scandir(path: str | os.PathLike) -> os.ScandirIterator:
            if Path(path) == private:
                raise PermissionError("Falha de leitura sintetica em native/desktop/unreadable.")
            return real_scandir(path)

        with mock.patch.object(self.module.os, "scandir", side_effect=restricted_scandir):
            try:
                self.module.archive(self.output)
            except (OSError, ValueError):
                self.assertFalse(self.output.exists())
                return
        with zipfile.ZipFile(self.output) as archive:
            self.assertIn(
                "native/desktop/unreadable/required.rs", archive.namelist(),
                "O ZIP foi publicado com sucesso omitindo um diretório que gerou PermissionError.",
            )

    def test_licenca_ausente_interrompe_publicacao(self) -> None:
        (self.root / "LICENSE").unlink()
        self.assert_refused()

    def test_saida_existente_preservada(self) -> None:
        self.output.parent.mkdir()
        self.output.write_bytes(b"arquivo existente")
        completed = self.cli()
        self.assertNotEqual(completed.returncode, 0)
        self.assertEqual(self.output.read_bytes(), b"arquivo existente")

    def test_saida_criada_entre_checagem_e_publicacao_preservada(self) -> None:
        real_link = os.link
        marker = b"arquivo publicado por outra operacao"

        def competing_link(source: Path, destination: Path) -> None:
            destination.write_bytes(marker)
            real_link(source, destination)

        with mock.patch.object(self.module.os, "link", side_effect=competing_link):
            with self.assertRaises(FileExistsError):
                self.module.archive(self.output)
        self.assertEqual(self.output.read_bytes(), marker)

    def test_zip_deterministico(self) -> None:
        other = self.root / "dist" / "second.zip"
        self.module.archive(self.output)
        self.module.archive(other)
        self.assertEqual(self.output.read_bytes(), other.read_bytes())

    def test_fonte_modificada_apos_copia_interrompe_publicacao(self) -> None:
        original_git = self.module.git
        status_calls = 0

        def change_after_copy(*arguments: str) -> bytes:
            nonlocal status_calls
            if arguments and arguments[0] == "status":
                status_calls += 1
                if status_calls == 2:
                    self.write("source/src/tracked.ts", b"// Alterado depois da copia no ZIP.\n")
            return original_git(*arguments)

        with mock.patch.object(self.module, "git", side_effect=change_after_copy):
            with self.assertRaises((OSError, ValueError)):
                self.module.archive(self.output)
        self.assertFalse(self.output.exists())

    def test_snapshot_exportado_pode_ser_rearquivado_sem_banco_git(self) -> None:
        first = self.root / "first.zip"
        self.module.archive(first)
        with zipfile.ZipFile(first) as archive:
            manifest = archive.read("source-manifest.json")
        self.write("source-manifest.json", manifest)
        (self.source / ".git").rename(self.root / "preserved-git-metadata")
        self.write("source/src/added-after-export.ts", b"// Novo fonte apos exportacao.\n")
        self.write("source/node_modules/private.bin", b"excluir")
        self.module.archive(self.output)
        self.assertFalse((self.source / ".git").exists())
        with zipfile.ZipFile(self.output) as archive:
            self.assertEqual(json.loads(archive.read("source-manifest.json"))["upstream_commit"], self.commit)
            self.assertIn("source/src/added-after-export.ts", archive.namelist())
            self.assertNotIn("source/node_modules/private.bin", archive.namelist())


class ReleaseIntegrationTests(unittest.TestCase):
    """Analisa o coordenador sem executar o script ou qualquer builder."""

    def test_ast_builders_em_processos_separados_com_falha_interrompendo(self) -> None:
        command = """
$tokens=$null
$errors=$null
$ast=[System.Management.Automation.Language.Parser]::ParseFile(PATH_LITERAL,[ref]$tokens,[ref]$errors)
$commands=$ast.FindAll({param($node) $node -is [System.Management.Automation.Language.CommandAst]},$true)
$calls=@($commands | Where-Object {$_.CommandElements.Count -gt 0 -and $_.CommandElements[0].Extent.Text -eq '$powershell'} | ForEach-Object {[ordered]@{line=$_.Extent.StartLineNumber;operator=$_.InvocationOperator.ToString();text=$_.Extent.Text}})
$assignment=$ast.FindAll({param($node) $node -is [System.Management.Automation.Language.AssignmentStatementAst] -and $node.Left.Extent.Text -eq '$sourceArguments'},$true)
[ordered]@{parse_errors=@($errors | ForEach-Object {$_.Message});calls=$calls;source_arguments=@($assignment | ForEach-Object {$_.Extent.Text});dot_sourcing=@($commands | Where-Object {$_.InvocationOperator.ToString() -eq 'Dot'}).Count} | ConvertTo-Json -Depth 6 -Compress
""".replace("PATH_LITERAL", powershell_literal(str(RELEASE_PATH)))
        encoded = base64.b64encode(command.encode("utf-16-le")).decode("ascii")
        result = subprocess.run([str(POWERSHELL), "-NoProfile", "-NonInteractive", "-EncodedCommand", encoded], capture_output=True, check=False)
        self.assertEqual(result.returncode, 0, result.stderr)
        evidence = json.loads(result.stdout)
        STATIC_EVIDENCE.update(evidence)
        self.assertEqual(evidence["parse_errors"], [])
        self.assertEqual(evidence["dot_sourcing"], 0)
        self.assertEqual(len(evidence["calls"]), 3)
        source_arguments = "\n".join(evidence["source_arguments"])
        self.assertIn("build_source.ps1", source_arguments)
        self.assertIn("-NoProfile", source_arguments)
        self.assertIn("-File", source_arguments)
        script_lines = RELEASE_PATH.read_text(encoding="utf-8-sig").splitlines()
        call_text = "\n".join(call["text"] for call in evidence["calls"])
        self.assertIn("build_native_desktop.ps1", call_text)
        self.assertIn("build_installer.ps1", call_text)
        for call in evidence["calls"]:
            self.assertEqual(call["operator"], "Ampersand")
            following = "\n".join(script_lines[call["line"]:call["line"] + 2])
            self.assertIn("$LASTEXITCODE -ne 0", following)
            self.assertIn("throw", following)


FINDINGS = (
    {
        "id": "DEL-001", "severity": "P2", "subject": "tools/make_source_archive.py", "lines": [25, 55, 74],
        "summary": "As exclusões não reconhecem variações de maiúsculas no Windows.",
        "evidence": "NODE_MODULES e .CATHORIZON-BUILD rastreados no mini-repositório, além de .GIT/NODE_MODULES/.CATHORIZON-BUILD nos fontes próprios, foram incluídos no ZIP.",
        "tests": ["test_exclusoes_source_independem_de_maiusculas_no_windows", "test_exclusoes_native_independem_de_maiusculas_no_windows"],
    },
    {
        "id": "DEL-002", "severity": "P2", "subject": "tools/make_source_archive.py", "lines": [68, 74, 76, 79],
        "summary": "Um arquivo .git de worktree é distribuído no snapshot.",
        "evidence": "native/desktop/.git contendo gitdir: foi incluído; o filtro fora de source/ só remove subdiretórios, não os arquivos especiais de controle Git.",
        "tests": ["test_arquivo_git_de_worktree_nao_entra"],
    },
    {
        "id": "DEL-003", "severity": "P2", "subject": "tools/make_source_archive.py", "lines": [68, 127, 135],
        "summary": "Erros de leitura em diretórios próprios são ignorados e o ZIP incompleto é publicado.",
        "evidence": "PermissionError injetado somente em os.scandir de native/desktop/unreadable foi silenciado pelo os.walk sem onerror; required.rs foi omitido e o arquivamento terminou com sucesso.",
        "tests": ["test_erro_de_leitura_de_diretorio_interrompe_publicacao"],
    },
    {
        "id": "DEL-004", "severity": "P3", "subject": "tools/make_source_archive.py", "lines": [65, 66, 68, 70],
        "summary": "Uma raiz native ligada a diretório vazio é aceita e os fontes nativos são omitidos.",
        "evidence": "A raiz native foi substituída por link temporário para diretório vazio. A CLI publicou o snapshot sem rejeitar o link, enquanto os testes de links aninhados foram recusados.",
        "tests": ["test_link_vazio_na_raiz_native_recusado"],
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

    def addSkip(self, test: unittest.TestCase, reason: str) -> None:
        super().addSkip(test, reason)
        self.records.append({"test": test.id().split(".")[-1], "status": "skipped", "detail": reason})


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report-json", type=Path)
    parser.add_argument("--report-md", type=Path)
    args = parser.parse_args()
    subjects = {"tools/make_source_archive.py": ARCHIVER_PATH, "tools/build_release.ps1": RELEASE_PATH}
    before = {name: digest(path.read_bytes()) for name, path in subjects.items()}
    suite = unittest.TestSuite([
        unittest.defaultTestLoader.loadTestsFromTestCase(SourceArchiveTests),
        unittest.defaultTestLoader.loadTestsFromTestCase(ReleaseIntegrationTests),
    ])
    result = unittest.TextTestRunner(verbosity=2, resultclass=RecordingResult).run(suite)
    after = {name: digest(path.read_bytes()) for name, path in subjects.items()}
    failed = {record["test"] for record in result.records if record["status"] == "failed"}
    findings = [finding for finding in FINDINGS if any(test in failed for test in finding["tests"])]
    report = {
        "schema_version": 1,
        "origin": ORIGIN,
        "python": sys.version.split()[0],
        "command": "python -B -I tools/test_delivery.py --report-json analysis/delivery-validation.json --report-md analysis/delivery-validation.md",
        "subjects_sha256_before": before,
        "subjects_sha256_after": after,
        "subjects_unchanged_during_tests": before == after,
        "archiver_copy_sha256": digest(ARCHIVER_BYTES),
        "tests_run": result.testsRun,
        "failures": len(result.failures),
        "errors": len(result.errors),
        "skipped": len(result.skipped),
        "successful": result.wasSuccessful() and before == after,
        "findings": findings,
        "tests": result.records,
        "build_release_static_evidence": STATIC_EVIDENCE,
        "limitations": [
            "O arquivador foi executado somente como cópia em repositórios Git locais temporários; nenhum acesso de rede foi necessário.",
            "build_release.ps1 e os builders foram lidos; somente a AST de build_release.ps1 foi analisada por PowerShell, sem executar qualquer builder.",
            "A recusa de publicação concorrente foi testada com criação determinística da saída imediatamente antes de os.link.",
            "O teste de erro de leitura injeta PermissionError em os.scandir para um único diretório temporário; não altera permissões de arquivos reais.",
            "A verificação dos originais e a bateria do empacotador anterior não foram repetidas; recovered/source/native reais não foram modificados.",
            "Hash inicial de build_release.ps1 durante a primeira leitura: f728fcea9491339604e5cbb6eff0452af7d1a3044bc141a1f3e47765c5637525. Uma atualização externa adicionou --notices antes dos testes; a análise AST usa a revisão indicada nos hashes deste relatório.",
        ],
    }
    if args.report_json is not None:
        args.report_json.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if args.report_md is not None:
        lines = [
            "# Validação da entrega", "", ORIGIN, "",
            f"Execução: {result.testsRun} testes; {len(result.failures)} falhas; {len(result.errors)} erros; {len(result.skipped)} ignorados.",
            f"Scripts preservados durante os testes: {'sim' if before == after else 'houve mudança externa; conferir hashes'}.", "",
            "## Falhas reproduzidas", "",
        ]
        for finding in findings:
            locations = ", ".join(str(line) for line in finding["lines"])
            lines.extend([
                f"### {finding['id']} — {finding['severity']}: {finding['summary']}", "",
                f"`{finding['subject']}`, linhas {locations}.", "", finding["evidence"], "",
                "Verificação: " + ", ".join(f"`{test}`" for test in finding["tests"]) + ".", "",
            ])
        lines.extend([
            "## Integração observada sem builds", "",
            "A AST confirma três invocações de `$powershell`, sem dot-sourcing: build_source.ps1, build_native_desktop.ps1 e build_installer.ps1. Cada chamada é seguida por teste de `$LASTEXITCODE` e `throw`.", "",
            "O snapshot sintético incluiu a versão modificada de fonte rastreada, fonte nova, avisos, recursos recuperados sintéticos e código próprio. Os manifestos conferiram tamanho e SHA-256. A publicação com os.link preservou saída preexistente e saída criada entre a checagem e a publicação.", "",
            "## Reprodução", "", "```powershell", report["command"], "```", "",
            "## Hashes dos scripts revisados", "",
        ])
        lines.extend(f"- `{name}`: `{value}`." for name, value in before.items())
        lines.extend(["", "## Limitações", ""])
        lines.extend(f"- {limitation}" for limitation in report["limitations"])
        args.report_md.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return 0 if report["successful"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
