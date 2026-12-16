#!/usr/bin/env python3
"""Stage only reviewed QA files in the existing sparse QA worktree. Never pushes or uploads."""
import argparse
import json
from pathlib import Path
import re
import subprocess

from check_0101_build import HOST, ROOT, PREFIX, identity, package, require, verify
from check_0100_publication import gh, REPO

QA = ROOT / 'analysis/qa-0101-ci'
FILES = ('check_0101_native.py', 'check_0101_hosted.py', 'run_0101_hosted.ps1')
BASE = ('check_0100_native.py', 'check_0100_hosted.py', 'smoke_installer_ui.py', 'smoke_native.py',
        'check_050_session_runtime.py', 'check_050_installed_ui.py', 'check_studio_020.py', 'run_050_installed_ui.py')


def render_workflow(pins):
    template = ROOT / 'tools/desktop-0101.yml.template'
    package.checked_regular_file(template)
    text = template.read_text(encoding='utf-8')
    require(set(pins) == {'QA_ASSET','QA_ENGINE','QA_PAYLOAD','QA_HOST','QA_TOOL'}, 'Unexpected pins')
    for key, value in pins.items():
        require(re.fullmatch('[1-9][0-9]*' if key == 'QA_ASSET' else '[a-f0-9]{64}', value) and
                text.count('@'+key+'@') == 1, 'Invalid workflow field: '+key)
        text = text.replace('@'+key+'@',value)
    return text.encode()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--candidate', type=Path, required=True)
    parser.add_argument('--release-id', type=int, required=True)
    parser.add_argument('--prepare', action='store_true')
    args = parser.parse_args()
    candidate = args.candidate.absolute()
    require(candidate.parent == ROOT/'dist' and re.fullmatch(r'release-0\.10\.1-candidate-[0-9]+', candidate.name), 'Expected QA candidate')
    package.checked_directory(candidate)
    archive = candidate/'CatHorizon-Payload.zip'
    payload = identity(archive)['sha256']
    result = verify.verify_archive(archive, 'package-manifest.json')
    require(result['version'] == '0.10.1', 'Wrong payload version')
    host = json.loads((ROOT/(PREFIX+'native-build.json')).read_bytes())['sha256']
    require(host == identity(HOST)['sha256'] == identity(candidate/'package/CatHorizon.exe')['sha256'], 'Host mismatch')
    require(json.loads(gh('user'))['login'] == 'Drakksz', 'Unexpected account')
    release = json.loads(gh(f'repos/{REPO}/releases/{args.release_id}'))
    require(release['draft'] and release['tag_name'] == 'v0.10.1', 'Not a candidate draft')
    asset, = [a for a in release['assets'] if a['name'] == archive.name]
    require(asset['digest'] == 'sha256:' + payload and asset['size'] == archive.stat().st_size and asset['state'] == 'uploaded', 'Draft payload mismatch')
    require(subprocess.check_output(['git','-C',str(QA),'branch','--show-current']).strip() == b'qa/desktop-0101', 'Wrong QA branch')
    for name in BASE:
        require(identity(QA/'tools'/name) == identity(ROOT/'tools'/name), 'Different shared QA code: '+name)
    pins = {'QA_PAYLOAD':payload,'QA_ENGINE':result['engine_sha256'],'QA_HOST':host,
            'QA_TOOL':identity(ROOT/'tools'/FILES[0])['sha256'], 'QA_ASSET':str(asset['id'])}
    paths = {'tools/'+name:(ROOT/'tools'/name).read_bytes() for name in FILES}
    paths['.github/workflows/desktop-0101.yml'] = render_workflow(pins)
    if args.prepare:
        for name, data in paths.items():
            target = QA/name
            target.parent.mkdir(exist_ok=True, parents=True)
            package.checked_directory(target.parent)
            if target.exists():
                package.checked_regular_file(target)
                require(target.read_bytes() == data, 'Existing CI file differs: '+name)
            else:
                with target.open('xb') as stream:
                    stream.write(data)
            require(target.read_bytes() == data, 'QA copy failed')
    print(json.dumps(dict(pins=pins, prepared=args.prepare)))


if __name__ == '__main__':
    main()
