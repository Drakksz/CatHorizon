#!/usr/bin/env python3
"""Compare the 28 published files with the frozen export; optionally record or deliver the verified Setup."""
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
from unittest.mock import patch

import check_0100_publication as previous
from run_0101_delivery import (ROOT, PREFIX, VERSION, check_release, package, require, identity,
                               DOCUMENTS, FREEZE, export, verifier)

TAG = 'v'+VERSION
RECEIPT = PREFIX+'publication-verification.json'
STAGE = ROOT/'analysis/qa-0101-assets'


def subject(name):
    path = ROOT/name
    package.checked_regular_file(path)
    return dict(path=name, **identity(export.public_report_content(name, path.read_bytes(), root=ROOT)))


def docs(receipt):
    proof = subject(RECEIPT)
    prior = json.loads((ROOT/'analysis/release-0.10.0-docs-published.json').read_bytes())
    return dict(schema_version=1, version=VERSION, phase='post-publication-branch-docs', evidence=[proof],
                pre_publication_freeze=subject(FREEZE), previous_release_subjects=prior['subjects'],
                recorded_at_utc=datetime.now(timezone.utc).isoformat(), subjects=[subject(name) for name in DOCUMENTS],
                publication=dict(tag=TAG, repository=previous.REPO, commit=receipt['commit'], receipt=RECEIPT,
                                 receipt_sha256=proof['sha256'], assets_verified=receipt['assets_matched']))


def deliver(receipt):
    name = 'CatHorizon-Setup.exe'
    row, = [r for r in receipt['assets'] if r['name'] == name]
    target = Path(os.environ['USERPROFILE'])/'Desktop'/('CatHorizon-'+VERSION)
    package.checked_directory(target.parent)
    require(not os.path.lexists(target), 'New destination required')
    target.mkdir()
    copied = package.copy_hash(STAGE/name, target/name)
    require(copied == {'size':row['bytes'],'sha256':row['remote_sha256']} and
            verifier.sha256(target/name) == row['remote_sha256'] and len(package.walk_files(target)) == 1,
            'Desktop Setup differs')
    print('Setup:', target/name, copied)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--release-id', type=int, required=True)
    parser.add_argument('--commit', required=True)
    mode = parser.add_mutually_exclusive_group()
    for flag in ('draft','record','record-docs','deliver'):
        mode.add_argument('--'+flag, action='store_true')
    args = parser.parse_args()
    args.desktop = STAGE
    with patch.multiple(previous, VERSION=VERSION, PREFIX=PREFIX, TAG=TAG, RECEIPT=RECEIPT, check_release=check_release):
        report = previous.remote(args)
    if args.record:
        package.write_json(ROOT/RECEIPT, report)
    if args.record_docs or args.deliver:
        prior = json.loads((ROOT/RECEIPT).read_bytes())
        require({**prior,'verified_at_utc':report['verified_at_utc']} == report and report['success'] and
                report['is_latest'] and not report['draft'] and report['assets_matched'] == 28, 'Published release changed')
        if args.record_docs:
            package.write_json(ROOT/(PREFIX+'docs-published.json'), docs(prior))
        else:
            deliver(prior)
    print(json.dumps({k:v for k,v in report.items() if k != 'assets'}))


if __name__ == '__main__':
    main()
