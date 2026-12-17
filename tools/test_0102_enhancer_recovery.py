#!/usr/bin/env python3
"""Exercise explicit remote-AI retry from a labeled local Enhancer review.

State: a local review retains the original draft and edited proposal.
Transitions: retry may load preferences and request a new remote proposal.
Precondition: persisted OFF prevents a remote retry.
Postcondition: a successful retry retains the original and requires manual send.
Invariant: failure, cancellation and concurrent edits never send or replace a newer draft.
Liveness: when the fixture releases a valid response, the retry reaches an editable review.
These are sampled runtime checks with synthetic loopback traffic, not a global proof.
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
import check_0101_enhancer as fixture

CASES = ('retry-success', 'retry-off', 'retry-cancel', 'retry-edit', 'retry-error')
RETRY = 'Tentar IA novamente'


class RecoveryApi(fixture.Api):
    def do_POST(self):
        if urlsplit(self.path).path != fixture.ENHANCE:
            return super().do_POST()
        body = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))) or b'{}')
        s = self.server
        if body.get('markOnly'):
            s.marks.append(body)
            return self.reply({'ok': True, 'marked': True})
        s.attempts.append(body)
        if not s.enabled and not body.get('force'):
            return self.reply({'ok': False, 'errorCode': 'enhancer_disabled'})
        result = dict(ok=True, original=body['text'], enhanced=fixture.REMOTE, engine='vireonix',
                      skipped=False, mode='auto', turn='followup')
        if len(s.attempts) == 1:
            result.update(enhanced=fixture.LOCAL, engine='local-compiler', fallbackReason='unavailable')
            return self.reply(result)
        if s.case == 'retry-error':
            result.update(enhanced=fixture.LOCAL, engine='local-compiler', fallbackReason='upstream_error', fallbackStatus=502)
            return self.reply(result)
        return self.delayed(result)


def exercise(page, s, output):
    page.add_init_script("localStorage.setItem('cathorizon:enhancer:auto-send', 'true')")
    page.goto(s.origin, wait_until='load')
    page.get_by_role('button', name='Nova sessão', exact=True).first.click()
    fixture.fixture.chat.ui.base.open_session(page, fixture.SESSION)
    toggle = page.locator(fixture.TOGGLE)
    editor = page.locator(fixture.EDITOR)
    banner = page.locator('.gb-pe-banner:visible')
    expect(toggle).to_have_attribute('aria-pressed', 'true')
    editor.fill(fixture.DRAFT)
    editor.press('Enter')
    expect(banner).to_have_attribute('data-phase', 'countdown')
    retry = banner.get_by_role('button', name=RETRY, exact=True)
    expect(retry).to_be_visible()
    expect(banner).to_contain_text('Revisão local sem IA')
    expect(banner).to_contain_text('IA remota indisponível')
    if s.case == 'retry-success':
        page.screenshot(path=output / 'local-review.png', animations='disabled')
    editor.fill(fixture.LOCAL + ' mantenha o período mensal')
    current = editor.inner_text()
    expect(banner).to_have_attribute('data-phase', 'ready')
    if s.case == 'retry-off':
        s.enabled = False
    retry.click()
    if s.case == 'retry-off':
        expect(page.get_by_text('O Enhancer está desligado. Ative-o para tentar a IA novamente.', exact=True)).to_be_visible()
        expect(banner).to_have_attribute('data-phase', 'ready')
        expect(toggle).to_have_attribute('aria-pressed', 'false')
        expect(editor).to_have_text(current)
        assert len(s.attempts) == 1, s.attempts
    elif s.case == 'retry-error':
        expect(banner).to_have_attribute('data-phase', 'ready')
        expect(editor).to_have_text(current)
        expect(retry).to_be_visible()
    else:
        expect(banner).to_have_attribute('data-phase', 'reformulating')
        assert s.started.wait(3), 'Missing remote retry request'
        expect(editor).to_have_text(current)
        if s.case == 'retry-cancel':
            editor.press('Escape')
            expect(banner).to_have_attribute('data-phase', 'ready')
        elif s.case == 'retry-edit':
            editor.press('Control+End')
            page.keyboard.insert_text(' com receita anual')
            current += ' com receita anual'
            expect(banner).to_have_count(0)
        s.release.set()
        assert s.finished.wait(3), 'Remote retry did not settle'
        if s.case == 'retry-success':
            expect(banner).to_have_attribute('data-phase', 'ready')
            expect(editor).to_have_text(fixture.REMOTE)
            expect(retry).to_have_count(0)
            expect(banner).not_to_contain_text('Revisão local sem IA')
            page.wait_for_timeout(5600)
            assert not s.calls, 'Retry enabled automatic delivery'
            page.screenshot(path=output / 'retry-success.png', animations='disabled')
            banner.get_by_role('button', name='Comparar', exact=True).click()
            comparison = page.get_by_role('dialog', name='Comparar versões')
            expect(comparison.locator('pre[aria-label=Original]')).to_have_text(fixture.DRAFT)
            expect(comparison.locator('pre[aria-label="Versão atual"]')).to_have_text(fixture.REMOTE)
            comparison.get_by_role('button', name='Voltar ao editor', exact=True).click()
            with page.expect_response(lambda res: res.request.method == 'POST' and
                                      urlsplit(res.url).path == fixture.PROMPT):
                banner.get_by_role('button', name='Enviar', exact=True).click()
            expect(banner).to_have_count(0)
            expect(editor).to_have_text('')
            assert len(s.calls) == 1 and s.calls[0]['text'] == fixture.REMOTE, 'Manual retry send was duplicated or changed'
            metadata = s.calls[0].get('metadata', {})
            assert metadata.get('displayText') == fixture.REMOTE and metadata.get('promptEnhancerReviewed') is True
            assert all(metadata.get('model', {}).get(key) == value for key, value in fixture.MODEL.items())
            assert s.marks == [{'text': fixture.REMOTE, 'sessionID': fixture.SESSION, 'markOnly': True}]
        else:
            expect(editor).to_have_text(current)
    if s.case != 'retry-off':
        assert len(s.attempts) == 2, s.attempts
        assert s.attempts[1] == {**s.attempts[0], 'force': False}, s.attempts
    assert page.evaluate('localStorage.getItem("cathorizon:enhancer:auto-send")') == 'true'
    if s.case != 'retry-success':
        fixture.fixture.expect_no_send(page)
        assert not s.calls and not s.marks, 'Retry sent without an explicit send'
        page.screenshot(path=output / (s.case + '.png'), animations='disabled')
        if s.case != 'retry-edit':
            banner.get_by_role('button', name='Restaurar original', exact=True).click()
            expect(editor).to_have_text(fixture.DRAFT)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path)
    parser.add_argument('--engine-sha256')
    parser.add_argument('--compiled-inputs', type=Path)
    parser.add_argument('--compiled-inputs-sha256')
    parser.add_argument('--case', action='append', choices=CASES)
    parser.set_defaults(version='0.10.2', assets=fixture.fixture.chat.ui.base.ASSETS)
    args = parser.parse_args()
    pins = (args.engine, args.engine_sha256, args.compiled_inputs, args.compiled_inputs_sha256)
    if any(pin is not None for pin in pins) and not (all(pins) and
            all(re.fullmatch('[a-fA-F0-9]{64}', pin) for pin in pins[1::2])):
        parser.error('Supply engine and compiled inputs together with both full SHA-256 hashes')
    now = datetime.now(timezone.utc)
    backend = 'engine' if args.engine else 'source'
    output = fixture.fixture.ROOT / 'analysis/qa-0102-enhancer' / now.strftime(f'recovery-{backend}-%Y%m%d-%H%M%S-%f')
    fixture.require(output.resolve() == output, 'Linked QA output refused')
    output.mkdir(parents=True, exist_ok=False)
    original_api, original_exercise = fixture.Api, fixture.exercise
    fixture.Api, fixture.exercise = RecoveryApi, exercise
    rows = {}
    cases = tuple(dict.fromkeys(args.case or CASES))
    identity = dict(private=True, version=args.version, backend=backend, utc=now.isoformat(), success=False,
                    harness_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                    fixture_sha256=hashlib.sha256(Path(fixture.__file__).read_bytes()).hexdigest(),
                    scope='V5 composer; pinned static bytes and synthetic loopback API; no installed profile or model',
                    real_model_calls=0, assets={})
    cache, lock = {}, threading.Lock()
    try:
        with fixture.asset_reader(args, output, identity) as read, sync_playwright() as pw:
            def asset(name):
                with lock:
                    if name not in cache:
                        cache[name] = read(name)
                        identity['assets'][name] = hashlib.sha256(cache[name]).hexdigest()
                    return cache[name]

            with pw.chromium.launch(args=['--mute-audio', '--disable-background-networking', '--disable-sync',
                    '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']) as browser:
                identity['chromium'] = browser.version
                for case in cases:
                    rows[case] = fixture.run_case(browser, asset, case, output)
            if not args.engine:
                identity['changed_assets'] = [name for name, data in cache.items() if read(name) != data]
                fixture.require(not identity['changed_assets'], 'Source assets changed during the run')
        identity['passed'] = sum(row['success'] for row in rows.values())
        identity['cases'] = list(cases)
        identity['success'] = identity['passed'] == len(cases)
    finally:
        fixture.Api, fixture.exercise = original_api, original_exercise
        (output / 'report.json').write_text(json.dumps(rows, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        identity['report_sha256'] = hashlib.sha256((output / 'report.json').read_bytes()).hexdigest()
        identity['screenshots'] = {path.name: hashlib.sha256(path.read_bytes()).hexdigest() for path in sorted(output.glob('*.png'))}
        (output / 'identity.json').write_text(json.dumps(identity, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(str(output))
    return int(not identity['success'])


if __name__ == '__main__':
    raise SystemExit(main())
