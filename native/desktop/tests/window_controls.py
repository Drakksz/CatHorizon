"""Run with py -3.13 -B native/desktop/tests/window_controls.py.

Real source assets and injected bridge; Playwright fulfills every resource in
memory. No listening server, installed app, user profile, engine or real IPC.
"""
from http.server import ThreadingHTTPServer
from io import BytesIO
import json
from pathlib import Path
import sys
import tempfile
from unittest.mock import patch
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools'))
import check_082_chat_ui as chat


ORIGIN = 'http://127.0.0.1:43817'
BRIDGE = ROOT / 'native/desktop/src/bridge.js'
IPC = '''
window.testActions = [];
window.ipc = {postMessage(raw) {
    const {id,method} = JSON.parse(raw);
    if (['confirmDialog','minimize','quit','restart'].includes(method)) testActions.push(method);
    const result = method === 'confirmDialog' ? Boolean(window.allowExit) : method === 'themeGet' ? null : {ok:true};
    queueMicrotask(() => window.__catHorizonIpcResolve({id,ok:true,result}));
}};
'''


class MemoryHandler(chat.ChatHandler):
    """Exercise the normal fixture's handlers without constructing a socket."""
    def __init__(self, fixture, route):
        self.server, self.route = fixture, route
        req = route.request
        self.path = req.url[len(ORIGIN):]
        self.rfile = BytesIO(req.post_data_buffer or b'')
        self.headers = {'Content-Length': str(len(self.rfile.getvalue()))}
        if urlsplit(self.path).path == '/api/event':
            self.reply(b'data: {"type":"server.connected","data":{}}\n\n', content_type='text/event-stream')
        elif req.method == 'GET':
            self.do_GET()
        else:
            self.do_POST()

    def reply(self, value, status=200, content_type='application/json'):
        if content_type.startswith('text/'):
            content_type += '; charset=utf-8'
        body = value if isinstance(value, bytes) else json.dumps(value).encode()
        self.route.fulfill(status=status, content_type=content_type, body=body)


MEASURE = '''async el => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const r=el.getBoundingClientRect(), style=getComputedStyle(el), parent=getComputedStyle(el.parentNode);
    const lum=color => {
        const rgb = color.match(/[0-9]+/g).slice(0,3).map(i=>Number(i)/255)
            .map(c=>c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4);
        return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
    };
    const fg=lum(style.color), bg=lum(style.backgroundColor);
    return {box:[r.x,r.y,r.width,r.height], line:style.lineHeight,
        contrast:+((Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)).toFixed(2),
        font:style.fontFamily===parent.fontFamily && style.fontSize===parent.fontSize,
        inView:r.left>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight,
        fits:r.width>=24 && r.height>=24 && el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight,
        hit:[.15,.5,.85].every(x=>[.15,.5,.85].every(y=>el.contains(document.elementFromPoint(r.x+x*r.width,r.y+y*r.height))))};
}'''


def exercise(page, shots):
    page.goto(ORIGIN + '/', wait_until='load')
    new = page.get_by_role('button', name='Nova sessão', exact=True).first
    expect(new).to_be_visible()
    controls = page.locator('#cathorizon-window-controls,#cathorizon-window-quit,#cathorizon-window-close')
    editor = page.locator('[data-component=composer-editor]:visible').first
    cases = [('home', 1280, 800), ('small-home', 626, 481), ('chat', 1280, 800), ('maximized', 1920, 1009),
             ('compact', 626, 481), ('low', 626, 360), ('narrow', 360, 640), ('restored', 1280, 800)]
    for stage, width, height in cases:
        page.set_viewport_size({'width': width, 'height': height})
        if stage == 'chat':
            new.click()
            chat.ui.base.open_session(page, chat.SESSION)
            editor.click()
            editor.press_sequentially('Rascunho local')
        expect(controls).to_have_count(0)
        expect(page.locator('#chStudioTrigger')).to_be_visible()
        page.screenshot(path=shots / (stage + '.png'), animations='disabled')
        # The floating buttons on Home move into the session header at desktop widths.
        for selector in ('#chStudioTrigger', '#chPetsTrigger', '.ch-md-trigger', '[data-slot=larpcode-version-badge]'):
            neighbor = page.locator(selector)
            neighbor.click(trial=True)
            assert neighbor.evaluate(MEASURE)['hit'], (stage, selector)
        page.keyboard.press('Alt+F4')
        page.keyboard.press('Control+Shift+q')
        assert page.evaluate('testActions.splice(0)') == ['minimize', 'confirmDialog']
        print(stage, 'no in-app window buttons; shortcuts OK', flush=True)
        if not stage.endswith('home'):
            expect(editor).to_have_text('Rascunho local')

    # Taskbar callbacks work even without a visible web header.
    header = page.locator('header[data-slot=titlebar-v2]').first
    header.evaluate("node => node.style.setProperty('display','none','important')")
    page.screenshot(path=shots / 'hidden-header.png', animations='disabled')
    assert not page.evaluate('() => window.__CATHORIZON_NATIVE__.requestExit()')['ok']
    assert page.evaluate('testActions.splice(0)') == ['confirmDialog']
    expect(editor).to_have_text('Rascunho local')
    page.evaluate('''() => { window.allowExit = true; window.__CATHORIZON_FLUSH_UI__ = async () => {
        testActions.push('saved'); return true;
    }; }''')
    page.evaluate('() => window.__CATHORIZON_NATIVE__.requestExit()')
    assert page.evaluate('testActions.splice(0)') == ['confirmDialog','saved','quit']


def main():
    with patch.object(ThreadingHTTPServer, '__init__', return_value=None):
        fixture = chat.ui.Fixture()
    fixture.sessions[chat.SESSION].update(status='running', agent='build', model={
        'provider': chat.PROVIDER, 'providerID': chat.PROVIDER['id'], 'id': chat.MODEL['id'], 'variant': 'auto'})
    errors = []

    def intercept(route):
        if not route.request.url.startswith(ORIGIN + '/') or route.request.method not in ('GET', 'POST'):
            errors.append('blocked request')
            return route.abort()
        MemoryHandler(fixture, route)

    config = {'origin': ORIGIN, 'token': 'synthetic', 'version': '0.10.1+fixture'}
    script = IPC + BRIDGE.read_text(encoding='utf-8').replace('__BUILD_CONFIG__', json.dumps(config))
    scratch = Path(tempfile.gettempdir()) / 'opencode'
    shots = Path(tempfile.mkdtemp(prefix='cathorizon-controls-', dir=scratch if scratch.is_dir() else None))
    print('Private screenshots:', shots, flush=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--disable-background-networking', '--disable-sync', '--mute-audio'])
        with browser.new_context(offline=True, locale='pt-BR', viewport=chat.DESKTOP,
                                 service_workers='block', accept_downloads=False) as context:
            context.route('**/*', intercept)
            context.route_web_socket('**/*', lambda socket: socket.close())
            context.add_init_script(script=script)
            page = context.new_page()
            page.set_default_timeout(7000)
            page.on('pageerror', lambda error: errors.append(str(error)))
            exercise(page, shots)
        browser.close()
    assert not errors and not fixture.unhandled, (errors, fixture.unhandled)


if __name__ == '__main__':
    main()
