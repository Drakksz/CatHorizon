// CatHorizon V5: shared by both catalog adapters and both composer entry points.
import { T as createSignal, a as For, h as createComponent, x as renderEffect, y as createMemo } from './solid-DqNkeKnl.js';
import { c as insert } from './web-9Hb5TzXy.js';

// Keep provider spelling and settings. ModelResolver interprets these two IDs
// before attempting an exact lookup, so neither can select a concrete variant.
function isLevel(id) {
  return typeof id === 'string' && id.trim().length > 0 && !['default', 'ultra_max'].includes(id.toLowerCase());
}

export function catalogVariants(source) {
  const entries = new Map();
  const disabled = new Set();
  const identity = id => fallbacks.has(id.toLowerCase()) ? id.toLowerCase() : id;
  function add(id, item) {
    if (!isLevel(id)) return;
    if (item?.disabled === true || item?.settings?.disabled === true) disabled.add(identity(id));
    else if (!entries.has(id)) entries.set(id, item?.settings ?? item ?? {});
  }
  if (Array.isArray(source)) {
    for (const item of source) {
      if (typeof item === 'string') add(item);
      else add(item?.id, {disabled: item?.disabled, settings: item?.settings ?? {}});
    }
  } else if (source && typeof source === 'object') {
    for (const [id, item] of Object.entries(source)) add(id, item);
  }
  for (const id of entries.keys()) if (disabled.has(identity(id))) entries.delete(id);
  return Object.fromEntries(entries);
}

// Same order as core/variant.ts. Arbitrary provider names remain manual options;
// their position in a catalog does not establish a reasoning budget.
const maximum = ['max', 'xhigh', 'high', 'thinking', 'medium', 'balanced', 'low', 'minimal', 'none'];
const preferences = new Map([
  ['fast', ['none', 'minimal', 'low', 'fast']],
  ['low', ['low', 'minimal']],
  ['default', []],
  ['high', ['high', 'thinking', 'medium']],
  ['ultra_max', maximum],
]);
export const presets = Array.from(preferences.keys(), id => ({ id }));
const fallbacks = new Map([
  ...preferences,
  ['max', maximum], ['ultra', maximum], ['persistent', maximum], ['xhigh', maximum.slice(1)],
  ['balanced', ['balanced', 'medium', 'low']], ['medium', ['medium', 'low']],
  ['thinking', ['thinking']], ['minimal', ['minimal']], ['none', ['none']],
]);

const storageKey = 'gambiarra:effort-tier';
function normalizeTier(id) {
  if (id === 'max') return 'ultra_max';
  return preferences.has(id) ? id : 'default';
}

// Read after bootstrap has hydrated UI preferences, not at module import time.
// One signal also keeps simultaneously mounted composers in agreement.
const [chosenTier, updateTier] = createSignal();
function preference() {
  const chosen = chosenTier();
  if (chosen !== undefined) return chosen;
  try { return normalizeTier(window.localStorage.getItem(storageKey)); }
  catch { return 'default'; }
}

if (typeof window !== 'undefined') window.addEventListener('storage', event => {
  if (event.key === storageKey || event.key === null) updateTier(normalizeTier(event.newValue));
});

// Only an explicit selection writes preferences. In particular, visiting a model
// with a lower ceiling must not replace the user's automatic maximum with that ID.
export function setTier(id = 'default') {
  const tier = normalizeTier(id);
  try {
    if (window.localStorage.getItem(storageKey) !== tier) window.localStorage.setItem(storageKey, tier);
  } catch { /* Selection remains usable when browser storage is unavailable. */ }
  updateTier(tier);
}

export function levelIDs(variants) {
  if (!variants || typeof variants !== 'object') return [];
  return Object.keys(catalogVariants(variants));
}

function firstAvailable(ids, order) {
  for (const name of order) {
    const match = ids.find(id => id.toLowerCase() === name);
    if (match !== undefined) return match;
  }
}

// Called by the draft, live session, preview and model flyout. The send snapshot
// calls variant.current() directly, without waiting on a UI synchronization effect.
export function resolveVariant({ variants, selected, preferred, configured }) {
  const tier = preference();
  if (tier === 'ultra_max') return firstAvailable(variants, maximum);
  const id = selected.type === 'default' ? undefined : selected.type === 'named' ? selected.value : preferred ?? configured;
  if (id && variants.includes(id)) return id;
  const requested = typeof id === 'string' && id !== 'default' ? id.toLowerCase() : undefined;
  return firstAvailable(variants, fallbacks.get(requested) ?? preferences.get(tier));
}

const commonKeys = {
  default: 'common.default', recommended: 'dialog.provider.tag.recommended', loading: 'common.loading',
  manual: 'sidebar.view.ordering.manual', slider: 'model.tooltip.reasoning', about: 'common.learnMore',
};

// Source entries for the two V5 language contexts.
const source = {
  title: 'Effort', fast: 'Fast', low: 'Low', high: 'High', ultra_max: 'Ultra Max',
  levels: 'Model levels',
  empty: 'This model lists no effort levels. Requests use the model default.',
  unranked: 'No known maximum. Choose a level manually or use the model default.',
  quicker: 'Faster', deeper: 'Smarter',
  adjust: 'Click to adjust or use the mouse wheel.',
  'help.fast': 'Prioritizes a direct answer with less reasoning.',
  'help.low': 'Uses light reasoning for quick tasks.',
  'help.default': 'Uses the model’s default effort.',
  'help.high': 'Prioritizes detailed analysis of complex tasks.',
  'help.ultra_max': 'Uses each model’s highest known level. Choosing a level manually turns off automatic adjustment.',
  'help.manual': 'You chose a specific level for this model. Select Ultra Max to return to automatic maximum.',
};

function translate(language, key, hints) {
  if (commonKeys[key]) return language.t(commonKeys[key]);
  const value = language.tDynamic(`cathorizon.effort.${key}`, source[key]);
  if (value !== undefined) return value;
  if (key === 'help.manual') return language.t('ui.promptInput.chooseVariant');
  return hints?.[key] ?? source[key];
}

function sliderPosition(level) {
  switch (level?.toLowerCase()) {
    case 'none': case 'minimal': case 'fast': return 'fast';
    case 'low': return 'low';
    case 'high': case 'thinking': return 'high';
    case 'xhigh': case 'max': case 'ultra_max': return 'ultra_max';
    default: return 'default';
  }
}

export function createControl(model, language, keybind, hints) {
  const text = key => translate(language, key, hints);
  const levels = createMemo(() => {
    const data = model();
    const ids = data.preview?.variants ?? (data.loading ? [] : data.selection.variant.list());
    // Light to heavy in the picker. Keep custom IDs stable after the ranked levels.
    return [...ids].sort((a, b) => maximum.indexOf(b.toLowerCase()) - maximum.indexOf(a.toLowerCase()));
  });
  const effective = createMemo(() => {
    const data = model();
    if (data.loading && !data.preview) return;
    const level = data.preview ? data.preview.variant : data.selection.variant.current();
    return levels().includes(level) ? level : undefined;
  });
  const mode = createMemo(() => {
    const tier = preference();
    if (tier === 'ultra_max') return tier;
    const level = effective();
    return level && firstAvailable(levels(), preferences.get(tier)) !== level ? 'manual' : tier;
  });
  const label = createMemo(() => {
    const level = effective();
    const name = text(mode());
    if (level) return `${name} · ${level}`;
    if (mode() === 'default') return name;
    return `${name} · ${text(model().loading ? 'loading' : 'default')}`;
  });
  const summary = createMemo(() => levels().length
    ? `${text('levels')}: ${language.list(levels()).join('')}`
    : text(model().loading ? 'loading' : 'empty'));
  return {
    text, levels, effective, mode, label, keybind, summary,
    options: () => presets,
    current: () => mode() === 'manual' ? sliderPosition(effective()) : mode(),
    description: () => text(`help.${mode()}`),
    loading: () => model().loading,
    isPreferred: id => id === mode(),
    onSelect(id) {
      const data = model();
      if (!preferences.has(id)) return;
      if (id === 'ultra_max') return setTier(id);
      if (data.loading) return;
      const variant = data.selection.variant;
      variant.set(firstAvailable(variant.list(), preferences.get(id)), id);
    },
    selectLevel(level) {
      const data = model();
      if (data.loading || !data.selection.variant.list().includes(level)) return;
      data.selection.variant.set(level);
    },
  };
}

// A fixed width keeps the five presets aligned. On short screens reserve room
// for at least one row of variants, then scroll the list rather than the page.
export function position(rect, width, height) {
  const margin = 12;
  const panelWidth = Math.min(384, Math.max(0, width - 2 * margin));
  const left = Math.max(margin, Math.min(width - panelWidth - margin, rect.left + (rect.width - panelWidth) / 2));
  const bottom = Math.max(margin, Math.min(height - rect.top + 8, height - 320 - margin));
  return { left, bottom, width: panelWidth, maxHeight: Math.max(0, height - bottom - margin) };
}

function levelKey(event) {
  const buttons = Array.from(event.currentTarget.querySelectorAll('button[data-ch-effort-level]:enabled'));
  const index = buttons.indexOf(event.target);
  if (index < 0 || event.altKey || event.metaKey || event.ctrlKey) return;
  const style = getComputedStyle(event.currentTarget);
  const columns = style.gridTemplateColumns.split(' ').length;
  const direction = style.direction === 'rtl' ? -1 : 1;
  let next;
  switch (event.key) {
    case 'ArrowLeft': next = index - direction; break;
    case 'ArrowRight': next = index + direction; break;
    case 'ArrowUp': next = index - columns; break;
    case 'ArrowDown': next = index + columns; break;
    case 'Home': next = 0; break;
    case 'End': next = buttons.length - 1; break;
    default: return;
  }
  event.preventDefault();
  event.stopPropagation();
  buttons[Math.max(0, Math.min(next, buttons.length - 1))].focus();
}

export function sliderKey(event, index, select) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  switch (event.key) {
    case 'ArrowLeft': case 'ArrowDown': select(index - 1); break;
    case 'ArrowRight': case 'ArrowUp': select(index + 1); break;
    case 'Home': select(0); break;
    case 'End': select(presets.length - 1); break;
    default: return;
  }
  event.preventDefault();
  event.stopPropagation();
}

// One marker per real level. Highlight only the selected ID: custom variants
// have no universal ordering and should never look like a higher preset.
export function indicateLevel(marker, control, id, index) {
  marker.title = id;
  renderEffect(() => {
    const count = control.levels().length;
    const height = maximum.includes(id.toLowerCase()) ? 4 + 8 * index() / Math.max(1, count - 1) : 8;
    marker.style.height = `${height}px`;
    marker.dataset.lit = String(id === control.effective());
  });
}

function levelButton(id, control) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.chEffortLevel = id;
  button.title = id;
  const name = document.createElement('bdi');
  name.textContent = id;
  const check = document.createElement('span');
  check.setAttribute('aria-hidden', 'true');
  check.textContent = '✓';
  button.append(check, name);
  button.addEventListener('click', () => control.selectLevel(id));
  renderEffect(() => {
    button.disabled = control.loading();
    button.setAttribute('aria-pressed', String(id === control.effective()));
  });
  return button;
}

export function attachLevels(dialog, control, MenuScroll, geometry, expanded) {
  const slider = dialog.querySelector('[role=slider]');
  const axis = dialog.querySelector('.gb-effort-axis');
  const kicker = dialog.querySelector('.gb-effort-pop-kicker');
  const info = dialog.querySelector('.gb-effort-info-btn');
  const value = dialog.querySelector('.gb-effort-pop-value');
  value.setAttribute('aria-live', 'polite');
  value.setAttribute('aria-atomic', 'true');
  const heading = document.createElement('div');
  heading.className = 'ch-effort-heading';
  const title = document.createElement('span');
  const mode = document.createElement('span');
  heading.append(title, mode);
  const notice = document.createElement('p');
  notice.className = 'ch-effort-notice';
  const grid = document.createElement('div');
  grid.className = 'ch-effort-levels';
  grid.setAttribute('role', 'group');
  grid.addEventListener('keydown', levelKey);
  insert(grid, createComponent(For, {
    get each() { return control.levels(); },
    children: id => levelButton(id, control),
  }));
  let viewport;
  dialog.dataset.scrollable = '';
  dialog.append(heading, createComponent(MenuScroll, {
    class: 'ch-effort-scroll', viewportClass: 'ch-effort-viewport',
    viewportRef: element => { viewport = element; }, children: [notice, grid],
  }));
  renderEffect(() => {
    const size = geometry();
    dialog.style.width = `${size.width}px`;
    dialog.style.maxHeight = `${size.maxHeight}px`;
  });
  renderEffect(() => {
    const { text } = control;
    dialog.setAttribute('aria-label', text('title'));
    kicker.textContent = text('slider');
    value.title = control.label();
    slider.setAttribute('aria-label', text('slider'));
    info.setAttribute('aria-label', text('about'));
    info.setAttribute('aria-expanded', String(expanded()));
    axis.firstElementChild.textContent = text('quicker');
    axis.lastElementChild.textContent = text('deeper');
    grid.setAttribute('aria-label', text('levels'));
    const count = control.levels().length;
    const automatic = control.mode() === 'ultra_max';
    title.textContent = text('levels');
    mode.textContent = control.loading() ? text('loading') : control.effective() ? text(control.mode()) : text('default');
    const unknown = automatic && !control.effective();
    notice.hidden = control.loading() || (count > 0 && !unknown);
    notice.textContent = !count ? text('empty') : unknown ? `${text('ultra_max')}: ${text('unranked')}` : '';
  });
  renderEffect(() => {
    const selected = control.effective(), levels = control.levels();
    queueMicrotask(() => {
      if (!viewport?.isConnected || selected !== control.effective() || levels !== control.levels()) return;
      if (selected === undefined) { viewport.scrollTop = 0; return; }
      const active = grid.querySelector('button[aria-pressed="true"]');
      if (!active) return;
      const box = active.getBoundingClientRect(), frame = viewport.getBoundingClientRect();
      if (box.top < frame.top) viewport.scrollTop += box.top - frame.top;
      else if (box.bottom > frame.bottom) viewport.scrollTop += box.bottom - frame.bottom;
    });
  });
  queueMicrotask(() => {
    if (dialog.isConnected) slider.focus({ preventScroll: true });
  });
}
