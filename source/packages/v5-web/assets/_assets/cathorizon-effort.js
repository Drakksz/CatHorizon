// CatHorizon V5: shared by both catalog adapters and both composer entry points.
import { P as onCleanup, T as createSignal, a as For, c as Show, h as createComponent, x as renderEffect, y as createMemo } from './solid-DqNkeKnl.js';
import { c as insert, n as Portal } from './web-9Hb5TzXy.js';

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
  if (typeof id === 'string' && id) return firstAvailable(variants, fallbacks.get(id.toLowerCase()) ?? []);
  return firstAvailable(variants, preferences.get(tier));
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
  adjust: 'Click to adjust or use the mouse wheel.',
  'help.fast': 'Prioritizes a direct answer with less reasoning.',
  'help.low': 'Uses light reasoning for quick tasks.',
  'help.default': 'Uses the model’s default effort.',
  'help.high': 'Prioritizes detailed analysis of complex tasks.',
  'help.ultra_max': 'Uses each model’s highest known level. Choosing a level manually turns off automatic adjustment.',
  'help.manual': 'You chose a specific level for this model. Select Ultra Max to return to automatic maximum.',
};

const captions = {
  none: ['No reasoning', 'Sem raciocínio'], minimal: ['Minimal', 'Mínimo'],
  balanced: ['Balanced', 'Equilibrado'], medium: ['Medium', 'Médio'],
  thinking: ['Thinking', 'Reflexão'], xhigh: ['Very high', 'Muito alto'], max: ['Maximum', 'Máximo'],
  automatic: ['Automatic', 'Automático'],
};

function translate(language, key, hints) {
  if (key === 'manual') return language.t(commonKeys.manual) ?? 'Manual';
  if (commonKeys[key]) return language.t(commonKeys[key]);
  if (Object.hasOwn(captions, key)) {
    const [en, pt] = captions[key];
    return language.tDynamic(`cathorizon.effort.${key}`, en) ??
      (/^pt\b/i.test(language.intl?.() ?? language.locale?.()) ? pt : en);
  }
  const value = language.tDynamic(`cathorizon.effort.${key}`, source[key]);
  if (value !== undefined) return value;
  if (key === 'help.manual') return language.t('ui.promptInput.chooseVariant');
  return hints?.[key] ?? source[key];
}

// The two reserved IDs are policies, never provider variants. All other stops
// are exact native IDs, including manual max and any provider-specific names.
function ordered(ids) {
  return [...ids].sort((a, b) => maximum.indexOf(b.toLowerCase()) - maximum.indexOf(a.toLowerCase()));
}

function choices(levels) {
  return ['default', ...levels, 'ultra_max'];
}

function selectedChoice(level) {
  return automatic() ? 'ultra_max' : level ?? 'default';
}

function choose(variant, id) {
  if (id === 'ultra_max') return setTier(id);
  if (id === 'default') return variant.set(undefined);
  const ids = variant.list();
  if (!ids.includes(id)) return;
  // Keep the profile shortcuts when the model actually offers that stop.
  // Never feed a concrete max into the legacy max -> ultra_max migration.
  const tier = id === 'none' && !firstAvailable(ids, ['fast']) ? 'fast' : id;
  variant.set(id, preferences.has(tier) ? tier : undefined);
}

export function cycle(variant) {
  const levels = variant.list();
  if (!levels.length) return;
  const ids = choices(ordered(levels));
  const index = ids.indexOf(selectedChoice(variant.current()));
  choose(variant, ids[(index + 1) % ids.length]);
}

// Switching models while automatic must not turn the computed ceiling into a
// saved manual override when another composer later turns automation off.
export function automatic() {
  return preference() === 'ultra_max';
}

export function createControl(model, language, keybind, hints) {
  const text = key => translate(language, key, hints);
  const levels = createMemo(() => {
    const data = model();
    const ids = data.preview?.variants ?? (data.loading ? [] : data.selection.variant.list());
    return ordered(ids);
  });
  const options = createMemo(() => choices(levels()));
  const effective = createMemo(() => {
    const data = model();
    if (data.loading && !data.preview) return;
    if (data.preview && automatic()) return firstAvailable(levels(), maximum);
    const level = data.preview ? data.preview.variant : data.selection.variant.current();
    return levels().includes(level) ? level : undefined;
  });
  const current = createMemo(() => selectedChoice(effective()));
  const index = createMemo(() => options().indexOf(current()));
  const mode = createMemo(() => {
    const tier = preference();
    if (tier === 'ultra_max') return tier;
    const level = effective();
    if (!level) return 'default';
    return firstAvailable(levels(), preferences.get(tier)) === level ? tier : 'manual';
  });
  // A saved shortcut may resolve to a different native level on a new model.
  // In that case the visible name must not claim the unavailable level.
  const displayMode = createMemo(() => {
    const tier = mode(), id = effective()?.toLowerCase();
    if (!id || tier === 'ultra_max' || id === tier || tier === 'fast' && id === 'none') return tier;
    return 'manual';
  });
  const label = createMemo(() => {
    const level = effective();
    const name = text(displayMode());
    if (level) return `${name} · ${level}`;
    if (mode() === 'default') return name;
    return `${name} · ${text(model().loading ? 'loading' : 'default')}`;
  });
  const summary = createMemo(() => levels().length
    ? `${text('levels')}: ${language.list(levels()).join('')}`
    : text(model().loading ? 'loading' : 'empty'));
  return {
    text, levels, effective, mode, label, keybind, summary, options, current, index,
    description: () => text(`help.${displayMode()}`),
    loading: () => model().loading,
    isPreferred: id => id === current(),
    caption(id) {
      const key = id.toLowerCase();
      if (key === 'none' && !firstAvailable(levels(), ['fast'])) return text('fast');
      if (preferences.has(key) || maximum.includes(key)) return text(key);
      return id;
    },
    detail(id) {
      if (id === 'default') return text('recommended');
      if (id === 'ultra_max') {
        const ceiling = firstAvailable(levels(), maximum) ?? text(model().loading ? 'loading' : 'default');
        return `${text('automatic')} · ${ceiling}`;
      }
      if (['max', 'xhigh'].includes(id.toLowerCase())) return `${text('manual')} · ${id}`;
      return maximum.includes(id.toLowerCase()) || id.toLowerCase() === 'fast' ? id : text('manual');
    },
    choose(id) {
      const data = model();
      if (!options().includes(id) || (data.loading && id !== 'ultra_max')) return;
      choose(data.selection.variant, id);
    },
    move(position) {
      const ids = options();
      const id = ids[Math.max(0, Math.min(ids.length - 1, Math.round(position)))];
      if (id !== current()) this.choose(id);
    },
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

// On short screens reserve room for the choices, then scroll the list rather than the page.
export function position(rect, width, height) {
  const margin = 12;
  const panelWidth = Math.min(444, Math.max(0, width - 2 * margin));
  const left = Math.max(margin, Math.min(width - panelWidth - margin, rect.left + (rect.width - panelWidth) / 2));
  const bottom = Math.max(margin, Math.min(height - rect.top + 8, height - 320 - margin));
  return { left, bottom, width: panelWidth, maxHeight: Math.max(0, height - bottom - margin) };
}

function levelKey(event) {
  const buttons = Array.from(event.currentTarget.querySelectorAll('button:enabled'));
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

export function sliderKey(event, index, select, length = presets.length) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const rtl = event.currentTarget?.matches(':dir(rtl)');
  switch (event.key) {
    case 'ArrowLeft': select(index + (rtl ? 1 : -1)); break;
    case 'ArrowRight': select(index + (rtl ? -1 : 1)); break;
    case 'ArrowDown': select(index - 1); break;
    case 'ArrowUp': select(index + 1); break;
    case 'Home': select(0); break;
    case 'End': select(length - 1); break;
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
  button.dataset.chEffortChoice = id;
  if (isLevel(id)) button.dataset.chEffortLevel = id;
  const name = document.createElement('bdi');
  const detail = document.createElement('small');
  const check = document.createElement('span');
  check.setAttribute('aria-hidden', 'true');
  check.textContent = '✓';
  button.append(check, name, detail);
  button.addEventListener('click', () => control.choose(id));
  renderEffect(() => {
    name.textContent = control.caption(id);
    detail.textContent = control.detail(id);
    button.setAttribute('aria-label', name.textContent);
    button.setAttribute('aria-description', detail.textContent);
    button.title = id === 'ultra_max' ? control.text('help.ultra_max') : detail.textContent;
    button.disabled = control.loading() && id !== 'ultra_max';
    button.setAttribute('aria-pressed', String(control.isPreferred(id)));
  });
  return button;
}

export function wheel(event, control) {
  if (event.ctrlKey || event.metaKey || event.altKey || control.loading()) return;
  const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
  if (Math.abs(delta) < 1) return;
  event.preventDefault();
  event.stopPropagation();
  control.move(control.index() - Math.sign(delta));
}

// The rail is another way to operate the same ordered list, not a preset scale.
// Dragging previews the position; only release commits, never intermediate IDs.
function attachTrack(slider, control, Brain, Canvas) {
  const track = slider.querySelector('.gb-effort-capsule-inner');
  const notches = track.querySelector('.gb-effort-capsule-notches');
  const thumb = slider.querySelector('.gb-effort-brain-thumb');
  const [drag, setDrag] = createSignal();
  const limit = () => control.options().length - 1;
  const dragging = () => drag()?.options === control.options();
  const ratio = () => dragging() ? drag().ratio : control.index() / limit();
  const offset = fraction => `calc(20px + (100% - 40px) * ${fraction})`;
  const fraction = event => {
    const rect = slider.getBoundingClientRect();
    const x = (event.clientX - rect.left - 20) / Math.max(1, rect.width - 40);
    return Math.max(0, Math.min(1, slider.matches(':dir(rtl)') ? 1 - x : x));
  };
  slider.addEventListener('wheel', event => wheel(event, control), { passive: false });
  slider.addEventListener('keydown', event => {
    if (!control.loading()) sliderKey(event, control.index(), pos => control.move(pos), control.options().length);
  });
  slider.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || control.loading()) return;
    event.preventDefault();
    slider.focus({ preventScroll: true });
    slider.setPointerCapture(event.pointerId);
    setDrag({ pointer: event.pointerId, options: control.options(), ratio: fraction(event) });
  });
  slider.addEventListener('pointermove', event => {
    if (drag()?.pointer === event.pointerId && dragging()) setDrag({ ...drag(), ratio: fraction(event) });
  });
  slider.addEventListener('pointerup', event => {
    if (drag()?.pointer !== event.pointerId) return;
    const valid = dragging() && !control.loading();
    setDrag(undefined);
    if (valid) control.move(fraction(event) * limit());
  });
  const cancel = event => { if (drag()?.pointer === event.pointerId) setDrag(undefined); };
  slider.addEventListener('pointercancel', cancel);
  slider.addEventListener('lostpointercapture', cancel);
  insert(track, createComponent(Canvas, { ratio, dragging }), notches);
  insert(thumb, createComponent(Brain, {
    class: 'gb-effort-brain-svg', get overdrive() { return automatic(); },
  }));
  insert(notches, createComponent(For, {
    get each() { return control.options(); },
    children(id, index) {
      const dot = document.createElement('span');
      dot.className = 'gb-effort-capsule-dot';
      dot.dataset.center = String(id === 'default');
      renderEffect(() => {
        dot.style.left = offset(index() / limit());
        dot.dataset.passed = String(index() / limit() <= ratio());
      });
      return dot;
    },
  }));
  renderEffect(() => {
    slider.setAttribute('aria-label', control.text('slider'));
    slider.setAttribute('aria-valuemax', String(limit()));
    slider.setAttribute('aria-valuenow', String(control.index()));
    slider.setAttribute('aria-valuetext', control.label());
    slider.setAttribute('aria-disabled', String(control.loading()));
    slider.dataset.ultra = thumb.dataset.ultra = String(automatic());
    slider.dataset.dragging = String(dragging());
    thumb.style.left = offset(ratio());
    thumb.style.transform = `translate(-50%, -50%) scale(${(.86 + ratio() * .36).toFixed(3)})`;
  });
}

function attachLevels(dialog, control, MenuScroll, geometry, Brain, Canvas) {
  const [expanded, setExpanded] = createSignal(false);
  const slider = dialog.querySelector('[role=slider]');
  attachTrack(slider, control, Brain, Canvas);
  const kicker = dialog.querySelector('.gb-effort-pop-kicker');
  const info = dialog.querySelector('.gb-effort-info-btn');
  info.addEventListener('click', () => setExpanded(value => !value));
  const value = dialog.querySelector('.gb-effort-pop-value');
  value.setAttribute('aria-live', 'polite');
  value.setAttribute('aria-atomic', 'true');
  const description = document.createElement('p');
  description.className = 'gb-effort-desc';
  const notice = document.createElement('p');
  notice.className = 'ch-effort-notice';
  const grid = document.createElement('div');
  grid.className = 'ch-effort-levels';
  grid.setAttribute('role', 'group');
  grid.addEventListener('keydown', levelKey);
  insert(grid, createComponent(For, {
    get each() { return control.options(); },
    children: id => levelButton(id, control),
  }));
  let viewport;
  dialog.dataset.scrollable = '';
  dialog.append(notice, createComponent(MenuScroll, {
    class: 'ch-effort-scroll', viewportClass: 'ch-effort-viewport',
    viewportRef: element => { viewport = element; }, children: grid,
  }), description);
  renderEffect(() => {
    const size = geometry();
    dialog.style.left = `${size.left}px`;
    dialog.style.bottom = `${size.bottom}px`;
    dialog.style.width = `${size.width}px`;
    dialog.style.maxHeight = `${size.maxHeight}px`;
  });
  renderEffect(() => {
    const { text } = control;
    dialog.setAttribute('aria-label', text('title'));
    dialog.dataset.ultra = String(automatic());
    kicker.textContent = text('slider');
    value.dataset.tier = control.mode();
    value.textContent = value.title = control.label();
    info.setAttribute('aria-label', text('about'));
    info.setAttribute('aria-expanded', String(expanded()));
    info.dataset.active = String(expanded());
    description.textContent = info.title = control.description();
    description.hidden = !expanded();
    grid.setAttribute('aria-label', text('slider'));
    const count = control.levels().length;
    const unknown = automatic() && !control.effective();
    notice.hidden = !control.loading() && count > 0 && !unknown;
    notice.textContent = control.loading() ? text('loading') : !count ? text('empty') : unknown ? text('unranked') : '';
  });
  renderEffect(() => {
    const selected = control.current(), options = control.options(), size = geometry(), open = expanded();
    queueMicrotask(() => {
      if (!viewport?.isConnected || selected !== control.current() || options !== control.options() ||
          size !== geometry() || open !== expanded()) return;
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

// Both V5 entries supply their own original templates, icon and animation.
// Keep the choice, the keyboard controls and the dialog lifecycle shared.
export function picker(props, { wrap, popover, marker, MenuScroll, Brain, Canvas }) {
  const control = props.control;
  const root = wrap();
  const pill = root.querySelector('.gb-effort-pill');
  const bars = pill.querySelector('.gb-effort-bars');
  const [open, setOpen] = createSignal(false);
  pill.addEventListener('click', () => setOpen(value => !value));
  pill.addEventListener('wheel', event => wheel(event, control), { passive: false });
  insert(pill, createComponent(Brain, {
    class: 'gb-effort-pill-brain', get overdrive() { return automatic(); },
  }), bars);
  insert(bars, createComponent(For, {
    get each() { return control.levels(); },
    children(id, index) {
      const bar = marker();
      indicateLevel(bar, control, id, index);
      return bar;
    },
  }));
  insert(pill.querySelector('.gb-effort-label'), control.label);
  renderEffect(() => {
    bars.style.setProperty('--effort-count', String(Math.max(1, control.levels().length)));
    pill.dataset.open = String(open());
    pill.dataset.tier = control.mode();
    pill.dataset.ultra = String(automatic());
    pill.setAttribute('aria-expanded', String(open()));
    pill.setAttribute('aria-label', `${props.title ?? control.text('title')}: ${control.label()}`);
    pill.setAttribute('aria-description', control.summary());
    pill.title = `${control.label()}\n${control.summary()}\n${control.text('adjust')}`;
  });
  insert(root, createComponent(Show, {
    get when() { return open(); },
    get children() {
      return createComponent(Portal, {
        get children() {
          const dialog = popover();
          const bounds = () => position(pill.getBoundingClientRect(), window.innerWidth, window.innerHeight);
          const [geometry, setGeometry] = createSignal(bounds());
          const resize = () => setGeometry(bounds());
          const outside = event => {
            if (!pill.contains(event.target) && !dialog.contains(event.target)) setOpen(false);
          };
          const escape = event => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
            pill.focus({ preventScroll: true });
          };
          attachLevels(dialog, control, MenuScroll, geometry, Brain, Canvas);
          window.addEventListener('pointerdown', outside, true);
          window.addEventListener('focusin', outside, true);
          window.addEventListener('keydown', escape, true);
          window.addEventListener('resize', resize);
          onCleanup(() => {
            window.removeEventListener('pointerdown', outside, true);
            window.removeEventListener('focusin', outside, true);
            window.removeEventListener('keydown', escape, true);
            window.removeEventListener('resize', resize);
          });
          return dialog;
        },
      });
    },
  }), null);
  return root;
}
