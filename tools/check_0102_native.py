#!/usr/bin/env python3
"""Exercise confirmed X/Alt+F4/Exit with a disposable native host and engine.

Uses the historical process ownership and isolated-profile helpers without
installing firewall rules. Explorer's physical menu gesture remains outside
this harness; Exit is exercised through the real profile activation command.
"""
import asyncio
import ctypes
from ctypes import wintypes as W
from pathlib import Path
import re
from unittest.mock import patch

import check_0101_native as previous

qa = previous.qa
require = qa.require
VERSION = '0.10.2'
QA_SWITCHES = ('--enable-automation', '--disable-breakpad', '--disable-crash-reporter', '--disable-background-mode',
               '--noerrdialogs', '--no-service-autorun',
               '--disable-features=NetworkTimeServiceQuerying,OptimizationHints,MediaRouter')
_environment, _run = qa.environment, qa.run


def environment(base, engine, sink):
    env, profile = _environment(base, engine, sink)
    switches = env['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS']
    require(all(flag in switches for flag in ('--disable-background-networking', '--disable-component-update',
            '--disable-sync', '--disable-domain-reliability', '--no-pings', '--host-resolver-rules=',
            '--proxy-bypass-list=127.0.0.1;localhost;[::1]')), 'Missing inherited QA browser arguments')
    require('--proxy-server=' + env['HTTP_PROXY'] in switches, 'QA browser proxy differs from reserved sink')
    env['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS'] = switches + ' ' + ' '.join(QA_SWITCHES)
    return env, profile


def run(args, report, **kwargs):
    report['additional_qa_switches'] = list(QA_SWITCHES)
    report['network_guard'] = 'Inherited full-job TCP endpoint checks remain unchanged, including shutdown.'
    return _run(args, report, **kwargs)


async def answer(desktop, accept):
    job, hwnd = desktop.job, desktop.hwnd
    qa.gui.Windows.configure(job.user, 'GetDlgItem', [W.HWND, ctypes.c_int], W.HWND)
    child_callback = ctypes.WINFUNCTYPE(W.BOOL, W.HWND, W.LPARAM)
    qa.gui.Windows.configure(job.user, 'EnumChildWindows', [W.HWND, child_callback, W.LPARAM], W.BOOL)
    qa.gui.Windows.configure(job.user, 'SendMessageTimeoutW', [W.HWND, W.UINT, W.WPARAM, W.LPARAM,
                             W.UINT, W.UINT, ctypes.POINTER(ctypes.c_size_t)], ctypes.c_ssize_t)
    deadline = qa.time.monotonic() + 12
    while qa.time.monotonic() < deadline:
        qa.main_window(job, hwnd)
        dialogs = [w for w in job.window_records() if w['class'] == '#32770' and w['visible']]
        if dialogs:
            require(len(dialogs) == 1 and dialogs[0]['owner'] == hwnd and dialogs[0]['pid'] == job.pid
                    and dialogs[0]['title'] == 'Sair do CatHorizon?', 'Unexpected owned confirmation')
            dialog = dialogs[0]['hwnd']
            labels = []

            @child_callback
            def read_label(child, _):
                owner = W.DWORD()
                job.user.GetWindowThreadProcessId(child, ctypes.byref(owner))
                if owner.value != job.pid or job.user.GetAncestor(child, 2) != dialog:
                    return 1
                text = ctypes.create_unicode_buffer(512)
                length = ctypes.c_size_t()
                if job.user.SendMessageTimeoutW(child, 0x000D, len(text), ctypes.addressof(text),
                                                0x0002, 500, ctypes.byref(length)) and length.value:
                    labels.append(text.value)
                return 1

            job.user.EnumChildWindows(dialog, read_label, 0)
            require(any('Para mantê-las, use o botão de minimizar da janela.' in text for text in labels),
                    'Expected save-before-exit confirmation, not unresponsive-interface fallback')
            desktop.record['normal_confirmation'] = True
            button = job.user.GetDlgItem(dialog, 6 if accept else 7)
            owner = W.DWORD()
            require(button and job.user.GetWindowThreadProcessId(button, ctypes.byref(owner))
                    and owner.value == job.pid and job.user.GetAncestor(button, 2) == dialog,
                    'Unexpected confirmation button owner')
            if accept:
                desktop.quitting = True
            require(job.user.PostMessageW(button, 0x00F5, 0, 0), 'Could not answer owned confirmation')
            while job.alive() and any(w['hwnd'] == dialog and w['visible'] for w in job.window_records()):
                require(qa.time.monotonic() < deadline, 'Confirmation did not close')
                await asyncio.sleep(.05)
            return
        await asyncio.sleep(.05)
    raise qa.CheckFailed('One close action did not produce confirmation')


class Desktop(previous.Desktop):
    async def attach(self, playwright):
        page = await super().attach(playwright)
        self.cdp = await page.context.new_cdp_session(page)
        await self.cdp.send('Network.enable')
        await self.cdp.send('Network.setBlockedURLs', {'urls': ['https://*', 'wss://*']})
        args = (await self.cdp.send('Browser.getBrowserCommandLine'))['arguments']
        switches = ('--disable-background-networking', '--disable-component-update', '--disable-sync',
                    '--disable-domain-reliability', '--no-pings', '--metrics-recording-only',
                    '--disable-quic', '--mute-audio', *QA_SWITCHES)
        audit = {flag: flag in args for flag in switches if '=' not in flag}
        features = {name for arg in args if arg.startswith('--disable-features=')
                    for name in arg.split('=', 1)[1].split(',')}
        audit['requested_features_disabled'] = {'NetworkTimeServiceQuerying', 'OptimizationHints', 'MediaRouter'} <= features
        audit['proxy_matches_reserved_sink'] = '--proxy-server=' + self.env['HTTP_PROXY'] in args
        audit['no_proxy_server_present'] = '--no-proxy-server' in args
        audit['host_resolver_rules_present'] = any(arg.startswith('--host-resolver-rules=MAP * ~NOTFOUND')
                                                    for arg in args)
        self.record['browser_switch_audit'] = audit
        require(all(value for key, value in audit.items() if key != 'no_proxy_server_present')
                and not audit['no_proxy_server_present'], 'WebView2 did not receive the offline QA switches')
        self.record['cdp_https_wss_blocked'] = True
        self.record['cdp_external_requests'] = 0

        def request(event):
            uri = qa.urlsplit(event.get('request', {}).get('url', ''))
            if uri.scheme in ('http', 'https', 'ws', 'wss') and f'{uri.scheme}://{uri.netloc}' != self.origin:
                self.record['cdp_external_requests'] += 1

        self.cdp.on('Network.requestWillBeSent', request)
        return page

    async def quit(self, page):
        self.sample()
        qa.gui.Windows.configure(self.job.user, 'IsZoomed', [W.HWND], W.BOOL)
        require(self.job.user.IsZoomed(self.hwnd), 'Restored window lost its maximized state')
        self.record['maximized_restored'] = True
        started = qa.time.monotonic()
        if self.record.get('close_cancelled'):
            require(self.job.user.PostMessageW(self.hwnd, 0x10, 0, 0), 'Could not post owned WM_CLOSE')
            gesture = 'wm_close'
        else:
            await page.keyboard.press('Alt+F4')
            gesture = 'alt_f4'
        await answer(self, True)
        while self.job.alive() or self.job.pids():
            require(qa.time.monotonic() - started < 30, 'Confirmed exit timed out')
            await asyncio.sleep(.05)
        self.record.update(confirmed_exit=gesture, quit_seconds=round(qa.time.monotonic() - started, 3))
        require(not self.record['blocked_submissions'] and not self.record['route_errors'], 'Unexpected request')
        if self.record.get('close_cancelled'):
            # Prove restoration from the host's state file with a fresh browser
            # folder, independent of WebView2 cache surviving the first exit.
            # Preserve the old folder inside this owned disposable stage.
            profile = self.profile.resolve(strict=True)
            sandbox = self.host.parents[2].resolve(strict=True)
            browser = profile / 'webview2'
            archived = profile / 'webview2-first-boot'
            require(profile == Path(self.env['CATHORIZON_PROFILE_ROOT']).resolve(strict=True)
                    and profile.is_relative_to(sandbox) and browser.is_relative_to(sandbox)
                    and archived.is_relative_to(sandbox), 'Browser folder is outside the owned stage')
            require(not archived.exists(), 'First-boot browser archive already exists')
            qa.native.no_links(browser)
            until = qa.time.monotonic() + 6
            while True:
                try:
                    browser.rename(archived)
                    break
                except PermissionError:
                    require(qa.time.monotonic() < until, 'WebView2 retained its first-boot folder')
                    await asyncio.sleep(.1)
            browser.mkdir()
            self.record['fresh_browser_for_reopen'] = True


async def exercise(desktop, page, profile, workspace, env, report, output):
    qa.gui.Windows.configure(desktop.job.user, 'IsZoomed', [W.HWND], W.BOOL)
    previous.system_command(desktop.job, desktop.hwnd, 0xF030)
    async with asyncio.timeout(6):
        while not desktop.job.user.IsZoomed(desktop.hwnd):
            await asyncio.sleep(.05)
    status = await page.evaluate('''async directory => {
        const url = new URL('/api/location', location.origin);
        url.searchParams.set('location[directory]', directory);
        return (await fetch(url, {redirect:'error'})).status;
    }''', str(workspace))
    require(status == 200, 'Could not resolve disposable workspace')
    async with page.expect_response(lambda res: res.request.method == 'GET' and
                                    res.url.split('?', 1)[0] == desktop.origin + '/api/project') as projects:
        await page.goto(desktop.origin + '/', wait_until='load')
    require((await projects.value).ok, 'Could not refresh disposable projects')
    await page.get_by_role('button', name=re.compile('^(Nova sessão|New session)$', re.I)).first.click()
    await page.locator(qa.EDITOR).fill(qa.TEXT)
    draft_id = await qa.draft(page, qa.TEXT, workspace)
    document = await page.evaluate_handle('() => document')
    if output:
        await page.screenshot(path=output / 'draft.png')
    require(desktop.job.user.PostMessageW(desktop.hwnd, 0x10, 0, 0), 'Could not post owned WM_CLOSE')
    await answer(desktop, False)
    await qa.draft(page, qa.TEXT, workspace, draft_id)
    desktop.record['close_cancelled'] = True
    await page.keyboard.press('Alt+F4')
    await answer(desktop, False)
    await qa.draft(page, qa.TEXT, workspace, draft_id)
    desktop.record['alt_f4_cancelled'] = True
    await page.keyboard.press('Control+Shift+q')
    await answer(desktop, False)
    await qa.draft(page, qa.TEXT, workspace, draft_id)
    desktop.record['shortcut_cancelled'] = True
    previous.system_command(desktop.job, desktop.hwnd, 0xF020)
    await qa.wait_iconic(desktop.job, desktop.hwnd, True)
    record = report['single_exit_command'] = {}
    with qa.owned(desktop.host, profile, env, record, '--request-exit') as child:
        async with asyncio.timeout(10):
            while child.alive() or child.pids():
                require(not any(w['visible'] for w in child.window_records()), 'Exit command opened another app')
                require(not any(row['pid'] == child.pid and (row['state'] == 2 or row['remote_port'])
                                for row in qa.native.tcp_rows()), 'Exit command opened an unexpected connection')
                await asyncio.sleep(.02)
        accounting = ctypes.create_string_buffer(48)
        require(child.kernel.QueryInformationJobObject(child.job, 1, accounting, len(accounting), None),
                'Exit command job accounting unavailable')
        record['total_processes'] = W.DWORD.from_buffer(accounting, 36).value
        require(record['total_processes'] == 1, 'Exit command spawned another process')
    require(record['exit_code'] == 0, 'Exit command did not reach active profile')
    await qa.wait_iconic(desktop.job, desktop.hwnd, False)
    await answer(desktop, False)
    await qa.draft(page, qa.TEXT, workspace, draft_id)
    record['one_command_confirmed_and_cancelled'] = True
    for shortcut, name in ((False, 'second_process'), (True, 'activate_existing')):
        previous.system_command(desktop.job, desktop.hwnd, 0xF020)
        await qa.wait_iconic(desktop.job, desktop.hwnd, True)
        item = report[name] = {}
        await qa.probe(desktop.host, profile, env, item, shortcut=shortcut, primary=desktop.job, hwnd=desktop.hwnd)
        await qa.wait_iconic(desktop.job, desktop.hwnd, False)
        await desktop.identity(page, profile)
        require(await document.evaluate('previous => previous === document'), 'Document replaced')
        await qa.draft(page, qa.TEXT, workspace, draft_id)
        item.update(same_window=True, same_document=True, draft_preserved=True)
    require(not any(workspace.iterdir()), 'Workspace modified')
    await page.locator(qa.EDITOR).fill(qa.FINAL)
    return draft_id


if __name__ == '__main__':
    with patch.multiple(qa, VERSION=VERSION, Desktop=Desktop, exercise=exercise, environment=environment,
                        run=run, __file__=__file__, __doc__=__doc__):
        raise SystemExit(qa.main())
