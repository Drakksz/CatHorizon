#!/usr/bin/env python3
"""Windows x64 QA for the native title bar and the Exit task in 0.10.1.

Reuses the isolated jobs, file pins, TCP guard and cross-origin draft checks.
Only addresses the windows of the host created by this test. No global input.
Explorer's visual presentation is outside the scope of this test.
"""
import asyncio
import ctypes
from ctypes import wintypes as W
from unittest.mock import patch

import check_0100_native as qa

VERSION = '0.10.1'
require = qa.require
base_exercise = qa.exercise


def system_command(job, hwnd, command):
    qa.main_window(job, hwnd)
    require(job.user.PostMessageW(hwnd, 0x0112, command, 0), 'Main window system command failed')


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
                    and dialogs[0]['title'] == 'Sair do CatHorizon?', 'Unexpected exit dialog or owner')
            dialog = dialogs[0]['hwnd']
            labels = []
            @child_callback
            def read_label(child, _):
                owner = W.DWORD()
                job.user.GetWindowThreadProcessId(child, ctypes.byref(owner))
                if owner.value != job.pid or job.user.GetAncestor(child, 2) != dialog:
                    return 1
                # GetWindowTextW cannot read a control belonging to another process.
                text = ctypes.create_unicode_buffer(512)
                length = ctypes.c_size_t()
                if job.user.SendMessageTimeoutW(child, 0x000D, len(text), ctypes.addressof(text),
                                                0x0002, 500, ctypes.byref(length)) and length.value:
                    labels.append(text.value)
                return 1
            job.user.EnumChildWindows(dialog, read_label, 0)
            require(any('Para mantê-las, minimize pelo X da janela.' in text for text in labels),
                    'Expected the normal save-before-exit confirmation, not the fallback dialog')
            desktop.record['normal_confirmation'] = True
            button = job.user.GetDlgItem(dialog, 6 if accept else 7)  # IDYES / IDNO
            pid = W.DWORD()
            require(button and job.user.GetWindowThreadProcessId(button, ctypes.byref(pid)) and pid.value == job.pid
                    and job.user.GetAncestor(button, 2) == dialog, 'Expected owned Yes/No dialog button')
            if accept:
                desktop.quitting = True
            require(job.user.PostMessageW(button, 0x00F5, 0, 0), 'Could not click owned dialog button')
            while job.alive() and any(w['hwnd'] == dialog and w['visible'] for w in job.window_records()):
                require(qa.time.monotonic() < deadline, 'Exit dialog stayed open')
                await asyncio.sleep(.05)
            return
        await asyncio.sleep(.05)
    raise qa.CheckFailed('No native exit confirmation')


class Desktop(qa.Desktop):
    def __init__(self, job, host, engine, env, port, record, protected_images=None):
        super().__init__(job, host, engine, env, port, record, protected_images)
        self.env = env

    async def attach(self, playwright):
        async def block_socket(ws):
            await ws.close(code=1008, reason='Offline smoke')

        browser = await playwright.chromium.connect_over_cdp(await self.endpoint(), timeout=15000)
        self.sample()
        require(len(browser.contexts) == 1, 'Expected one private WebView2 context')
        context = browser.contexts[0]
        await context.route('**/*', self.route)
        await context.route_web_socket('**/*', block_socket)
        while True:
            pages = context.pages
            require(len(pages) <= 1, 'Unexpected WebView window')
            if pages and self.origin and pages[0].url.startswith(self.origin + '/') and '/auth/' not in pages[0].url:
                break
            await asyncio.sleep(.1)
        page = pages[0]
        page.set_default_timeout(15000)
        await page.wait_for_load_state('load')
        await page.locator('header[data-slot=titlebar-v2]').first.wait_for(state='attached')
        require(await page.evaluate('''() => typeof window.__CATHORIZON_NATIVE__?.requestExit === 'function'
            && !document.querySelector('#cathorizon-window-controls,#cathorizon-window-quit,#cathorizon-window-close')'''),
            'Missing taskbar callback or duplicate window controls')
        self.hwnd, minimized = qa.main_window(self.job)
        require(not minimized, 'Desktop started minimized')
        self.record.update(no_internal_buttons=True, hwnd=self.hwnd, engine_pid=self.engine_pid,
                           cdp_pid=self.cdp_pid, engine_port=qa.urlsplit(self.origin).port)
        return page

    async def exit_task(self, accept):
        job, hwnd = self.job, self.hwnd
        require(qa.main_window(job, hwnd)[1], 'Exit must start minimized')
        probe = {}
        with qa.owned(self.host, self.profile, self.env, probe, '--request-exit') as child:
            async with asyncio.timeout(10):
                while child.alive() or child.pids():
                    require(not any(w['visible'] for w in child.window_records()), 'Exit task opened another app')
                    require(not any(row['pid'] == child.pid and (row['state'] == 2 or row['remote_port'])
                                    for row in qa.native.tcp_rows()), 'Unexpected TCP activity in exit task')
                    await asyncio.sleep(.02)
        require(probe['exit_code'] == 0, 'Exit task did not signal the running profile')
        await qa.wait_iconic(job, hwnd, False)
        await answer(self, accept)
        self.record['exit_confirmed' if accept else 'exit_cancelled'] = True

    async def identity(self, page, profile):
        self.profile = profile
        return await super().identity(page, profile)

    async def quit(self, page):
        self.sample()
        system_command(self.job, self.hwnd, 0xF060)  # SC_CLOSE, as on the native X
        await qa.wait_iconic(self.job, self.hwnd, True)
        self.record['system_close_minimized'] = True
        started = qa.time.monotonic()
        await self.exit_task(True)
        while self.job.alive() or self.job.pids():
            require(qa.time.monotonic() - started < 30, 'Exit did not drain the owned job')
            require(not any(w['visible'] and w['class'] == '#32770' for w in self.job.window_records()),
                    'Unexpected unsaved state dialog')
            await asyncio.sleep(.05)
        self.record['quit_seconds'] = round(qa.time.monotonic() - started, 3)
        require(not self.record['blocked_submissions'] and not self.record['route_errors'], 'Unexpected submission or route failure')


async def exercise(desktop, page, profile, workspace, env, report, output):
    job, hwnd = desktop.job, desktop.hwnd
    qa.gui.Windows.configure(job.user, 'IsZoomed', [W.HWND], W.BOOL)
    system_command(job, hwnd, 0xF030)  # SC_MAXIMIZE
    async with asyncio.timeout(6):
        while not job.user.IsZoomed(hwnd):
            await asyncio.sleep(.05)
    draft_id = await base_exercise(desktop, page, profile, workspace, env, report, output)
    require(job.user.IsZoomed(hwnd), 'Reactivation lost maximized state')
    desktop.record['maximized_restored'] = True
    await page.keyboard.press('Alt+F4')
    await qa.wait_iconic(job, hwnd, True)
    desktop.record['alt_f4_minimized'] = True
    await desktop.exit_task(False)
    await desktop.identity(page, profile)
    await qa.draft(page, qa.FINAL, workspace, draft_id)
    await page.keyboard.press('Control+Shift+q')
    await answer(desktop, False)
    await qa.draft(page, qa.FINAL, workspace, draft_id)
    desktop.record['shortcut_cancelled'] = True
    return draft_id


def bindings():
    return patch.multiple(qa, VERSION=VERSION, Desktop=Desktop, exercise=exercise, __file__=__file__, __doc__=__doc__)


if __name__ == '__main__':
    with bindings():
        raise SystemExit(qa.main())
