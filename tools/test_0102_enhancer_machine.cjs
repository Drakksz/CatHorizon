const assert = require('node:assert/strict');
const { test } = require('node:test');
const { idle, transition } = require(process.env.CATHORIZON_ENHANCER_MACHINE ||
  '../source/packages/v5-web/assets/_assets/cathorizon-enhancer-machine.js');

const draft = Object.freeze({ text: 'faz um painel de vendas', delivery: { alternate: true } });
function review(automatic = false, retryable = true) {
  return [
    { type: 'start', attempt: 1, draft },
    { type: 'loaded', attempt: 1, mode: 'Auto' },
    { type: 'proposal', attempt: 1, detail: 'Revisão local sem IA', automatic, retryable },
  ].reduce(transition, idle);
}

test('retry keeps the authored draft and queue delivery, then failure restores a paused review', () => {
  for (const automatic of [false, true]) {
    const initial = review(automatic);
    const retry = transition(initial, { type: 'retry', attempt: 2 });
    assert.equal(retry.phase, 'loading');
    assert.equal(retry.draft, draft);
    assert.equal(retry.draft.delivery.alternate, true);
    const rewriting = transition(retry, { type: 'loaded', attempt: 2, mode: 'Auto' });
    for (const pending of [retry, rewriting]) {
      const restored = transition(pending, { type: 'failed', attempt: 2 });
      assert.equal(restored.phase, 'ready');
      assert.equal(restored.seconds, 0);
      assert.equal(restored.detail, initial.detail);
      assert.equal(restored.retryable, true);
      assert.equal(restored.draft, draft);
      assert.equal(transition(restored, { type: 'proposal', attempt: 2, detail: 'Late' }), restored);
    }
  }
});

test('retry requires a retryable review, and reset or disposal invalidates a pending result', () => {
  for (const state of [idle, review(false, false), transition(idle, { type: 'dispose' })]) {
    assert.equal(transition(state, { type: 'retry', attempt: 2 }), state);
  }
  const loading = transition(review(), { type: 'retry', attempt: 2 });
  assert.equal(transition(loading, { type: 'retry', attempt: 3 }), loading);
  for (const type of ['reset', 'dispose']) {
    const ended = transition(loading, { type });
    assert.equal(transition(ended, { type: 'loaded', attempt: 2, mode: 'Auto' }), ended);
    assert.equal(transition(ended, { type: 'proposal', attempt: 2, detail: 'Late' }), ended);
  }
});

test('successful retry can stay manual; failed delivery retains the local recovery action', () => {
  const initial = review(true);
  const rewriting = transition(transition(initial, { type: 'retry', attempt: 2 }),
    { type: 'loaded', attempt: 2, mode: 'Auto' });
  const complete = transition(rewriting, { type: 'proposal', attempt: 2, detail: 'IA remota', automatic: false });
  assert.equal(complete.phase, 'ready');
  assert.equal(complete.retryable, false);
  assert.equal(complete.previous, undefined);
  assert.equal(complete.draft, draft);
  const failed = transition(transition(initial, { type: 'send', attempt: 3 }), { type: 'failed', attempt: 3 });
  assert.equal(failed.phase, 'ready');
  assert.equal(failed.retryable, true);
  const direct = transition(rewriting, { type: 'send', attempt: 4 });
  assert.equal(direct.reviewed, true);
  assert.equal(transition(direct, { type: 'failed', attempt: 4 }).retryable, true);
});
