#!/usr/bin/env python3
"""Desktop tabs with existing conversations, disposable origins and a mock workspace bridge.

Use --legacy-assets PATH to also create real v1 snapshots with read-only 0.10.0
web assets (verified against its build manifest). The optional --engine and
manifest pins apply to 0.10.1 static assets only. No model or installed profile.
"""
import argparse
from contextlib import contextmanager, nullcontext
from datetime import datetime, timedelta, timezone
import hashlib
import json
from pathlib import Path
import re
import threading
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

from check_0100_tabs import (EDITOR, ITEM, OTHER, SESSION, TABS, TEXT, Handler,
                             asset_reader, base, fixture, flush, model, open_preview, require)

VERSION = '0.10.1'
THIRD = base.OTHER_SESSION_ID
CHATS = (SESSION, OTHER, THIRD)
HISTORY = {sid: f'Pedido anterior da conversa {i}.' for i, sid in enumerate(CHATS, 1)}
REPLY = {sid: f'Resposta já concluída {i}.' for i, sid in enumerate(CHATS, 1)}
FOLLOWUP = 'Atualização ainda em edição.'
OFFER = '[data-component=workspace-recovery]'
HOME = '[data-slot=home-sessions-list] [data-component=home-session-row]'
LOOKUP = '/api/session/' + SESSION


def sha(data):
    return hashlib.sha256(data).hexdigest()


def previous_assets(root, report):
    root = root.resolve(strict=True)
    raw = (fixture.ROOT / 'analysis/release-0.10.0-engine-inputs.json').read_bytes()
    manifest = json.loads(raw)
    require(manifest['version'] == '0.10.0', 'Unexpected baseline version')
    pins = {item['path']: item for item in manifest['web_inputs']}
    report['legacy'] = {'manifest_sha256': sha(raw), 'assets': {}}

    def read(name):
        pin = pins['packages/v5-web/assets/' + name]
        asset = (root / name).resolve(strict=True)
        require(asset.is_relative_to(root), 'Not a baseline asset')
        data = asset.read_bytes()
        require(len(data) == pin['bytes'] and sha(data) == pin['sha256'], '0.10.0 asset mismatch: ' + name)
        report['legacy']['assets'][name] = pin['sha256']
        return data

    return read


class Lookup:
    """Hold metadata only. Listing sessions must not warm the missing cache entry."""
    def __init__(self, status):
        self.status = status
        self.release = threading.Event()
        self.responses = []

    @staticmethod
    def matches(request):
        return request.method == 'GET' and urlsplit(request.url).path == LOOKUP

    def resume(self, page):
        require(not self.responses, 'Expected a pending metadata query')
        with page.expect_response(lambda r: self.matches(r.request) and r.status == self.status):
            self.release.set()


class ConversationApi(Handler):
    def do_GET(self):
        path = urlsplit(self.path).path
        s = self.server
        if path == '/_larpcode/ui-state':
            return self.reply({'ok': True, 'state': s.profile['preferences']})
        if path == '/new-session':
            self.path = '/'
        if s.lookup and path == '/api/session':
            parent = parse_qs(urlsplit(self.path).query).get('parentID', ['null'])[0]
            rows = [row for sid, row in s.sessions.items() if sid != SESSION and
                    row.get('parentID', 'null') == parent and not row['time'].get('archived')]
            return self.reply({'data': rows, 'cursor': {}})
        if s.lookup and path == LOOKUP:
            if not s.lookup.release.wait(20):
                s.unhandled.append(('TIMEOUT', path))
                return self.reply({}, 408)
            try:
                if s.lookup.status == 404:
                    return self.reply({'_tag': 'SessionNotFoundError', 'sessionID': SESSION,
                                       'message': 'Session not found: ' + SESSION}, 404)
                if s.lookup.status == 503:
                    return self.reply({'_tag': 'UnknownError', 'message': 'Fixture temporarily unavailable'}, 503)
                return self.reply({'data': self._session(SESSION)})
            except ConnectionError:
                # Navigation may abort the route's request; the tab prefetch is independent.
                return
        match = re.fullmatch('/api/session/([^/]+)/message', path)
        if match and match[1] in CHATS:
            sid = match[1]
            messages = [dict(id='msg_user_' + sid, type='user', text=HISTORY[sid], time={'created': 1765620000000}),
                        dict(id='msg_reply_' + sid, type='assistant', agent='build', model=s.model,
                             time={'created': 1765620001000, 'completed': 1765620002000},
                             content=[dict(type='text', text=REPLY[sid])])]
            return self.reply({'data': messages[::-1], 'cursor': {}})
        return super().do_GET()

    def do_POST(self):
        path = urlsplit(self.path).path
        if path == '/_larpcode/ui-state':
            body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            self.server.profile['preferences'].update(body['state'])
            return self.reply({'ok': True})
        if path.startswith('/api/') and not (path in ('/api/rpc/opencode.goal/get', '/api/worktree/refresh') or
                                               re.fullmatch('/api/session/ses_[a-zA-Z0-9_-]+/view', path)):
            self.server.calls.append(path)
            return self.reply({}, 405)
        return super().do_POST()


@contextmanager
def launch(browser, read, profile, *, legacy=False, projects=False, init='', lookup=None):
    with fixture.chat.ui.Fixture() as s, browser.new_context(locale='pt-BR', service_workers='block') as context:
        s.RequestHandlerClass = ConversationApi
        s.origin = f'http://127.0.0.1:{s.server_port}/'
        s.asset, s.case, s.calls, s.rules, s.behavior = read, 'tabs', [], '', 'success'
        s.profile = profile
        s.lookup = lookup
        profile.setdefault('preferences', {})
        require(s.server_port != profile.get('port'), 'Consecutive launches must use different ports')
        profile['port'] = s.server_port
        s.model = model('atlas')
        s.models = [s.model]
        s.jb['enabled'] = False
        now = datetime.now(timezone.utc)
        for i, sid in enumerate(CHATS):
            row = s.sessions[sid]
            row.update(agent='build', status='idle', outcome='succeeded', model={
                'provider': fixture.chat.PROVIDER, 'providerID': fixture.chat.PROVIDER['id'], 'id': s.model['id']})
            row['time'].update(viewed=base.iso_ms(now - timedelta(seconds=i)),
                               updated=base.iso_ms(now - timedelta(seconds=3-i)))
        s.sessions[base.UNKNOWN_SESSION_ID]['parentID'] = SESSION
        s.sessions[base.SLOW_SESSION_ID]['time']['archived'] = base.iso_ms(now)
        del s.sessions[base.RECOVERY_SESSION_ID]
        errors = []

        def guard(route):
            if route.request.url.startswith(s.origin) and route.request.method in ('GET', 'POST'):
                return route.continue_()
            errors.append('Request outside fixture')
            route.abort()

        def save(value):
            profile['saved'] = value
            profile['writes'] = profile.get('writes', 0) + 1
            return {'ok': True}

        def console(message):
            if message.type != 'error':
                return
            if (lookup and lookup.status in (404, 503) and urlsplit(message.location['url']).path == LOOKUP
                    and message.text.startswith('Failed to load resource:') and str(lookup.status) in message.text):
                return
            errors.append(message.text[:250])

        context.route('**/*', guard)
        context.route_web_socket('**/*', lambda sock: (errors.append('WebSocket'), sock.close()))
        page = context.new_page()
        page.set_default_timeout(8000)
        page.on('pageerror', lambda error: errors.append(str(error)[:250]))
        page.on('console', console)
        if lookup:
            page.on('response', lambda r: lookup.responses.append(r.status) if lookup.matches(r.request) else None)
        page.expose_function('getFixture', lambda: profile.get('saved'))
        page.expose_function('saveFixture', save)
        version = '0.10.0' if legacy else VERSION
        if projects:
            init += '''localStorage.setItem('settings.v3', JSON.stringify({
                general:{sidebarOrganize:'projects'}, appearance:{tabLayout:'vertical'}
            }));localStorage.setItem('opencode.global.dat:server', JSON.stringify({usedProjectIDs:{local:['global']}}));'''
        page.add_init_script('''if (window.top === window && location.origin + '/' === %s) {
            window.__CATHORIZON_NATIVE__ = window.__GAMBIARRA_RUST__ = {
                version: %s, workspaceGet:()=>window.getFixture(),
                workspaceSet:s=>window.saveFixture(JSON.parse(JSON.stringify(s))),
                quit:async()=>await window.__CATHORIZON_FLUSH_UI__?.()
            };
            %s
        }''' % (json.dumps(s.origin), json.dumps(version), init))
        worker = threading.Thread(target=s.serve_forever, args=(.05,), daemon=True)
        worker.start()
        try:
            with page.expect_request(lookup.matches) if lookup else nullcontext():
                page.goto(s.origin)
            yield page
            if lookup:
                require(lookup.responses and set(lookup.responses) == {lookup.status}, 'Expected lookup status missing')
            page.goto('about:blank')
            require(not errors and not s.calls and not s.unhandled, str([errors, s.calls, s.unhandled]))
            snapshot = json.dumps(profile.get('saved'), ensure_ascii=False)
            prefs = json.dumps(profile['preferences'], ensure_ascii=False)
            require(all(text not in snapshot for text in [*HISTORY.values(), *REPLY.values(), '127.0.0.1:']),
                    'Snapshot contains application history or a server address')
            require(all(text not in prefs for text in [TEXT, FOLLOWUP, *CHATS]), 'Workspace leaked to HTTP preferences')
        except Exception:
            print('Errors:', errors[:4], 'unexpected requests:', s.calls[:3], s.unhandled[:3])
            raise
        finally:
            if lookup:
                lookup.release.set()
            s.shutdown()
            worker.join()


def displayed(page, sid, draft):
    expect(page).to_have_url(re.compile('/session/' + re.escape(sid) + '$'))
    expect(page.locator('[data-slot=composer-usage]')).to_have_attribute('data-session-id', sid)
    expect(page.get_by_text(HISTORY[sid], exact=True).first).to_be_visible()
    expect(page.get_by_text(REPLY[sid], exact=True).first).to_be_visible()
    expect(page.locator(EDITOR)).to_have_text(draft)


def check_tabs(profile, ids, active):
    saved = profile['saved']
    require(saved['version'] == 1 and [tab.get('sessionId') for tab in saved['tabs']] == ids and
            saved['active'] == active, 'Unexpected tab order or active index')


def conversations(browser, read, output, old):
    profile = {}
    with launch(browser, old or read, profile, legacy=bool(old)) as page:
        page.get_by_role('button', name='Nova sessão', exact=True).first.click()
        page.locator(EDITOR).fill(TEXT)
        for sid in (THIRD, SESSION, OTHER):
            base.open_session(page, sid)
            displayed(page, sid, '')
        page.locator(EDITOR).fill(FOLLOWUP)
        page.locator(ITEM).nth(1).click()
        displayed(page, THIRD, '')
        page.locator(EDITOR).fill('Rascunho na primeira conversa.')
        flush(page)
        check_tabs(profile, [None, THIRD, SESSION, OTHER], 1)
        require(len(profile['saved']['documents']) >= 3, 'Missing background composer')
        page.screenshot(path=output / 'conversations-before.png')
    with launch(browser, read, profile) as page:
        displayed(page, THIRD, 'Rascunho na primeira conversa.')
        tabs = page.locator(ITEM)
        expect(tabs).to_have_count(4)
        for i, sid in enumerate((THIRD, SESSION, OTHER), 1):
            expect(tabs.nth(i)).to_contain_text(base.SESSION_TITLES[sid])
        require(page.evaluate('k => JSON.parse(localStorage[k]).every(t=>t.server===location.origin)', TABS),
                'Reopened tab points to an old origin')
        page.screenshot(path=output / 'conversations-after.png')
        tabs.first.click()
        expect(page.locator(EDITOR)).to_have_text(TEXT)
        tabs.last.click()
        displayed(page, OTHER, FOLLOWUP)
        page.keyboard.press('Control+w')
        expect(tabs).to_have_count(3)
        displayed(page, SESSION, '')
        flush(page)
        check_tabs(profile, [None, THIRD, SESSION], 2)
        require(FOLLOWUP not in json.dumps(profile['saved'], ensure_ascii=False), 'Closed editor retained')
    with launch(browser, read, profile) as page:
        displayed(page, SESSION, '')
        expect(page.locator(ITEM)).to_have_count(3)
        expect(page.locator(ITEM).filter(has_text=base.SESSION_TITLES[OTHER])).to_have_count(0)


def preview_home(browser, read, output, legacy=False):
    profile = {}
    with launch(browser, read, profile, legacy=legacy, projects=True) as page:
        expect(page.locator(HOME).first).to_be_visible()
        open_preview(page, SESSION)
        displayed(page, SESSION, '')
        page.locator(EDITOR).fill(TEXT)
        flush(page)
        check_tabs(profile, [SESSION], 0)
        home = page.get_by_role('button', name='Início', exact=True).first
        home.click()
        expect(page.locator(HOME).first).to_be_visible()
        flush(page)
        page.screenshot(path=output / ('legacy-home.png' if legacy else 'preview-home.png'))
        check_tabs(profile, [] if legacy else [SESSION], -1 if legacy else 0)
        home.click()
        displayed(page, SESSION, TEXT)  # Still open in memory even on the affected version.
        home.click()
        expect(page.locator(HOME).first).to_be_visible()
        flush(page)
        check_tabs(profile, [] if legacy else [SESSION], -1 if legacy else 0)
    if legacy:
        # Hand the actual result from the old UI to the new one, not a
        # hand-built empty snapshot or the result of another legacy write.
        return profile
    with launch(browser, read, profile, legacy=legacy) as page:
        displayed(page, SESSION, TEXT)
        expect(page.locator(ITEM)).to_have_count(1)
        page.screenshot(path=output / 'preview-reopened.png')


def first_transition(browser, read, output, old, empty=None):
    """Both absent and ambiguous empty workspaces require an explicit choice."""
    profile = {} if empty is None else empty
    prefix = 'manual' if empty is None else 'legacy-empty'
    if old and empty is None:
        with launch(browser, old, profile, legacy=True) as page:
            expect(page.locator(HOME).first).to_be_visible()
            expect(page.locator(OFFER)).to_have_count(0)
            flush(page)
            require('saved' not in profile, 'Expected first launch without a workspace')
    before = profile.get('writes', 0)
    legacy_empty = f"localStorage.setItem({json.dumps(TABS)}, '[]');" if old and empty is None else ''
    with launch(browser, read, profile, init=legacy_empty) as page:
        panel = page.locator(OFFER)
        expect(page.locator(HOME).first).to_be_visible()
        expect(panel).to_be_visible()
        expect(page.locator(ITEM)).to_have_count(0)
        require(not panel.evaluate('node => node.open'), 'Recovery must start collapsed')
        expect(panel.locator('summary')).to_have_text('Reabrir conversas recentes')
        panel.locator('summary').click()
        expect(panel.locator('label')).to_have_text([base.SESSION_TITLES[sid] for sid in CHATS])
        expect(panel.locator('input:checked')).to_have_count(0)
        action = panel.get_by_role('button', name='Abrir selecionadas', exact=True)
        expect(action).to_be_disabled()
        for sid in (THIRD, SESSION):
            panel.get_by_role('checkbox', name=base.SESSION_TITLES[sid], exact=True).check()
        flush(page)
        expect(page.locator(ITEM)).to_have_count(0)
        require(profile.get('writes', 0) == before, 'Merely selecting candidates persisted tabs')
        page.screenshot(path=output / (prefix + '-recovery.png'))
        action.click()
        displayed(page, SESSION, '')
        expect(page.locator(ITEM)).to_have_count(2)
        page.locator(EDITOR).fill(FOLLOWUP)
        flush(page)
        check_tabs(profile, [SESSION, THIRD], 0)
    with launch(browser, read, profile) as page:
        displayed(page, SESSION, FOLLOWUP)
        tabs = page.locator(ITEM)
        expect(tabs).to_have_count(2)
        expect(tabs.last).to_contain_text(base.SESSION_TITLES[THIRD])
        page.screenshot(path=output / (prefix + '-reopened.png'))
        for count in (1, 0):
            page.keyboard.press('Control+w')
            expect(tabs).to_have_count(count)
        expect(page.locator(HOME).first).to_be_visible()
        expect(page.locator(OFFER)).to_have_count(0)
        flush(page)
        check_tabs(profile, [], -1)
        require(profile['saved'].get('closedAll') is True, 'Current explicit close missing from v1 workspace')
        require(not any(profile['saved'][k] for k in ('documents', 'blobs', 'choices')), 'Closed data retained')
    with launch(browser, read, profile) as page:
        expect(page.locator(HOME).first).to_be_visible()
        expect(page.locator(ITEM)).to_have_count(0)
        expect(page.locator(OFFER)).to_have_count(0)
        flush(page)
        check_tabs(profile, [], -1)
        if empty is not None:
            page.screenshot(path=output / 'legacy-empty-after-close.png')


def legacy_close(browser, read, old, lost):
    """A deliberate close in 0.10.0 is indistinguishable from its Home bug."""
    state = {}
    with launch(browser, old, state, legacy=True, projects=True) as page:
        expect(page.locator(HOME).first).to_be_visible()
        open_preview(page, SESSION)
        displayed(page, SESSION, '')
        page.locator(EDITOR).fill(TEXT)
        flush(page)
        check_tabs(state, [SESSION], 0)
        page.keyboard.press('Control+w')
        expect(page.locator(HOME).first).to_be_visible()
        flush(page)
    require(state['saved'] == lost['saved'], 'Legacy close and Home snapshots differ')
    writes = state['writes']
    with launch(browser, read, state) as page:
        expect(page.locator(HOME).first).to_be_visible()
        expect(page.locator(ITEM)).to_have_count(0)
        expect(page.locator(OFFER + ' input:checked')).to_have_count(0)
        flush(page)
    require(state['writes'] == writes, 'Legacy close was overwritten without a choice')


def origin_reuse(browser, read, output):
    """A/B/A: the first port retains stale stores after a close and edit in B."""
    state = {}
    with launch(browser, read, state) as first:
        home = first.url
        for sid in (SESSION, OTHER):
            base.open_session(first, sid)
            displayed(first, sid, '')
        first.locator(EDITOR).fill(TEXT)
        flush(first)
        check_tabs(state, [SESSION, OTHER], 1)
        first.goto('about:blank')
        with launch(browser, read, state) as second:
            displayed(second, OTHER, TEXT)
            second.keyboard.press('Control+w')
            displayed(second, SESSION, '')
            second.locator(EDITOR).fill(FOLLOWUP)
            flush(second)
            check_tabs(state, [SESSION], 0)
        first.goto(home)
        displayed(first, SESSION, FOLLOWUP)
        expect(first.locator(ITEM)).to_have_count(1)
        flush(first)
        check_tabs(state, [SESSION], 0)
        first.screenshot(path=output / 'origin-reused.png')


def reload_after_close(browser, read):
    """A reload must not undo a close even if the bridge rejected that write."""
    state = {}
    with launch(browser, read, state, projects=True) as page:
        expect(page.locator(HOME).first).to_be_visible()
        open_preview(page, SESSION)
        displayed(page, SESSION, '')
        page.locator(EDITOR).fill(TEXT)
        flush(page)
        check_tabs(state, [SESSION], 0)
        page.evaluate('() => { window.__CATHORIZON_NATIVE__.workspaceSet = async () => ({ok:false}); }')
        page.keyboard.press('Control+w')
        expect(page.locator(HOME).first).to_be_visible()
        flush(page, False)
        check_tabs(state, [SESSION], 0)
        page.reload()
        expect(page.locator(HOME).first).to_be_visible()
        expect(page.locator(OFFER)).to_have_count(0)
        flush(page)
        check_tabs(state, [], -1)
    with launch(browser, read, state) as page:
        expect(page.locator(HOME).first).to_be_visible()
        expect(page.locator(ITEM)).to_have_count(0)
        expect(page.locator(OFFER)).to_have_count(0)


def startup_lookup(browser, read, output, report):
    """Exit calls the existing flush hook, even while the first GET is pending."""
    profile = {}
    with launch(browser, read, profile) as page:
        page.get_by_role('button', name='Nova sessão', exact=True).first.click()
        page.locator(EDITOR).fill(TEXT)
        for sid in (OTHER, SESSION):
            base.open_session(page, sid)
            displayed(page, sid, '')
        page.locator(EDITOR).fill(FOLLOWUP)
        flush(page)
        check_tabs(profile, [None, OTHER, SESSION], 2)
        original = profile['saved']
        require(len(original['documents']) >= 2 and original['info'][2]['directory'], 'Seed lacks drafts or directory')

    for status, close in ((200, False), (503, False), (404, False), (200, True)):
        state = {'saved': original}
        gate = Lookup(status)
        name = 'close_during_lookup' if close else f'startup_{status}'
        with launch(browser, read, state, lookup=gate) as page:
            tabs = page.locator(ITEM)
            expect(tabs).to_have_count(3)
            expect(page).to_have_url(re.compile('/session/' + SESSION + '$'))
            require(page.evaluate('() => window.__CATHORIZON_NATIVE__.quit()') is True,
                    'Taskbar Exit bridge failed to flush while metadata was pending')
            require(state['saved'] == original, 'Early flush damaged the pending workspace')
            require(not gate.responses, 'Exit unexpectedly waited for or completed the pending lookup')
            require(page.evaluate("!document.querySelector('#cathorizon-window-quit,#cathorizon-window-close')"),
                    'Workspace recovery depends on removed window buttons')
            if close:
                page.keyboard.press('Control+w')
                expect(tabs).to_have_count(2)
                require(page.evaluate('() => window.__CATHORIZON_NATIVE__.quit()') is True,
                        'Taskbar Exit failed to persist the intentional close')
                check_tabs(state, [None, OTHER], 1)
            gate.resume(page)
            if close or status == 404:
                displayed(page, OTHER, '')
                expect(tabs).to_have_count(2)
                require(page.evaluate('() => window.__CATHORIZON_NATIVE__.quit()') is True,
                        'Taskbar Exit failed to flush the 404-pruned workspace')
                check_tabs(state, [None, OTHER], 1)
                saved = json.dumps(state['saved'], ensure_ascii=False)
                require(FOLLOWUP not in saved and TEXT in saved, 'Removed session or surviving draft mishandled')
            else:
                if status == 200:
                    displayed(page, SESSION, FOLLOWUP)
                else:
                    expect(page.get_by_text('O servidor retornou uma resposta HTTP 503.', exact=True)).to_be_visible()
                expect(tabs).to_have_count(3)
                require(page.evaluate('() => window.__CATHORIZON_NATIVE__.quit()') is True,
                        'Taskbar Exit failed to save after the lookup settled')
                require(state['saved'] == original, 'Metadata delay or temporary failure damaged the workspace')
            page.screenshot(path=output / (name + '.png'))
        with launch(browser, read, state) as page:
            removed = close or status == 404
            displayed(page, OTHER if removed else SESSION, '' if removed else FOLLOWUP)
            expect(page.locator(ITEM)).to_have_count(2 if removed else 3)
            page.locator(ITEM).first.click()
            expect(page.locator(EDITOR)).to_have_text(TEXT)
            flush(page)
        report['cases'].append(name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path)
    parser.add_argument('--engine-sha256')
    parser.add_argument('--compiled-inputs', type=Path)
    parser.add_argument('--compiled-inputs-sha256')
    parser.add_argument('--legacy-assets', type=Path)
    parser.set_defaults(version=VERSION, assets=base.ASSETS)
    args = parser.parse_args()
    if args.engine and not args.legacy_assets:
        parser.error('Compiled upgrade QA requires --legacy-assets pointing to the 0.10.0 assets')
    pins = args.engine, args.engine_sha256, args.compiled_inputs, args.compiled_inputs_sha256
    if any(pins) and not (all(pins) and all(re.fullmatch('[0-9a-fA-F]{64}', x) for x in pins[1::2])):
        parser.error('Pass the engine and manifest paths with both SHA-256 values')
    output = fixture.ROOT / 'analysis/qa-0101-tabs' / datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-%f')
    output.mkdir(parents=True, exist_ok=False)
    print('Private:', output, flush=True)
    report = {'version': VERSION, 'assets': {}, 'api': 'loopback fixture', 'native': 'mock', 'private': True,
              'cases': [], 'success': False, 'harness_sha256': sha(Path(__file__).read_bytes())}
    cache, lock = {}, threading.Lock()
    try:
        old = previous_assets(args.legacy_assets, report) if args.legacy_assets else None
        with asset_reader(args, output, report) as read, sync_playwright() as pw:
            def asset(name):
                with lock:
                    if name not in cache:
                        cache[name] = read(name)
                        report['assets'][name] = sha(cache[name])
                    return cache[name]

            with pw.chromium.launch(args=['--mute-audio', '--disable-background-networking', '--no-proxy-server']) as browser:
                report['chromium'] = browser.version
                if old:
                    lost = preview_home(browser, old, output, legacy=True)
                    report['cases'].append('legacy_preview_loss_reproduced')
                    legacy_close(browser, asset, old, lost)
                    report['cases'].append('legacy_close_not_auto_opened')
                    first_transition(browser, asset, output, old, lost)
                    report['cases'].append('legacy_empty_opt_in_then_close_all')
                origin_reuse(browser, asset, output)
                report['cases'].append('reused_port_after_close_and_edit')
                reload_after_close(browser, asset)
                report['cases'].append('reload_after_rejected_close')
                startup_lookup(browser, asset, output, report)
                first_transition(browser, asset, output, old)
                report['cases'].append('opt_in_recovery_then_close_all')
                conversations(browser, asset, output, old)
                report['cases'].append('legacy_to_current' if old else 'current_to_current')
                preview_home(browser, asset, output)
                report['cases'].append('preview_home')
            if not args.engine:
                require(all(read(name) == data for name, data in cache.items()), 'Assets changed during test')
            if old:
                for name in list(report['legacy']['assets']):
                    old(name)  # Verify each served baseline asset again, read-only.
                report['legacy']['verified_after'] = len(report['legacy']['assets'])
        report['success'] = True
        print('PASS:', ', '.join(report['cases']))
    finally:
        report['screenshots'] = {p.name: sha(p.read_bytes()) for p in output.glob('*.png')}
        (output / 'report.json').write_text(json.dumps(report, indent=2), encoding='utf-8')


if __name__ == '__main__':
    main()
