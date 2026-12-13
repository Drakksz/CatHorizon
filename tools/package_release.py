#!/usr/bin/env python3
"""Assemble verified CatHorizon Windows files into a deterministic ZIP package.

This tool copies build outputs and caller-selected runtime files. It never
executes them, accesses the network, or modifies the supplied original tree.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import shutil
import stat
import struct
import sys
import tempfile
import zipfile
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
BLOCK_SIZE = 1024 * 1024
REPARSE_POINT = getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400)
REFERENCE_ENGINE_HASH = "e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503"


def relative_name(value: str) -> str:
    """Accept only normalized portable paths inside the package."""
    path = PurePosixPath(value)
    if (
        not value
        or "\\" in value
        or "\x00" in value
        or path.is_absolute()
        or path.as_posix() != value
        or any(part in ("", ".", "..") or ":" in part for part in path.parts)
    ):
        raise ValueError(f"Caminho de pacote inválido: {value!r}.")
    return value


def checked_regular_file(path: Path) -> os.stat_result:
    """Reject links and Windows reparse points before reading a file."""
    for parent in reversed(path.parents):
        info = parent.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & REPARSE_POINT:
            raise ValueError(f"Link ou ponto de nova análise não permitido: {parent}.")
    info = path.lstat()
    if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & REPARSE_POINT:
        raise ValueError(f"Link ou ponto de nova análise não permitido: {path}.")
    if not stat.S_ISREG(info.st_mode):
        raise ValueError(f"Esperado arquivo regular: {path}.")
    return info


def checked_directory(path: Path) -> None:
    for parent in reversed(path.parents):
        info = parent.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & REPARSE_POINT:
            raise ValueError(f"Link ou ponto de nova análise não permitido: {parent}.")
    info = path.lstat()
    if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & REPARSE_POINT:
        raise ValueError(f"Link ou ponto de nova análise não permitido: {path}.")
    if not stat.S_ISDIR(info.st_mode):
        raise ValueError(f"Esperado diretório: {path}.")


def walk_files(root: Path) -> list[tuple[str, Path]]:
    """List regular files deterministically without following links."""
    checked_directory(root)
    result: list[tuple[str, Path]] = []
    stack = [root]
    seen: set[str] = set()
    while stack:
        directory = stack.pop()
        with os.scandir(directory) as entries:
            children = sorted(entries, key=lambda entry: entry.name.casefold(), reverse=True)
        for entry in children:
            path = Path(entry.path)
            info = entry.stat(follow_symlinks=False)
            if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & REPARSE_POINT:
                raise ValueError(f"Link ou ponto de nova análise não permitido: {path}.")
            if stat.S_ISDIR(info.st_mode):
                stack.append(path)
                continue
            if not stat.S_ISREG(info.st_mode):
                raise ValueError(f"Tipo de arquivo não suportado: {path}.")
            relative = path.relative_to(root).as_posix()
            relative_name(relative)
            key = relative.casefold()
            if key in seen:
                raise ValueError(f"Caminho ambíguo por diferença de maiúsculas: {relative}.")
            seen.add(key)
            result.append((relative, path))
    return sorted(result)


def add_file(
    mapping: dict[str, Path], package_path: str, source_path: Path
) -> None:
    package_path = relative_name(package_path)
    if package_path.casefold() in {key.casefold() for key in mapping}:
        raise ValueError(f"Caminho duplicado no pacote: {package_path}.")
    checked_regular_file(source_path)
    mapping[package_path] = source_path


def add_tree(mapping: dict[str, Path], source_root: Path, package_prefix: str) -> None:
    for relative, source_path in walk_files(source_root):
        add_file(mapping, f"{package_prefix}/{relative}", source_path)


def copy_hash(source: Path, destination: Path) -> dict[str, Any]:
    """Copy in bounded memory and verify the source stayed stable."""
    initial = checked_regular_file(source)
    digest = hashlib.sha256()
    count = 0
    with source.open("rb") as incoming, destination.open("xb") as outgoing:
        opened = os.fstat(incoming.fileno())
        identity = (initial.st_dev, initial.st_ino, initial.st_size, initial.st_mtime_ns)
        if identity != (opened.st_dev, opened.st_ino, opened.st_size, opened.st_mtime_ns):
            raise ValueError(f"Arquivo substituído antes da cópia: {source}.")
        while block := incoming.read(BLOCK_SIZE):
            outgoing.write(block)
            digest.update(block)
            count += len(block)
        outgoing.flush()
        os.fsync(outgoing.fileno())
        final = os.fstat(incoming.fileno())
    current = checked_regular_file(source)
    expected = (opened.st_dev, opened.st_ino, opened.st_size, opened.st_mtime_ns)
    if (
        expected != (final.st_dev, final.st_ino, final.st_size, final.st_mtime_ns)
        or expected != (current.st_dev, current.st_ino, current.st_size, current.st_mtime_ns)
        or count != current.st_size
    ):
        raise ValueError(f"Arquivo alterado durante a cópia: {source}.")
    return {"size": count, "sha256": digest.hexdigest()}


def validate_windows_executable(path: Path) -> None:
    """Require an AMD64 PE executable before accepting a Windows product file."""
    metadata = checked_regular_file(path)
    with path.open("rb") as stream:
        header = stream.read(64)
        if len(header) != 64 or header[:2] != b"MZ":
            raise ValueError(f"Executável PE inválido: {path}.")
        pe_offset = struct.unpack_from("<I", header, 0x3C)[0]
        if pe_offset < 64 or pe_offset + 24 > metadata.st_size:
            raise ValueError(f"Cabeçalho PE fora dos limites: {path}.")
        stream.seek(pe_offset)
        pe = stream.read(24)
        if pe[:4] != b"PE\0\0" or struct.unpack_from("<H", pe, 4)[0] != 0x8664:
            raise ValueError(f"Esperado executável PE AMD64: {path}.")
        flags = struct.unpack_from("<H", pe, 22)[0]
        if not flags & 0x0002 or flags & 0x2000:
            raise ValueError(f"Esperado aplicativo executável, não DLL: {path}.")
        section_count = struct.unpack_from("<H", pe, 6)[0]
        optional_size = struct.unpack_from("<H", pe, 20)[0]
        section_offset = pe_offset + 24 + optional_size
        if (
            not 1 <= section_count <= 96
            or optional_size < 112
            or section_offset + section_count * 40 > metadata.st_size
        ):
            raise ValueError(f"Cabeçalhos PE truncados ou inválidos: {path}.")
        optional = stream.read(optional_size)
        if len(optional) != optional_size or struct.unpack_from("<H", optional)[0] != 0x20B:
            raise ValueError(f"Esperado cabeçalho PE32+ completo: {path}.")
        directory_count = struct.unpack_from("<I", optional, 108)[0]
        if directory_count > (optional_size - 112) // 8:
            raise ValueError(f"Diretórios PE fora dos limites: {path}.")
        for _ in range(section_count):
            section = stream.read(40)
            raw_size, raw_offset = struct.unpack_from("<II", section, 16)
            if raw_size and (raw_offset < section_offset + section_count * 40 or raw_offset + raw_size > metadata.st_size):
                raise ValueError(f"Seção PE fora dos limites: {path}.")


def write_json(path: Path, value: Any) -> None:
    with path.open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(value, stream, ensure_ascii=False, indent=2, sort_keys=True)
        stream.write("\n")


def build_mapping(args: argparse.Namespace) -> dict[str, Path]:
    mapping: dict[str, Path] = {}
    native = args.native.absolute()
    engine_cli = args.engine_cli.absolute()
    validate_windows_executable(native)
    validate_windows_executable(engine_cli)
    add_file(mapping, "CatHorizon.exe", native)
    add_file(mapping, "engine/opencode-cli.exe", engine_cli)

    if args.engine_deps is not None:
        add_tree(mapping, args.engine_deps.absolute(), "engine/deps")

    if args.whisper is not None:
        whisper = args.whisper.absolute()
        add_tree(mapping, whisper, "engine/deps/whisper")
    if args.license is not None:
        add_file(mapping, "LICENSE", args.license.absolute())
    notices = getattr(args, "notices", None)
    if notices is not None:
        add_tree(mapping, notices.absolute(), "notices")
        add_file(mapping, "notices/CatHorizon-LICENSE", ROOT / "LICENSE")
        if "engine/deps/tor/tor.exe" in mapping and not any(
            name.startswith("engine/deps/tor/") and "license" in name.casefold()
            for name in mapping
        ):
            add_file(mapping, "engine/deps/tor/LICENSE", notices.absolute() / "Tor-LICENSE")

    required = {"CatHorizon.exe", "engine/opencode-cli.exe"}
    if not required.issubset(mapping):
        raise ValueError("Pacote incompleto: binário desktop ou motor ausente.")
    return mapping


def write_zip(stage: Path, destination: Path) -> str:
    digest = hashlib.sha256()
    raw = destination.open("x+b")
    try:
        with raw:
            with zipfile.ZipFile(raw, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
                for path in sorted(stage.rglob("*"), key=lambda item: item.relative_to(stage).as_posix()):
                    if not path.is_file():
                        continue
                    relative = relative_name(path.relative_to(stage).as_posix())
                    info = zipfile.ZipInfo(relative, date_time=(1980, 1, 1, 0, 0, 0))
                    info.compress_type = zipfile.ZIP_DEFLATED
                    info.external_attr = 0o100644 << 16
                    with path.open("rb") as stream, archive.open(info, "w") as member:
                        shutil.copyfileobj(stream, member, length=BLOCK_SIZE)
            raw.flush()
            os.fsync(raw.fileno())
            raw.seek(0)
            while block := raw.read(BLOCK_SIZE):
                digest.update(block)
    except BaseException:
        destination.unlink(missing_ok=True)
        raise
    return digest.hexdigest()


def package(args: argparse.Namespace) -> dict[str, Any]:
    output = args.output.absolute()
    if output.exists():
        raise FileExistsError(f"Não sobrescrevendo artefato existente: {output}.")
    if output.suffix.lower() != ".zip":
        raise ValueError("A saída deve terminar em .zip.")
    output.parent.mkdir(parents=True, exist_ok=True)
    checked_directory(output.parent)
    stage_output = args.stage.absolute() if args.stage is not None else None
    if stage_output is not None and stage_output.exists():
        raise FileExistsError(f"Não sobrescrevendo diretório existente: {stage_output}.")

    mapping = build_mapping(args)
    with tempfile.TemporaryDirectory(prefix="cathorizon-stage-", dir=output.parent) as temporary:
        stage = Path(temporary) / "package"
        stage.mkdir()
        records: list[dict[str, Any]] = []
        engine_records: list[dict[str, Any]] = []
        for relative, source in sorted(mapping.items()):
            destination = stage.joinpath(*PurePosixPath(relative).parts)
            destination.parent.mkdir(parents=True, exist_ok=True)
            facts = copy_hash(source, destination)
            if relative == "engine/opencode-cli.exe" and facts["sha256"] == REFERENCE_ENGINE_HASH:
                raise ValueError("O motor de referência V5 não é um build reconstruído. Informe o CLI compilado dos fontes.")
            record = {"path": relative, **facts}
            records.append(record)
            if relative.startswith("engine/"):
                engine_records.append(
                    {"path": relative.removeprefix("engine/"), **facts}
                )

        engine_manifest = {
            "schema_version": 1,
            "algorithm": "sha256",
            "files": engine_records,
        }
        write_json(stage / "engine" / "manifest.json", engine_manifest)
        records.append(
            {
                "path": "engine/manifest.json",
                "size": (stage / "engine" / "manifest.json").stat().st_size,
                "sha256": hashlib.sha256((stage / "engine" / "manifest.json").read_bytes()).hexdigest(),
            }
        )
        launcher = stage / "CatHorizon-CLI.cmd"
        network_source = ROOT / "native/installer/src/windows/network.ps1"
        checked_regular_file(network_source)
        startup = stage / "network/start-warp.ps1"
        if startup.exists():
            raise ValueError("Colisão com script de inicialização gerado.")
        startup.parent.mkdir(exist_ok=True)
        startup.write_bytes(b'\xef\xbb\xbf' + network_source.read_bytes().removeprefix(b'\xef\xbb\xbf'))
        records.append({"path": "network/start-warp.ps1", "size": startup.stat().st_size,
                        "sha256": hashlib.sha256(startup.read_bytes()).hexdigest()})
        launcher_text = (
            '@echo off\r\nsetlocal\r\n'
            'set "ENGINE=%~dp0engine"\r\n'
            'set "CLI=%ENGINE%\\opencode-cli.exe"\r\n'
            'if not exist "%CLI%" (\r\n'
            '  echo [CatHorizon] Motor ausente: "%CLI%"\r\n'
            '  exit /b 1\r\n)\r\n'
            'set "XDG_ROOT=%LOCALAPPDATA%\\CatHorizon"\r\n'
            'set "XDG_DATA_HOME=%XDG_ROOT%\\data"\r\n'
            'set "XDG_CONFIG_HOME=%XDG_ROOT%\\config"\r\n'
            'set "XDG_CACHE_HOME=%XDG_ROOT%\\cache"\r\n'
            'set "XDG_STATE_HOME=%XDG_ROOT%\\state"\r\n'
            'set "OPENCODE_CONFIG_DIR=%XDG_CONFIG_HOME%\\opencode"\r\n'
            'if exist "%ENGINE%\\deps\\tor\\tor.exe" set "LARPCODE_TOR_BIN=%ENGINE%\\deps\\tor\\tor.exe"\r\n'
            'if exist "%ENGINE%\\deps\\tor\\geoip" set "LARPCODE_TOR_GEOIP=%ENGINE%\\deps\\tor\\geoip"\r\n'
            'if exist "%ENGINE%\\deps\\impersonate\\curl-impersonate.exe" set "LARPCODE_IMPERSONATE_BIN=%ENGINE%\\deps\\impersonate\\curl-impersonate.exe"\r\n'
            'if exist "%ENGINE%\\deps\\impersonate\\curl-impersonate.exe" set "LARPCODE_CURL_IMPERSONATE=%ENGINE%\\deps\\impersonate\\curl-impersonate.exe"\r\n'
            'if exist "%ENGINE%\\deps\\whisper" set "GAMBIARRA_WHISPER_DIR=%ENGINE%\\deps\\whisper"\r\n'
            'if "%~1"=="--version" goto engine\r\n'
            'if "%~1"=="-v" goto engine\r\n'
            'if "%~1"=="--help" goto engine\r\n'
            'if "%~1"=="-h" goto engine\r\n'
            'set "CATHORIZON_PROFILE_ROOT=%XDG_ROOT%"\r\n'
            'set "CATHORIZON_NETWORK_CONFIG=%~dp0installer\\network.json"\r\n'
            'set "CATHORIZON_NETWORK_OPERATION=startup-warp"\r\n'
            '"%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "%~dp0network\\start-warp.ps1" >nul\r\n'
            'if errorlevel 1 exit /b 1\r\n'
            ':engine\r\n'
            '"%CLI%" %*\r\nexit /b %ERRORLEVEL%\r\n'
        )
        launcher.write_bytes(launcher_text.encode("ascii"))
        records.append({"path": "CatHorizon-CLI.cmd", "size": launcher.stat().st_size, "sha256": hashlib.sha256(launcher.read_bytes()).hexdigest()})
        alias = stage / "bin" / "cathorizon.cmd"
        alias.parent.mkdir()
        alias.write_bytes(b'@echo off\r\n"%~dp0..\\CatHorizon-CLI.cmd" %*\r\n')
        records.append({"path": "bin/cathorizon.cmd", "size": alias.stat().st_size, "sha256": hashlib.sha256(alias.read_bytes()).hexdigest()})
        records.sort(key=lambda record: record["path"])
        package_manifest = {
            "schema_version": 1,
            "algorithm": "sha256",
            "name": "CatHorizon",
            "version": args.version,
            "architecture": "x86_64",
            "engine_origin": "caller-supplied",
            "engine_source_rebuild_verified": False,
            "files": records,
        }
        write_json(stage / "package-manifest.json", package_manifest)
        temporary_zip = output.parent / f".{output.name}.{os.getpid()}.tmp"
        zip_created = False
        try:
            archive_hash = write_zip(stage, temporary_zip)
            zip_created = True
            if stage_output is not None:
                stage_output.parent.mkdir(parents=True, exist_ok=True)
                shutil.copytree(stage, stage_output)
            os.link(temporary_zip, output)
        finally:
            if zip_created:
                temporary_zip.unlink(missing_ok=True)

    return {
        "status": "created",
        "archive": str(output),
        "sha256": archive_hash,
        "file_count": len(records),
        "stage": str(stage_output) if stage_output is not None else None,
        "artifact_type": "application-payload",
        "parity_verified": False,
    }


def default_version() -> str:
    version_file = ROOT / "source" / "VERSION"
    try:
        text = version_file.read_text(encoding="utf-8").strip()
        if text:
            return text
    except OSError:
        pass
    return "0.2.0"


def parser() -> argparse.ArgumentParser:
    result = argparse.ArgumentParser(description=__doc__)
    result.add_argument("--native", type=Path, required=True, help="CatHorizon.exe já compilado")
    result.add_argument("--engine-cli", type=Path, required=True, help="Motor Windows compilado dos fontes")
    result.add_argument("--engine-deps", type=Path, help="Dependências de runtime do motor, sem o executável principal")
    result.add_argument("--whisper", type=Path, help="Dependências locais do Whisper")
    result.add_argument("--license", type=Path, default=ROOT / "source" / "LICENSE", help="Licença preservada da base pública")
    result.add_argument("--notices", type=Path, help="Pasta com avisos e licenças de dependências")
    result.add_argument("--stage", type=Path, help="Diretório novo para o payload descompactado")
    result.add_argument("--output", type=Path, default=ROOT / "dist" / "CatHorizon-Windows-x64.zip")
    result.add_argument("--version", default=default_version())
    return result


def main() -> int:
    args = parser().parse_args()
    try:
        print(json.dumps(package(args), ensure_ascii=False, sort_keys=True))
    except (OSError, ValueError, zipfile.BadZipFile) as error:
        print(json.dumps({"status": "error", "message": str(error)}, ensure_ascii=False), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
