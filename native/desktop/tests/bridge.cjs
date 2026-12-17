// Tests the independently written bridge only; no recovered JavaScript is executed.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

function context(origin = "http://127.0.0.1:43210", childFrame = false) {
  const messages = [];
  const listeners = new Map();
  const window = {
    ipc: { postMessage: raw => messages.push(JSON.parse(raw)) },
    addEventListener: (event, callback) => listeners.set(event, callback),
  };
  window.top = childFrame ? {} : window;
  const runtime = vm.createContext({ window, location: { origin, href: origin + "/project/session/fixture" },
    document: { baseURI: "https://foreign-base.example.test/" }, URL, console, setTimeout: () => 1, clearTimeout: () => {} });
  const configuration = { origin: "http://127.0.0.1:43210", token: "private-window-capability", version: "5.0.0+test" };
  const source = fs.readFileSync(path.join(__dirname, "../src/bridge.js"), "utf8").replaceAll("__BUILD_CONFIG__", JSON.stringify(configuration));
  vm.runInContext(source, runtime);
  return { window, messages, listeners, document: runtime.document };
}

test("native calls carry the real request envelope and settle from response envelopes", async () => {
  const { window, messages } = context();
  const promise = window.__GAMBIARRA_RUST__.saveFile({ defaultPath: "session.json" }, "actual content");
  const request = messages.shift();
  assert.equal(request.method, "saveFile");
  assert.deepEqual(request.params, { defaultPath: "session.json", content: "actual content" });
  assert.equal(request.token, "private-window-capability");
  window.__catHorizonIpcResolve({ id: request.id, ok: true, result: true, error: null });
  assert.equal(await promise, true);
  const cancelled = window.__GAMBIARRA_RUST__.saveFile({ defaultPath: "session.json" }, "actual content");
  window.__catHorizonIpcResolve({ id: messages.shift().id, ok: true, result: false, error: null });
  assert.equal(await cancelled, false);
  const rejected = window.__CATHORIZON_NATIVE__.themeGet();
  window.__catHorizonIpcResolve({ id: messages.shift().id, ok: false, result: null, error: "permission denied" });
  await assert.rejects(rejected, /permission denied/);
});

test("a chat folder action uses the directory-only native method", async () => {
  const { window, messages } = context();
  const folder = "C:\\Projetos\\Pasta com espaços";
  const promise = window.__CATHORIZON_NATIVE__.openDirectory(folder);
  const request = messages.shift();
  assert.equal(request.method, "openDirectory");
  assert.deepEqual(request.params, { path: folder });
  window.__catHorizonIpcResolve({ id: request.id, ok: true, result: { ok: true } });
  assert.deepEqual(await promise, { ok: true });
});

test("V5 file picker forwards extensions and preserves path arrays and cancellation", async () => {
  const { window, messages } = context();
  for (const selected of [["C:\\selected.json"], ["C:\\first.json", "C:\\second.json"], null]) {
    const promise = window.__GAMBIARRA_RUST__.pickFiles({ title: "Import", multiple: true, extensions: ["json"] });
    const request = messages.shift();
    assert.equal(request.method, "pickFiles");
    assert.deepEqual(request.params, { title: "Import", multiple: true, extensions: ["json"] });
    window.__catHorizonIpcResolve({ id: request.id, ok: true, result: selected, error: null });
    assert.deepEqual(await promise, selected);
  }
});

test("foreign origins and child frames receive no native capabilities", () => {
  assert.equal(context("https://example.com").window.__CATHORIZON_NATIVE__, undefined);
  assert.equal(context("http://127.0.0.1:43210", true).window.__CATHORIZON_NATIVE__, undefined);
});

function answer({ window, messages }, method, result = { ok: true }) {
  const request = messages.shift();
  assert.equal(request?.method, method);
  assert.equal(request.token, "private-window-capability");
  if (method !== "confirmDialog") assert.deepEqual(request.params, {});
  window.__catHorizonIpcResolve({ id: request.id, ok: true, result, error: null });
  return request.params;
}

function keydown({ listeners }, key, modifiers = {}) {
  let prevented = false, stopped = false;
  listeners.get("keydown")({ key, ...modifiers,
    preventDefault() { prevented = true; }, stopImmediatePropagation() { stopped = true; } });
  return prevented && stopped;
}

const nextTurn = () => new Promise(resolve => setImmediate(resolve));

test("minimize keeps work running without flushing or hijacking child window.close", async () => {
  const f = context();
  let writes = 0;
  f.window.__CATHORIZON_FLUSH_UI__ = () => { writes++; };
  assert.equal(f.window.close, undefined);
  for (const bridge of [f.window.__CATHORIZON_NATIVE__, f.window.electron.larpcode]) {
    const pending = bridge.minimize();
    answer(f, "minimize");
    assert.equal((await pending).ok, true);
  }
  assert.equal(f.messages.length, 0);
  assert.equal(writes, 0);
});

test("close and Alt+F4 confirm once, cancel without writes, then save before a single quit", async () => {
  for (const source of ["native", "legacy", "Alt+F4"]) {
    const f = context();
    let writes = 0, save;
    f.window.__CATHORIZON_FLUSH_UI__ = () => {
      writes++;
      return new Promise(resolve => { save = resolve; });
    };
    const close = source === "native" ? () => f.window.__CATHORIZON_NATIVE__.close()
      : source === "legacy" ? () => f.window.electron.larpcode.close()
      : () => keydown(f, "F4", { altKey: true });
    f.document.readyState = "loading";
    assert.equal(keydown(f, "F4", { altKey: true }), false);
    f.document.readyState = "complete";
    assert.equal(keydown(f, "F4", { altKey: true, ctrlKey: true }), false);
    const cancelled = close();
    close();
    assert.equal(keydown(f, "F4", { altKey: true, repeat: true }), true);
    assert.match(answer(f, "confirmDialog", false).message, /interrompe/);
    await cancelled;
    await nextTurn();
    assert.equal(writes, 0);
    assert.equal(f.messages.length, 0);
    const pending = close();
    answer(f, "confirmDialog", true);
    await nextTurn();
    assert.equal(writes, 1);
    close();
    assert.equal(f.messages.length, 0);
    save({ ok: true });
    await nextTurn();
    answer(f, "quit");
    await pending;
    await nextTurn();
    assert.equal(f.messages.length, 0);
  }
});

test("Ctrl+Shift+Q serializes confirmation, cancellation, a delayed save and a single quit", async () => {
  const f = context();
  const shortcut = () => keydown(f, "Q", { ctrlKey: true, shiftKey: true });
  let save;
  f.window.__CATHORIZON_FLUSH_UI__ = () => new Promise(resolve => { save = resolve; });
  assert.equal(keydown(f, "q", { ctrlKey: true }), false);
  assert.equal(shortcut(), true);
  shortcut();
  assert.match(answer(f, "confirmDialog", false).message, /interrompe/);
  await nextTurn();
  assert.equal(save, undefined);
  assert.equal(f.messages.length, 0);
  const taskbar = f.window.__CATHORIZON_NATIVE__.requestExit();
  shortcut();
  answer(f, "confirmDialog", true);
  await nextTurn();
  shortcut();
  assert.equal((await f.window.__CATHORIZON_NATIVE__.restart()).ok, false);
  assert.equal(f.messages.length, 0);
  save({ ok: true });
  await nextTurn();
  answer(f, "quit");
  await taskbar;
  assert.equal(f.messages.length, 0);
});

test("window controls remain usable with a saturated workspace request queue", async () => {
  const f = context();
  const host = f.window.__CATHORIZON_NATIVE__;
  const pending = Array.from({ length: 64 }, () => host.workspaceGet());
  const blocked = Promise.allSettled(pending);
  const minimize = host.minimize();
  const close = host.close();
  keydown(f, "q", { ctrlKey: true, shiftKey: true });
  const queued = f.messages.splice(0);
  for (const m of queued) f.window.__catHorizonIpcResolve({id:m.id, ok:true, result:m.method === 'confirmDialog' ? false : {ok:true}});
  await blocked;
  assert.equal((await minimize).ok, true);
  assert.equal((await close).ok, false);
  assert.deepEqual(queued.slice(-2).map(m => m.method), ['minimize', 'confirmDialog']);
  assert.ok(queued.length <= 64);
});

test("explicit quit and restart await the UI hook, and remain available on older frontends", async () => {
  for (const method of ["quit", "restart"]) {
    const f = context();
    const native = f.window.__CATHORIZON_NATIVE__;
    const legacy = native[method]();
    answer(f, method);
    assert.equal((await legacy).ok, true);
    let save;
    f.window.__CATHORIZON_FLUSH_UI__ = () => new Promise(resolve => { save = resolve; });
    const pending = native[method]();
    assert.equal(f.messages.length, 0);
    save();
    await nextTurn();
    answer(f, method);
    assert.equal((await pending).ok, true);
    assert.equal(f.messages.length, 0);
  }
});

test("a rejected or unsuccessful UI save requires a separate decision and allows retry", async () => {
  const f = context();
  for (const failure of [async () => { throw Error("fixture"); }, async () => ({ ok: false })]) {
    f.window.__CATHORIZON_FLUSH_UI__ = failure;
    const cancelled = f.window.__CATHORIZON_NATIVE__.quit();
    await nextTurn();
    assert.match(answer(f, "confirmDialog", false).title, /salvar/);
    assert.equal((await cancelled).ok, false);
    assert.equal(f.messages.length, 0);
  }
  const pending = f.window.__CATHORIZON_NATIVE__.restart();
  await nextTurn();
  assert.match(answer(f, "confirmDialog", true).message, /Reiniciar/);
  await nextTurn();
  answer(f, "restart");
  assert.equal((await pending).ok, true);
});

test("compatibility aliases expose this build and observed unavailable updater flags", async () => {
  const { window, messages, listeners } = context();
  assert.equal(window.__GAMBIARRA_RUST__, window.__CATHORIZON_NATIVE__);
  assert.equal(await window.electron.larpcode.appVersion(), "5.0.0+test");
  assert.equal((await window.electron.larpcode.updateStatus()).ready, false);
  assert.equal((await window.electron.larpcode.installUpdate()).ok, false);
  assert.equal("shieldHash" in window.__CATHORIZON_NATIVE__, false);
  assert.equal(Boolean(window.__GAMBIARRA_RUST__), true);
  assert.equal(typeof window.__GAMBIARRA_RUST__.version, "string");
  listeners.get("keydown")({ key: "F11", preventDefault() {} });
  const request = messages.shift();
  assert.equal(request.method, "toggleFullscreen");
  window.__catHorizonIpcResolve({ id: request.id, ok: true, result: { fullscreen: true }, error: null });
});

test("V5 update confirmation wraps the actual native answer in an ok object", async () => {
  const { window, messages } = context();
  for (const answer of [false, true]) {
    const confirmation = window.electron.larpcode.confirmUpdate({ version: "5.0.0" });
    const request = messages.shift();
    assert.equal(request.method, "confirmDialog");
    assert.deepEqual(request.params, { title: "CatHorizon", message: "Atualizar para v5.0.0?" });
    window.__catHorizonIpcResolve({ id: request.id, ok: true, result: answer, error: null });
    const result = await confirmation;
    assert.equal(typeof result, "object");
    assert.equal(result.ok, answer);
  }
});

test("launchVerifiedInstaller sends strict version IPC envelope from native and electron aliases", async () => {
  const { window, messages } = context();
  const p1 = window.__CATHORIZON_NATIVE__.launchVerifiedInstaller("0.2.0");
  const req1 = messages.shift();
  assert.equal(req1.method, "launchVerifiedInstaller");
  assert.deepEqual(req1.params, { version: "0.2.0" });
  assert.equal(req1.token, "private-window-capability");
  window.__catHorizonIpcResolve({ id: req1.id, ok: true, result: { ok: true, version: "0.2.0" }, error: null });
  assert.deepEqual(await p1, { ok: true, version: "0.2.0" });

  const p2 = window.electron.larpcode.launchVerifiedInstaller("0.2.1");
  const req2 = messages.shift();
  assert.equal(req2.method, "launchVerifiedInstaller");
  assert.deepEqual(req2.params, { version: "0.2.1" });
  window.__catHorizonIpcResolve({ id: req2.id, ok: false, result: null, error: "SHA-256 mismatch" });
  await assert.rejects(p2, /SHA-256 mismatch/);
});

test("installer handoff cannot overtake a draft save or silently discard an unsaved edit", async () => {
  const f = context();
  let complete;
  f.window.__CATHORIZON_FLUSH_UI__ = () => new Promise(resolve => { complete = resolve; });
  const pending = f.window.electron.larpcode.launchVerifiedInstaller("0.10.0");
  assert.equal((await f.window.__CATHORIZON_NATIVE__.quit()).ok, false);
  assert.equal(f.messages.length, 0);
  complete(false);
  await nextTurn();
  assert.match(answer(f, "confirmDialog", false).message, /atualizar/);
  await assert.rejects(pending, /cancelada/);
  assert.equal(f.messages.length, 0);
});

test("openWebsite opens Drakksz/CatHorizon GitHub repository", async () => {
  const { window, messages } = context();
  const promise = window.electron.larpcode.openWebsite();
  const request = messages.shift();
  assert.equal(request.method, "openExternal");
  assert.deepEqual(request.params, { url: "https://github.com/Drakksz/CatHorizon" });
  window.__catHorizonIpcResolve({ id: request.id, ok: true, result: { ok: true }, error: null });
  assert.deepEqual(await promise, { ok: true });
});

test("native documentation links resolve against the pinned engine origin", async () => {
  const { window, messages } = context();
  for (const [input, expected] of [
    ["/docs/", "http://127.0.0.1:43210/docs/"],
    ["/docs/#problemas", "http://127.0.0.1:43210/docs/#problemas"],
    ["docs/?q=rede#warp", "http://127.0.0.1:43210/docs/?q=rede#warp"],
    ["https://github.com/Drakksz/CatHorizon/issues", "https://github.com/Drakksz/CatHorizon/issues"],
    ["mailto:maintainer@example.test", "mailto:maintainer@example.test"],
  ]) {
    const pending = window.__CATHORIZON_NATIVE__.openExternal(input);
    const request = messages.shift();
    assert.equal(request.method, "openExternal");
    assert.equal(request.params.url, expected);
    window.__catHorizonIpcResolve({ id: request.id, ok: true, result: { ok: true } });
    assert.equal((await pending).ok, true);
  }
});

test("normalizing a relative external URL does not allow executable schemes or credentials", { timeout: 5000 }, async () => {
  const { window, messages } = context();
  for (const input of ["javascript:alert(1)", "file:///C:/private.txt", "data:text/html,fixture", "https://user:secret@example.test/", "/docs/\nprivate", "https://bad host.test", "", " ", "/docs/" + "x".repeat(8192), "/docs/" + "ç".repeat(1500), null, undefined, 42, {}]) {
    const pending = window.__CATHORIZON_NATIVE__.openExternal(input);
    assert.equal(messages.length, 0);
    await assert.rejects(pending);
  }
});
