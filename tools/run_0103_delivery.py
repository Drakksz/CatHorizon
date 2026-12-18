#!/usr/bin/env python3
"""Verify a packaged CatHorizon 0.10.3 distribution offline.

Reuses verify_release and the staged-snapshot comparison shared by the 0.10.1
delivery tool. Checks artifact bytes, ZIP inventories, embedded payload, compiled
input binding and version; an optional snapshot must already be staged in Git.
--report writes a new verification receipt only. No QA suite, product, installer,
publication, attachment export or historical 0.10.1 release gate is executed.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import zipfile

import package_release as package
import verify_release as verifier
from run_090_delivery import ARTIFACTS, DISTRIBUTION, check_snapshot, identity, public_text, require

VERSION = '0.10.3'
HISTORICAL_PUBLIC_QA_COMMIT = 'b233a6bfa7ea95f50b65355f71008c8e127687a0'
# Immutable public receipt already shipped by the historical GitHub snapshot.
HISTORICAL_PUBLIC_QA = {
    'analysis/qa-0102-host-exit.json': {
        'bytes': 4195,
        'sha256': '1992af58b58069135dc8436e4de20847ff599c14b6fb541a83293e09b24797e9',
    },
}


def check_public_qa_inventory(archive: zipfile.ZipFile, rows: dict[str, dict]) -> list[dict]:
    """Permit only byte-pinned historical public QA; reject private QA paths."""
    names = sorted(name for name in set(rows) | set(archive.namelist())
                   if name.casefold().startswith('analysis/qa-'))
    historical = []
    for name in names:
        require(name in HISTORICAL_PUBLIC_QA,
                f'Private QA inventory is not a public distribution input: {name}')
        expected = HISTORICAL_PUBLIC_QA[name]
        record = rows.get(name, {})
        require(record.get('size') == expected['bytes']
                and record.get('sha256', '').lower() == expected['sha256'],
                f'Historical public QA manifest identity differs: {name}')
        entry = archive.getinfo(name)
        require(entry.file_size == expected['bytes']
                and identity(archive.read(entry)) == expected,
                f'Historical public QA bytes differ: {name}')
        historical.append(dict(path=name, **expected, source_commit=HISTORICAL_PUBLIC_QA_COMMIT))
    return historical


def check_release(directory: Path, snapshot: Path | None = None):
    directory = directory.absolute()
    package.checked_directory(directory)
    for name in DISTRIBUTION:
        package.checked_regular_file(directory / name)
    metadata = {name: verifier.sha256(directory / name) for name in DISTRIBUTION if name not in ARTIFACTS}
    release = json.loads(public_text((directory / 'release.json').read_bytes(), 'release.json'))
    require(release.get('name') == 'CatHorizon' and release.get('version') == VERSION,
            'Expected a CatHorizon 0.10.3 distribution')
    require(release.get('integrityVerified') is True and release.get('integrityReport') == 'integrity-verification.json',
            'Missing distribution integrity declaration')
    require({item['path'] for item in release.get('artifacts', [])} == set(ARTIFACTS),
            'Distribution artifact names must be portable and exact')

    verified = verifier.verify(directory)
    require(verified.get('success') is True and verified.get('product_executed') is False
            and verified.get('runtime_parity_verified') is False
            and verified['payload']['version'] == verified['sources']['version'] == VERSION,
            'Distribution verifier returned an unexpected version or execution scope')
    integrity = json.loads(public_text((directory / 'integrity-verification.json').read_bytes(), 'integrity report'))
    require(integrity == {**verified, 'directory': '.'}, 'Integrity report differs from fresh verification')
    hashes = {item['name']: item['sha256'] for item in verified['artifacts']}
    require(release.get('validatedInstallerSha256') == hashes['CatHorizon-Setup.exe'],
            'Declared installer hash differs from the distributed Setup')
    compiled = verified['sources']['compiled_build_inputs']
    with zipfile.ZipFile(directory / 'CatHorizon-Source.zip') as archive:
        manifest = verifier.read_json_entry(archive, 'source-manifest.json')
        rows = verifier.records_by_path(manifest, 'source archive')
        historical_public_qa = check_public_qa_inventory(archive, rows)

    summary = dict(schema_version=1, version=VERSION, success=True,
                   scope='Offline distribution and optional staged-snapshot verification only',
                   product_executed=False, runtime_parity_verified=False,
                   artifacts=verified['artifacts'], metadata_sha256=metadata,
                   payload_files=verified['payload']['files'], source_files=len(rows),
                   historical_public_qa=historical_public_qa,
                   engine_sha256=compiled['engine']['sha256'], compiled_inputs_sha256=compiled['sha256'])
    if snapshot is not None:
        summary['snapshot'] = check_snapshot(snapshot.absolute(), manifest)
    require(all(verifier.sha256(directory / name) == digest for name, digest in metadata.items()),
            'Distribution metadata changed during verification')
    require(all(verifier.sha256(directory / item['name']) == item['sha256']
                and (directory / item['name']).stat().st_size == item['size'] for item in verified['artifacts']),
            'Distribution artifact changed during verification')
    return summary


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('directory', type=Path, help='Packaged 0.10.3 release directory')
    parser.add_argument('--snapshot', type=Path, help='Existing public snapshot with its exact files already staged in Git')
    parser.add_argument('--report', type=Path, help='New JSON receipt; parent directory must already exist')
    args = parser.parse_args(argv)
    if args.report:
        args.report = args.report.absolute()
        package.checked_directory(args.report.parent)
        require(not os.path.lexists(args.report), 'Verification receipt already exists; refusing replacement')
    summary = check_release(args.directory, args.snapshot)
    result = dict(summary, recorded_at_utc=datetime.now(timezone.utc).isoformat(),
                  tool_sha256=identity(Path(__file__).read_bytes())['sha256'])
    if args.report:
        package.write_json(args.report, result)
    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
