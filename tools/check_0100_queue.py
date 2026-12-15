#!/usr/bin/env python3
"""Exercise both V5 queue editors against an isolated loopback inbox. No engine or provider."""
from argparse import Namespace
from contextlib import contextmanager
import json
import re
import threading
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from check_0100_ui import Handler, asset_reader, fixture, model, require


base = fixture.chat.ui.base
SESSION = fixture.SESSION
INBOX = f'/api/session/{SESSION}/inbox'
POSTS = {fixture.PROMPT, f'/api/session/{SESSION}/view', '/api/rpc/opencode.goal/get', '/api/worktree/refresh',
         '/_larpcode/ui-state', '/_larpcode/stt/warmup', '/_larpcode/rich-presence'}
PROVIDER = {'id': 'xingchi', 'name': 'Xingchi'}
MODEL = {'providerID': PROVIDER['id'], 'modelID': 'gpt-6.3-astra'}
LEVELS = ('low', 'medium', 'high', 'xhigh', 'max', 'ultra', 'persistent')
ENTRIES = {'index-DwT3m3xH.js': 'route-DBga2CR2.js', 'index-DQ8o4doe.js': 'route-DxQ6_lIR.js'}
ROW = '[data-component=session-queue-row]'
EDIT = '[data-action=session-queue-edit]'
EDITOR = '[data-component=composer-editor]:visible'


def queued(label, variant='xhigh', **identity):
    metadata = {'displayText': label, 'agent': 'plan', 'comments': [], 'attachments': [],
                'model': {**MODEL, 'variant': variant, 'extra': label, **identity},
                'promptEnhancerReviewed': True, 'custom': {'keep': label}}
    return {'id': 'msg_' + label, 'sessionID': SESSION, 'time': {'created': 1700000000000},
            'type': 'user', 'delivery': 'queue',
            'payload': {'text': label, 'files': [], 'agents': [], 'skills': [], 'metadata': metadata}}


class QueueApi(Handler):
    @property
    def data(self):
        return {**super().data, '/api/provider': [PROVIDER], '/api/session/active': {SESSION: 'running'}}

    def do_GET(self):
        if urlsplit(self.path).path == INBOX:
            return self.reply({'data': self.server.items})
        return super().do_GET()

    def do_POST(self):
        path = urlsplit(self.path).path
        if path == '/_larpcode/rich-presence':  # Alternate V5 entry announces the title locally.
            self.rfile.read(int(self.headers['Content-Length']))
            return self.reply({'ok': True})
        if path != fixture.PROMPT:
            return super().do_POST()
        body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        self.server.calls.append(body)
        self.server.items.append({'id': body['id'], 'sessionID': SESSION, 'type': 'user',
                                  'delivery': body['delivery'], 'time': {'created': 1700000000001},
                                  'payload': {k: v for k, v in body.items() if k not in ('id', 'delivery', 'resume')}})
        return self.reply({'data': {'id': body['id']}})

    def do_DELETE(self):
        key = urlsplit(self.path).path.removeprefix(INBOX + '/')
        if key == 'msg_barrier' and not self.server.release.wait(15):
            self.server.unhandled.append(('timeout', key))
        for item in self.server.items:
            if item['id'] == key:
                self.server.items.remove(item)
                return self.reply(b'', 204)
        self.server.unhandled.append(('unknown delete', key))
        return self.reply({}, 404)


@contextmanager
def screen(browser, read, entry, items):
    def asset(name):
        data = read(name)
        if name == 'index.html':  # Select the other supported bootstrap entry in memory only.
            data = data.replace(b'data-cathorizon-entry="/_assets/index-DwT3m3xH.js"',
                                f'data-cathorizon-entry="/_assets/{entry}"'.encode())
        return data

    with fixture.chat.ui.Fixture() as s, browser.new_context(locale='pt-BR', service_workers='block') as ctx:
        s.RequestHandlerClass = QueueApi
        s.origin = f'http://127.0.0.1:{s.server_port}/'
        s.asset, s.case, s.calls, s.items, s.release = asset, 'queue', [], list(items), threading.Event()
        s.model = {**model('atlas'), **MODEL, 'provider': PROVIDER, 'id': MODEL['modelID'], 'name': 'Astra',
                   'variants': [{'id': level} for level in LEVELS]}
        s.models = [s.model]
        s.sessions[SESSION].update(agent='build', status='running', model={
            'provider': PROVIDER, 'providerID': PROVIDER['id'], 'id': MODEL['modelID'], 'variant': 'xhigh'})
        s.studio_state['promptEnhancer'] = {'enabled': False}
        s.jb['enabled'] = False
        errors = []

        def guard(route):
            request = route.request
            path = urlsplit(request.url).path
            if request.url.startswith(s.origin) and (request.method == 'GET' or
                    request.method == 'POST' and path in POSTS or
                    request.method == 'DELETE' and path.startswith(INBOX + '/')):
                return route.continue_()
            errors.append('Unexpected request: ' + request.method + ' ' + path)
            route.abort()

        ctx.route('**/*', guard)
        ctx.route_web_socket('**/*', lambda sock: (errors.append('socket'), sock.close()))
        worker = threading.Thread(target=s.serve_forever, args=(.05,), daemon=True)
        worker.start()
        try:
            page = ctx.new_page()
            page.set_default_timeout(7000)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.goto(s.origin)
            page.get_by_role('button', name=re.compile(r'^(Search sessions|Buscar sessões|Pesquisar sessões|Localizar sessões)$', re.I)).first.click()
            page.get_by_role('option').filter(has_text=base.SESSION_TITLES[SESSION]).first.click()
            expect(page).to_have_url(re.compile('/session/' + SESSION + '$'))
            expect(page.locator(f'{ROW} {EDIT}')).to_have_text([i['payload']['metadata']['displayText'] for i in items])
            expect(page.locator('.gb-effort-pill:visible')).to_have_text('Manual · xhigh')
            require(page.evaluate('name => performance.getEntriesByName(location.origin + "/_assets/" + name).length > 0',
                                  ENTRIES[entry]), 'Wrong route asset')
            yield page, s
            require(not errors and not s.unhandled, str((errors, s.unhandled)))
        finally:
            s.release.set()
            s.shutdown()
            worker.join()


def select(page, level):
    pill = page.locator('.gb-effort-pill:visible')
    pill.click()
    if level == 'ultra_max':
        page.locator('.gb-effort-popover').get_by_role('button', name='Ultra Max', exact=True).click()
        expect(pill).to_have_text('Ultra Max · max')
    else:
        page.locator(f'button[data-ch-effort-level="{level}"]').click()
        expect(pill).to_have_text('Manual · ' + level)
    page.keyboard.press('Escape')


def deleted(page, item):
    return page.expect_response(lambda r: r.request.method == 'DELETE' and r.status == 204 and
                                urlsplit(r.url).path == INBOX + '/' + item['id'])


def edit_at_confirmation(browser, read, entry):
    before, target, after = queued('before'), queued('target'), queued('after', 'medium')
    with screen(browser, read, entry, [queued('barrier'), before, target, after]) as (page, s):
        editor = page.locator(EDITOR)
        page.locator(EDIT).filter(has_text='target').click()
        expect(editor).to_have_text('target')
        editor.fill('changed')
        select(page, 'ultra_max')
        # Suspend a prior operation so this edit is confirmed now but dispatched later.
        barrier = page.locator(ROW).filter(has_text='barrier')
        barrier.hover()
        with page.expect_request(lambda r: r.method == 'DELETE' and r.url.endswith('/msg_barrier')):
            barrier.locator('[data-action=session-queue-remove]').click()
        editor.press('Enter')
        expect(editor).to_have_text('')
        select(page, 'xhigh')
        require(not s.calls, 'Edit bypassed the pending mutation')
        with deleted(page, target):
            s.release.set()
        edited, replay = s.calls
        meta = target['payload']['metadata']
        expected = {**meta, 'displayText': 'changed', 'model': {**meta['model'], 'variant': 'max'}}
        require(edited['metadata'] == expected and edited['text'] == 'changed', f'Wrong confirmed edit: {edited}')
        require(all(c['delivery'] == 'queue' and c['resume'] is False for c in s.calls), 'Wrong delivery')
        require(s.items[0] == before and [i['id'] for i in s.items[1:]] == [edited['id'], replay['id']] and
                s.items[2]['payload'] == after['payload'], 'Unrelated queue entry changed')


def variant_only(browser, read, entry):
    target = queued('unchanged')
    payload = target['payload']
    payload.update(text='unchanged\nOriginal context', agents=[{'name': 'review'}], skills=[{'id': 'example'}])
    payload['metadata']['comments'] = [{'type': 'quote', 'text': 'Original context'}]
    with screen(browser, read, entry, [target]) as (page, s):
        editor = page.locator(EDITOR)
        page.locator(EDIT).click()
        expect(editor).to_have_text('unchanged')
        editor.press('Enter')
        expect(editor).to_have_text('')
        require(not s.calls and s.items == [target], 'No-op confirmation replaced the item')
        page.locator(EDIT).click()
        expect(editor).to_have_text('unchanged')
        select(page, 'max')
        with deleted(page, target):
            editor.press('Enter')
        metadata = payload['metadata']
        expected = {**metadata, 'model': {**metadata['model'], 'variant': 'max'}}
        require(len(s.calls) == 1 and s.calls[0]['delivery'] == 'queue' and
                s.items[0]['payload'] == {**payload, 'metadata': expected}, 'Lost variant-only edit or context')
        expect(page.locator(f'{ROW} [data-action=session-queue-remove]')).to_be_enabled()
        page.locator(f'{ROW} {EDIT}').click()
        expect(editor).to_have_text('unchanged')
        select(page, 'xhigh')
        with deleted(page, s.calls[0]):
            editor.press('Control+Enter')
        require(len(s.calls) == 2 and s.calls[1]['delivery'] == 'steer' and
                s.items[0]['payload'] == payload, 'Explicit xhigh or context not retained on steer')


def foreign_model(browser, read, entry, **identity):
    target = queued('foreign', **identity)
    with screen(browser, read, entry, [target]) as (page, s):
        page.locator(EDIT).click()
        editor = page.locator(EDITOR)
        expect(editor).to_have_text('foreign')
        select(page, 'max')
        editor.fill('changed')
        with deleted(page, target):
            editor.press('Control+Enter')
        require(len(s.calls) == 1 and s.calls[0]['metadata'] == {**target['payload']['metadata'], 'displayText': 'changed'},
                'Changed a different model/provider')


def reorder(browser, read, entry):
    items = [queued('first'), queued('second', 'low')]
    with screen(browser, read, entry, items) as (page, s):
        select(page, 'max')
        editor = page.locator(EDITOR)
        editor.fill('priority')
        # Alt+Enter enqueues a new message and moves it to the front using the real reorder path.
        with page.expect_response(lambda r: r.request.method == 'DELETE' and r.status == 204 and
                                  bool(s.calls) and r.url.endswith('/' + s.calls[0]['id'])):
            editor.press('Alt+Enter')
        require(len(s.calls) == 4 and s.items[0]['payload']['metadata']['model'] == {**MODEL, 'variant': 'max'} and
                [i['payload'] for i in s.items[1:]] == [i['payload'] for i in items], 'Reorder rewrote existing entries')


def main():
    with asset_reader(Namespace(engine=None, assets=base.ASSETS), None, {}) as read, sync_playwright() as pw:
        with pw.chromium.launch(args=['--disable-background-networking', '--disable-sync', '--no-proxy-server',
                                      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']) as browser:
            print('Chromium', browser.version)
            for entry, route in ENTRIES.items():
                edit_at_confirmation(browser, read, entry)
                variant_only(browser, read, entry)
                foreign_model(browser, read, entry, providerID='other-provider')
                foreign_model(browser, read, entry, modelID='other-model')
                reorder(browser, read, entry)
                print('PASS', route, 'confirmation, variant-only, provider, model, reorder')


if __name__ == '__main__':
    main()
