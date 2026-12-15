/* CatHorizon 0.7.0: account pools and explicit client configuration workflows. */

const CLIENTS = [
  ["claude-code", "Claude Code"], ["codex", "Codex"],
  ["antigravity", "Antigravity"], ["cursor", "Cursor"],
];
const PROVIDERS = new Set(["chatgpt", "claude", "gemini", "grok"]);

function basicAuthorization(password) {
  const bytes = new TextEncoder().encode(`opencode:${password}`);
  return `Basic ${btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(""))}`;
}

export function updatePanelLabel(locale) {
  return String(locale).startsWith("en") ? "Client integrations" : "Integrações de clientes";
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = String(text);
  return node;
}

function stylesheet() {
  if (document.querySelector("link[data-cathorizon-update-style]")) return;
  const link = element("link");
  link.rel = "stylesheet";
  link.href = new URL("./cathorizon-client-integrations.css", import.meta.url).href;
  link.dataset.cathorizonUpdateStyle = "true";
  document.head.append(link);
}

function field(label, input) {
  const node = element("label", "ch-update-field");
  input.setAttribute("aria-label", label);
  node.append(element("span", "ch-update-muted", label), input);
  return node;
}

function button(label, action, options = {}) {
  const node = element("button", `ch-update-button${options.primary ? " ch-update-primary" : ""}`, label);
  node.type = "button";
  node.disabled = Boolean(options.disabled);
  if (options.action) node.dataset.action = options.action;
  node.addEventListener("click", action);
  return node;
}

function createController(kind) {
  stylesheet();
  const root = element("section", "ch-update-panel");
  root.dataset.cathorizonUpdatePanel = kind;
  let connection, active = false, locale = "pt-BR", disposed = false, pending = false;
  let generation = 0;
  const requests = new Set();
  const text = (pt, en) => locale.startsWith("en") ? en : pt;
  const announce = (message, failure = false) => {
    const node = root.querySelector("[data-update-message]");
    if (!node) return;
    node.textContent = message;
    node.dataset.error = String(failure);
    node.setAttribute("role", failure ? "alert" : "status");
  };
  function clearRequests() {
    generation++;
    for (const request of requests) request.controller.abort();
    requests.clear();
  }
  function cancelReads() {
    for (const request of requests) if (request.method === "GET") request.controller.abort();
  }
  async function request(path, body, method = body == null ? "GET" : "POST") {
    if (!connection?.url) throw Error(text("Motor local indisponível.", "Local engine unavailable."));
    const controller = new AbortController();
    const current = generation;
    const pendingRequest = { controller, method };
    requests.add(pendingRequest);
    const timeout = setTimeout(() => controller.abort(), 20000);
    const headers = { accept: "application/json" };
    try {
      if (connection.password) headers.authorization = basicAuthorization(connection.password);
      if (body != null) headers["content-type"] = "application/json";
      const response = await fetch(new URL(path, connection.url), {
        method, headers, cache: "no-store", signal: controller.signal,
        body: body == null ? undefined : JSON.stringify(body),
      });
      const data = await response.json().catch(() => ({}));
      if (disposed || !active || controller.signal.aborted || current !== generation) throw new DOMException("Stale response", "AbortError");
      if (!response.ok || data.ok === false) {
        const error = Error(data.error?.message || `HTTP ${response.status}`);
        error.status = response.status;
        error.code = data.error?.code;
        throw error;
      }
      return data;
    } finally {
      clearTimeout(timeout);
      requests.delete(pendingRequest);
    }
  }
  function header(title, description, refresh) {
    const head = element("header", "ch-update-header");
    const copy = element("div");
    copy.append(element("h2", "settings-tab-title", title), element("p", "ch-update-muted", description));
    head.append(copy, button(text("Atualizar", "Refresh"), refresh, { disabled: pending, action: "refresh" }));
    const message = element("p", "ch-update-message");
    message.dataset.updateMessage = "true";
    message.setAttribute("aria-live", "polite");
    root.append(head, message);
  }
  return {
    root, text, request, announce, header, cancelReads,
    get version() { return generation; },
    get language() { return locale; },
    get pending() { return pending; },
    get active() { return active && !disposed; },
    set pending(value) { pending = value; },
    setContext(next, load, reset) {
      if (disposed) return;
      const changed = next.connection?.url !== connection?.url || next.connection?.password !== connection?.password;
      const languageChanged = String(next.language || "pt-BR") !== locale;
      const opened = Boolean(next.active) && !active;
      connection = next.connection ? { url: next.connection.url, password: next.connection.password } : undefined;
      locale = String(next.language || "pt-BR");
      active = Boolean(next.active);
      if (changed || !active) clearRequests();
      if (changed) reset();
      if (active && (opened || changed || languageChanged)) load(changed);
    },
    dispose() { disposed = true; active = false; clearRequests(); },
  };
}

function dateLabel(value, locale) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString(locale, { dateStyle: "short", timeStyle: "short" });
}

/** The inherited appearance screen uses the 20 MiB alias; Studio keeps its 25 MiB route. */
export async function requestUiWallpaper(connection, method = "GET", image, signal) {
  if (!connection?.url) throw Error("Motor local indisponível.");
  const headers = {};
  if (connection.password) headers.authorization = basicAuthorization(connection.password);
  if (method === "POST") {
    if (!(image instanceof Blob) || !image.type.startsWith("image/") || image.size === 0 || image.size > 20971520) {
      throw Error("A imagem deve ter entre 1 byte e 20 MiB.");
    }
    headers["content-type"] = image.type;
  }
  const response = await fetch(new URL("/_larpcode/ui-wallpaper", connection.url), {
    method, headers, cache: "no-store", body: method === "POST" ? image : undefined, signal,
  });
  if (method === "GET" && response.status === 404) return null;
  if (method === "GET" && response.ok) {
    const blob = await response.blob();
    if (!blob.type.startsWith("image/") || !blob.size || blob.size > 20971520) throw Error("Imagem persistida inválida.");
    return blob;
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.ok !== true) throw Error(result?.error?.message || `HTTP ${response.status}`);
  return result;
}

export function createWebModelsPanel() {
  const ui = createController("web-models");
  const { root, text } = ui;
  let status, poll, confirmRemoval = "", busy = false, reloadAfterOperation = false;
  let refreshNumber = 0;
  const failedActions = new Set();
  const replies = new Map();
  const accounts = provider => Array.isArray(provider.accounts) ? provider.accounts : Array.isArray(provider.slots) ? provider.slots : null;
  const hasLogin = () => status?.providers?.some(provider => provider.loginWindowOpen || accounts(provider)?.some(account => account.loginWindowOpen));

  function resetConnection() {
    refreshNumber++;
    clearTimeout(poll);
    status = undefined; replies.clear(); failedActions.clear(); confirmRemoval = "";
    busy = false; ui.pending = false; reloadAfterOperation = false;
    root.replaceChildren();
  }
  function beginOperation() {
    const version = ui.version;
    busy = true; refreshNumber++; ui.pending = false;
    clearTimeout(poll); ui.cancelReads(); updateDisabled();
    return version;
  }
  function finishOperation(version) {
    if (version !== ui.version) return;
    busy = false; updateDisabled(); schedule();
    if (reloadAfterOperation && ui.active) { reloadAfterOperation = false; void refresh(false, true); }
  }
  function schedule() {
    clearTimeout(poll);
    if (ui.active && hasLogin()) poll = setTimeout(() => void refresh(true), 1500);
  }
  async function refresh(quiet = false, reset = false) {
    if (reset) { status = undefined; replies.clear(); failedActions.clear(); confirmRemoval = ""; }
    if (busy) { reloadAfterOperation = true; render(); return; }
    const current = ++refreshNumber;
    ui.pending = true;
    if (!quiet) render();
    try {
      const response = await ui.request("/_larpcode/web-models/status");
      if (current !== refreshNumber) return;
      if (!Array.isArray(response.providers)) throw Error(text("Status de contas inválido.", "Invalid account status."));
      status = response;
      render();
    } catch (error) {
      if (current === refreshNumber && error.name !== "AbortError") ui.announce(error.message, true);
    } finally { if (current === refreshNumber) { ui.pending = false; schedule(); updateDisabled(); } }
  }
  function updateDisabled() {
    for (const node of root.querySelectorAll("button,select")) {
      node.disabled = busy || ui.pending || node.dataset.unavailable === "true";
    }
  }
  function unavailable(node, condition) {
    node.dataset.unavailable = String(Boolean(condition));
    node.disabled = Boolean(condition || busy || ui.pending);
    return node;
  }
  async function operation(provider, action, account, extra = {}) {
    if (busy) return;
    const version = beginOperation();
    const body = { provider: provider.id, ...extra };
    if (account?.id) body.accountId = account.id;
    try {
      const response = await ui.request(`/_larpcode/web-models/${action}`, body);
      refreshNumber++; ui.cancelReads();
      if (action === "test") replies.set(`${provider.id}:${account?.id || "legacy"}`, response.reply || text("Sem resposta de texto.", "No text response."));
      if (Array.isArray(response.providers)) status = response;
      else status = await ui.request("/_larpcode/web-models/status");
      confirmRemoval = "";
      render();
      ui.announce(action === "reset-cooldown"
        ? text("Espera local removida. A quota do serviço continua valendo.", "Local cooldown cleared. Service quotas still apply.")
        : action === "login" ? text("Janela de login solicitada. Conclua a conexão no navegador.", "Login window requested. Complete sign-in in the browser.")
        : text("Operação concluída.", "Operation completed."));
    } catch (error) {
      if (error.status === 404 || error.status === 405) failedActions.add(action);
      if (error.name !== "AbortError") { render(); ui.announce(error.message, true); }
    } finally {
      finishOperation(version);
    }
  }
  function action(provider, name, label, account, extra, disabled = false) {
    return unavailable(button(label, () => void operation(provider, name, account, extra), { action: name }), disabled || failedActions.has(name));
  }
  function quota(account) {
    const q = account.quota || {};
    const cooling = Date.parse(account.cooldownUntil || "") > Date.now();
    const labels = {
      ready: text("Disponível", "Ready"), low: text("Cota baixa", "Low quota"),
      exhausted: text("Cota esgotada", "Quota exhausted"), auth_error: text("Reconectar conta", "Reconnect account"),
      challenge: text("Verificação necessária", "Verification required"), unknown: text("Cota desconhecida", "Quota unknown"),
    };
    const label = element("span", "ch-update-badge", cooling ? text("Em espera", "Cooling down") : labels[q.status] || labels.unknown);
    label.dataset.tone = cooling ? "exhausted" : q.status || "unknown";
    return label;
  }
  function removeConfirmation(provider, account, container) {
    const key = `${provider.id}:${account?.id || "all"}`;
    const ask = button(account ? text("Remover", "Remove") : text("Remover todas", "Remove all"), () => { confirmRemoval = key; render(); }, { action: "ask-disconnect" });
    container.append(ask);
    if (confirmRemoval !== key) return;
    const confirm = element("div", "ch-update-confirm");
    confirm.setAttribute("role", "group");
    confirm.setAttribute("aria-label", text("Confirmar remoção", "Confirm removal"));
    confirm.append(element("p", null, account ? text("Remover esta conta e seu perfil local?", "Remove this account and its local profile?") : text("Remover todas as contas deste provedor?", "Remove all accounts for this provider?")),
      action(provider, "disconnect", text("Confirmar remoção", "Confirm removal"), account),
      button(text("Cancelar", "Cancel"), () => { confirmRemoval = ""; render(); }));
    container.append(confirm);
  }
  function renderAccount(provider, account) {
    const row = element("article", "ch-update-account");
    row.dataset.accountId = account.id;
    const isActive = account.isActive ?? account.id === provider.activeAccountId;
    row.dataset.active = String(Boolean(isActive));
    const identity = element("div", "ch-update-row");
    const name = element("span", "ch-update-account-name", text("Conta", "Account") + ` ${account.index || (accounts(provider).indexOf(account) + 1)}`);
    const reveal = button(text("Mostrar identidade", "Show identity"), () => {
      const showing = reveal.getAttribute("aria-pressed") === "true";
      name.textContent = showing ? text("Conta", "Account") + ` ${account.index || (accounts(provider).indexOf(account) + 1)}` : account.accountLabel || name.textContent;
      reveal.setAttribute("aria-pressed", String(!showing));
      reveal.textContent = showing ? text("Mostrar identidade", "Show identity") : text("Ocultar identidade", "Hide identity");
    });
    reveal.setAttribute("aria-pressed", "false");
    identity.append(name, quota(account));
    if (isActive) identity.append(element("span", "ch-update-badge", text("Ativa", "Active")));
    identity.append(reveal);
    const actions = element("div", "ch-update-actions");
    if (account.loginWindowOpen) {
      actions.append(action(provider, "verify", text("Verificar", "Verify"), account), action(provider, "close-browser", text("Fechar navegador", "Close browser"), account));
    } else {
      if (account.connected && !isActive) actions.append(action(provider, "select-account", text("Usar conta", "Use account"), account));
      actions.append(action(provider, "login", text("Reconectar", "Reconnect"), account, {}, !status.browserFound));
      actions.append(action(provider, "refresh-quota", text("Consultar cota", "Refresh quota"), account, {}, !account.connected));
      if (Date.parse(account.cooldownUntil || "") > Date.now() || ["exhausted", "auth_error", "challenge"].includes(account.quota?.status)) {
        actions.append(action(provider, "reset-cooldown", text("Limpar espera local", "Clear local cooldown"), account));
      }
      actions.append(action(provider, "test", text("Testar mensagem", "Test message"), account, {}, !account.connected));
      removeConfirmation(provider, account, actions);
    }
    row.append(identity, actions);
    const reset = dateLabel(account.cooldownUntil || account.quota?.resetAt, ui.language);
    if (reset) row.append(element("p", "ch-update-muted", text("Próxima liberação: ", "Next reset: ") + reset));
    if (account.quota?.note) row.append(element("p", "ch-update-muted", account.quota.note));
    const q = account.quota;
    if (q) {
      const detail = [];
      if (Number.isFinite(q.remaining)) detail.push(text(`Restante: ${q.remaining}`, `Remaining: ${q.remaining}`));
      if (Number.isFinite(q.total)) detail.push(text(`Total: ${q.total}`, `Total: ${q.total}`));
      if (Number.isFinite(q.utilizationPct)) detail.push(text(`Uso: ${q.utilizationPct}%`, `Used: ${q.utilizationPct}%`));
      const sources = { live_api: text("Consulta ao serviço", "Service query"), passive_429: text("Limite observado em resposta anterior", "Limit observed in a previous response"), estimated: text("Estimativa local", "Local estimate") };
      if (sources[q.source]) detail.push(sources[q.source]);
      if (detail.length) row.append(element("p", "ch-update-muted", detail.join(" · ")));
    }
    if (account.lastError) row.append(element("p", "ch-update-error", account.lastError));
    if (replies.has(`${provider.id}:${account.id}`)) row.append(element("pre", "ch-update-reply", replies.get(`${provider.id}:${account.id}`)));
    return row;
  }
  function renderProvider(provider) {
    const card = element("section", "ch-update-card");
    card.dataset.webProvider = provider.id;
    const pool = accounts(provider);
    const head = element("div", "ch-update-row");
    head.append(element("h3", null, provider.name || provider.id), element("span", "ch-update-muted", provider.siteName || ""));
    card.append(head, element("p", "ch-update-muted", pool
      ? text(`${provider.readyAccountsCount ?? "?"}/${provider.totalAccountsCount ?? pool.length} contas prontas. Quotas e planos pertencem ao serviço.`, `${provider.readyAccountsCount ?? "?"}/${provider.totalAccountsCount ?? pool.length} accounts ready. Service quotas and plans apply.`)
      : text("Modo compatível: uma conta por provedor.", "Compatibility mode: one account per provider.")));
    if (provider.poolExhausted) card.append(element("p", "ch-update-warning", text("Todas as contas estão em espera. Aguarde a liberação ou conecte outra conta permitida.", "All accounts are cooling down. Wait for reset or connect another permitted account.")));
    if (pool) {
      const rows = element("div", "ch-update-accounts");
      for (const account of pool) if (typeof account.id === "string") rows.append(renderAccount(provider, account));
      card.append(rows);
    }
    const actions = element("div", "ch-update-actions");
    if (pool) {
      actions.append(action(provider, "login", text("Adicionar conta", "Add account"), null, { addNew: true }, !status.browserFound));
      if (pool.length) actions.append(action(provider, "refresh-quota", text("Atualizar cotas", "Refresh quotas")));
      if (pool.length > 1) removeConfirmation(provider, null, actions);
    } else if (provider.loginWindowOpen) {
      actions.append(action(provider, "verify", text("Verificar conexão", "Verify connection")), action(provider, "close-browser", text("Fechar navegador", "Close browser")));
    } else {
      actions.append(action(provider, "login", provider.connected ? text("Reconectar", "Reconnect") : text("Conectar conta", "Connect account"), null, {}, !status.browserFound));
      if (provider.connected) {
        actions.append(action(provider, "test", text("Testar mensagem", "Test message")));
        removeConfirmation(provider, null, actions);
      }
    }
    card.append(actions);
    const models = element("details", "ch-update-models");
    models.append(element("summary", null, text("Modelos disponíveis", "Available models")));
    const list = element("div", "ch-update-model-list");
    for (const model of provider.models || []) {
      const chip = element("span", "ch-update-badge", model.name || model.id);
      chip.title = `${model.id}${model.planTier ? ` · ${model.planTier}` : ""}`;
      list.append(chip);
    }
    models.append(list); card.append(models);
    if (provider.lastError) card.append(element("p", "ch-update-error", provider.lastError));
    if (replies.has(`${provider.id}:legacy`)) card.append(element("pre", "ch-update-reply", replies.get(`${provider.id}:legacy`)));
    return card;
  }
  function renderBrowser() {
    const card = element("section", "ch-update-card");
    card.append(element("h3", null, text("Navegador e perfis", "Browser and profiles")));
    if (Array.isArray(status.availableBrowsers)) {
      const select = element("select", "ch-update-input");
      select.dataset.webBrowser = "true";
      select.append(new Option(text("Automático", "Automatic"), "auto"));
      for (const browser of status.availableBrowsers) if (browser.path) select.append(new Option(browser.name, browser.path));
      if (status.selectedBrowserPath && ![...select.options].some(option => option.value === status.selectedBrowserPath)) {
        select.append(new Option(text("Navegador salvo indisponível", "Saved browser unavailable"), status.selectedBrowserPath));
      }
      select.value = status.selectedBrowserPath || "auto";
      select.addEventListener("change", async () => {
        if (busy) return;
        const version = beginOperation();
        try { status = await ui.request("/_larpcode/web-models/browser", { path: select.value }); render(); }
        catch (error) { if (error.name !== "AbortError") { render(); ui.announce(error.message, true); } }
        finally {
          finishOperation(version);
        }
      });
      card.append(field(text("Motor do navegador", "Browser engine"), select));
    } else card.append(element("p", "ch-update-muted", status.browserName || text("Detecção automática", "Automatic detection")));
    if (!status.browserFound) card.append(element("p", "ch-update-warning", text("Nenhum navegador compatível disponível. Conectar contas ficará desativado.", "No compatible browser available. Account login is disabled.")));
    if (status.storageDir) {
      const path = element("code", "ch-update-path", status.storageDir);
      const copy = button(text("Copiar pasta dos perfis", "Copy profiles folder"), async () => {
        try { await navigator.clipboard.writeText(status.storageDir); ui.announce(text("Pasta copiada.", "Folder copied.")); }
        catch { ui.announce(text("Não foi possível copiar a pasta.", "Could not copy the folder."), true); }
      });
      card.append(path, copy);
    }
    return card;
  }
  function render() {
    if (!ui.active) return;
    root.replaceChildren();
    ui.header("Web Models", text("Contas isoladas de ChatGPT, Claude, Gemini e Grok. Consultar cota não envia uma mensagem; testar mensagem pode consumir a cota da conta.", "Isolated ChatGPT, Claude, Gemini and Grok accounts. Quota checks do not send a message; message tests may use your account quota."), () => void refresh());
    if (!status) { root.append(element("p", "ch-update-muted", text("Carregando contas…", "Loading accounts…"))); return; }
    root.append(renderBrowser());
    for (const provider of status.providers || []) if (PROVIDERS.has(provider.id)) root.append(renderProvider(provider));
    if (!status.providers?.length) root.append(element("p", "ch-update-muted", text("Nenhum provedor disponível neste motor.", "No providers available in this engine.")));
    updateDisabled();
  }
  return {
    element: root,
    setContext(next) {
      if (!next.active) { clearTimeout(poll); refreshNumber++; busy = false; ui.pending = false; }
      ui.setContext(next, reset => void refresh(false, reset), resetConnection);
    },
    dispose() { clearTimeout(poll); ui.dispose(); },
  };
}

const PREFERENCE_KEYS = new Set([
  "gambiarra.lite_mode", "gambiarra:effort-tier", "gambiarracode:custom-theme",
  "opencode.global.dat:language", "opencode-theme-id", "opencode-color-scheme",
  "opencode-theme-css-dark", "opencode-theme-css-light", "locale", "theme",
]);

let currentPreferencesSync;

export function getUiPreferencesSync() {
  return currentPreferencesSync?.instance;
}

/** Only the page's current origin and pairing credential may identify the startup engine. */
export function uiPreferencesConnection() {
  const connection = { url: window.location.origin };
  const token = new URLSearchParams(window.location.search).get("auth_token");
  if (token) try {
    const bytes = Uint8Array.from(atob(token.replace(/-/g, "+").replace(/_/g, "/")), character => character.charCodeAt(0));
    const credential = new TextDecoder().decode(bytes);
    const separator = credential.indexOf(":");
    if (separator !== -1) connection.password = credential.slice(separator + 1);
  } catch { /* Invalid pairing input keeps the same-origin session-cookie path. */ }
  return connection;
}

/** Mirror bounded appearance preferences only. Studio state keeps its existing typed API. */
export function startUiPreferencesSync(connection) {
  if (!connection && currentPreferencesSync) return currentPreferencesSync.instance;
  connection = connection || uiPreferencesConnection();
  const origin = new URL(connection.url).origin;
  if (origin !== window.location.origin) throw Error("UI preferences require the current engine origin.");
  if (currentPreferencesSync?.origin === origin && currentPreferencesSync.password === connection.password) return currentPreferencesSync.instance;
  currentPreferencesSync?.instance.dispose();
  let stopped = false, enabled = false, running, timer;
  const controller = new AbortController();
  const headers = { accept: "application/json" };
  if (connection.password) headers.authorization = basicAuthorization(connection.password);
  const endpoint = new URL("/_larpcode/ui-state", connection.url);
  function snapshot() {
    const values = {};
    try {
      for (const key of PREFERENCE_KEYS) {
        const value = localStorage.getItem(key);
        if (value === null || value.length <= 262144 && !/"(?:api[_-]?key|auth[_-]?token|password|secret|cookie|private[_-]?key)"\s*:/i.test(value)) values[key] = value;
      }
    } catch {}
    return values;
  }
  const initial = snapshot();
  // A fresh desktop launch may reuse a port from an older engine. Its cached
  // effort predates the profile; a reload, by contrast, can contain unsaved edits.
  const coldDesktop = !!window.__CATHORIZON_NATIVE__?.workspaceGet &&
    performance.getEntriesByType('navigation')[0]?.type !== 'reload';
  let previous = initial;
  async function flush() {
    while (running) await running;
    if (stopped || !enabled) return false;
    const current = snapshot();
    const changes = {};
    for (const [key, value] of Object.entries(current)) if (previous[key] !== value) changes[key] = value;
    if (!Object.keys(changes).length) return true;
    let done;
    running = new Promise(resolve => { done = resolve; });
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({ state: changes }), cache: "no-store", credentials: "same-origin", redirect: "error", signal: controller.signal });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.ok !== true) return false;
      previous = current;
      return true;
    } catch { return false; } finally {
      running = undefined;
      done();
    }
  }
  function schedule() {
    clearTimeout(timer);
    if (!stopped) timer = setTimeout(() => void flush(), 200);
  }
  let hydrationTimeout;
  const deadline = new Promise(resolve => {
    hydrationTimeout = setTimeout(() => { controller.abort(); resolve(); }, 1400);
  });
  const hydration = (async () => {
    try {
      const response = await fetch(endpoint, { headers, cache: "no-store", credentials: "same-origin", redirect: "error", signal: controller.signal });
      const result = response.ok ? await response.json() : null;
      if (stopped || controller.signal.aborted || result?.ok !== true || !result.state || typeof result.state !== "object") return;
      for (const [key, value] of Object.entries(result.state)) {
        if (!PREFERENCE_KEYS.has(key) || typeof value !== "string" || value.length > 262144) continue;
        if (/"(?:api[_-]?key|auth[_-]?token|password|secret|cookie|private[_-]?key)"\s*:/i.test(value)) continue;
        try {
          const profileEffort = coldDesktop && key === 'gambiarra:effort-tier' &&
            ['default', 'fast', 'low', 'high', 'max', 'ultra_max'].includes(value);
          if ((initial[key] === null || profileEffort) && localStorage.getItem(key) === initial[key] && initial[key] !== value)
            localStorage.setItem(key, value);
        } catch {}
      }
      previous = {};
      for (const key of PREFERENCE_KEYS) previous[key] = typeof result.state[key] === "string" ? result.state[key] : null;
      enabled = true;
    } catch {} finally { clearTimeout(hydrationTimeout); }
  })();
  const ready = Promise.race([hydration, deadline]);
  const interval = setInterval(() => { if (!document.hidden) void flush(); }, 2000);
  document.addEventListener("change", schedule, true);
  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("storage", schedule);
  const instance = { ready, flush, dispose() {
    stopped = true; controller.abort(); clearTimeout(timer); clearTimeout(hydrationTimeout); clearInterval(interval);
    document.removeEventListener("change", schedule, true);
    document.removeEventListener("visibilitychange", schedule);
    window.removeEventListener("storage", schedule);
    if (currentPreferencesSync?.instance === instance) currentPreferencesSync = undefined;
  } };
  currentPreferencesSync = { origin, password: connection.password, instance };
  return instance;
}

export function createClientIntegrationsPanel() {
  const ui = createController("clients");
  const { root, text } = ui;
  const endpoint = "/_cathorizon/client-integrations";
  let gateway, status, loading = false, busy = false, unavailable = false, refreshNumber = 0, reloadAfterOperation = false;
  const drafts = new Map();
  const objectUrls = new Set();
  function resetConnection() {
    refreshNumber++;
    gateway = undefined; status = undefined; drafts.clear();
    loading = false; busy = false; unavailable = false; reloadAfterOperation = false;
    for (const url of objectUrls) URL.revokeObjectURL(url);
    objectUrls.clear(); root.replaceChildren();
  }
  function beginOperation() {
    const version = ui.version;
    refreshNumber++; loading = false; busy = true;
    ui.cancelReads(); disableControls();
    return version;
  }
  function finishOperation(version) {
    if (version !== ui.version) return;
    busy = false; disableControls();
    if (reloadAfterOperation && ui.active) { reloadAfterOperation = false; void refresh(true); }
  }
  function draft(id) {
    if (!drafts.has(id)) drafts.set(id, { model: "", operation: "configure", plan: null, confirm: false, includeCredential: false });
    return drafts.get(id);
  }
  function invalidate(value) { value.plan = null; value.confirm = false; value.includeCredential = false; }
  function disableControls() {
    for (const node of root.querySelectorAll("button,input,select")) node.disabled = busy || loading || node.dataset.unavailable === "true";
  }
  function disabled(node, condition) {
    node.dataset.unavailable = String(Boolean(condition));
    node.disabled = Boolean(condition || busy || loading);
    return node;
  }
  async function refresh(reset = false) {
    if (reset) { gateway = undefined; status = undefined; drafts.clear(); }
    if (busy) { reloadAfterOperation = true; render(); return; }
    const current = ++refreshNumber;
    loading = true; render();
    const responses = await Promise.allSettled([ui.request(endpoint), ui.request("/_larpcode/gateway")]);
    if (current !== refreshNumber) return;
    const [clients, server] = responses;
    if (server.status === "fulfilled") gateway = server.value;
    if (clients.status === "fulfilled") { status = clients.value; unavailable = false; }
    else if (clients.reason.name !== "AbortError") {
      unavailable = true; status = undefined;
    }
    loading = false;
    render();
    const failure = clients.status === "rejected" ? clients.reason : server.status === "rejected" ? server.reason : null;
    if (failure && failure.name !== "AbortError") ui.announce(text("Integração indisponível: ", "Integration unavailable: ") + failure.message, true);
    disableControls();
  }
  async function review(client) {
    if (busy) return;
    const value = draft(client.id);
    invalidate(value);
    const version = beginOperation();
    try {
      const body = { clientId: client.id, operation: value.operation };
      if (value.operation === "configure") body.model = value.model;
      const response = await ui.request(endpoint + "/plan", body);
      const plan = response.plan;
      if (!plan || plan.clientId !== client.id || plan.operation !== value.operation ||
          value.operation === "configure" && plan.selectedModel !== value.model ||
          !/^[a-f0-9]{32}$/.test(plan.planId) || !/^[a-f0-9]{64}$/.test(plan.planHash) ||
          !Number.isFinite(plan.expiresAt) || plan.expiresAt <= Date.now()) {
        throw Error(text("Plano recebido inválido ou expirado.", "Invalid or expired plan received."));
      }
      value.plan = plan;
      render();
    } catch (error) {
      if (error.name !== "AbortError") { render(); ui.announce(error.message, true); }
    } finally {
      finishOperation(version);
    }
  }
  async function commit(client, action) {
    if (busy) return;
    const value = draft(client.id);
    const plan = value.plan;
    if (!plan || !value.confirm || plan.expiresAt <= Date.now()) {
      invalidate(value); render();
      ui.announce(text("Revise um plano novo e confirme a operação.", "Review a new plan and confirm the operation."), true);
      return;
    }
    const version = beginOperation();
    try {
      const body = { clientId: client.id, planId: plan.planId, planHash: plan.planHash, confirm: true };
      if (action === "export") body.includeCredential = value.includeCredential;
      const response = await ui.request(endpoint + "/" + action, body);
      if (action === "export") {
        if (typeof response.content !== "string") throw Error(text("Arquivo de exportação inválido.", "Invalid export document."));
        const url = URL.createObjectURL(new Blob([response.content], { type: "application/json" }));
        objectUrls.add(url);
        const anchor = element("a");
        anchor.href = url; anchor.download = `cathorizon-${client.id}.json`;
        root.append(anchor); anchor.click(); anchor.remove();
        setTimeout(() => { URL.revokeObjectURL(url); objectUrls.delete(url); }, 1000);
      } else {
        if (response.applied !== true) throw Error(text("O servidor não confirmou a aplicação.", "The server did not confirm application."));
        if (response.client && status?.clients) status.clients = status.clients.map(entry => entry.id === client.id ? response.client : entry);
        invalidate(value);
        if (plan.operation === "restore") value.operation = "configure";
      }
      value.confirm = false;
      value.includeCredential = false;
      render();
      ui.announce(action === "export" ? text("Arquivo exportado. Configure o cliente seguindo suas instruções.", "File exported. Configure the client using its instructions.")
        : plan.operation === "restore" ? text("Configuração anterior restaurada.", "Previous configuration restored.")
        : text("Configuração aplicada. Abra o cliente manualmente.", "Configuration applied. Open the client manually."));
    } catch (error) {
      if (error.name !== "AbortError") {
        invalidate(value); render();
        ui.announce(error.message + text(" Gere um plano novo antes de tentar novamente.", " Generate a new plan before retrying."), true);
      }
    } finally {
      finishOperation(version);
    }
  }
  function checkbox(label, checked, action) {
    const input = element("input");
    input.type = "checkbox"; input.checked = checked;
    input.addEventListener("change", () => action(input.checked));
    const wrapper = element("label", "ch-update-consent");
    wrapper.append(input, element("span", null, label));
    return wrapper;
  }
  function renderPlan(client, value) {
    const plan = value.plan;
    const box = element("section", "ch-update-plan");
    box.dataset.clientPlan = client.id;
    box.append(element("h4", null, text("Plano para revisão", "Plan for review")),
      element("p", null, text("Destino: ", "Target: ") + (plan.target || text("Arquivo de exportação manual", "Manual export document"))),
      element("p", null, text("Modelo: ", "Model: ") + (plan.selectedModel || "")),
      element("p", "ch-update-muted", text("Campos alterados: ", "Changed fields: ") + (plan.changedFields?.join(", ") || text("Nenhum arquivo do cliente", "No client files"))),
      element("p", "ch-update-muted", text("Expira: ", "Expires: ") + dateLabel(plan.expiresAt, ui.language)));
    for (const instruction of plan.instructions || []) box.append(element("p", "ch-update-muted", instruction));
    box.append(checkbox(text(`Revisei o plano de ${client.name || client.id} e autorizo esta operação.`, `I reviewed the ${client.name || client.id} plan and authorize this operation.`), value.confirm, checked => {
      value.confirm = checked;
      for (const node of box.querySelectorAll("[data-plan-action]")) {
        node.dataset.unavailable = String(!checked || plan.expiresAt <= Date.now());
      }
      disableControls();
    }));
    const actions = element("div", "ch-update-actions");
    if (plan.operation === "configure") {
      box.append(checkbox(text("Incluir a chave do gateway no arquivo exportado", "Include the gateway key in the export file"), value.includeCredential, checked => { value.includeCredential = checked; }));
      const exportButton = disabled(button(text("Exportar configuração", "Export configuration"), () => void commit(client, "export"), { action: "export" }), !value.confirm);
      exportButton.dataset.planAction = "true";
      actions.append(exportButton);
    }
    if (plan.canSync === true && client.capabilities?.sync === true) {
      const applyButton = disabled(button(plan.operation === "restore" ? text("Restaurar configuração", "Restore configuration") : text("Aplicar configuração", "Apply configuration"), () => void commit(client, "sync"), { primary: true, action: "sync" }), !value.confirm);
      applyButton.dataset.planAction = "true";
      actions.append(applyButton);
    }
    actions.append(button(text("Descartar plano", "Discard plan"), () => { invalidate(value); render(); }));
    box.append(actions);
    return box;
  }
  function renderClient(client) {
    const value = draft(client.id);
    const card = element("section", "ch-update-card");
    card.dataset.clientId = client.id;
    const head = element("div", "ch-update-row");
    head.append(element("h3", null, client.name || client.id), element("span", "ch-update-badge", client.configured ? text("Configurado localmente", "Configured locally")
      : client.capabilities?.sync ? text("Configuração por plano", "Configuration plan") : text("Exportação manual", "Manual export")));
    card.append(head);
    for (const instruction of client.instructions || []) card.append(element("p", "ch-update-muted", instruction));
    if (unavailable) return card;
    const model = element("select", "ch-update-input");
    model.dataset.clientModel = client.id;
    model.append(new Option(text("Escolha um modelo do servidor", "Choose a server model"), ""));
    for (const entry of status?.models || []) model.append(new Option(entry.name || entry.id, entry.id));
    if (!value.model && client.selectedModel && status?.models?.some(entry => entry.id === client.selectedModel)) value.model = client.selectedModel;
    model.value = value.model;
    model.addEventListener("change", () => { value.model = model.value; invalidate(value); render(); });
    const operation = element("select", "ch-update-input");
    operation.append(new Option(text("Configurar", "Configure"), "configure"));
    if (client.configured && client.capabilities?.sync) operation.append(new Option(text("Restaurar backup anterior", "Restore previous backup"), "restore"));
    operation.value = value.operation;
    operation.addEventListener("change", () => { value.operation = operation.value; invalidate(value); render(); });
    card.append(field(text("Operação", "Operation"), operation));
    if (value.operation === "configure") card.append(field(text("Modelo do gateway", "Gateway model"), model));
    card.append(element("p", "ch-update-muted", text("Revisar consulta somente a configuração deste cliente; nenhum arquivo é alterado antes de aplicar o plano.", "Review reads this client's configuration only; files remain unchanged until the plan is applied.")));
    card.append(disabled(button(text("Revisar plano", "Review plan"), () => void review(client), { action: "plan" }), value.operation === "configure" && !value.model));
    if (value.plan) card.append(renderPlan(client, value));
    return card;
  }
  function render() {
    if (!ui.active) return;
    root.replaceChildren();
    ui.header(updatePanelLabel(ui.language), text("Conecte clientes ao servidor de APIs CatHorizon usando a chave e o catálogo próprios. Planos, autenticação e quotas dos serviços continuam valendo.", "Connect clients to the CatHorizon API server with its own key and model catalog. Service plans, authentication and quotas still apply."), () => void refresh());
    if (!gateway && !status) { root.append(element("p", "ch-update-muted", text("Carregando servidor…", "Loading server…"))); return; }
    const card = element("section", "ch-update-card");
    card.append(element("h3", null, text("Servidor de APIs", "API server")), element("code", "ch-update-path", status?.gateway?.baseURL || gateway?.status?.baseURL || "http://127.0.0.1:4199/v1"));
    const token = element("input", "ch-update-input");
    token.type = "password"; token.readOnly = true; token.autocomplete = "off";
    token.value = gateway?.status?.apiKey || "";
    card.append(field(text("Chave exclusiva do servidor", "Server API key"), token));
    card.append(disabled(button(text("Copiar chave do gateway", "Copy gateway key"), async () => {
      try { await navigator.clipboard.writeText(gateway.status.apiKey); ui.announce(text("Chave copiada.", "Key copied.")); }
      catch { ui.announce(text("Não foi possível copiar a chave.", "Could not copy the key."), true); }
    }), !token.value));
    const models = element("div", "ch-update-model-list");
    for (const model of status?.models || gateway?.models || []) models.append(element("span", "ch-update-badge", model.name || model.id));
    card.append(models, element("a", "ch-update-link", text("Documentação do servidor", "Server documentation")));
    card.lastChild.href = "/docs/#gateway";
    if (status?.gateway?.enabled === false) card.append(element("p", "ch-update-warning", text("Ative o servidor em Provedores antes de aplicar uma configuração.", "Enable the server under Providers before applying a configuration.")));
    root.append(card);
    for (const [id, name] of CLIENTS) {
      const client = status?.clients?.find(entry => entry.id === id);
      if (client) root.append(renderClient(client));
      else {
        const missing = element("section", "ch-update-card");
        missing.dataset.clientId = id;
        missing.append(element("h3", null, name), element("p", "ch-update-muted", text("Este motor não disponibiliza a integração deste cliente.", "This engine does not provide this client integration.")));
        root.append(missing);
      }
    }
    disableControls();
  }
  return { element: root, setContext(next) {
    if (!next.active) {
      refreshNumber++; busy = false; loading = false;
      for (const value of drafts.values()) invalidate(value);
    }
    ui.setContext(next, reset => void refresh(reset), resetConnection);
  }, dispose() {
    for (const url of objectUrls) URL.revokeObjectURL(url);
    objectUrls.clear(); drafts.clear(); ui.dispose();
  } };
}
