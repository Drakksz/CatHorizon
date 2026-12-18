#!/usr/bin/env python3
"""Measure V5 idle work, tab navigation, Auto JB colors and pet pixels in Chromium.

Uses the conversation fixture from check_0101_tabs and the same real-asset reader
as check_0102_enhancer. All HTTP, saved workspaces and settings are synthetic.
No installed engine, personal browser profile or remote provider is opened.
"""
from __future__ import annotations

import argparse
import base64
from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import threading
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

import check_0101_tabs as tabs
import check_0102_enhancer as enhancer

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / 'analysis/qa-0103-runtime'
TOGGLE = '[data-slot=larpcode-abliterated-toggle]:visible'
CANVASES = '.ch-pr-mascot-dock canvas[data-cathorizon-pet]:visible'
THEME_KEY = 'gambiarracode:custom-theme'
JB = '/_larpcode/abliterated'

INSTRUMENT = r'''(() => {
  const stats = window.__qaRuntime = {running:false};
  const add = (key,n=1) => {if(stats.running) stats[key]=(stats[key]||0)+n;};
  const replace = Element.prototype.replaceChildren;
  Element.prototype.replaceChildren = function(...nodes) {
    add('replaceChildren');
    if(this.classList.contains('ch-pr-home-card')) add('homeCardRebuilds');
    return replace.apply(this,nodes);
  };
  const rect = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function(...args) {
    add('layoutReads'); return rect.apply(this,args);
  };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = callback => raf(time => {add('animationCallbacks');callback(time);});
  new MutationObserver(records => {
    if(!stats.running) return;
    add('mutationBatches'); add('childListMutations',records.length);
    for(const r of records) {add('addedNodes',r.addedNodes.length);add('removedNodes',r.removedNodes.length);}
  }).observe(document,{childList:true,subtree:true});
  try {new PerformanceObserver(list => {
    for(const entry of list.getEntries()) {add('longTasks');add('longTaskMs',entry.duration);}
  }).observe({type:'longtask',buffered:false});} catch {}
})()'''


def sha(data):
    return hashlib.sha256(data).hexdigest()


def check(row, name, condition, evidence=None):
    row.setdefault('assertions', []).append({'name': name, 'passed': bool(condition), 'evidence': evidence})


class Api(tabs.ConversationApi):
    def do_GET(self):
        path = urlsplit(self.path).path
        if path == JB:
            return self.reply({'ok': True, **self.server.jb})
        if path == '/_larpcode/usage/analytics':
            self.server.analytics_calls += 1
            return self.reply({**tabs.base.analytics_fixture(), **self.server.usage})
        return super().do_GET()

    def do_POST(self):
        path = urlsplit(self.path).path
        if path == JB:
            query = parse_qs(urlsplit(self.path).query)
            self.rfile.read(int(self.headers.get('Content-Length', '0')))
            enabled = query.get('enabled', [None])[0]
            if enabled not in ('0', '1'):
                return self.reply({'ok': False}, 400)
            self.server.jb['enabled'] = enabled == '1'
            self.server.jb_writes.append(enabled == '1')
            return self.reply({'ok': True, **self.server.jb})
        return super().do_POST()


@contextmanager
def launch(browser, asset, row, *, hud=True, available=True, mascot=False, preserve_accent=False, custom=False):
    with tabs.fixture.chat.ui.Fixture() as server, browser.new_context(
            locale='pt-BR', viewport={'width': 1440, 'height': 1000},
            service_workers='block', accept_downloads=False) as context:
        server.RequestHandlerClass = Api
        server.origin = f'http://127.0.0.1:{server.server_port}/'
        server.asset, server.case, server.calls, server.rules, server.behavior = asset, 'tabs', [], '', 'success'
        server.profile, server.lookup, server.jb_writes = {'preferences': {}}, None, []
        server.model, server.usage = tabs.model('atlas'), {'available': available}
        server.models = [server.model]
        server.jb['enabled'] = False
        server.studio_state.update(
            hud={'enabled': hud, 'showHomeCard': hud},
            mascot={'enabled': mascot, 'primary': 'cat', 'secondary': 'dog', 'duo': True,
                    'position': 'right', 'scale': 1.2, 'glow': True},
            theme='custom' if custom else 'default',
            customTheme={'scheme': 'dark', 'bg': '#071829', 'panel': '#102b43',
                         'accent': '#38bdf8', 'text': '#f1f5f9', 'line': '#254964'})
        for sid in tabs.CHATS:
            server.sessions[sid].update(agent='build', status='idle', outcome='succeeded', model={
                'provider': tabs.fixture.chat.PROVIDER, 'providerID': tabs.fixture.chat.PROVIDER['id'],
                'id': server.model['id']})
        server.sessions[tabs.base.UNKNOWN_SESSION_ID]['parentID'] = tabs.SESSION
        server.sessions[tabs.base.SLOW_SESSION_ID]['time']['archived'] = '2026-12-16T00:00:00Z'
        del server.sessions[tabs.base.RECOVERY_SESSION_ID]

        def guard(route):
            request = route.request
            if request.url.startswith(server.origin) and request.method in ('GET', 'POST'):
                return route.continue_()
            row.setdefault('blocked', []).append(request.method + ' ' + urlsplit(request.url).netloc)
            route.abort()

        context.route('**/*', guard)
        context.route_web_socket('**/*', lambda sock: (row.setdefault('blocked', []).append('WebSocket'), sock.close()))
        page = context.new_page()
        page.set_default_timeout(10000)
        page.on('pageerror', lambda error: row.setdefault('page_errors', []).append(str(error)[:500]))
        page.on('console', lambda msg: row.setdefault('console_errors', []).append(msg.text[:500])
                if msg.type == 'error' else None)
        profile = {}

        def save(value):
            profile['saved'] = value
            return {'ok': True}

        page.expose_function('getFixture', lambda: profile.get('saved'))
        page.expose_function('saveFixture', save)
        page.add_init_script(INSTRUMENT)
        page.add_init_script('''window.__CATHORIZON_NATIVE__ = window.__GAMBIARRA_RUST__ = {
          version:'0.10.3',workspaceGet:()=>window.getFixture(),
          workspaceSet:s=>window.saveFixture(JSON.parse(JSON.stringify(s)))
        }; localStorage.setItem(%s,JSON.stringify(%s));''' % (
            json.dumps(THEME_KEY), json.dumps({'jbOverridesAccent': not preserve_accent})))
        worker = threading.Thread(target=server.serve_forever, args=(.05,), daemon=True)
        worker.start()
        try:
            page.goto(server.origin, wait_until='load')
            expect(page.get_by_role('button', name='Nova sessão', exact=True).first).to_be_visible()
            page.wait_for_function('window.__CATHORIZON_STUDIO__?.getState')
            page.wait_for_function('x=>window.__CATHORIZON_STUDIO__.getState().hud.enabled===x', arg=hud)
            yield page, server, profile
        except Exception:
            page.screenshot(path=Path(row['output']) / 'failure.png', timeout=5000)
            raise
        finally:
            page.close()
            server.shutdown()
            worker.join(timeout=5)
            row['unhandled'] = server.unhandled
            row['unexpected_submissions'] = server.calls
            row['jb_writes'] = server.jb_writes


def metrics(cdp):
    wanted = {'LayoutCount', 'RecalcStyleCount', 'LayoutDuration', 'RecalcStyleDuration',
              'ScriptDuration', 'TaskDuration', 'JSHeapUsedSize', 'Nodes'}
    return {x['name']: x['value'] for x in cdp.send('Performance.getMetrics')['metrics'] if x['name'] in wanted}


def sample_idle(page, duration):
    cdp = page.context.new_cdp_session(page)
    cdp.send('Performance.enable')
    before = metrics(cdp)
    sample = page.evaluate('''duration=>new Promise(resolve=>{
      const s=window.__qaRuntime; for(const k of Object.keys(s)) delete s[k];
      s.running=true; const start=performance.now();
      setTimeout(()=>{s.running=false;resolve({...s,durationMs:performance.now()-start});},duration);
    })''', duration)
    after = metrics(cdp)
    cdp.detach()
    sample['cdp_delta'] = {key: round(after[key] - value, 6) for key, value in before.items()}
    return sample


def idle_case(browser, asset, output, row, *, hud, available, duration):
    with launch(browser, asset, row, hud=hud, available=available) as (page, server, _):
        page.get_by_role('button', name='Nova sessão', exact=True).first.click()
        if hud and available:
            expect(page.locator('.ch-pr-home-card')).to_be_visible()
        page.wait_for_timeout(650)
        row['idle'] = sample_idle(page, duration)
        check(row, 'idle_home_card_does_not_rebuild', row['idle'].get('homeCardRebuilds', 0) <= 1,
              row['idle'].get('homeCardRebuilds', 0))
        # Twelve layouts leaves room for periodic counters and the mounted
        # composer's own settling; the regression rebuilds on every frame.
        check(row, 'idle_layout_count_is_bounded', row['idle']['cdp_delta'].get('LayoutCount', 0) <= 12,
              row['idle']['cdp_delta'].get('LayoutCount'))
        if hud and available:
            page.screenshot(path=output / 'home-hud.png')
            old_text = page.locator('.ch-pr-home-card').inner_text()
            server.usage['totals'] = {**tabs.base.analytics_fixture()['totals'], 'total': 87500}
            page.get_by_role('button', name='Abrir CatHorizon Studio', exact=True).click()
            page.get_by_role('tab', name='Uso & Handoff', exact=True).click()
            page.locator('.ch-st-modal:visible').get_by_role('button', name='Atualizar', exact=True).first.click()
            page.wait_for_function('old=>document.querySelector(".ch-pr-home-card")?.innerText!==old', arg=old_text)
            check(row, 'changed_usage_updates_card', True)
    return row


def navigation_case(browser, asset, output, row, *, duration):
    row['navigation'] = []
    row['navigation_measurement'] = ('Browser performance.now before the Playwright click, through actionability, '
                                     'route/history/draft assertions and two rendered frames; includes automation overhead.')
    with launch(browser, asset, row) as (page, _, profile):
        page.get_by_role('button', name='Nova sessão', exact=True).first.click()
        page.locator(tabs.EDITOR).fill('Rascunho inicial do QA.')
        for index, sid in enumerate(tabs.CHATS):
            tabs.base.open_session(page, sid)
            tabs.displayed(page, sid, '')
            page.locator(tabs.EDITOR).fill(f'Rascunho preservado {index}.')
        expect(page.locator(tabs.ITEM)).to_have_count(4)
        # This interval includes Playwright and assertion overhead. It is not a
        # pure input-latency measurement or a claim about a personal session.
        for index in (0, 1, 2, 3, 1, 3, 2, 0, 2, 1, 3, 0):
            start = page.evaluate('performance.now()')
            page.locator(tabs.ITEM).nth(index).click()
            if index:
                tabs.displayed(page, tabs.CHATS[index - 1], f'Rascunho preservado {index - 1}.')
            else:
                expect(page.locator(tabs.EDITOR)).to_have_text('Rascunho inicial do QA.')
            elapsed = page.evaluate('''start=>new Promise(resolve=>
              requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(performance.now()-start))))''', start)
            row['navigation'].append({'tab': index, 'ms': round(elapsed, 2)})
        tabs.flush(page)
        tabs.check_tabs(profile, [None, *tabs.CHATS], 0)
        row['idle_after_navigation'] = sample_idle(page, duration)
        check(row, 'tab_drafts_and_native_order_preserved', True)
        check(row, 'navigation_has_no_one_second_stall', max(x['ms'] for x in row['navigation']) < 1000)
        check(row, 'idle_after_navigation_is_bounded', row['idle_after_navigation'].get('homeCardRebuilds', 0) <= 1)
        page.screenshot(path=output / 'tabs-draft.png')
    return row


def colors(page):
    return page.evaluate('''()=>{const root=document.documentElement,s=getComputedStyle(root);
      return {autoJB:root.getAttribute('data-ch-autojb'),legacy:root.getAttribute('data-gb-jb'),
        theme:root.getAttribute('data-ch-theme'),
        values:Object.fromEntries(['--v2-background-bg-base','--v2-background-bg-base-deep',
          '--v2-background-bg-raised','--v2-text-text-base','--v2-border-border-focus',
          '--gb-accent','--ch-accent'].map(k=>[k,s.getPropertyValue(k).trim()])),
        bodyBackground:getComputedStyle(document.body).backgroundColor};}''')


def blue_styles(page):
    """Report visible blue/cyan/purple paint; icons/canvas/image bytes are separate."""
    return page.evaluate(r'''()=>{
      const hits=[];
      const blue=value=>[...value.matchAll(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/g)]
        .some(([,r,g,b,a])=>Number(a??1)>.08&&Number(b)-Number(r)>55&&Number(b)>=Number(g)-10);
      for(const n of document.querySelectorAll('body *')){
        // Theme swatches preview saved choices and must retain their own colors.
        if(n.closest('.ch-st-swatch'))continue;
        if(!n.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
        const box=n.getBoundingClientRect();
        if(box.width<2||box.height<2||box.bottom<0||box.top>innerHeight||box.right<0||box.left>innerWidth)continue;
        for(const pseudo of [null,'::before','::after']){
          const s=getComputedStyle(n,pseudo);
          if(pseudo&&(s.content==='none'||s.content==='normal'||s.display==='none'))continue;
          const props=['color','background-color','box-shadow','background-image','fill','stroke'];
          for(const side of ['top','right','bottom','left'])
            if(parseFloat(s.getPropertyValue('border-'+side+'-width'))>0&&s.getPropertyValue('border-'+side+'-style')!=='none')props.push('border-'+side+'-color');
          if(s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0)props.push('outline-color');
          for(const property of props){const value=s.getPropertyValue(property);if(blue(value))hits.push({
            node:n.tagName,id:n.id,slot:n.getAttribute('data-slot'),class:String(n.className).slice(0,120),pseudo,property,value});}
        }
      }return hits;
    }''')


def visual_surfaces(page, output, row):
    surfaces = row['visual_surfaces'] = {}
    row['blue_style_probe'] = {'scope': 'Visible foregrounds, backgrounds, shadows, gradients, SVG fill/stroke and painted borders',
                               'blue_threshold': 'alpha > .08; blue - red > 55; blue >= green - 10',
                               'exemptions': 'Saved-theme color swatches; image/canvas bytes are not CSS colors. Pets have a separate pixel check.'}
    surfaces['composer'] = blue_styles(page)
    page.locator('.gb-effort-pill:visible').click()
    expect(page.locator('.gb-effort-popover')).to_be_visible()
    surfaces['effort'] = blue_styles(page)
    page.screenshot(path=output / 'surface-effort-on.png')
    page.keyboard.press('Escape')
    page.get_by_role('button', name='Abrir CatHorizon Studio', exact=True).click()
    page.get_by_role('tab', name='Aparência', exact=True).click()
    surfaces['studio'] = blue_styles(page)
    row['range_accents'] = page.locator('.ch-st-modal:visible input[type=range]').evaluate_all('''nodes=>nodes.map(n=>({
      label:n.getAttribute('aria-label'),accent:getComputedStyle(n).accentColor}))''')
    check(row, 'native_ranges_use_red_accent', bool(row['range_accents']) and all(
          x['accent'].startswith('rgb(') and (lambda rgb: rgb[0] > rgb[1] * 1.2 and rgb[0] > rgb[2] * 1.1)(
              [int(v) for v in x['accent'][4:-1].split(',')]) for x in row['range_accents']), row['range_accents'])
    page.screenshot(path=output / 'surface-studio-on.png')
    page.get_by_role('button', name='Fechar Studio', exact=True).click()
    tabs.base.open_session(page, tabs.SESSION)
    surfaces['conversation'] = blue_styles(page)
    page.screenshot(path=output / 'surface-conversation-on.png')
    sidebar = page.locator('button[aria-controls="vertical-tabs-sidebar"]:visible')
    if sidebar.count():
        sidebar.first.click()
        expect(page.locator('#vertical-tabs-sidebar')).to_be_visible()
        surfaces['sidebar'] = blue_styles(page)
        page.screenshot(path=output / 'surface-sidebar-on.png')
    else:
        row['sidebar_coverage'] = 'Vertical-sidebar toggle is not mounted in this fixture layout; no sidebar claim.'
    check(row, 'tested_surfaces_have_no_blue_ui_styles', not any(surfaces.values()), surfaces)


def pet_pixels(page, output, label):
    values = page.locator(CANVASES).evaluate_all('''nodes=>nodes.map(n=>{
      const d=n.getContext('2d').getImageData(0,0,n.width,n.height).data;let opaque=0,red=0,topRed=0;
      for(let i=0;i<d.length;i+=4) {if(d[i+3]<100)continue;opaque++;
        if(d[i]>100&&d[i]>d[i+1]*1.35&&d[i]>d[i+2]*1.2){red++;if(i/4<n.width*n.height*.35)topRed++;}}
      const r=n.getBoundingClientRect();return {kind:n.dataset.cathorizonPet,jb:n.parentElement.dataset.jbActive,
        width:n.width,height:n.height,opaque,red,topRed,inside:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,
        png:n.toDataURL('image/png').split(',')[1]};})''')
    for item in values:
        image = base64.b64decode(item.pop('png'))
        name = f'pet-{label}-{item["kind"]}.png'
        (output / name).write_bytes(image)
        item.update(image=name, sha256=sha(image))
    return values


def appearance_case(browser, asset, output, row, *, preserve_accent=False, custom=False, surfaces=False):
    with launch(browser, asset, row, hud=False, mascot=True, preserve_accent=preserve_accent,
                custom=custom) as (page, server, _):
        page.emulate_media(reduced_motion='reduce')
        page.get_by_role('button', name='Nova sessão', exact=True).first.click()
        expect(page.locator(TOGGLE)).to_have_attribute('data-jb-active', 'false')
        expect(page.locator(CANVASES)).to_have_count(2)
        page.wait_for_timeout(350)
        row['off'] = colors(page)
        row['pets_off'] = pet_pixels(page, output, 'off')
        studio_before = json.dumps(server.studio_state, sort_keys=True)
        prefs_before = page.evaluate('k=>localStorage.getItem(k)', THEME_KEY)
        page.locator(TOGGLE).click()
        expect(page.locator(TOGGLE)).to_have_attribute('data-jb-active', 'true')
        page.wait_for_timeout(350)
        row['on'] = colors(page)
        row['pets_on'] = pet_pixels(page, output, 'on')
        check(row, 'autojb_on_has_independent_application_marker', row['on']['autoJB'] == 'on', row['on'])
        check(row, 'autojb_on_recolors_application', row['on']['values'] != row['off']['values'], row['on']['values'])
        check(row, 'both_pets_painted_red', all(x['opaque'] > 50 and x['red'] > 20 and x['topRed'] > 0
              and x['jb'] == 'true' and x['inside'] for x in row['pets_on']), row['pets_on'])
        label = ('preserve' if preserve_accent else 'accent') + ('-custom' if custom else '')
        page.screenshot(path=output / f'autojb-on-{label}.png')
        if surfaces:
            visual_surfaces(page, output, row)
        page.locator(TOGGLE).click()
        expect(page.locator(TOGGLE)).to_have_attribute('data-jb-active', 'false')
        page.wait_for_timeout(350)
        row['restored'] = colors(page)
        row['pets_restored'] = pet_pixels(page, output, 'restored')
        check(row, 'autojb_off_restores_previous_palette', row['restored']['values'] == row['off']['values'])
        check(row, 'autojb_preserves_saved_theme_and_studio',
              studio_before == json.dumps(server.studio_state, sort_keys=True) and
              prefs_before == page.evaluate('k=>localStorage.getItem(k)', THEME_KEY))
        check(row, 'two_real_toggle_http_writes', server.jb_writes == [True, False], server.jb_writes)
        check(row, 'off_restores_pet_pixels', all(a['sha256'] == b['sha256'] for a,b in
              zip(row['pets_off'], row['pets_restored'])))
        page.screenshot(path=output / f'autojb-off-{label}.png')
    return row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--asset-root', type=Path, default=ROOT / 'source/packages/v5-web/assets')
    parser.add_argument('--engine', type=Path)
    parser.add_argument('--engine-sha256')
    parser.add_argument('--compiled-inputs', type=Path)
    parser.add_argument('--compiled-inputs-sha256')
    parser.add_argument('--seed-missing-autojb', action='store_true',
                        help='Negative control: rename the application palette marker in served JavaScript only')
    parser.add_argument('--output', type=Path)
    parser.add_argument('--label', default='source')
    parser.add_argument('--case', action='append', choices=('idle-hud', 'idle-disabled', 'idle-unavailable',
                                                          'navigation', 'appearance', 'appearance-preserve', 'appearance-custom',
                                                          'appearance-custom-preserve'))
    parser.add_argument('--idle-ms', type=int, default=1500)
    args = parser.parse_args()
    if args.seed_missing_autojb and args.engine:
        parser.error('The negative control is source-only; compiled bytes must remain unchanged')
    pins = (args.engine, args.engine_sha256, args.compiled_inputs, args.compiled_inputs_sha256)
    if any(p is not None for p in pins) and not (all(pins) and all(
            re.fullmatch('[a-fA-F0-9]{64}', p) for p in pins[1::2])):
        parser.error('Pass the selected engine and compiled input manifest with both complete SHA-256 values')
    if not 1000 <= args.idle_ms <= 10000:
        parser.error('--idle-ms must be between 1000 and 10000')
    output = args.output or EVIDENCE / (args.label + '-' + datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-%f'))
    output = output.absolute()
    if output.resolve().is_relative_to(EVIDENCE.resolve()) is False:
        parser.error('--output must be a new directory under analysis/qa-0103-runtime')
    output.mkdir(parents=True, exist_ok=False)
    report = {'label': args.label, 'utc': datetime.now(timezone.utc).isoformat(), 'scope':
              'Real V5 static assets; isolated loopback fixture; synthetic conversations/settings/native bridge; no inference',
              'asset_root': str(args.asset_root), 'cases': {}, 'assets': {}, 'real_model_calls': 0,
              'seeded_defect': 'missing-application-autojb-marker' if args.seed_missing_autojb else None,
              'harness_sha256': sha(Path(__file__).read_bytes()), 'success': False,
              'inherited_harnesses': {p.relative_to(ROOT).as_posix(): sha(p.read_bytes()) for p in
                 (Path(tabs.__file__), Path(enhancer.__file__), Path(enhancer.previous.__file__))}}
    cache, lock = {}, threading.Lock()
    args.assets, args.version = args.asset_root, '0.10.3'
    cases = args.case or ['idle-hud', 'idle-disabled', 'idle-unavailable', 'navigation',
                          'appearance', 'appearance-preserve', 'appearance-custom', 'appearance-custom-preserve']
    try:
        with tabs.asset_reader(args, output, report) as read, sync_playwright() as pw:
            def asset(name):
                with lock:
                    if name not in cache:
                        cache[name] = read(name)
                        if args.seed_missing_autojb and name == '_assets/gambiarra-glitch-fx-BstKj5Fg.js':
                            assert cache[name].count(b'data-ch-autojb') == 2, 'Negative-control preimage changed'
                            cache[name] = cache[name].replace(b'data-ch-autojb', b'data-qa-disabled-autojb')
                        report['assets'][name] = {'sha256': sha(cache[name]), 'bytes': len(cache[name])}
                    return cache[name]
            with pw.chromium.launch(headless=True, args=['--mute-audio', '--disable-background-networking',
                    '--disable-sync', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']) as browser:
                report['chromium'] = browser.version
                for name in dict.fromkeys(cases):
                    target = output / name
                    target.mkdir()
                    row = {'output': str(target)}
                    try:
                        if name.startswith('idle-'):
                            row = idle_case(browser, asset, target, row, hud=name != 'idle-disabled',
                                            available=name != 'idle-unavailable', duration=args.idle_ms)
                        elif name == 'navigation':
                            row = navigation_case(browser, asset, target, row, duration=args.idle_ms)
                        else:
                            row = appearance_case(browser, asset, target, row, preserve_accent=name.endswith('preserve'),
                                                  custom='custom' in name, surfaces=name == 'appearance-custom-preserve')
                        row['success'] = bool(row.get('assertions')) and all(x['passed'] for x in row['assertions']) and not any(
                            row.get(key) for key in ('blocked', 'page_errors', 'console_errors', 'unhandled', 'unexpected_submissions'))
                    except Exception as error:
                        row.update(success=False, error=f'{type(error).__name__}: {str(error)[:1500]}')
                    report['cases'][name] = row
                    print(name, 'PASS' if row['success'] else 'FAIL', flush=True)
                    (output / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + chr(10), encoding='utf-8')
            report['assets_changed_during_run'] = [name for name,data in cache.items() if read(name) != data and not (
                args.seed_missing_autojb and name == '_assets/gambiarra-glitch-fx-BstKj5Fg.js' and
                read(name).replace(b'data-ch-autojb', b'data-qa-disabled-autojb') == data)]
            report['passed'] = sum(x['success'] for x in report['cases'].values())
            report['success'] = report['passed'] == len(report['cases']) and not report['assets_changed_during_run']
    finally:
        report['screenshots'] = {p.relative_to(output).as_posix(): sha(p.read_bytes()) for p in output.rglob('*.png')}
        (output / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + chr(10), encoding='utf-8')
    print(str(output / 'report.json'), flush=True)
    return int(not report['success'])


if __name__ == '__main__':
    raise SystemExit(main())
