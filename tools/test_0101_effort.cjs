// Run: node --test tools/test_0100_effort.cjs tools/test_0101_effort.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { C: createRoot, T: createSignal, f: batch } = require('../source/packages/v5-web/assets/_assets/solid-DqNkeKnl.js');
const { dict: app } = require('../source/packages/v5-web/assets/_assets/br-CjnH2Nes.js');
const { dict: ui } = require('../source/packages/v5-web/assets/_assets/br-Cg4MZhzu.js');

const key = 'gambiarra:effort-tier';
const language = {
  intl: () => 'pt-BR',
  t: name => ui[name] ?? app[name],
  tDynamic: name => ui[name] ?? app[name],
  list: ids => [new Intl.ListFormat('pt-BR').format(ids)],
};
const named = value => ({ type: 'named', value });
const inherit = { type: 'inherit' };

// One module instance per test, one page preference per module. The two test
// composers have independent catalogs, overrides and synchronous send snapshots.
async function fixture(t, initial, saved) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const values = new Map(saved ? [[key, saved]] : []), writes = [];
  const target = new EventTarget();
  target.localStorage = {
    getItem: name => values.get(name) ?? null,
    setItem(name, value) { values.set(name, value); writes.push([name, value]); },
  };
  Object.defineProperty(globalThis, 'window', { value: target, configurable: true });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else delete globalThis.window;
  });
  const api = await import(`../source/packages/v5-web/assets/_assets/cathorizon-effort.js?case=${encodeURIComponent(t.name)}`);
  const mount = frame => createRoot(dispose => {
    t.after(dispose);
    const [model, replace] = createSignal(frame);
    const selections = [];
    const variant = {
      list: () => api.levelIDs(model().catalog),
      current: () => api.resolveVariant({ selected: inherit, ...model(), variants: variant.list() }),
      set(id, tier) {
        selections.push(id);
        batch(() => {
          api.setTier(tier);
          replace(old => ({ ...old, selected: id === undefined ? { type: 'default' } : named(id) }));
        });
      },
    };
    const control = api.createControl(() => ({
      loading: !!model().loading, preview: model().preview, selection: { variant },
    }), language);
    const check = (choice, effective, label) => {
      assert.equal(variant.current(), effective, 'synchronous wire value');
      assert.equal(control.effective(), effective, 'effective level');
      assert.equal(control.options()[control.index()], choice, 'selected rail stop');
      assert.deepEqual(control.options().filter(control.isPreferred), [choice], 'one selected choice');
      assert.equal(api.automatic(), choice === 'ultra_max');
      if (label !== undefined) assert.equal(control.label(), label);
    };
    return { control, replace, selections, variant, check };
  });
  return { api, writes, values, target, mount, ...mount(initial) };
}

test('manual max and Ultra Max occupy distinct stops even when the send variant is identical', async t => {
  const { control, check, values, writes, selections } = await fixture(t, {
    catalog: ['max', 'default', 'low', 'xhigh', 'ultra_max', 'high', 'max'], selected: named('xhigh'),
  });
  assert.deepEqual(control.options(), ['default', 'low', 'high', 'xhigh', 'max', 'ultra_max']);
  check('xhigh', 'xhigh', 'Manual · xhigh');
  assert.equal(control.caption('max'), 'Máximo');
  assert.equal(control.detail('max'), 'Manual · max');
  assert.equal(control.caption('ultra_max'), 'Ultra Max');
  assert.equal(control.detail('ultra_max'), 'Automático · max');
  control.choose('ultra_max');
  check('ultra_max', 'max', 'Ultra Max · max');
  control.move(control.index() - 1);
  check('max', 'max', 'Manual · max');
  assert.equal(values.get(key), 'default');
  control.choose('ultra_max');
  control.choose('default');
  check('default', undefined, 'Padrão');
  assert.deepEqual(selections, ['max', undefined]);
  assert.deepEqual(writes.map(([, value]) => value), ['ultra_max', 'default', 'ultra_max', 'default']);
});

test('cycle, wheel and slider use the same variable order, including literal provider names', async t => {
  const { api, control, variant, check } = await fixture(t, {
    catalog: ['max', 'custom', 'low', 'none', 'xhigh', 'high', 'medium', 'minimal', 'constructor'],
  });
  const expected = ['default', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'custom', 'constructor', 'ultra_max'];
  assert.deepEqual(control.options(), expected);
  for (const id of expected.slice(1)) {
    api.cycle(variant);
    check(id, id === 'ultra_max' ? 'max' : id);
  }
  for (const id of expected.slice(0, -1).reverse()) {
    const event = Object.assign(new Event('wheel', { cancelable: true }), { deltaX: 0, deltaY: 120 });
    api.wheel(event, control);
    assert.equal(event.defaultPrevented, true);
    check(id, id === 'default' ? undefined : id);
  }
  const end = Object.assign(new Event('keydown', { cancelable: true }), { key: 'End' });
  api.sliderKey(end, 0, pos => control.move(pos), control.options().length);
  check('ultra_max', 'max');
  api.cycle(variant);
  check('default', undefined);
});

test('automatic ceiling follows model replacement without writing per-model choices or pinning a fallback', async t => {
  const { control, replace, check, selections, writes } = await fixture(t, { catalog: ['max', 'low'] }, 'max');
  check('ultra_max', 'max');
  for (const [catalog, expected] of [
    [['High', { id: 'MAX', settings: { disabled: true } }, 'max', 'XHigh'], 'XHigh'],
    [['thinking', 'medium'], 'thinking'], [['ultra', 'persistent', 'custom'], undefined],
    [[], undefined], [['xhigh', 'max'], 'max'],
  ]) {
    replace({ catalog, selected: named('low'), configured: 'high' });
    check('ultra_max', expected, `Ultra Max · ${expected ?? 'Padrão'}`);
    assert.equal(control.detail('ultra_max'), `Automático · ${expected ?? 'Padrão'}`);
    control.choose('low'); // Old model's button cannot update this one.
  }
  assert.deepEqual(selections, []);
  assert.deepEqual(writes, []);
});

test('loading previews use the preview catalog; manual changes are ignored until the model is ready', async t => {
  const { control, replace, check, selections } = await fixture(t, { loading: true });
  control.choose('ultra_max');
  assert.match(control.label(), /Carregando/);
  replace({ loading: true, preview: { variants: ['xhigh', 'high'], variant: 'high' }, catalog: ['low', 'max'] });
  assert.equal(control.label(), 'Ultra Max · xhigh');
  control.choose('high');
  control.choose('default');
  assert.deepEqual(selections, []);
  replace({ catalog: ['xhigh', 'max'] });
  check('ultra_max', 'max');
  control.choose('xhigh');
  replace(old => ({ ...old, catalog: ['max'] }));
  check('default', undefined, 'Padrão');
  replace(old => ({ ...old, catalog: ['max', 'high'] }));
  check('high', 'high', 'Manual · high');
  replace(old => ({ ...old, catalog: ['max', 'xhigh'] }));
  check('xhigh', 'xhigh', 'Manual · xhigh');
});

test('a missing named custom level does not inherit an unrelated profile shortcut', async t => {
  const { control, replace, check, writes } = await fixture(t, {
    catalog: ['high', 'low'], selected: named('removed-custom'), preferred: 'high',
  }, 'high');
  check('default', undefined, 'Padrão');
  replace({ catalog: ['medium', 'low'] });
  check('medium', 'medium');
  assert.doesNotMatch(control.label(), /Alto|high/);
  replace({ catalog: ['low'] });
  check('default', undefined, 'Padrão');
  assert.deepEqual(writes, []);
});

test('custom names with special characters remain manual even when toggling automation in another composer', async t => {
  const custom = '<mode & manual>';
  const { control, check, mount, values } = await fixture(t, { catalog: [custom, 'ultra', 'persistent'] });
  const second = mount({ catalog: ['low', 'max'], selected: named('low') });
  control.choose(custom);
  check(custom, custom, `Manual · ${custom}`);
  assert.equal(control.caption(custom), custom);
  second.control.choose('ultra_max');
  check('ultra_max', undefined, 'Ultra Max · Padrão');
  second.check('ultra_max', 'max');
  second.control.choose('max');
  assert.equal(values.get(key), 'default');
  check(custom, custom);
  second.check('max', 'max');
});

test('browser shortcuts and fractional scroll do not change the level; RTL horizontal arrows are mirrored', async t => {
  const { api, control, check, writes } = await fixture(t, { catalog: ['low', 'high'] });
  for (const modifier of ['ctrlKey', 'altKey', 'metaKey']) {
    const event = Object.assign(new Event('wheel', { cancelable: true }), { deltaX: -100, deltaY: 0, [modifier]: true });
    api.wheel(event, control);
    assert.equal(event.defaultPrevented, false);
    api.sliderKey({ [modifier]: true, key: 'End' }, 0, () => assert.fail('modified End intercepted'), 4);
  }
  api.wheel({ deltaX: 0, deltaY: -.5 }, control);
  check('default', undefined);
  assert.deepEqual(writes, []);
  const rtl = { currentTarget: { matches: dir => dir === ':dir(rtl)' }, preventDefault() {}, stopPropagation() {} };
  api.sliderKey({ ...rtl, key: 'ArrowLeft' }, control.index(), pos => control.move(pos), control.options().length);
  check('low', 'low');
  api.sliderKey({ ...rtl, key: 'ArrowRight' }, control.index(), pos => control.move(pos), control.options().length);
  check('default', undefined);
});
