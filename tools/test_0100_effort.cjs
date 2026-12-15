// Run from the project root: node --test tools/test_0100_effort.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { C: createRoot, T: createSignal, f: batch } = require('../source/packages/v5-web/assets/_assets/solid-DqNkeKnl.js');
const { dict: app } = require('../source/packages/v5-web/assets/_assets/br-CjnH2Nes.js');
const { dict: ui } = require('../source/packages/v5-web/assets/_assets/br-Cg4MZhzu.js');

const key = 'gambiarra:effort-tier';
const language = {
  t: name => ui[name] ?? app[name] ?? (name === 'sidebar.view.ordering.manual' ? 'Manual' : undefined),
  tDynamic: name => ui[name] ?? app[name],
  list: names => new Intl.ListFormat('pt-BR').formatToParts(names).map(part => part.value),
};
const inherit = { type: 'inherit' };
const named = value => ({ type: 'named', value });

// Isolate the page-level signal and storage listener, including for reload tests.
// Nothing in these fixtures reads a browser profile or connects to a provider.
async function page(t) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const values = new Map(), writes = [];
  const target = new EventTarget();
  target.localStorage = {
    getItem: name => values.get(name) ?? null,
    setItem(name, value) { writes.push([name, value]); values.set(name, value); },
  };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: target });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else delete globalThis.window;
  });
  const effort = await import(`../source/packages/v5-web/assets/_assets/cathorizon-effort.js?case=${encodeURIComponent(t.name)}`);
  return { effort, target, values, writes };
}

function composer(t, effort, initial) {
  return createRoot(dispose => {
    t.after(dispose);
    const [frame, replace] = createSignal(initial);
    const selections = [];
    const list = () => effort.levelIDs(effort.catalogVariants(frame().catalog));
    const current = () => effort.resolveVariant({ variants: list(), selected: frame().selected ?? inherit });
    const variant = {
      list, current,
      set(id, tier) {
        selections.push(id);
        batch(() => {
          effort.setTier(tier);
          replace(previous => ({ ...previous, selected: id === undefined ? { type: 'default' } : named(id) }));
        });
      },
    };
    const model = () => ({ loading: !!frame().loading, preview: frame().preview, selection: { variant } });
    return { control: effort.createControl(model, language), current, replace, selections };
  });
}

test('a legacy preference hydrated after module import wins over a low session or agent setting without writes', async t => {
  const { effort, values, writes } = await page(t);
  const variants = ['low', 'high', 'xhigh'];
  values.set(key, 'max');
  for (const selected of [inherit, { type: 'default' }, named('low'), named('high')]) {
    assert.equal(effort.resolveVariant({ variants, selected, preferred: 'low', configured: 'low' }), 'xhigh');
  }
  assert.deepEqual(writes, []);
});

test('Ultra Max resolves every known subset independently of catalog order and unknown levels', async t => {
  const { effort, values } = await page(t);
  values.set(key, 'ultra_max');
  const ranked = ['max', 'xhigh', 'high', 'thinking', 'medium', 'balanced', 'low', 'minimal', 'none'];
  for (let mask = 0; mask < 2 ** ranked.length; mask++) {
    const supported = ranked.filter((_, i) => mask & (1 << i));
    const variants = ['custom', ...supported.slice().reverse(), 'persistent', 'ultra'];
    assert.equal(effort.resolveVariant({ variants, selected: named('custom') }), supported[0], `mask ${mask}`);
  }
});

test('catalog conversion preserves provider spelling, settings and literal IDs but removes disabled and reserved options', async t => {
  const { effort } = await page(t);
  const settings = { reasoningEffort: 'medium' };
  const catalog = effort.catalogVariants([
    { id: 'max', disabled: true }, { id: 'xhigh', settings: { disabled: true } },
    { id: 'High', settings }, { id: 'High' }, 'default', 'ultra_max', 'ULTRA_MAX',
    '<basic & extended>', 'constructor', null, {}, { id: 3 }, ' ',
  ]);
  assert.deepEqual(effort.levelIDs(catalog), ['High', '<basic & extended>', 'constructor']);
  assert.equal(catalog.High, settings);
  effort.setTier('ultra_max');
  assert.equal(effort.resolveVariant({ variants: effort.levelIDs(catalog), selected: named('max') }), 'High');
  const legacy = { max: { disabled: true }, xhigh: { settings: { disabled: true } }, high: {}, custom: {} };
  assert.deepEqual(effort.levelIDs(legacy), ['high', 'custom']);
  assert.deepEqual(effort.levelIDs(effort.catalogVariants(legacy)), ['high', 'custom']);
  assert.deepEqual(effort.levelIDs(['max', {id: 'MAX', disabled: true}, 'DEFAULT', 'High']), ['High']);
  assert.deepEqual(effort.levelIDs({HIGH: {disabled: true}, high: {}, Custom: {}, custom: {disabled: true}}), ['Custom']);
  for (const source of [undefined, null, 'high', [], [{ id: 'max', settings: { disabled: true } }]]) {
    assert.deepEqual(effort.levelIDs(source), []);
    assert.deepEqual(effort.catalogVariants(source), {});
  }
});

test('catalog loading, replacement and session restoration never pin an automatic result as a manual choice', async t => {
  const { effort, writes } = await page(t);
  const { control, current, replace, selections } = composer(t, effort, { loading: true });
  control.onSelect('ultra_max');
  assert.equal(control.effective(), undefined);
  assert.match(control.label(), /Carregando/);
  replace({ loading: true, preview: { variants: ['low', 'high'], variant: 'high' } });
  assert.equal(control.label(), 'Ultra Max · high');
  control.selectLevel('low');
  for (const [catalog, saved, expected] of [
    [['low', 'max'], 'low', 'max'], [['medium', 'thinking'], 'medium', 'thinking'],
    [[], 'high', undefined], [['custom'], 'custom', undefined],
    [['none', 'xhigh', 'low'], 'low', 'xhigh'], [['xhigh', 'max'], 'xhigh', 'max'],
  ]) {
    replace({ catalog, selected: named(saved) });
    assert.equal(current(), expected);
    assert.equal(control.effective(), expected);
    assert.equal(control.mode(), 'ultra_max');
    assert.equal(control.label(), `Ultra Max · ${expected ?? 'Padrão'}`);
  }
  control.selectLevel('low'); // A click from a catalog that is no longer active.
  assert.equal(current(), 'max');
  assert.deepEqual(selections, []);
  assert.deepEqual(writes, [[key, 'ultra_max']]);
});

test('an explicit xhigh is not upgraded to max, and a manual max is not the automatic preset', async t => {
  const { effort, values } = await page(t);
  const { control, current, replace } = composer(t, effort, { catalog: ['xhigh', 'low'] });
  control.onSelect('ultra_max');
  control.selectLevel('xhigh');
  assert.equal(values.get(key), 'default');
  replace(previous => ({ ...previous, catalog: ['max', 'xhigh'] }));
  assert.equal(current(), 'xhigh');
  assert.equal(control.mode(), 'manual');
  assert.equal(control.isPreferred('ultra_max'), false);
  replace(previous => ({ ...previous, catalog: ['max', 'high'] }));
  assert.equal(current(), 'high');
  control.selectLevel('max');
  assert.equal(control.label(), 'Manual · max');
  assert.equal(control.isPreferred('ultra_max'), false);
  control.onSelect('ultra_max');
  assert.equal(control.label(), 'Ultra Max · max');
  control.onSelect('default');
  assert.equal(current(), undefined);
  assert.equal(control.label(), 'Padrão');
});

test('other presets use concrete fallbacks and preserve the provider default when no level matches', async t => {
  const { effort } = await page(t);
  const { control, current, replace } = composer(t, effort, { catalog: ['minimal', 'thinking', 'custom'] });
  for (const [tier, expected] of [['high', 'thinking'], ['fast', 'minimal'], ['low', 'minimal'], ['default', undefined]]) {
    control.onSelect(tier);
    assert.equal(current(), expected);
    assert.equal(control.mode(), tier);
  }
  assert.equal(effort.resolveVariant({ variants: ['low'], selected: named('balanced') }), 'low');
  assert.equal(effort.resolveVariant({ variants: ['max'], selected: named('xhigh') }), undefined);
  assert.equal(effort.resolveVariant({ variants: ['low'], selected: { type: 'default' }, preferred: 'low' }), undefined);
  replace({ catalog: ['fast', 'custom'] });
  control.onSelect('fast');
  assert.equal(current(), 'fast');
  control.onSelect('ultra_max');
  assert.equal(current(), undefined);
});

test('two mounted composers share the preset, not their catalog or concrete choice, even when storage fails', async t => {
  const { effort, target } = await page(t);
  Object.defineProperty(target, 'localStorage', { get() { throw new Error('Storage unavailable'); } });
  const first = composer(t, effort, { catalog: ['low', 'max'], selected: named('low') });
  const second = composer(t, effort, { catalog: ['medium', 'xhigh'], selected: named('medium') });
  first.control.onSelect('ultra_max');
  assert.equal(first.control.effective(), 'max');
  assert.equal(second.control.effective(), 'xhigh');
  second.control.selectLevel('medium');
  assert.equal(first.control.effective(), 'low');
  assert.equal(second.control.effective(), 'medium');
  assert.deepEqual(first.selections, []);
});

test('a storage update refreshes the active marker and accessible list without rewriting preferences', async t => {
  const { effort, target, writes } = await page(t);
  const { control } = composer(t, effort, { catalog: ['custom', 'max', 'low'], selected: named('low') });
  const markers = createRoot(dispose => {
    t.after(dispose);
    return control.levels().map((id, i) => {
      const marker = { style: {}, dataset: {} };
      effort.indicateLevel(marker, control, id, () => i);
      return marker;
    });
  });
  const lit = () => markers.filter(item => item.dataset.lit === 'true').map(item => item.title);
  assert.deepEqual(lit(), ['low']);
  assert.equal(control.summary(), 'Níveis do modelo: low, max e custom');
  target.dispatchEvent(Object.assign(new Event('storage'), { key, newValue: 'max' }));
  assert.deepEqual(lit(), ['max']);
  target.dispatchEvent(Object.assign(new Event('storage'), { key: null, newValue: null }));
  assert.deepEqual(lit(), ['low']);
  assert.deepEqual(writes, []);
});

test('keyboard navigation handles Home and End but does not consume browser shortcuts', async t => {
  const { effort } = await page(t);
  const moves = [];
  for (const [key, ctrlKey, handled] of [['End', false, true], ['Home', false, true], ['ArrowRight', true, false], ['Tab', false, false]]) {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key, ctrlKey });
    effort.sliderKey(event, 1, index => moves.push(effort.presets[index].id));
    assert.equal(event.defaultPrevented, handled);
  }
  assert.deepEqual(moves, ['ultra_max', 'fast']);
});
