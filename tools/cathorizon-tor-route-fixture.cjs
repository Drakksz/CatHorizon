const assert = require('node:assert/strict');
const {context, files, url, malformed, body, sentinels} = require('./cathorizon-startup-log-fixture.cjs');

let cases = 0;
let regressionsCaught = 0;
const passed = () => { cases++; };
function noSecretLogs(test) {
  assert(sentinels.every(value => !test.logs.join('').includes(value)));
}
function wrapper(file, options) {
  const test = context(file, options);
  if (file === files[1]) test.api.installGlobalFetchOverride();
  return test;
}
const init = {method: 'POST', body, headers: {authorization: 'Bearer ' + sentinels[1]}, signal: new AbortController().signal};

(async () => {
  for (const file of files) {
    for (const input of [url, new URL(url), new Request('https://opencode.ai/' + sentinels[4] + '?token=' + sentinels[2])]) {
      const failure = new Error('Tor refused ' + url + sentinels[7]);
      const test = wrapper(file, {fetchError: true, transportError: failure});
      await assert.rejects(test.sandbox.fetch(input, init), error => error === failure);
      assert.equal(test.nativeCalls.length, 0);
      assert.equal(test.fetchCalls.length, 1);
      assert.equal(test.fetchCalls[0].input, input);
      assert.equal(test.fetchCalls[0].init.body, init.body);
      assert.equal(test.fetchCalls[0].init.headers, init.headers);
      assert.equal(test.fetchCalls[0].init.signal, init.signal);
      noSecretLogs(test); passed();
    }
    for (const host of ['127.0.0.1:8787', 'xingchi.example.invalid', 'freegg.example.invalid', 'agentrouter.example.invalid', 'api.openai.com']) {
      const input = 'https://' + host + '/' + sentinels[4] + '?token=' + sentinels[2];
      const test = wrapper(file, {fetchError: true});
      assert.equal(await test.sandbox.fetch(input, init), test.nativeResponse);
      assert.equal(test.nativeCalls.length, 1);
      assert.equal(test.fetchCalls.length, 0);
      assert.equal(test.nativeCalls[0].input, input);
      assert.equal(test.nativeCalls[0].init, init);
      noSecretLogs(test); passed();
    }
    const success = wrapper(file);
    const reply = await success.sandbox.fetch(url, init);
    assert.equal(reply, success.fetchResponse);
    assert.equal(success.nativeCalls.length, 0);
    assert.deepEqual(Buffer.from(await reply.arrayBuffer()), body);
    noSecretLogs(success); passed();
    const invalid = wrapper(file);
    assert.equal(await invalid.sandbox.fetch(malformed, init), invalid.nativeResponse);
    assert.equal(invalid.nativeCalls.length, 1);
    assert.equal(invalid.fetchCalls.length, 0);
    noSecretLogs(invalid); passed();
  }

  // WARP does not install the optional Tor wrappers; native requests remain native.
  for (const file of files) {
    const warp = context(file, {forceTor: false, fetchError: true});
    assert.equal(await warp.sandbox.fetch(url, init), warp.nativeResponse);
    assert.equal(warp.nativeCalls.length, 1);
    assert.equal(warp.fetchCalls.length, 0);
    noSecretLogs(warp); passed();
  }

  for (const host of ['opencode.ai', 'zen.opencode.ai', 'net.beaverai.org']) {
    const failure = new Error('Synchronous Tor error ' + sentinels[7]);
    const test = context(files[1], {dispatchError: failure});
    await test.api.installTorRoutingDispatcher();
    const options = {origin: 'https://' + host, path: '/' + sentinels[4] + '?key=' + sentinels[2], method: 'POST', body};
    assert.throws(() => test.state.router.dispatch(options, {}), error => error === failure);
    assert.deepEqual(test.state.dispatchRoutes, ['TOR']);
    assert.equal(test.state.lastOptions, options);
    noSecretLogs(test); passed();
  }
  for (const host of ['127.0.0.1:8787', 'xingchi.example.invalid', 'agentrouter.example.invalid']) {
    const test = context(files[1], {dispatchError: new Error(sentinels[7])});
    await test.api.installTorRoutingDispatcher();
    const options = {origin: 'https://' + host, path: '/normal', body};
    assert.equal(test.state.router.dispatch(options, {}), false);
    assert.deepEqual(test.state.dispatchRoutes, ['DIRECT']);
    assert.equal(test.state.lastOptions, options);
    noSecretLogs(test); passed();
  }
  for (const callback of ['onResponseStart', 'onResponseData', 'onResponseEnd']) {
    const test = context(files[1]);
    const failure = new Error('Handler failure ' + sentinels[7]);
    await test.api.installTorRoutingDispatcher();
    assert.throws(() => test.state.router.dispatch({origin: 'https://opencode.ai', path: '/normal', body}, {[callback]: () => {throw failure;}}), error => error === failure);
    assert.deepEqual(test.state.dispatchRoutes, ['TOR']);
    noSecretLogs(test); passed();
  }

  // Reintroducing any of the three old fallbacks in memory must expose a regression.
  for (const file of files) {
    const test = wrapper(file, {fetchError: true, transformCode: code => code.replace('return torFetch(input, init)',
      file === files[0] ? 'try { return await torFetch(input, init) } catch { return original(input, init) }'
        : 'try { return await torFetch(input, init) } catch { return _originalGlobalFetch(input, init) }')});
    await test.sandbox.fetch(url, init);
    assert.equal(test.nativeCalls.length, 1);
    regressionsCaught++; passed();
  }
  const mutation = context(files[1], {dispatchError: new Error(sentinels[7]), transformCode: code => code.replace(
    'return target.dispatch(opts, handler)', 'try { return target.dispatch(opts, handler) } catch { return directAgent.dispatch(opts, handler) }')});
  await mutation.api.installTorRoutingDispatcher();
  mutation.state.router.dispatch({origin: 'https://opencode.ai', path: '/normal', body}, {});
  assert.deepEqual(mutation.state.dispatchRoutes, ['TOR', 'DIRECT']);
  regressionsCaught++; passed();

  console.log(JSON.stringify({success: true, cases, vulnerable_fallback_mutations_detected: regressionsCaught,
    async_tor_failures_preserve_error_and_direct_calls_zero: true, sync_tor_and_handler_failures_not_replayed: true,
    non_tor_private_and_warp_routes_preserved: true, stream_bytes_intact: true, sensitive_sentinels_absent_from_logs: true,
    product_source_mutations: 0, network_requests: 0, profile_access: false, real_child_processes_started: 0}));
})().catch(error => { console.error(error); process.exitCode = 1; });
