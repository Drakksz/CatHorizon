#!/usr/bin/env python3
"""Check the 0.10.0 release inputs and the selected build, without installing it.

Pass --build REVISION to validate a local build; --exercise additionally checks
the CLI and embedded documentation using an isolated temporary profile. Only
--select-manifest SHA256 stores the verified manifest in analysis/ for delivery.
"""
import argparse
import ctypes
from ctypes import wintypes as w
import json
from pathlib import Path
import re
import secrets
import struct
import subprocess
import tempfile
import zipfile

import package_release as package
import smoke_installer_ui as gui
import verify_release as verify
from run_0100_delivery import ROOT, VERSION, PREFIX, require


def identity(path):
    size = package.checked_regular_file(path).st_size
    return dict(bytes=size, sha256=verify.sha256(path))


def desktop_info(path):
    api = gui.Windows()
    length = w.DWORD()
    size = api.version.GetFileVersionInfoSizeW(str(path), ctypes.byref(length))
    api.check(size)
    buffer = ctypes.create_string_buffer(size)
    api.check(api.version.GetFileVersionInfoW(str(path), 0, size, buffer))
    address, count = w.LPVOID(), w.UINT()

    def query(field):
        api.check(api.version.VerQueryValueW(buffer, field, ctypes.byref(address), ctypes.byref(count)))
        return address.value

    lang, cp = struct.unpack('<HH', ctypes.string_at(query(r'\VarFileInfo\Translation'), 4))
    def text(field):
        return ctypes.wstring_at(query(f'\\StringFileInfo\\{lang:04x}{cp:04x}\\{field}'))

    require(text('OriginalFilename') == path.name and text('ProductName') == 'CatHorizon', 'Wrong host')
    require(text('ProductVersion') == VERSION and text('FileVersion') == VERSION + '.0', 'Wrong host version')
    return dict(product_version=text('ProductVersion'), file_version=text('FileVersion'))


def check_dependencies():
    base = ROOT / 'dist/release-0.9.0'
    archive = base / 'CatHorizon-Payload.zip'
    previous = json.loads((ROOT / 'analysis/release-0.9.0-publication-verification.json').read_bytes())
    pin, = [row for row in previous['assets'] if row['name'] == archive.name]
    require(previous['success'] and pin['matched'] and pin['remote_sha256'] == verify.sha256(archive), 'Wrong dependency payload')
    with zipfile.ZipFile(archive) as payload:
        files = verify.records_by_path(verify.read_json_entry(payload, 'package-manifest.json'), 'dependencies')
    prefix = 'engine/deps/'
    expected = {key[len(prefix):]: (row['size'], row['sha256']) for key, row in files.items() if key.startswith(prefix)}
    found = {key: (path.stat().st_size, verify.sha256(path)) for key, path in package.walk_files(base / 'package/engine/deps')}
    require(expected and expected == found, 'Runtime dependencies differ from published payload')
    return len(found)


def inputs():
    proof = ROOT / (PREFIX + 'independent-authorship.json')
    registry = json.loads((ROOT / (PREFIX + 'adaptations.json')).read_bytes())
    rows = json.loads(proof.read_bytes())['records']
    for row in rows:
        facts = identity(ROOT / 'source' / row['path'])
        print(Path(row['path']).name, facts)
        require(all(row[key] == value for key, value in facts.items()), 'Authorship differs: ' + row['path'])
    linked = {item['path']: item['authorshipEvidence'] for item in registry if 'authorshipEvidence' in item}
    require(linked.keys() == {item['path'] for item in rows} and all(
        item['path'] == proof.relative_to(ROOT).as_posix() and item['sha256'] == verify.sha256(proof)
        for item in linked.values()), 'Registration differs from authorship receipt')
    integration = ROOT / 'source/packages/v5-recovery/integration.json'
    data = json.loads(integration.read_bytes())
    require(data['version'] == VERSION and data['currentIntegrationSha256'] == verify.sha256(
        integration.with_name('current-integration.json')), 'Wrong source integration')
    host = ROOT / 'dist/native/CatHorizon.exe'
    print('host', {**identity(host), **desktop_info(host)})
    print('seal', data['buildRevision'], verify.sha256(integration), 'runtime files', check_dependencies())


def build(revision, exercise, select_manifest=None):
    require(re.fullmatch(r'\d{8}-\d{6}-[a-f0-9]{6}', revision), 'Expected a local build revision')
    path = ROOT / 'source/.cathorizon-build' / revision
    report = path / 'build-result.json'
    package.checked_regular_file(report)
    data = json.loads(report.read_bytes().decode('utf-8-sig'))
    require(data['success'] and data['exitCode'] == 0 and data['version'] == VERSION and
            data['buildRevision'] == revision and data['variant'] == 'V5' and data['target'] == 'Cli' and
            data['bun'] == '1.4.4', 'Unsuccessful or unrelated engine build')
    root = path / 'cli/cli-windows-x64'
    engine = root / 'bin/opencode.exe'
    manifest = root / 'cathorizon-source-inputs.json'
    package.checked_regular_file(engine)
    package.checked_regular_file(manifest)
    checked = verify.verify_build_inputs_file(manifest, engine, ROOT / 'source', VERSION)
    for name in ('opencode.exe', 'cathorizon.exe'):
        image = root / 'bin' / name
        row, = [item for item in data['artifacts'] if Path(item['path']) == image]
        require(identity(image) == checked['engine'] == dict(bytes=row['bytes'], sha256=row['sha256'].lower()), 'Build artifact changed')
    print('build', json.dumps(checked), 'build_report_sha256', verify.sha256(report))
    if select_manifest:
        require(checked['sha256'] == select_manifest and checked['path'] == PREFIX + 'engine-inputs.json',
                'Expected the selected manifest and version')
        target = ROOT / checked['path']
        package.checked_directory(target.parent)
        if not target.exists():
            receipt = package.copy_hash(manifest, target)
            require(receipt == {'size': checked['bytes'], 'sha256': select_manifest}, 'Manifest changed during copy')
        require(identity(target) == {'bytes': checked['bytes'], 'sha256': select_manifest}, 'Another build is selected')
        print('Selected', checked['path'], select_manifest)
    if not exercise:
        return
    from check_090_questions import asset_reader
    from check_studio_020 import build_isolated_env
    pins = argparse.Namespace(version=VERSION, engine=engine, engine_sha256=checked['engine']['sha256'],
                              compiled_inputs=manifest, compiled_inputs_sha256=checked['sha256'])
    evidence = {}
    with tempfile.TemporaryDirectory(dir=path) as temporary:
        work = Path(temporary)
        env = build_isolated_env(work / 'profile', secrets.token_urlsafe(32))
        env.update(CATHORIZON_IMPORT_OPENCODE='0', CATHORIZON_PROVIDER_PROXY_AUTOSTART='0',
                   HTTP_PROXY='http://127.0.0.1:1', HTTPS_PROXY='http://127.0.0.1:1')
        with gui.LockedImage(gui.Windows(), engine) as lock:
            require(lock.fingerprint() == pins.engine_sha256, 'Unrecognized CLI')
            version = subprocess.check_output([engine, '--version'], cwd=work, env=env, timeout=30).decode().strip()
            require(version == f'cathorizon v{VERSION}', 'CLI version mismatch')
        with asset_reader(pins, work, evidence) as read:
            require(b'cathorizon-ui-bootstrap' in read('index.html'), 'Missing boot script')
            docs = read('docs/index.html').decode()
            require(f'<span class="version">{VERSION}</span>' in docs and '<code>cathorizon</code>' in docs
                    and 'Start-Process' in docs, 'Missing documentation or version')
            for name in ('docs.css', 'docs.js', 'cathorizon-icon.png', 'favicon.png'):
                require(read('docs/' + name), 'Missing docs asset')
        print('CLI', version, 'root and five docs assets verified', evidence['cleanup'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--build')
    parser.add_argument('--exercise', action='store_true')
    parser.add_argument('--select-manifest', help='Select a verified SHA-256 after QA. Never replaces another build.')
    args = parser.parse_args()
    if (args.exercise or args.select_manifest is not None) and not args.build:
        parser.error('--exercise and --select-manifest require --build')
    if args.select_manifest is not None and (args.exercise or not re.fullmatch('[0-9a-f]{64}', args.select_manifest)):
        parser.error('Use --select-manifest with a lowercase SHA-256 separately, after --exercise')
    inputs()
    if args.build:
        build(args.build, args.exercise, args.select_manifest)
