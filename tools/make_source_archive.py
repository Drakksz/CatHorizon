#!/usr/bin/env python3
"""Arquiva os fontes CatHorizon e a árvore de trabalho do fork público.

Inclui arquivos rastreados, suas modificações locais e arquivos novos não
ignorados. Exclui bancos Git, dependências instaladas, builds e executáveis de
referência. Um manifesto registra tamanho e SHA-256 de cada entrada.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import subprocess
import sys
import tempfile
import zipfile


ROOT = Path(__file__).absolute().parents[1]
BLOCK_SIZE = 1024 * 1024
EXCLUDED_DIRECTORIES = {".git", "node_modules", "target", "dist", "out", "__pycache__", ".cache", ".cathorizon-build", ".current-build"}
REPARSE_POINT = getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400)

# docs/ is public prose, site resources and attachments, not a recursive export
# of arbitrary files. Configuration examples require an explicit example marker.
DOCS_PUBLIC_EXTENSIONS = {
    ".md", ".mdx", ".markdown", ".txt", ".rst", ".adoc", ".asciidoc",
    ".html", ".htm", ".css", ".js", ".mjs", ".json", ".jsonc", ".yaml", ".yml",
    ".toml", ".csv", ".tsv", ".xml", ".svg", ".png", ".jpg", ".jpeg", ".gif",
    ".webp", ".avif", ".ico", ".pdf", ".woff", ".woff2", ".ttf", ".otf",
}
DOCS_EXCLUDED_DIRECTORIES = EXCLUDED_DIRECTORIES | {
    "build", "builds", "cache", "caches", "coverage", "htmlcov", "venv", "env",
    "tmp", "temp", "logs", "log", "runtime", "sessions", "session",
    "profile", "profiles", "credentials", "secrets", "private", "backups", "backup",
    "preimage", "preimages", "config", "configuration", "integrations", "auth",
}
DOCS_PRIVATE_MARKER = re.compile(
    r"(?:^|[._ -])(?:private|backup|backups|preimage|preimages)(?:$|[._ -])", re.IGNORECASE)
DOCS_PRIVATE_FILE_MARKER = re.compile(
    r"[._](?:private|backup|backups|preimage|preimages)(?:$|[._-])", re.IGNORECASE)
DOCS_PRIVATE_DIRECTORY = re.compile(
    r"(?:^|[._ -])(?:profiles?|credentials?|secrets?|sessions?)(?:$|[._ -])", re.IGNORECASE)
DOCS_PRIVATE_DATA_NAME = re.compile(
    r"(?:^|[._ -])(?:auth|authentication|credentials?|secrets?|tokens?|api[-_]?keys?|cookies?|"
    r"config(?:uration)?|settings?|integrations?|profiles?|sessions?|opencode)(?:$|[._ -])",
    re.IGNORECASE)
DOCS_DATA_EXTENSIONS = {".json", ".jsonc", ".yaml", ".yml", ".toml", ".xml", ".txt", ".ini", ".cfg", ".conf"}
DOCS_EXAMPLE_MARKER = re.compile(r"(?:^|[._-])(?:example|sample|template)$", re.IGNORECASE)


def public_doc_path(relative: Path, *, directory: bool = False) -> bool:
    """Select public docs by path; this does not classify secrets in their content."""
    parts = relative.parts
    if not parts or any(part in {".", ".."} for part in parts):
        return False
    directories = parts if directory else parts[:-1]
    for part in directories:
        if (part.startswith(".") or part.casefold() in DOCS_EXCLUDED_DIRECTORIES
                or DOCS_PRIVATE_DIRECTORY.search(part) or DOCS_PRIVATE_MARKER.search(part)):
            return False
    if directory:
        return True
    name = parts[-1].casefold()
    if DOCS_PRIVATE_FILE_MARKER.search(name):
        return False
    if name == ".env" or name.startswith(".env."):
        return bool(DOCS_EXAMPLE_MARKER.search(name))
    if name.startswith("."):
        return False
    suffix = relative.suffix.lower()
    example = bool(DOCS_EXAMPLE_MARKER.search(relative.stem))
    if suffix not in DOCS_PUBLIC_EXTENSIONS and not (example and suffix in DOCS_DATA_EXTENSIONS):
        return False
    # Guides such as credentials.md remain public; payloads such as
    # credentials.json require the explicit credentials.example.json spelling.
    return (suffix not in DOCS_DATA_EXTENSIONS or not DOCS_PRIVATE_DATA_NAME.search(relative.stem)
            or example)


def public_report_content(name: str, content: bytes, *, root: Path | None = None) -> bytes:
    """Preserva os relatórios locais e anonimiza seus caminhos nos dois exportadores."""
    if not name.startswith("analysis/") or Path(name).suffix.lower() not in {".json", ".md"}:
        return content
    text = content.decode("utf-8-sig")
    for base, label in ((ROOT if root is None else root, "${PROJECT_ROOT}"), (Path.home(), "${USER_HOME}")):
        components = re.split(r"[\\/]+", str(base))
        pattern = r"[\\/]+".join(re.escape(component) for component in components)
        text = re.sub(pattern + r"(?=$|[\\/\s\"'])", lambda _: label, text, flags=re.IGNORECASE)
    # Historical failure messages can name a different build user's profile.
    # Keep the diagnostic suffix while removing that profile's identifier.
    text = re.sub(r"(?i)\b[A-Z]:[\\/]+Users[\\/]+[^\\/\r\n\"']+(?=[\\/])",
                  "${REFERENCE_USER_HOME}", text)
    # HOMEPATH in isolated native reports omits the drive letter.
    text = re.sub(r"(?i)(?<![A-Za-z0-9_])[\\/]+Users[\\/]+[^\\/\r\n\"']+(?=[\\/])",
                  "${REFERENCE_USER_HOME}", text)
    if Path(name).suffix.lower() == ".json":
        json.loads(text)
    return content if text == content.decode("utf-8-sig") else text.encode("utf-8")


def checked_file(path: Path) -> None:
    for item in [*reversed(path.parents), path]:
        metadata = item.lstat()
        if stat.S_ISLNK(metadata.st_mode) or getattr(metadata, "st_file_attributes", 0) & REPARSE_POINT:
            raise ValueError(f"Link não permitido no arquivo de fontes: {item}.")
    if not path.is_file():
        raise ValueError(f"Esperado arquivo regular: {path}.")


def checked_directory(path: Path) -> None:
    for item in [*reversed(path.parents), path]:
        metadata = item.lstat()
        if stat.S_ISLNK(metadata.st_mode) or getattr(metadata, "st_file_attributes", 0) & REPARSE_POINT:
            raise ValueError(f"Link não permitido no diretório de fontes: {item}.")
    if not stat.S_ISDIR(metadata.st_mode):
        raise ValueError(f"Esperado diretório de fontes: {path}.")


def raise_walk_error(error: OSError) -> None:
    raise error


def git(*arguments: str) -> bytes:
    if not (ROOT / "source" / ".git").exists():
        export = json.loads((ROOT / "source-manifest.json").read_text(encoding="utf-8"))
        commit = export.get("upstream_commit", "")
        if not re.fullmatch(r"[0-9a-f]{40}", commit):
            raise ValueError("Snapshot exportado sem revisão de origem válida.")
        if arguments == ("rev-parse", "HEAD"):
            return (commit + "\n").encode("ascii")
        # Git temporário aplica os .gitignore do projeto sem criar um repositório
        # na árvore exportada ou incluir suas dependências e saídas de build.
        with tempfile.TemporaryDirectory(prefix="cathorizon-export-index-") as temporary:
            directory = Path(temporary)
            template = directory / "empty-template"
            template.mkdir()
            metadata = directory / "git-data"
            empty_config = directory / "gitconfig"
            empty_config.touch()
            environment = {key: value for key, value in os.environ.items() if not key.upper().startswith("GIT_")}
            environment.update({"GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": str(empty_config)})
            subprocess.run(["git", "init", "--quiet", "--bare", "--template=" + str(template), str(metadata)], env=environment, check=True, capture_output=True)
            result = subprocess.run(
                ["git", "--git-dir=" + str(metadata), "--work-tree=" + str(ROOT / "source"), "-c", "core.bare=false", *arguments],
                cwd=ROOT / "source", env=environment, check=True, capture_output=True,
            ).stdout
            if arguments and arguments[0] == "ls-files":
                # Arquivos previamente versionados podem ser ignorados pelo
                # .gitignore; mantê-los preserva o inventário do snapshot recebido.
                original = [entry["path"].removeprefix("source/") for entry in export["files"] if entry["path"].startswith("source/")]
                result += b"".join(name.encode("utf-8") + b"\0" for name in original)
            return result
    return subprocess.run(
        ["git", *arguments], cwd=ROOT / "source", check=True,
        capture_output=True,
    ).stdout


def delivery_path_parts(name: str) -> tuple[str, ...]:
    """Validate a canonical public tool/report path without filesystem traversal."""
    if (not isinstance(name, str) or not name or "\\" in name
            or not name.startswith(("analysis/", "tools/"))
            or any(part in {"", ".", ".."} or ":" in part or any(ord(char) < 32 for char in part)
                   for part in name.split("/"))):
        raise ValueError(f"Unsafe deliveryInputs path: {name!r}.")
    parts = PurePosixPath(name).parts
    if (any(part.casefold() in EXCLUDED_DIRECTORIES for part in parts)
            or any(re.search(r"(?:^|[-_])(backup|backups|before|preimage|preimages)(?:$|[-_])", part, re.IGNORECASE)
                   for part in parts[:-1])):
        raise ValueError(f"Private backup or build path refused in deliveryInputs: {name}.")
    if parts[0] == "analysis" and PurePosixPath(name).suffix.lower() not in {".json", ".md"}:
        raise ValueError(f"Expected a bounded report in deliveryInputs: {name}.")
    return parts


def explicit_delivery_files() -> list[tuple[str, Path]]:
    """Select only analysis/tools files named by integration.deliveryInputs."""
    manifest = ROOT / "source/packages/v5-recovery/integration.json"
    checked_file(manifest)
    document = json.loads(manifest.read_text(encoding="utf-8-sig"))
    rows = document.get("deliveryInputs")
    if not isinstance(rows, list) or not rows:
        version = document.get("version", "")
        version_file = ROOT / "source/VERSION"
        product_version = version_file.read_text(encoding="utf-8-sig").strip() if version_file.is_file() else version
        if re.fullmatch(r"0\.[12]\.\d+", version) and product_version == version:
            # Historical 0.1/0.2 exports retain their original top-level reports.
            reports = ROOT / "analysis"
            if not reports.exists():
                return []
            checked_directory(reports)
            selected = []
            for path in reports.iterdir():
                if path.suffix.lower() in {".json", ".md"}:
                    checked_file(path)
                    selected.append((path.relative_to(ROOT).as_posix(), path))
            return sorted(selected)
        raise ValueError("integration.json lacks deliveryInputs.")
    selected: dict[str, Path] = {}
    folded: set[str] = set()
    for row in rows:
        if not isinstance(row, dict) or not isinstance(row.get("path"), str):
            raise ValueError("Invalid deliveryInputs entry.")
        name = row["path"]
        parts = delivery_path_parts(name)
        if name.casefold() in folded:
            raise ValueError(f"Duplicate deliveryInputs path: {name}.")
        folded.add(name.casefold())
        path = ROOT.joinpath(*parts)
        checked_file(path)
        raw = path.read_bytes()
        exported = public_report_content(name, raw, root=ROOT)
        public_match = (hashlib.sha256(raw).hexdigest() == row.get("sha256") and len(raw) == row.get("bytes"))
        local_match = (hashlib.sha256(raw).hexdigest() == row.get("localSha256", row.get("sha256"))
                       and len(raw) == row.get("localBytes", row.get("bytes")))
        if not (local_match or public_match):
            raise ValueError(f"Delivery input changed after provenance synchronization: {name}.")
        if hashlib.sha256(exported).hexdigest() != row.get("sha256") or len(exported) != row.get("bytes"):
            raise ValueError(f"Public delivery input differs from its declared bytes: {name}.")
        selected[name] = path
    return sorted(selected.items())


def source_files() -> list[tuple[str, Path]]:
    selected: dict[str, Path] = {}
    checked_directory(ROOT / "source")
    paths = git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
    for raw in paths.split(b"\0"):
        if not raw:
            continue
        name = raw.decode("utf-8")
        relative = Path(name)
        if relative.is_absolute() or ".." in relative.parts or "\\" in name:
            raise ValueError(f"Caminho Git inseguro: {name!r}.")
        if any(part.casefold() in EXCLUDED_DIRECTORIES for part in relative.parts):
            continue
        path = ROOT / "source" / relative
        if not path.exists() and not path.is_symlink():
            continue
        checked_file(path)
        selected["source/" + relative.as_posix()] = path

    # A marca publicada vem de assets; as referências antigas ficam fora da distribuição.
    for folder in ("native", "tools", "notices", "docs"):
        base = ROOT / folder
        if folder == "docs" and not base.exists():
            continue
        checked_directory(base)
        for directory, subdirectories, names in os.walk(base, followlinks=False, onerror=raise_walk_error):
            for name in list(subdirectories):
                child = Path(directory) / name
                if folder == "docs" and not public_doc_path(child.relative_to(base), directory=True):
                    subdirectories.remove(name)
                    continue
                metadata = child.lstat()
                if stat.S_ISLNK(metadata.st_mode) or getattr(metadata, "st_file_attributes", 0) & REPARSE_POINT:
                    raise ValueError(f"Link não permitido: {child}.")
                if name.casefold() in EXCLUDED_DIRECTORIES:
                    subdirectories.remove(name)
            for name in names:
                if name.casefold() in EXCLUDED_DIRECTORIES:
                    continue
                path = Path(directory) / name
                if folder == "docs" and not public_doc_path(path.relative_to(base)):
                    continue
                checked_file(path)
                selected[path.relative_to(ROOT).as_posix()] = path

    brand = ROOT / "assets"
    if brand.exists():
        checked_directory(brand)
        for path in brand.iterdir():
            checked_file(path)
            selected[path.relative_to(ROOT).as_posix()] = path

    for name in ("LICENSE", "README.md"):
        path = ROOT / name
        checked_file(path)
        selected[name] = path
    for name in ("USO.md", "ENTREGA.md", "AGENTS.md"):
        document = ROOT / name
        if document.exists():
            checked_file(document)
            selected[name] = document
    # Reports are opt-in. Never walk analysis/ recursively: backups, preimages,
    # private fixtures and nested evidence enter only when deliveryInputs names
    # their exact regular-file path.
    for name, path in explicit_delivery_files():
        selected[name] = path
    # Root reports retain the established export behavior. Nested directories
    # still enter only through their explicit deliveryInputs paths.
    reports = ROOT / "analysis"
    if reports.exists():
        checked_directory(reports)
        for path in reports.iterdir():
            # Generated after the export; including it would publish the previous snapshot's counts.
            if path.name != "github-preparation.json" and path.suffix.lower() in {".json", ".md"}:
                checked_file(path)
                selected[path.relative_to(ROOT).as_posix()] = path
    integration = ROOT / "source/packages/v5-recovery/integration.json"
    metadata = json.loads(integration.read_bytes())
    if metadata.get("sourceArchive", {}).get("compiledInputManifest"):
        name = metadata["sourceArchive"]["compiledInputManifest"]
        version = metadata.get("version", "")
        if (not isinstance(version, str) or not re.fullmatch(r"\d+\.\d+\.\d+", version)
                or name != f"analysis/release-{version}-engine-inputs.json"):
            raise ValueError("Unexpected generated engine input manifest path.")
        path = ROOT / name
        checked_file(path)
        selected[name] = path
    folded: set[str] = set()
    for name in selected:
        if name.casefold() in folded:
            raise ValueError(f"Caminho duplicado por diferença de maiúsculas: {name}.")
        folded.add(name.casefold())
    return sorted(selected.items())


def archive(output: Path) -> dict:
    output = output.absolute()
    if output.exists():
        raise FileExistsError(f"Arquivo já existe: {output}.")
    output.parent.mkdir(parents=True, exist_ok=True)
    selected = source_files()
    commit = git("rev-parse", "HEAD").decode("ascii").strip()
    status = git("status", "--porcelain=v1", "-z").decode("utf-8")
    records = []
    observed = {}
    with tempfile.TemporaryDirectory(prefix="cathorizon-source-", dir=output.parent) as directory:
        temporary = Path(directory) / "source.zip"
        with zipfile.ZipFile(temporary, "x", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as container:
            for name, path in selected:
                initial = path.stat()
                digest = hashlib.sha256()
                count = 0
                item = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
                item.compress_type = zipfile.ZIP_DEFLATED
                item.external_attr = 0o100644 << 16
                with path.open("rb") as incoming, container.open(item, "w") as outgoing:
                    if name.startswith("analysis/"):
                        original = incoming.read()
                        count = len(original)
                        exported = public_report_content(name, original, root=ROOT)
                        outgoing.write(exported)
                        digest.update(exported)
                        exported_size = len(exported)
                    else:
                        while block := incoming.read(BLOCK_SIZE):
                            outgoing.write(block)
                            digest.update(block)
                            count += len(block)
                        exported_size = count
                current = path.stat()
                if (initial.st_size, initial.st_mtime_ns) != (current.st_size, current.st_mtime_ns) or count != current.st_size:
                    raise ValueError(f"Arquivo mudou durante a leitura: {name}.")
                records.append({"path": name, "size": exported_size, "sha256": digest.hexdigest()})
                observed[name] = (current.st_dev, current.st_ino, current.st_size, current.st_mtime_ns)
            if git("status", "--porcelain=v1", "-z").decode("utf-8") != status:
                raise ValueError("A árvore de fontes mudou durante o arquivamento; conclua o build antes de arquivar.")
            for name, path in selected:
                checked_file(path)
                current = path.stat()
                if observed[name] != (current.st_dev, current.st_ino, current.st_size, current.st_mtime_ns):
                    raise ValueError(f"Fonte mudou após sua cópia; snapshot não publicado: {name}.")
            manifest = {
                "schema_version": 1, "algorithm": "sha256", "name": "CatHorizon",
                "upstream": "https://github.com/ArthurSimin/GambiarraInfinite",
                "upstream_commit": commit, "modified_working_tree": bool(status),
                "files": records,
                "exclusions": ["Referências executáveis recuperadas", "Dependências instaladas", "Saídas de compilação", "Bancos Git"],
            }
            item = zipfile.ZipInfo("source-manifest.json", (1980, 1, 1, 0, 0, 0))
            item.compress_type = zipfile.ZIP_DEFLATED
            item.external_attr = 0o100644 << 16
            container.writestr(item, json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
        # Publicação exclusiva: um arquivo criado por outra operação é preservado.
        os.link(temporary, output)
    digest = hashlib.sha256()
    with output.open("rb") as stream:
        while block := stream.read(BLOCK_SIZE):
            digest.update(block)
    return {"archive": str(output), "files": len(records), "sha256": digest.hexdigest(), "upstream_commit": commit}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist" / "CatHorizon-Source.zip")
    args = parser.parse_args()
    try:
        print(json.dumps(archive(args.output), ensure_ascii=False))
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        print(json.dumps({"error": str(error)}, ensure_ascii=False), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
