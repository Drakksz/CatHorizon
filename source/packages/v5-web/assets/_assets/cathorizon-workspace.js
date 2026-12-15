// Desktop recovery is local to the Windows profile. Only open tabs belonging to
// this sidecar and their editor documents may cross the WebView origin boundary.
import { n as encodeServer, r as hash } from './encode-DO9V0ZMq.js';
import { t as normalizeDirectory } from './path-m0dFCAHb.js';

const storage = 'opencode.window.gambiarra-v5-main.dat:tabs';
const limit = 8 * 1024 * 1024;
const id = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,200}$/.test(value);
const host = () => globalThis.window?.__CATHORIZON_NATIVE__;
const route = tab => tab.type === 'draft' ? `/new-session?draftId=${tab.draftID}` :
  `/server/${encodeServer(location.origin)}/session/${tab.routeSessionId ?? tab.sessionId}`;
const tabKey = tab => tab.type === 'draft' ? `draft:${tab.draftID}` :
  `${location.origin}\n${route({...tab, routeSessionId: undefined})}`;

function portable(tab) {
  if (tab.type === 'session' && id(tab.sessionId) &&
      [tab.routeSessionId, tab.routeParentId].every(key => key === undefined || id(key))) {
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

function restoreSelections(editors, choices = []) {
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
  for (const [key, data] of updates) localStorage.setItem(key, JSON.stringify(data));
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

async function readDrafts(editors) {
  if (!editors.documents.size) return {documents: [], blobs: []};
  const db = await drafts();
  const tx = db.transaction(['documents', 'blobs']);
  const store = tx.objectStore('documents');
  const entries = await Promise.all([...editors.documents].map(async key => [key, await result(store.get(key))]));
  const documents = entries.filter(([, raw]) => raw !== undefined);
  const ids = [...references(documents)];
  const objects = await Promise.all(ids.map(key => result(tx.objectStore('blobs').get(key))));
  // Large texts use the same content-addressed blob store as file attachments.
  if (objects.reduce((n, blob) => n + blob.size, 0) > limit * 0.75) throw Error('Workspace too large');
  const blobs = await Promise.all(objects.map(async (blob, index) => {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return [ids[index], blob.type, btoa(text)];
  }));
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

function selectTab(tabs, recent) {
  const current = tabs.findIndex(tab => route(tab) === location.pathname + location.search);
  if (current >= 0) return current;
  const remembered = tabs.findIndex(tab => tabKey(tab) === recent);
  return remembered >= 0 ? remembered : tabs.length - 1;
}

async function restore(signal) {
  const saved = await host().workspaceGet();
  signal.throwIfAborted();
  if (saved == null) return;
  if (saved.version !== 1 || !Array.isArray(saved.tabs) || !Array.isArray(saved.documents) ||
      !Array.isArray(saved.blobs)) throw Error('Unknown desktop workspace format');
  // A reload can have newer local edits than the last completed native write.
  const reload = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  if (reload && localStorage.getItem(storage) !== null) return;
  const tabs = saved.tabs.map(item => ({...portable(item), server: location.origin}));
  const active = Number.isInteger(saved.active) && tabs[saved.active];
  if (tabs.length && !active) throw Error('Invalid active tab');
  const editors = openEditors(tabs, saved.info);
  await restoreDrafts(saved, editors, signal);
  signal.throwIfAborted();
  restoreSelections(editors, saved.choices);
  for (const field of ['info', 'panes']) {
    const entries = tabs.flatMap((tab, i) => saved[field]?.[i] ? [[tabKey(tab), saved[field][i]]] : []);
    localStorage.setItem(`${storage}.${field}`, JSON.stringify(Object.fromEntries(entries)));
  }
  localStorage.setItem(`${storage}.recent`, JSON.stringify(active ? {key: tabKey(active)} : {}));
  localStorage.setItem(storage, JSON.stringify(tabs));
  if (active && location.pathname === '/' && !location.hash &&
      [...new URLSearchParams(location.search).keys()].every(key => key === 'auth_token')) {
    const target = new URL(route(active), location.origin);
    // Bootstrap consumes the one-time pairing parameter. Never store the URL.
    const pairing = new URLSearchParams(location.search).get('auth_token');
    if (pairing) target.searchParams.set('auth_token', pairing);
    history.replaceState(history.state, '', target.pathname + target.search);
  }
}

let lastWrite, scheduled, revision = 0, savedRevision = -1, usable = false;
const writers = new Set(), pending = new Set(), failed = new Set(), transitions = new Set();
let activeSession, savedWithoutTabStore = false;

function changed() {
  revision++;
  if (usable && !scheduled) scheduled = setTimeout(() => { scheduled = undefined; void flushWorkspace(); }, 650);
}

// Project previews have a live editor but aren't in the pinned tab store. Track
// only the displayed local session; closing or replacing a preview retires it.
export function observeWorkspaceSession(tab, session, preview) {
  if (!host()?.workspaceSet) return;
  let next;
  if (tab?.type === 'session' && tab.server === location.origin) {
    const {sessionId, routeSessionId, routeParentId} = tab;
    const directory = session?.id === (routeSessionId ?? sessionId) ? session.location?.directory : undefined;
    next = {tab: {type: 'session', sessionId, routeSessionId, routeParentId}, directory, preview: tab === preview};
  }
  if (JSON.stringify(next) === JSON.stringify(activeSession)) return;
  activeSession = next;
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
  const done = ok => {
    if (ok === false) failed.add(key);
    else failed.delete(key);
    changed();
  };
  if (!(operation instanceof Promise)) return done(operation);
  const write = operation.then(done, () => done(false)).finally(() => pending.delete(write));
  pending.add(write);
}

async function persist() {
  do {
    for (const writer of writers) writer();
    if (pending.size) await Promise.all([...pending]);
    for (const writer of writers) writer();
    if (pending.size) continue;
    if (failed.size) return false;
    const start = revision;
    if (savedRevision === start) return true;
    const raw = localStorage.getItem(storage);
    const current = activeSession;
    if (raw === null && !current?.preview) {
      if (current || document.querySelector('[data-titlebar-tab]')) return false;
      // A preview can open and close without ever creating the pinned store.
      // Retire its snapshot, but never interpret a lost pinned store as a close.
      if (!savedWithoutTabStore) return savedRevision < 0;
    }
    const tabs = JSON.parse(raw ?? '[]').filter(tab => tab.server === location.origin).map(portable);
    if (current?.preview && !tabs.some(tab => tabKey(tab) === tabKey(current.tab))) tabs.push(portable(current.tab));
    const get = field => JSON.parse(localStorage.getItem(`${storage}.${field}`) || '{}');
    const aligned = field => {
      const data = get(field);
      return tabs.map(tab => data[tabKey(tab)] ?? null);
    };
    const info = aligned('info');
    if (current) {
      const index = tabs.findIndex(tab => tabKey(tab) === tabKey(current.tab));
      if (index >= 0 && !info[index]?.directory) {
        if (typeof current.directory !== 'string') return false;
        info[index] = {...info[index], directory: current.directory};
      }
    }
    const editors = openEditors(tabs, info);
    const snapshot = {version: 1, tabs, active: selectTab(tabs, get('recent').key), info,
      panes: aligned('panes'), choices: readSelections(editors), ...await readDrafts(editors)};
    if (start !== revision || pending.size) continue;
    const bytes = JSON.stringify(snapshot);
    if (new TextEncoder().encode(bytes).byteLength > limit) return false;
    if (bytes !== lastWrite) {
      const reply = await host().workspaceSet(snapshot);
      if (reply?.ok !== true) return false;
      lastWrite = bytes;
    }
    savedWithoutTabStore = raw === null;
    savedRevision = start;
    for (const writer of writers) writer();
  } while (pending.size || revision !== savedRevision);
  return true;
}

let saving;
function flushWorkspace() {
  if (!usable) return Promise.resolve(false);
  return saving ??= persist().catch(() => false).finally(() => { saving = undefined; });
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
  if (usable) document.addEventListener('visibilitychange', () => {
    if (document.hidden) void flushWorkspace();
  });
}
