// Desktop recovery is local to the Windows profile. Only open tabs belonging to
// this sidecar and their editor documents may cross the WebView origin boundary.
import { n as encodeServer, r as hash } from './encode-DO9V0ZMq.js';
import { t as normalizeDirectory } from './path-m0dFCAHb.js';

const storage = 'opencode.window.gambiarra-v5-main.dat:tabs';
const reloadKey = `${storage}.desktop-reload`;
const limit = 8 * 1024 * 1024;
const id = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,200}$/.test(value);
const sessionID = value => id(value) && value.startsWith('ses');
const host = () => globalThis.window?.__CATHORIZON_NATIVE__;
const route = tab => tab.type === 'draft' ? `/new-session?draftId=${tab.draftID}` :
  `/server/${encodeServer(location.origin)}/session/${tab.routeSessionId ?? tab.sessionId}`;
const tabKey = tab => tab.type === 'draft' ? `draft:${tab.draftID}` :
  `${location.origin}\n${route({...tab, routeSessionId: undefined})}`;

function portable(tab) {
  if (tab.type === 'session' && sessionID(tab.sessionId) &&
      [tab.routeSessionId, tab.routeParentId].every(key => key === undefined || sessionID(key))) {
    const {sessionId, routeSessionId, routeParentId} = tab;
    return {type: 'session', sessionId, routeSessionId, routeParentId};
  }
  if (tab.type === 'draft' && id(tab.draftID) && typeof tab.directory === 'string' &&
      [tab.worktree, tab.branch].every(value => value === undefined || typeof value === 'string')) {
    const {draftID, directory, worktree, branch, mcp} = tab;
    return {type: 'draft', draftID, directory, worktree, branch, mcp};
  }
  throw Error('Invalid workspace tab');
}

// Derive exact local V5 keys rather than searching all documents for a matching
// session ID. A connected server can use the very same ID in another workspace.
function workspaceName(value) {
  const key = normalizeDirectory(value);
  const prefix = key.substring(0, 12).replace(/[^\w.-]/g, '-') || 'workspace';
  return `opencode.workspace.${prefix}.${hash(key) ?? '0'}.dat`;
}

function openEditors(tabs, info) {
  const documents = new Set(), models = new Map();
  tabs.forEach((tab, index) => {
    if (tab.type === 'draft') {
      const name = tab.draftID.slice(0, 12);
      documents.add(`opencode.draft.${name}.${hash(tab.draftID)}.dat:draft:prompt`);
      return;
    }
    const directory = info?.[index]?.directory;
    if (typeof directory !== 'string') return;
    const selection = `${workspaceName(directory)}:workspace:model-selection`;
    if (!models.has(selection)) models.set(selection, new Set());
    const editor = workspaceName(encodeServer(directory));
    for (const session of [tab.sessionId, tab.routeSessionId]) if (session) {
      documents.add(`${editor}:session:${session}:prompt`);
      models.get(selection).add(session);
    }
  });
  return {documents, models};
}

// Session-specific model/effort overrides are separate from the global Ultra Max
// preference. Leave entries for other sessions and other servers untouched.
function readSelections(editors) {
  const choices = [];
  for (const [key, sessions] of editors.models) {
    const data = JSON.parse(localStorage.getItem(key) || '{}').session;
    for (const session of sessions) if (data && Object.hasOwn(data, session)) {
      choices.push([key, session, data[session]]);
    }
  }
  return choices;
}

function stageSelections(editors, choices = []) {
  if (!Array.isArray(choices)) throw Error('Invalid workspace selections');
  const updates = new Map();
  // An omitted override means inherit. Replace just the snapshot's local
  // sessions, staging all removals until the explicit choices validate.
  for (const [key, sessions] of editors.models) {
    const data = JSON.parse(localStorage.getItem(key) || '{}');
    if (!data?.session) continue;
    for (const session of sessions) if (Object.hasOwn(data.session, session)) {
      delete data.session[session];
      updates.set(key, data);
    }
  }
  for (const [key, session, choice] of choices) {
    if (!editors.models.get(key)?.has(session)) throw Error('Unexpected workspace selection');
    const data = updates.get(key) ?? JSON.parse(localStorage.getItem(key) || '{}');
    data.session = {...data.session, [session]: choice};
    updates.set(key, data);
  }
  return updates;
}

const result = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
let database;
function drafts() {
  if (!database) {
    const request = indexedDB.open('opencode-drafts', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('documents');
      request.result.createObjectStore('blobs');
    };
    database = result(request);
  }
  return database;
}

function references(documents) {
  const keys = new Set();
  for (const [, raw] of documents) {
    JSON.parse(raw, (_, value) => {
      if (value?.blob?.id) keys.add(value.blob.id);
      if (Array.isArray(value?.blob?.ids)) for (const key of value.blob.ids) keys.add(key);
      return value;
    });
  }
  return keys;
}

const blobBase64Cache = new Map();
const MAX_BLOB_CACHE = 128;
let draftsDirty = true;
let draftsDirtyVersion = 0;
let cachedDraftSignature = '';
let cachedDraftResult = {documents: [], blobs: []};

async function readDrafts(editors, force = false) {
  const startVersion = draftsDirtyVersion;
  if (!editors.documents.size) {
    if (draftsDirtyVersion === startVersion) draftsDirty = false;
    cachedDraftSignature = '';
    cachedDraftResult = {documents: [], blobs: []};
    return cachedDraftResult;
  }
  const sig = [...editors.documents].sort().join('\n');
  if (!force && !draftsDirty && sig === cachedDraftSignature) {
    return cachedDraftResult;
  }
  const db = await drafts();
  const tx = db.transaction(['documents', 'blobs']);
  const store = tx.objectStore('documents');
  const entries = await Promise.all([...editors.documents].map(async key => [key, await result(store.get(key))]));
  const documents = entries.filter(([, raw]) => raw !== undefined);
  const ids = [...references(documents)];
  const objects = await Promise.all(ids.map(key => result(tx.objectStore('blobs').get(key))));
  // Large texts use the same content-addressed blob store as file attachments.
  if (objects.reduce((n, blob) => n + (blob?.size || 0), 0) > limit * 0.75) throw Error('Workspace too large');
  const blobs = (await Promise.all(objects.map(async (blob, index) => {
    if (!blob) return null;
    const key = ids[index];
    const cached = blobBase64Cache.get(key);
    if (cached && cached.size === blob.size && cached.type === blob.type) {
      blobBase64Cache.delete(key);
      blobBase64Cache.set(key, cached);
      return [key, blob.type, cached.encoded];
    }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    const encoded = btoa(text);
    if (blobBase64Cache.size >= MAX_BLOB_CACHE) {
      const oldest = blobBase64Cache.keys().next().value;
      if (oldest !== undefined) blobBase64Cache.delete(oldest);
    }
    blobBase64Cache.set(key, {size: blob.size, type: blob.type, encoded});
    return [key, blob.type, encoded];
  }))).filter(Boolean);
  if (draftsDirtyVersion === startVersion) {
    draftsDirty = false;
    cachedDraftSignature = sig;
    cachedDraftResult = {documents, blobs};
  }
  return {documents, blobs};
}

async function restoreDrafts(saved, editors, signal) {
  if (!saved.documents.length && !saved.blobs.length) return;
  const keys = references(saved.documents);
  const blobs = saved.blobs.map(([key, type, raw]) => {
    if (!keys.delete(key)) throw Error('Unexpected draft attachment');
    return [key, new Blob([Uint8Array.from(atob(raw), ch => ch.charCodeAt(0))], {type})];
  });
  if (keys.size || !saved.documents.every(([key, raw]) => editors.documents.has(key) && typeof raw === 'string'))
    throw Error('Incomplete workspace');
  const db = await drafts();
  signal.throwIfAborted();
  const tx = db.transaction(['documents', 'blobs'], 'readwrite');
  const abort = () => { try { tx.abort(); } catch {} };
  signal.addEventListener('abort', abort, {once: true});
  try {
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
      for (const [key, blob] of blobs) tx.objectStore('blobs').put(blob, key);
      for (const [key, raw] of saved.documents) tx.objectStore('documents').put(raw, key);
    });
  } finally { signal.removeEventListener('abort', abort); }
}

function selectTab(tabs, recent, selected) {
  const current = selected && selected.server === location.origin ? tabs.findIndex(tab => tabKey(tab) === tabKey(selected)) : -1;
  if (current >= 0) return current;
  const remembered = tabs.findIndex(tab => tabKey(tab) === recent);
  return remembered >= 0 ? remembered : tabs.length - 1;
}

function resume(active) {
  if (active && location.pathname === '/' && !location.hash &&
      [...new URLSearchParams(location.search).keys()].every(key => key === 'auth_token')) {
    const target = new URL(route(active), location.origin);
    // Bootstrap consumes the one-time pairing parameter. Never store the URL.
    const pairing = new URLSearchParams(location.search).get('auth_token');
    if (pairing) target.searchParams.set('auth_token', pairing);
    history.replaceState(history.state, '', target.pathname + target.search);
  }
}

let offerRecovery = false, workspace, opened = false;

// 0.10.0 wrote exactly the same empty v1 workspace on Home and on closing
// the last preview. Neither case authorizes reopening anything automatically.
function ambiguousEmpty(saved) {
  return saved.tabs.length === 0 && saved.active === -1 && !Object.hasOwn(saved, 'closedAll') &&
    !saved.documents.length && !saved.blobs.length && ['info', 'panes', 'choices'].every(field =>
      saved[field] === undefined || (Array.isArray(saved[field]) && saved[field].length === 0));
}

// Only a reload in the same WebView may prefer its own tab metadata. A new
// process can reuse a port whose localStorage predates a close in another origin.
function takeReload(reload) {
  try {
    const raw = sessionStorage.getItem(reloadKey);
    sessionStorage.removeItem(reloadKey);
    if (!reload || !raw || new TextEncoder().encode(raw).byteLength > limit) return;
    const state = JSON.parse(raw);
    if (Array.isArray(state.tabs) && state.tabs.every(tab => tab.server === location.origin) &&
        Array.isArray(state.info) && state.info.length === state.tabs.length &&
        Number.isInteger(state.active) && (state.tabs.length ? state.tabs[state.active] : state.active === -1)) return state;
  } catch { /* The regular V5 tab store and native snapshot remain available. */ }
}

async function restore(signal) {
  const saved = await host().workspaceGet();
  signal.throwIfAborted();
  const reload = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  const local = localStorage.getItem(storage);
  const pendingTabs = takeReload(reload);
  if (saved !== null) {
    if (saved.version !== 1 || !Array.isArray(saved.tabs) || !Array.isArray(saved.documents) ||
        !Array.isArray(saved.blobs) || new TextEncoder().encode(JSON.stringify(saved)).byteLength > limit ||
        saved.tabs.some(item => !item || Object.hasOwn(item, 'server'))) throw Error('Unknown desktop workspace format');
    for (const field of ['info', 'panes']) {
      const values = saved[field];
      if (values !== undefined && (!Array.isArray(values) || values.length !== saved.tabs.length))
        throw Error('Invalid desktop workspace metadata');
    }
  }
  if (!pendingTabs && (saved === null || (reload && local !== null))) {
    // Keep V5's editor data on reload. When no native snapshot exists, adopt
    // local tabs on first observation, without copying any foreign tab.
    if (local === null) {
      offerRecovery = location.pathname === '/' && localStorage.getItem(`${storage}.closed`) === null;
    } else {
      const stored = JSON.parse(local);
      if (!Array.isArray(stored)) throw Error('Invalid local workspace tabs');
      if (!stored.length) {
        offerRecovery = !!saved && ambiguousEmpty(saved) && location.pathname === '/';
        if (!saved && location.pathname === '/') {
          const closed = JSON.parse(localStorage.getItem(`${storage}.closed`) || '[]');
          offerRecovery = Array.isArray(closed) && closed.length === 0;
        }
        // An empty legacy mirror without a close record is not an intentional
        // close. Keep the recovery offer available until the first real edit.
        opened = !offerRecovery && (!saved || saved.tabs.length > 0);
      } else if (!reload) {
        const localTabs = stored.filter(tab => tab?.server === location.origin).map(portable);
        const recent = JSON.parse(localStorage.getItem(`${storage}.recent`) || '{}');
        resume(localTabs[selectTab(localTabs, recent.key)]);
      }
    }
    return;
  }
  const state = pendingTabs ?? saved;
  const tabs = state.tabs.map(item => ({...portable(item), server: location.origin}));
  const active = Number.isInteger(state.active) && tabs[state.active];
  if ((tabs.length && !active) || (!tabs.length && state.active !== undefined && state.active !== -1) ||
      new Set(tabs.map(tabKey)).size !== tabs.length) throw Error('Invalid desktop tabs');
  if (pendingTabs) {
    // An empty reload record means the last local tab actually closed. The
    // observer will commit it even if the previous native write was rejected.
    opened = !tabs.length;
  } else {
    const editors = openEditors(tabs, saved.info);
    const selections = stageSelections(editors, saved.choices);
    await restoreDrafts(saved, editors, signal);
    signal.throwIfAborted();
    for (const [key, data] of selections) localStorage.setItem(key, JSON.stringify(data));
  }
  for (const field of pendingTabs ? ['info'] : ['info', 'panes']) {
    const entries = tabs.flatMap((tab, i) => state[field]?.[i] ? [[tabKey(tab), state[field][i]]] : []);
    localStorage.setItem(`${storage}.${field}`, JSON.stringify(Object.fromEntries(entries)));
  }
  localStorage.setItem(`${storage}.recent`, JSON.stringify(active ? {key: tabKey(active)} : {}));
  localStorage.setItem(storage, JSON.stringify(tabs));
  offerRecovery = !pendingTabs && ambiguousEmpty(saved) && location.pathname === '/';
  resume(active);
}

let lastWrite, scheduled, revision = 0, savedRevision = -1, usable = false;
const writers = new Set(), pending = new Set(), failed = new Set(), transitions = new Set();

// Existing history is not evidence that a tab was open. Offer an explicit
// selection from the same local list already shown on Home, without a new API
// request, a modal at startup, or guessing what the user intentionally closed.
export function workspaceRecovery(home, manager, transition) {
  if (!offerRecovery) return null;
  function candidates() {
    if (!offerRecovery || home.server !== location.origin || !manager.ready() || !manager.closedReady() ||
        manager.store.length || manager.preview() || manager.closed.length) return [];
    const sessions = home.groups.flatMap(group => group.sessions.map(record => record.session));
    const used = sessions.filter(s => sessionID(s.id) && !s.parentID && s.time?.archived == null &&
      s.location?.directory && (s.time?.idle || s.time?.viewed || s.tokens?.input > 0 || s.tokens?.output > 0));
    const recent = s => Number(new Date(s.time.viewed ?? s.time.updated ?? s.time.created));
    return used.sort((a, b) => recent(b) - recent(a)).slice(0, 8);
  }
  const element = (tag, text) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };
  const panel = element('details');
  panel.dataset.component = 'workspace-recovery';
  panel.className = 'min-w-0 rounded-[6px] text-v2-text-text-base';
  panel.style.cssText = 'padding:8px 12px;margin:0 0 8px;font-size:13px;background:var(--v2-background-bg-layer-02)';
  const summary = element('summary'), hint = element('p'), list = element('div'), open = element('button');
  summary.style.cssText = 'cursor:pointer;font-weight:550;display:list-item';
  hint.className = 'text-v2-text-text-muted';
  hint.style.margin = '6px 0';
  open.type = 'button';
  open.style.cssText = 'border:1px solid currentColor;border-radius:6px;padding:5px 10px;margin-top:6px';
  panel.append(summary, hint, list, open);
  const selected = new Set();
  function refresh() {
    open.disabled = !selected.size;
    open.style.opacity = open.disabled ? '0.5' : '1';
    open.style.cursor = open.disabled ? 'default' : 'pointer';
  }
  open.addEventListener('click', () => {
    const choices = candidates().filter(s => selected.has(s.id));
    if (!choices.length || !panel.isConnected) return;
    transition(() => {
      choices.forEach((session, index) => home.onOpenSession(session, {background: index !== 0}));
    });
  });
  let previous;
  return () => {
    const sessions = candidates();
    if (!sessions.length) return null;
    const pt = home.language.intl().startsWith('pt');
    const signature = JSON.stringify([pt, sessions.map(s => [s.id, s.title])]);
    if (signature === previous) return panel;
    previous = signature;
    summary.textContent = pt ? 'Reabrir conversas recentes' : 'Reopen recent conversations';
    hint.textContent = pt ? 'Escolha as conversas para abrir em abas. As tarefas não serão retomadas.' :
      'Choose conversations to open in tabs. Tasks will not restart.';
    open.textContent = pt ? 'Abrir selecionadas' : 'Open selected';
    for (const key of selected) if (!sessions.some(s => s.id === key)) selected.delete(key);
    list.replaceChildren(...sessions.map(session => {
      const row = element('label'), box = element('input');
      row.style.cssText = 'display:flex;align-items:center;gap:8px;min-height:28px;cursor:pointer';
      box.type = 'checkbox';
      box.checked = selected.has(session.id);
      box.style.cssText = 'appearance:auto;flex:none;width:15px;height:15px;cursor:pointer';
      box.addEventListener('change', () => {
        if (box.checked) selected.add(session.id);
        else selected.delete(session.id);
        refresh();
      });
      const title = element('bdi', session.title || home.language.t('session.tab.session'));
      title.className = 'truncate';
      row.append(box, title);
      return row;
    }));
    refresh();
    return panel;
  };
}

function changed(debounceMs = 650) {
  revision++;
  if (!usable) return;
  if (scheduled) clearTimeout(scheduled);
  scheduled = setTimeout(() => {
    scheduled = undefined;
    const run = () => { void flushWorkspace(false); };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, {timeout: 350});
    else run();
  }, debounceMs);
}

// Observe the committed Tabs store, not the debounced localStorage mirror or
// visible DOM. Home hides the current route but keeps the project preview open.
// Only the preview store knows when it has actually been closed or replaced.
export function observeWorkspaceSession(current, manager, lookup) {
  if (!usable || !manager.ready() || !manager.recentReady() || !manager.infoReady()) return;
  const tabs = manager.store.filter(tab => tab.server === location.origin);
  const preview = manager.preview();
  const localOnly = tabs.length === manager.store.length && (!preview || preview.server === location.origin);
  if (preview?.server === location.origin && !tabs.some(tab => tabKey(tab) === tabKey(preview))) tabs.push(preview);
  if (tabs.length) {
    opened = true;
    offerRecovery = false;
  }
  // Project layouts can omit the titlebar component that writes tabs.info.
  // Retain the directory for inactive editors too, without fetching history.
  const info = tabs.map(tab => {
    if (tab.type !== 'session') return null;
    const known = manager.info[tabKey(tab)];
    const session = lookup(tab.sessionId) ?? (tab.routeSessionId && lookup(tab.routeSessionId));
    const directory = session?.location?.directory ?? known?.directory;
    if (!known && !session) return null;
    return {directory, title: session?.title ?? known?.title, prompted: known?.prompted};
  });
  const active = selectTab(tabs, manager.recentKey(), current ?? preview);
  // Detach Solid proxies here, before awaiting any editor transactions.
  const next = JSON.stringify({tabs, active, info});
  if (!localOnly) {
    try { sessionStorage.removeItem(reloadKey); } catch {}
  }
  if (workspace === next) return;
  workspace = next;
  if (opened && localOnly) try {
    sessionStorage.removeItem(reloadKey);
    if (new TextEncoder().encode(next).byteLength <= limit) sessionStorage.setItem(reloadKey, next);
  } catch { /* Exit uses the native snapshot independently of sessionStorage. */ }
  changed();
}

export function registerWorkspaceFlush(flush, transition) {
  if (!host()?.workspaceSet) return;
  writers.add(flush);
  transitions.add(transition);
}

export function workspaceKey(key) {
  return typeof key === 'string' && (key.startsWith(storage) || key.endsWith(':prompt') || key.endsWith(':workspace:model-selection'));
}

// Track the actual IndexedDB commit promises, including hydration when a user
// edits a draft immediately after opening it. Never report an early success.
export function trackWorkspaceWrite(key, operation) {
  if (!host()?.workspaceSet || !workspaceKey(key)) return;
  if (key.endsWith(':prompt')) { draftsDirty = true; draftsDirtyVersion++; }
  const done = ok => {
    if (ok === false) failed.add(key);
    else failed.delete(key);
    if (key.endsWith(':prompt')) { draftsDirty = true; draftsDirtyVersion++; }
    changed();
  };
  if (!(operation instanceof Promise)) return done(operation);
  const write = operation.then(done, () => done(false)).finally(() => pending.delete(write));
  pending.add(write);
}

async function persist(forceDrafts = false) {
  do {
    for (const writer of writers) writer();
    if (pending.size) await Promise.all([...pending]);
    for (const writer of writers) writer();
    if (pending.size) continue;
    if (failed.size) return false;
    const start = revision;
    if (savedRevision === start && !forceDrafts) return true;
    if (!workspace) return false;
    // An initial empty mount is not a close. In particular, do not replace a
    // previous snapshot or manufacture one on a first visit to Home.
    if (!opened) return true;
    const {tabs: open, active, info} = JSON.parse(workspace);
    const tabs = open.map(portable);
    if (tabs[active]?.type === 'session' && !info[active]?.directory) return false;
    const regions = JSON.parse(localStorage.getItem(`${storage}.panes`) || '{}');
    const panes = tabs.map(tab => regions[tabKey(tab)] ?? null);
    const editors = openEditors(tabs, info);
    const snapshot = {version: 1, tabs, active, info, panes,
      choices: readSelections(editors), ...await readDrafts(editors, forceDrafts)};
    if (!tabs.length) snapshot.closedAll = true;
    if (start !== revision || pending.size) continue;
    const bytes = JSON.stringify(snapshot);
    if (new TextEncoder().encode(bytes).byteLength > limit) return false;
    if (bytes !== lastWrite) {
      const reply = await host().workspaceSet(snapshot);
      if (reply?.ok !== true) return false;
      lastWrite = bytes;
    }
    savedRevision = start;
    forceDrafts = false;
    for (const writer of writers) writer();
  } while (pending.size || revision !== savedRevision);
  return true;
}

let saving;
function flushWorkspace(forceDrafts = true) {
  if (!usable) return Promise.resolve(false);
  if (scheduled) { clearTimeout(scheduled); scheduled = undefined; }
  if (forceDrafts) { draftsDirty = true; draftsDirtyVersion++; }
  return saving ??= persist(forceDrafts).catch(() => false).finally(() => { saving = undefined; });
}

async function bounded(operation, ms) {
  const controller = new AbortController();
  let timer;
  const timeout = new Promise(resolve => {
    timer = setTimeout(() => { controller.abort(); resolve(false); }, ms);
  });
  try { return await Promise.race([operation(controller.signal), timeout]); }
  catch { return false; }
  finally { clearTimeout(timer); }
}

export async function startWorkspace(sync) {
  if (!host()?.workspaceGet || !host()?.workspaceSet) return;
  const ready = bounded(async signal => { await restore(signal); return true; }, 1400);
  window.__CATHORIZON_FLUSH_UI__ = () => bounded(async signal => {
    await Promise.all([ready, sync?.ready]);
    // Join any in-progress navigation before draining debounced Solid stores.
    await Promise.all([...transitions].map(join => join(() => {})));
    if (saving) await saving;
    signal.throwIfAborted();
    for (const writer of writers) writer();
    const results = await Promise.all([flushWorkspace(), sync?.flush()]);
    return results.every(value => value === true);
  }, 3000);
  usable = await ready;
  if (usable) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void flushWorkspace();
    });
  }
}
