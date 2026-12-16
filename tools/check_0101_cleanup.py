#!/usr/bin/env python3
"""Plan cleanup of generated Windows outputs. Apply only the rechecked plan after delivery."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import zipfile

from check_0101_build import ROOT, PREFIX, VERSION, package, require, verify
from check_050_installed_ui import process_table, process_image

DESKTOP = Path(os.environ['USERPROFILE'])/'Desktop'
HISTORY = ROOT/'analysis/build-output-history/cleanup-0.10.1'
RECEIPT = ROOT/(PREFIX+'cleanup.json')
VERSIONS = ('0.8.0','0.8.1','0.8.2','0.9.0','0.10.0',VERSION)
SETUP = 'CatHorizon-Setup.exe'
PAYLOAD = 'CatHorizon-Payload.zip'
SOURCE = 'CatHorizon-Source.zip'
ARCHIVE = {'build-result.json','release.json','publication-verification.json','integrity-verification.json',
           'final-delivery.json','candidate-inputs.private.json','SHA256SUMS','USO.md','ENTREGA.md'}


def read(path):
    require(package.checked_regular_file(path).st_size < 8 * 1024**2, 'Oversized marker')
    return json.loads(path.read_bytes().decode('utf-8-sig'))


def digest(path):
    package.checked_regular_file(path)
    return verify.sha256(path)


def published(version):
    doc = read(ROOT/f'analysis/release-{version}-publication-verification.json')
    require(doc['version'] == version and doc['success'] and not doc['draft'] and doc['tag'] == 'v'+version
            and doc['release_url'] == f'https://github.com/Drakksz/CatHorizon/releases/tag/v{version}', 'Wrong receipt')
    rows = {}
    for row in doc['assets']:
        if row.get('matched') is True and row['remote_sha256'] == row['local_sha256']:
            rows[row['name']] = row['remote_sha256']
        elif row.get('remote_digest_verified') is True:
            rows[row['name']] = row['sha256']
    if version == VERSION:
        require(doc['is_latest'] and not doc['prerelease'] and doc['downloaded_manifests_byte_equal'] and
                len(rows) == doc['assets_matched'] == doc['assets_count'] == 28, 'Incomplete release verification')
    return rows


def gate():
    current = published(VERSION)
    setup = DESKTOP/('CatHorizon-'+VERSION)/SETUP
    require(digest(setup) == current[SETUP] and len(package.walk_files(setup.parent)) == 1, 'Missing standalone Setup')
    require((ROOT/'source/VERSION').read_text(encoding='utf-8').strip() == VERSION, 'Wrong source version')
    require(read(ROOT/(PREFIX+'docs-published.json'))['publication']['receipt_sha256'] ==
            digest(ROOT/(PREFIX+'publication-verification.json')), 'Post-publication receipt missing')
    return current


def identify_release(root, version, files, candidate):
    archive = files[PAYLOAD]
    checked = verify.verify_archive(archive, 'package-manifest.json')
    require(checked['version'] == version and checked['engine_manifest_verified'], 'Wrong release package')
    with zipfile.ZipFile(archive) as z:
        manifest = verify.read_json_entry(z,'package-manifest.json')
        expected = {'package/'+r['path']:r['sha256'] for r in manifest['files']}
        expected['package/package-manifest.json'] = hashlib.sha256(z.read('package-manifest.json')).hexdigest()
    pins = published(version) if not candidate else {}
    require(verify.verify_embedded_payload(files[SETUP], archive)['exact_bytes_embedded'], 'Wrong installer')
    if not candidate:
        require(all(digest(files[n]) == pins[n] for n in (SETUP,PAYLOAD,SOURCE)), 'Unpublished bytes')
    elif SOURCE in files:
        meta = read(files['release.json'])
        require(meta['version'] == version and meta['name'] == 'CatHorizon' and
                any(Path(r['path']).name == SOURCE and r['sha256'].lower() == digest(files[SOURCE])
                    for r in meta['artifacts']), 'Unrecognized source archive')
    selected = {SETUP,PAYLOAD} | ({SOURCE} if SOURCE in files else set())
    for name, path in files.items():
        if name in expected and digest(path) == expected[name]:
            selected.add(name)
        elif name in ARCHIVE or re.fullmatch(r'release-0\.8\.2-candidate-\d+-engine-inputs\.json',name):
            selected.add(name)
    return selected


def identify_build(root, files):
    marker = read(files['build-result.json'])
    require(marker['buildRevision'] == root.name and marker['target'] == 'Cli' and marker['variant'] == 'V5'
            and marker['version'] in VERSIONS and marker['source'] == 'ArthurSimin/GambiarraInfinite', 'Wrong build')
    images = {Path(row['path']):row['sha256'].lower() for row in marker['artifacts']}
    selected = set()
    for name, file in files.items():
        if name in ('build-result.json','build.log','stdout.log','stderr.log'):
            selected.add(name)
        elif file in images and digest(file) == images[file]:
            selected.add(name)
        elif re.fullmatch(r'cli/cli-windows-x64/(?:package\.json|cathorizon-source-inputs\.json|bin/[\w.\-]+\.map)',name):
            selected.add(name)
        elif re.fullmatch(r'environment/xdg_cache_home/bun/@t@/[a-fA-F0-9]{16}\.pile',name):
            selected.add(name)
    return selected


def groups(current):
    builds = ROOT/'source/.cathorizon-build'
    dist = ROOT/'dist'
    for root in (builds,dist,DESKTOP):
        package.checked_directory(root)
    for root in sorted(builds.iterdir()):
        if re.fullmatch(r'\d{8}-\d{6}-[a-f0-9]{6}',root.name):
            files = dict(package.walk_files(root))
            if 'build-result.json' in files:
                yield root,files,identify_build(root,files)
    for root in sorted(dist.iterdir()):
        match = re.fullmatch(r'release-(\d+\.\d+\.\d+)(-candidate-\d+)?',root.name)
        if match and match[1] in VERSIONS and (match[1] != VERSION or current):
            files = dict(package.walk_files(root))
            if {PAYLOAD,SETUP} <= files.keys():
                yield root,files,identify_release(root,match[1],files,bool(match[2]))
    for root in (ROOT/'native/desktop/target',ROOT/'native/installer/target',dist/'native-0.8.2'):
        if not root.exists():
            continue
        files = dict(package.walk_files(root))
        require(files['CACHEDIR.TAG'].read_bytes().startswith(b'Signature: 8a477f597d28d172789f06886806bc55'),
                'Unexpected Cargo target')
        selected = {n for n in files if n in ('CACHEDIR.TAG','.rustc_info.json') or
                    n.startswith(('debug/','release/')) and (n.split('/')[1] in ('build','deps','incremental','.fingerprint',
                    '.cargo-lock','.cargo-artifact-lock','.cargo-build-lock')
                    or re.fullmatch(r'(?:debug|release)/(?:libcathorizon[\w-]*|CatHorizon(?:[-_]Setup)?)\.(?:d|pdb|exe|rlib)',n))}
        yield root,files,selected
    if current:
        root = dist/'native'
        if root.exists():
            files = dict(package.walk_files(root))
            if 'CatHorizon.exe' in files and digest(files['CatHorizon.exe']) == read(ROOT/(PREFIX+'native-build.json'))['sha256']:
                yield root,files,{'CatHorizon.exe'}
    for version in VERSIONS:
        root = DESKTOP/('CatHorizon-'+version) if version != VERSION else ROOT/'analysis/qa-0101-assets'
        if not root.exists() or (version == VERSION and not current):
            continue
        pins = published(version)
        files = dict(package.walk_files(root))
        yield root,files,{n for n,p in files.items() if n in pins and digest(p) == pins[n]}


def idle(roots):
    for pid,row in process_table().items():
        name = row['name'].lower()
        if name in ('cargo.exe','rustc.exe','link.exe','cathorizon-setup.exe'):
            raise ValueError('Active compiler or installer')
        if name in ('opencode.exe','cathorizon.exe','opencode-cli.exe','whisper-server.exe','tor.exe','bun.exe'):
            image = process_image(pid)
            require(not any(image.is_relative_to(root) for root in roots), 'Output still in use')


def fingerprint(path):
    st = package.checked_regular_file(path)
    return (st.st_dev, st.st_ino, st.st_size, st.st_mtime_ns, verify.sha256(path))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--execute', metavar='REVIEWED_PLAN_SHA256')
    args = parser.parse_args()
    current = gate() if args.execute or (ROOT/(PREFIX+'publication-verification.json')).exists() else None
    require(not RECEIPT.exists(), 'Existing cleanup receipt')
    rows, paths, groups_info = [], [], []
    for root, files, selected in groups(current):
        key = root.relative_to(ROOT).as_posix() if root.is_relative_to(ROOT) else 'Desktop/'+root.name
        kept = set(files) - selected
        group = dict(path=key,files=len(selected),preserved=len(kept),bytes=0)
        if kept:
            print(key,'unselected:',len(kept),'extensions:',sorted({Path(n).suffix for n in kept})[:8])
        groups_info.append(group)
        for n in sorted(selected):
            p = files[n]
            info = fingerprint(p)
            archive = None
            if n in ARCHIVE or n.endswith('-engine-inputs.json') or n.endswith('cathorizon-source-inputs.json'):
                archive = HISTORY/key/n
                if archive.exists():
                    require(digest(archive) == info[-1], 'Archive collision')
            group['bytes'] += info[2]
            rows.append([key,n,info])
            paths.append((root,p,info,archive))
    token = hashlib.sha256(json.dumps([current,rows],sort_keys=True).encode()).hexdigest()
    summary = dict(version=VERSION, plan_sha256=token, files=len(rows), bytes=sum(x['bytes'] for x in groups_info),
                   groups=groups_info, published_setup_verified=bool(current), executed=False)
    print(json.dumps(summary))
    if not args.execute:
        return
    require(current and token == args.execute and rows, 'Review a fresh post-publication plan')
    roots = {r for r,_,_,_ in paths}
    idle(roots)
    for _,p,info,copy in paths:
        if copy:
            parent = copy.parent
            for folder in reversed([parent,*parent.parents]):
                if folder.is_relative_to(ROOT/'analysis'):
                    folder.mkdir(exist_ok=True)
                    package.checked_directory(folder)
            if not copy.exists():
                package.copy_hash(p,copy)
            require(digest(copy) == info[-1], 'Archival verification failed')
    require(current == gate(), 'Delivery changed during review')
    idle(roots)
    parents = set()
    for root,p,info,_ in paths:
        require(fingerprint(p) == info, 'Build output changed, stop cleanup')
        p.unlink()
        parents.update(d for d in p.parents if d.is_relative_to(root))
    for folder in sorted(parents, key=lambda p: -len(p.parts)):
        package.checked_directory(folder)
        if not any(folder.iterdir()):
            folder.rmdir()
    require(current == gate(), 'Standalone installer no longer matches')
    summary.update(executed=True,setup_sha256=current[SETUP],scope='Identified generated files only; logical bytes.')
    package.write_json(RECEIPT, summary)
    print(json.dumps({k:v for k,v in summary.items() if k != 'groups'}))


if __name__ == '__main__':
    main()
