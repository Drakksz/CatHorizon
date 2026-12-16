"""Render the real TUI with its local API fixture and inspect OpenTUI cell frames.

Run with Python 3.13, Bun 1.4.4 and the installed workspace dependencies.
--capture additionally needs Playwright Chromium. No installed product is used.
"""
import argparse
import hashlib
import html
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile


ROOT = Path(__file__).resolve().parents[1]
TUI = ROOT / 'source/packages/tui'

PROBE = r'''
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { realpathSync } from 'node:fs'
import { createTestRenderer } from '@opentui/core/testing'
import { RGBA } from '@opentui/core'
import { createAppFixture } from './test/fixture/app'
import { entrySplash, exitSplash } from './src/mini/splash'
import { epilogue } from './src/util/presentation'

// Verify the ordinary CLI handler and the fixture load the same TUI entry point.
const cli = createRequire(new URL('../cli/package.json', import.meta.url))
assert.equal(realpathSync(cli.resolve('@opencode/tui')), realpathSync('./src/index.tsx'))
assert.match(await Bun.file('../cli/src/index.ts').text(), /\$: .*commands\/handlers\/default/)
assert.match(await Bun.file('../cli/src/commands/handlers/default.ts').text(), /import \{ run \} from "@opencode\/tui"/)
assert.match(await Bun.file('src/index.tsx').text(), /export \{ run, .* from "\.\/app"/)

const frames = []
function inspect(kind, width, rows) {
  const art = rows.filter(row => /^[ ▄▀█]*[█▄▀][ ▄▀█]*$/.test(row))
  assert(art.length >= 4, `${kind} ${width}: missing art`)
  const caption = rows.find(row => row.includes('CatHorizon'))
  if (kind !== 'exit') assert(caption, `${kind} ${width}: missing wordmark`)
  if (kind === 'home') {
    assert.equal(caption.trim(), 'CatHorizon')
    assert(rows.some(row => row.includes('┃')), 'prompt missing')
  }
  const margins = [...art, ...(caption ? [caption] : [])].map(row => {
    const left = row.length - row.trimStart().length
    const right = width - Bun.stringWidth(row.trimEnd())
    assert(right >= 0 && Math.abs(left - right) <= 1, `${kind} ${width}: ${left}/${right} ${row}`)
    return [left, right]
  })
  frames.push({kind, width, margins, rows})
}

const theme = {left: RGBA.fromHex('#9197aa'), right: RGBA.fromHex('#eeeef2'), leftShadow: RGBA.fromHex('#20202a')}
const app = await createAppFixture({width: 40, height: 28})
try {
  await app.ready
  for (const [width, height] of [[40,28], [80,28], [120,28], [91,24], [39,20], [22,18], [18,16]]) {
    app.resize(width, height)
    const frame = await app.waitForFrame(text => text.includes('CatHorizon') && text.includes('┃') &&
      Bun.stringWidth(text.split('\n')[0]) === width)
    inspect('home', width, frame.split('\n').map(row => row.trimEnd()))
  }
} finally {
  await app[Symbol.asyncDispose]()
}
for (const width of [40,80,120,39,91]) {
  const session = {title: 'Demo', sessionID: 'ses_demo'}
  const text = epilogue({session}, width)
  assert(text.includes('\x1b['))
  inspect('ansi', width, Bun.stripANSI(text).split('\n'))
  const renderer = await createTestRenderer({width, height: 24, screenMode: 'split-footer',
    footerHeight: 4, externalOutputMode: 'capture-stdout'})
  try {
    for (const [kind, writer] of [
      ['entry', entrySplash({theme, version: '0.10.1', detail: '/demo'})],
      ['exit', exitSplash({theme, title: session.title, session_id: session.sessionID})],
    ]) {
      renderer.renderer.writeToScrollback(writer)
      await renderer.renderOnce()
      const commits = renderer.externalOutput.take()
      assert.equal(commits.length, 1)
      inspect(kind, width, commits[0].rows)
    }
  } finally {
    await renderer.dispose()
  }
}
console.log(JSON.stringify(frames))
'''


def check_readme():
    prose = (ROOT / 'README.md').read_text(encoding='utf-8')
    refs = re.findall(r'(?:href|src)="([^"\n]+)"', prose) + re.findall(r'\]\(([^)]+)\)', prose)
    assert 'assets/cathorizon-cat.png' in refs
    assert 'https://github.com/Drakksz/CatHorizon/releases/latest' in refs
    for ref in refs:
        if ref.startswith('https://'):
            assert ref in ('https://github.com/Drakksz/CatHorizon/releases',
                           'https://github.com/Drakksz/CatHorizon/releases/latest')
            continue
        path, _, anchor = ref.partition('#')
        target = ROOT / path
        assert target.is_file() and target.resolve().is_relative_to(ROOT), ref
        if anchor:
            headings = re.findall(r'^#+ (.+)$', target.read_text(encoding='utf-8'), re.M)
            assert anchor in {h.strip().lower().replace(' ', '-') for h in headings}, ref
    return len(refs)


def capture(frames):
    from playwright.sync_api import sync_playwright
    # Preserve spaces from captureCharFrame and scrollback. No CSS centering of the ink.
    cards = []
    for frame in frames:
        if frame['width'] not in (40, 80, 120) or frame['kind'] not in ('home', 'entry'):
            continue
        text = html.escape('\n'.join(frame['rows']).rstrip())
        cards.append(f'<section><b>{frame["kind"]} · {frame["width"]} col.</b>'
                     f'<pre style="width:{frame["width"]}ch">{text}</pre></section>')
    with sync_playwright() as pw, pw.chromium.launch() as browser:
        page = browser.new_page(viewport={'width': 1180, 'height': 900}, offline=True)
        page.set_content('''<style>
          body{background:#242531;color:#e9ebf5;margin:20px}section{margin:18px auto;width:fit-content}
          b{font:14px Consolas,monospace;color:#dcd8ff}pre{background:#101118;margin:5px 0;
          padding:12px;font:16px/18px Consolas,monospace;font-variant-ligatures:none;white-space:pre}
          </style>''' + ''.join(cards))
        png = page.screenshot(full_page=True)
    folder = Path(tempfile.mkdtemp(prefix='qa-0101-logo-', dir=ROOT / 'analysis'))
    path = folder / 'opentui-frames.png'
    with path.open('xb') as file:
        file.write(png)
    print(path.relative_to(ROOT), hashlib.sha256(png).hexdigest())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bun', default='bun')
    parser.add_argument('--capture', action='store_true')
    args = parser.parse_args()
    print('README references:', check_readme())
    with tempfile.TemporaryDirectory(prefix='cat-logo-') as root:
        env = {k: v for k, v in os.environ.items() if k.upper() in {'SYSTEMROOT', 'WINDIR', 'PATH', 'COMSPEC'}}
        env.update({k: root for k in ('HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'TEMP', 'TMP',
                                     'XDG_DATA_HOME', 'XDG_CONFIG_HOME', 'XDG_STATE_HOME', 'XDG_CACHE_HOME',
                                     'CATHORIZON_HOME', 'CATHORIZON_PROFILE_ROOT', 'OPENCODE_TEST_HOME')})
        env['CATHORIZON_IMPORT_OPENCODE'] = '0'
        out = subprocess.check_output([args.bun, '--no-install', '-e', PROBE], cwd=TUI, env=env, timeout=60)
    frames = json.loads(out)
    for item in frames:
        print(item['kind'], item['width'], 'minimum margins:', min(item['margins']))
    if args.capture:
        capture(frames)


if __name__ == '__main__':
    main()
