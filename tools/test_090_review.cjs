const assert = require('node:assert/strict');
const { test } = require('node:test');
const { idle, isReview, transition } = require('../source/packages/v5-web/assets/_assets/cathorizon-enhancer-machine.js');

const draft = { text: 'Melhore o filtro.', delivery: { alternate: true } };
const first = { type: 'start', draft, attempt: 1 };
const loaded = { type: 'loaded', attempt: 1, mode: 'Auto' };
const proposal = { type: 'proposal', attempt: 1, detail: 'Continuação · Auto', automatic: true };
const send = { type: 'send', attempt: 2 };
const replay = (...events) => events.reduce(transition, idle);

test('a second Enter while preferences load cannot replace the requested delivery', () => {
  const waiting = replay(first);
  assert.equal(transition(waiting, { ...first, draft: { text: 'Outro pedido' }, attempt: 2 }), waiting);
  assert.equal(transition(waiting, { type: 'failed', attempt: 1 }), idle);
  assert.equal(transition(waiting, loaded).draft.delivery.alternate, true);
});

test('cancellation, changing session and disposal invalidate a late proposal', () => {
  const cancelled = replay(first, loaded, { type: 'reset' });
  const next = transition(cancelled, { ...first, attempt: 2 });
  assert.equal(transition(next, proposal), next);
  assert.equal(transition(next, { type: 'failed', attempt: 1 }), next);
  const disposed = transition(next, { type: 'dispose' });
  assert.equal(transition(disposed, { ...loaded, attempt: 2 }), disposed);
  assert.equal(transition(disposed, first), disposed);
});

test('direct send supersedes an unfinished rewrite and cannot be submitted twice', () => {
  for (const pending of [replay(first), replay(first, loaded)]) {
    const sending = transition(pending, send);
    assert.equal(sending.phase, 'sending');
    assert.equal(transition(sending, proposal), sending);
    assert.equal(transition(sending, { ...send, attempt: 3 }), sending);
    assert.equal(transition(sending, { type: 'failed', attempt: 2 }), idle);
    assert.equal(transition(sending, { type: 'sent', attempt: 2 }), idle);
  }
});

test('pausing or retrying a failed send never restarts the countdown', () => {
  const paused = replay(first, loaded, proposal, { type: 'pause' });
  assert.equal(transition(paused, { type: 'tick', attempt: 1 }), paused);
  const retry = transition(transition(paused, send), { type: 'failed', attempt: 2 });
  assert.equal(isReview(retry), true);
  assert.equal(retry.phase, 'ready');
  assert.equal(retry.draft, draft);
  assert.equal(transition(retry, { type: 'sent', attempt: 2 }), retry);
  assert.equal(transition(transition(retry, { ...send, attempt: 3 }), { type: 'sent', attempt: 3 }), idle);
});
