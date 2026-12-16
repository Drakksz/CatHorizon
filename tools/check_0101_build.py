#!/usr/bin/env python3
"""Check CatHorizon 0.10.1 build and installer inputs. No installation or personal profile."""
import argparse
import json
import re
from unittest.mock import patch
import zipfile

import check_0100_build as base
from check_0100_build import ROOT, identity, package, require, verify

VERSION = '0.10.1'
PREFIX = 'analysis/release-' + VERSION + '-'
HOST = ROOT / 'dist/native/CatHorizon.exe'
DEPS = ROOT / 'dist/release-0.10.0/package/engine/deps'


def dependencies():
    """Only unchanged third-party runtime dependencies are shared with the published payload."""
    archive = ROOT / 'dist/release-0.10.0/CatHorizon-Payload.zip'
    receipt = json.loads((ROOT / 'analysis/release-0.10.0-publication-verification.json').read_bytes())
    pin, = [r for r in receipt['assets'] if r['name'] == archive.name]
    require(receipt['success'] and receipt['tag'] == 'v0.10.0' and pin['matched'] and
            pin['remote_sha256'] == pin['local_sha256'] == verify.sha256(archive) ==
            '5c563128ac83f0466740fe2eca23e84c3ecdca24c2219bb8340c57560ef051ba', 'Unexpected dependency archive')
    with zipfile.ZipFile(archive) as payload:
        files = verify.records_by_path(verify.read_json_entry(payload, 'package-manifest.json'), 'dependencies')
    expected = {name.removeprefix('engine/deps/'): (row['size'], row['sha256']) for name,row in files.items()
                if name.startswith('engine/deps/')}
    actual = {name:(file.stat().st_size, verify.sha256(file)) for name,file in package.walk_files(DEPS)}
    require(expected and actual == expected, 'Runtime dependencies differ from the published set')
    return len(actual)


def bindings():
    return patch.multiple(base, VERSION=VERSION, PREFIX=PREFIX, check_dependencies=dependencies)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--build')
    parser.add_argument('--host-only', action='store_true')
    action = parser.add_mutually_exclusive_group()
    action.add_argument('--exercise', action='store_true')
    action.add_argument('--select-manifest', metavar='SHA256')
    args = parser.parse_args()
    if args.select_manifest is not None and not re.fullmatch('[a-f0-9]{64}', args.select_manifest):
        parser.error('Expected a lowercase SHA-256')
    if args.host_only and args.build or (args.exercise or args.select_manifest) and not args.build:
        parser.error('Use --host-only by itself and --exercise or --select-manifest with --build')
    with bindings():
        if args.host_only:
            print(json.dumps({**identity(HOST), **base.desktop_info(HOST), 'runtime_dependencies':dependencies(),
                              'test_tool_sha256':verify.sha256(ROOT/'tools/check_0101_native.py')}))
            return
        base.inputs()
        if args.build:
            base.build(args.build, args.exercise, args.select_manifest)


if __name__ == '__main__':
    main()
