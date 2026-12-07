const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const { stripTypeScriptTypes } = require('node:module');

const project = path.resolve(process.argv[2] ?? path.join(__dirname, '..'));
const files = ['source/packages/util/src/larpcode-bootstrap.ts', 'source/packages/core/src/larpcode-socks-dispatcher.ts'];
const sentinels = ['USER_SENTINEL_798', 'PASSWORD_SENTINEL_752', 'QUERY_SENTINEL_663', 'FRAGMENT_SENTINEL_153', 'PATH_SENTINEL_947', 'BODY_SENTINEL_481', 'COOKIE_SENTINEL_292', 'ERROR_SENTINEL_526'];
const url = `https://${sentinels[0]}:${sentinels[1]}@opencode.ai:8443/${sentinels[4]}?token=${sentinels[2]}#${sentinels[3]}`;
const proxy = `socks5h://${sentinels[0]}:${sentinels[1]}@[::1]:40000/${sentinels[4]}?token=${sentinels[2]}#${sentinels[3]}`;
const malformed = 'http://[' + sentinels.join('-');
const body = Buffer.from('data: {"text":"' + sentinels[5] + '"}\n\ndata: [DONE]\n\n');
let cases = 0;
function passed() { cases++; }
function checkLogs(logs) {
  for (const sentinel of sentinels) assert(!logs.join('').includes(sentinel), 'Sensitive sentinel reached diagnostics');
  passed();
}
function response() {
  const value = new Response(body, {status: 200, headers: {'content-type': 'text/event-stream'}});
  Object.defineProperty(value, 'url', {value: url});
  return value;
}
function context(file, options = {}) {
  const logs = [], nativeCalls = [], fetchCalls = [], agents = [], state = {router: null, captures: 0, dispatchRoutes: []};
  state.transportError = options.transportError ?? new Error(url + sentinels[7]);
  const fetchResponse = response(), nativeResponse = response();
  const chunks = [Buffer.from(body.subarray(0, 17)), Buffer.from(body.subarray(17))];
  for (const chunk of chunks) chunk.toString = () => { state.captures++; return Buffer.prototype.toString.call(chunk); };
  const responseHeaders = {'content-type': 'text/event-stream', 'x-ratelimit-remaining': '4', 'cf-ray': 'fixture-request', authorization: 'Bearer ' + sentinels[1], 'set-cookie': sentinels[6], 'x-secret-token': sentinels[2]};
  const controller = {}, trailers = {'x-private-trailer': sentinels[6]};
  class Agent {
    constructor(settings) { this.settings = settings; this.route = settings.connect ? 'TOR' : 'DIRECT'; agents.push(this); }
    dispatch(opts, handler) {
      state.dispatchRoutes.push(this.route);
      state.lastRoute = this.route; state.lastOptions = opts;
      if (this.route === 'TOR' && options.dispatchError) throw options.dispatchError;
      const headers = options.headerArray ? Object.entries(responseHeaders).flatMap(([key, value]) => [Buffer.from(key), Buffer.from(value)]) : responseHeaders;
      state.originalHeaders = headers;
      handler.onResponseStart?.(controller, 200, headers, 'OK');
      for (const chunk of chunks) handler.onResponseData?.(controller, chunk);
      handler.onResponseEnd?.(controller, trailers);
      return false;
    }
    async close() {}
    async destroy() {}
  }
  class Dispatcher {}
  const undici = {Agent, Dispatcher, setGlobalDispatcher: router => state.router = router, getGlobalDispatcher: () => state.router,
    fetch: async (input, init) => { fetchCalls.push({input, init}); if (options.fetchError) throw state.transportError; return fetchResponse; }};
  const tlsFixture = {connect: () => { throw new Error('Network access forbidden'); }};
  const sandbox = {
    Buffer, URL, Request, Response, Date,
    process: {env: {XDG_DATA_HOME: 'fixture-log-root', ...(options.proxy === undefined ? {HTTPS_PROXY: proxy} : options.proxy ? {HTTPS_PROXY: options.proxy} : {}), ...(options.requireProxy ? {LARPCODE_REQUIRE_PROXY: '1'} : {})},
      stderr: {write: value => logs.push(value)}, exit: code => state.exitCode = code},
    appendFileSync: (_file, value) => logs.push(value), mkdirSync: () => {}, readFileSync: () => { throw new Error('Profile reads forbidden'); },
    homedir: () => { throw new Error('Profile reads forbidden'); }, pathJoin: path.join, pathDirname: path.dirname,
    netConnect: () => { throw new Error('Network access forbidden'); }, openSocks5: () => { throw new Error('Network access forbidden'); },
    tlsMod: tlsFixture, fixtureTLS: tlsFixture, fixtureUndici: undici,
    installImpersonateFetchOverride: () => { if (options.installError) throw new Error(malformed + sentinels[7]); return {installed: true, reason: 'fixture-only'}; },
    LarpcodeSettings: {resolved: () => { if (options.settingsError) throw new Error(malformed + sentinels[7]); return {forceTor: options.forceTor !== false}; }},
    fetch: async (input, init) => { nativeCalls.push({input, init}); return nativeResponse; },
    setTimeout: () => { throw new Error('Timers/network access forbidden'); }, clearTimeout: () => {},
  };
  // Run the actual modules with only imports and external effects replaced.
  let code = stripTypeScriptTypes(fs.readFileSync(path.join(project, file), 'utf8'))
    .replace(/^export \* as [^\n]+\n/gm, '').replace(/^import [^\n]+\n/gm, '').replace(/^export /gm, '')
    .replaceAll('import("undici")', options.importError ? 'Promise.reject(new Error("' + sentinels[7] + '"))' : 'Promise.resolve(fixtureUndici)')
    .replaceAll('import("node:tls")', 'Promise.resolve(fixtureTLS)');
  if (options.transformCode) code = options.transformCode(code);
  vm.createContext(sandbox);
  const exports = file === files[0] ? '{diagnosticOrigin, torFetch}' : '{diagnosticOrigin, torFetch, installTorRoutingDispatcher, installGlobalFetchOverride}';
  vm.runInContext(code + '\nthis.fixtureApi = ' + exports + ';', sandbox, {filename: file, timeout: 5000});
  return {sandbox, logs, nativeCalls, fetchCalls, agents, state, controller, trailers, api: sandbox.fixtureApi, fetchResponse, nativeResponse};
}
async function runLogFixtures() {
  const init = {method: 'POST', body, headers: {authorization: 'Bearer ' + sentinels[1]}, signal: new AbortController().signal};
  for (const file of files) {
    const test = context(file);
    for (const [value, expected] of [[url, 'https://opencode.ai:8443'], [proxy, 'socks5h://[::1]:40000'], [malformed, '[invalid URL]'], ['data:text/plain,' + sentinels[5], '[invalid URL]']]) {
      assert.equal(test.api.diagnosticOrigin(value), expected); passed();
    }
    const actual = await test.api.torFetch(url, init);
    assert.equal(actual, test.fetchResponse);
    assert.equal(test.fetchCalls[0].input, url);
    assert.equal(test.fetchCalls[0].init.body, body);
    assert.equal(test.fetchCalls[0].init.headers, init.headers);
    assert.equal(test.fetchCalls[0].init.signal, init.signal);
    assert.deepEqual(Buffer.from(await actual.arrayBuffer()), body); passed();
    checkLogs(test.logs);
    if (file === files[0]) {
      assert(test.logs.some(line => line.includes('proxy=socks5h://[::1]:40000'))); passed();
      await test.sandbox.fetch(malformed, init);
      assert.equal(test.nativeCalls.at(-1).input, malformed); checkLogs(test.logs);
      const privateUrl = 'http://127.0.0.1:8787/' + sentinels[4] + '?key=' + sentinels[2];
      const before = test.fetchCalls.length;
      assert.equal(await test.sandbox.fetch(privateUrl, init), test.nativeResponse);
      assert.equal(test.fetchCalls.length, before);
      assert.equal(test.nativeCalls.at(-1).input, privateUrl); passed();
      const invalid = context(file, {proxy: malformed, forceTor: false, installError: true});
      assert(invalid.logs.some(line => line.includes('proxy=[invalid URL]'))); checkLogs(invalid.logs);
      checkLogs(context(file, {settingsError: true}).logs);
      assert.equal(context(file, {proxy: '', forceTor: false, requireProxy: true}).state.exitCode, 17); passed();
    }
  }
  for (const headerArray of [false, true]) {
    const test = context(files[1], {headerArray});
    assert.equal((await test.api.installTorRoutingDispatcher()).installed, true);
    const chunks = [], observed = {};
    const handler = {
      onResponseStart(controller, status, headers, statusMessage) { assert.equal(this, handler); Object.assign(observed, {controller, status, headers, statusMessage}); },
      onResponseData(controller, chunk) { assert.equal(this, handler); assert.equal(controller, test.controller); chunks.push(Buffer.from(chunk)); return false; },
      onResponseEnd(controller, trailers) { assert.equal(this, handler); assert.equal(controller, test.controller); assert.equal(trailers, test.trailers); },
    };
    const originalData = handler.onResponseData;
    const options = {origin: url, path: '/' + sentinels[4] + '?token=' + sentinels[2] + '#' + sentinels[3], method: 'POST', body};
    assert.equal(test.state.router.dispatch(options, handler), false);
    assert.equal(test.state.lastRoute, 'TOR'); assert.equal(test.state.lastOptions, options);
    assert.equal(handler.onResponseData, originalData); assert.equal(observed.headers, test.state.originalHeaders);
    assert.equal(observed.status, 200); assert.equal(test.state.captures, 0); assert.deepEqual(Buffer.concat(chunks), body); passed();
    assert(test.logs.some(line => line.includes('response status=200') && line.includes('x-ratelimit-remaining') && line.includes('fixture-request'))); passed();
    checkLogs(test.logs);
    const direct = {origin: 'http://127.0.0.1:8787', path: '/' + sentinels[4] + '?token=' + sentinels[2], body};
    test.state.router.dispatch(direct, {});
    assert.equal(test.state.lastRoute, 'DIRECT'); assert.equal(test.state.lastOptions, direct); passed();
    test.state.router.dispatch({origin: {toString() {throw new Error(malformed + sentinels[7]);}}}, {});
    assert.equal(test.state.lastRoute, 'DIRECT'); checkLogs(test.logs);
    test.api.installGlobalFetchOverride();
    await test.sandbox.fetch(malformed, init);
    assert.equal(test.nativeCalls.at(-1).input, malformed); checkLogs(test.logs);
  }
  for (const file of files) {
    const test = context(file, {fetchError: true});
    if (file === files[1]) test.api.installGlobalFetchOverride();
    await assert.rejects(test.sandbox.fetch(url, init), error => error === test.state.transportError);
    assert.equal(test.nativeCalls.length, 0); assert.equal(test.fetchCalls.length, 1); passed();
    checkLogs(test.logs);
  }
  const unavailable = context(files[1], {importError: true});
  const error = await unavailable.api.installTorRoutingDispatcher();
  assert.equal(error.installed, false); assert(!error.reason.includes(sentinels[7])); passed();
  console.log(JSON.stringify({success: true, cases, sentinel_values: sentinels.length, response_bytes_unchanged: true,
    streaming_handler_identity_preserved: true, response_body_captures: 0, url_headers_body_signal_forwarded_intact: true,
    private_loopback_route_preserved: true, network_requests: 0, real_profile_access: false, filesystem_writes: 0, child_processes_started: 0}));
}

module.exports = {context, files, url, proxy, malformed, body, sentinels};
if (require.main === module) runLogFixtures().catch(error => { console.error(error); process.exitCode = 1; });
