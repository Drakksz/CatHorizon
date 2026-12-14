#!/usr/bin/env python3
"""Freeze public documents or verify and stage the CatHorizon 0.9.0 release offline.

Use --freeze-docs before the delivery-only seal. After packaging, pass the release
directory and optionally --snapshot github (after Git staging). --output creates
a new directory of uploadable files only; no publication or installation occurs.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import zipfile

import make_source_archive as export
import package_release as package
import verify_release as verifier


ROOT = Path(__file__).resolve().parents[1]
VERSION = '0.9.0'
PREFIX = f'analysis/release-{VERSION}-'
FREEZE = PREFIX + 'docs-final.json'
VALIDATION = f'analysis/version-{VERSION}-validation.md'
GUIDES = ('README.md', 'USO.md', 'ENTREGA.md')
DOCUMENTS = ('AGENTS.md', *GUIDES, 'docs/README.md', 'docs/source-map.md', VALIDATION, PREFIX + 'release-notes.md')
REPORTS = tuple(PREFIX + name + '.json' for name in (
    'adaptations', 'baseline', 'compiled-contracts', 'compiled-ui', 'docs-final', 'engine-build',
    'engine-inputs', 'engine-verification', 'independent-authorship', 'native-build', 'provenance', 'setup-ui', 'team',
)) + (VALIDATION, PREFIX + 'release-notes.md')
ARTIFACTS = ('CatHorizon-Setup.exe', 'CatHorizon-Payload.zip', 'CatHorizon-Source.zip')
DISTRIBUTION = (*ARTIFACTS, 'release.json', 'SHA256SUMS', 'integrity-verification.json')


def require(condition, message):
    if not condition:
        raise ValueError(message)


def identity(data):
    return {'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}


def freeze_documents():
    subjects = []
    for name in DOCUMENTS:
        path = ROOT / name
        package.checked_regular_file(path)
        data = export.public_report_content(name, path.read_bytes(), root=ROOT)
        subjects.append({'path': name, **identity(data)})
    target = ROOT / FREEZE
    package.checked_directory(target.parent)
    package.write_json(target, {'schema_version': 1, 'version': VERSION, 'phase': 'pre-publication-freeze',
                                'recorded_at_utc': datetime.now(timezone.utc).isoformat(), 'subjects': subjects})
    return {'path': FREEZE, 'subjects': len(subjects), **identity(target.read_bytes())}


def check_snapshot(snapshot, manifest):
    """Compare actual worktree bytes and staged blobs, not just two lists of hashes."""
    package.checked_directory(snapshot)
    package.checked_regular_file(snapshot / 'source-manifest.json')
    inventory = json.loads((snapshot / 'source-manifest.json').read_bytes())
    for key in ('files', 'name', 'algorithm', 'upstream_commit'):
        require(inventory[key] == manifest[key], f'Snapshot and source ZIP differ: {key}')
    rows = verifier.records_by_path(inventory, 'snapshot')
    git = ['git', '--no-optional-locks', '-C', str(snapshot)]
    raw = subprocess.check_output([*git, 'ls-files', '--stage', '-z'])
    tracked = {}
    for item in raw.split(b'\0'):
        if not item:
            continue
        header, name = item.decode('utf-8').split('\t', 1)
        mode, oid, stage = header.split()
        require(stage == '0' and mode in ('100644', '100755') and name not in tracked, 'Unexpected Git entry')
        tracked[name] = oid
    require(tracked.keys() == rows.keys() | {'.gitignore', '.gitattributes', 'source-manifest.json'},
            'Stage the exact snapshot before verification')
    for name, oid in tracked.items():
        path = snapshot / name
        package.checked_regular_file(path)
        data = path.read_bytes()
        if name in rows:
            require(len(data) == rows[name]['size'] and hashlib.sha256(data).hexdigest() == rows[name]['sha256'],
                    f'Snapshot differs from archive: {name}')
        blob = hashlib.new('sha1' if len(oid) == 40 else 'sha256', f'blob {len(data)}\0'.encode())
        blob.update(data)
        require(blob.hexdigest() == oid, f'Staged bytes differ: {name}')
    return {'matched': len(rows), 'git_index_verified': len(tracked)}


def public_text(data, name):
    text = data.decode('utf-8')
    require(not re.search(r'(?i)\b[a-z]:[\\/]+Users[\\/]+|[\\/]+(?:home|Users)[\\/]+[^\\/\s]+[\\/]+(?:Desktop|AppData)[\\/]+', text),
            f'Local profile path in {name}')
    return text


def check_release(directory, snapshot):
    for name in DISTRIBUTION:
        package.checked_regular_file(directory / name)
    metadata = {name: verifier.sha256(directory / name) for name in DISTRIBUTION if name not in ARTIFACTS}
    verified = verifier.verify(directory)
    release = json.loads(public_text((directory / 'release.json').read_bytes(), 'release.json'))
    integrity = json.loads(public_text((directory / 'integrity-verification.json').read_bytes(), 'integrity report'))
    require(release['name'] == 'CatHorizon' and release['version'] == VERSION and release['integrityVerified'] is True,
            'Expected a finished CatHorizon 0.9.0 build')
    require(release['integrityReport'] == 'integrity-verification.json', 'Unexpected integrity report name')
    require(integrity == {**verified, 'directory': '.'}, 'Distribution verification report differs from fresh verification')
    require({item['path'] for item in release['artifacts']} == set(ARTIFACTS), 'Non-portable artifact names')
    hashes = {item['name']: item['sha256'] for item in verified['artifacts']}
    require(release['validatedInstallerSha256'] == hashes['CatHorizon-Setup.exe'], 'Setup differs from the tested installer')
    with zipfile.ZipFile(directory / 'CatHorizon-Payload.zip') as payload:
        files = verifier.records_by_path(verifier.read_json_entry(payload, 'package-manifest.json'), 'payload')
        payload_manifest = hashlib.sha256(payload.read('package-manifest.json')).hexdigest()
    with zipfile.ZipFile(directory / 'CatHorizon-Source.zip') as archive:
        manifest = verifier.read_json_entry(archive, 'source-manifest.json')
        rows = verifier.records_by_path(manifest, 'source archive')
        require(not any(name.casefold().startswith(('analysis/qa-090-', 'analysis/provenance-0.9.0-preimage-',
                                                    'analysis/github-preparation.json')) for name in rows), 'Private QA in source ZIP')
        attachments = {Path(name).name: archive.read(name) for name in (*GUIDES, *REPORTS)}
        for name, data in attachments.items():
            public_text(data, name)
        frozen = verifier.read_json_entry(archive, FREEZE)
        require(frozen['version'] == VERSION and frozen['phase'] == 'pre-publication-freeze' and
                frozen['subjects'] == [{'path': name, **identity(archive.read(name))} for name in DOCUMENTS],
                'Frozen release documents differ')
        wizard = verifier.read_json_entry(archive, PREFIX + 'setup-ui.json')
        native = verifier.read_json_entry(archive, PREFIX + 'native-build.json')
        require(wizard['success'] is True and wizard['manifest_sha256'] == payload_manifest and
                wizard['setup_sha256'] == hashes['CatHorizon-Setup.exe'] and
                wizard['payload_sha256'] == hashes['CatHorizon-Payload.zip'], 'Wizard evidence differs')
        require(files['CatHorizon.exe']['sha256'] == native['sha256'] and files['CatHorizon.exe']['size'] == native['bytes'],
                'Native host differs from the tested build')
        compiled = verified['sources']['compiled_build_inputs']
        for suffix in ('compiled-ui', 'compiled-contracts'):
            qa = verifier.read_json_entry(archive, PREFIX + suffix + '.json')
            require(qa['success'] is True and qa['version'] == VERSION and qa['engine_sha256'] == compiled['engine']['sha256']
                    and qa['compiled_inputs_sha256'] == compiled['sha256'], 'QA evidence differs: ' + suffix)
    require(all(verifier.sha256(directory / name) == digest for name, digest in metadata.items()),
            'Distribution metadata changed during verification')
    summary = {'version': VERSION, 'artifacts': verified['artifacts'], 'metadata_sha256': metadata, 'payload_files': len(files),
               'source_files': len(rows), 'frozen_documents': len(DOCUMENTS), 'inputs': verified['sources']['v5_inputs_verified']}
    if snapshot:
        summary['snapshot'] = check_snapshot(snapshot, manifest)
    return summary, attachments


def stage(directory, target, summary, attachments):
    package.checked_directory(target.parent)
    require(not os.path.lexists(target), 'Output already exists; refusing replacement')
    expected = {item['name']: item['sha256'] for item in summary['artifacts']}
    expected.update(summary['metadata_sha256'])
    with tempfile.TemporaryDirectory(dir=target.parent, prefix='cathorizon-delivery-') as temp:
        work = Path(temp) / 'exports'
        work.mkdir()
        for name in DISTRIBUTION:
            info = package.copy_hash(directory / name, work / name)
            require(info['sha256'] == expected[name], 'Distribution file changed: ' + name)
        for name, data in attachments.items():
            with (work / name).open('xb') as stream:
                stream.write(data)
            expected[name] = hashlib.sha256(data).hexdigest()
        require(checked_hashes(work) == expected, 'Exported file hashes differ')
        require(not os.path.lexists(target), 'Destination appeared during staging')
        work.rename(target)
    require(checked_hashes(target) == expected, 'Final file hashes differ')
    return [{'name': name, 'bytes': (target / name).stat().st_size, 'sha256': expected[name]} for name in sorted(expected)]


def checked_hashes(directory):
    return {name: verifier.sha256(path) for name, path in package.walk_files(directory)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path, nargs='?')
    parser.add_argument('--freeze-docs', action='store_true')
    parser.add_argument('--snapshot', type=Path)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    if args.freeze_docs:
        if args.directory or args.snapshot or args.output:
            parser.error('Use --freeze-docs alone, before packaging')
        print(json.dumps(freeze_documents()))
        return
    if not args.directory or args.output and not args.snapshot:
        parser.error('Supply the distribution directory; --output also requires a staged --snapshot')
    directory = args.directory.absolute()
    summary, attachments = check_release(directory, args.snapshot.absolute() if args.snapshot else None)
    if args.output:
        report = directory / 'final-delivery.json'
        require(not os.path.lexists(report), 'A delivery record already exists')
        assets = stage(directory, args.output.absolute(), summary, attachments)
        summary['assets_verified'] = len(assets)
        package.write_json(report, {**summary, 'schema_version': 1, 'assets': assets, 'success': True,
                                    'scope': 'Local export only', 'recorded_at_utc': datetime.now(timezone.utc).isoformat()})
    print(json.dumps(summary, ensure_ascii=False))


if __name__ == '__main__':
    main()
