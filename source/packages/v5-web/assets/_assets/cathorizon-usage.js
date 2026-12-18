/* Session-scoped token and context panel. Uses existing session APIs only. */
(() => {
  "use strict";
  if (window.__CATHORIZON_USAGE__) return;

  const POLL_MS = 5000;
  const REQUEST_TIMEOUT_MS = 8000;
  const TAB_DEBOUNCE_MS = 160;
  const CONTEXT_SETTLE_MS = 600;
  const CONTEXT_CACHE_TTL_MS = 30 * 1000;
  const MODEL_CACHE_TTL_MS = 5 * 60 * 1000;
  const ANALYTICS_CACHE_TTL_MS = 60 * 1000;
  const SESSION_ID = /^ses_[A-Za-z0-9_-]+$/;
  const modelCache = new Map();
  const contextCache = new Map();
  let analyticsFetchedAt = 0;
  let metricsCacheRef = null;
  let metricsCacheValue = { messages: 0, chars: 0, estimate: 0, measured: null };
  let tabDebounceTimer = null;
  let contextSettleTimer = null;
  let lastBoundSignature = "";
  const state = {
    sessionID: null,
    location: null,
    modelHint: null,
    statsPath: null,
    info: null,
    context: null,
    stats: null,
    statsSpecific: false,
    explicitSession: false,
    models: [],
    defaultModel: null,
    analytics: null,
    loading: false,
    analyticsLoading: false,
    refreshing: false,
    stale: false,
    error: "",
    contextError: "",
    modelError: "",
    updatedAt: 0,
    status: "idle",
    notice: "",
    noticeKind: "info",
  };

  let button = null;
  let dialog = null;
  let refs = null;
  let pollTimer = null;
  let activeRequest = null;
  let activeAnalyticsRequest = null;
  let revision = 0;
  let analyticsRevision = 0;
  let returnFocus = null;
  let disposed = false;

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const number = (value) => {
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };
  const int = (value) => Math.round(number(value));
  const fmtNumber = (value) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(int(value));
  const fmtCompact = (value) => new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(number(value));
  const fmtCost = (value) => new Intl.NumberFormat("pt-BR", {
    style: "currency", currency: "USD", minimumFractionDigits: 4, maximumFractionDigits: 4,
  }).format(number(value));
  const costText = (owner) => {
    if (!owner || !Object.prototype.hasOwnProperty.call(owner, "cost") || owner.cost === null || owner.cost === undefined) return "Indisponível";
    const value = Number(owner.cost);
    return Number.isFinite(value) ? fmtCost(value) : "Indisponível";
  };
  const fmtDate = (value) => {
    const ms = toMillis(value);
    if (!ms) return "desconhecida";
    return new Date(ms).toLocaleString("pt-BR");
  };
  const toMillis = (value) => {
    if (typeof value === "number" && Number.isFinite(value)) return value > 1e11 ? value : value * 1000;
    if (typeof value === "string" && value.trim()) {
      const numeric = Number(value.trim());
      if (Number.isFinite(numeric)) return numeric > 1e11 ? numeric : numeric * 1000;
      const parsed = Date.parse(value);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
  };
  const textLength = (value) => {
    if (typeof value === "string") {
      // Never count megabytes of inline base64 data URIs as text tokens.
      if (value.length > 256 && value.startsWith("data:")) return 128;
      return value.length;
    }
    if (value === undefined || value === null) return 0;
    if (typeof value === "object") {
      if (typeof value.url === "string" && value.url.startsWith("data:")) return 128;
      if (typeof value.data === "string" && value.data.length > 1024 && value.mime) return 128;
    }
    try {
      const serialized = JSON.stringify(value);
      return serialized ? Math.min(serialized.length, 200_000) : 0;
    } catch { return 0; }
  };
  const tokensOf = (value) => {
    const source = value && typeof value === "object" ? value : {};
    const cache = source.cache && typeof source.cache === "object" ? source.cache : {};
    return {
      input: int(source.input ?? source.inputTokens),
      output: int(source.output ?? source.outputTokens),
      reasoning: int(source.reasoning ?? source.reasoningTokens),
      cacheRead: int(cache.read ?? source.cacheRead ?? source.cacheReadInputTokens),
      cacheWrite: int(cache.write ?? source.cacheWrite ?? source.cacheWriteInputTokens),
    };
  };
  const totalTokens = (tokens) => tokens.input + tokens.output + tokens.reasoning + tokens.cacheRead + tokens.cacheWrite;
  const promptTokens = (tokens) => tokens.input + tokens.cacheRead + tokens.cacheWrite;
  const hasTokenSource = (owner) => Boolean(owner && typeof owner === "object" && owner.tokens && typeof owner.tokens === "object");
  const modelLabel = (model) => {
    if (!model) return "Modelo não informado";
    const provider = model.providerID ?? model.provider?.id ?? model.provider?.providerID ?? "";
    const id = model.id || model.modelID || "";
    if (!provider && !id) return "Modelo não informado";
    return `${provider ? `${provider}/` : ""}${id || "desconhecido"}${model.variant ? `#${model.variant}` : ""}`;
  };
  const normalizeModel = (raw) => {
    if (!raw || typeof raw !== "object") return null;
    const providerID = raw.providerID ?? raw.provider?.id ?? raw.provider?.providerID ?? "";
    const id = raw.id || raw.modelID || "";
    if (!providerID && !id) return null;
    return { ...raw, providerID, id, limit: raw.limit && typeof raw.limit === "object" ? raw.limit : {} };
  };
  const isBusy = (time) => {
    const busy = toMillis(time?.busy);
    const idle = toMillis(time?.idle);
    return busy > 0 && (!idle || busy > idle);
  };
  const currentSession = () => {
    const source = `${location.pathname}${location.hash}${location.search}`;
    const match = /(?:\/session\/|\/s\/)(ses_[A-Za-z0-9_-]+)/.exec(source);
    return match ? match[1] : null;
  };
  const locationDirectory = (value) => {
    if (typeof value === "string") return value.trim();
    if (!value || typeof value !== "object") return "";
    return String(value.directory || value.location?.directory || "").trim();
  };
  const withLocation = (path, value = state.location) => {
    const directory = locationDirectory(value);
    if (!directory) return path;
    const join = path.includes("?") ? "&" : "?";
    return `${path}${join}${encodeURIComponent("location[directory]")}=${encodeURIComponent(directory)}`;
  };
  const selectedModel = () => {
    const ref = normalizeModel(state.info?.model);
    if (ref) {
      const match = state.models.find((item) => item.providerID === ref.providerID && item.id === ref.id);
      if (match) return match;
    }
    const hint = normalizeModel(state.modelHint);
    if (hint) {
      return state.models.find((item) => item.providerID === hint.providerID && item.id === hint.id) || hint;
    }
    return normalizeModel(state.defaultModel);
  };
  const statsPathFor = (info) => {
    const configured = state.statsPath || info?.statsPath || (info?.projectID ? "/api/experimental/session/stats" : null);
    if (typeof configured !== "string" || !configured.trim()) return null;
    const from = toMillis(info?.time?.created); const to = toMillis(info?.time?.updated);
    if (!from || !to || to <= from) return null;
    const specific = configured.includes(":sessionID");
    const path = configured.replace(":sessionID", encodeURIComponent(state.sessionID || ""));
    const query = new URLSearchParams();
    if (from) query.set("from", String(from));
    if (to) query.set("to", String(to));
    query.set("timezone", "UTC");
    query.set("tools", "none");
    if (info?.projectID) query.set("project", String(info.projectID));
    return { path: `${path}${path.includes("?") ? "&" : "?"}${query}`, specific };
  };
  const normalizeStats = (raw) => {
    if (!raw || typeof raw !== "object") return null;
    const value = raw.data && typeof raw.data === "object" ? raw.data : raw;
    return value && typeof value === "object" ? value : null;
  };
  const contextLimit = () => {
    const limit = selectedModel()?.limit;
    const input = int(limit?.input);
    const ctx = int(limit?.context);
    return input > 0 && ctx > 0 ? Math.min(input, ctx) : (input || ctx);
  };
  const messageChars = (message) => {
    if (!message || typeof message !== "object") return 0;
    let chars = 0;
    for (const key of ["text", "summary", "command", "output", "description"]) chars += textLength(message[key]);
    if (Array.isArray(message.content)) {
      for (const part of message.content) {
        if (!part || typeof part !== "object") { chars += textLength(part); continue; }
        chars += textLength(part.text) + textLength(part.name);
        chars += textLength(part.input) + textLength(part.result);
        if (part.state && typeof part.state === "object") {
          chars += textLength(part.state.input) + textLength(part.state.content) + textLength(part.state.error);
        }
      }
    }
    return chars;
  };
  const contextMetrics = () => {
    if (state.context === metricsCacheRef) return metricsCacheValue;
    const messages = Array.isArray(state.context) ? state.context : [];
    const chars = messages.reduce((sum, message) => sum + messageChars(message), 0);
    const estimate = chars > 0 ? Math.max(1, Math.ceil(chars / 4)) : 0;
    let measured = null;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const message = messages[i];
      if (message?.type !== "assistant" || !message.tokens) continue;
      const tokens = tokensOf(message.tokens);
      if (totalTokens(tokens) > 0) { measured = tokens; break; }
    }
    metricsCacheRef = state.context;
    metricsCacheValue = { messages: messages.length, chars, estimate, measured };
    return metricsCacheValue;
  };
  const analyticsOf = (raw) => {
    if (!raw || typeof raw !== "object") return null;
    const totals = raw.totals && typeof raw.totals === "object" ? raw.totals : {};
    const streak = raw.streak && typeof raw.streak === "object" ? raw.streak : {};
    const total = int(totals.total ?? totals.totalTokens);
    const models = Array.isArray(raw.models) ? raw.models.map((model) => {
      const item = model && typeof model === "object" ? model : {};
      return {
        id: String(item.id || item.modelId || item.name || "desconhecido"),
        provider: String(item.provider || item.providerID || ""),
        input: int(item.input), output: int(item.output), reasoning: int(item.reasoning),
        total: int(item.total ?? item.tokens), pct: number(item.pct ?? item.percent),
        avgTps: number(item.avgTps ?? item.avg_tps), cacheHitPct: number(item.cacheHitPct ?? item.cache_hit_pct),
      };
    }) : [];
    return {
      available: Boolean(raw.available ?? (total > 0 || models.length > 0)),
      note: String(raw.note || ""),
      totals: {
        total, input: int(totals.input), output: int(totals.output), reasoning: int(totals.reasoning),
        cacheRead: int(totals.cacheRead ?? totals.cache_read), cacheWrite: int(totals.cacheWrite ?? totals.cache_write),
        todayTokens: int(totals.todayTokens ?? totals.today_tokens), messages: int(totals.messages), sessions: int(totals.sessions),
        books: number(totals.books), cacheHitPct: number(totals.cacheHitPct ?? totals.cache_hit_pct),
        avgTps: number(totals.avgTps ?? totals.avg_tps), avgTtftMs: int(totals.avgTtftMs ?? totals.avg_ttft_ms),
      },
      streak: { current: int(streak.current), best: int(streak.best), activeDays: int(streak.activeDays ?? streak.active_days) },
      heatmap: Array.isArray(raw.heatmap) ? raw.heatmap : [],
      models: models.sort((a, b) => b.total - a.total),
    };
  };

  async function api(path, options = {}) {
    const parentSignal = options.signal;
    const requestController = new AbortController();
    const abortParent = () => requestController.abort();
    if (parentSignal) {
      if (parentSignal.aborted) requestController.abort();
      else parentSignal.addEventListener("abort", abortParent, { once: true });
    }
    const timer = window.setTimeout(() => requestController.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(path, {
        cache: "no-store", credentials: "same-origin", ...options,
        signal: requestController.signal,
        headers: { ...(options.body ? { "content-type": "application/json" } : {}), ...(options.headers || {}) },
      });
      let body = null;
      try { body = await response.json(); } catch {}
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return body && Object.prototype.hasOwnProperty.call(body, "data") ? body.data : body;
    } finally {
      window.clearTimeout(timer);
      parentSignal?.removeEventListener("abort", abortParent);
    }
  }

  function setNotice(text, kind = "info") {
    state.notice = text || "";
    state.noticeKind = kind;
    if (refs?.notice) {
      refs.notice.textContent = state.notice;
      refs.notice.dataset.kind = state.noticeKind;
      refs.notice.hidden = !state.notice;
    }
  }
  function abortSessionRequest() {
    activeRequest?.abort();
    activeRequest = null;
  }
  function abortAnalyticsRequest() {
    activeAnalyticsRequest?.abort();
    activeAnalyticsRequest = null;
  }
  function statusText() {
    if (state.loading) return "Atualizando…";
    if (state.status === "offline") return "Indisponível";
    if (state.info && isBusy(state.info.time)) return "Executando";
    return "Ociosa";
  }
  function sessionTokenOwner() { return state.statsSpecific && state.stats ? state.stats : state.info; }
  function sessionTokens() { return tokensOf(sessionTokenOwner()?.tokens); }
  function sessionHasTokens() { return hasTokenSource(sessionTokenOwner()); }
  function sessionCostOwner() { return state.statsSpecific && state.stats ? state.stats : state.info; }
  function updateButton() {
    if (!button) return;
    const tokens = state.info ? totalTokens(sessionTokens()) : int(state.analytics?.totals?.todayTokens);
    let label = state.info ? (sessionHasTokens() ? fmtCompact(tokens) : "Tokens —") : `Hoje ${fmtCompact(tokens)}`;
    const metrics = contextMetrics();
    const limit = contextLimit();
    if (state.info && limit > 0 && metrics.estimate > 0) label += ` · ${Math.min(100, Math.round((metrics.estimate / limit) * 100))}%`;
    button.textContent = label;
    button.title = state.info
      ? (sessionHasTokens() ? `Uso da sessão: ${fmtNumber(tokens)} tokens${limit > 0 && metrics.estimate > 0 ? ` · ${Math.min(100, Math.round((metrics.estimate / limit) * 100))}% da janela` : ""}` : "Uso da sessão: tokens indisponíveis")
      : `Uso do perfil hoje: ${fmtNumber(tokens)} tokens`;
    button.setAttribute("aria-expanded", String(Boolean(dialog?.open)));
  }
  function setText(node, value) { if (node) node.textContent = value; }

  function buildDialog() {
    if (dialog) return dialog;
    dialog = el("dialog", "ch-usage-dialog");
    dialog.setAttribute("aria-labelledby", "ch-usage-title");
    const card = el("div", "ch-usage-card");
    const head = el("header", "ch-usage-head");
    const heading = el("div", "ch-usage-heading");
    const title = el("h2", "ch-usage-title", "Uso e contexto"); title.id = "ch-usage-title";
    heading.append(el("p", "ch-usage-eyebrow", "CAT HORIZON · TOKENS"), title);
    const meta = el("p", "ch-usage-meta");
    heading.append(meta);
    const actions = el("div", "ch-usage-actions");
    const refresh = el("button", "ch-usage-icon-button", "Atualizar"); refresh.type = "button";
    const close = el("button", "ch-usage-icon-button", "Fechar"); close.type = "button";
    actions.append(refresh, close); head.append(heading, actions); card.append(head);
    const status = el("div", "ch-usage-status");
    const statusBadge = el("span", "ch-usage-badge");
    const updated = el("span", "ch-usage-updated");
    status.append(statusBadge, updated); card.append(status);
    const notice = el("p", "ch-usage-notice"); notice.hidden = true; card.append(notice);

    const analytics = el("section", "ch-usage-section ch-usage-analytics");
    const analyticsHead = el("div", "ch-usage-section-head");
    analyticsHead.append(el("h3", "ch-usage-section-title", "Perfil · histórico local"), el("span", "ch-usage-section-detail", "/_larpcode/usage/analytics"));
    const analyticsGrid = el("div", "ch-usage-stats");
    const aTotal = el("div", "ch-usage-stat"); const aToday = el("div", "ch-usage-stat");
    const aTps = el("div", "ch-usage-stat"); const aCache = el("div", "ch-usage-stat");
    const makeStat = (root, label) => { const value = el("strong", "ch-usage-stat-value", "—"); const detail = el("small", "ch-usage-stat-detail", label); root.append(value, detail); return { value, detail }; };
    const aRefs = { total: makeStat(aTotal, "total de tokens"), today: makeStat(aToday, "tokens hoje"), tps: makeStat(aTps, "velocidade média"), cache: makeStat(aCache, "cache hit") };
    analyticsGrid.append(aTotal, aToday, aTps, aCache);
    const analyticsBody = el("div", "ch-usage-analytics-grid");
    const heatColumn = el("div");
    const heatHead = el("div", "ch-usage-subhead"); const heatMeta = el("span"); heatHead.append(el("span", null, "Dias trabalhados · 84 dias"), heatMeta);
    const heat = el("div", "ch-usage-heatmap");
    const analyticsNote = el("small", "ch-usage-muted");
    heatColumn.append(heatHead, heat, analyticsNote);
    const modelColumn = el("div");
    const modelHead = el("div", "ch-usage-subhead"); const ioMeta = el("span"); modelHead.append(el("span", null, "Uso por modelo"), ioMeta);
    const models = el("div", "ch-usage-models"); modelColumn.append(modelHead, models);
    analyticsBody.append(heatColumn, modelColumn);
    analytics.append(analyticsHead, analyticsGrid, analyticsBody); card.append(analytics);

    const session = el("section", "ch-usage-section ch-usage-session");
    const sessionHead = el("div", "ch-usage-section-head"); const sessionModel = el("span", "ch-usage-section-detail");
    sessionHead.append(el("h3", "ch-usage-section-title", "Sessão atual"), sessionModel);
    const sessionGrid = el("div", "ch-usage-stats");
    const statRoots = ["total", "input", "output", "reasoning", "cacheRead", "cacheWrite", "cost", "messages"].map(() => el("div", "ch-usage-stat"));
    const statLabels = ["total registrado · inclui cache", "entrada não cacheada", "saída efetiva", "reasoning registrado", "cache leitura · não é saída", "cache escrita · não é saída", "custo registrado", "mensagens no contexto"];
    const sRefs = {}; ["total", "input", "output", "reasoning", "cacheRead", "cacheWrite", "cost", "messages"].forEach((key, index) => { sRefs[key] = makeStat(statRoots[index], statLabels[index]); });
    sessionGrid.append(...statRoots);
    const context = el("div", "ch-usage-context");
    const contextHead = el("div", "ch-usage-section-head"); const contextLimitRef = el("span", "ch-usage-section-detail");
    contextHead.append(el("h3", "ch-usage-section-title", "Contexto ativo"), contextLimitRef);
    const contextLine = el("div", "ch-usage-context-line"); const contextValue = el("strong", "ch-usage-context-value"); const contextMeta = el("span", "ch-usage-context-note"); contextLine.append(contextValue, contextMeta);
    const meter = el("div", "ch-usage-meter"); const fill = el("span"); meter.append(fill);
    const contextNote = el("small", "ch-usage-muted"); const measured = el("small", "ch-usage-muted"); const contextWarning = el("small", "ch-usage-warning");
    context.append(contextHead, contextLine, meter, contextNote, measured, contextWarning);
    const sessionDetail = el("p", "ch-usage-detail-line");
    session.append(sessionHead, sessionGrid, context, sessionDetail); card.append(session);

    const autoCompactSection = el("section", "ch-usage-section ch-usage-autocompact");
    const acHead = el("div", "ch-usage-section-head");
    const acStatus = el("span", "ch-usage-section-detail", "Adaptativo");
    acHead.append(el("h3", "ch-usage-section-title", "Auto-Compact adaptativo (UI & Contexto)"), acStatus);
    const acRow = el("div", "ch-usage-ac-row");
    const acSelect = el("select", "ch-usage-select");
    acSelect.setAttribute("aria-label", "Modo do Auto-Compact visual");
    acSelect.append(
      new Option("Adaptativo (recomendado)", "adaptive"),
      new Option("Sempre compactar turnos antigos", "always"),
      new Option("Desligado (tudo expandido)", "off"),
    );
    const acExpand = el("button", "ch-usage-button", "Expandir turnos");
    acExpand.type = "button";
    acRow.append(acSelect, acExpand);
    const acNote = el("small", "ch-usage-muted", "Dobra visualmente turnos antigos sem apagar nem truncar mensagens. O contexto da IA auto-compacta perto do limite da janela.");
    autoCompactSection.append(acHead, acRow, acNote);
    card.append(autoCompactSection);

    const footer = el("footer", "ch-usage-footer");
    const copy = el("button", "ch-usage-button", "Copiar snapshot"); copy.type = "button";
    const compact = el("button", "ch-usage-button ch-usage-button-primary", "Compactar contexto"); compact.type = "button";
    footer.append(copy, compact); card.append(footer); dialog.append(card); document.body.append(dialog);
    refs = {
      meta, status, statusBadge, updated, notice, analytics, analyticsHead, aRefs, heatMeta, heat, analyticsNote, ioMeta, models,
      session, sessionModel, sRefs, contextLimit: contextLimitRef, contextValue, contextMeta, meter, fill, contextNote, measured,
      contextWarning, sessionDetail, refresh, close, copy, compact, acStatus, acSelect, acExpand, acNote,
    };
    refresh.onclick = () => refreshAll(true);
    close.onclick = closePanel;
    copy.onclick = copySnapshot;
    compact.onclick = compactContext;
    acSelect.onchange = () => {
      window.__CATHORIZON_AUTOCOMPACT__?.setMode?.(acSelect.value);
      renderAutoCompact();
    };
    acExpand.onclick = () => {
      window.__CATHORIZON_AUTOCOMPACT__?.expandAll?.();
      renderAutoCompact();
      setNotice("Turnos desta sessão expandidos visualmente.", "success");
    };
    let backdropDown = false;
    dialog.addEventListener("pointerdown", (event) => {
      backdropDown = event.target === dialog;
    });
    dialog.addEventListener("click", (event) => {
      if (backdropDown && event.target === dialog) closePanel();
      backdropDown = false;
    });
    dialog.addEventListener("close", () => {
      cancelRequests();
      const target = returnFocus;
      returnFocus = null;
      if (target?.isConnected) window.queueMicrotask(() => target.focus({ preventScroll: true }));
      updateButton();
      startPolling();
    });
    return dialog;
  }

  function renderAnalytics() {
    if (!refs) return;
    const data = state.analytics;
    refs.analytics.hidden = false;
    if (state.analyticsLoading && !data) setText(refs.analyticsNote, "Lendo dados reais do histórico local…");
    const t = data?.totals || {};
    setText(refs.aRefs.total.value, data ? fmtCompact(t.total) : "—");
    setText(refs.aRefs.today.value, data ? fmtCompact(t.todayTokens) : "—");
    setText(refs.aRefs.tps.value, data ? `${t.avgTps || 0} tok/s` : "—");
    setText(refs.aRefs.cache.value, data ? `${t.cacheHitPct || 0}%` : "—");
    setText(refs.heatMeta, data ? `${data.streak.activeDays} dias ativos · recorde ${data.streak.best}d · atual ${data.streak.current}d` : "—");
    setText(refs.ioMeta, data ? `In ${fmtCompact(t.input)} · Out ${fmtCompact(t.output)} · Reas ${fmtCompact(t.reasoning)}` : "—");
    if (data) {
      refs.heat.replaceChildren(...data.heatmap.map((cell) => {
        const item = el("i", "ch-usage-heat-cell"); item.dataset.level = String(cell.level || 0); item.title = `${cell.date} · ${fmtNumber(cell.tokens)} tokens · ${fmtNumber(cell.messages)} msgs`; return item;
      }));
      refs.models.replaceChildren(...(data.models.length ? data.models.slice(0, 8).map((model) => {
        const row = el("div", "ch-usage-model"); const top = el("div", "ch-usage-model-top");
        const name = el("strong", "ch-usage-model-name", model.provider ? `${model.provider}/${model.id}` : model.id);
        const meta = el("span", "ch-usage-model-meta", `${fmtCompact(model.total)} · ${model.pct || 0}% · ${model.avgTps || 0} tok/s · Cache ${model.cacheHitPct || 0}%`);
        top.append(name, meta); const track = el("div", "ch-usage-model-track"); const bar = el("span"); bar.style.width = `${Math.max(3, Math.min(100, model.pct || 0))}%`; track.append(bar); row.append(top, track); return row;
      }) : [el("small", "ch-usage-muted", data.note || "Nenhum modelo usado ainda.")]));
      setText(refs.analyticsNote, data.available ? `${fmtCompact(t.messages)} respostas em ${fmtCompact(t.sessions)} sessões · TTFT ${t.avgTtftMs || 0}ms · ${fmtCompact(t.total)} tokens no perfil` : (data.note || "Nenhum dado de uso disponível."));
    }
  }
  function renderSession() {
    if (!refs) return;
    const info = state.info;
    refs.session.hidden = !state.sessionID || !info;
    setText(refs.meta, info ? `${info.title || "Sem título"} · ${state.sessionID}` : state.sessionID ? `Sessão: ${state.sessionID}` : "Perfil · histórico local");
    if (!info) return;
    const tokens = sessionTokens(); const total = totalTokens(tokens); const metrics = contextMetrics(); const limit = contextLimit();
    const ratio = limit > 0 && metrics.estimate > 0 ? Math.min(100, Math.round((metrics.estimate / limit) * 100)) : 0;
    setText(refs.sessionModel, modelLabel(info.model || selectedModel()));
    const unknown = sessionHasTokens() ? null : "Indisponível";
    const values = { total: unknown || `${fmtNumber(total)} (inclui cache)`, input: unknown || fmtNumber(tokens.input), output: unknown || fmtNumber(tokens.output), reasoning: unknown || fmtNumber(tokens.reasoning), cacheRead: unknown || fmtNumber(tokens.cacheRead), cacheWrite: unknown || fmtNumber(tokens.cacheWrite), cost: costText(sessionCostOwner()), messages: fmtNumber(metrics.messages) };
    for (const [key, value] of Object.entries(values)) setText(refs.sRefs[key].value, value);
    setText(refs.contextLimit, limit > 0 ? `janela ${fmtNumber(limit)} tokens` : "janela desconhecida");
    setText(refs.contextValue, metrics.estimate > 0 ? `≈ ${fmtNumber(metrics.estimate)} tokens` : "Estimativa indisponível");
    setText(refs.contextMeta, `${fmtNumber(metrics.chars)} caracteres · ${fmtNumber(metrics.messages)} mensagens`);
    refs.meter.hidden = limit <= 0;
    refs.fill.style.width = `${ratio}%`;
    setText(refs.contextNote, limit > 0 ? `${ratio}% estimado da janela. O provedor pode contar de forma diferente.` : "Limite de contexto não informado pelo catálogo atual.");
    const measuredPrompt = metrics.measured ? promptTokens(metrics.measured) : 0;
    setText(refs.measured, measuredPrompt ? `Último passo medido: ${fmtNumber(measuredPrompt)} tokens de prompt, incluindo cache.` : "Último passo medido: indisponível.");
    setText(refs.contextWarning, state.contextError || state.modelError || ""); refs.contextWarning.hidden = !(state.contextError || state.modelError);
    const period = state.stats && !state.statsSpecific
      ? `Período local (não sessão): ${fmtNumber(state.stats.steps)} steps · ${fmtNumber(state.stats.prompts)} prompts · ${Array.isArray(state.stats.models) ? state.stats.models.length : 0} modelos · ${fmtNumber(totalTokens(tokensOf(state.stats.tokens)))} tokens · custo ${costText(state.stats)}`
      : "";
    setText(refs.sessionDetail, `Criada: ${fmtDate(info.time?.created)} · Atualizada: ${fmtDate(info.time?.updated)} · Cache separado; não é saída efetiva · Custo da sessão: ${costText(info)}${period ? ` · ${period}` : ""}`);
  }
  function renderAutoCompact() {
    if (!refs?.acSelect) return;
    const ac = window.__CATHORIZON_AUTOCOMPACT__?.getStats?.();
    if (!ac) {
      setText(refs.acStatus, "Adaptativo");
      refs.acExpand.disabled = true;
      return;
    }
    if (refs.acSelect.value !== ac.mode) refs.acSelect.value = ac.mode;
    const modeLabel = ac.mode === "off" ? "Desligado" : ac.mode === "always" ? "Sempre ativo" : "Adaptativo";
    const detail = ac.foldedCount > 0 ? `${modeLabel} · ${ac.foldedCount} turnos compactados` : `${modeLabel} · ${ac.totalTurns} turnos`;
    setText(refs.acStatus, detail);
    refs.acExpand.disabled = ac.foldedCount === 0;
  }
  function render() {
    updateButton();
    if (!refs) return;
    if ((state.loading || state.analyticsLoading) && dialog?.open && dialog.contains(document.activeElement)) return;
    const stateLabel = state.stale ? "● Desatualizado" : state.status === "online" ? "● Ao vivo" : state.loading ? "● Atualizando" : "● Indisponível";
    setText(refs.statusBadge, `${stateLabel} · ${statusText()}`);
    refs.statusBadge.dataset.state = state.stale ? "stale" : state.status;
    setText(refs.updated, state.updatedAt ? `Atualizado ${fmtDate(state.updatedAt)}` : "Dados locais");
    refs.notice.textContent = state.notice; refs.notice.dataset.kind = state.noticeKind; refs.notice.hidden = !state.notice;
    refs.compact.disabled = !state.sessionID || state.refreshing;
    refs.compact.textContent = state.refreshing ? "Compactando…" : "Compactar contexto";
    renderAnalytics(); renderSession(); renderAutoCompact();
  }

  function selectSession(id) {
    const next = typeof id === "string" && SESSION_ID.test(id) ? id : null;
    if (next === state.sessionID) return false;
    revision += 1; abortSessionRequest();
    if (tabDebounceTimer) { window.clearTimeout(tabDebounceTimer); tabDebounceTimer = null; }
    if (contextSettleTimer) { window.clearTimeout(contextSettleTimer); contextSettleTimer = null; }
    const cachedCtx = next ? contextCache.get(next) : null;
    state.sessionID = next; state.info = null;
    state.context = cachedCtx && cachedCtx.expiresAt > Date.now() ? cachedCtx.data : null;
    state.stats = null; state.statsSpecific = false;
    state.error = ""; state.contextError = ""; state.modelError = ""; state.loading = false; state.stale = false; state.status = next ? "idle" : "online";
    setNotice(""); render();
    return true;
  }
  async function loadCachedModels(signal, force = false) {
    const dirKey = locationDirectory(state.location) || "__default__";
    const cached = modelCache.get(dirKey);
    if (!force && cached && cached.expiresAt > Date.now()) {
      state.models = cached.models;
      state.defaultModel = cached.defaultModel;
      state.modelError = "";
      return;
    }
    const modelPath = withLocation("/api/model");
    const defaultPath = withLocation("/api/model/default");
    const [modelsRes, defaultRes] = await Promise.allSettled([
      api(modelPath, { signal }),
      api(defaultPath, { signal }),
    ]);
    if (modelsRes.status === "fulfilled") {
      state.models = Array.isArray(modelsRes.value) ? modelsRes.value.map(normalizeModel).filter(Boolean) : [];
      state.modelError = "";
    } else {
      state.modelError = "Catálogo do modelo indisponível.";
    }
    if (defaultRes.status === "fulfilled") {
      state.defaultModel = normalizeModel(defaultRes.value);
    }
    if (modelsRes.status === "fulfilled") {
      modelCache.set(dirKey, {
        models: state.models,
        defaultModel: state.defaultModel,
        expiresAt: Date.now() + MODEL_CACHE_TTL_MS,
      });
    }
  }
  function scheduleLiteSessionRefresh() {
    if (!state.sessionID || disposed) return;
    if (tabDebounceTimer) window.clearTimeout(tabDebounceTimer);
    tabDebounceTimer = window.setTimeout(() => {
      tabDebounceTimer = null;
      if (!disposed && state.sessionID) void refreshSession(false, Boolean(dialog?.open));
    }, TAB_DEBOUNCE_MS);
  }
  async function refreshSession(force = false, full = Boolean(dialog?.open)) {
    if (!state.sessionID || disposed || (state.loading && !force)) return;
    abortSessionRequest();
    const local = new AbortController(); activeRequest = local; const run = ++revision; const id = state.sessionID;
    state.loading = true; state.status = "loading"; state.error = "";
    if (dialog?.open) render();
    try {
      const info = await api(`/api/session/${encodeURIComponent(id)}`, { signal: local.signal });
      if (run !== revision || id !== state.sessionID) return;
      state.info = info; state.location = info?.location || state.location;
      const infoStamp = toMillis(info?.time?.updated) || 0;
      if (full || dialog?.open) {
        const statsRequest = statsPathFor(info);
        const [ctxRes, _modelsRes, statsRes] = await Promise.allSettled([
          api(`/api/session/${encodeURIComponent(id)}/context`, { signal: local.signal }),
          loadCachedModels(local.signal, force),
          statsRequest ? api(statsRequest.path, { signal: local.signal }) : Promise.resolve(null),
        ]);
        if (run !== revision || id !== state.sessionID) return;
        if (ctxRes.status === "fulfilled") {
          state.context = Array.isArray(ctxRes.value) ? ctxRes.value : [];
          state.contextError = "";
          contextCache.set(id, { data: state.context, updated: infoStamp, expiresAt: Date.now() + CONTEXT_CACHE_TTL_MS });
        } else {
          state.contextError = "Contexto ativo indisponível.";
        }
        if (statsRequest && statsRes.status === "fulfilled" && statsRes.value) {
          state.stats = normalizeStats(statsRes.value);
          state.statsSpecific = statsRequest.specific;
        }
      } else {
        // Keep composer pill percentage accurate once settled on a tab without firing /context during rapid tab switches.
        if (!state.models.length) void loadCachedModels(local.signal, false).then(() => { if (id === state.sessionID) updateButton(); }).catch(() => {});
        const cached = contextCache.get(id);
        if (cached && cached.expiresAt > Date.now() && (!infoStamp || cached.updated === infoStamp)) {
          state.context = cached.data;
        } else {
          if (contextSettleTimer) window.clearTimeout(contextSettleTimer);
          contextSettleTimer = window.setTimeout(async () => {
            contextSettleTimer = null;
            if (disposed || document.hidden || id !== state.sessionID || run !== revision) return;
            try {
              const ctx = await api(`/api/session/${encodeURIComponent(id)}/context`, { signal: local.signal });
              if (disposed || id !== state.sessionID || run !== revision) return;
              state.context = Array.isArray(ctx) ? ctx : [];
              contextCache.set(id, { data: state.context, updated: infoStamp, expiresAt: Date.now() + CONTEXT_CACHE_TTL_MS });
              updateButton();
            } catch {}
          }, CONTEXT_SETTLE_MS);
        }
      }
      state.updatedAt = Date.now(); state.status = "online"; state.stale = false; setNotice("");
    } catch (error) {
      if (run !== revision || id !== state.sessionID || error?.name === "AbortError") return;
      state.error = error.message || "Não foi possível ler a sessão."; state.status = "offline"; state.stale = Boolean(state.info);
      if (dialog?.open) setNotice(state.info ? "Dados desatualizados. A sessão não respondeu." : state.error, "error");
    } finally {
      if (run === revision && id === state.sessionID) { state.loading = false; activeRequest = null; render(); }
    }
  }
  async function refreshAnalytics(force = false) {
    if (disposed || (state.analyticsLoading && !force)) return;
    if (!force && state.analytics && Date.now() - analyticsFetchedAt < ANALYTICS_CACHE_TTL_MS) return;
    abortAnalyticsRequest(); const local = new AbortController(); activeAnalyticsRequest = local; const run = ++analyticsRevision;
    state.analyticsLoading = true;
    if (dialog?.open) render();
    try {
      const raw = await api("/_larpcode/usage/analytics?days=84", { signal: local.signal });
      if (run !== analyticsRevision) return;
      state.analytics = analyticsOf(raw); analyticsFetchedAt = Date.now();
      state.analyticsLoading = false; activeAnalyticsRequest = null; render();
    } catch (error) {
      if (run !== analyticsRevision || error?.name === "AbortError") return;
      state.analyticsLoading = false; activeAnalyticsRequest = null;
      if (dialog?.open) setNotice("Analytics do perfil indisponível.", "error");
      render();
    }
  }
  function stopPolling() { if (pollTimer) window.clearInterval(pollTimer); pollTimer = null; }
  function startPolling() {
    stopPolling();
    // Only poll heavy session/analytics endpoints while the Usage dialog is actually open.
    if (disposed || document.hidden || !dialog?.open) return;
    pollTimer = window.setInterval(() => {
      if (document.hidden || !dialog?.open) { stopPolling(); return; }
      refreshAll(false);
    }, POLL_MS);
  }
  async function refreshAll(force = false) {
    const isOpen = Boolean(dialog?.open);
    await Promise.all([
      (force || isOpen || !state.sessionID) ? refreshAnalytics(force) : Promise.resolve(),
      state.sessionID ? refreshSession(force, force || isOpen) : Promise.resolve(),
    ]);
  }
  async function copySnapshot() {
    const tokens = sessionTokens(); const metrics = contextMetrics(); const t = state.analytics?.totals || {};
    const lines = ["CatHorizon · uso de tokens", `Escopo: ${state.sessionID ? `sessão ${state.sessionID}` : "perfil · histórico local"}`];
    if (state.info) lines.push(`Título: ${state.info.title || "sem título"}`, `Modelo: ${modelLabel(state.info.model)}`, `Status: ${statusText()}`, `Total registrado (inclui cache): ${fmtNumber(totalTokens(tokens))}`, `Entrada: ${fmtNumber(tokens.input)}`, `Saída efetiva: ${fmtNumber(tokens.output)}`, `Reasoning: ${fmtNumber(tokens.reasoning)}`, `Cache leitura: ${fmtNumber(tokens.cacheRead)} (não é saída)`, `Cache escrita: ${fmtNumber(tokens.cacheWrite)} (não é saída)`, `Custo: ${costText(state.info)}`, `Contexto estimado: ${metrics.estimate ? `≈ ${fmtNumber(metrics.estimate)} tokens` : "indisponível"}`, `Janela: ${contextLimit() ? fmtNumber(contextLimit()) : "desconhecida"}`);
    else lines.push(`Total perfil: ${fmtNumber(t.total)}`, `Tokens hoje: ${fmtNumber(t.todayTokens)}`, `Cache hit: ${t.cacheHitPct || 0}%`, `Velocidade: ${t.avgTps || 0} tok/s`);
    lines.push(`Atualizado: ${fmtDate(state.updatedAt)}`);
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(lines.join("\n"));
      else { const input = el("textarea", "ch-usage-copy-fallback"); input.value = lines.join("\n"); document.body.append(input); input.select(); document.execCommand("copy"); input.remove(); }
      setNotice("Snapshot copiado.", "success");
    } catch { setNotice("Não foi possível copiar o snapshot.", "error"); }
  }
  async function compactContext() {
    if (!state.sessionID || state.refreshing) return;
    state.refreshing = true; setNotice("Compactação enfileirada pela API da sessão…"); render();
    try {
      await api(`/api/session/${encodeURIComponent(state.sessionID)}/compact`, { method: "POST", body: JSON.stringify({ delivery: "steer" }) });
      setNotice("Compactação admitida. O contexto será atualizado no próximo limite de execução.", "success");
      await refreshSession(true);
    } catch (error) { setNotice(`Compactação não admitida: ${error.message}`, "error"); }
    finally { state.refreshing = false; render(); }
  }
  function open(id) {
    if (disposed) return;
    const next = id === undefined ? (state.explicitSession ? state.sessionID : currentSession()) : typeof id === "string" && SESSION_ID.test(id) ? id : null;
    if (id !== undefined) state.explicitSession = true;
    if (!dialog?.open) { const active = document.activeElement; returnFocus = active instanceof HTMLElement && active !== document.body ? active : null; }
    if (next !== state.sessionID) selectSession(next);
    buildDialog(); render();
    if (!dialog.open) { dialog.hidden = false; if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.hidden = false; }
    button?.setAttribute("aria-expanded", "true"); startPolling(); refreshAnalytics(false); if (state.sessionID) refreshSession(true, true);
  }
  function cancelRequests() {
    revision += 1; analyticsRevision += 1; abortSessionRequest(); abortAnalyticsRequest();
    if (tabDebounceTimer) { window.clearTimeout(tabDebounceTimer); tabDebounceTimer = null; }
    state.loading = false; state.analyticsLoading = false;
  }
  function closePanel() { stopPolling(); cancelRequests(); if (dialog?.open && typeof dialog.close === "function") dialog.close(); else if (dialog) dialog.hidden = true; button?.setAttribute("aria-expanded", "false"); }
  function openFromButton() { open(); }
  function unmount(anchor) {
    if (button !== anchor) return;
    button.removeEventListener("click", openFromButton);
    button.classList.remove("ch-usage-button-bound");
    delete button.dataset.cathorizonUsageBound;
    button = null;
    lastBoundSignature = "";
    closePanel();
  }
  function mount(anchor, options = {}) {
    if (disposed || !(anchor instanceof HTMLElement)) return controller;
    if (button && button !== anchor) unmount(button);
    button = anchor; state.location = options.location || state.location; state.modelHint = options.model || state.modelHint;
    state.statsPath = options.statsPath || (options.useStats ? "/api/experimental/session/stats" : state.statsPath);
    state.explicitSession = options.sessionID !== undefined;
    const targetID = state.explicitSession ? options.sessionID : currentSession();
    selectSession(targetID);
    const sig = `${state.sessionID || ""}|${locationDirectory(state.location)}`;
    lastBoundSignature = sig;
    if (button.dataset.cathorizonUsageBound !== "true") {
      button.addEventListener("click", openFromButton);
      button.dataset.cathorizonUsageBound = "true";
    }
    button.classList.add("ch-usage-button-bound"); updateButton();
    if (options.prefetch !== false) {
      if (state.sessionID) scheduleLiteSessionRefresh();
      else void refreshAnalytics(false);
    }
    return controller;
  }
  function update(options = {}) {
    if (disposed) return controller;
    const previousID = state.sessionID;
    const previousDirectory = locationDirectory(state.location);
    if (options.location !== undefined) state.location = options.location;
    if (options.model !== undefined) state.modelHint = options.model;
    if (options.statsPath !== undefined) state.statsPath = options.statsPath;
    if (options.sessionID !== undefined) { state.explicitSession = true; selectSession(options.sessionID); }
    const sig = `${state.sessionID || ""}|${locationDirectory(state.location)}`;
    if (sig === lastBoundSignature && !dialog?.open) {
      updateButton();
      return controller;
    }
    lastBoundSignature = sig;
    render();
    if (state.sessionID && (previousID !== state.sessionID || previousDirectory !== locationDirectory(state.location))) {
      if (dialog?.open) void refreshSession(true, true);
      else scheduleLiteSessionRefresh();
    }
    return controller;
  }
  function setSession(id) { state.explicitSession = true; selectSession(id); if (state.sessionID) { if (dialog?.open) void refreshSession(true, true); else scheduleLiteSessionRefresh(); } return controller; }
  function dispose() {
    if (button) unmount(button);
    disposed = true; stopPolling(); abortSessionRequest(); abortAnalyticsRequest();
    if (tabDebounceTimer) { window.clearTimeout(tabDebounceTimer); tabDebounceTimer = null; }
    if (contextSettleTimer) { window.clearTimeout(contextSettleTimer); contextSettleTimer = null; }
    button?.classList.remove("ch-usage-button-bound");
    dialog?.remove(); dialog = null; refs = null; delete window.__CATHORIZON_USAGE__;
  }
  const controller = { mount, unmount, open, close: closePanel, refresh: () => refreshAll(true), update, setSession, dispose };
  window.__CATHORIZON_USAGE__ = Object.freeze(controller);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { stopPolling(); cancelRequests(); }
    else if (dialog?.open) { startPolling(); refreshAll(false); }
  });
  window.addEventListener("cathorizon:usage-open", (event) => open(event.detail?.sessionID));
})();
