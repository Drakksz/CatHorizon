#!/usr/bin/env python3
"""Exercise CatHorizon 0.10.0 window reuse, native quit and draft recovery.

Run on an offline Windows x64 desktop with WebView2, Python 3.13 and Playwright >=1.48.
Only --execute launches anything. Inputs are rebuilt files, not an installation
or a payload. The optional new evidence directory never contains the profile.
"""
from __future__ import annotations

import argparse
import asyncio
from contextlib import ExitStack, contextmanager
import ctypes
from ctypes import wintypes as W
from datetime import datetime, timezone
import http.client
import ipaddress
import json
import os
from pathlib import Path
import re
import socket
import subprocess
import tempfile
import time
import traceback
from urllib.parse import urlsplit

import smoke_installer_ui as gui
import smoke_native as native
from check_050_session_runtime import DISABLED_PLUGINS


ROOT = Path(__file__).resolve().parents[1]
VERSION = '0.10.0'
EDITOR = '[data-component=composer-editor]:visible'
TABS = 'opencode.window.gambiarra-v5-main.dat:tabs'
TEXT = 'Rascunho local não enviado: árvores e gatos.'
FINAL = TEXT + ' Última edição antes de sair.'
# Reviewed runtime inputs shared with 0.9.0. sidecar.rs overrides the disabled
# curl setting if its executable is adjacent. Check both helpers at source but
# stage only passive data. Whisper would start a server even without audio.
DEPS = {
    'tor/geoip': '5f0ebc505ad5a5b219f9c053ce6228c837669364349a1a70c236192dd99a1c3d',
    'tor/geoip6': 'd6bc775efb8f970afacbb702ea0c80dbf9e2add32232afcfe3f376a972503b56',
    'tor/tor.exe': 'da22856f95ee24f8ace4ad1ab04acbd818fd6c3042bc3cf8f1d7cc3fa3edcb2b',
    'impersonate/curl-impersonate.exe': '916551ba56031958049a69a903ee9a058e918b826d4c6667cd953d8dfc96247a',
}


class CheckFailed(RuntimeError):
    """Only fixed diagnostic messages are safe to include in the receipt."""


def require(condition, message):
    if not condition:
        raise CheckFailed(message)


def sha256(value):
    value = value.lower()
    if not re.fullmatch('[0-9a-f]{64}', value) or value in gui.ORIGINAL_HASHES:
        raise argparse.ArgumentTypeError('Supply the full SHA-256 of a rebuilt binary')
    return value


def arguments(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('--execute', action='store_true', required=True, help='Run both disposable desktop launches')
    parser.add_argument('--host', type=Path, required=True, help='Rebuilt desktop EXE')
    parser.add_argument('--host-sha256', type=sha256, required=True)
    parser.add_argument('--engine', '--engine-cli', type=Path, required=True, help='Compiled CLI with V5 assets')
    parser.add_argument('--engine-sha256', type=sha256, required=True)
    parser.add_argument('--deps', '--engine-deps', type=Path, required=True,
                        help='Non-installed engine/deps directory with reviewed tor and impersonate files')
    parser.add_argument('--output', type=Path, help='New private directory under analysis or Temp/opencode for result.json and two screenshots')
    parser.add_argument('--timeout', type=int, default=120, help='Per-boot startup deadline in seconds (10..180)')
    args = parser.parse_args(argv)
    if not 10 <= args.timeout <= 180 or args.host_sha256 == args.engine_sha256:
        parser.error('Expected 10..180 seconds and distinct host and engine hashes')
    return args


def checked_path(path, roots, *, file=True):
    path = path.absolute()
    require(any(root in path.parents for root in roots), 'Expected a local build, dependency or private QA path')
    require(not any(part == '..' or os.path.isreserved(part) for part in path.parts[1:]), 'Unsafe Windows path')
    return gui.safe_path(path, must_exist=file)


def stage(args, base, scratch, stack, report):
    roots = [ROOT / name for name in ('dist', 'native/desktop/target', 'source/.cathorizon-build', 'runtime', 'analysis')]
    roots.append(scratch)
    app = base / 'sandbox/stage/app'
    host, engine = app / 'CatHorizon.exe', app / 'engine/opencode-cli.exe'
    api = gui.Windows()
    files = []
    for source, target, pin in ((args.host, host, args.host_sha256), (args.engine, engine, args.engine_sha256)):
        native.copy_verified(checked_path(source, roots), target, pin)
        lock = stack.enter_context(gui.LockedImage(api, target))
        require(lock.fingerprint() == pin, 'Staged executable changed before locking')
        if target == engine:
            files.append(dict(path=engine.name, size=engine.stat().st_size, sha256=pin))
    # The builder's standalone dependency tree is read-only and never a source
    # for either executable that this test launches.
    dep_roots = [*roots, ROOT / 'recovered/vault/deps']
    for name, pin in DEPS.items():
        source = checked_path(args.deps / name, dep_roots)
        with gui.LockedImage(api, source) as lock:
            require(lock.fingerprint() == pin, f'Dependency SHA-256 differs: {name}')
            if name.endswith('.exe'):
                continue
            target = engine.parent / 'deps' / name
            target.parent.mkdir(parents=True, exist_ok=True)
            require(lock.copy(target) == pin, 'Dependency changed while staging')
        files.append(dict(path='deps/' + name, size=target.stat().st_size, sha256=pin))
    manifest = engine.parent / 'manifest.json'
    native.write_json(manifest, dict(schema_version=1, algorithm='sha256', files=files))
    report.update(verified_deps=DEPS, staged_engine_files=[item['path'] for item in files],
                  manifest_sha256=stack.enter_context(gui.LockedImage(api, manifest)).fingerprint())
    return host, engine


def reservation(port=0):
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        sock.bind(('127.0.0.1', port))
        return sock  # Never listen. Keep the proxy destination reserved for the entire test.
    except BaseException:
        sock.close()
        raise


def environment(base, engine, sink):
    plan = dict(environment={**native.REQUIRED_ENV, 'CATHORIZON_WARP_AUTOSTART': '0',
                'CATHORIZON_LOCAL_PROXY_AUTOSTART': '0', 'CATHORIZON_PROVIDER_PROXY_AUTOSTART': '0',
                'CATHORIZON_TOR_AUTO': '0', 'CATHORIZON_TOR_AUTOSTART': '0', 'CATHORIZON_IMPORT_OPENCODE': '0',
                'OPENCODE_FLAGS': '-schedules', 'LARPCODE_RETRY_FOREVER': '0'},
                configuration=dict(update='disable', warming=False, snapshots=False, experimental={'schedules': False},
                                   permissions=[dict(action='*', resource='*', effect='deny')],
                                   plugins=['-' + plugin for plugin in DISABLED_PLUGINS]))
    env, profile, _ = native.make_environment(base, plan, 0)
    proxy = f'http://127.0.0.1:{sink.getsockname()[1]}'
    switches, count = re.subn(r'--proxy-server=\S+', '--proxy-server=' + proxy, env['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS'])
    require(count == 1 and '--remote-debugging-port=0 ' in switches, 'Unexpected WebView2 launch switches')
    # Request local-only metrics in this disposable WebView. Continue checking
    # every sampled TCP endpoint, including while the browser shuts down.
    # An InPrivate session also makes the reopen test independent of browser
    # storage surviving process exit. The desktop state file remains in scope.
    switches += ' --metrics-recording-only --no-pings --incognito'
    env.update(HTTP_PROXY=proxy, HTTPS_PROXY=proxy, ALL_PROXY=proxy, LARPCODE_WARP_PROXY=proxy,
               CATHORIZON_WARP_PROXY=proxy, LARPCODE_REQUIRE_PROXY='1', CATHORIZON_PROFILE_ROOT=str(profile),
               WEBVIEW2_USER_DATA_FOLDER=str(profile / 'webview2'), WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=switches,
               TMPDIR=env['TEMP'], OPENCODE_DB=str(profile / 'data/opencode/opencode.db'))
    (profile / 'data/opencode').mkdir(exist_ok=True)
    native.whisper_candidates(engine, profile, env)
    return env, profile


@contextmanager
def owned(host, profile, env, record, *flags):
    """One suspended-start private job per invocation, including shortcut probes."""
    import _winapi

    # --activate-existing elects by LOCALAPPDATA, not by the executable's path.
    # Fail before CreateProcess if a probe could target a different profile.
    sandbox = host.parents[2]
    user = sandbox / 'user'
    local = user / 'AppData/Local'
    require(sandbox.name == 'sandbox' and sandbox.parent.name.startswith('ch0100-')
            and host == sandbox / 'stage/app/CatHorizon.exe' and profile == local / 'CatHorizon'
            and Path(env['USERPROFILE']) == user and Path(env['LOCALAPPDATA']) == local
            and Path(env['CATHORIZON_PROFILE_ROOT']) == profile
            and Path(env['WEBVIEW2_USER_DATA_FOLDER']) == profile / 'webview2',
            'Refusing to launch outside the staged desktop profile')
    native.no_links(host)
    native.no_links(profile / 'webview2')
    job = native.WindowsRun()
    try:
        cmd = subprocess.list2cmdline([str(host), *flags])
        job.process, thread, job.pid, _ = _winapi.CreateProcess(
            str(host), cmd, None, None, False, 0x4 | 0x400, env, str(profile), subprocess.STARTUPINFO())
        try:
            if not job.kernel.AssignProcessToJobObject(job.job, job.process):
                _winapi.TerminateProcess(job.process, 1)  # Still suspended, only the process just created.
                raise CheckFailed('Could not contain the suspended host')
            record.update(pid=job.pid, forced_cleanup=False)
            require(job.pid in job.pids() and Path(job.image(job.pid) or '') == host, 'Staged host identity mismatch')
            require(job.kernel.ResumeThread(thread) == 1, 'Could not resume the staged host')
        finally:
            _winapi.CloseHandle(thread)
        yield job
    finally:
        try:
            # Never use the historical cleanup's WM_CLOSE-as-exit assumption.
            if job.pids():
                record['forced_cleanup'] = True
                require(job.kernel.TerminateJobObject(job.job, 1), 'Private job termination failed')
                end = time.monotonic() + 5
                while job.pids() and time.monotonic() < end:
                    time.sleep(.05)
            record['remaining_processes'] = len(job.pids())
            if job.process and job.kernel.WaitForSingleObject(job.process, 1000) == 0:
                record['exit_code'] = _winapi.GetExitCodeProcess(job.process)
        finally:
            job.kernel.CloseHandle(job.job)
            if job.process:
                _winapi.CloseHandle(job.process)
    require(not record['forced_cleanup'] and not record['remaining_processes'], 'Private job did not drain naturally')


def main_window(job, expected=None):
    require(job.alive() and job.pid in job.pids(), 'Primary host is not running in its job')
    # Tao's event-dispatch HWND can carry WS_VISIBLE. It isn't an app window.
    visible = [w for w in job.window_records() if w['visible'] and not w['owner'] and not w['child_style']
               and w['class'] != 'Tao Thread Event Target']
    require(len(visible) == 1, 'Expected one visible main window for this host')
    window = visible[0]
    hwnd = window['hwnd']
    require(window['root'] == hwnd and window['title'] == 'CatHorizon' and window['class'] == 'Window Class'
            and expected in (None, hwnd), 'Tao window missing or replaced')
    gui.Windows.configure(job.user, 'IsIconic', [W.HWND], W.BOOL)
    return hwnd, bool(job.user.IsIconic(hwnd))


async def wait_iconic(job, hwnd, minimized):
    deadline = time.monotonic() + 8
    while main_window(job, hwnd)[1] != minimized:
        require(time.monotonic() < deadline, 'Window did not minimize' if minimized else 'Window did not restore')
        await asyncio.sleep(.05)
    await asyncio.sleep(.3)
    require(main_window(job, hwnd)[1] == minimized, 'Window state did not remain stable')


async def probe(host, profile, env, record, *, shortcut, primary=None, hwnd=None):
    flags = ['--activate-existing'] if shortcut else []
    expected = 0 if primary else 3
    with owned(host, profile, env, record, *flags) as child:
        deadline = time.monotonic() + 12
        record['tcp_samples'] = 0
        while child.alive() or child.pids():
            require(time.monotonic() < deadline, 'Secondary host did not exit')
            rows = native.tcp_rows()
            record['tcp_samples'] += 1
            require(not any(row['pid'] == child.pid and (row['state'] == 2 or row['remote_port']) for row in rows),
                    'Unexpected TCP activity in the activation probe')
            if child.alive():
                require(not any(w['visible'] or w['class'] == 'Window Class' for w in child.window_records()),
                        'Secondary process created a window')
            if primary:
                main_window(primary, hwnd)
            await asyncio.sleep(.01)
        # JOBOBJECT_BASIC_ACCOUNTING_INFORMATION.TotalProcesses also counts
        # descendants that terminated too quickly to appear in a PID sample.
        accounting = ctypes.create_string_buffer(48)
        require(child.kernel.QueryInformationJobObject(child.job, 1, accounting, len(accounting), None),
                'Secondary job accounting unavailable')
        record['total_processes'] = W.DWORD.from_buffer(accounting, 36).value
        require(record['total_processes'] == 1, 'Secondary process spawned descendants')
    require(record.get('exit_code') == expected, f'Expected secondary exit code {expected}')


def confirmed_exit(job, pid):
    # Job membership may outlast the image mapping during Windows teardown.
    # A missing image alone is never enough. Keep the original TCP sample.
    handle = job.kernel.OpenProcess(0x00100000, False, pid)  # SYNCHRONIZE
    if handle:
        try:
            if job.kernel.WaitForSingleObject(handle, 50) == 0:  # WAIT_OBJECT_0
                return True
        finally:
            job.kernel.CloseHandle(handle)
    return pid not in job.pids()


class Desktop:
    """Pin the two loopback listeners to the staged engine and owned WebView2."""

    def __init__(self, job, host, engine, env, port, record, protected_images=None):
        self.job, self.host, self.engine = job, host, engine
        self.protected_images = protected_images
        self.shell = Path(env['SystemRoot']) / 'System32/WindowsPowerShell/v1.0/powershell.exe'
        self.temp = Path(env['TEMP'])
        self.sink = urlsplit(env['HTTP_PROXY']).port
        self.port, self.record = port, record
        self.origin = self.engine_pid = self.cdp_pid = self.hwnd = None
        self.readiness_probe = None
        self.quitting = False
        record.update(tcp_samples=0, blocked_local=0, blocked_external=0, blocked_submissions=0, route_errors=0)

    def sample(self):
        # Snapshot listeners first: a WebView2 child may start between these
        # calls, but must belong to this job before we can use its endpoint.
        rows = native.tcp_rows()
        pids = self.job.pids()
        images = {pid: Path(image) for pid in pids if (image := self.job.image(pid))}
        # An exiting child may disappear between the Job and image queries.
        # A child still alive after a second query must have a known image.
        for pid in pids - images.keys():
            if image := self.job.image(pid):
                images[pid] = Path(image)
            else:
                require(pid not in self.job.pids() or (self.quitting and confirmed_exit(self.job, pid)),
                        'Unidentified live desktop process')
        for pid, image in images.items():
            require(image in (self.engine, self.shell) or (image == self.host and pid == self.job.pid)
                    or image.name.lower() in ('conhost.exe', 'msedgewebview2.exe'), 'Unexpected process in desktop job')
            if self.protected_images is not None:
                require(image in self.protected_images, 'Desktop process outside the verified firewall rules')
        engines = [pid for pid, image in images.items() if image == self.engine]
        require(len(engines) <= 1, 'Second engine process observed')
        self.record['tcp_samples'] += 1
        cdp = engine = None
        for row in rows:
            pid, port = row['pid'], row['local_port']
            if row['state'] == 2 and port == self.port and not self.quitting:
                require(pid in pids and images.get(pid, Path()).name.lower() == 'msedgewebview2.exe'
                        and row['local_address'] == '127.0.0.1', 'CDP listener is not our loopback WebView2')
                require(self.cdp_pid in (None, pid), 'CDP owner changed')
                cdp = self.cdp_pid = pid
            if pid not in pids:
                continue
            if row['state'] != 2:
                continue
            require(row['local_address'] == '127.0.0.1', 'Non-loopback listener in desktop job')
            if port == self.port or self.quitting:
                continue
            if pid == self.job.pid and not self.origin:
                continue  # Connection::allocate briefly reserves a port before starting the CLI.
            require(pid in engines and self.engine_pid in (None, pid), 'Unexpected listener or replaced engine')
            if self.readiness_probe is not None:
                require(self.readiness_probe == (pid, port), 'Startup destination differs from the staged engine')
                self.record['readiness_probe_matched'] = True
            origin = f'http://127.0.0.1:{port}'
            require(self.origin in (None, origin), 'Engine origin changed or extra listener opened')
            engine = self.engine_pid = pid
            self.origin = origin
        if not self.quitting:
            require(self.job.alive(), 'Host exited before native quit')
            require(cdp == self.cdp_pid and engine == self.engine_pid, 'Lost the original engine or WebView2 listener')
            if self.hwnd:
                main_window(self.job, self.hwnd)
        listeners = {(self.cdp_pid, self.port), (self.engine_pid, urlsplit(self.origin).port if self.origin else None)}
        destinations = {self.sink, *(port for _, port in listeners)}
        for row in rows:
            if row['pid'] not in pids or not row['remote_port']:
                continue
            remote = ipaddress.ip_address(row['remote_address'])
            address = getattr(remote, 'ipv4_mapped', None) or remote
            if not address.is_loopback:
                # Do not log the address, request, process arguments or profile.
                self.record['unexpected_tcp'] = dict(component=images.get(row['pid'], Path()).name,
                    family=address.version, unspecified=address.is_unspecified, public=address.is_global,
                    state=row['state'], port=row['remote_port'], quitting=self.quitting)
                raise CheckFailed('Non-loopback TCP in desktop job')
            if (row['pid'], row['local_port']) not in listeners and row['remote_port'] not in destinations:
                # The native host starts wait_ready immediately after spawning the
                # CLI. A SYN_SENT can precede its first LISTEN sample. Remember one
                # candidate only; never use it as an origin until ownership matches.
                if (not self.origin and not self.quitting and row['pid'] == self.job.pid and
                        len(engines) == 1 and row['state'] == 3 and row['remote_address'] == '127.0.0.1'):
                    probe = (engines[0], row['remote_port'])
                    require(self.readiness_probe in (None, probe), 'Multiple pre-listen destinations')
                    self.readiness_probe = probe
                    continue
                # Only report the owned component and port, never a URL or request.
                self.record['unexpected_local'] = dict(component=images.get(row['pid'], Path()).name,
                    destination=row['remote_port'], state=row['state'], engine_ready=bool(self.origin),
                    cdp_ready=bool(self.cdp_pid))
                raise CheckFailed('Unexpected loopback destination in desktop job')

    async def monitor(self):
        while True:
            self.sample()
            await asyncio.sleep(.15)

    async def endpoint(self):
        while True:
            self.sample()
            if self.cdp_pid:
                # No proxies, automatic redirects or discovery on unowned ports.
                conn = http.client.HTTPConnection('127.0.0.1', self.port, timeout=1)
                try:
                    conn.request('GET', '/json/version')
                    response = conn.getresponse()
                    require(response.status == 200, 'WebView2 discovery failed')
                    body = response.read(65537)
                    require(len(body) <= 65536, 'WebView2 discovery response exceeds 64 KiB')
                    endpoint = json.loads(body)['webSocketDebuggerUrl']
                    require(re.fullmatch(rf'ws://127\.0\.0\.1:{self.port}/devtools/browser/[\w-]+', endpoint),
                            'WebView2 did not advertise a local browser endpoint')
                    self.sample()
                    return endpoint
                except (OSError, http.client.HTTPException):
                    pass
                finally:
                    conn.close()
            await asyncio.sleep(.1)

    async def route(self, route):
        try:
            if not self.origin:
                self.sample()
            request = route.request
            uri = urlsplit(request.url)
            local = self.origin and f'{uri.scheme}://{uri.netloc}' == self.origin
            allowed = native.request_allowed(request.url, request.method, self.origin)[0]
            if local and request.method == 'POST':
                allowed = uri.path in ('/_larpcode/ui-state', '/api/worktree/refresh', '/api/rpc/opencode.goal/get')
            if uri.path.startswith(('/_cathorizon/', '/_larpcode/')) and re.search(
                    r'/(?:updates|jb-repository|provider-proxy|web-models|client-integrations|claude|media|unlimited)(?:/|$)', uri.path):
                allowed = False
            if allowed:
                return await route.continue_()
            self.record['blocked_local' if local else 'blocked_external'] += 1
            if request.method == 'POST' and uri.path.endswith(('/prompt', '/message', '/generate')):
                self.record['blocked_submissions'] += 1
            await route.abort('blockedbyclient')
        except Exception:
            if not self.quitting:
                self.record['route_errors'] += 1
                raise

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
            require(len(pages) <= 1, 'More than one WebView page')
            if pages and self.origin and pages[0].url.startswith(self.origin + '/') and '/auth/' not in pages[0].url:
                break
            await asyncio.sleep(.1)
        page = pages[0]
        page.set_default_timeout(15000)
        await page.wait_for_load_state('load')
        await page.locator('#cathorizon-window-quit').wait_for(state='visible')
        self.hwnd, minimized = main_window(self.job)
        require(not minimized, 'Desktop started minimized')
        self.record.update(hwnd=self.hwnd, engine_pid=self.engine_pid, cdp_pid=self.cdp_pid,
                           engine_port=urlsplit(self.origin).port)
        return page

    async def identity(self, page, profile):
        self.sample()
        require(page.context.pages == [page] and page.url.startswith(self.origin + '/'), 'WebView page replaced')
        info = await page.evaluate('''async origin => {
            const n = window.__CATHORIZON_NATIVE__;
            if (location.origin !== origin || n?.implementation !== 'independent-cathorizon-host' ||
                n.engine !== 'rust-webview2' || typeof n.quit !== 'function' || typeof n.workspaceGet !== 'function' ||
                typeof n.workspaceSet !== 'function' || typeof window.__CATHORIZON_FLUSH_UI__ !== 'function' ||
                !document.querySelector('#root')?.children.length || document.readyState !== 'complete') return null;
            const response = await fetch('/api/info', {cache:'no-store',redirect:'error'});
            if (!response.ok) return null;
            const data = await response.json();
            return {pid:data.pid, engine:data.version, host:n.version, tmp:data.paths?.tmp};
        }''', self.origin)
        require(info and info.get('pid') == self.engine_pid and info.get('tmp')
                and Path(os.path.normpath(info['tmp'])).is_relative_to(self.temp),
                'Unexpected engine PID, temporary directory or native bridge')
        require(all(info[k].split('+')[0] == VERSION for k in ('host', 'engine')), 'Host or engine version mismatch')
        network = read_json(profile / 'network-startup.json', 65536)
        require(network.get('skipped') is True and network.get('reason') == 'autostart disabled'
                and network.get('local_proxy', {}).get('skipped') is True, 'Network startup was not skipped')
        self.record['identity_verified'] = True

    async def quit(self, page):
        self.sample()
        self.quitting = True
        # Let quit() itself flush the last edit. Do not wait for the IPC reply:
        # the host can dispose the WebView before it reaches the JS caller.
        dispatched = await page.evaluate('''origin => {
            if (location.origin !== origin) return false;
            void window.__CATHORIZON_NATIVE__.quit();
            return true;
        }''', self.origin)
        require(dispatched, 'Native quit was not dispatched')
        started = time.monotonic()
        while self.job.alive() or self.job.pids():
            require(time.monotonic() - started < 30, 'Native quit timed out: check save result or owned dialog')
            if self.job.alive():
                require(not any(w['visible'] and w['class'] == '#32770' for w in self.job.window_records()),
                        'Native quit opened a dialog; check the final workspace and preference flush')
            await asyncio.sleep(.05)
        self.record['quit_seconds'] = round(time.monotonic() - started, 3)
        require(not self.record['blocked_submissions'] and not self.record['route_errors'], 'Unexpected submission or route failure')


def read_json(path, limit):
    gui.safe_path(path, must_exist=True)
    with path.open('rb') as stream:
        raw = stream.read(limit + 1)
    require(len(raw) <= limit, 'Unexpected profile file size')
    return json.loads(raw)


async def draft(page, text, workspace, expected=None):
    from playwright.async_api import Error, expect

    await expect(page.locator(EDITOR)).to_have_text(text, timeout=15000)
    await expect(page.locator('[data-titlebar-tab]:visible')).to_have_count(1)
    # Rendering can precede the debounced write. Return the matching snapshot
    # from the predicate so there is no second, potentially stale storage read.
    committed = '''key => {
        const id = new URLSearchParams(location.search).get('draftId');
        const tabs = JSON.parse(localStorage.getItem(key) || '[]');
        if (!id || location.pathname !== '/new-session' || !Array.isArray(tabs) || tabs.length !== 1) return null;
        const tab = tabs[0];
        return tab?.type === 'draft' && tab.server === location.origin && tab.draftID === id
            ? {id, directory:tab.directory} : null;
    }'''
    try:
        handle = await page.wait_for_function(committed, arg=TABS, polling='raf', timeout=5000)
    except Error as error:
        # Some Playwright versions use eval for wait_for_function. Keep the
        # WebView CSP intact and check the same predicate on animation frames.
        if 'unsafe-eval' not in str(error):
            raise
        async with asyncio.timeout(5):
            while not (tab := await page.evaluate(committed, TABS)):
                await page.evaluate('() => new Promise(requestAnimationFrame)')
    else:
        try:
            tab = await handle.json_value()
        finally:
            await handle.dispose()
    draft_id = tab['id']
    require(Path(tab['directory']) == workspace, 'Draft is outside the test workspace')
    require(draft_id and re.fullmatch('[a-zA-Z0-9_-]{1,200}', draft_id) and expected in (None, draft_id),
            'Draft identity or tab origin changed')
    return draft_id


async def exercise(desktop, page, profile, workspace, env, report, output):
    status = await page.evaluate('''async directory => {
        const url = new URL('/api/location', location.origin);
        url.searchParams.set('location[directory]', directory);
        return (await fetch(url, {redirect:'error'})).status;
    }''', str(workspace))
    require(status == 200, 'Could not resolve the empty disposable workspace')
    # The titlebar action is already clickable while the project list is empty.
    # Wait for this document's project refresh instead of clicking a second time.
    async with page.expect_response(lambda res: res.request.method == 'GET' and
                                    res.url.split('?', 1)[0] == desktop.origin + '/api/project') as projects:
        await page.goto(desktop.origin + '/', wait_until='load')
    response = await projects.value
    require(response.ok and isinstance(await response.json(), list), 'Home could not load the workspace list')
    await page.get_by_role('button', name=re.compile('^(Nova sessão|New session)$', re.I)).first.click()
    await page.locator(EDITOR).fill(TEXT)
    draft_id = await draft(page, TEXT, workspace)
    await desktop.identity(page, profile)
    document = await page.evaluate_handle('() => document')
    if output:
        await page.screenshot(path=output / 'draft.png')
    for shortcut, name in ((False, 'second_process'), (True, 'activate_existing')):
        report['step'] = name + '_wm_close'
        record = report[name] = {}
        job, hwnd = desktop.job, desktop.hwnd
        require(not main_window(job, hwnd)[1], 'Expected a restored window before WM_CLOSE')
        pid = W.DWORD()
        require(job.user.GetWindowThreadProcessId(hwnd, ctypes.byref(pid)) and pid.value == job.pid and job.alive(),
                'Window ownership changed before WM_CLOSE')
        require(job.user.PostMessageW(hwnd, 0x10, 0, 0), 'Could not post WM_CLOSE to this host')
        await wait_iconic(job, hwnd, True)
        record['wm_close_minimized'] = True
        report['step'] = name
        await probe(desktop.host, profile, env, record, shortcut=shortcut, primary=job, hwnd=hwnd)
        await wait_iconic(job, hwnd, False)
        await desktop.identity(page, profile)
        require(await document.evaluate('previous => previous === document'), 'WebView document replaced')
        await draft(page, TEXT, workspace, draft_id)
        record.update(same_window=True, same_document=True, same_engine=True, draft_preserved=True)
    require(not any(workspace.iterdir()), 'Test workspace modified')
    await page.locator(EDITOR).fill(FINAL)
    return draft_id


async def lifecycle(host, engine, profile, env, args, report, protected_images=None):
    from playwright.async_api import async_playwright

    draft_id = first_origin = None
    workspace = profile.parent / 'workspace'
    workspace.mkdir()
    # driver_environment replaces os.environ with the isolated profile.
    requested_cdp = os.environ.get('CATHORIZON_FIXED_CDP_PORT')
    with gui.driver_environment(env):
        async with async_playwright() as playwright:
            for phase in ('initial', 'reopen'):
                report['step'] = phase + '_startup'
                record = report[phase] = {}
                cdp_port = 0
                if requested_cdp:
                    require(requested_cdp.isdecimal() and 1024 <= int(requested_cdp) <= 65535,
                            'Invalid fixed CDP port')
                    cdp_port = int(requested_cdp)
                with reservation(cdp_port) as sock:
                    port = sock.getsockname()[1]
                    switches = env['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS'].replace(
                        '--remote-debugging-port=0 ', f'--remote-debugging-port={port} ')
                    child_env = dict(env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=switches)
                with owned(host, profile, child_env, record) as job:
                    desktop = Desktop(job, host, engine, child_env, port, record, protected_images)
                    async with asyncio.TaskGroup() as group:
                        monitor = group.create_task(desktop.monitor())
                        async with asyncio.timeout(args.timeout):
                            page = await desktop.attach(playwright)
                            await desktop.identity(page, profile)
                        if phase == 'initial':
                            first_origin = desktop.origin
                            report['step'] = 'new_draft'
                            draft_id = await exercise(desktop, page, profile, workspace, child_env, report, args.output)
                        else:
                            report['step'] = 'cross_origin_recovery'
                            require(desktop.origin != first_origin, 'Engine port reused: cross-origin recovery unproven')
                            await draft(page, FINAL, workspace, draft_id)  # No navigation, state injection or manual restore.
                            record.update(new_origin=True, active_draft_restored=True, final_edit_restored=True)
                            if args.output:
                                await page.screenshot(path=args.output / 'restored.png')
                        report['step'] = phase + '_native_quit'
                        await desktop.quit(page)
                        monitor.cancel()
                require(record.get('exit_code') == 0, 'Native quit did not exit cleanly')
                report['step'] = phase + '_saved_workspace'
                saved = read_json(profile / 'state/desktop-workspace.json', 8 * 1024 * 1024)
                require(saved['version'] == 1 and len(saved['tabs']) == 1 and saved['active'] == 0
                        and saved['tabs'][0].get('type') == 'draft' and saved['tabs'][0].get('draftID') == draft_id
                        and Path(saved['tabs'][0]['directory']) == workspace and saved['documents'],
                        'Native workspace lacks the active draft or editor document')
                record['native_workspace_saved'] = True
                report['step'] = phase + '_absent_probe'
                record['absent_probe'] = {}
                await probe(host, profile, child_env, record['absent_probe'], shortcut=True)


@contextmanager
def disposable_stage(parent):
    # WebView2 can briefly retain file handles after the job reports zero PIDs.
    directory = tempfile.TemporaryDirectory(prefix='ch0100-', dir=parent)
    try:
        yield Path(directory.name)
    finally:
        deadline = time.monotonic() + 5
        while True:
            try:
                directory.cleanup()
                break
            except PermissionError as exc:
                if exc.winerror not in (5, 32) or time.monotonic() >= deadline:
                    raise
                time.sleep(.1)


def run(args, report, *, containment=None):
    require(args.execute and os.name == 'nt' and ctypes.sizeof(ctypes.c_void_p) == 8, 'Windows x64 required')
    temp = gui.safe_path(Path(os.environ['LOCALAPPDATA']) / 'Temp', must_exist=False)
    scratch = gui.safe_path(temp / 'opencode', must_exist=False)
    if args.output:
        args.output = checked_path(args.output, [ROOT / 'analysis', scratch], file=False)
        args.output.mkdir(exist_ok=False)
        report['evidence_created'] = True
    report['step'] = 'stage'
    with disposable_stage(scratch if scratch.is_dir() else temp) as base:
        with ExitStack() as stack:
            host, engine = stage(args, base, scratch, stack, report)
            # Hosted QA must cover the locked copies, not their original paths.
            # The guard outlives both launches, the activation probes and cleanup.
            protected = None
            if containment is not None:
                report['step'] = 'isolation'
                protected = stack.enter_context(containment(host, engine, report))
                require(protected and {host, engine} <= protected, 'Staged executables not isolated')
            sink = stack.enter_context(reservation())
            env, profile = environment(base, engine, sink)
            asyncio.run(asyncio.wait_for(lifecycle(host, engine, profile, env, args, report, protected), 2 * args.timeout + 180))
    report['step'] = 'cleanup'
    require(not base.exists(), 'Disposable stage or profile retained')
    report.update(status='passed', step='complete', disposable_removed=True)


def failure_trace(error):
    """Record stack locations, including errors masked by temporary-directory cleanup."""
    trace = []
    while error and len(trace) < 8:
        frames = traceback.extract_tb(error.__traceback__)
        trace.append(dict(kind=type(error).__name__, winerror=getattr(error, 'winerror', None),
                          frames=[f'{Path(f.filename).name}:{f.lineno}:{f.name}' for f in frames[-7:]]))
        if isinstance(error, CheckFailed):
            trace[-1]['check'] = str(error)
        error = error.exceptions[0] if isinstance(error, BaseExceptionGroup) else error.__cause__ or error.__context__
    return trace


def main():
    args = arguments()
    report = dict(version=VERSION, status='failed', private=True, step='preflight', inprivate_requested=True,
                  utc=datetime.now(timezone.utc).isoformat(), tool_sha256=native.digest(__file__),
                  host_sha256=args.host_sha256, engine_sha256=args.engine_sha256,
                  limits=['Private WebView2 and one synthetic client draft; no installer, inference or global input.',
                          'Window and TCP observations are samples; foreground permission is not asserted.',
                          'App gates, a non-listening proxy and CDP after attachment are not an OS firewall or a DNS/UDP audit.'])
    try:
        run(args, report)
    except (Exception, KeyboardInterrupt) as error:
        report['failure_trace'] = failure_trace(error)
        while isinstance(error, BaseExceptionGroup):
            error = error.exceptions[0]
        # Browser exceptions may contain pairing URLs. Never copy their messages.
        report['error'] = str(error) if isinstance(error, CheckFailed) else type(error).__name__
    if report.get('evidence_created'):
        native.write_json(args.output / 'result.json', report)
    print(json.dumps(report, ensure_ascii=True))
    return 0 if report['status'] == 'passed' else 1


if __name__ == '__main__':
    raise SystemExit(main())
