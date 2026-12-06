#!/usr/bin/env python3
"""Renderiza a arte própria CatHorizon e aplica somente os recursos de marca.

O SVG vetorial é a fonte da arte. Requer Pillow e @resvg/resvg-js 2.6.2 em um
diretório informado; não altera os arquivos recuperados do programa original.
"""

import argparse
import base64
import hashlib
import io
import json
from pathlib import Path
import re
import struct
import subprocess

from PIL import Image

ROOT = Path(__file__).absolute().parents[1]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--resvg', type=Path, required=True)
    args = parser.parse_args()
    assets = ROOT / 'assets'
    svg = (assets / 'cathorizon-cat.svg').read_text(encoding='utf-8')
    active = svg.replace('#f8f8fa', '#ff173d').replace('#a5a5af', '#a90824')
    (assets / 'cathorizon-cat-active.svg').write_text(active, encoding='utf-8', newline='\n')
    program = "const fs=require('fs');const {Resvg}=require(process.argv[1]);const svg=fs.readFileSync(process.argv[2]);fs.writeFileSync(process.argv[3],new Resvg(svg,{fitTo:{mode:'width',value:1024}}).render().asPng());"
    for stem in ('cathorizon-cat', 'cathorizon-cat-active'):
        render = assets / (stem + '.render.png')
        subprocess.run(['node', '-e', program, str(args.resvg.absolute()), str(assets / (stem + '.svg')), str(render)], check=True)
        with Image.open(render) as original:
            original.convert('RGBA').resize((512, 512), Image.Resampling.LANCZOS).save(assets / (stem + '.png'))
        render.unlink()
    with Image.open(assets / 'cathorizon-cat.png') as original:
        original = original.convert('RGBA')
        icons = []
        for size in (16, 24, 32, 48, 64, 128, 256):
            image = original.resize((size, size), Image.Resampling.LANCZOS)
            buffer = io.BytesIO()
            image.save(buffer, format='PNG')
            icons.append((size, buffer.getvalue()))
            (assets / f'icon-{size}.png').write_bytes(buffer.getvalue())
        rgba = original.resize((32, 32), Image.Resampling.LANCZOS).tobytes()
    offset = 6 + 16 * len(icons)
    entries = []
    bodies = []
    for size, png in icons:
        entries.append(struct.pack('<BBBBHHII', size % 256, size % 256, 0, 0, 1, 32, len(png), offset))
        bodies.append(png)
        offset += len(png)
    ico = struct.pack('<HHH', 0, 1, len(icons)) + b''.join(entries + bodies)
    (assets / 'cathorizon.ico').write_bytes(ico)
    normal = (assets / 'cathorizon-cat.png').read_bytes()
    red = (assets / 'cathorizon-cat-active.png').read_bytes()
    for role, expected in (('desktop/ui/splash.html', 1), ('installer/ui/index.html', 2)):
        path = ROOT / 'native' / role
        text = path.read_text(encoding='utf-8')
        text, count = re.subn(r'data:image/png;base64,[A-Za-z0-9+/=]+', 'data:image/png;base64,' + base64.b64encode(normal).decode(), text)
        if count != expected:
            raise ValueError(f'Número inesperado de logos em {role}: {count}')
        path.write_text(text, encoding='utf-8', newline='\n')
    for role in ('desktop', 'installer'):
        (ROOT / 'native' / role / 'ui/window-icon.rgba').write_bytes(rgba)
    web = ROOT / 'source/packages/v5-web'
    replacements = {}
    for path in (web / 'assets').rglob('*'):
        name = path.name.lower()
        if not path.is_file():
            continue
        if name.endswith('.png') and ('gambiarra-logo' in name or 'favicon' in name or 'apple-touch-icon' in name):
            with Image.open(path) as previous:
                dimensions = previous.size
            image = Image.open(io.BytesIO(red if 'devil' in name else normal))
            buffer = io.BytesIO()
            image.resize(dimensions, Image.Resampling.LANCZOS).save(buffer, format='PNG')
            replacements[path] = buffer.getvalue()
        elif name.endswith('.ico'):
            replacements[path] = ico
        elif name in ('favicon.svg', 'favicon-v3.svg'):
            replacements[path] = svg.encode()
    provenance_path = web / 'provenance.json'
    provenance = json.loads(provenance_path.read_text(encoding='utf-8'))
    changed = []
    for path, content in replacements.items():
        before = digest(path.read_bytes())
        path.write_bytes(content)
        relative = path.relative_to(web / 'assets').as_posix()
        item = next(item for item in provenance['files'] if item['path'] == relative)
        item['bytes'] = len(content)
        item['sha256'] = digest(content)
        item['branding'] = 'Original CatHorizon cat artwork, MIT; assets/cathorizon-cat.svg'
        changed.append({'path':relative,'before_sha256':before,'sha256':digest(content)})
    provenance['catBranding'] = {'vector':'assets/cathorizon-cat.svg','license':'MIT','changes':changed}
    provenance_path.write_text(json.dumps(provenance,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    report = {'source':'assets/cathorizon-cat.svg','license':'MIT','renderer':'@resvg/resvg-js@2.6.2','outputs':[{'path':path.relative_to(ROOT).as_posix(),'size':path.stat().st_size,'sha256':digest(path.read_bytes())} for path in sorted(assets.iterdir()) if path.is_file()],'web_replacements':changed,'recovered_files_modified':False}
    (ROOT / 'analysis/cat-branding.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'assets':len(report['outputs']),'web_replacements':len(changed),'recovered_files_modified':False}))


if __name__ == '__main__':
    main()
