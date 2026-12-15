#!/usr/bin/env python3
"""Compare the staged distribution and GitHub release. Never modifies the remote."""
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import subprocess

from run_0100_delivery import ROOT, PREFIX, VERSION, check_release, package, verifier, require, identity, DOCUMENTS, FREEZE, export, DISTRIBUTION

REPO = 'Drakksz/CatHorizon'
TAG = 'v' + VERSION
RECEIPT = PREFIX + 'publication-verification.json'


def gh(*arguments):
    env = os.environ.copy()
    if not any(env.get(key) for key in ('GH_CONFIG_DIR','GH_TOKEN','GITHUB_TOKEN')) and env.get('LOCALAPPDATA') and env.get('APPDATA'):
        if Path(env.get('XDG_CONFIG_HOME','')) == Path(env['LOCALAPPDATA']) / 'CatHorizon/config':
            env['GH_CONFIG_DIR'] = str(Path(env['APPDATA']) / 'GitHub CLI')
    result = subprocess.run(['gh','api','--hostname','github.com',*arguments], env=env, capture_output=True, timeout=90)
    require(result.returncode == 0, 'GitHub API read failed')
    return result.stdout


def remote(args):
    require(re.fullmatch('[0-9a-f]{40}', args.commit), 'Expected full commit SHA')
    directory = ROOT / ('dist/release-' + VERSION)
    summary, attachments = check_release(directory, None)
    delivery = json.loads((directory/'final-delivery.json').read_bytes())
    require(delivery['success'] is True and all(summary[k] == delivery[k] for k in summary), 'Local delivery changed')
    expected = {item['name']:item for item in delivery['assets']}
    desktop = dict(package.walk_files(args.desktop.absolute()))
    require(len(expected) == len(delivery['assets']) == 28 and expected.keys() == desktop.keys() == set(DISTRIBUTION) | set(attachments), 'Unexpected local inventory')
    for name,path in desktop.items():
        size, sha = path.stat().st_size, verifier.sha256(path)
        require(expected[name] == dict(name=name, bytes=size, sha256=sha), 'Desktop file changed: ' + name)
        if name in attachments:
            require(identity(attachments[name]) == dict(bytes=size, sha256=sha), 'Source archive attachment differs')
        else:
            require(verifier.sha256(directory/name) == sha, 'Canonical distribution differs')
    require(json.loads(gh('user'))['login'] == 'Drakksz', 'Unexpected GitHub login')
    prefix = f'repos/{REPO}/'
    release = json.loads(gh(prefix + f'releases/{args.release_id}'))
    require(release['tag_name'] == TAG and release['draft'] is args.draft and not release['prerelease'], 'Wrong release state')
    if args.draft:
        require(release['target_commitish'] == args.commit, 'Draft points at a different commit')
    else:
        require(json.loads(gh(prefix+'releases/latest'))['id'] == args.release_id, 'Not latest')
        tag = json.loads(gh(prefix+'git/ref/tags/'+TAG))['object']
        if tag['type'] == 'tag':
            tag = json.loads(gh(prefix+'git/tags/'+tag['sha']))['object']
        require(tag['type'] == 'commit' and tag['sha'] == args.commit, 'Wrong tag target')
    actual = {item['name']:item for item in release['assets']}
    require(len(actual) == len(release['assets']) and actual.keys() == expected.keys(), 'Unexpected remote inventory')
    matches = []
    for name, item in sorted(expected.items()):
        asset = actual[name]
        require(asset['state'] == 'uploaded' and asset['size'] == item['bytes'] and
                asset['digest'] == 'sha256:'+item['sha256'], 'Remote digest or size differs: '+name)
        matches.append(dict(name=name, bytes=item['bytes'], local_sha256=item['sha256'], matched=True,
                            remote_size=asset['size'], remote_sha256=asset['digest'][7:]))
        if name in ('SHA256SUMS','release.json'):
            downloaded = gh(prefix+'releases/assets/'+str(asset['id']), '-H', 'Accept: application/octet-stream')
            require(downloaded == desktop[name].read_bytes(), 'Downloaded manifest differs: '+name)
    return dict(schema_version=1, version=VERSION, tag=TAG, repository=REPO, commit=args.commit, release_id=args.release_id,
                draft=args.draft, prerelease=False, is_latest=not args.draft, release_url=release['html_url'], success=True,
                verified_at_utc=datetime.now(timezone.utc).isoformat(), assets=matches, assets_count=len(actual),
                assets_matched=len(matches), downloaded_manifests_byte_equal=True)


def docs(receipt):
    require(receipt['success'] and receipt['is_latest'] and receipt['tag'] == TAG, 'Unverified release')
    def subject(name):
        path = ROOT/name
        package.checked_regular_file(path)
        return dict(path=name, **identity(export.public_report_content(name,path.read_bytes(),root=ROOT)))
    proof = subject(RECEIPT)
    prior = json.loads((ROOT/'analysis/release-0.9.0-docs-published.json').read_bytes())
    return dict(schema_version=1, version=VERSION, phase='post-publication-branch-docs', evidence=[proof],
                pre_publication_freeze=subject(FREEZE), previous_release_subjects=prior['subjects'],
                recorded_at_utc=datetime.now(timezone.utc).isoformat(), subjects=[subject(name) for name in DOCUMENTS],
                publication=dict(tag=TAG, repository=REPO, commit=receipt['commit'], receipt=RECEIPT,
                                 receipt_sha256=proof['sha256'], assets_verified=receipt['assets_matched']))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--release-id', type=int, required=True)
    parser.add_argument('--commit', required=True)
    parser.add_argument('--desktop', type=Path, required=True)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--draft', action='store_true')
    mode.add_argument('--record', action='store_true')
    mode.add_argument('--record-docs', action='store_true')
    args = parser.parse_args()
    report = remote(args)
    if args.record:
        package.write_json(ROOT/RECEIPT, report)
    if args.record_docs:
        prior = json.loads((ROOT/RECEIPT).read_bytes())
        require({**prior,'verified_at_utc':report['verified_at_utc']} == report, 'Published release changed')
        package.write_json(ROOT/(PREFIX+'docs-published.json'), docs(prior))
    print(json.dumps({k:v for k,v in report.items() if k != 'assets'}))
