#!/usr/bin/env python3
"""Gera e verifica um manifesto SHA-256 dos arquivos originais, sem executá-los.

Exemplos, a partir da pasta CatHorizon:
    python -B tools/verify_originals.py generate
    python -B tools/verify_originals.py verify
    python -B tools/verify_originals.py verify --root C:/copia-do-workspace

O escopo padrão contém GambiarraInfinite/** e GambiarraInfinite-V5-Setup.exe.
Os caminhos do manifesto são relativos a --root, com separadores '/'.
--manifest permite escolher outro arquivo; generate nunca sobrescreve arquivos.
Saídas JSON em UTF-8: código 0 indica sucesso, 1 indica divergências e 2 indica
erro de leitura, manifesto inválido ou argumentos inválidos. O hash considera
somente os bytes do fluxo principal de cada arquivo, sem metadados ou ADS.
Links simbólicos, junções e outros pontos de nova análise são recusados.
Os originais devem permanecer estáveis durante a leitura.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import sys
from typing import Any


SCHEMA_VERSION = 1
BLOCK_SIZE = 1024 * 1024
DEFAULT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_TREE = "GambiarraInfinite"
DEFAULT_SETUP = "GambiarraInfinite-V5-Setup.exe"
REPARSE_POINT = getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400)
SHA256_PATTERN = re.compile(r"[0-9a-f]{64}\Z")


def validate_relative_path(value: Any) -> str:
    """Aceita apenas caminhos relativos canônicos e portáveis para Windows."""
    if not isinstance(value, str) or not value or "\\" in value or "\x00" in value:
        raise ValueError(f"Caminho relativo inválido: {value!r}.")
    path = PurePosixPath(value)
    if (
        path.is_absolute()
        or path.as_posix() != value
        or not path.parts
        or any(part in (".", "..") or ":" in part for part in path.parts)
    ):
        raise ValueError(f"Caminho relativo inseguro: {value!r}.")
    return value


def validate_scope(tree: str, setup: str) -> dict[str, str]:
    """Impede sobreposição entre a árvore original e o instalador separado."""
    tree = validate_relative_path(tree)
    setup = validate_relative_path(setup)
    normalized_tree = tree.casefold()
    normalized_setup = setup.casefold()
    if (
        normalized_tree == normalized_setup
        or normalized_setup.startswith(normalized_tree + "/")
        or normalized_tree.startswith(normalized_setup + "/")
    ):
        raise ValueError("A árvore original e o instalador devem ter caminhos separados.")
    return {"tree": tree, "setup": setup}


def reject_link(path: Path, metadata: os.stat_result) -> None:
    """Falha sem seguir links ou pontos de nova análise do Windows."""
    attributes = getattr(metadata, "st_file_attributes", 0)
    if stat.S_ISLNK(metadata.st_mode) or attributes & REPARSE_POINT:
        raise ValueError(f"Link ou ponto de nova análise não permitido: {path}.")


def checked_stat(path: Path) -> os.stat_result:
    """Valida também os ancestrais para não atravessar uma junção."""
    for ancestor in reversed(path.parents):
        reject_link(ancestor, ancestor.lstat())
    metadata = path.lstat()
    reject_link(path, metadata)
    return metadata


def discover_files(
    root: Path, scope: dict[str, str], *, require_sources: bool
) -> dict[str, Path]:
    """Enumera todos os arquivos do escopo; não ignora arquivos ocultos."""
    if not stat.S_ISDIR(checked_stat(root).st_mode):
        raise ValueError(f"A raiz deve ser um diretório: {root}.")
    files: dict[str, Path] = {}
    normalized: set[str] = set()

    def add_file(path: Path) -> None:
        relative = validate_relative_path(path.relative_to(root).as_posix())
        key = relative.casefold()
        if key in normalized:
            raise ValueError(f"Caminhos ambíguos por diferença de maiúsculas: {relative}.")
        normalized.add(key)
        files[relative] = path

    tree = root.joinpath(*PurePosixPath(scope["tree"]).parts)
    setup = root.joinpath(*PurePosixPath(scope["setup"]).parts)
    try:
        tree_metadata = checked_stat(tree)
    except FileNotFoundError:
        if require_sources:
            raise ValueError(f"Árvore original ausente: {tree}.") from None
    else:
        if not stat.S_ISDIR(tree_metadata.st_mode):
            raise ValueError(f"A árvore original deve ser um diretório: {tree}.")
        pending = [tree]
        while pending:
            directory = pending.pop()
            reject_link(directory, directory.lstat())
            with os.scandir(directory) as entries:
                children = sorted(entries, key=lambda entry: entry.name)
            for entry in children:
                path = Path(entry.path)
                metadata = entry.stat(follow_symlinks=False)
                reject_link(path, metadata)
                if stat.S_ISDIR(metadata.st_mode):
                    pending.append(path)
                elif stat.S_ISREG(metadata.st_mode):
                    add_file(path)
                else:
                    raise ValueError(f"Tipo de arquivo não suportado: {path}.")

    try:
        setup_metadata = checked_stat(setup)
    except FileNotFoundError:
        if require_sources:
            raise ValueError(f"Instalador original ausente: {setup}.") from None
    else:
        if not stat.S_ISREG(setup_metadata.st_mode):
            raise ValueError(f"O instalador deve ser um arquivo regular: {setup}.")
        add_file(setup)
    return dict(sorted(files.items()))


def fingerprint(metadata: os.stat_result) -> tuple[int, int, int, int]:
    """Identifica troca ou alteração observável durante uma leitura."""
    return metadata.st_dev, metadata.st_ino, metadata.st_size, metadata.st_mtime_ns


def hash_file(relative: str, path: Path) -> dict[str, Any]:
    """Calcula SHA-256 em blocos de 1 MiB, sem carregar o arquivo inteiro."""
    initial = checked_stat(path)
    if not stat.S_ISREG(initial.st_mode):
        raise ValueError(f"Esperado arquivo regular: {path}.")
    digest = hashlib.sha256()
    byte_count = 0
    with path.open("rb") as stream:
        opened = os.fstat(stream.fileno())
        if fingerprint(initial) != fingerprint(opened):
            raise ValueError(f"Arquivo substituído antes da leitura: {relative}.")
        while block := stream.read(BLOCK_SIZE):
            digest.update(block)
            byte_count += len(block)
        finished = os.fstat(stream.fileno())
    current = checked_stat(path)
    if (
        fingerprint(opened) != fingerprint(finished)
        or fingerprint(finished) != fingerprint(current)
        or byte_count != current.st_size
    ):
        raise ValueError(f"Arquivo alterado durante a leitura: {relative}.")
    return {"path": relative, "bytes": byte_count, "sha256": digest.hexdigest()}


def inventory(
    root: Path, scope: dict[str, str], *, require_sources: bool
) -> list[dict[str, Any]]:
    """Confere novamente os nomes após calcular os hashes."""
    paths = discover_files(root, scope, require_sources=require_sources)
    records = [hash_file(relative, path) for relative, path in paths.items()]
    final_paths = discover_files(root, scope, require_sources=require_sources)
    if paths.keys() != final_paths.keys():
        raise ValueError("A lista de arquivos mudou durante a leitura; repita com a árvore estável.")
    return records


def unique_json_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    """Recusa chaves JSON duplicadas, inclusive em objetos aninhados."""
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Chave JSON duplicada no manifesto: {key!r}.")
        result[key] = value
    return result


def load_manifest(path: Path, scope: dict[str, str]) -> list[dict[str, Any]]:
    """Valida esquema, caminhos e hashes antes de acessar os originais."""
    with path.open("r", encoding="utf-8") as stream:
        manifest = json.load(stream, object_pairs_hook=unique_json_object)
    if not isinstance(manifest, dict):
        raise ValueError("O manifesto deve conter um objeto JSON.")
    if type(manifest.get("schema_version")) is not int or manifest["schema_version"] != SCHEMA_VERSION:
        raise ValueError("Versão de esquema do manifesto não suportada.")
    if manifest.get("algorithm") != "sha256" or manifest.get("scope") != scope:
        raise ValueError("Algoritmo ou escopo do manifesto diferente dos argumentos informados.")
    records = manifest.get("files")
    if not isinstance(records, list):
        raise ValueError("O manifesto deve conter a lista 'files'.")
    seen: set[str] = set()
    for record in records:
        if not isinstance(record, dict) or set(record) != {"path", "bytes", "sha256"}:
            raise ValueError("Cada registro deve conter somente path, bytes e sha256.")
        relative = validate_relative_path(record["path"])
        if relative != scope["setup"] and not relative.startswith(scope["tree"] + "/"):
            raise ValueError(f"Arquivo fora do escopo declarado: {relative}.")
        if relative.casefold() in seen:
            raise ValueError(f"Caminho duplicado ou ambíguo no manifesto: {relative}.")
        seen.add(relative.casefold())
        if type(record["bytes"]) is not int or record["bytes"] < 0:
            raise ValueError(f"Quantidade de bytes inválida: {relative}.")
        if not isinstance(record["sha256"], str) or not SHA256_PATTERN.fullmatch(record["sha256"]):
            raise ValueError(f"SHA-256 inválido: {relative}.")
    if scope["setup"].casefold() not in seen:
        raise ValueError("O manifesto não contém o instalador original.")
    return records


def generate_manifest(root: Path, scope: dict[str, str], path: Path) -> dict[str, Any]:
    """Cria um manifesto determinístico e recusa sobrescritas."""
    if path.exists():
        raise FileExistsError(f"O manifesto já existe; escolha outro caminho: {path}.")
    records = inventory(root, scope, require_sources=True)
    manifest = {
        "schema_version": SCHEMA_VERSION,
        "algorithm": "sha256",
        "scope": scope,
        "files": records,
    }
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(manifest, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    return {
        "status": "gerado",
        "manifest": str(path),
        "file_count": len(records),
        "total_bytes": sum(record["bytes"] for record in records),
    }


def verify_manifest(root: Path, scope: dict[str, str], path: Path) -> dict[str, Any]:
    """Aponta ausências, adições e mudanças de tamanho ou conteúdo."""
    expected = {record["path"]: record for record in load_manifest(path, scope)}
    actual = {
        record["path"]: record
        for record in inventory(root, scope, require_sources=False)
    }
    missing = sorted(expected.keys() - actual.keys())
    added = sorted(actual.keys() - expected.keys())
    changed = [
        {"path": relative, "expected": expected[relative], "actual": actual[relative]}
        for relative in sorted(expected.keys() & actual.keys())
        if expected[relative] != actual[relative]
    ]
    return {
        "status": "divergente" if missing or added or changed else "conforme",
        "manifest": str(path),
        "checked_files": len(actual),
        "total_bytes": sum(record["bytes"] for record in actual.values()),
        "missing": missing,
        "added": added,
        "changed": changed,
    }


def make_parser() -> argparse.ArgumentParser:
    """Define argumentos explícitos, sem depender do diretório corrente."""
    parser = argparse.ArgumentParser(description=__doc__)
    subparsers = parser.add_subparsers(dest="command", required=True)
    for command, help_text in (
        ("generate", "Gerar um manifesto novo; não sobrescrever arquivos."),
        ("verify", "Verificar todos os arquivos contra um manifesto existente."),
    ):
        subparser = subparsers.add_parser(command, help=help_text)
        subparser.add_argument("--root", type=Path, default=DEFAULT_ROOT, help="Raiz que contém os originais.")
        subparser.add_argument("--tree", default=DEFAULT_TREE, help="Diretório original relativo à raiz.")
        subparser.add_argument("--setup", default=DEFAULT_SETUP, help="Instalador original relativo à raiz.")
        subparser.add_argument(
            "--manifest", type=Path,
            help="Manifesto; padrão: <raiz>/CatHorizon/analysis/original-files.json.",
        )
    return parser


def main(argv: list[str] | None = None) -> int:
    """Retorna códigos estáveis para uso manual ou integração contínua."""
    args = make_parser().parse_args(argv)
    try:
        # Não resolver links na raiz: checked_stat deve poder recusá-los.
        root = Path(os.path.abspath(args.root))
        scope = validate_scope(args.tree, args.setup)
        manifest = (
            Path(os.path.abspath(args.manifest))
            if args.manifest is not None
            else root / "CatHorizon" / "analysis" / "original-files.json"
        )
        resolved_manifest = manifest.resolve()
        resolved_tree = root.joinpath(*PurePosixPath(scope["tree"]).parts).resolve()
        resolved_setup = root.joinpath(*PurePosixPath(scope["setup"]).parts).resolve()
        if resolved_manifest.is_relative_to(resolved_tree) or resolved_manifest == resolved_setup:
            raise ValueError("O manifesto deve ficar fora dos arquivos originais.")
        if args.command == "generate":
            result = generate_manifest(root, scope, manifest)
        else:
            result = verify_manifest(root, scope, manifest)
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 1 if result["status"] == "divergente" else 0
    except (OSError, ValueError, UnicodeError) as error:
        print(json.dumps({"status": "erro", "message": str(error)}, ensure_ascii=False), file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
