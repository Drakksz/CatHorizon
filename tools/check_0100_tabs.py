#!/usr/bin/env python3
"""Test desktop V5 across disposable loopback origins without a real user profile."""
import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import threading
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from check_0100_ui import Handler, VERSION, asset_reader, fixture, require, model

base = fixture.chat.ui.base
SESSION, OTHER = fixture.SESSION, fixture.chat.SESSION
EDITOR = '[data-component=composer-editor]:visible'
TABS = 'opencode.window.gambiarra-v5-main.dat:tabs'
TEXT = 'Texto não enviado: árvores e gatos.'
FOLLOWUP = 'Ainda em edição. ' * 1100 + 'Último caractere: ç'
ITEM = '[data-titlebar-tab]:visible'


@contextmanager
def origin(browser, asset, state):
    class Api(Handler):
        def do_GET(self):
            if urlsplit(self.path).path == '/_larpcode/ui-state':
                return self.reply({'ok': True, 'state': state['preferences']})
            return super().do_GET()

        def do_POST(self):
            if urlsplit(self.path).path == '/_larpcode/ui-state':
                body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
                state['preferences'].update(body['state'])
                return self.reply({'ok': True})
            return super().do_POST()

    with fixture.chat.ui.Fixture() as s, browser.new_context(locale='pt-BR', service_workers='block') as context:
        s.RequestHandlerClass = Api
        s.origin = f'http://127.0.0.1:{s.server_port}/'
        s.asset, s.case, s.calls, s.rules, s.behavior = asset, 'tabs', [], '', 'success'
        s.model = model('atlas')
        s.models = [s.model]
        for key in (SESSION, OTHER):
            s.sessions[key].update(agent='build', status='idle', model={
                'provider': fixture.chat.PROVIDER, 'providerID': fixture.chat.PROVIDER['id'], 'id': s.model['id']})
        s.studio_state['promptEnhancer'] = {'enabled': False}
        s.jb['enabled'] = False
        errors = []
        def guard(route):
            if route.request.url.startswith(s.origin) and route.request.method in ('GET', 'POST'):
                return route.continue_()
            errors.append('request outside fixture')
            route.abort()
        context.route('**/*', guard)
        context.route_web_socket('**/*', lambda sock: (errors.append('socket'), sock.close()))
        worker = threading.Thread(target=s.serve_forever, args=(.05,), daemon=True)
        worker.start()
        try:
            page = context.new_page()
            page.set_default_timeout(7000)
            page.on('pageerror', lambda error: errors.append(str(error)[:300]))
            page.on('console', lambda msg: errors.append(msg.text[:300]) if msg.type == 'error' else None)
            def save(data):
                if state.get('reject'):
                    return {'ok': False}
                state['saved'] = data
                return {'ok': True}
            page.expose_function('getFixture', lambda: state.get('saved'))
            page.expose_function('saveFixture', save)
            page.add_init_script('''window.__CATHORIZON_NATIVE__ = window.__GAMBIARRA_RUST__ = {
                version:'0.10.0', workspaceGet:()=>window.getFixture(),
                workspaceSet:s=>window.saveFixture(JSON.parse(JSON.stringify(s)))
            };''')
            page.goto(s.origin)
            yield page
            require(not errors and not s.calls and not s.unhandled, str([errors, len(s.calls), s.unhandled]))
        except Exception:
            print('UI errors:', errors[:4], 'unhandled:', s.unhandled[:4])
            if not page.is_closed() and page.url.startswith(s.origin):
                print('Tabs:', page.evaluate('k => JSON.parse(localStorage.getItem(k))?.map(x => x.type)', TABS))
            raise
        finally:
            s.shutdown()
            worker.join()


def flush(page, ok=True):
    require(page.evaluate('window.__CATHORIZON_FLUSH_UI__()') is ok, 'Unexpected flush result')


def exercise(browser, asset, output):
    state = {'preferences': {}}
    with origin(browser, asset, state) as p:
        first = urlsplit(p.url).port
        p.get_by_role('button', name='Nova sessão', exact=True).first.click()
        editor = p.locator(EDITOR)
        editor.fill(TEXT)
        for key in (SESSION, OTHER):
            base.open_session(p, key)
        expect(p.locator(ITEM)).to_have_count(3)
        p.locator(ITEM).nth(1).click()
        expect(p).to_have_url(re.compile('/session/' + SESSION + '$'))
        p.evaluate("localStorage.setItem('unrelated','fixture-only')")
        p.locator('.gb-effort-pill:visible').click()
        p.locator('.gb-effort-popover').get_by_role('button', name='Ultra Max', exact=True).click()
        p.keyboard.press('Escape')
        editor.fill(FOLLOWUP)
        flush(p)  # Before the normal debounce, including content-addressed text chunks.
        saved = state['saved']
        require(saved['active'] == 1 and saved['blobs'] and len(saved['tabs']) == 3, 'Missing session, tabs or long text')
        require('fixture-only' not in json.dumps(saved) and '127.0.0.1:' not in json.dumps(saved), 'Unscoped desktop entry')
        require(TEXT not in json.dumps(state['preferences'], ensure_ascii=False), 'Private draft sent to the HTTP API')
        require(state['preferences'].get('gambiarra:effort-tier') == 'ultra_max', 'Effort not committed on exit')
        draft = saved['tabs'][0]['draftID']
    with origin(browser, asset, state) as p:
        require(first != urlsplit(p.url).port, 'Second port must differ')
        expect(p).to_have_url(re.compile('/session/' + SESSION + '$'))
        expect(p.locator(ITEM)).to_have_count(3)
        expect(p.locator(EDITOR)).to_have_text(FOLLOWUP)
        expect(p.locator('.gb-effort-pill:visible')).to_contain_text('Ultra Max')
        require(p.evaluate('''k => JSON.parse(localStorage[k]).every(t=>t.server===location.origin)''', TABS), 'Stale tab origin')
        p.screenshot(path=output / 'session.png')
        p.locator('.gb-effort-pill:visible').click()
        p.locator('button[data-ch-effort-level="medium"]').click()
        expect(p.locator('.gb-effort-pill:visible')).to_contain_text('medium')
        p.keyboard.press('Escape')
        p.locator(ITEM).first.click()
        expect(p).to_have_url(re.compile('draftId=' + draft + '$'))
        expect(p.locator(EDITOR)).to_have_text(TEXT)
        p.screenshot(path=output / 'draft.png')
        state['reject'] = True
        p.locator(EDITOR).fill(TEXT + ' novo')
        flush(p, False)
        state['reject'] = False
        flush(p)
        require(state['saved']['active'] == 0, 'Active draft was not saved')
    with origin(browser, asset, state) as p:
        expect(p).to_have_url(re.compile('draftId=' + draft + '$'))
        expect(p.locator(EDITOR)).to_have_text(TEXT + ' novo')
        tabs = p.locator(ITEM)
        expect(tabs).to_have_count(3)
        tabs.nth(1).click()
        expect(p).to_have_url(re.compile('/session/' + SESSION + '$'))
        expect(p.locator('.gb-effort-pill:visible')).to_contain_text('medium')
        tabs.first.click()
        expect(p.locator(EDITOR)).to_have_text(TEXT + ' novo')
        for count in (2, 1):
            tabs.last.hover()
            tabs.last.locator('[data-slot=tab-close] button').click()
            expect(tabs).to_have_count(count)
        p.locator(EDITOR).fill('')
        tabs.first.hover()
        tabs.first.locator('[data-slot=tab-close] button').click()
        expect(tabs).to_have_count(0)
        flush(p)
        require(not any(state['saved'][k] for k in ('tabs', 'documents', 'blobs')), 'Closed tabs or text resurrected')
    with origin(browser, asset, state) as p:
        expect(p.get_by_role('button', name='Nova sessão', exact=True).first).to_be_visible()
        expect(p.locator(ITEM)).to_have_count(0)
        p.get_by_role('button', name='Abrir CatHorizon Studio', exact=True).click()
        p.get_by_role('tab', name='Uso & Handoff', exact=True).click()
        p.get_by_role('button', name='Reabrir guia', exact=True).click()
        p.get_by_role('button', name='Começar guia', exact=True).click()
        expect(p.locator('.ch-onboarding-tour')).to_be_visible()
        p.keyboard.press('Escape')
        expect(p.locator('.ch-onboarding-tour')).to_be_hidden()


def open_preview(page, session):
    project = page.locator('button[aria-expanded]:not([data-slot=session-location-trigger])'
                           ':not([data-component=home-session-row])').filter(has_text=fixture.chat.ui.NAME).first
    if project.get_attribute('aria-expanded') != 'true':
        project.click()
    page.locator('button[data-titlebar-tab-action]').filter(has_text=base.SESSION_TITLES[session]).first.click()
    expect(page.locator('[data-slot=composer-usage]')).to_have_attribute('data-session-id', session)


def preview_and_reuse(browser, asset, output):
    """Return to the actual first origin with its previous localStorage and IndexedDB."""
    state = {'preferences': {}}
    pill = '.gb-effort-pill:visible'
    tier = 'gambiarra:effort-tier'
    with origin(browser, asset, state) as first:
        home = first.url
        first.evaluate('''() => localStorage.setItem('settings.v3', JSON.stringify({
            general:{sidebarOrganize:'projects'}, appearance:{tabLayout:'vertical'}
        }))''')
        first.reload()
        first.get_by_role('button', name='Nova sessão', exact=True).first.click()
        first.locator(EDITOR).fill('Aba mantida')
        base.open_session(first, OTHER)
        first.locator(pill).click()
        first.locator('.gb-effort-popover').get_by_role('button', name='Ultra Max', exact=True).click()
        first.keyboard.press('Escape')
        flush(first)
        open_preview(first, SESSION)
        first.locator(EDITOR).fill(TEXT)
        flush(first)
        require(first.evaluate('([k,id])=>JSON.parse(localStorage[k]).every(t=>t.sessionId!==id)', [TABS, SESSION]),
                'Project action did not leave a transient preview')
        tabs = state['saved']['tabs']
        require([tab.get('sessionId') for tab in tabs] == [None, OTHER, SESSION] and state['saved']['active'] == 2,
                'Active preview missing or duplicated in native snapshot')
        first.screenshot(path=output / 'preview.png')
        first.goto('about:blank')
        with origin(browser, asset, state) as second:
            require(urlsplit(home).port != urlsplit(second.url).port, 'Preview did not change ports')
            expect(second).to_have_url(re.compile('/session/' + SESSION + '$'))
            expect(second.locator(EDITOR)).to_have_text(TEXT)
            expect(second.locator(pill)).to_contain_text('Ultra Max')
            second.locator(pill).click()
            second.locator('button[data-ch-effort-level="medium"]').click()
            second.keyboard.press('Escape')
            second.locator(EDITOR).fill(TEXT + ' B')
            flush(second)
            require(state['preferences'][tier] == 'default', 'Manual mode not saved in B')
            second.goto('about:blank')
        first.goto(home)
        expect(first).to_have_url(re.compile(re.escape(home) + 'server/[^/]+/session/' + SESSION + '$'))
        expect(first.locator(EDITOR)).to_have_text(TEXT + ' B')
        expect(first.locator(pill)).to_contain_text('medium')
        flush(first)
        require(state['preferences'][tier] == 'default', 'Stale A preference replaced the newer selection')
        first.screenshot(path=output / 'reused.png')


def missing_selection(browser, asset):
    """An unpinned session in A can be reopened in B without a session override."""
    state = {'preferences': {}}
    pill = '.gb-effort-pill:visible'
    tier = 'gambiarra:effort-tier'
    with origin(browser, asset, state) as first:
        home = first.url
        for session, level in ((OTHER, 'low'), (SESSION, 'medium')):
            base.open_session(first, session)
            first.locator(pill).click()
            first.locator(f'button[data-ch-effort-level="{level}"]').click()
            first.keyboard.press('Escape')
            expect(first.locator(pill)).to_contain_text(level)
        flush(first)
        saved = state['saved']
        key = saved['choices'][0][0]
        choices = {s: value for k, s, value in saved['choices'] if k == key}
        require({s: v['choice']['variant']['value'] for s, v in choices.items()} == {OTHER: 'low', SESSION: 'medium'},
                'A did not persist both session overrides')
        for count in (1, 0):
            first.keyboard.press('Control+w')
            expect(first.locator(ITEM)).to_have_count(count)
        flush(first)
        require(not state['saved']['tabs'] and not state['saved']['choices'], 'A did not close both tabs')
        # Seed only a different server's local store, using V5's actual scope calculation.
        remote, raw = first.evaluate('''async ([key, directory]) => {
            const {o: keys} = await import('/_assets/language-BrHO2Rsk.js');
            const other = keys.serverWorkspace('fixture-remote', directory, 'model-selection');
            const remote = `${other.storage}:${other.key}`, raw = localStorage.getItem(key);
            localStorage.setItem(remote, raw);
            return [remote, raw];
        }''', [key, saved['info'][saved['active']]['directory']])
        require(remote != key and json.loads(raw)['session'] == choices, 'Missing stale or unrelated local choices')
        first.goto('about:blank')
        with origin(browser, asset, state) as second:
            require(urlsplit(home).port != urlsplit(second.url).port, 'Selection test did not change ports')
            # Choose the profile tier on a draft, not an explicit override on SESSION.
            second.get_by_role('button', name='Nova sessão', exact=True).first.click()
            second.locator(pill).click()
            second.locator('.gb-effort-popover').get_by_role('button', name='Alto', exact=True).click()
            second.keyboard.press('Escape')
            base.open_session(second, SESSION)
            expect(second.locator(pill)).to_have_text('Alto · high')
            flush(second)
            latest = state['saved']
            require(state['preferences'][tier] == 'high' and latest['choices'] == [] and
                    latest['tabs'][latest['active']]['sessionId'] == SESSION and latest['info'][latest['active']]['directory'],
                    'B did not save the active session with inherited high')
            second.goto('about:blank')
        first.goto(home)
        expect(first.locator('[data-slot=composer-usage]')).to_have_attribute('data-session-id', SESSION)
        expect(first.locator(pill)).to_have_text('Alto · high')
        flush(first)
        local, foreign = first.evaluate('keys => keys.map(k => localStorage.getItem(k))', [key, remote])
        require(json.loads(local)['session'] == {OTHER: choices[OTHER]} and foreign == raw,
                'Recovery did not clear exactly the reopened local session')
        require(state['saved']['choices'] == [] and state['preferences'][tier] == 'high', 'A revived an old override')


def isolated_preview(browser, asset):
    """A project can have a live preview before V5 has ever written pinned tabs."""
    state = {'preferences': {}}
    with origin(browser, asset, state) as page:
        home = page.url
        expect(page.locator('[data-component=home-session-row]').first).to_be_visible()
        page.evaluate('''() => {
            localStorage.setItem('settings.v3', JSON.stringify({
                general:{sidebarOrganize:'projects'}, appearance:{tabLayout:'vertical'}
            }));
            localStorage.setItem('opencode.global.dat:server', JSON.stringify({usedProjectIDs:{local:['global']}}));
        }''')
        page.reload()
        open_preview(page, OTHER)
        editor = page.locator(EDITOR)
        editor.fill('First preview')
        flush(page)
        require(state['saved']['tabs'] == [{'type': 'session', 'sessionId': OTHER}] and state['saved']['active'] == 0
                and page.evaluate('k => localStorage.getItem(k) === null', TABS), 'Missing initial preview-only save')

        # Hold one debounced acknowledgement at the existing mock bridge, not a guessed timer delay.
        page.evaluate('''() => {
            const bridge = window.__CATHORIZON_NATIVE__, save = bridge.workspaceSet;
            bridge.workspaceSet = async snapshot => {
                bridge.workspaceSet = save;
                const reply = await save(snapshot);
                await new Promise(resolve => window.resumeSave = resolve);
                return reply;
            };
        }''')
        editor.fill('Debounced preview')
        page.wait_for_function('() => typeof window.resumeSave === "function"')
        require(any('Debounced preview' in raw for _, raw in state['saved']['documents']), 'Wrong write in flight')
        open_preview(page, SESSION)
        editor.fill(TEXT)
        results = page.evaluate('''() => {
            const flush = window.__CATHORIZON_FLUSH_UI__;
            const pending = Promise.all([flush(), flush()]);
            window.resumeSave();
            return pending;
        }''')
        require(results == [True, True], 'Concurrent preview flush failed')
        saved = state['saved']
        require(page.evaluate('k => localStorage.getItem(k) === null', TABS) and saved['active'] == 0 and
                saved['tabs'] == [{'type': 'session', 'sessionId': SESSION}] and saved['info'][0]['directory'],
                'Preview replacement lost the active session or created pinned tabs')
        require(len(saved['documents']) == 1 and TEXT in saved['documents'][0][1], 'Stale preview document')
        with origin(browser, asset, state.copy()) as reopened:
            expect(reopened).to_have_url(re.compile('/session/' + SESSION + '$'))
            expect(reopened.locator(EDITOR)).to_have_text(TEXT)
            expect(reopened.locator(ITEM)).to_have_count(1)

        page.keyboard.press('Control+w')
        expect(page).to_have_url(home)
        flush(page)
        require(page.evaluate('k => localStorage.getItem(k) === null', TABS) and state['saved']['active'] == -1 and
                not any(state['saved'][k] for k in ('tabs', 'documents', 'blobs', 'choices')),
                'Closed preview would be restored on the next launch')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path)
    parser.add_argument('--engine-sha256')
    parser.add_argument('--compiled-inputs', type=Path)
    parser.add_argument('--compiled-inputs-sha256')
    parser.set_defaults(version=VERSION, assets=base.ASSETS)
    args = parser.parse_args()
    pins = args.engine, args.engine_sha256, args.compiled_inputs, args.compiled_inputs_sha256
    if any(pins) and not (all(pins) and all(re.fullmatch('[0-9a-fA-F]{64}', x) for x in pins[1::2])):
        parser.error('Pass the engine and manifest paths with both SHA-256 values')
    output = fixture.ROOT / 'analysis/qa-0100-tabs' / datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-%f')
    output.mkdir(parents=True, exist_ok=False)
    print('Private:', output)
    report = {'version': VERSION, 'assets': {}, 'api': 'loopback fixture', 'native': 'mock', 'private': True,
              'harness_sha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}
    cache, lock = {}, threading.Lock()
    with asset_reader(args, output, report) as read, sync_playwright() as pw:
        def asset(name):
            with lock:
                if name not in cache:
                    cache[name] = read(name)
                    report['assets'][name] = hashlib.sha256(cache[name]).hexdigest()
                return cache[name]
        with pw.chromium.launch(args=['--disable-background-networking', '--no-proxy-server']) as browser:
            exercise(browser, asset, output)
            preview_and_reuse(browser, asset, output)
            missing_selection(browser, asset)
            isolated_preview(browser, asset)
            report.update(chromium=browser.version, cases=['four_fresh_contexts', 'preview_and_origin_reuse',
                                                           'missing_selection', 'isolated_preview'])
        if not args.engine:
            require(all(read(name) == data for name, data in cache.items()), 'Assets changed during test')
    report['success'] = True
    (output / 'report.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    print('PASS: four fresh contexts; A/B/A explicit and inherited effort; pinned and isolated project previews')


if __name__ == '__main__':
    main()
