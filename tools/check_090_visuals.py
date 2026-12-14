#!/usr/bin/env python3
"""Check Matrix palettes and Studio pets in the full V5 UI, with private loopback fixtures."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import queue
import threading
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

import check_090_questions as qa
from check_090_questions import asset_reader, require


OUTPUT = qa.ROOT / 'analysis/qa-090-visuals'
SMALL = {'width': 626, 'height': 481}
PALETTES = ('matrix-aurora', 'matrix-orbita', 'matrix-solar', 'matrix-sakura', 'matrix-glacial', 'ink')
PETS = '.ch-pr-mascot-dock canvas[data-cathorizon-pet]:visible'
PREVIEW = 'canvas[data-cathorizon-pet-preview]'
STUDIO = '/_larpcode/studio/state'


class Handler(qa.Handler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if path == '/settings' or path.startswith('/server/'):
            self.path = '/'  # SPA navigation and reload must use the selected index.html.
        if path == '/api/event' and not self.server.live:
            # Only the document under test consumes the question fixture's event queue.
            return qa.ChatHandler.do_GET(self)
        return super().do_GET()


# The animated canvas uses translucent colors, so allow premultiplication rounding.
RAIN = '''colors => {
    const c=document.querySelector('canvas.gb-void-canvas');
    if(!c?.width || !c.height) return false;
    const ctx=c.getContext('2d');
    if(ctx.fillStyle!==colors[0]) return false;
    const pixels=ctx.getImageData(0,0,c.width,c.height).data;
    const counts=colors.map(color=>{
        const [r,g,b]=color.slice(1).match(/../g).map(x=>parseInt(x,16));
        let count=0;
        for(let i=0;i<pixels.length;i+=4){
            if(pixels[i+3]>=35 && Math.abs(pixels[i]-r)<7 && Math.abs(pixels[i+1]-g)<7 &&
               Math.abs(pixels[i+2]-b)<7) count++;
        }
        return count;
    });
    return counts.every(n=>n>=8) && {bitmap:[c.width,c.height], colors, counts};
}'''


def matrix(page, server, row, shot):
    page.goto(server.origin + 'settings?tab=appearance', wait_until='domcontentloaded')
    toggle = page.get_by_role('switch', name='Matrix animada de fundo', exact=True)
    canvas = page.locator('canvas.gb-void-canvas')
    expect(toggle).to_be_checked()
    expect(page.locator('html')).to_have_attribute('data-gb-preset', 'ink')

    def verify(selected, key, enabled):
        expect(selected).to_have_attribute('data-selected', 'true')
        expect(selected).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('.gb-ap-preset-card[aria-pressed=true]')).to_have_count(1)
        expect(page.locator('html')).to_have_attribute('data-gb-preset', key)
        expect(page.locator('html')).to_have_attribute('data-gb-matrix', 'on' if enabled else 'off')
        expect(toggle).to_be_checked(checked=enabled)
        state = page.evaluate('''() => {
            const theme = JSON.parse(localStorage.getItem('gambiarracode:custom-theme'));
            const css = getComputedStyle(document.documentElement), get = k => css.getPropertyValue(k).trim();
            return {preset:theme.preset, on:theme.showMatrix, custom:theme.customColors,
                rgb:[...'rgb'].map(c=>get('--gb-matrix-'+c)), accent:get('--kit-accent'),
                hover:get('--kit-accent-hover'), surface:get('--kit-bg-layer-01')};
        }''')
        require(state['preset'] == key and state['on'] is enabled and not state['custom'], 'Saved preset differs')
        color = '#' + bytes(map(int, state['rgb'])).hex()
        require(color == state['accent'].lower(), f'{key}: canvas variables differ from applied accent')
        if enabled:
            expect(canvas).to_be_visible()
        else:
            expect(canvas).to_be_hidden()
        return state

    for enabled, keys in ((True, PALETTES), (False, PALETTES)):
        if not enabled:
            toggle.press('Space')
            expect(toggle).not_to_be_checked()
            page.set_viewport_size(SMALL)
        for key in keys:
            stage = key if enabled else key + '-off'
            card = page.locator(f'.gb-ap-preset-card[data-preset="{key}"]')
            # Align the entire card, not only its name. Its center must accept a real click.
            align = "e=>e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})"
            card.evaluate(align)
            card.click()
            state = row['measures'][stage] = verify(card, key, enabled)
            page.reload(wait_until='domcontentloaded')
            require(verify(card, key, enabled) == state, f'{key}: colors or switch changed on reload')
            if enabled:
                colors = [state['accent']] if key == 'ink' else [state['accent'], state['hover']]
                state['canvas'] = page.wait_for_function(RAIN, arg=colors).json_value()
            card.evaluate(align)
            state['layout'] = card.evaluate('''n=>{
                const r=n.getBoundingClientRect(), p=n.closest('.settings-panel').getBoundingClientRect();
                const header=document.querySelector('.settings-tab-header').getBoundingClientRect();
                const covered = (x,y) => !n.contains(document.elementFromPoint(x,y));
                return {viewport:[innerWidth,innerHeight], panel:p.height, header:header.height,
                    size:[r.width,r.height], hit:[r.top+5,r.top+r.height/2,r.bottom-5].every(y=>!covered(r.left+r.width/2,y)),
                    fits:n.scrollWidth<=n.clientWidth+1 && r.left>=0 && r.right<=innerWidth+1};
            }''')
            shot(stage)
            require(state['layout']['hit'] and state['layout']['fits'], f'{stage}: clipped preset after reload: {state["layout"]}')
    require(len({row['measures'][k]['accent'] for k in PALETTES}) == len(PALETTES), 'Repeated Matrix color')
    require(row['measures']['ink']['rgb'] == ['255'] * 3, 'Default ink not restored')
    require(not server.studio_writes, 'Palette edited Studio state')


# Count painted pixels in the icon's ink, fur and shade ranges. Compare masks,
# not hashes of an animation frame (the pets breathe and blink independently).
PAINT = '''nodes => {
    let previous;
    return nodes.map(c=>{
        const {width:w,height:h}=c, pixels=c.getContext('2d').getImageData(0,0,w,h).data;
        const r=c.getBoundingClientRect(), button=c.closest('button');
        let solid=0, ink=0, fur=0, shade=0, difference=0;
        for(let i=0;i<pixels.length;i+=4){
            const filled=pixels[i+3]>127;
            if(previous && filled!==(previous[i+3]>127)) difference++;
            if(!filled) continue;
            solid++;
            const a=pixels[i], b=pixels[i+1], d=pixels[i+2];
            if(Math.max(a,b,d)<30) ink++;
            if(Math.min(a,b,d)>230) fur++;
            if(Math.abs(a-165)<8 && Math.abs(b-165)<8 && Math.abs(d-175)<8) shade++;
        }
        previous=pixels;
        return {kind:c.dataset.cathorizonPet, bitmap:[w,h], box:[r.x,r.y,r.width,r.height],
            solid, ink, fur, shade, difference, glow:button.dataset.glow,
            hit:button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
    });
}'''


def pets(page, server, row, shot):
    page.goto(server.origin, wait_until='domcontentloaded')
    page.get_by_role('button', name='Nova sessão', exact=True).first.click()
    qa.ui.base.open_session(page, qa.SESSION)
    page.set_viewport_size(row['viewport'])
    trigger, card = page.locator('#chPetsTrigger'), page.locator('.ch-pet-card')
    close = page.get_by_role('button', name='Fechar Studio', exact=True)
    canvases = page.locator(PETS)
    expected = dict(server.studio_state['mascot'])

    def check_state():
        expect(trigger).to_have_attribute('aria-pressed', str(expected['enabled']).lower())
        saved = page.evaluate("JSON.parse(localStorage.getItem('cathorizon.studio.state.v1')).mascot")
        require(saved == expected == server.studio_state['mascot'], 'Studio, browser and fixture disagree')
        expect(page.locator('.gb-dog-pet-stage[data-cathorizon-pet]:visible')).to_have_count(0)
        if not expected['enabled']:
            expect(canvases).to_have_count(0)
            expect(page.locator('.ch-pr-mascot-dock')).to_be_hidden()

    def control(key):
        return card.locator(f'[data-cathorizon-pet-control={key}]')

    def change(action, **patch):
        with page.expect_response(lambda r: r.request.method == 'POST' and urlsplit(r.url).path == STUDIO) as sent:
            action()
        require(sent.value.ok and sent.value.json()['ok'], 'Studio save failed')
        expected.update(patch)
        expect(control('enabled')).to_be_enabled()
        check_state()

    def preview(stage):
        # Compare both backing stores in a single frame, including transparent pixels.
        samples = card.locator(PREVIEW)
        expect(samples).to_have_count(2 if expected['duo'] else 1)
        samples.first.scroll_into_view_if_needed()
        expect(samples.last).to_be_in_viewport(ratio=.99)
        matches = samples.evaluate_all('''nodes=>nodes.map(c=>{
            const kind=c.dataset.cathorizonPetPreview;
            const live=document.querySelector(`.ch-pr-mascot-dock canvas[data-cathorizon-pet="${kind}"]`);
            const pixels=n=>n.getContext('2d').getImageData(0,0,n.width,n.height).data;
            if(!live || c.width!==live.width || c.height!==live.height) return false;
            const src=pixels(live), dst=pixels(c);
            return dst.some((v,i)=>i%4===3 && v>127) && dst.every((v,i)=>v===src[i]) && kind;
        })''')
        row['measures'][stage] = matches
        require(matches == (['cat','dog'] if expected['duo'] else [expected['primary']]), 'Studio preview differs')

    def measure(stage):
        check_state()
        kinds = ['cat', 'dog'] if expected['duo'] else [expected['primary']]
        expect(canvases).to_have_count(len(kinds))
        action = page.locator('[data-action=composer-submit]:visible')
        action.click(trial=True)
        editor = page.locator('[data-component=composer-editor]:visible')
        editor.click(trial=True)
        bounds = page.locator('[data-component=composer]:visible').evaluate('''form=>{
            const dock=document.querySelector('.ch-pr-mascot-dock').getBoundingClientRect();
            const controls=[...form.querySelectorAll('button,[data-slot=composer-controls],[data-component=composer-editor]')];
            const overlap=controls.some(n=>{const r=n.getBoundingClientRect();return r.width && r.height &&
                r.top<dock.bottom && r.bottom>dock.top && r.left<dock.right && r.right>dock.left});
            const r=form.getBoundingClientRect();
            return {top:r.top, bottom:dock.bottom,centerDelta:(dock.left+dock.right-r.left-r.right)/2,overlap};
        }''')
        data = canvases.evaluate_all(PAINT)
        row['measures'][stage] = dict(pets=data, composer=bounds)
        shot(stage)
        require(not bounds['overlap'] and bounds['bottom'] <= bounds['top'] + .5, 'Pets cover composer actions')
        if expected['position'] == 'center':
            require(abs(bounds['centerDelta']) < 2, 'Pet position differs')
        require([p['kind'] for p in data] == kinds, 'Wrong pets')
        for pet in data:
            x, y, w, h = pet['box']
            require(pet['hit'] and x >= 0 and y >= 0 and x+w <= page.viewport_size['width'] and
                    y+h <= page.viewport_size['height'], 'Pet clipped or covered')
            require(pet['bitmap'] == [w, h] and abs(w-60*expected['scale']) <= 1 and abs(h-55*expected['scale']) <= 1,
                    'Unexpected bitmap or CSS scale')
            require(pet['solid'] > w*h*.1 and min(pet['ink'], pet['fur'], pet['shade']) > 10, 'Missing icon colors')
            require(pet['glow'] == str(int(expected['glow'])), 'Pet glow differs')
        require(len(data) == 1 or data[1]['difference'] > 30, 'Indistinguishable silhouettes')

    check_state()
    require(not server.studio_writes, 'Startup rewrote pet OFF')
    for label, kind, duo in [('Gato', 'cat', False), ('Cachorro', 'dog', False), ('Gato + cachorro', 'cat', True)]:
        trigger.click()
        button = card.get_by_role('button', name=label, exact=True)
        change(button.click, enabled=True, primary=kind, duo=duo)
        expect(button).to_have_attribute('aria-pressed', 'true')
        preview('preview-pair' if duo else 'preview-' + kind)
        close.click()
        measure('pair' if duo else kind)
    trigger.click()
    change(lambda: control('position').select_option('center'), position='center')
    change(lambda: control('glow').press('Space'), glow=True)
    change(lambda: control('scale').press('End'), scale=1.5)
    close.click()
    measure('scaled')
    server.live = True
    with page.expect_response(lambda r: urlsplit(r.url).path == qa.BASE + '/form') as initial:
        page.reload(wait_until='domcontentloaded')
    require(initial.value.json()['data'] == [], 'Unexpected pending form')
    expect(page.locator('[data-slot=composer-usage]')).to_have_attribute('data-session-id', qa.SESSION)
    measure('reloaded')
    trigger.click()
    for key, value in expected.items():
        if isinstance(value, bool):
            expect(control(key)).to_be_checked(checked=value)
        else:
            expect(control(key)).to_have_value(str(value))
    preview('preview-reloaded')
    shot('studio')
    close.click()
    server.pending = True
    server.events.put(('form.created', {'form': server.form}))
    dock = page.locator(qa.DOCK)
    dock.locator('[data-slot=question-option][role=radio]').first.click()
    send = dock.get_by_role('button', name='Enviar', exact=True)
    expect(send).to_be_enabled()
    expect(canvases).to_have_count(0)
    expect(page.locator('.ch-pr-mascot-dock')).to_be_hidden()
    info = row['measures']['question'] = dock.evaluate(qa.MEASURE)
    shot('question')
    require(info['firstLine'] and info['action'] and info['fits'], 'Question or submit obscured')
    send.click()
    expect(dock).to_be_hidden()
    require(server.posts == [{'answer': {'q0': qa.OPTIONS[0][0]}}], 'Unexpected question response')
    measure('returned')
    trigger.click()
    change(card.get_by_role('button', name='Desativar pets', exact=True).click, enabled=False)
    expect(card.locator(PREVIEW)).to_have_count(0)
    close.click()
    server.live = False
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('[data-slot=composer-usage]')).to_have_attribute('data-session-id', qa.SESSION)
    check_state()
    shot('off')
    require(len(server.studio_writes) == 7 and all(set(w) == {'mascot'} for w in server.studio_writes),
            'Unexpected Studio mutations')


def run(browser, asset, name, test, viewport, output):
    row = dict(viewport=viewport, measures={}, errors=[], blocked=[])
    with qa.ui.Fixture() as server, browser.new_context(locale='pt-BR', viewport=qa.DESKTOP,
            service_workers='block', accept_downloads=False) as ctx:
        server.RequestHandlerClass, server.asset, server.errors = Handler, asset, row['errors']
        server.origin = f'http://127.0.0.1:{server.server_port}/'
        server.live = server.pending = server.retry = server.jb['enabled'] = False
        server.events, server.release, server.posts = queue.Queue(), threading.Event(), []
        server.events.put(('server.connected', {}))
        server.release.set()
        server.form, server.messages = qa.question('desktop', False)
        server.sessions[qa.SESSION].update(status='running', agent='build', model={
            'provider': qa.PROVIDER, 'providerID': qa.PROVIDER['id'], 'id': qa.MODEL['id'], 'variant': 'auto'})
        server.studio_state['mascot'].update(duo=False, scale=1, position='right')

        def guard(route):
            if route.request.url.startswith(server.origin) and route.request.method in ('GET', 'POST'):
                return route.continue_()
            row['blocked'].append('non-fixture request or method')
            route.abort()

        ctx.route('**/*', guard)
        ctx.route_web_socket('**/*', lambda ws: (row['blocked'].append('websocket'), ws.close()))
        ctx.add_init_script("localStorage.setItem('cathorizon.onboarding.v1.state','skipped')")
        page = ctx.new_page()
        page.set_default_timeout(8000)
        page.on('pageerror', lambda e: server.errors.append(str(e)[:400]))
        page.on('console', lambda m: server.errors.append(m.text[:400]) if m.type == 'error' else None)
        worker = threading.Thread(target=server.serve_forever, args=(.05,), daemon=True)
        worker.start()
        try:
            test(page, server, row, lambda stage: page.screenshot(path=output / f'{name}-{stage}.png'))
            require(server.jb['enabled'] is False, 'Auto JB OFF changed')
        except Exception as exc:
            server.errors.append(f'{type(exc).__name__}: {str(exc)[:750]}')
            page.screenshot(path=output / f'{name}-failure.png')
        finally:
            server.shutdown()
            worker.join()
        row.update(unhandled=server.unhandled, writes=server.studio_writes)
    row['success'] = not (row['errors'] or row['blocked'] or row['unhandled'])
    print(name, 'PASS' if row['success'] else 'FAIL', row['errors'], row['blocked'], row['unhandled'], flush=True)
    return row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path)
    parser.add_argument('--engine-sha256')
    parser.add_argument('--compiled-inputs', type=Path)
    parser.add_argument('--compiled-inputs-sha256')
    parser.set_defaults(assets=qa.ui.base.ASSETS, version='0.9.0')
    args = parser.parse_args()
    pins = (args.engine, args.engine_sha256, args.compiled_inputs, args.compiled_inputs_sha256)
    if any(pins) and not all(pins):
        parser.error('Supply both engine and manifest paths and their SHA-256 pins')
    backend = 'engine' if args.engine else 'source'
    now = datetime.now(timezone.utc)
    output = OUTPUT / f'{backend}-{now:%Y%m%d-%H%M%S-%f}'
    require(output.resolve() == output, 'Linked output refused')
    output.mkdir(parents=True)
    print('Private evidence:', output, flush=True)
    report = dict(private=True, utc=now.isoformat(), backend=backend, cases={}, assets={}, success=False,
                  harness_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                  scope='Full V5 with synthetic loopback HTTP/SSE. No installed profile or model.')
    cache, lock = {}, threading.Lock()
    try:
        with asset_reader(args, output, report) as read, sync_playwright() as pw:
            def asset(name):
                with lock:
                    if name not in cache:
                        cache[name] = read(name)
                        report['assets'][name] = hashlib.sha256(cache[name]).hexdigest()
                    return cache[name]

            with pw.chromium.launch(args=['--disable-background-networking', '--disable-sync', '--no-proxy-server',
                                          '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']) as browser:
                report['chromium'] = browser.version
                for name, test, viewport in [('matrix', matrix, qa.DESKTOP), ('desktop', pets, qa.DESKTOP), ('small', pets, SMALL)]:
                    report['cases'][name] = run(browser, asset, name, test, viewport, output)
        report['passed'] = sum(row['success'] for row in report['cases'].values())
        report['success'] = report['passed'] == 3
    finally:
        report['screenshots'] = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(output.glob('*.png'))}
        (output / 'report.json').write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding='utf-8')
    print(f"{report['passed']}/3 cases; {len(cache)} distinct assets; {len(report['screenshots'])} screenshots")
    return int(not report['success'])


if __name__ == '__main__':
    raise SystemExit(main())
