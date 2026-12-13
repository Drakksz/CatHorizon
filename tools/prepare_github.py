#!/usr/bin/env python3
"""Cria um snapshot publicável sem bancos Git, perfis, logs ou builds locais."""

import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import re

ROOT=Path(__file__).absolute().parents[1]


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--refresh',action='store_true',help='Atualiza somente snapshot próprio cujos arquivos mantêm os hashes registrados.')
    args=parser.parse_args()
    target=args.output.absolute()
    previous_paths=set()
    if target.exists():
        if not args.refresh:
            raise FileExistsError('A pasta já existe. Use --refresh somente para o snapshot gerado por esta ferramenta.')
        previous=json.loads((target/'source-manifest.json').read_text(encoding='utf-8'))
        for entry in previous['files']:
            path=target/entry['path']
            if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest()!=entry['sha256']:
                raise ValueError('Snapshot contém alteração externa; arquivo preservado: '+entry['path'])
        previous_paths={entry['path'] for entry in previous['files']}
        known=previous_paths|{'.gitignore','.gitattributes','source-manifest.json'}
        for path in target.rglob('*'):
            relative=path.relative_to(target)
            if '.git' not in relative.parts and path.is_file() and relative.as_posix() not in known:
                raise ValueError('Arquivo externo ao snapshot preservado: '+relative.as_posix())
    else:
        target.mkdir(exist_ok=False)
    specification=importlib.util.spec_from_file_location('source_selection',ROOT/'tools/make_source_archive.py')
    selection=importlib.util.module_from_spec(specification)
    specification.loader.exec_module(selection)
    records=[]
    findings=[]
    for relative,source in selection.source_files():
        if relative=='analysis/github-preparation.json':
            continue
        destination=target/relative
        destination.parent.mkdir(parents=True,exist_ok=True)
        content=source.read_bytes()
        # Relatórios públicos não precisam dos caminhos absolutos do perfil local.
        content=selection.public_report_content(relative,content)
        if source.suffix.lower() in {'.ts','.tsx','.js','.mjs','.cjs','.css','.html','.json','.md','.ps1','.py','.rs','.toml','.yaml','.yml','.txt'}:
            text=content.decode('utf-8',errors='replace')
            for rule,pattern in [('github-token',r'gh[pousr]_[A-Za-z0-9]{30,}'),('github-fine-grained',r'github_pat_[A-Za-z0-9_]{50,}'),('private-key',r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----'),('aws-access-key',r'(?<![A-Za-z0-9+/])AKIA[A-Z0-9]{16}(?![A-Za-z0-9+/])')]:
                # O exemplo público AWS é fixture; sequências dentro de base64
                # não são campos de credencial e ficam fora desta regra textual.
                matches=[match for match in re.finditer(pattern,text) if not (rule=='aws-access-key' and match.group()=='AKIAIOSFODNN7EXAMPLE')]
                if matches:
                    findings.append({'path':relative,'rule':rule})
        destination.write_bytes(content)
        records.append({'path':relative,'size':len(content),'sha256':hashlib.sha256(content).hexdigest()})
    removed=[]
    if args.refresh and previous_paths:
        written={record['path'] for record in records}
        for stale in sorted(previous_paths-written):
            stale_path=(target/stale).resolve()
            if stale_path.is_relative_to(target.resolve()) and '.git' not in Path(stale).parts and stale_path.is_file():
                stale_path.unlink()
                removed.append(stale)
                parent=stale_path.parent
                while parent!=target.resolve():
                    try:
                        parent.rmdir()
                    except OSError:
                        break
                    parent=parent.parent
    (target/'.gitignore').write_text('**/node_modules/\n**/target/\n**/.cathorizon-build/\n**/.cache/\n**/__pycache__/\n/dist/\n/recovered/\n/analysis/runtime*/\n/analysis/final-evidence/\n*.private.log\n.env\n.env.*\n!.env.example\n',encoding='utf-8')
    # Os manifestos V5 exigem os mesmos bytes em clones Windows e Unix.
    (target/'.gitattributes').write_text('# Preserve exact bytes for SHA-256 provenance across platforms.\n* -text\n*.png binary\n*.ico binary\n*.rgba binary\n*.wasm binary\n',encoding='utf-8')
    commit=selection.git('rev-parse','HEAD').decode().strip()
    export={'schema_version':1,'algorithm':'sha256','name':'CatHorizon','upstream':'https://github.com/ArthurSimin/GambiarraInfinite','upstream_commit':commit,'modified_working_tree':True,'files':records}
    (target/'source-manifest.json').write_text(json.dumps(export,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    report={'directory':str(target),'files':len(records),'removed_stale_files':removed,'secret_marker_findings':findings,'original_reference_assets_included':False,'runtime_profiles_included':False}
    (ROOT/'analysis/github-preparation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False))
    return 1 if findings else 0


if __name__=='__main__':
    raise SystemExit(main())
