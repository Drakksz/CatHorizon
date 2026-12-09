const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { compileFunction } = require("node:vm");
const { pathToFileURL } = require("node:url");

const repo = path.resolve(__dirname, "../../..");
const assets = path.join(repo, "source/packages/v5-web/assets/_assets");
const moduleUrl = pathToFileURL(path.join(assets, "cathorizon-composer-actions.js")).href;
const complete = () => new Promise(resolve => setImmediate(resolve));
const textPart = content => ({ type: "text", content, start: 0, end: content.length });

async function fixture(text, browser = {}, queue) {
  const { createLocalComposerActions } = await import(moduleUrl);
  let parts = [textPart(text)];
  let context = [];
  let mode = "normal";
  let resets = 0;
  const messages = [];
  const state = {
    current: () => parts,
    context: { items: () => context },
    mode: { current: () => mode },
    reset() { resets++; parts = [textPart("")]; },
  };
  const actions = createLocalComposerActions(state, message => messages.push(message), queue, browser);
  return {
    actions, messages, state,
    get resets() { return resets; },
    draft: () => parts.map(p => p.content ?? "").join(""),
    type(value) { parts = [textPart(value)]; },
    setParts(value) { parts = value; },
    setContext(value) { context = value; },
    setMode(value) { mode = value; },
  };
}

test("both manual composer entry points try the local action before queue and model submission", () => {
  const v5 = fs.readFileSync(path.join(assets, "logo-C5YwOsu_.js"), "utf8");
  const alternate = fs.readFileSync(path.join(repo, "source/packages/app/src/composer/model.ts"), "utf8");
  for (const bundle of [v5, alternate]) {
    assert.match(bundle, /import \{ createLocalComposerActions \} from "[^"]*cathorizon-composer-actions\.js"/);
    assert.match(bundle, /onSubmit: (?:\(\w+\)|\w+) => \{\s*if \(localActions\.submit\(\)\) return/);
  }
});

test("the V5 send handler opens a local request with no model and leaves a normal queue edit on its original path", async () => {
  const bundle = fs.readFileSync(path.join(assets, "logo-C5YwOsu_.js"), "utf8").replace(/\r\n/g, "\n");
  const call = bundle.indexOf("K.submit(new Event(");
  const start = bundle.lastIndexOf("onSubmit: ", call) + "onSubmit: ".length;
  const end = bundle.indexOf(",\n          onStop:", call);
  assert.ok(start > 0 && call > start && end > call);
  const bindHandler = compileFunction("return (" + bundle.slice(start, end) + ")",
    ["localActions", "a", "t", "E", "j", "e", "ce", "S", "K"]);
  const calls = [];
  let isEditing = false;
  const queue = { editing: () => isEditing, undoing: () => false, confirmEdit: kind => calls.push(kind) };
  const f = await fixture("open YouTube", {__CATHORIZON_NATIVE__: {openExternal: url => calls.push(url)}}, queue);
  let connected = false;
  const send = bindHandler(f.actions, () => connected, {queue}, () => "normal", () => false, {}, () => ({}),
    f.state, { submit: () => calls.push("session") });
  send();
  assert.deepEqual(calls, ["https://www.youtube.com/"]);
  await complete();
  assert.equal(f.resets, 1);
  f.type("mensagem para o modelo");
  connected = true;
  send();
  isEditing = true;
  send({alternate: true});
  assert.deepEqual(calls, ["https://www.youtube.com/", "session", "steer"]);
});

test("one native invocation per pending submission and no replay on render", async () => {
  let resolve;
  const calls = [];
  const native = {openExternal(url) {
    calls.push(url);
    return new Promise(done => { resolve = done; });
  }};
  const f = await fixture("abra o YouTube", { __CATHORIZON_NATIVE__: native });
  assert.equal(f.actions.matches(), true);
  assert.deepEqual(calls, []);
  assert.equal(f.actions.submit(), true);
  assert.equal(f.actions.submit(), true);
  assert.deepEqual(calls, ["https://www.youtube.com/"]);
  assert.equal(f.draft(), "abra o YouTube");
  resolve();
  await complete();
  assert.equal(f.resets, 1);
  assert.equal(f.messages.at(-1).variant, "success");
  assert.equal(f.actions.submit(), false);
});

test("completing a pending launch preserves edits, new context or a changed mode", async () => {
  for (const edit of [
    f => f.type("nova pergunta"),
    f => f.setContext([{type: "file", path: "x.txt"}]),
    f => f.setMode("shell"),
  ]) {
    let done;
    const f = await fixture("open YouTube", {
      __CATHORIZON_NATIVE__: {openExternal: () => new Promise(resolve => { done = resolve; })},
    });
    assert.equal(f.actions.submit(), true);
    edit(f);
    done();
    await complete();
    assert.equal(f.resets, 0);
  }
});

test("native failure leaves the draft available for an explicit retry", async () => {
  let attempts = 0;
  const dir = "C:\\Projetos";
  const f = await fixture("abra a pasta " + dir, {__CATHORIZON_NATIVE__: {
    async openDirectory(value) {
      assert.equal(value, dir);
      if (++attempts === 1) throw new Error("Pasta inexistente");
    }
  }});
  assert.equal(f.actions.submit(), true);
  await complete();
  assert.equal(f.resets, 0);
  assert.match(f.messages.at(-1).description, /Pasta inexistente/);
  assert.equal(f.actions.submit(), true);
  await complete();
  assert.equal(f.resets, 1);
  assert.equal(attempts, 2);
});

test("reveal only selects the requested file; clipboard uses explicit, write-only text", async () => {
  const target = "C:\\Projetos\\teste.txt";
  const calls = [];
  const f = await fixture("mostre no Explorer " + target, {
    __CATHORIZON_NATIVE__: {revealPath: value => calls.push(["reveal", value])},
    navigator: {clipboard: {writeText: async value => calls.push(["copy", value])}},
  });
  assert.equal(f.actions.submit(), true);
  await complete();
  f.type("copie para a área de transferência: Café!");
  assert.equal(f.actions.submit(), true);
  await complete();
  assert.deepEqual(calls, [["reveal", target], ["copy", "Café!"]]);
});

test("unavailable desktop or clipboard consumes the command and keeps its text", async () => {
  for (const text of ["open folder C:\\Projetos", "copy to clipboard: abc"]) {
    const f = await fixture(text);
    assert.equal(f.actions.submit(), true);
    await complete();
    assert.equal(f.resets, 0);
    assert.equal(f.messages.at(-1).variant, "error");
    assert.ok(f.messages.at(-1).description);
  }
});

test("a browser opens a detached tab during the original gesture", async () => {
  const calls = [];
  const tab = {
    opener: {name: "CatHorizon"},
    location: {replace(value) { assert.equal(tab.opener, null); calls.push(value); }}
  };
  const f = await fixture("open YouTube", {open(url, target) {
    assert.equal(url, "about:blank");
    assert.equal(target, "_blank");
    calls.push("open");
    return tab;
  }});
  assert.equal(f.actions.submit(), true);
  assert.deepEqual(calls, ["open", "https://www.youtube.com/"]);
  await complete();
  assert.equal(f.resets, 1);
});

test("a blocked popup exposes an explicit fallback and retains the draft", async () => {
  const seen = [];
  const f = await fixture("open YouTube", {open: () => null, location: {assign: url => seen.push(url)}});
  assert.equal(f.actions.submit(), true);
  await complete();
  assert.equal(f.resets, 0);
  const warning = f.messages.at(-1);
  assert.equal(warning.variant, "error");
  assert.match(warning.actions[0].label, /nesta aba/);
  warning.actions[0].onClick();
  assert.deepEqual(seen, ["https://www.youtube.com/"]);
});

test("shell, attachments, mentions, context and ordinary conversation use the original pipeline", async () => {
  const f = await fixture("open YouTube");
  f.setMode("shell");
  assert.equal(f.actions.submit(), false);
  f.setMode("normal");
  f.setContext([{type: "quote"}]);
  assert.equal(f.actions.submit(), false);
  f.setContext([]);
  for (const part of [{type: "image"}, {type: "path", content: " "}, {type: "agent", content: ""}]) {
    f.setParts([textPart("open YouTube"), part]);
    assert.equal(f.actions.submit(), false);
  }
  f.type("Como o YouTube funciona?");
  assert.equal(f.actions.submit(), false);
  assert.deepEqual(f.messages, []);
  assert.equal(f.resets, 0);
});

test("a queue edit or undo never re-admits a local command or changes the existing queue", async () => {
  for (const transition of ["editing", "undoing"]) {
    let calls = 0;
    const queue = {editing: () => transition === "editing", undoing: () => transition === "undoing"};
    const f = await fixture("open YouTube", {__CATHORIZON_NATIVE__: { openExternal() { calls++; } }}, queue);
    assert.equal(f.actions.submit(), true);
    await complete();
    assert.equal(calls, 0);
    assert.equal(f.resets, 0);
    assert.equal(f.messages.at(-1).variant, "error");
  }
});
