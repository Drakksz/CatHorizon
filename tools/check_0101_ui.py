#!/usr/bin/env python3
"""Exercise the unified effort picker in both V5 composers with a synthetic local API.

Run py -3.13 -B tools/check_0101_ui.py after integration. For a private build,
supply --engine, --engine-sha256, --compiled-inputs and --compiled-inputs-sha256.
Only static assets are read from the pinned engine. The ominiai catalog and
all API replies are synthetic. No user profile or remote endpoint is used.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import threading
from unittest.mock import patch
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

import check_0100_queue as queue
import check_0100_ui as ui
from check_0100_ui import PILL, POP, TIER, asset_reader, fixture, measure, require


VERSION = '0.10.1'
OUTPUT = fixture.ROOT / 'analysis/qa-0101-effort'
PROVIDER = {'id': 'ominiai', 'name': 'OmniAI'}
PRIMARY = '_assets/logo-_3Tz97HL.js'
ROUTES = {'primary': ('index-DwT3m3xH.js', PRIMARY),
          'secondary': ('index-DQ8o4doe.js', '_assets/logo-C5YwOsu_.js')}
DRAFT_ROUTES = {'index-DwT3m3xH.js': 'route-BjKTRUi0.js', 'index-DQ8o4doe.js': 'route-k4QCyfv7.js'}
CHOICE = 'button[data-ch-effort-choice]'
ORDER = {
    'atlas': ['none', 'minimal', 'low', 'balanced', 'medium', 'thinking', 'high', 'xhigh', 'max', 'custom'],
    'boreal': ['low', 'high', 'xhigh'], 'coral': ['low', 'high'], 'delta': ['high', 'xhigh'],
    'unranked': ['ultra', 'persistent', '<custom & local>'], 'empty': [],
}
MAXIMUM = {**ui.MAXIMUM, 'unranked': None, 'empty': None}
CASES = ('automatic', 'manual', 'disabled', 'keyboard', 'compact', 'unranked', 'empty', 'draft', 'queue')


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


class Handler(ui.Handler):
    @property
    def data(self):
        return {**super().data, '/api/provider': [PROVIDER]}

    def do_POST(self):
        if urlsplit(self.path).path == '/_larpcode/rich-presence':
            # The other bootstrap also announces its window title (see QueueApi).
            self.rfile.read(int(self.headers['Content-Length']))
            return self.reply({'ok': True})
        return super().do_POST()


def preview(raw, report):
    """Source review only. Apply missing primary hunks in memory; accept exact applied hunks."""
    diff = (OUTPUT / 'primary.diff').read_bytes()
    chunks = re.split(rb'^@@ [^\n]+@@\n', diff.replace(b'\r\n', b'\n'), flags=re.M)
    require(chunks[0] == (b'--- a/source/packages/v5-web/assets/' + PRIMARY.encode() + b'\n' +
                          b'+++ b/source/packages/v5-web/assets/' + PRIMARY.encode() + b'\n') and len(chunks) > 1,
            'Unexpected preview diff')
    eol = b'\r\n' if b'\r\n' in raw else b'\n'
    data = raw
    applied, already = 0, 0
    for chunk in chunks[1:]:
        lines = chunk.splitlines()
        require(all(line[:1] in (b' ', b'-', b'+') for line in lines), 'Unexpected diff line')
        before = eol.join(line[1:] for line in lines if not line.startswith(b'+')) + eol
        after = eol.join(line[1:] for line in lines if not line.startswith(b'-')) + eol
        old_count, new_count = data.count(before), data.count(after)
        if old_count == 1 and not new_count:
            data = data.replace(before, after, 1)
            applied += 1
        elif new_count == 1 and not old_count:
            already += 1
        else:
            raise AssertionError('Hunk is absent, ambiguous or partially applied; do not mutate the primary asset')
    require(not (applied and already), 'Primary diff is only partially applied; ask the main to restore its exact patch')
    report['preview'] = dict(diff_sha256=sha(diff), original_sha256=sha(raw), served_sha256=sha(data),
                             applied_in_memory=applied, already_applied=already)
    return data


def models():
    result = [ui.model(key) for key in ui.CATALOG]
    for key in ('unranked', 'empty'):
        variants = [{'id': name} for name in ORDER[key]]
        variants.extend([{'id': 'ultra_max'}, {'id': 'default'}, {'id': 'max', 'disabled': True}])
        result.append({**ui.model('atlas'), 'id': 'qa-' + key, 'modelID': 'qa-' + key,
                       'name': 'QA ' + key.title(), 'variants': variants})
    return [{**item, 'provider': PROVIDER, 'providerID': PROVIDER['id']} for item in result]


def switch(page, key):
    page.locator(ui.MODEL).click()
    name = 'QA ' + key.title()
    page.locator('[data-slot=model-dialog-name]:visible').get_by_text(name, exact=True).first.click()
    expect(page.locator(ui.MODEL)).to_contain_text(name)
    expect(page.locator('.model-dialog:visible')).to_have_count(0)


def show(page, row, key, *, keyboard=False):
    pill = page.locator(PILL + ':visible')
    pill.scroll_into_view_if_needed()
    if keyboard:
        pill.press('Enter')
    else:
        pill.click()
    pop = page.locator(POP)
    expect(pop).to_be_visible()
    expect(pop).to_have_attribute('role', 'dialog')
    expect(pop.locator('.gb-effort-pop-kicker')).to_have_text('Raciocínio')
    expect(pop.locator('.gb-effort-stops, .ch-effort-heading, .gb-effort-axis')).to_have_count(0)
    expect(pop.get_by_role('group')).to_have_count(1)
    slider = pop.get_by_role('slider')
    expect(slider).to_be_focused()
    expect(slider).to_have_attribute('aria-disabled', 'false')
    options = ['default', *ORDER[key], 'ultra_max']
    buttons = pop.get_by_role('group').locator(CHOICE)
    expect(buttons).to_have_count(len(options))
    actual = buttons.evaluate_all('els => els.map(el => el.dataset.chEffortChoice)')
    require(actual == options, f'Wrong or repeated choices: {actual}')
    expect(pop.locator('[data-ch-effort-level]')).to_have_count(len(ORDER[key]))
    expect(pop.locator('.gb-effort-capsule-dot')).to_have_count(len(options))
    expect(slider).to_have_attribute('aria-valuemax', str(len(options) - 1))
    ceiling = MAXIMUM[key] or 'Padrão'
    expect(pop.get_by_role('button', name='Ultra Max', exact=True)).to_have_attribute(
        'aria-description', f'Automático · {ceiling}')
    if 'max' in ORDER[key]:
        manual = pop.get_by_role('group').get_by_role('button', name='Máximo', exact=True)
        expect(manual).to_have_attribute('aria-description', 'Manual · max')
        expect(manual).to_have_attribute('data-ch-effort-level', 'max')
        expect(manual.locator('small')).to_have_text('Manual · max')
        expect(pop.get_by_role('group').get_by_role('button', name='Ultra Max', exact=True)
               .locator('small')).to_have_text('Automático · max')
    row['options'][key] = actual
    measure(pop, row, key + '-panel', scrollable=True)
    return pop


def max_pair(pop, row, stage):
    """The two meanings of max must be visible together, with exactly one checkmark."""
    group = pop.get_by_role('group')
    manual = group.get_by_role('button', name='Máximo', exact=True)
    auto = group.get_by_role('button', name='Ultra Max', exact=True)
    for name, button in (('manual', manual), ('automatic', auto)):
        measure(button, row, stage + '-' + name)
        expect(button).to_be_in_viewport(ratio=.98)
        expect(button.locator('bdi')).to_be_visible()
        expect(button.locator('small')).to_be_visible()
    expect(group.locator('button > span:visible')).to_have_count(1)
    expect(group.locator('button[aria-pressed=true] > span')).to_be_visible()
    delta = pop.evaluate('''el => {
        const slider = el.querySelector('[role=slider]');
        const index = Number(slider.getAttribute('aria-valuenow'));
        const dot = slider.querySelectorAll('.gb-effort-capsule-dot')[index];
        const thumb = slider.querySelector('.gb-effort-brain-thumb');
        const center = node => { const b = node.getBoundingClientRect(); return b.x + b.width / 2; };
        return Math.abs(center(dot) - center(thumb));
    }''')
    row.setdefault('thumb_offset_px', {})[stage] = delta
    require(delta <= 3, 'Thumb not aligned with the selected stop: ' + str(delta))


def selected(page, row, key, choice, label):
    pop, pill = page.locator(POP), page.locator(PILL + ':visible')
    pressed = pop.locator('[aria-pressed=true]')
    expect(pressed).to_have_count(1)
    expect(pressed).to_have_attribute('data-ch-effort-choice', choice)
    automatic = choice == 'ultra_max'
    effective = MAXIMUM[key] if automatic else None if choice == 'default' else choice
    expect(pill).to_have_text(label)
    expect(pill).to_have_attribute('aria-label', re.compile(re.escape(label) + '$'))
    expect(pill).to_have_attribute('data-ultra', str(automatic).lower())
    expect(pop.locator('.gb-effort-pop-value')).to_have_text(label)
    slider = pop.get_by_role('slider')
    expect(slider).to_have_attribute('aria-valuetext', label)
    expect(slider).to_have_attribute('aria-valuenow', str(row['options'][key].index(choice)))
    marker = pill.locator('.gb-effort-bar-seg[data-lit=true]')
    expect(marker).to_have_count(int(effective is not None))
    if effective is not None:
        expect(marker).to_have_attribute('title', effective)
    tier = page.evaluate('key=>localStorage.getItem(key)', TIER)
    require((tier in ('max', 'ultra_max')) == automatic, 'Saved automation and selected button disagree')
    row['checks'].append(dict(model=key, choice=choice, label=label, effective=effective, preference=tier))


def close(page):
    ui.close_panel(page)
    expect(page.locator(PILL + ':visible')).to_be_focused()


def send(page, server, row, key, variant):
    require(not server.calls, 'Picker submitted a request before confirmation')
    editor = page.locator(queue.EDITOR)
    editor.fill(fixture.ORIGINAL)
    with page.expect_response(lambda r: r.request.method == 'POST' and urlsplit(r.url).path == fixture.PROMPT) as done:
        editor.press('Enter')
    require(done.value.ok, 'Prompt fixture failed')
    expect(editor).to_have_text('')
    calls = server.calls
    expected = dict(providerID=PROVIDER['id'])
    if variant is not None:
        expected['variant'] = variant
    require([c['path'] for c in calls] == [fixture.MODEL, fixture.PROMPT], 'Expected one model update and one prompt')
    actual = calls[0]['body'].get('model')
    metadata = calls[1]['body'].get('metadata', {}).get('model')
    row['wire'] = {'session': actual, 'prompt': metadata}
    require(actual == {**expected, 'id': 'qa-' + key} and metadata == {**expected, 'modelID': 'qa-' + key},
            f'Expected {key}/{variant} at both admission boundaries: {actual}, {metadata}')


def exercise(page, server, row, shot, entry, logo):
    case, key = server.case, 'atlas'
    page.goto(server.origin, wait_until='load')
    page.get_by_role('button', name='Nova sessão', exact=True).first.click()
    if case != 'draft':
        # Use the real session picker, without depending on the primary-only
        # usage counter or on any desktop window buttons.
        page.get_by_role('button', name=re.compile(r'^(Search sessions|Buscar sessões|Pesquisar sessões|Localizar sessões)$', re.I)).first.click()
        page.get_by_role('option').filter(has_text=queue.base.SESSION_TITLES[fixture.SESSION]).first.click()
        expect(page).to_have_url(re.compile('/session/' + fixture.SESSION + '$'))
    # A draft editor can remain visible briefly while the session module loads.
    panel = 'new-session-composer' if case == 'draft' else 'session-chat-panel'
    expect(page.locator(f'[data-slot={panel}]').locator(queue.EDITOR)).to_be_visible()
    expect(page.locator(ui.MODEL)).to_contain_text('QA Atlas')
    if logo == PRIMARY:
        expect(page.locator('[data-slot=gambiarra-prompt-enhancer-toggle]:visible')).to_have_attribute('aria-pressed', 'false')
    for name in ('_assets/' + entry, logo, '_assets/cathorizon-effort.js', '_assets/' + row['route']):
        require(name in row['loaded'], 'Missing route asset ' + name)
    if case == 'compact':
        page.set_viewport_size(ui.SMALL)
    pop = show(page, row, key, keyboard=case == 'keyboard')
    slider, buttons = pop.get_by_role('slider'), pop.locator(CHOICE)
    if case == 'draft':
        page.keyboard.press('End')
        selected(page, row, key, 'ultra_max', 'Ultra Max · max')
        page.keyboard.press('Home')
        selected(page, row, key, 'default', 'Padrão')
        pop.get_by_role('button', name='Alto', exact=True).click()
        selected(page, row, key, 'high', 'Alto · high')
        close(page)
        page.keyboard.press('Control+Shift+d')
        show(page, row, key)
        selected(page, row, key, 'xhigh', 'Manual · xhigh')
        shot('cycle')
        close(page)
        require(not server.calls, 'Unexpected draft submission')
        return
    if case == 'keyboard':
        selected(page, row, key, 'default', 'Padrão')
        for command, choice, text in [('End', 'ultra_max', 'Ultra Max · max'),
                                      ('ArrowLeft', 'custom', 'Manual · custom'),
                                      ('ArrowDown', 'max', 'Manual · max'),
                                      ('ArrowLeft', 'xhigh', 'Manual · xhigh'),
                                      ('ArrowUp', 'max', 'Manual · max')]:
            page.keyboard.press(command)
            selected(page, row, key, choice, text)
        slider.hover()
        page.mouse.wheel(0, 100)
        selected(page, row, key, 'xhigh', 'Manual · xhigh')
        close(page)
        page.keyboard.press('Control+Shift+d')
        expect(page.locator(PILL + ':visible')).to_have_text('Manual · max')
        page.locator(PILL + ':visible').hover()
        page.mouse.wheel(0, 100)
        expect(page.locator(PILL + ':visible')).to_have_text('Manual · xhigh')
        show(page, row, key, keyboard=True)
        page.keyboard.press('Tab')
        expect(buttons.first).to_be_focused()
        page.keyboard.press('ArrowRight')
        expect(buttons.nth(1)).to_be_focused()
        page.keyboard.press('Home')
        expect(buttons.first).to_be_focused()
        page.keyboard.press('End')
        expect(buttons.last).to_be_focused()
        selected(page, row, key, 'xhigh', 'Manual · xhigh')
        page.keyboard.press('Enter')
        selected(page, row, key, 'ultra_max', 'Ultra Max · max')
        max_pair(pop, row, 'automatic')
        shot('automatic-max')
        page.keyboard.press('ArrowLeft')
        page.keyboard.press('ArrowLeft')
        page.keyboard.press('Space')
        selected(page, row, key, 'max', 'Manual · max')
        max_pair(pop, row, 'manual')
        shot('manual-max')
        close(page)
        return send(page, server, row, key, 'max')
    if case == 'compact':
        for i, name in enumerate(row['options'][key]):
            button = buttons.nth(i)
            button.scroll_into_view_if_needed()
            measure(button, row, name)
            button.click(trial=True)
        box = slider.bounding_box()
        left, y = box['x'] + 20, box['y'] + box['height'] / 2
        page.mouse.move(left, y)
        page.mouse.down()
        page.mouse.move(left + box['width'] - 40, y, steps=8)
        selected(page, row, key, 'default', 'Padrão')
        page.mouse.up()
        selected(page, row, key, 'ultra_max', 'Ultra Max · max')
        pop.locator('.gb-effort-info-btn').click()
        expect(pop.locator('.gb-effort-desc')).to_contain_text('automático')
        measure(pop, row, 'expanded', scrollable=True)
        measure(buttons.last, row, 'selected')
        max_pair(pop, row, 'compact')
        shot('help')
        close(page)
        measure(page.locator(PILL + ':visible'), row, 'closed')
        shot('closed')
        return send(page, server, row, key, 'max')
    selected(page, row, key, 'default', 'Padrão')
    pop.get_by_role('button', name='Ultra Max', exact=True).click()
    selected(page, row, key, 'ultra_max', 'Ultra Max · max')
    if case == 'manual':
        for level in ('max', 'xhigh'):
            pop.locator(f'button[data-ch-effort-level="{level}"]').click()
            selected(page, row, key, level, 'Manual · ' + level)
        shot('xhigh')
        close(page)
        switch(page, 'coral')
        show(page, row, 'coral')
        selected(page, row, 'coral', 'default', 'Padrão')
        close(page)
        switch(page, key)
        show(page, row, key)
        selected(page, row, key, 'xhigh', 'Manual · xhigh')
        close(page)
        page.reload(wait_until='load')
        show(page, row, key)
        selected(page, row, key, 'xhigh', 'Manual · xhigh')
        close(page)
        return send(page, server, row, key, 'xhigh')
    if case == 'automatic':
        shot('max')
    close(page)
    sequence = ('boreal', 'coral', 'atlas') if case == 'automatic' else ('delta' if case == 'disabled' else case,)
    for key in sequence:
        switch(page, key)
        show(page, row, key)
        selected(page, row, key, 'ultra_max', 'Ultra Max · ' + (MAXIMUM[key] or 'Padrão'))
        if key in ('empty', 'unranked'):
            expect(pop.locator('.ch-effort-notice')).to_contain_text(
                'não informa níveis' if key == 'empty' else 'Máximo desconhecido')
        if key != 'atlas':
            shot(key)
        if key == 'unranked':
            custom = ORDER[key][-1]
            pop.get_by_role('button', name=custom, exact=True).click()
            selected(page, row, key, custom, 'Manual · ' + custom)
            expect(pop.locator('.ch-effort-notice')).to_be_hidden()
            shot('custom')
            close(page)
            return send(page, server, row, key, custom)
        close(page)
    if case == 'automatic':
        page.reload(wait_until='load')
        show(page, row, key)
        selected(page, row, key, 'ultra_max', 'Ultra Max · max')
        close(page)
    send(page, server, row, key, MAXIMUM[key])


def run_case(browser, read, route, case, output):
    entry, logo = ROUTES[route]
    module = DRAFT_ROUTES[entry] if case == 'draft' else queue.ENTRIES[entry]
    row = dict(entry=entry, logo=logo, route=module, checks=[], options={}, geometry={}, errors=[], blocked=[])

    def asset(name):
        raw = read(name)
        if name == 'index.html':
            # Only change the selected entry attribute in the alternative route fixture.
            old = b'data-cathorizon-entry="/_assets/index-DwT3m3xH.js"'
            require(raw.count(old) == 1, 'Missing primary entry')
            raw = raw.replace(old, f'data-cathorizon-entry="/_assets/{entry}"'.encode())
            row['served_index_sha256'] = sha(raw)
        return raw

    if case == 'queue':
        # Reuse the full queue regressions, changing only the in-memory fixture identity.
        model = {**queue.MODEL, 'providerID': PROVIDER['id']}
        with patch.multiple(queue, PROVIDER=PROVIDER, MODEL=model):
            queue.edit_at_confirmation(browser, read, entry)
            queue.variant_only(browser, read, entry)
            queue.foreign_model(browser, read, entry, providerID='other-provider')
            queue.foreign_model(browser, read, entry, modelID='other-model')
            queue.reorder(browser, read, entry)
        row['model'] = model
        return dict(row, success=True, checks=['confirmation', 'variant-only', 'provider', 'model', 'reorder'])

    with fixture.chat.ui.Fixture() as s, browser.new_context(locale='pt-BR', viewport=fixture.chat.DESKTOP,
            service_workers='block', accept_downloads=False) as context:
        s.RequestHandlerClass = Handler
        s.origin = f'http://127.0.0.1:{s.server_port}/'
        s.asset, s.case, s.calls = asset, case, []
        s.rules, s.behavior = '', 'success'
        s.models = models()
        s.model = s.models[0]
        s.sessions[fixture.SESSION].update(agent='build', status='idle', model={
            'provider': PROVIDER, 'providerID': PROVIDER['id'], 'id': s.model['id']})
        s.studio_state['promptEnhancer'] = {'enabled': False}
        s.jb['enabled'] = False

        def guard(request):
            req = request.request
            if req.url.startswith(s.origin) and req.method in ('GET', 'POST'):
                return request.continue_()
            row['blocked'].append('non-fixture request or method')
            request.abort()

        context.route('**/*', guard)
        context.route_web_socket('**/*', lambda sock: (row['blocked'].append('socket'), sock.close()))
        page = context.new_page()
        page.set_default_timeout(7000)
        # Resource Timing can evict the route in the larger alternate bundle.
        # Record only the expected module paths, not request URLs or API data.
        watched = {s.origin + name: name for name in (
            '_assets/' + entry, logo, '_assets/cathorizon-effort.js', '_assets/' + module)}
        row['loaded'] = []

        def loaded(response):
            name = watched.get(response.url)
            if name and response.ok and name not in row['loaded']:
                row['loaded'].append(name)

        page.on('response', loaded)
        page.on('pageerror', lambda err: row['errors'].append(str(err)[:400]))
        page.on('console', lambda msg: row['errors'].append(msg.text[:400]) if msg.type == 'error' else None)

        def shot(stage):
            page.screenshot(path=output / f'{route}-{case}-{stage}.png', animations='disabled')

        worker = threading.Thread(target=s.serve_forever, args=(.05,), daemon=True)
        worker.start()
        try:
            exercise(page, s, row, shot, entry, logo)
        except Exception as exc:
            row['errors'].append(f'{type(exc).__name__}: {str(exc)[:900]}')
            shot('failure')
        finally:
            page.close()
            s.shutdown()
            worker.join()
        row.update(unhandled=s.unhandled, recorded_posts=len(s.calls))
        if len(s.calls) != (0 if case == 'draft' else 2) and not row['errors']:
            row['errors'].append('Unexpected submission count')
    row['success'] = not (row['errors'] or row['blocked'] or row['unhandled'])
    return row


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('--engine', type=Path)
    parser.add_argument('--engine-sha256')
    parser.add_argument('--compiled-inputs', type=Path)
    parser.add_argument('--compiled-inputs-sha256')
    parser.add_argument('--case', action='append', choices=CASES)
    parser.add_argument('--preview-primary', action='store_true', help='Source only: preview the pending primary.diff in memory')
    parser.set_defaults(version=VERSION, assets=fixture.chat.ui.base.ASSETS)
    args = parser.parse_args()
    pins = (args.engine, args.engine_sha256, args.compiled_inputs, args.compiled_inputs_sha256)
    if any(p is not None for p in pins) and not (all(pins) and all(re.fullmatch('[a-fA-F0-9]{64}', p) for p in pins[1::2])):
        parser.error('Supply the engine, compiled inputs and both full SHA-256 hashes together')
    if args.engine and args.preview_primary:
        parser.error('Compiled assets must never be patched')
    backend = 'engine' if args.engine else 'source-preview' if args.preview_primary else 'source'
    now = datetime.now(timezone.utc)
    output = OUTPUT / f'{backend}-{now:%Y%m%d-%H%M%S-%f}'
    require(output.resolve() == output, 'Linked QA output refused')
    output.mkdir(parents=True, exist_ok=False)
    print('Private evidence:', output, flush=True)
    cases = tuple(dict.fromkeys(args.case or CASES))
    report = dict(private=True, version=VERSION, utc=now.isoformat(), backend=backend, cases={}, assets={},
                  synthetic_provider=PROVIDER['id'],
                  scope='V5 static assets and synthetic API. Alternate entry selected in memory. No user profile or remote provider.',
                  harness_sha256=sha(Path(__file__).read_bytes()), success=False)
    cache, lock = {}, threading.Lock()
    try:
        with asset_reader(args, output, report) as read, sync_playwright() as pw:
            def asset(name):
                with lock:
                    if name not in cache:
                        raw = read(name)
                        report['assets'][name] = sha(raw)
                        cache[name] = preview(raw, report) if name == PRIMARY and args.preview_primary else raw
                    return cache[name]

            with pw.chromium.launch(args=['--disable-background-networking', '--disable-sync', '--no-proxy-server',
                                          '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']) as browser:
                report['chromium'] = browser.version
                for route in ROUTES:
                    for case in cases:
                        try:
                            row = run_case(browser, asset, route, case, output)
                        except Exception as exc:
                            row = dict(success=False, errors=[f'{type(exc).__name__}: {str(exc)[:900]}'])
                        report['cases'][f'{route}-{case}'] = row
                        print(route, case, 'PASS' if row['success'] else 'FAIL', json.dumps(row['errors']),
                              row.get('blocked'), row.get('unhandled'), flush=True)
            for entry, logo in ROUTES.values():
                paths = ['index.html', '_assets/' + entry, logo, '_assets/cathorizon-effort.js', '_assets/cathorizon-studio.css']
                if 'draft' in cases:
                    paths.append('_assets/' + DRAFT_ROUTES[entry])
                if any(case != 'draft' for case in cases):
                    paths.append('_assets/' + queue.ENTRIES[entry])
                for name in paths:
                    require(name in cache, 'Missing V5 asset: ' + name)
            if not args.engine:
                report['changed_assets'] = [name for name, digest in report['assets'].items() if sha(read(name)) != digest]
                require(not report['changed_assets'], 'Source assets changed during the run')
        report['passed'] = sum(row['success'] for row in report['cases'].values())
        report['success'] = report['passed'] == len(ROUTES) * len(cases)
    except Exception as exc:
        report['error'] = f'{type(exc).__name__}: {str(exc)[:900]}'
        raise
    finally:
        report['screenshots'] = {p.name: sha(p.read_bytes()) for p in sorted(output.glob('*.png'))}
        (output / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f"{report['passed']}/{len(report['cases'])} cases, {len(cache)} assets, {len(report['screenshots'])} screenshots")
    return int(not report['success'])


if __name__ == '__main__':
    raise SystemExit(main())
