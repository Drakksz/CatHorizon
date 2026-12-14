#!/usr/bin/env python3
"""Exercise the full V5 question dock with a loopback session, not a model.

Run with Python 3.13, Playwright and local Chromium. Default: source assets.
For compiled UI, supply --engine, --engine-sha256, --compiled-inputs and
--compiled-inputs-sha256. Only pinned static bytes come from the private engine.
All evidence stays in a new analysis/qa-090-questions/ subdirectory.
"""
import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
import json
import mimetypes
import os
from pathlib import Path
import queue
import re
import secrets
import tempfile
import threading
from unittest.mock import patch
from urllib.parse import unquote, urlsplit

from playwright.sync_api import expect, sync_playwright

from check_082_chat_ui import ChatHandler, DESKTOP, MODEL, PROVIDER, SESSION, ui


ROOT = ui.ROOT
OUTPUT = ROOT / 'analysis/qa-090-questions'
BASE = f'/api/session/{SESSION}'
FORM = 'frm_qa090'
REPLY = f'{BASE}/form/{FORM}/reply'
DOCK = '[data-component=session-question-dock] [data-component=dock-prompt][data-kind=question]'
CUSTOM = 'Revisar também a impressão'
LONG = ('Qual formato você quer usar no relatório da oficina? A equipe precisa consultar os registros '
        'em telas pequenas, comparar os resultados com os do mês anterior e incluir observações durante a revisão. '
        'Considere que algumas pessoas vão imprimir o material e outras vão ler no celular, sem acesso à rede. '
        'Os exemplos precisam conservar as datas, os títulos e as observações de cada participante. '
        'Se nenhuma das alternativas servir, escreva sua preferência no campo de resposta livre. '
        'Qual formato atende melhor ao grupo?')
OPTIONS = [
    ('Resumo', 'Prioriza as decisões e as pendências.\nInclui data, responsáveis e uma explicação de cada mudança para quem não acompanhou a reunião e vai consultar o documento depois.'),
    ('Tabela', 'Organiza os resultados por data, com uma coluna para as observações e outra para o responsável.'),
    ('Texto completo', 'Mantém os exemplos sem cortes para facilitar a revisão da equipe e a preparação da versão impressa.'),
    ('Apêndice', 'Separa as referências e os exemplos para deixar a primeira página mais curta.'),
]
CASES = [('desktop', 1280, 800), ('compact', 626, 481), ('low', 626, 360), ('free', 360, 640),
         ('multi', 360, 481), ('retry', 360, 360), ('experimental', 626, 481)]


def require(ok, message):
    if not ok:
        raise AssertionError(message)


def question(name, multi):
    # Wire projection of core/src/tool/plugin/question.ts: toField and forms.ask.
    prompts = [('Formato', 'Qual formato você prefere?' if name in ('desktop', 'free') else LONG, False)]
    if multi:
        prompts.append(('Revisão', 'Quais partes precisam de uma segunda revisão antes da entrega?', True))
    fields, questions = [], []
    for i, (title, text, multiple) in enumerate(prompts):
        count = {'free': 0, 'desktop': 2}.get(name, 4)
        options = [dict(label=k, description=v) for k, v in OPTIONS[:count]]
        questions.append(dict(header=title, question=text, multiple=multiple, options=options))
        fields.append(dict(key=f'q{i}', title=title, description=text, custom=True,
                           type='multiselect' if multiple else 'string',
                           options=[dict(o, value=o['label']) for o in options]))
    tool = {'messageID': 'msg_qa090', 'id': 'call_qa090'}
    form = dict(id=FORM, sessionID=SESSION, title='Questions', metadata=dict(kind='question', tool=tool), fields=fields)
    messages = [dict(id='msg_qa089', type='user', text='Prepare o relatório da oficina.', time={'created': 1765620000000}),
                dict(id=tool['messageID'], type='assistant', agent='build', model=MODEL, time={'created': 1765620001000},
                     content=[dict(type='tool', name='question', id=tool['id'], time={'created': 1765620001100},
                                   state=dict(status='running', input=dict(questions=questions), metadata={}))])]
    return form, messages


class Handler(ChatHandler):
    def do_GET(self):
        s = self.server
        path = unquote(urlsplit(self.path).path)
        if path == '/api/event':
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream; charset=utf-8')
            self.end_headers()
            try:
                while not s.stopping.is_set():
                    try:
                        kind, data = s.events.get(timeout=1)
                        event = dict(id='evt_' + kind, type=kind, data=data, location={'directory': ui.DIRECTORY})
                        frame = 'data: ' + json.dumps(event) + '\n\n'
                    except queue.Empty:
                        frame = ': heartbeat\n\n'
                    self.wfile.write(frame.encode())
                    self.wfile.flush()
            except ConnectionError:
                pass
            return
        if path == BASE + '/message':
            return self.reply({'data': s.messages[::-1], 'cursor': {}})  # SDK requests order=desc
        if path == BASE + '/form':
            return self.reply({'data': [s.form] if s.pending else []})
        if path.startswith(('/api/', '/_larpcode/', '/_cathorizon/')):
            return super().do_GET()
        name = 'index.html' if path == '/' else path.lstrip('/')
        try:
            body = s.asset(name)
            return self.reply(body, content_type=mimetypes.guess_type(name)[0] or 'application/octet-stream')
        except Exception as exc:
            s.errors.append(f'{name}: {exc}')
            return self.reply({}, 404)

    def do_POST(self):
        if urlsplit(self.path).path != REPLY:
            return super().do_POST()
        s = self.server
        payload = json.loads(self.rfile.read(min(65536, int(self.headers['Content-Length']))))
        s.posts.append(payload)
        if not s.release.wait(8):
            s.errors.append('POST without explicit submit')
            return self.reply({}, 408)
        if s.retry and len(s.posts) == 1:
            return self.reply({'error': {'message': 'Resposta recusada pela fixture'}}, 400)
        self.reply(b'', 204)
        s.pending = False
        s.events.put(('form.replied', dict(id=FORM, sessionID=SESSION, answer=payload['answer'])))


@contextmanager
def asset_reader(args, output, report):
    if not args.engine:
        root = args.assets.resolve(strict=True)

        def source(name):
            path = (root / name).resolve(strict=True)
            require(path.is_relative_to(root), 'Not a V5 asset')
            return path.read_bytes()

        yield source
        return

    import check_070_session_runtime as runtime
    import smoke_installer_ui as images

    engine = runtime.qa.regular(args.engine)
    require(engine.resolve().is_relative_to(ROOT / 'source/.cathorizon-build') and engine.name == 'opencode.exe',
            'Only a local source build is accepted')
    with (patch.object(runtime, 'VERSION', args.version), images.LockedImage(images.Windows(), engine) as lock,
          tempfile.TemporaryDirectory(dir=output) as temp, open(os.devnull, 'wb') as discard):
        digest = lock.fingerprint()
        require(digest == args.engine_sha256.lower(), 'Engine hash mismatch')
        manifest = runtime.qa.regular(args.compiled_inputs)
        assets = runtime.read_compiled_manifest(manifest, args.compiled_inputs_sha256, digest, engine.stat().st_size)
        report['engine'] = dict(version=args.version, sha256=digest, manifest_sha256=args.compiled_inputs_sha256)
        workspace = Path(temp)
        nonce = secrets.token_urlsafe(32)  # Private process pairing only, never a user credential.
        env = runtime.infra.build_isolated_env(workspace / 'profile', nonce)
        config = dict(update='disable', warming=False, snapshots=False, experimental={'schedules': False},
                      plugins=['-' + name for name in runtime.regression.DISABLED_PLUGINS],
                      permissions=[dict(action='*', resource='*', effect='deny')])
        settings = Path(env['OPENCODE_CONFIG_DIR']) / 'opencode.json'
        settings.write_text(json.dumps(config), encoding='utf-8')
        env.update(OPENCODE_CONFIG=str(settings), OPENCODE_CONFIG_CONTENT=json.dumps(config), OPENCODE_FLAGS='-schedules',
                   CATHORIZON_IMPORT_OPENCODE='0', GAMBIARRA_NATIVE_RUST='0', CATHORIZON_PROVIDER_PROXY_AUTOSTART='0',
                   HTTP_PROXY='http://127.0.0.1:1', HTTPS_PROXY='http://127.0.0.1:1', ALL_PROXY='http://127.0.0.1:1')
        port = runtime.infra.reserve_loopback_port({4198, 4199, 8787})
        client = runtime.infra.LoopbackClient(f'http://127.0.0.1:{port}', nonce, set())
        command = [str(engine), 'serve', '--hostname', '127.0.0.1', '--port', str(port)]
        process, job, ready = runtime.owned.start_owned_engine(command, workspace, env, workspace, discard, discard)
        try:
            info = runtime.wait_owned_ready(client, process, job, engine, ready)
            require(Path(info['paths']['tmp']).resolve().is_relative_to(Path(env['TEMP'])), 'Non-fixture engine profile')

            def compiled(name):
                pin = assets[name]
                code, _, raw = client.request('/' if name == 'index.html' else '/' + name, timeout=10)
                require(code == 200 and len(raw) == pin['bytes'] and hashlib.sha256(raw).hexdigest() == pin['sha256'],
                        'Static bytes differ from compiled manifest')
                return raw

            yield compiled
        finally:
            stopped = report['cleanup'] = runtime.owned.stop_owned_engine(process, job)
            require(stopped['exited'] and stopped['tree_termination_confirmed'] and lock.fingerprint() == digest,
                    'Engine cleanup or final image check failed')


# Playwright visibility alone includes descendants clipped by overflow. Check the actual
# hit targets before actions (which otherwise scroll them into view automatically).
MEASURE = '''async d => {
  await document.fonts.ready;
  const slot = name => d.querySelector(`[data-slot=${name}]`);
  const text = slot('question-text'), list = slot('question-options'), body = slot('question-body');
  const details = slot('question-details-frame') || slot('question-details');
  const desc = slot('option-description');
  const field = d.querySelector('[data-custom=true] :is(input,textarea)');
  const action = slot('question-footer').querySelector('button[aria-keyshortcuts*="Enter"]:not([inert] *)');
  const label = action.querySelector('[data-slot=question-advance-label]:not([data-active=false])');
  const rect = el => el.getBoundingClientRect();
  const until = performance.now()+5000;
  let prev, stable = 0;
  while (stable < 8) {
    await new Promise(requestAnimationFrame);
    const next = JSON.stringify([[d, text, details, list, field, action].map(rect),getComputedStyle(label).opacity]);
    stable = prev === next ? stable+1 : 0; prev = next;
    if (performance.now() > until) throw Error('Dock geometry did not settle');
  }
  function hit(el, disabled=false) {
    const r = rect(el);
    return el.checkVisibility({opacityProperty:true,visibilityProperty:true}) && r.width>0 && r.height>0 &&
      r.left>=0 && r.right<=innerWidth+1 && r.top>=0 && r.bottom<=innerHeight+1 &&
      (disabled || el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
  }
  function scroll(el) {
    const style = getComputedStyle(el);
    return {top:el.scrollTop, height:el.clientHeight, total:el.scrollHeight, overflow:style.overflowY,
      bar:style.scrollbarWidth!=='none' && getComputedStyle(el,'::-webkit-scrollbar').display!=='none'};
  }
  const range = document.createRange();
  range.selectNodeContents(text.querySelector('bdi') || text);
  const lines = [...range.getClientRects()].filter(r=>r.width && r.height);
  function visibleLine(r) {
    return !!r && text.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }
  return {variant:d.dataset.variant||'classic', max:getComputedStyle(d).maxHeight, dock:rect(d).toJSON(),
    body:scroll(body), question:scroll(details), options:scroll(list), field:hit(field), fieldY:Math.round(rect(field).top),
    firstLine:visibleLine(lines[0]), lastLine:visibleLine(lines.at(-1)),
    textHeight:text.offsetHeight, action:hit(action,action.disabled), actionY:Math.round(rect(action).y),
    disabled:action.disabled, label:label.innerText, opacity:getComputedStyle(label).opacity,
    wrapped:desc && desc.offsetHeight>parseFloat(getComputedStyle(desc).lineHeight)+1,
    fits:[d,details,list,text,slot('question-footer')].every(n=>n.scrollWidth<=n.clientWidth+1)};
}'''


def exercise(page, server, case, output, row):
    name, width, height = case
    multi = name in ('multi', 'experimental')
    server.form, server.messages = question(name, multi)
    page.goto(f'http://127.0.0.1:{server.server_port}/', wait_until='domcontentloaded', timeout=25000)
    page.get_by_role('button', name='Nova sessão', exact=True).first.click()
    # Do not race the initial empty list against the live form.created event.
    with page.expect_response(lambda r: urlsplit(r.url).path == BASE + '/form') as initial:
        ui.base.open_session(page, SESSION)
    require(initial.value.json()['data'] == [], 'Expected a fresh session without pending forms')
    page.set_viewport_size(dict(width=width, height=height))
    server.pending = True
    server.events.put(('form.created', {'form': server.form}))
    dock = page.locator(DOCK)
    text = dock.locator('[data-slot=question-text]')
    options = dock.locator('[data-slot=question-options]')
    field = dock.get_by_role('textbox')
    footer = dock.locator('[data-slot=question-footer]')
    send = footer.get_by_role('button', name=re.compile('^Enviar'))
    expect(text).to_have_text(server.form['fields'][0]['description'])

    def capture(stage, action):
        data = row['frames'][stage] = dock.evaluate(MEASURE)
        page.screenshot(path=output / f'{name}-{stage}.png')
        if not data['fits'] or not data['action'] or action not in data['label'] or float(data['opacity']) < .95:
            row['errors'].append(f'{stage}: clipping or missing active {action} label')
        return data

    first = capture('open', 'Próximo' if multi else 'Enviar')
    require((first['variant'] == 'experimental') == (name == 'experimental'), 'Wrong question UI')
    require(first['wrapped'] or name == 'free', 'Long option description did not wrap')
    if not first['disabled']:
        row['errors'].append('Action enabled before answering')
    for key in ('body', 'question', 'options'):
        area = first[key]
        if area['overflow'] == 'auto' and area['total'] > area['height'] + 1 and not area['bar']:
            row['errors'].append(f'{key}: hidden scroll ({area["height"]}/{area["total"]} px)')
    if not first['firstLine']:
        row['errors'].append(f'First question line hidden; details height {first["question"]["height"]} px')
    elif not first['lastLine']:
        # A short viewport may use one scrolling body instead of two separate scrollers.
        scroll = text.evaluate('''el=>{
            let box=el.parentElement;
            while (box && !(box.scrollHeight>box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY)))
              box=box.parentElement;
            if (!box) throw Error('Clipped question without a scrolling ancestor');
            const r=box.getBoundingClientRect(), t=el.getBoundingClientRect();
            return {x:r.x+r.width/2,y:Math.max(r.top,t.top)+6,dy:Math.ceil(t.bottom-r.bottom+16)};
        }''')
        page.mouse.move(scroll['x'], scroll['y'])
        page.mouse.wheel(0, scroll['dy'])
        page.wait_for_function('''t=>{const range=document.createRange();range.selectNodeContents(t.querySelector('bdi')||t);
            const r=[...range.getClientRects()].filter(r=>r.width && r.height).at(-1);
            return r && t.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}''', arg=text.element_handle())
        end = capture('question-end', 'Próximo' if multi else 'Enviar')
        if not end['lastLine']:
            row['errors'].append('Question end not readable after wheel scroll')
    radio = options.locator('[role=radio][data-slot=question-option]').first
    if name != 'free':
        radio.click()
        expect(radio).to_have_attribute('aria-checked', 'true')
    answer = {'q0': OPTIONS[0][0]}
    if multi:
        footer.get_by_role('button', name=re.compile('^Próximo')).click()
        expect(text).to_have_text(server.form['fields'][1]['description'])
        second = capture('next', 'Enviar')
        if not second['firstLine']:
            row['errors'].append('Second question starts out of view')
        if not second['disabled']:
            row['errors'].append('Action enabled before second answer')
        checks = options.locator('[role=checkbox][data-slot=question-option]')
        for i in (0, 1):
            checks.nth(i).click()
            expect(checks.nth(i)).to_have_attribute('aria-checked', 'true')
        answer['q1'] = [OPTIONS[0][0], OPTIONS[1][0], CUSTOM]
    if name != 'desktop':
        if name != 'free':
            options.hover()
            page.mouse.wheel(0, 2000)
        expect(field).to_be_in_viewport(ratio=.99)
        field.click()
        field.press_sequentially(CUSTOM)
        expect(field).to_have_value(CUSTOM)
        if not multi:
            answer['q0'] = CUSTOM
            if name != 'free':
                expect(radio).to_have_attribute('aria-checked', 'false')
    before = capture('selected', 'Enviar')
    require(before['field'] or name == 'desktop', 'Free text is not reachable after wheel scroll')
    require(not before['disabled'], 'Submit remains disabled after answering')
    require(not server.posts, 'Selection or typing sent a reply without confirmation')
    for attempt in range(1 + int(server.retry)):
        require(len(server.posts) == attempt, 'Unexpected automatic retry')
        server.release.clear()
        with page.expect_response(lambda r: urlsplit(r.url).path == REPLY) as pending:
            try:
                with page.expect_request(lambda r: urlsplit(r.url).path == REPLY):
                    send.dblclick()
                expect(send).to_be_disabled()
            finally:
                server.release.set()
        code = pending.value.status
        row['statuses'].append(code)
        require(server.posts == [{'answer': answer}] * (attempt + 1), 'Duplicate or incorrect answer payload')
        if server.retry and attempt == 0:
            require(code == 400, 'Missing injected failure')
            expect(send).to_be_enabled()
            expect(field).to_have_value(CUSTOM)
            expect(page.get_by_text('Requisição falhou', exact=True)).to_be_visible()
            capture('failed', 'Enviar')
        else:
            require(code == 204, 'Missing successful reply')
            expect(dock).to_be_hidden()
            expect(page.locator('[data-slot=composer-usage]')).to_have_attribute('data-session-id', SESSION)
    require(len(server.posts) == 1 + int(server.retry), 'Extra reply after success')


def run_case(browser, asset, case, output):
    name, width, height = case
    row = dict(name=name, viewport=[width, height], frames={}, errors=[], statuses=[], posts=[])
    with ui.Fixture() as server:
        server.RequestHandlerClass = Handler
        server.asset, server.errors, server.posts = asset, row['errors'], row['posts']
        server.events, server.release = queue.Queue(), threading.Event()
        server.events.put(('server.connected', {}))
        server.pending, server.retry = False, name == 'retry'
        server.sessions[SESSION].update(status='running', agent='build', model={
            'provider': PROVIDER, 'providerID': PROVIDER['id'], 'id': MODEL['id'], 'variant': 'auto'})
        origin = f'http://127.0.0.1:{server.server_port}'

        def guard(route):
            req = route.request
            if req.url.startswith(origin + '/') and req.method in ('GET', 'POST'):
                return route.continue_()
            server.errors.append('Blocked non-fixture request or unexpected method')
            route.abort()

        def console(msg):
            if msg.type == 'error':
                if server.retry and urlsplit(msg.location.get('url', '')).path == REPLY and '400' in msg.text:
                    return
                server.errors.append(msg.text[:300])

        worker = threading.Thread(target=server.serve_forever, args=(.05,), daemon=True)
        worker.start()
        try:
            with browser.new_context(locale='pt-BR', viewport=DESKTOP, service_workers='block', accept_downloads=False) as ctx:
                ctx.route('**/*', guard)
                ctx.route_web_socket('**/*', lambda socket: socket.close())
                ctx.add_init_script("localStorage.setItem('cathorizon.onboarding.v1.state','skipped')")
                if name == 'experimental':
                    ctx.add_init_script("localStorage.setItem('settings.v3',JSON.stringify({general:{newQuestionUI:true}}))")
                page = ctx.new_page()
                page.set_default_timeout(6000)
                page.on('pageerror', lambda e: server.errors.append(str(e)[:300]))
                page.on('console', console)
                try:
                    exercise(page, server, case, output, row)
                except Exception as exc:
                    server.errors.append(f'{type(exc).__name__}: {str(exc)[:600]}')
                    page.screenshot(path=output / f'{name}-error.png')
        finally:
            server.release.set()
            server.shutdown()
            worker.join()
        if server.unhandled:
            server.errors.append(f'Unhandled requests: {server.unhandled}')
    print(name, 'FAIL' if row['errors'] else 'PASS', row['statuses'], *row['errors'])
    return row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--assets', type=Path, default=ui.base.ASSETS)
    mode.add_argument('--engine', type=Path)
    parser.add_argument('--engine-sha256')
    parser.add_argument('--compiled-inputs', type=Path)
    parser.add_argument('--compiled-inputs-sha256')
    parser.add_argument('--version', default='0.9.0')
    parser.add_argument('--label', default='run')
    args = parser.parse_args()
    pins = [args.engine, args.engine_sha256, args.compiled_inputs, args.compiled_inputs_sha256]
    if any(pins) and not all(pins):
        parser.error('Supply all engine and compiled manifest paths and SHA-256 pins')
    if not re.fullmatch('[A-Za-z0-9_-]{1,40}', args.label):
        parser.error('Invalid label')
    now = datetime.now(timezone.utc)
    output = OUTPUT / f'{args.label}-{now:%Y%m%d-%H%M%S-%f}'
    require(output.resolve() == output, 'Linked output refused')
    output.mkdir(parents=True)
    print('Private evidence:', output, flush=True)
    report = dict(private=True, scope='V5 with loopback HTTP/SSE fixtures', recorded_at=now.isoformat(),
                  harness_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                  backend='engine' if args.engine else 'source', assets={}, cases=[], success=False)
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
                for case in CASES:
                    report['cases'].append(run_case(browser, asset, case, output))
        require({'index.html', '_assets/route-DBga2CR2.js', '_assets/index-HTq0aDIH.css'} <= cache.keys(),
                'Full V5 session route was not served')
        report['passed'] = sum(not row['errors'] for row in report['cases'])
        report['success'] = report['passed'] == len(CASES)
        print(f"{report['passed']}/{len(CASES)} cases passed; {len(cache)} distinct V5 assets")
    finally:
        (output / 'report.json').write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding='utf-8')
    return int(not report['success'])


if __name__ == '__main__':
    raise SystemExit(main())
