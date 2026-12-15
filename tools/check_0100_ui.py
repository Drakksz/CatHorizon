#!/usr/bin/env python3
"""CatHorizon 0.10.0: first visit and Effort in local Playwright Chromium.

Run: py -3.13 -B tools/check_0100_ui.py
For static assets from a private build, supply --engine, --engine-sha256,
--compiled-inputs and --compiled-inputs-sha256 together. API responses, model
choices and submissions are synthetic in both modes. No installed app or login.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import threading
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

import check_090_enhancer as fixture
from check_090_questions import asset_reader, require


VERSION = '0.10.0'
OUTPUT = fixture.ROOT / 'analysis/qa-0100-ui'
SMALL = {'width': 626, 'height': 360}
PILL = '.gb-effort-pill'
POP = '.gb-effort-popover'
LEVEL = '[data-ch-effort-level]'
MODEL = '[data-action=composer-model]'
WELCOME = 'Bem-vindo ao CatHorizon'
TIER = 'gambiarra:effort-tier'
# Deliberately not ranked or sorted. An unrecognized but selectable provider
# variant is different from an explicitly disabled variant.
CATALOG = {
    'atlas': ('medium', 'max', 'low', 'minimal', 'none', 'high', 'xhigh', 'balanced', 'thinking', 'custom'),
    'boreal': ('xhigh', 'high', 'low'),
    'coral': ('high', 'low'),
    'delta': ('high', 'xhigh'),
}
DISABLED = {'delta': ('max',)}
MAXIMUM = {'atlas': 'max', 'boreal': 'xhigh', 'coral': 'high', 'delta': 'xhigh'}


def model(key):
    variants = [{'id': name} for name in CATALOG[key]]
    variants.extend({'id': name, 'settings': {'disabled': True}} for name in DISABLED.get(key, ()))
    return {**fixture.chat.MODEL, 'name': 'QA ' + key.title(), 'id': 'qa-' + key,
            'modelID': 'qa-' + key, 'variants': variants}


class Handler(fixture.Handler):
    @property
    def data(self):
        # The model picker may request allowances. Null denotes no signed-in account.
        return {**super().data, '/api/model': self.server.models, '/api/experimental/usage/limits': None}

    def do_GET(self):
        path = urlsplit(self.path).path
        if path.startswith('/server/'):
            self.path = '/'  # Reload the SPA from the same pinned index, not the source tree.
        if path == fixture.SETTINGS:
            return self.reply({'ok': True, 'enabled': False, 'mode': 'auto', 'customInstructions': ''})
        return super().do_GET()


# Observe from document creation. A dormant, hidden guide for manual use is OK.
# The previous first-visit timer opened the dialog 500 ms after mounting.
OBSERVE = '''(() => {
    const key = 'cathorizon.onboarding.v1.state';
    const state = window.__qaVisit = {initial:localStorage.getItem(key), seen:false};
    const inspect = () => {
        const title = document.querySelector('#cathorizon-onboarding-welcome-title, .ch-onboarding-welcome');
        if (title?.checkVisibility({visibilityProperty:true}) ||
            document.querySelector('.ch-onboarding-root:not([hidden])[data-phase=welcome]')) state.seen = true;
    };
    new MutationObserver(inspect).observe(document, {childList:true, subtree:true,
        attributes:true, attributeFilter:['hidden','data-phase']});
})()'''


def startup(page, server, row, shot):
    page.add_init_script(OBSERVE)
    for phase in ('fresh', 'reload'):
        if phase == 'fresh':
            page.goto(server.origin, wait_until='load')
        else:
            page.reload(wait_until='load')
        new = page.get_by_role('button', name='Nova sessão', exact=True).first
        expect(new).to_be_visible()
        # Do not let an immediately satisfied negative assertion miss the timer.
        start = page.evaluate('performance.now()')
        page.wait_for_function('t => performance.now() - t >= 1500', arg=start)
        shot(phase)
        state = row['checks'][phase] = page.evaluate('''t => ({...window.__qaVisit,
            observed_ms:Math.round(performance.now()-t), final:localStorage.getItem('cathorizon.onboarding.v1.state')})''', start)
        state['visible'] = any(node.is_visible() for node in page.get_by_text(WELCOME, exact=True).all())
        if state['initial'] is not None or state['final'] is not None:
            row['errors'].append(f'{phase}: first visit was masked by an onboarding preference')
        if state['seen'] or state['visible']:
            row['errors'].append(f'{phase}: welcome appeared without a user action')
        else:
            new.click(trial=True)
    require(not server.calls, 'Startup made a submission')


# Playwright visibility alone includes descendants clipped by scroll containers.
# Check the viewport, horizontal overflow and actual hit targets after layout settles.
GEOMETRY = '''async el => {
    await document.fonts.ready;
    const until = performance.now()+3500;
    let previous, stable=0;
    while (stable<6) {
        await new Promise(requestAnimationFrame);
        const now=JSON.stringify([el.getBoundingClientRect(),el.scrollHeight,el.scrollTop,getComputedStyle(el).opacity]);
        stable=previous===now ? stable+1 : 0; previous=now;
        if (performance.now()>until) throw Error('Layout did not stabilize');
    }
    const r=el.getBoundingClientRect(), style=getComputedStyle(el);
    const vertical=el.scrollHeight-el.clientHeight;
    return {viewport:[innerWidth,innerHeight], box:[r.x,r.y,r.width,r.height],
        horizontal:el.scrollWidth-el.clientWidth, vertical, overflow:style.overflowY,
        inside:r.left>=-1 && r.top>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1,
        visible:r.width>0 && r.height>0 && el.checkVisibility({opacityProperty:true,visibilityProperty:true}),
        hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
}'''


def measure(target, row, name, scrollable=False):
    data = row['geometry'][name] = target.evaluate(GEOMETRY)
    require(data['visible'] and data['inside'] and data['hit'] and data['horizontal'] <= 1,
            f'{name}: clipped or covered: {data}')
    require(data['vertical'] <= 1 or (scrollable and data['overflow'] in ('auto', 'scroll')),
            f'{name}: unreachable vertical overflow: {data}')


def switch(page, key):
    button = page.locator(MODEL)
    button.click()
    name = model(key)['name']
    # A model may appear twice (recent and provider groups). Select the first real row.
    page.locator('[data-slot=model-dialog-name]:visible').get_by_text(name, exact=True).first.click()
    expect(button).to_contain_text(name)
    expect(page.locator('.model-dialog:visible')).to_have_count(0)


def panel(page, row, key, stage, *, levels=False):
    expect(page.locator(MODEL)).to_contain_text(model(key)['name'])
    pill = page.locator(PILL)
    pill.scroll_into_view_if_needed()
    measure(pill, row, stage + '-pill')
    pill.click()
    pop = page.locator(POP)
    expect(pop).to_be_visible()
    expect(pop).to_have_attribute('role', 'dialog')
    expect(pop.locator('.gb-effort-axis span')).to_have_text(['Mais rápido', 'Mais análise'])
    for label in ('Rápido', 'Baixo', 'Alto'):
        expect(pop.get_by_role('button', name=label, exact=True)).to_be_visible()
    measure(pop, row, stage, scrollable=True)
    ultra = pop.get_by_role('button', name='Ultra Max', exact=True)
    expect(ultra).to_be_enabled()
    if levels:
        ids = pop.locator(LEVEL).evaluate_all('els=>els.map(e=>e.dataset.chEffortLevel)')
        row['checks'][stage] = ids
        require(sorted(ids) == sorted(CATALOG[key]), f'{key}: expected {CATALOG[key]}, got {ids}')
        for name in ids:
            level = pop.locator(f'button[data-ch-effort-level="{name}"]')
            expect(level).to_be_enabled()
            expect(level).to_have_text(re.compile(r'\S'))
            level.scroll_into_view_if_needed()
            expect(level).to_be_in_viewport(ratio=.98)
            measure(level, row, stage + '-' + name)
            level.click(trial=True)
    return ultra


def close_panel(page):
    page.keyboard.press('Escape')
    expect(page.locator(POP)).to_be_hidden()


def verify_ultra(page, row, key, stage):
    variant = MAXIMUM[key]
    label = re.compile(r'Ultra Max\s*·\s*' + re.escape(variant) + r'$')
    pill, pop = page.locator(PILL), page.locator(POP)
    expect(pill.locator('.gb-effort-label')).to_have_text(label)
    expect(pill).to_have_attribute('aria-label', label)
    expect(pop.locator('.gb-effort-pop-value')).to_have_text(label)
    expect(pop.get_by_role('slider')).to_have_attribute('aria-valuetext', label)
    measure(pop, row, stage + '-dialog', scrollable=True)
    tier = page.evaluate('k=>localStorage.getItem(k)', TIER)
    require(tier == 'ultra_max', 'Ultra Max preference missing')
    row['checks'][stage] = {'tier': tier, 'label': pill.inner_text(), 'model': key}


def verify_manual(page, row, selected, stage):
    pill = page.locator(PILL)
    expect(pill).not_to_contain_text('Ultra Max')
    level = page.locator(f'{POP} button[data-ch-effort-level="{selected}"]')
    expect(level).to_be_enabled()
    # Accept either a selected level control or an explicit variant in the summary.
    state = row['checks'][stage] = level.evaluate('''el => ({
        pill:document.querySelector('.gb-effort-pill').innerText,
        summary:el.closest('.gb-effort-popover').querySelector('.gb-effort-pop-value').innerText,
        pressed:el.matches('[aria-pressed=true], [aria-checked=true], [data-selected=true], [data-active=true]')
    })''')
    require(state['pressed'] or selected in (state['pill'] + ' ' + state['summary']).lower(),
            f'{stage}: manual level {selected} not indicated in the picker')


def send(page, server, row, key, variant):
    """Verify the selected variant at both admission boundaries, not just its label."""
    require(not server.calls, 'Selection triggered an unexpected write or submission')
    editor = page.locator('[data-component=composer-editor]:visible')
    editor.fill(fixture.ORIGINAL)
    with page.expect_response(lambda r: r.request.method == 'POST' and urlsplit(r.url).path == fixture.PROMPT) as done:
        editor.press('Enter')
    require(done.value.ok, 'Fixture rejected the prompt')
    expect(editor).to_have_text('')
    calls = server.calls
    require([c['path'] for c in calls] == [fixture.MODEL, fixture.PROMPT], 'Expected one model change then one prompt')
    choice = calls[0]['body'].get('model')
    prompt = calls[1]['body'].get('metadata', {}).get('model')
    row['checks']['wire'] = {'model': choice, 'prompt_model': prompt}
    expected = {'providerID': fixture.chat.PROVIDER['id'], 'variant': variant}
    require(choice == {**expected, 'id': model(key)['id']} and prompt == {**expected, 'modelID': model(key)['id']},
            f'{key}: expected {variant} in both model and prompt, got {choice}, {prompt}')


def exercise(page, server, row, shot):
    case = server.case
    if case == 'startup':
        return startup(page, server, row, shot)
    page.goto(server.origin, wait_until='load')
    page.get_by_role('button', name='Nova sessão', exact=True).first.click()
    fixture.chat.ui.base.open_session(page, fixture.SESSION)
    expect(page.locator('[data-slot=gambiarra-prompt-enhancer-toggle]')).to_have_attribute('aria-pressed', 'false')
    key = 'atlas'
    if case == 'small':
        page.set_viewport_size(SMALL)
    if case == 'levels':
        for other in ('boreal', 'coral', 'delta'):
            switch(page, other)
            panel(page, row, other, other, levels=True)
            shot(other)
            close_panel(page)
        switch(page, key)
    ultra = panel(page, row, key, 'open', levels=case in ('levels', 'small', 'manual'))
    if case == 'manual-max':
        for level in ('xhigh', 'max'):
            page.locator(f'{POP} button[data-ch-effort-level="{level}"]').click()
            if not page.locator(POP).is_visible():
                panel(page, row, key, 'reopened-' + level)
            verify_manual(page, row, level, 'manual-' + level)
            expect(page.locator(f'{POP} [aria-pressed=true][data-ch-effort-level]')).to_have_attribute('data-ch-effort-level', level)
            expect(page.locator(PILL)).to_contain_text(level)
        shot('selected')
        close_panel(page)
        return send(page, server, row, key, 'max')
    if case == 'small':
        shot('levels')
    if case in ('manual', 'levels'):
        selected = 'medium' if case == 'manual' else 'custom'
        ultra.click()
        verify_ultra(page, row, key, 'before-manual')
        page.locator(f'{POP} button[data-ch-effort-level="{selected}"]').click()
        if not page.locator(POP).is_visible():
            panel(page, row, key, 'reopened')
        verify_manual(page, row, selected, 'manual-selection')
        shot('manual')
        close_panel(page)
        if case == 'manual':
            switch(page, 'coral')
            panel(page, row, 'coral', 'other', levels=True)
            shot('other')
            close_panel(page)
            switch(page, key)
            panel(page, row, key, 'returned')
            verify_manual(page, row, selected, 'manual-return')
            shot('returned')
            close_panel(page)
            page.reload(wait_until='load')
            panel(page, row, key, 'reload')
            verify_manual(page, row, selected, 'manual-reload')
            shot('reload')
            close_panel(page)
        return send(page, server, row, key, selected)

    ultra.click()
    verify_ultra(page, row, key, 'selected')
    shot('selected')
    close_panel(page)
    if case == 'small':
        measure(page.locator(PILL), row, 'selected-pill')
        shot('closed')
    if case in ('xhigh', 'high', 'disabled', 'return'):
        key = {'xhigh': 'boreal', 'high': 'coral', 'disabled': 'delta', 'return': 'boreal'}[case]
        switch(page, key)
        panel(page, row, key, 'switched')
        if case == 'disabled':
            expect(page.locator(f'{POP} [data-ch-effort-level="max"]')).to_have_count(0)
        verify_ultra(page, row, key, 'resolved')
        shot('switched')
        close_panel(page)
        if case == 'return':
            key = 'atlas'
            switch(page, key)
            panel(page, row, key, 'returned')
            verify_ultra(page, row, key, 'returned-max')
            shot('returned')
            close_panel(page)
    if case in ('max', 'return'):
        page.reload(wait_until='load')
        panel(page, row, key, 'reload')
        verify_ultra(page, row, key, 'restored')
        shot('reload')
        close_panel(page)
    send(page, server, row, key, MAXIMUM[key])


def run_case(browser, asset, case, output):
    row = dict(checks={}, geometry={}, errors=[], blocked=[])
    with fixture.chat.ui.Fixture() as server:
        server.RequestHandlerClass = Handler
        server.origin = f'http://127.0.0.1:{server.server_port}/'
        server.asset, server.case, server.calls = asset, case, []
        server.rules, server.behavior = '', 'success'
        server.models = [model(key) for key in CATALOG]
        server.model = server.models[0]
        server.sessions[fixture.SESSION].update(agent='build', status='idle', model={
            'provider': fixture.chat.PROVIDER, 'providerID': fixture.chat.PROVIDER['id'], 'id': server.model['id']})
        if case == 'manual-max':
            server.sessions[fixture.SESSION]['model']['variant'] = 'xhigh'
        server.studio_state['promptEnhancer'] = {'enabled': False}
        server.jb['enabled'] = False

        def guard(route):
            req = route.request
            if req.url.startswith(server.origin) and req.method in ('GET', 'POST'):
                return route.continue_()
            row['blocked'].append('non-fixture request or method')
            route.abort()

        def block_socket(socket):
            row['blocked'].append('websocket')
            socket.close()

        worker = threading.Thread(target=server.serve_forever, args=(.05,), daemon=True)
        worker.start()
        try:
            with browser.new_context(locale='pt-BR', viewport=fixture.chat.DESKTOP, service_workers='block',
                                     accept_downloads=False) as context:
                context.route('**/*', guard)
                context.route_web_socket('**/*', block_socket)
                page = context.new_page()
                page.set_default_timeout(6500)
                page.on('pageerror', lambda err: row['errors'].append(str(err)[:400]))
                page.on('console', lambda msg: row['errors'].append(msg.text[:400]) if msg.type == 'error' else None)

                def shot(stage):
                    page.screenshot(path=output / f'{case}-{stage}.png', animations='disabled')

                try:
                    exercise(page, server, row, shot)
                except Exception as exc:
                    row['errors'].append(f'{type(exc).__name__}: {str(exc)[:900]}')
                    shot('failure')
        finally:
            server.shutdown()
            worker.join()
        row.update(unhandled=server.unhandled, recorded_posts=len(server.calls))
        if len(server.calls) != (0 if case == 'startup' else 2) and not row['errors']:
            row['errors'].append('Unexpected final submission count')
    row['success'] = not (row['errors'] or row['blocked'] or row['unhandled'])
    print(case, 'PASS' if row['success'] else 'FAIL', json.dumps(row['errors']), row['blocked'], row['unhandled'], flush=True)
    return row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path)
    parser.add_argument('--engine-sha256')
    parser.add_argument('--compiled-inputs', type=Path)
    parser.add_argument('--compiled-inputs-sha256')
    parser.set_defaults(version=VERSION, assets=fixture.chat.ui.base.ASSETS)
    args = parser.parse_args()
    pins = (args.engine, args.engine_sha256, args.compiled_inputs, args.compiled_inputs_sha256)
    if any(p is not None for p in pins) and not (all(pins) and all(
            re.fullmatch('[a-fA-F0-9]{64}', p) for p in pins[1::2])):
        parser.error('Supply the engine, compiled inputs and both full SHA-256 hashes together')
    backend = 'engine' if args.engine else 'source'
    now = datetime.now(timezone.utc)
    output = OUTPUT / f'{backend}-{now:%Y%m%d-%H%M%S-%f}'
    require(output.resolve() == output, 'Linked QA output refused')
    output.mkdir(parents=True, exist_ok=False)
    print('Private evidence:', output, flush=True)
    cases = ('startup', 'max', 'xhigh', 'high', 'disabled', 'return', 'levels', 'manual', 'manual-max', 'small')
    report = dict(private=True, version=VERSION, utc=now.isoformat(), backend=backend,
                  scope='Full V5; synthetic loopback API only. No provider, installed app or user profile.',
                  harness_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                  catalog=CATALOG, disabled=DISABLED, assets={}, cases={}, success=False)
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
                for case in cases:
                    report['cases'][case] = run_case(browser, asset, case, output)
            require('index.html' in cache, 'Missing V5 entry point')
            if not args.engine:
                report['changed_assets'] = [name for name, data in cache.items() if read(name) != data]
                require(not report['changed_assets'], 'Source assets changed during the run')
        report['passed'] = sum(row['success'] for row in report['cases'].values())
        report['success'] = report['passed'] == len(cases)
    except Exception as exc:
        report['error'] = f'{type(exc).__name__}: {str(exc)[:900]}'
        raise
    finally:
        report['screenshots'] = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(output.glob('*.png'))}
        (output / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f"{report['passed']}/{len(cases)} cases; {len(cache)} distinct assets; {len(report['screenshots'])} screenshots")
    return int(not report['success'])


if __name__ == '__main__':
    raise SystemExit(main())
