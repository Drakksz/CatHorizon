#!/usr/bin/env python3
"""Lista ou remove builds antigos identificados, preservando os fontes e a release atual.

Não execute durante uma compilação. Sem --execute, apenas imprime o plano.
"""
import argparse
import json
from pathlib import Path
import re
import shutil
import stat

ROOT = Path(__file__).absolute().parents[1]
REPARSE = getattr(stat, 'FILE_ATTRIBUTE_REPARSE_POINT', 0x400)


def regular_tree(path):
    """Recusa links e junções antes de medir ou remover qualquer diretório."""
    path.relative_to(ROOT)
    pending = [path]
    files = []
    while pending:
        item = pending.pop()
        metadata = item.lstat()
        if item.is_symlink() or getattr(metadata, 'st_file_attributes', 0) & REPARSE:
            raise ValueError('Link ou junção preservado: ' + str(item))
        if stat.S_ISDIR(metadata.st_mode):
            pending.extend(item.iterdir())
        elif stat.S_ISREG(metadata.st_mode):
            files.append((item, metadata.st_size))
        else:
            raise ValueError('Arquivo especial preservado: ' + str(item))
    return files


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--keep-builds', type=int, default=2)
    parser.add_argument('--keep-release', action='append', default=[])
    parser.add_argument('--include-rust-targets', action='store_true', help='Remove também caches Cargo; use somente após concluir os builds.')
    parser.add_argument('--execute', action='store_true')
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    if args.keep_builds < 1:
        raise ValueError('Preserve pelo menos o build mais recente.')
    current = 'release-' + (ROOT / 'source/VERSION').read_text(encoding='utf-8').strip()
    kept_releases = {current, *args.keep_release}
    candidates = []
    build_root = ROOT / 'source/.cathorizon-build'
    builds = sorted((path for path in build_root.iterdir()
        if re.fullmatch(r'\d{8}-\d{6}-[0-9a-f]{6}', path.name)), reverse=True)
    for path in builds[args.keep_builds:]:
        evidence = path / 'build-result.json'
        if evidence.is_file():
            report = json.loads(evidence.read_text(encoding='utf-8-sig'))
            if report.get('buildRevision') == path.name:
                candidates.append(path)
    for path in sorted((ROOT / 'dist').iterdir()):
        if path.name in kept_releases or not path.name.startswith('release-'):
            continue
        evidence = path / 'package/package-manifest.json'
        if evidence.is_file() and json.loads(evidence.read_text(encoding='utf-8-sig')).get('name') == 'CatHorizon':
            candidates.append(path)
    if args.include_rust_targets:
        for component in ('desktop', 'installer'):
            path = ROOT / 'native' / component / 'target'
            marker = path / 'CACHEDIR.TAG'
            if marker.is_file() and marker.read_text(encoding='utf-8').startswith('Signature: 8a477f597d28d172789f06886806bc55'):
                candidates.append(path)
    rows = []
    # Valida todos os candidatos antes de começar a exclusão.
    for path in candidates:
        for parent in path.parents:
            if parent == ROOT:
                break
            if parent.is_symlink() or getattr(parent.lstat(), 'st_file_attributes', 0) & REPARSE:
                raise ValueError('Diretório pai contém link ou junção: ' + str(parent))
        files = regular_tree(path)
        rows.append({'path': path.relative_to(ROOT).as_posix(),
            'bytes': sum(size for _, size in files), 'files': len(files), 'removed': False})
    for row in rows:
        if not args.execute:
            continue
        path = ROOT / row['path']
        history = ROOT / 'analysis/build-output-history' / row['path']
        for document in path.iterdir():
            if document.is_file() and document.suffix in ('.json', '.md') and document.stat().st_size < 4 * 1024 * 1024:
                history.mkdir(parents=True, exist_ok=True)
                shutil.copy2(document, history / document.name)
        regular_tree(path)
        shutil.rmtree(path)
        row['removed'] = not path.exists()
    report = {'executed': args.execute, 'kept_latest_builds': args.keep_builds,
        'kept_releases': sorted(kept_releases), 'directories': rows,
        'candidate_bytes': sum(row['bytes'] for row in rows),
        'removed_bytes': sum(row['bytes'] for row in rows if row['removed']),
        'source_files_removed': False, 'reference_files_removed': False}
    if args.report:
        with args.report.open('x', encoding='utf-8') as stream:
            json.dump(report, stream, ensure_ascii=False, indent=2)
    print(json.dumps(report, ensure_ascii=True))


if __name__ == '__main__':
    main()
