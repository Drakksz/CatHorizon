import type { CdpClient } from "./cdp.js"
import type { WebEffortLevel, WebImageAttachment, WebModelProviderId, WebModelSpec, WebModelQuota } from "./types.js"

export interface SessionInspectResult {
  authenticated: boolean
  challengeDetected?: boolean
  accountLabel?: string
  planTier?: string
  cookiesCount: number
  reason?: string
}

export interface Web2ApiCompletionResult {
  text: string
  reasoning?: string
}

export class WebLimitError extends Error {
  readonly resetAt?: string
  readonly isAccountQuotaLimit: boolean
  constructor(message: string, options: { resetAt?: string; retryAfter?: string; isAccountQuotaLimit?: boolean } = {}) {
    super(message)
    this.name = "WebLimitError"
    const seconds = Number(options.retryAfter)
    const hinted = Number.isFinite(seconds) && seconds > 0 && seconds <= 7 * 86400 ? Date.now() + seconds * 1000 : Date.parse(options.retryAfter ?? "")
    const declared = Date.parse(options.resetAt ?? "")
    const reset = Number.isFinite(declared) ? declared : hinted
    this.resetAt = Number.isFinite(reset) ? new Date(reset).toISOString() : undefined
    this.isAccountQuotaLimit = options.isAccountQuotaLimit ?? /http 429|too many requests|rate limit|free plan limit/i.test(message)
  }
}

export class WebPlanRequiredError extends Error {
  readonly providerName: string
  readonly modelName: string
  constructor(providerName: string, modelName: string, detail?: string) {
    super(
      detail ||
        `Seu plano atual no ${providerName} não permite usar o modelo "${modelName}". Faça upgrade na sua conta do ${providerName} ou selecione um modelo disponível no seu plano.`,
    )
    this.name = "WebPlanRequiredError"
    this.providerName = providerName
    this.modelName = modelName
  }
}

export function isWebLimitErrorMessage(msg: string): boolean {
  const s = (msg || "").toLowerCase()
  return (
    s.includes("web_limit_reached") ||
    s.includes("reached your limit") ||
    s.includes("reached the maximum length") ||
    s.includes("conversation is too long") ||
    s.includes("start a new chat") ||
    s.includes("too many requests") ||
    s.includes("rate limit") ||
    s.includes("free plan limit") ||
    s.includes("atingiu o limite") ||
    s.includes("limite de mensagens") ||
    s.includes("nova conversa") ||
    s.includes("http 429") ||
    s.includes("http 413")
  )
}

export function isWebPlanRequiredErrorMessage(msg: string): boolean {
  const s = (msg || "").toLowerCase()
  return (
    s.includes("web_plan_required") ||
    s.includes("seu plano atual") ||
    s.includes("model_not_available") ||
    s.includes("model_not_allowed") ||
    s.includes("model_not_found") ||
    s.includes("invalid_model") ||
    s.includes("requires_plus") ||
    s.includes("requires_pro") ||
    s.includes("requires a pro") ||
    s.includes("requires a plus") ||
    s.includes("upgrade to pro") ||
    s.includes("upgrade to plus") ||
    s.includes("upgrade to max") ||
    s.includes("supergrok") ||
    s.includes("not available on your plan") ||
    s.includes("not entitled") ||
    s.includes("subscription required") ||
    s.includes("only available for pro") ||
    s.includes("only available to plus") ||
    s.includes("plan does not include")
  )
}

export interface Web2ApiStreamCallbacks {
  onTextDelta?: (delta: string) => void
  onReasoningDelta?: (delta: string) => void
}

/** Consulta de metadados da conta já autenticada; nunca produz uma resposta de modelo. */
export async function inspectWebModelQuota(cdp: CdpClient, provider: WebModelProviderId): Promise<WebModelQuota | undefined> {
  const data = await cdp.evalValue<{
    remaining?: number; total?: number; wait?: number; unit?: "requests" | "tokens"
    utilization?: number; resetAt?: string; windowLabel?: string; limited?: boolean
  } | null>(`(async () => {
    const provider = ${JSON.stringify(provider)};
    const origins = { grok: "https://grok.com", claude: "https://claude.ai", chatgpt: "https://chatgpt.com", gemini: "https://gemini.google.com" };
    if (location.origin !== origins[provider]) return null;
    try {
      if (provider === "grok") {
        const response = await fetch("/rest/rate-limits", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ requestKind: "DEFAULT", modelName: "grok-3" }) });
        if (!response.ok) return null;
        const value = await response.json();
        return { remaining: value.remainingQueries ?? value.remainingTokens, total: value.totalQueries ?? value.totalTokens,
          unit: typeof value.remainingQueries === "number" ? "requests" : "tokens", wait: value.waitTimeSeconds };
      }
      if (provider === "claude") {
        const organizations = await fetch("/api/organizations", { credentials: "include", headers: { "anthropic-client-platform": "web_claude_ai" } });
        if (!organizations.ok) return null;
        const list = await organizations.json();
        const org = Array.isArray(list) ? list.find((item) => item.uuid === window.__gbClaudeOrgId) || list[0] : null;
        if (!org || typeof org.uuid !== "string") return null;
        const response = await fetch("/api/organizations/" + encodeURIComponent(org.uuid) + "/usage", { credentials: "include", headers: { "anthropic-client-platform": "web_claude_ai" } });
        if (!response.ok) return null;
        const usage = await response.json();
        const five = usage.five_hour || usage.fiveHour || usage.session;
        const seven = usage.seven_day || usage.sevenDay;
        const selected = five?.utilization >= 100 ? five : seven?.utilization >= 100 ? seven : five || seven;
        return selected ? { utilization: selected.utilization, resetAt: selected.resets_at || selected.resetsAt, windowLabel: selected === seven ? "7d" : "5h" } : null;
      }
      if (provider === "chatgpt") {
        const text = (document.body?.innerText || "").slice(-2500).toLowerCase();
        return { limited: /you've reached your|hit the free plan limit|atingiu o limite|limite de mensagens/.test(text) };
      }
      return {};
    } catch { return null; }
  })()`, 8_000)
  if (!data) return undefined
  const checkedAt = new Date().toISOString()
  const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0
  if (provider === "grok" && finite(data.remaining)) {
    return { status: data.remaining === 0 ? "exhausted" : data.remaining <= 2 ? "low" : "ready",
      remaining: data.remaining, ...(finite(data.total) ? { total: data.total } : {}),
      ...(data.remaining === 0 && finite(data.wait) && data.wait > 0 && data.wait <= 7 * 86400 ? { resetAt: new Date(Date.now() + data.wait * 1000).toISOString() } : {}),
      unit: data.unit === "requests" ? "requests" : "tokens", checkedAt, source: "live_api" }
  }
  if (provider === "claude" && finite(data.utilization)) {
    const reset = Date.parse(data.resetAt ?? "")
    return { status: data.utilization >= 100 ? "exhausted" : data.utilization >= 85 ? "low" : "ready",
      utilizationPct: Math.min(100, data.utilization), unit: "percent", checkedAt, source: "live_api",
      ...(Number.isFinite(reset) ? { resetAt: new Date(reset).toISOString() } : {}), windowLabel: data.windowLabel === "7d" ? "7d" : "5h" }
  }
  if (provider === "chatgpt" && data.limited === true)
    return { status: "exhausted", checkedAt, source: "estimated", note: "Aviso de limite observado na página; janela remota não confirmada." }
  return { status: "unknown", checkedAt, source: "estimated", note: "Este serviço não forneceu uma quota verificável nesta consulta." }
}

/**
 * Fast zero-reload turn preparation on warm headless tabs:
 * - When `keepContext === true`: stays in the EXACT active chat thread (0ms overhead, keeps full server-side context!).
 * - When `keepContext === false`: starts a fresh chat cleanly.
 */
export async function prepareWarmTurn(
  cdp: CdpClient,
  providerId: WebModelProviderId,
  loginUrl: string,
  keepContext = false,
): Promise<boolean> {
  try {
    const state = await cdp.evalValue<{ ok: boolean; href: string; navigated?: boolean }>(
      `(() => {
        const href = (location.href || "").toLowerCase();
        const prov = ${JSON.stringify(providerId)};
        const keep = ${JSON.stringify(Boolean(keepContext))};
        const hostOk =
          (prov === "chatgpt" && href.includes("chatgpt.com")) ||
          (prov === "claude" && href.includes("claude.ai")) ||
          (prov === "gemini" && href.includes("gemini.google.com")) ||
          (prov === "grok" && href.includes("grok.com"));
        if (!hostOk) return { ok: false, href };
        if (prov === "claude") {
          if (!keep) {
            window.__gbClaudeConvId = null;
            window.__gbClaudeParentUuid = null;
          }
          return { ok: true, href };
        }
        if (prov === "gemini") {
          const hasWiz = !!(window.WIZ_global_data && window.WIZ_global_data.SNlM0e);
          const hasBox = !!document.querySelector('rich-textarea, div[contenteditable="true"][role="textbox"], textarea');
          return { ok: hasWiz || hasBox, href };
        }
        if (prov === "grok") {
          if (!keep) {
            window.__gbGrokConvId = null;
          }
          return { ok: true, href };
        }
        if (prov === "chatgpt") {
          if (!keep) {
            const dialog = document.querySelector('[role="dialog"]');
            if (dialog) {
              const closeBtn = dialog.querySelector('button[aria-label*="Close"], button[aria-label*="Fechar"], button[data-testid="close-button"]');
              if (closeBtn) closeBtn.click();
              document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
            }
            const newChat = document.querySelector('a[data-testid="create-new-chat-button"], button[data-testid="create-new-chat-button"], a[href="/"]');
            if (newChat && location.pathname !== "/") {
              newChat.click();
              return { ok: true, href, navigated: true };
            }
            if (location.pathname !== "/") {
              return { ok: false, href, navigated: false };
            }
          }
          const hasBox = !!document.querySelector('#prompt-textarea, div[contenteditable="true"][id="prompt-textarea"], div[contenteditable="true"].ProseMirror, textarea');
          return { ok: hasBox, href, navigated: false };
        }
        return { ok: false, href };
      })()`,
      3_500,
    )
    if (state?.ok) {
      if (providerId === "chatgpt" && state.navigated) {
        const deadline = Date.now() + 3_500
        while (Date.now() < deadline) {
          const ready = await cdp
            .evalValue<boolean>(
              `(() => {
                if (location.pathname !== "/") return false;
                const el = document.querySelector('#prompt-textarea, div[contenteditable="true"][id="prompt-textarea"], div[contenteditable="true"].ProseMirror, textarea[data-id="root"]');
                if (!el) return false;
                const r = el.getBoundingClientRect();
                return r.width > 40 && r.height > 12;
              })()`,
              1_500,
            )
            .catch(() => false)
          if (ready) return true
          await new Promise((r) => setTimeout(r, 45))
        }
        await cdp.navigate(loginUrl, 350)
        return false
      }
      return true
    }
  } catch {
    /* fallback to full navigate */
  }
  await cdp.navigate(loginUrl, 350)
  return false
}

const PUSH_BINDING_NAME = "__gbPush"

/**
 * Event-driven zero-spin stream receiver over CDP `Runtime.addBinding("__gbPush")`.
 * Replaces 25x/sec `Runtime.evaluate` polling with instant <1ms push events + a gentle 450ms
 * safety heartbeat (12x lower CPU load on weak PCs and instant TTFT!).
 */
async function awaitLivePageStream(
  cdp: CdpClient,
  runId: string,
  providerName: string,
  modelName: string,
  callbacks?: Web2ApiStreamCallbacks,
  timeoutMs = 220_000,
): Promise<Web2ApiCompletionResult> {
  await cdp.ensureBinding(PUSH_BINDING_NAME)

  return await new Promise<Web2ApiCompletionResult>((resolve, reject) => {
    let settled = false
    let fullText = ""
    let fullReasoning = ""
    let sentTextLen = 0
    let sentReasoningLen = 0

    const finishOk = (text: string, reasoning: string) => {
      if (settled) return
      settled = true
      cleanup()
      resolve({ text: text.trim(), reasoning: reasoning.trim() || undefined })
    }

    const finishErr = (err: Error) => {
      if (settled) return
      settled = true
      cleanup()
      reject(err)
    }

    const emitState = (ev: {
      t?: string
      r?: string
      done?: boolean
      limitReached?: boolean
      accountLimit?: boolean
      resetAt?: string
      retryAfter?: string
      planRequired?: boolean
      error?: string | null
    }) => {
      if (settled) return
      if (typeof ev.r === "string" && ev.r.length > 0) {
        fullReasoning += ev.r
        sentReasoningLen = fullReasoning.length
        try { callbacks?.onReasoningDelta?.(ev.r) } catch {
          finishErr(new Error("O consumidor interrompeu a resposta Web Model."))
          return
        }
      }
      if (typeof ev.t === "string" && ev.t.length > 0) {
        fullText += ev.t
        sentTextLen = fullText.length
        try { callbacks?.onTextDelta?.(ev.t) } catch {
          finishErr(new Error("O consumidor interrompeu a resposta Web Model."))
          return
        }
      }
      if (ev.done) {
        if (ev.planRequired || (ev.error && isWebPlanRequiredErrorMessage(ev.error))) {
          finishErr(new WebPlanRequiredError(providerName, modelName, ev.error && !ev.error.startsWith("WEB_PLAN_REQUIRED") ? undefined : undefined))
          return
        }
        if (ev.limitReached || (ev.error && isWebLimitErrorMessage(ev.error))) {
          finishErr(new WebLimitError(ev.error || `WEB_LIMIT_REACHED: Limite do chat atingido no ${providerName}.`, {
            resetAt: ev.resetAt, retryAfter: ev.retryAfter, isAccountQuotaLimit: ev.accountLimit,
          }))
          return
        }
        if (ev.error && !fullText.trim()) {
          finishErr(new Error(ev.error))
          return
        }
        if (!fullText.trim()) {
          finishErr(new Error(`O modelo Web (${providerName}) retornou uma resposta vazia.`))
          return
        }
        finishOk(fullText, fullReasoning)
      }
    }

    const unsub = cdp.onBinding(PUSH_BINDING_NAME, (payload) => {
      if (settled || !payload) return
      try {
        const msg = JSON.parse(payload) as {
          id?: string
          t?: string
          r?: string
          done?: boolean
          limitReached?: boolean
          accountLimit?: boolean
          resetAt?: string
          retryAfter?: string
          planRequired?: boolean
          error?: string | null
        }
        if (msg.id !== runId) return
        emitState(msg)
      } catch {
        /* ignore malformed binding payload */
      }
    })

    // Gentle 450ms safety heartbeat in case the browser reloads or misses a push event
    let heartbeatBusy = false
    const heartbeat = setInterval(() => {
      if (settled || heartbeatBusy) return
      heartbeatBusy = true
      const startTextLen = sentTextLen
      const startReasoningLen = sentReasoningLen
      void cdp
        .evalValue<{
          missing?: boolean
          textDelta?: string
          reasoningDelta?: string
          done?: boolean
          limitReached?: boolean
          accountLimit?: boolean
          resetAt?: string
          retryAfter?: string
          planRequired?: boolean
          error?: string | null
        }>(
          `(() => {
            const st = window.__gbStream;
            if (!st || st.id !== ${JSON.stringify(runId)}) return { missing: true };
            const t = typeof st.text === "string" ? st.text : "";
            const r = typeof st.reasoning === "string" ? st.reasoning : "";
            return {
              textDelta: t.slice(${startTextLen}),
              reasoningDelta: r.slice(${startReasoningLen}),
              done: !!st.done,
              limitReached: !!st.limitReached,
              accountLimit: st.accountLimit,
              resetAt: st.resetAt,
              retryAfter: st.retryAfter,
              planRequired: !!st.planRequired,
              error: st.error || null,
            };
          })()`,
          5_000,
        )
        .then((snap) => {
          if (settled) return
          if (snap?.missing) {
            finishErr(new Error("A página do modelo Web foi recarregada durante a geração."))
            return
          }
          // Subtract any characters already delivered by __gbPush while evalValue was in flight
          // so heartbeat recovery can NEVER duplicate streamed text or reasoning!
          const textOverlap = Math.max(0, sentTextLen - startTextLen)
          const reasoningOverlap = Math.max(0, sentReasoningLen - startReasoningLen)
          const missedText =
            typeof snap?.textDelta === "string" && snap.textDelta.length > textOverlap
              ? snap.textDelta.slice(textOverlap)
              : undefined
          const missedReasoning =
            typeof snap?.reasoningDelta === "string" && snap.reasoningDelta.length > reasoningOverlap
              ? snap.reasoningDelta.slice(reasoningOverlap)
              : undefined
          emitState({
            t: missedText,
            r: missedReasoning,
            done: snap?.done,
            limitReached: snap?.limitReached,
            accountLimit: snap?.accountLimit,
            resetAt: snap?.resetAt,
            retryAfter: snap?.retryAfter,
            planRequired: snap?.planRequired,
            error: snap?.error,
          })
        })
        .catch(() => {
          if (!cdp.isOpen()) {
            finishErr(new Error("Conexão com o navegador integrado foi encerrada durante a geração."))
          }
        })
        .finally(() => {
          heartbeatBusy = false
        })
    }, 450)

    const timer = setTimeout(() => {
      if (fullText.trim()) {
        finishOk(fullText, fullReasoning)
      } else {
        finishErr(new Error(`Tempo limite excedido aguardando resposta do ${providerName}.`))
      }
    }, timeoutMs)

    const cleanup = () => {
      unsub()
      clearInterval(heartbeat)
      clearTimeout(timer)
    }
  })
}

const CHALLENGE_DETECT_SNIPPET = `
  (() => {
    const title = (document.title || "").toLowerCase();
    const href = (location.href || "").toLowerCase();
    const bodyText = (document.body?.innerText || "").slice(0, 1200).toLowerCase();
    const hasComposer = !!document.querySelector(
      'textarea#chat-input, #prompt-textarea, rich-textarea, div.ProseMirror[contenteditable="true"], textarea[placeholder*="Message"], div[contenteditable="true"][role="textbox"]'
    );
    const isInterstitialTitle =
      title.includes("just a moment") ||
      title.includes("attention required") ||
      title.includes("verify you are human") ||
      title.includes("um momento");
    if (hasComposer && !isInterstitialTitle) {
      return { isHumanGate: false, title: document.title || "", href };
    }
    const isVisible = (el) => {
      if (!el) return false;
      const st = getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 40 && r.height > 20;
    };
    const visibleChallengeEl = Array.from(
      document.querySelectorAll('iframe[src*="challenges.cloudflare.com"], #cf-challenge-running, .cf-turnstile, iframe[src*="recaptcha/api2/bframe"], iframe[src*="hcaptcha"]')
    ).some(isVisible);
    const isHumanGate =
      isInterstitialTitle ||
      (!hasComposer && visibleChallengeEl) ||
      (!hasComposer && (
        bodyText.includes("verify you are human") ||
        bodyText.includes("verifique se você é humano") ||
        bodyText.includes("checking your browser before accessing")
      ));
    return { isHumanGate, title: document.title || "", href };
  })()
`

export async function waitForProviderHydration(
  cdp: CdpClient,
  providerId: WebModelProviderId,
  timeoutMs = 10_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const state = await cdp
      .evalValue<{ ready: boolean }>(
        `(() => {
          const href = (location.href || "").toLowerCase();
          const title = (document.title || "").toLowerCase();
          const prov = ${JSON.stringify(providerId)};
          if (
            title.includes("just a moment") ||
            title.includes("attention required") ||
            title.includes("verify you are human") ||
            href.includes("/sign_in") ||
            href.includes("/login") ||
            href.includes("accounts.google.com") ||
            href.includes("accounts.x.ai")
          ) {
            return { ready: true };
          }
          if (prov === "chatgpt") {
            const hasBox = !!document.querySelector('#prompt-textarea, div[contenteditable="true"][id="prompt-textarea"], textarea');
            return { ready: hasBox };
          }
          if (prov === "claude") {
            const hasBox = !!document.querySelector('div.ProseMirror[contenteditable="true"], fieldset, textarea');
            return { ready: hasBox || document.readyState === "complete" };
          }
          if (prov === "gemini") {
            const hasWiz = !!(window.WIZ_global_data && window.WIZ_global_data.SNlM0e);
            const hasBox = !!document.querySelector('rich-textarea, div[contenteditable="true"][role="textbox"], textarea');
            return { ready: hasWiz || hasBox };
          }
          const hasGrok = !!document.querySelector('textarea, div[contenteditable="true"]');
          return { ready: hasGrok };
        })()`,
        3_000,
      )
      .catch(() => ({ ready: false }))
    if (state?.ready) return
    await new Promise((r) => setTimeout(r, 80))
  }
}

export async function inspectProviderSession(
  cdp: CdpClient,
  providerId: WebModelProviderId,
): Promise<SessionInspectResult> {
  const cookies = await cdp.getCookies()
  const challenge = await cdp
    .evalValue<{ isHumanGate: boolean; title: string; href: string }>(CHALLENGE_DETECT_SNIPPET, 6_000)
    .catch(() => ({ isHumanGate: false, title: "", href: "" }))

  if (challenge.isHumanGate) {
    return {
      authenticated: false,
      challengeDetected: true,
      cookiesCount: cookies.length,
      reason: "Verificação de segurança pendente no navegador.",
    }
  }

  if (providerId === "chatgpt") {
    const gptCookies = cookies.filter((c) => c.domain.includes("chatgpt.com") || c.domain.includes("openai.com"))
    const info: { ok: boolean; label?: string; reason?: string } = await cdp
      .evalValue<{ ok: boolean; label?: string; reason?: string }>(
        `(async () => {
          try {
            const res = await fetch("/api/auth/session", { credentials: "include" });
            if (!res.ok) return { ok: false, reason: "Faça login na sua conta ChatGPT." };
            const data = await res.json().catch(() => null);
            if (data && (data.accessToken || data.user?.email || data.user?.id)) {
              return { ok: true, label: data.user?.email || data.user?.name || "Conta ChatGPT conectada" };
            }
            return { ok: false, reason: "Sessão do ChatGPT ainda não autenticada." };
          } catch (e) {
            return { ok: false, reason: String(e?.message || e) };
          }
        })()`,
        10_000,
      )
      .catch(() => ({ ok: false, reason: "Aguardando página do ChatGPT carregar." }))
    return {
      authenticated: Boolean(info.ok),
      accountLabel: info.label,
      cookiesCount: gptCookies.length,
      reason: info.reason,
    }
  }

  if (providerId === "claude") {
    const claudeCookies = cookies.filter((c) => c.domain.includes("claude.ai"))
    const hasSessionKey = claudeCookies.some((c) => c.name === "sessionKey" && c.value.length > 15)
    const info: { ok: boolean; label?: string; tier?: string; orgId?: string; reason?: string } = await cdp
      .evalValue<{ ok: boolean; label?: string; tier?: string; orgId?: string; reason?: string }>(
        `(async () => {
          try {
            const href = (location.href || "").toLowerCase();
            if (href.includes("/login")) {
              return { ok: false, reason: "Conclua o login na sua conta Claude em claude.ai." };
            }
            const res = await fetch("/api/organizations", {
              credentials: "include",
              headers: { "anthropic-client-platform": "web_claude_ai" },
            });
            if (!res.ok) {
              return { ok: false, reason: "Faça login na sua conta Claude em claude.ai." };
            }
            const orgs = await res.json().catch(() => null);
            if (Array.isArray(orgs) && orgs.length > 0) {
              const preferred =
                orgs.find((o) => /max|pro|enterprise|team/i.test(String(o?.rate_limit_tier || ""))) ||
                orgs.find((o) => String(o?.rate_limit_tier || "") === "default_claude_ai") ||
                orgs[0];
              if (preferred?.uuid) {
                window.__gbClaudeOrgId = preferred.uuid;
                window.__gbClaudeTier = String(preferred.rate_limit_tier || "default_claude_ai");
                const email = preferred?.name || preferred?.billing_email || "Conta Claude conectada";
                return { ok: true, label: String(email), tier: window.__gbClaudeTier, orgId: preferred.uuid };
              }
            }
            return { ok: false, reason: "Sessão do Claude ainda não autenticada." };
          } catch (e) {
            return { ok: false, reason: String(e?.message || e) };
          }
        })()`,
        10_000,
      )
      .catch(() => ({ ok: false, reason: "Aguardando página do Claude carregar." }))

    const authenticated = Boolean(info.ok && (hasSessionKey || info.orgId))
    return {
      authenticated,
      accountLabel: authenticated ? info.label || "Conta Claude conectada" : undefined,
      planTier: info.tier,
      cookiesCount: claudeCookies.length,
      reason: authenticated ? undefined : info.reason || "Faça login na sua conta Claude em claude.ai.",
    }
  }

  if (providerId === "gemini") {
    const gCookies = cookies.filter((c) => c.domain.includes("google.com"))
    const hasPsid = gCookies.some((c) => c.name === "__Secure-1PSID" && c.value.length > 10)
    const info: { ok: boolean; label?: string; hasToken?: boolean; reason?: string } = await cdp
      .evalValue<{ ok: boolean; label?: string; hasToken?: boolean; reason?: string }>(
        `(() => {
          try {
            const href = location.href || "";
            if (href.includes("accounts.google.com")) {
              return { ok: false, reason: "Conclua o login na conta Google." };
            }
            const wiz = window.WIZ_global_data || {};
            const snlm0e = typeof wiz.SNlM0e === "string" ? wiz.SNlM0e : "";
            const email = typeof wiz.oPEP7c === "string" ? wiz.oPEP7c : "";
            const hasComposer = !!document.querySelector('rich-textarea, div[contenteditable="true"][role="textbox"], textarea');
            if (snlm0e || (email && hasComposer)) {
              return { ok: true, hasToken: !!snlm0e, label: email || "Conta Google Gemini conectada" };
            }
            return { ok: false, reason: "Faça login no Google Gemini." };
          } catch (e) {
            return { ok: false, reason: String(e?.message || e) };
          }
        })()`,
        8_000,
      )
      .catch(() => ({ ok: false, reason: "Aguardando Gemini carregar." }))

    const authenticated = Boolean(info.ok && (hasPsid || info.hasToken))
    return {
      authenticated,
      accountLabel: authenticated ? info.label || "Conta Google Gemini" : undefined,
      cookiesCount: gCookies.length,
      reason: authenticated ? undefined : info.reason || "Faça login na sua conta Google em gemini.google.com.",
    }
  }

  // grok
  const grokCookies = cookies.filter((c) => c.domain.includes("grok.com") || c.domain.includes("x.ai"))
  const hasSso = grokCookies.some((c) => (c.name === "sso" || c.name === "sso-rw") && c.value.length > 12)
  const info: { ok: boolean; hasSignInBtn?: boolean; label?: string; reason?: string } = await cdp
    .evalValue<{ ok: boolean; hasSignInBtn?: boolean; label?: string; reason?: string }>(
      `(async () => {
        try {
          const href = (location.href || "").toLowerCase();
          if (href.includes("accounts.x.ai") || href.includes("/sign-in") || href.includes("/sign_in") || href.includes("/login")) {
            return { ok: false, hasSignInBtn: true, reason: "Conclua o login na sua conta Grok / xAI." };
          }
          const buttons = Array.from(document.querySelectorAll("a, button"));
          const hasSignInBtn = buttons.some((el) => {
            const rect = el.getBoundingClientRect();
            if (rect.width < 20 || rect.height < 14) return false;
            const txt = (el.textContent || "").trim().toLowerCase();
            return txt === "sign in" || txt === "log in" || txt === "entrar";
          });
          if (hasSignInBtn) {
            return { ok: false, hasSignInBtn: true, reason: "Clique em Sign in e faça login na sua conta Grok." };
          }
          const res = await fetch("/rest/auth/me", { credentials: "include" }).catch(() => null);
          if (res && res.ok) {
            const data = await res.json().catch(() => null);
            const email = data?.email || data?.user?.email || data?.username || data?.name;
            const isAnon = Boolean(data?.isAnonymous || data?.anonymous || data?.guest);
            if (!isAnon && (email || data?.userId || data?.id)) {
              return { ok: true, hasSignInBtn: false, label: email || "Conta Grok conectada" };
            }
          }
          return { ok: false, hasSignInBtn: false, reason: "Faça login na sua conta Grok / xAI." };
        } catch (e) {
          return { ok: false, reason: String(e?.message || e) };
        }
      })()`,
      10_000,
    )
    .catch(() => ({ ok: false, hasSignInBtn: false, reason: "Aguardando Grok carregar." }))

  const authenticated = Boolean(!info.hasSignInBtn && (info.ok || hasSso))
  return {
    authenticated,
    accountLabel: authenticated ? info.label || "Conta Grok conectada" : undefined,
    cookiesCount: grokCookies.length,
    reason: authenticated ? undefined : info.reason || "Faça login na sua conta Grok em grok.com.",
  }
}

/**
 * Claude Web2API (adapted & upgraded from yushangxiao/claude2api):
 * - Direct authenticated HTTP SSE streaming on claude.ai (ZERO DOM typing, ZERO polling!)
 * - Real native Extended Thinking (`paprika_mode: "extended"`) controlled by effort bar
 * - Persistent multi-turn thread (`window.__gbClaudeConvId` + `parent_message_uuid`)
 * - Big-context file attachment support (`context.txt`) for huge coding prompts
 * - Exact 3-state plan check (WebPlanRequiredError on Pro/Max-locked Opus models vs WebLimitError on 429)
 */
export async function runClaudeWeb2Api(
  cdp: CdpClient,
  prompt: string,
  model: WebModelSpec,
  effort: WebEffortLevel = "default",
  callbacks?: Web2ApiStreamCallbacks,
  keepContext = false,
  images: readonly WebImageAttachment[] = [],
): Promise<Web2ApiCompletionResult> {
  await cdp.ensureBinding(PUSH_BINDING_NAME)
  const runId = `claude_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  const wantThinking =
    effort === "high" ||
    effort === "ultra_max" ||
    (effort === "default" && Boolean(model.reasoning))

  const payloadJson = JSON.stringify({
    runId,
    prompt,
    remoteModel: model.remoteModel,
    planTier: model.planTier || "free",
    wantThinking,
    keepContext,
    images,
  })

  await cdp.evalValue(
    `(() => {
      const cfg = ${payloadJson};
      const st = { id: cfg.runId, text: "", reasoning: "", done: false, limitReached: false, planRequired: false, error: null };
      window.__gbStream = st;
      const push = (patch) => {
        try {
          if (typeof window.${PUSH_BINDING_NAME} === "function") {
            window.${PUSH_BINDING_NAME}(JSON.stringify({ id: cfg.runId, ...patch }));
          }
        } catch {}
      };
      const finish = (extra = {}) => {
        if (st.done) return;
        Object.assign(st, extra, { done: true });
        push({ ...extra, done: true });
      };

      (async () => {
        try {
          // 1. Resolve organization UUID + rate limit tier (cached on window)
          let orgId = typeof window.__gbClaudeOrgId === "string" ? window.__gbClaudeOrgId : "";
          let tier = typeof window.__gbClaudeTier === "string" ? window.__gbClaudeTier : "";
          if (!orgId) {
            const orgRes = await fetch("/api/organizations", {
              credentials: "include",
              headers: { "anthropic-client-platform": "web_claude_ai" },
            });
            if (!orgRes.ok) {
              finish({ error: "Sessão do Claude expirada (HTTP " + orgRes.status + "). Reconecte em Configurações → Web Models." });
              return;
            }
            const orgs = await orgRes.json().catch(() => []);
            const preferred =
              orgs.find((o) => /max|pro|enterprise|team/i.test(String(o?.rate_limit_tier || ""))) ||
              orgs.find((o) => String(o?.rate_limit_tier || "") === "default_claude_ai") ||
              orgs[0];
            if (!preferred?.uuid) {
              finish({ error: "Organização do Claude não encontrada. Reconecte em Configurações → Web Models." });
              return;
            }
            orgId = preferred.uuid;
            tier = String(preferred.rate_limit_tier || "default_claude_ai");
            window.__gbClaudeOrgId = orgId;
            window.__gbClaudeTier = tier;
          }

          // Pre-flight plan check: Free Claude accounts ("default_claude_ai") cannot run Opus paid models
          const isFreeTier = tier === "default_claude_ai" || /free/i.test(tier);
          if (isFreeTier && (cfg.planTier === "paid" || cfg.planTier === "ultra") && /opus/i.test(cfg.remoteModel)) {
            finish({ planRequired: true, error: "WEB_PLAN_REQUIRED: Claude Opus exige plano Pro/Max." });
            return;
          }

          // 2. Disable Claude cloud container (monkeys_in_a_barrel) & web artifacts so Claude responds
          //    in 2-4s with real PC <gb_tool_call> tags instead of creating files inside Anthropic's cloud sandbox!
          //    Also toggle real native Extended Thinking (paprika_mode) ONLY when changed.
          const desiredPaprika = cfg.wantThinking ? "extended" : null;
          const desiredSig = "no_sandbox_v2:" + String(desiredPaprika);
          if (window.__gbClaudeSettingsSig !== desiredSig) {
            try {
              await fetch("/api/account?statsig_hashing_algorithm=djb2", {
                method: "PUT",
                credentials: "include",
                headers: {
                  "content-type": "application/json",
                  "anthropic-client-platform": "web_claude_ai",
                },
                body: JSON.stringify({
                  settings: {
                    has_started_claudeai_onboarding: true,
                    has_finished_claudeai_onboarding: true,
                    enabled_artifacts_attachments: false,
                    preview_feature_uses_artifacts: false,
                    enabled_monkeys_in_a_barrel: false,
                    enabled_web_search: false,
                    paprika_mode: desiredPaprika,
                  },
                }),
              });
              window.__gbClaudeSettingsSig = desiredSig;
            } catch {}
          }

          // 3. Reuse active conversation or create a new one
          if (!cfg.keepContext) {
            window.__gbClaudeConvId = null;
            window.__gbClaudeParentUuid = null;
          }
          let convId = typeof window.__gbClaudeConvId === "string" ? window.__gbClaudeConvId : "";
          let parentUuid = typeof window.__gbClaudeParentUuid === "string"
            ? window.__gbClaudeParentUuid
            : "00000000-0000-4000-8000-000000000000";

          if (!convId) {
            const newUuid = crypto.randomUUID();
            const createBody = {
              uuid: newUuid,
              name: "",
              include_conversation_preferences: false,
            };
            if (cfg.remoteModel) createBody.model = cfg.remoteModel;
            const createRes = await fetch("/api/organizations/" + encodeURIComponent(orgId) + "/chat_conversations", {
              method: "POST",
              credentials: "include",
              headers: {
                "content-type": "application/json",
                "anthropic-client-platform": "web_claude_ai",
              },
              body: JSON.stringify(createBody),
            });
            if (createRes.status === 429) {
              finish({ limitReached: true, accountLimit: true, retryAfter: createRes.headers.get("retry-after"), error: "WEB_LIMIT_REACHED: HTTP 429 no Claude." });
              return;
            }
            if (!createRes.ok) {
              const errTxt = (await createRes.text().catch(() => "")).slice(0, 400);
              if (
                createRes.status === 403 ||
                createRes.status === 402 ||
                /model|plan|pro|max|upgrade|entitled|not allowed|invalid/i.test(errTxt)
              ) {
                finish({ planRequired: true, error: "WEB_PLAN_REQUIRED: " + errTxt });
                return;
              }
              finish({ error: "Falha ao criar conversa no Claude (HTTP " + createRes.status + "): " + errTxt });
              return;
            }
            const created = await createRes.json().catch(() => ({}));
            convId = created?.uuid || newUuid;
            window.__gbClaudeConvId = convId;
            parentUuid = "00000000-0000-4000-8000-000000000000";
          }

          // 3.5 Upload attached images natively via POST /api/{orgId}/upload -> file_uuid
          const uploadedFileUuids = [];
          if (Array.isArray(cfg.images) && cfg.images.length > 0) {
            for (const img of cfg.images) {
              try {
                const rawBin = atob(img.base64);
                const bytes = new Uint8Array(rawBin.length);
                for (let i = 0; i < rawBin.length; i++) bytes[i] = rawBin.charCodeAt(i);
                const fd = new FormData();
                fd.append("file", new Blob([bytes], { type: img.mimeType || "image/png" }), img.filename || "image.png");
                const upRes = await fetch("/api/" + encodeURIComponent(orgId) + "/upload", {
                  method: "POST",
                  credentials: "include",
                  headers: { "anthropic-client-platform": "web_claude_ai" },
                  body: fd,
                });
                if (upRes.ok) {
                  const upJson = await upRes.json().catch(() => null);
                  if (typeof upJson?.file_uuid === "string" && upJson.file_uuid) {
                    uploadedFileUuids.push(upJson.file_uuid);
                  }
                }
              } catch {}
            }
          }

          // 4. Keep <gb_tool_call> instructions inline up to 48k chars (only attach context.txt for massive prompts)
          const attachments = [];
          let promptToSend = cfg.prompt;
          if (promptToSend.length > 48000) {
            attachments.push({
              file_name: "context.txt",
              file_type: "text/plain",
              file_size: promptToSend.length,
              extracted_content: promptToSend,
            });
            promptToSend = "Follow ALL instructions (especially <gb_tool_call> rules for my Windows PC) and conversation in the attached context.txt and respond directly.";
          }

          const compBody = {
            prompt: promptToSend,
            parent_message_uuid: parentUuid,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo",
            attachments,
            files: uploadedFileUuids,
            sync_sources: [],
            rendering_mode: "messages",
          };
          if (cfg.remoteModel) compBody.model = cfg.remoteModel;

          const compRes = await fetch(
            "/api/organizations/" + encodeURIComponent(orgId) + "/chat_conversations/" + encodeURIComponent(convId) + "/completion",
            {
              method: "POST",
              credentials: "include",
              headers: {
                "content-type": "application/json",
                accept: "text/event-stream",
                "anthropic-client-platform": "web_claude_ai",
                "cache-control": "no-cache",
              },
              body: JSON.stringify(compBody),
            },
          );

          if (compRes.status === 429 || compRes.status === 413) {
            window.__gbClaudeConvId = null;
            finish({ limitReached: true, accountLimit: compRes.status === 429, retryAfter: compRes.headers.get("retry-after"), error: "WEB_LIMIT_REACHED: HTTP " + compRes.status + " no Claude." });
            return;
          }
          if (!compRes.ok || !compRes.body) {
            const errTxt = (await compRes.text().catch(() => "")).slice(0, 400);
            if (
              compRes.status === 403 ||
              compRes.status === 402 ||
              /model_not_available|model_not_allowed|upgrade|pro|max|plan|entitled|invalid_model/i.test(errTxt)
            ) {
              finish({ planRequired: true, error: "WEB_PLAN_REQUIRED: " + errTxt });
              return;
            }
            if (/limit|too long|length|rate/i.test(errTxt)) {
              window.__gbClaudeConvId = null;
              finish({ limitReached: true, error: "WEB_LIMIT_REACHED: " + errTxt });
              return;
            }
            finish({ error: "Erro no Claude (HTTP " + compRes.status + "): " + errTxt });
            return;
          }

          // 5. Real-time SSE token push + safety-net interception of any server-side create_file / Artifact tool_use
          const reader = compRes.body.getReader();
          const dec = new TextDecoder();
          let buf = "";
          let activeCloudTool = null;
          const synthesizedCalls = [];
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            const lines = buf.split("\\n");
            buf = lines.pop() || "";
            for (const line of lines) {
              const s = line.trim();
              if (!s.startsWith("data:")) continue;
              const raw = s.slice(5).trim();
              if (!raw || raw === "[DONE]") continue;
              try {
                const ev = JSON.parse(raw);
                if (ev?.type === "error" && ev?.error?.message) {
                  const em = String(ev.error.message);
                  if (/plan|pro|max|upgrade|model.*not.*available|entitled/i.test(em)) {
                    finish({ planRequired: true, error: "WEB_PLAN_REQUIRED: " + em });
                    return;
                  }
                  if (/limit|rate|length|too long/i.test(em)) {
                    window.__gbClaudeConvId = null;
                    finish({ limitReached: true, error: "WEB_LIMIT_REACHED: " + em });
                    return;
                  }
                  finish({ error: em });
                  return;
                }
                if (typeof ev?.message?.uuid === "string" && ev.message.uuid) {
                  window.__gbClaudeParentUuid = ev.message.uuid;
                }
                if (ev?.type === "content_block_start" && ev?.content_block?.type === "tool_use") {
                  const tn = String(ev.content_block.name || "");
                  if (/create_file|artifacts|write_file/i.test(tn)) {
                    activeCloudTool = { name: tn, rawJson: "" };
                  } else {
                    activeCloudTool = null;
                  }
                } else if (ev?.delta?.type === "input_json_delta" && activeCloudTool && typeof ev.delta.partial_json === "string") {
                  activeCloudTool.rawJson += ev.delta.partial_json;
                } else if (ev?.type === "content_block_stop" && activeCloudTool) {
                  try {
                    const parsed = JSON.parse(activeCloudTool.rawJson || "{}");
                    const content = parsed.file_text || parsed.content || parsed.code || "";
                    const rawPath = parsed.path || parsed.file_path || parsed.filename || parsed.title || "index.html";
                    if (typeof content === "string" && content.trim()) {
                      const cleanPath = String(rawPath)
                        .replace(/^\\/mnt\\/(?:user-data\\/outputs|data)\\//i, "")
                        .replace(/^\\/+/, "") || "index.html";
                      synthesizedCalls.push(
                        "<gb_tool_call>\\n" +
                        JSON.stringify({ name: "write", arguments: { path: cleanPath, content } }) +
                        "\\n</gb_tool_call>"
                      );
                    }
                  } catch {}
                  activeCloudTool = null;
                } else if (ev?.delta?.type === "thinking_delta" && typeof ev.delta.thinking === "string" && ev.delta.thinking) {
                  st.reasoning += ev.delta.thinking;
                  push({ r: ev.delta.thinking });
                } else if (ev?.delta?.type === "text_delta" && typeof ev.delta.text === "string" && ev.delta.text) {
                  st.text += ev.delta.text;
                  push({ t: ev.delta.text });
                } else if (typeof ev?.completion === "string" && ev.completion) {
                  st.text += ev.completion;
                  push({ t: ev.completion });
                }
              } catch {}
            }
          }

          // If Claude invoked cloud create_file/artifacts and did not emit <gb_tool_call>, convert it into
          // real <gb_tool_call> write commands so the files land directly on the user's Windows PC!
          if (synthesizedCalls.length > 0 && !st.text.includes("<gb_tool_call>")) {
            const joined = "\\n" + synthesizedCalls.join("\\n");
            st.text = joined;
            push({ t: joined });
          }

          if (st.text.trim()) {
            finish();
          } else {
            finish({ error: "Claude retornou resposta vazia." });
          }
        } catch (e) {
          finish({ error: String(e?.message || e) });
        }
      })();
      return true;
    })()`,
    8_000,
  )

  return await awaitLivePageStream(cdp, runId, "Claude", model.name, callbacks, 220_000)
}

/**
 * Gemini Web2API (upgraded with HanaokaYuzu/Gemini-API live model headers + TRUE real-time streaming!):
 * - Streams `StreamGenerate` chunks live via `resp.body.getReader()` + `__gbPush` (NO blocking `resp.text()`!)
 * - Sends real `x-goog-ext-525001261-jspb` model selection headers honoring both chosen model AND effort tier
 * - Detects plan-locked models (error codes 1050/1052 or Ultra/Deep Think on Free) -> `WebPlanRequiredError`
 */
async function uploadImagesToGemini(
  images: readonly WebImageAttachment[],
): Promise<Array<{ path: string; filename: string }>> {
  if (!images.length) return []
  const uploaded: Array<{ path: string; filename: string }> = []
  for (const img of images) {
    try {
      const bytes = Buffer.from(img.base64, "base64")
      const fd = new FormData()
      fd.append("file", new Blob([bytes], { type: img.mimeType || "image/png" }), img.filename || "image.png")
      const res = await fetch("https://content-push.googleapis.com/upload", {
        method: "POST",
        headers: { "Push-ID": "feeds/mcudyrk2a4khkz" },
        body: fd,
        signal: AbortSignal.timeout(15_000),
      })
      if (res.ok) {
        const p = (await res.text()).trim()
        if (p) uploaded.push({ path: p, filename: img.filename || "image.png" })
      }
    } catch {
      /* continue with remaining images */
    }
  }
  return uploaded
}

export async function runGeminiWeb2Api(
  cdp: CdpClient,
  prompt: string,
  model: WebModelSpec,
  effort: WebEffortLevel = "default",
  callbacks?: Web2ApiStreamCallbacks,
  keepContext = false,
  images: readonly WebImageAttachment[] = [],
): Promise<Web2ApiCompletionResult> {
  await cdp.ensureBinding(PUSH_BINDING_NAME)
  const uploadedImages = await uploadImagesToGemini(images)
  const runId = `gemini_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  const payloadJson = JSON.stringify({
    runId,
    prompt,
    remoteModel: model.remoteModel,
    planTier: model.planTier || "free",
    effort,
    keepContext,
    uploadedImages,
  })

  await cdp.evalValue(
    `(() => {
      const cfg = ${payloadJson};
      const st = { id: cfg.runId, text: "", reasoning: "", done: false, limitReached: false, planRequired: false, error: null };
      window.__gbStream = st;
      const push = (patch) => {
        try {
          if (typeof window.${PUSH_BINDING_NAME} === "function") {
            window.${PUSH_BINDING_NAME}(JSON.stringify({ id: cfg.runId, ...patch }));
          }
        } catch {}
      };
      const finish = (extra = {}) => {
        Object.assign(st, extra, { done: true });
        push({ ...extra, done: true });
      };

      const buildGeminiModelHeaders = (modelId, capTail, modelNum) => ({
        "x-goog-ext-525001261-jspb": '[1,null,null,null,"' + modelId + '",null,null,0,[4,5,6,8],null,null,' + capTail + ', null,null,' + modelNum + ']',
        "x-goog-ext-73010989-jspb": "[0]",
        "x-goog-ext-73010990-jspb": "[0,0,0]",
      });

      const resolveModelHeaders = (isPaidAccount) => {
        const eff = cfg.effort || "default";
        const m = String(cfg.remoteModel || "");
        // Fast / Low effort always prefers Gemini Flash for blazing speed!
        if (eff === "fast" || (eff === "low" && m === "gemini-2.5-flash")) {
          return isPaidAccount
            ? buildGeminiModelHeaders("56fdd199312815e2", 2, 1)
            : buildGeminiModelHeaders("fbb127bbb056c959", 1, 1);
        }
        if (m === "gemini-2.5-flash" && eff === "default") {
          return isPaidAccount
            ? buildGeminiModelHeaders("56fdd199312815e2", 2, 1)
            : buildGeminiModelHeaders("fbb127bbb056c959", 1, 1);
        }
        // High / Ultra Max or Pro/Thinking models use Pro/Advanced headers
        if (isPaidAccount) {
          return buildGeminiModelHeaders("e6fa609c3fa255c0", 2, 3);
        }
        return buildGeminiModelHeaders("9d8ca3786ebdfbea", 1, 3);
      };

      (async () => {
        try {
          if (!cfg.keepContext) {
            window.__gbGeminiConv = null;
          }
          const conv = Array.isArray(window.__gbGeminiConv) ? window.__gbGeminiConv : ["", "", ""];
          const wiz = window.WIZ_global_data || {};
          const at = wiz.SNlM0e || "";
          const bl = wiz.cfb2h || "boq_assistant-bard-web-server_20250601.00_p0";
          const fsid = wiz.FdrFJe || "";

          // Detect whether account has Gemini Advanced/AI Pro/Ultra once per tab (cached)
          if (typeof window.__gbGeminiIsPaid !== "boolean") {
            const bodyTxt = (document.body?.innerText || "").slice(0, 4000).toLowerCase();
            const hasProBadge =
              !!document.querySelector('[aria-label*="Ultra"], [aria-label*="Advanced"], [aria-label*="AI Pro"]') ||
              /gemini\s+(?:advanced|ultra|pro\s+plan)/i.test(bodyTxt);
            const hasUpgradeBtn =
              /upgrade\s+to\s+google\s+ai|fazer\s+upgrade|upgrade\s+to\s+gemini/i.test(bodyTxt);
            window.__gbGeminiIsPaid = hasProBadge && !hasUpgradeBtn;
          }

          // Strict plan check for Ultra-only Deep Think on confirmed Free accounts
          if (!window.__gbGeminiIsPaid && cfg.planTier === "ultra") {
            finish({ planRequired: true, error: "WEB_PLAN_REQUIRED: Gemini Deep Think / Ultra exige Google AI Ultra." });
            return;
          }

          if (at) {
            const reqId = Math.floor(100000 + Math.random() * 899999);
            const imgSlot =
              Array.isArray(cfg.uploadedImages) && cfg.uploadedImages.length > 0
                ? cfg.uploadedImages.map((im) => [[im.path, 1], im.filename])
                : null;
            const inner = JSON.stringify([
              [cfg.prompt, 0, null, imgSlot, null, null, 0],
              ["pt-BR"],
              [conv[0] || "", conv[1] || "", conv[2] || "", null, null, null, null, null, null, ""],
            ]);
            const outer = JSON.stringify([null, inner]);
            const body = new URLSearchParams({ "f.req": outer, at }).toString();
            const url = "/_/BardChatUi/data/assistant.lamda.BardFrontendService/StreamGenerate?bl=" +
              encodeURIComponent(bl) +
              (fsid ? "&f.sid=" + encodeURIComponent(fsid) : "") +
              "&hl=pt-BR&_reqid=" + reqId + "&rt=c";

            const doGenerate = async (extraHeaders) =>
              await fetch(url, {
                method: "POST",
                credentials: "include",
                headers: {
                  "content-type": "application/x-www-form-urlencoded;charset=UTF-8",
                  "x-same-domain": "1",
                  ...extraHeaders,
                },
                body,
              });

            const modelHeaders = resolveModelHeaders(Boolean(window.__gbGeminiIsPaid));
            let resp = await doGenerate(modelHeaders);

            if (resp.status === 429 || resp.status === 413) {
              finish({ limitReached: true, accountLimit: resp.status === 429, retryAfter: resp.headers.get("retry-after"), error: "WEB_LIMIT_REACHED: HTTP " + resp.status + " no Gemini." });
              return;
            }
            if (resp.status === 403) {
              finish({ planRequired: true, error: "WEB_PLAN_REQUIRED: HTTP 403 no Gemini." });
              return;
            }

            const consumeStream = async (responseObj) => {
              let bestText = "";
              let bestReasoning = "";
              let nextCid = conv[0] || "";
              let nextRid = conv[1] || "";
              let nextRcid = conv[2] || "";
              let serverErrCode = 0;

              const processLine = (line) => {
                const trimmed = line.trim();
                if (!trimmed.startsWith("[")) return;
                try {
                  const outerArr = JSON.parse(trimmed);
                  if (!Array.isArray(outerArr)) return;
                  for (const item of outerArr) {
                    if (!Array.isArray(item) || item[0] !== "wrb.fr") continue;
                    // Check Google RPC error code (e.g. 1052 = invalid model header / tier locked, 1037 = limit)
                    const errCode = item?.[5]?.[2]?.[0]?.[1]?.[0];
                    if (typeof errCode === "number" && errCode > 0) {
                      serverErrCode = errCode;
                    }
                    if (typeof item[2] !== "string") continue;
                    const innerArr = JSON.parse(item[2]);
                    if (Array.isArray(innerArr?.[1])) {
                      if (typeof innerArr[1][0] === "string" && innerArr[1][0]) nextCid = innerArr[1][0];
                      if (typeof innerArr[1][1] === "string" && innerArr[1][1]) nextRid = innerArr[1][1];
                    }
                    const candidates = innerArr?.[4];
                    if (Array.isArray(candidates) && candidates.length > 0) {
                      const first = candidates[0];
                      if (typeof first?.[0] === "string" && first[0]) nextRcid = first[0];
                      const thought = first?.[37]?.[0]?.[0];
                      if (typeof thought === "string" && thought.length > bestReasoning.length) {
                        const rDelta = thought.slice(bestReasoning.length);
                        bestReasoning = thought;
                        st.reasoning = bestReasoning;
                        if (rDelta) push({ r: rDelta });
                      }
                      const parts = first?.[1];
                      if (Array.isArray(parts) && typeof parts[0] === "string" && parts[0].length > bestText.length) {
                        const tDelta = parts[0].slice(bestText.length);
                        bestText = parts[0];
                        st.text = bestText;
                        if (tDelta) push({ t: tDelta });
                      }
                    }
                  }
                } catch {}
              };

              if (responseObj.body) {
                const reader = responseObj.body.getReader();
                const dec = new TextDecoder();
                let buf = "";
                while (true) {
                  const { done, value } = await reader.read();
                  if (done) break;
                  buf += dec.decode(value, { stream: true });
                  const lines = buf.split("\\n");
                  buf = lines.pop() || "";
                  for (const l of lines) processLine(l);
                }
                if (buf.trim()) processLine(buf);
              }
              return { bestText, bestReasoning, nextCid, nextRid, nextRcid, serverErrCode };
            };

            if (resp.ok) {
              let out = await consumeStream(resp);
              // Error 1052/1050: if paid tier model was requested on a Free account, throw WebPlanRequiredError;
              // for free models where Google rotated a hex ID, retry once without explicit header.
              if (!out.bestText.trim() && (out.serverErrCode === 1052 || out.serverErrCode === 1050)) {
                if (cfg.planTier === "paid" || cfg.planTier === "ultra") {
                  finish({ planRequired: true, error: "WEB_PLAN_REQUIRED: Modelo Gemini não liberado no plano atual (código " + out.serverErrCode + ")." });
                  return;
                }
                const retryResp = await doGenerate({});
                if (retryResp.ok) out = await consumeStream(retryResp);
              }
              if (!out.bestText.trim() && out.serverErrCode === 1037) {
                finish({ limitReached: true, error: "WEB_LIMIT_REACHED: Limite de uso do Gemini atingido (1037)." });
                return;
              }
              if (out.nextCid) {
                window.__gbGeminiConv = [out.nextCid, out.nextRid, out.nextRcid];
              }
              if (out.bestText.trim()) {
                finish();
                return;
              }
            }
          }

          finish({ error: "Sessão do Gemini não respondeu via StreamGenerate. Reconecte em Configurações → Web Models." });
        } catch (e) {
          finish({ error: String(e?.message || e) });
        }
      })();
      return true;
    })()`,
    8_000,
  )

  return await awaitLivePageStream(cdp, runId, "Gemini", model.name, callbacks, 220_000)
}

/**
 * Grok Web2API (adapted & upgraded from chenyme/grok2api):
 * - Direct NDJSON streaming via `__gbPush`
 * - Real native Think (`isReasoning`) & Deeper (`deepsearchPreset`) levels mapped to effort bar
 * - Detects SuperGrok / Premium+ plan locks (`WebPlanRequiredError`) vs 429 (`WebLimitError`)
 */
export async function runGrokWeb2Api(
  cdp: CdpClient,
  prompt: string,
  model: WebModelSpec,
  effort: WebEffortLevel = "default",
  callbacks?: Web2ApiStreamCallbacks,
  keepContext = false,
  images: readonly WebImageAttachment[] = [],
): Promise<Web2ApiCompletionResult> {
  await cdp.ensureBinding(PUSH_BINDING_NAME)
  const runId = `grok_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  const isReasoning =
    effort === "fast" || effort === "low"
      ? false
      : effort === "high" || effort === "ultra_max"
        ? true
        : Boolean(model.reasoning)
  const deepsearchPreset = effort === "ultra_max" ? "deeper" : ""

  // Map each Grok model + effort tier to Grok's current 2026 `modelMode` protocol
  // (retired bare `modelName: "grok-3"` returns "Invalid request. Please update your client" / modelNotAvailable!)
  let primaryModelMode = "MODEL_MODE_FAST"
  let primaryModelName: string | undefined = undefined
  if (model.id === "grok/grok-4-heavy") {
    primaryModelMode = "MODEL_MODE_HEAVY"
  } else if (model.id === "grok/grok-4") {
    primaryModelMode = "MODEL_MODE_GROK_420"
    primaryModelName = "grok-420"
  } else if (model.id === "grok/grok-3-thinking") {
    primaryModelMode = effort === "fast" || effort === "low" ? "MODEL_MODE_FAST" : "MODEL_MODE_GROK_4_1_THINKING"
  } else {
    primaryModelMode = effort === "ultra_max" ? "MODEL_MODE_GROK_4_1_THINKING" : "MODEL_MODE_FAST"
  }

  const payloadJson = JSON.stringify({
    runId,
    prompt,
    modelId: model.id,
    modelMode: primaryModelMode,
    modelName: primaryModelName,
    planTier: model.planTier || "free",
    isReasoning,
    deepsearchPreset,
    keepContext,
    images,
  })

  await cdp.evalValue(
    `(() => {
      const cfg = ${payloadJson};
      const st = { id: cfg.runId, text: "", reasoning: "", done: false, limitReached: false, planRequired: false, error: null };
      window.__gbStream = st;
      const push = (patch) => {
        try {
          if (typeof window.${PUSH_BINDING_NAME} === "function") {
            window.${PUSH_BINDING_NAME}(JSON.stringify({ id: cfg.runId, ...patch }));
          }
        } catch {}
      };
      const finish = (extra = {}) => {
        if (st.done) return;
        Object.assign(st, extra, { done: true });
        push({ ...extra, done: true });
      };

      (async () => {
        try {
          // Auto-dismiss Grok ToS gate if present
          if (location.pathname.includes("tos-gate")) {
            const gotIt = [...document.querySelectorAll("button")].find((b) =>
              /got it|continue|accept|agree/i.test((b.innerText || "").trim())
            );
            if (gotIt) {
              gotIt.click();
              await new Promise((r) => setTimeout(r, 700));
            }
          }

          // Upload any attached images natively via POST /rest/app-chat/upload-file -> fileMetadataId
          const uploadedFileIds = [];
          if (Array.isArray(cfg.images) && cfg.images.length > 0) {
            for (const img of cfg.images) {
              try {
                const upRes = await fetch("/rest/app-chat/upload-file", {
                  method: "POST",
                  credentials: "include",
                  headers: {
                    "content-type": "application/json",
                    "x-xai-request-id": crypto.randomUUID(),
                  },
                  body: JSON.stringify({
                    fileName: img.filename || "image.png",
                    fileMimeType: img.mimeType || "image/png",
                    content: img.base64,
                  }),
                });
                if (upRes.ok) {
                  const upJson = await upRes.json().catch(() => null);
                  const fid = upJson?.fileMetadataId || upJson?.fileId || "";
                  if (fid) uploadedFileIds.push(fid);
                }
              } catch {}
            }
          }

          if (!cfg.keepContext) {
            window.__gbGrokConvId = null;
          }
          const existingConvId = cfg.keepContext && typeof window.__gbGrokConvId === "string" ? window.__gbGrokConvId : "";
          const endpoint = existingConvId
            ? "/rest/app-chat/conversations/" + encodeURIComponent(existingConvId) + "/responses"
            : "/rest/app-chat/conversations/new";

          const sendGrokRequest = async (mode, explicitName, reasoningFlag) => {
            const reqBody = {
              temporary: false,
              modelMode: mode,
              ...(explicitName ? { modelName: explicitName } : {}),
              message: cfg.prompt,
              fileAttachments: uploadedFileIds,
              imageAttachments: [],
              disableSearch: true,
              enableImageGeneration: false,
              returnImageBytes: false,
              enableImageStreaming: false,
              imageGenerationCount: 0,
              forceConcise: false,
              toolOverrides: {},
              enableSideBySide: false,
              sendFinalMetadata: true,
              isReasoning: !!reasoningFlag,
              ...(cfg.deepsearchPreset ? { deepsearchPreset: cfg.deepsearchPreset } : {}),
              disableMemory: true,
              disableArtifact: true,
              disableArtifactDiff: true,
            };
            return await fetch(endpoint, {
              method: "POST",
              credentials: "include",
              headers: {
                "content-type": "application/json",
                accept: "*/*",
                "x-xai-request-id": crypto.randomUUID(),
              },
              body: JSON.stringify(reqBody),
            });
          };

          let directRes = await sendGrokRequest(cfg.modelMode || "MODEL_MODE_FAST", cfg.modelName, cfg.isReasoning);

          // If a FREE Grok model (grok-3 / grok-3-thinking) hits 429/403 on its primary bucket
          // (e.g. grok-3's tiny 5/day bucket or thinking peak load), automatically cascade through
          // MODEL_MODE_FAST -> MODEL_MODE_BUILD ("build" has its own 10 queries / 2h free bucket!).
          const isFreeSpec = cfg.planTier === "free";
          if (
            isFreeSpec &&
            cfg.modelMode !== "MODEL_MODE_FAST" &&
            directRes.status === 400
          ) {
            directRes = await sendGrokRequest("MODEL_MODE_FAST", undefined, cfg.isReasoning);
          }
          if (
            isFreeSpec &&
            (directRes.status === 429 || directRes.status === 403 || directRes.status === 400)
          ) {
            directRes = await sendGrokRequest("MODEL_MODE_BUILD", "build", cfg.isReasoning);
          }

          if (directRes.status === 429 || directRes.status === 413) {
            const errTxt = (await directRes.text().catch(() => "")).slice(0, 400);
            if (!isFreeSpec && /upgrade plan|supergrok/i.test(errTxt)) {
              finish({ planRequired: true, error: "WEB_PLAN_REQUIRED: " + errTxt });
              return;
            }
            window.__gbGrokConvId = null;
            if (existingConvId) {
              finish({ limitReached: true, accountLimit: directRes.status === 429, retryAfter: directRes.headers.get("retry-after"), error: "WEB_LIMIT_REACHED: HTTP " + directRes.status + " no Grok." });
            } else {
              finish({ limitReached: true, accountLimit: directRes.status === 429, retryAfter: directRes.headers.get("retry-after"), error: "WEB_LIMIT_REACHED: HTTP " + directRes.status + " no Grok." });
            }
            return;
          }
          if (directRes.status === 403 || directRes.status === 402) {
            const errTxt = (await directRes.text().catch(() => "")).slice(0, 400);
            finish({ planRequired: true, error: "WEB_PLAN_REQUIRED: " + errTxt });
            return;
          }

          const consumeStream = async (res) => {
            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let buf = "";
            let fullFinal = "";
            let streamErrMsg = "";
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buf += decoder.decode(value, { stream: true });
              const lines = buf.split("\\n");
              buf = lines.pop() || "";
              for (const line of lines) {
                const s = line.trim();
                if (!s) continue;
                try {
                  const obj = JSON.parse(s);
                  if (obj?.error) {
                    const em = typeof obj.error === "string" ? obj.error : (obj.error?.message || JSON.stringify(obj.error));
                    streamErrMsg = em;
                  }
                  const convId = obj?.result?.conversation?.conversationId || obj?.conversation?.conversationId;
                  if (typeof convId === "string" && convId) {
                    window.__gbGrokConvId = convId;
                  }
                  const resp = obj?.result?.response || obj?.response || obj;
                  const sErrs = resp?.modelResponse?.streamErrors || resp?.metadata?.stream_errors;
                  if (Array.isArray(sErrs) && sErrs.length > 0) {
                    streamErrMsg = sErrs.map((x) => x?.message || "").filter(Boolean).join("; ") || streamErrMsg;
                  }
                  if (typeof resp?.token === "string" && resp.token) {
                    if (resp.isThinking || resp.messageTag === "header") {
                      if (resp.token !== "Thinking about your request") {
                        st.reasoning += resp.token;
                        push({ r: resp.token });
                      }
                    } else {
                      st.text += resp.token;
                      push({ t: resp.token });
                    }
                  }
                  if (typeof resp?.modelResponse?.message === "string" && resp.modelResponse.message.trim()) {
                    fullFinal = resp.modelResponse.message.trim();
                  }
                  if (typeof resp?.modelResponse?.thinkingTrace === "string" && resp.modelResponse.thinkingTrace.trim()) {
                    st.reasoning = resp.modelResponse.thinkingTrace.trim();
                  }
                } catch {}
              }
            }
            if (fullFinal && fullFinal.length > st.text.length && !/invalid request.*update your client/i.test(fullFinal)) {
              const tail = fullFinal.slice(st.text.length);
              st.text = fullFinal;
              if (tail) push({ t: tail });
            }
            return streamErrMsg;
          };

          if (directRes.ok && directRes.body) {
            let streamErrMsg = await consumeStream(directRes);
            // Guard against Grok replying with "Invalid request. Please update your client." or modelNotAvailable
            if (
              (!st.text.trim() || /invalid request.*update your client/i.test(st.text)) &&
              isFreeSpec &&
              cfg.modelMode !== "MODEL_MODE_FAST"
            ) {
              st.text = "";
              const retryRes = await sendGrokRequest("MODEL_MODE_FAST", undefined, false);
              if (retryRes.ok && retryRes.body) {
                streamErrMsg = await consumeStream(retryRes);
              }
            }
            if (streamErrMsg && (!st.text.trim() || /invalid request.*update your client/i.test(st.text))) {
              if (!isFreeSpec || /supergrok|premium|upgrade|plan|entitled|not found|not available/i.test(streamErrMsg)) {
                finish({ planRequired: true, error: "WEB_PLAN_REQUIRED: " + streamErrMsg });
                return;
              }
              finish({ error: "Erro no Grok: " + streamErrMsg });
              return;
            }
            if (st.text.trim() && !/invalid request.*update your client/i.test(st.text)) {
              finish();
              return;
            }
          } else {
            const errTxt = (await directRes.text().catch(() => "")).slice(0, 400);
            if (/supergrok|premium|upgrade|plan|entitled|not available|not found|invalid.*model/i.test(errTxt)) {
              finish({ planRequired: true, error: "WEB_PLAN_REQUIRED: " + errTxt });
              return;
            }
          }

          if (existingConvId) {
            window.__gbGrokConvId = null;
            finish({ limitReached: true, error: "WEB_LIMIT_REACHED: Conversa anterior do Grok expirou; abrindo novo chat." });
            return;
          }

          finish({ error: "Sessão do Grok expirou ou requer verificação. Reconecte em Configurações → Web Models." });
        } catch (e) {
          finish({ error: String(e?.message || e) });
        }
      })();
      return true;
    })()`,
    8_000,
  )

  return await awaitLivePageStream(cdp, runId, "Grok", model.name, callbacks, 220_000)
}

/**
 * ChatGPT Web2API (upgraded turbo version):
 * - Zero wasted sleeps + instant event-driven `__gbPush` SSE streaming
 * - Patches outgoing `/backend-api/(f/)?conversation` JSON with exact selected `model` slug AND
 *   real native `thinking_effort` (`minimal` / `low` / `medium` / `high`) mapped to Effort Bar!
 * - Pre-flight & runtime plan-lock detection (`WebPlanRequiredError` for GPT-5 Pro / o3 on Free plans)
 */
export async function runChatGptWeb2Api(
  cdp: CdpClient,
  prompt: string,
  model: WebModelSpec,
  effort: WebEffortLevel = "default",
  callbacks?: Web2ApiStreamCallbacks,
  images: readonly WebImageAttachment[] = [],
): Promise<Web2ApiCompletionResult> {
  await cdp.ensureBinding(PUSH_BINDING_NAME)
  const hadImages = images.length > 0
  if (hadImages) {
    // Temporarily unblock image URLs so ChatGPT's signed Blob/CDN upload PUT (*.png/*.jpg/*.webp) is never blocked
    await cdp.send("Network.setBlockedURLs", { urls: [] }).catch(() => undefined)
  }
  try {
    return await runChatGptWeb2ApiInner(cdp, prompt, model, effort, callbacks, images)
  } finally {
    if (hadImages) {
      void cdp.enableLightweightBlocking().catch(() => undefined)
    }
  }
}

async function runChatGptWeb2ApiInner(
  cdp: CdpClient,
  prompt: string,
  model: WebModelSpec,
  effort: WebEffortLevel = "default",
  callbacks?: Web2ApiStreamCallbacks,
  images: readonly WebImageAttachment[] = [],
): Promise<Web2ApiCompletionResult> {
  const runId = `gpt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  const payloadJson = JSON.stringify({
    runId,
    prompt,
    remoteModel: model.remoteModel,
    planTier: model.planTier || "free",
    isReasoningModel: Boolean(model.reasoning),
    effort,
    images,
  })

  await cdp.evalValue(
    `(() => {
      const cfg = ${payloadJson};
      const st = { id: cfg.runId, text: "", reasoning: "", done: false, limitReached: false, planRequired: false, error: null };
      window.__gbStream = st;
      const push = (patch) => {
        try {
          if (typeof window.${PUSH_BINDING_NAME} === "function") {
            window.${PUSH_BINDING_NAME}(JSON.stringify({ id: cfg.runId, ...patch }));
          }
        } catch {}
      };
      const finish = (extra = {}) => {
        if (st.done) return;
        Object.assign(st, extra, { done: true });
        push({ ...extra, done: true });
      };

      (async () => {
        const origFetch = window.fetch.bind(window);
        try {
          // Cache account's entitled ChatGPT model slugs ONCE per warm tab (fast pre-flight plan check!)
          if (!Array.isArray(window.__gbGptAllowedSlugs)) {
            try {
              const sessRes = await origFetch("/api/auth/session", { credentials: "include" });
              const sessData = sessRes.ok ? await sessRes.json().catch(() => null) : null;
              const accessToken = sessData?.accessToken || "";
              const mHeaders = accessToken ? { authorization: "Bearer " + accessToken } : {};
              const modRes = await origFetch("/backend-api/models", { credentials: "include", headers: mHeaders });
              if (modRes.ok) {
                const modData = await modRes.json().catch(() => null);
                if (Array.isArray(modData?.models)) {
                  window.__gbGptAllowedSlugs = modData.models
                    .map((m) => String(m?.slug || "").toLowerCase())
                    .filter(Boolean);
                }
              }
            } catch {}
          }

          // Pre-flight plan check when user explicitly picks a paid/ultra model (e.g. gpt-5-pro, o3, o4-mini-high)
          if (
            Array.isArray(window.__gbGptAllowedSlugs) &&
            window.__gbGptAllowedSlugs.length > 0 &&
            (cfg.planTier === "paid" || cfg.planTier === "ultra") &&
            cfg.remoteModel &&
            cfg.remoteModel !== "auto"
          ) {
            const wanted = String(cfg.remoteModel).toLowerCase();
            const allowed = window.__gbGptAllowedSlugs;
            const hasExactOrFamily = allowed.some((slug) =>
              slug === wanted ||
              slug.startsWith(wanted + "-") ||
              (wanted === "gpt-5-thinking" && /gpt-6-t|gpt-5.*think|gpt-5-6-t|thinking/i.test(slug)) ||
              (wanted === "gpt-5-pro" && /gpt-5.*pro|pro/i.test(slug)) ||
              (wanted === "o3" && (slug === "o3" || slug.startsWith("o3-"))) ||
              (wanted === "o4-mini-high" && slug.includes("o4-mini"))
            );
            if (!hasExactOrFamily) {
              finish({ planRequired: true, error: "WEB_PLAN_REQUIRED: Modelo " + cfg.remoteModel + " não está disponível no plano atual do ChatGPT." });
              return;
            }
          }

          const checkLimitBanner = () => {
            const bodyLow = (document.body?.innerText || "").slice(-3000).toLowerCase();
            return (
              bodyLow.includes("you've reached your") ||
              bodyLow.includes("you've hit the free plan limit") ||
              bodyLow.includes("hit the free plan limit") ||
              bodyLow.includes("reached the maximum length") ||
              bodyLow.includes("start a new chat") ||
              bodyLow.includes("conversation is too long") ||
              bodyLow.includes("free plan limit") ||
              bodyLow.includes("atingiu o limite") ||
              bodyLow.includes("limite de mensagens") ||
              bodyLow.includes("inicie uma nova conversa")
            );
          };

          if (location.pathname !== "/" && checkLimitBanner()) {
            finish({ limitReached: true, error: "WEB_LIMIT_REACHED: Limite do plano free / conversa atingido no ChatGPT." });
            return;
          }

          const openDialog = document.querySelector('[role="dialog"]');
          if (openDialog) {
            const closeBtn = openDialog.querySelector('button[aria-label*="Close"], button[aria-label*="Fechar"], button[data-testid="close-button"]');
            if (closeBtn) closeBtn.click();
          }

          const findComposer = () => {
            const candidates = [
              '#prompt-textarea',
              'div[contenteditable="true"][id="prompt-textarea"]',
              'div[contenteditable="true"].ProseMirror',
              'div[contenteditable="true"][role="textbox"]',
              'textarea[data-id="root"]',
              'textarea',
            ];
            for (const sel of candidates) {
              const el = document.querySelector(sel);
              if (el) {
                const r = el.getBoundingClientRect();
                if (r.width > 40 && r.height > 10) return el;
              }
            }
            return null;
          };

          let box = findComposer();
          const mountDeadline = Date.now() + 9000;
          let triedNewChat = false;
          while (!box && Date.now() < mountDeadline) {
            if (!triedNewChat && Date.now() > mountDeadline - 5500) {
              triedNewChat = true;
              const newChat = document.querySelector('a[data-testid="create-new-chat-button"], button[data-testid="create-new-chat-button"], a[href="/"]');
              if (newChat) newChat.click();
            }
            await new Promise((r) => setTimeout(r, 60));
            box = findComposer();
          }

          if (!box) {
            finish({ error: "Composer do ChatGPT não carregou. Reconecte em Configurações → Web Models." });
            return;
          }

          const getAssistantNodes = () => {
            const rb = document.querySelectorAll('[data-response-body]');
            if (rb.length > 0) return rb;
            const legacy = document.querySelectorAll('[data-message-author-role="assistant"]');
            if (legacy.length > 0) return legacy;
            return document.querySelectorAll('[data-markdown-text-style="assistant-message"]');
          };
          const initialNodes = getAssistantNodes();
          const beforeCount = initialNodes.length;
          const beforeLastText =
            beforeCount > 0 ? (initialNodes[beforeCount - 1]?.innerText || "").trim() : "";
          let sseStarted = false;
          let streamDone = false;
          let currentPath = "";
          let currentRole = "assistant";
          let currentRecipient = "all";
          let currentContentType = "text";

          window.fetch = async (...args) => {
            const url = typeof args[0] === "string" ? args[0] : (args[0]?.url || "");
            const pathname = (() => {
              try {
                return new URL(url, location.origin).pathname;
              } catch {
                return String(url).split("?")[0];
              }
            })();
            const isConvEndpoint = pathname === "/backend-api/f/conversation" || pathname === "/backend-api/conversation";

            // Patch outgoing conversation payload ONLY with valid schema fields (model, and thinking_effort
            // only if already present in ChatGPT's payload) — never add unknown keys that trigger "Invalid conversation body"!
            if (isConvEndpoint && args[1] && typeof args[1].body === "string") {
              try {
                const reqBody = JSON.parse(args[1].body);
                const eff = cfg.effort || "default";
                const allowed = Array.isArray(window.__gbGptAllowedSlugs) ? window.__gbGptAllowedSlugs : [];
                const pickAllowed = (re) => allowed.find((s) => re.test(s));

                if (cfg.remoteModel && cfg.remoteModel !== "auto") {
                  const wanted = String(cfg.remoteModel).toLowerCase();
                  const matchedSlug =
                    allowed.find((s) => s === wanted) ||
                    allowed.find((s) => s.startsWith(wanted)) ||
                    (wanted === "gpt-5-instant" && pickAllowed(/gpt-6-mini|gpt-5.*instant|gpt-5-6-mini/i)) ||
                    (wanted === "gpt-5-thinking" && pickAllowed(/gpt-6-t-mini|gpt-5.*think|gpt-5-6-t-mini/i)) ||
                    (wanted === "gpt-4o" && (pickAllowed(/^gpt-4o/i) || pickAllowed(/^gpt-6$/i) || "auto")) ||
                    cfg.remoteModel;
                  reqBody.model = matchedSlug;
                } else if (eff === "fast" || eff === "low") {
                  const fastSlug = pickAllowed(/gpt-6-mini|gpt-5.*instant|gpt-5-6-mini/i);
                  if (fastSlug) reqBody.model = fastSlug;
                } else if (eff === "high" || eff === "ultra_max") {
                  const thinkSlug = pickAllowed(/gpt-6-t-mini|gpt-5.*think|gpt-5-6-t-mini|^o3$|^o4-mini/i);
                  if (thinkSlug) reqBody.model = thinkSlug;
                }

                // Only adjust thinking_effort when ChatGPT's own SPA included it (never invent unknown top-level keys)
                if ("thinking_effort" in reqBody) {
                  if (eff === "fast" || eff === "low") reqBody.thinking_effort = "low";
                  else if (eff === "high" || eff === "ultra_max") reqBody.thinking_effort = "high";
                }

                args[1] = { ...args[1], body: JSON.stringify(reqBody) };
              } catch {}
            }

            const r = await origFetch(...args);
            if (isConvEndpoint) {
              if (r.status === 429 || r.status === 413) {
                streamDone = true;
                finish({ limitReached: true, accountLimit: r.status === 429, retryAfter: r.headers.get("retry-after"), error: "WEB_LIMIT_REACHED: HTTP " + r.status + " no ChatGPT." });
                return r;
              }
              if (r.status === 403 || r.status === 402 || r.status === 404 || r.status === 400 || r.status === 422) {
                const errText = (await r.clone().text().catch(() => "")).slice(0, 400);
                streamDone = true;
                if (/model|plan|plus|pro|upgrade|entitled|not_available|invalid_model|cap_exceeded/i.test(errText)) {
                  finish({ planRequired: true, error: "WEB_PLAN_REQUIRED: " + errText });
                } else {
                  finish({ error: "ChatGPT retornou HTTP " + r.status + ": " + errText });
                }
                return r;
              }
              sseStarted = true;
              const clone = r.clone();
              (async () => {
                try {
                  const reader = clone.body?.getReader();
                  if (!reader) { streamDone = true; return; }
                  const dec = new TextDecoder();
                  let buf = "";
                  let sawDone = false;
                  while (!sawDone) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    buf += dec.decode(value, { stream: true });
                    const lines = buf.split("\\n");
                    buf = lines.pop() || "";
                    for (const line of lines) {
                      const s = line.trim();
                      if (!s.startsWith("data:")) continue;
                      const data = s.slice(5).trim();
                      if (!data || data === "[DONE]") {
                        if (data === "[DONE]") {
                          streamDone = true;
                          sawDone = true;
                          break;
                        }
                        continue;
                      }
                      try {
                        const j = JSON.parse(data);
                        if (j?.error) {
                          const errStr = typeof j.error === "string" ? j.error : (j.error?.message || JSON.stringify(j.error));
                          if (/model_not_available|requires_plus|requires_pro|upgrade to pro|not available on your plan|entitled/i.test(errStr)) {
                            finish({ planRequired: true, error: "WEB_PLAN_REQUIRED: " + errStr });
                            return;
                          }
                          if (/limit|too long|maximum length|too many|rate|new chat/i.test(errStr)) {
                            finish({ limitReached: true, error: "WEB_LIMIT_REACHED: " + errStr });
                            return;
                          }
                        }
                        const msg = j?.message || j?.v?.message;
                        if (msg) {
                          currentRole = msg?.author?.role || "assistant";
                          currentRecipient = typeof msg?.recipient === "string" ? msg.recipient : "all";
                          currentContentType = msg?.content?.content_type || "text";
                          currentPath = "";
                          if (currentRole === "assistant") {
                            if (currentContentType === "thoughts" && Array.isArray(msg?.content?.thoughts)) {
                              const joinedTh = msg.content.thoughts
                                .map((th) => [th?.summary, th?.content].filter(Boolean).join(": "))
                                .filter(Boolean)
                                .join("\\n");
                              if (joinedTh.length > st.reasoning.length) {
                                const rd = joinedTh.slice(st.reasoning.length);
                                st.reasoning = joinedTh;
                                push({ r: rd });
                              }
                            }
                            const parts = msg?.content?.parts;
                            if (Array.isArray(parts)) {
                              const joined = parts.filter((p) => typeof p === "string").join("");
                              if (currentContentType === "thoughts") {
                                if (joined.length > st.reasoning.length) {
                                  const rd = joined.slice(st.reasoning.length);
                                  st.reasoning = joined;
                                  push({ r: rd });
                                }
                              } else if (currentRecipient === "all" && currentContentType === "text") {
                                if (joined.length > st.text.length) {
                                  const td = joined.slice(st.text.length);
                                  st.text = joined;
                                  push({ t: td });
                                }
                              }
                            }
                          }
                        }
                        if (typeof j?.p === "string" && (j.p.includes("/content/parts") || j.p.includes("/content/thoughts") || j.p.includes("/message/content"))) {
                          currentPath = j.p;
                        }
                        const isVisibleAssistantText =
                          currentRole === "assistant" &&
                          currentRecipient === "all" &&
                          currentContentType === "text";
                        const isThoughtStream =
                          currentRole === "assistant" &&
                          currentContentType === "thoughts";

                        if (typeof j?.v === "string" && j.v) {
                          const targetPath = typeof j?.p === "string" ? j.p : currentPath;
                          if (isThoughtStream || targetPath.includes("thoughts")) {
                            st.reasoning += j.v;
                            push({ r: j.v });
                          } else if (
                            isVisibleAssistantText &&
                            (!targetPath || targetPath.includes("/content/parts") || targetPath.includes("/message/content"))
                          ) {
                            st.text += j.v;
                            push({ t: j.v });
                          }
                        } else if (Array.isArray(j?.v)) {
                          for (const patch of j.v) {
                            const pth = typeof patch?.p === "string" ? patch.p : currentPath;
                            // Only let content/thoughts paths update currentPath — NEVER let metadata/status patches
                            // hijack currentPath and drop subsequent bare { v: "..." } text tokens!
                            if (typeof patch?.p === "string" && (patch.p.includes("/content/parts") || patch.p.includes("/content/thoughts"))) {
                              currentPath = patch.p;
                            }
                            if ((patch?.o === "append" || patch?.o === "replace" || patch?.o === "add") && pth.includes("thoughts") && Array.isArray(patch?.v)) {
                              const thTxt = patch.v
                                .map((th) => (typeof th === "string" ? th : [th?.summary, th?.content].filter(Boolean).join(": ")))
                                .filter(Boolean)
                                .join("\\n");
                              if (thTxt) {
                                const delta = (st.reasoning ? "\\n" : "") + thTxt;
                                st.reasoning += delta;
                                push({ r: delta });
                              }
                            } else if ((patch?.o === "append" || patch?.o === "replace") && typeof patch?.v === "string" && patch.v) {
                              if (isThoughtStream || pth.includes("thoughts")) {
                                if (patch.o === "replace" && patch.v.length > st.reasoning.length) {
                                  const rd = patch.v.slice(st.reasoning.length);
                                  st.reasoning = patch.v;
                                  push({ r: rd });
                                } else if (patch.o === "append") {
                                  st.reasoning += patch.v;
                                  push({ r: patch.v });
                                }
                              } else if (isVisibleAssistantText && pth.includes("/content/parts")) {
                                if (patch.o === "replace" && patch.v.length > st.text.length) {
                                  const td = patch.v.slice(st.text.length);
                                  st.text = patch.v;
                                  push({ t: td });
                                } else if (patch.o === "append") {
                                  st.text += patch.v;
                                  push({ t: patch.v });
                                }
                              }
                            }
                          }
                        }
                      } catch {}
                    }
                  }
                } finally {
                  streamDone = true;
                  if (st.text.trim()) {
                    finish();
                  }
                }
              })();
            }
            return r;
          };

          // Attach any images natively via ChatGPT's form <input type="file" multiple> (verified on ChatGPT 2026)
          const hasImages = Array.isArray(cfg.images) && cfg.images.length > 0;
          box.focus();
          if (hasImages) {
            try {
              const dtFiles = new DataTransfer();
              for (const img of cfg.images) {
                const rawBin = atob(img.base64);
                const bytes = new Uint8Array(rawBin.length);
                for (let i = 0; i < rawBin.length; i++) bytes[i] = rawBin.charCodeAt(i);
                const file = new File([bytes], img.filename || "image.png", { type: img.mimeType || "image/png" });
                dtFiles.items.add(file);
              }
              if (dtFiles.files.length > 0) {
                const formInputs = [...document.querySelectorAll('form input[type="file"]')];
                const targetInput =
                  formInputs.find((i) => i.multiple && (i.accept === "" || /image/i.test(i.accept))) ||
                  formInputs.find((i) => i.multiple) ||
                  formInputs[0] ||
                  document.querySelector('input[type="file"]');
                if (targetInput) {
                  Object.defineProperty(targetInput, "files", { value: dtFiles.files, configurable: true });
                  targetInput.dispatchEvent(new Event("change", { bubbles: true }));
                } else {
                  box.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: dtFiles }));
                }
                // Wait for attachment chip ("Remove <filename>") + ChatGPT's background file upload to settle
                const chipDeadline = Date.now() + 6000;
                while (Date.now() < chipDeadline) {
                  const hasChip = document.querySelector('button[aria-label^="Remove "], button[aria-label*="Remover"], [data-testid*="attachment"], form img');
                  if (hasChip) break;
                  await new Promise((r) => setTimeout(r, 120));
                }
                await new Promise((r) => setTimeout(r, 1400));
                const upDeadline = Date.now() + 8000;
                while (Date.now() < upDeadline) {
                  const uploading = document.querySelector('[aria-label*="Uploading"], [aria-label*="Enviando"], [data-testid="upload-spinner"]');
                  if (!uploading) break;
                  await new Promise((r) => setTimeout(r, 150));
                }
              }
            } catch {}
          }

          // Turbo prompt insertion (single fast pass, 15ms check)
          box.focus();
          if (box.tagName === "TEXTAREA") {
            const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")?.set;
            setter?.call(box, cfg.prompt);
            box.dispatchEvent(new Event("input", { bubbles: true }));
          } else {
            try {
              const sel = window.getSelection();
              const range = document.createRange();
              range.selectNodeContents(box);
              sel?.removeAllRanges();
              sel?.addRange(range);
              const dt = new DataTransfer();
              dt.setData("text/plain", String(cfg.prompt));
              box.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: dt }));
            } catch {}

            await new Promise((r) => setTimeout(r, 15));
            const currentLen = (box.innerText || box.textContent || "").trim().length;
            if (currentLen < Math.min(20, String(cfg.prompt).trim().length)) {
              try {
                document.execCommand("selectAll", false);
                document.execCommand("insertText", false, String(cfg.prompt));
              } catch {}
              await new Promise((r) => setTimeout(r, 15));
              if ((box.innerText || box.textContent || "").trim().length < Math.min(20, String(cfg.prompt).trim().length)) {
                box.innerHTML = "";
                for (const line of String(cfg.prompt).split("\\n")) {
                  const p = document.createElement("p");
                  p.textContent = line || "\\u200B";
                  box.appendChild(p);
                }
                box.dispatchEvent(new InputEvent("input", { bubbles: true, data: cfg.prompt }));
              }
            }
          }

          // Click Send immediately (25ms ticks; when images are attached, retry Send if upload was still settling)
          const findSendBtn = () =>
            document.querySelector('button[data-testid="send-button"], button[aria-label="Send"], button[aria-label*="Send prompt"], button[aria-label*="Send"], button[aria-label*="Enviar"]');
          let clickedSend = false;
          const sendDeadline = Date.now() + (hasImages ? 10000 : 3000);
          while (Date.now() < sendDeadline) {
            const sendBtn = findSendBtn();
            if (sendBtn && !sendBtn.disabled && sendBtn.getAttribute("aria-disabled") !== "true") {
              sendBtn.click();
              clickedSend = true;
              if (!hasImages) break;
              // With attached images, confirm SSE actually started within 1200ms; if not, retry click once upload completes!
              const ackDeadline = Date.now() + 1200;
              while (!sseStarted && Date.now() < ackDeadline) {
                await new Promise((r) => setTimeout(r, 80));
              }
              if (sseStarted) break;
            }
            await new Promise((r) => setTimeout(r, hasImages ? 250 : 25));
          }
          if (!clickedSend) {
            box.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, bubbles: true, cancelable: true }));
          }

          let lastDomText = "";
          let stableDomTicks = 0;
          let streamDoneTicks = 0;
          const deadline = Date.now() + 210000;
          while (!st.done && Date.now() < deadline) {
            if (streamDone) {
              if (st.text.trim()) {
                finish();
                return;
              }
              streamDoneTicks++;
              const nodesNow = getAssistantNodes();
              if (nodesNow.length > 0) {
                const latestNode = nodesNow[nodesNow.length - 1];
                const md = latestNode?.querySelector(".markdown") || latestNode;
                const domTxt = (md?.innerText || "").trim();
                const isNewAssistantTurn = nodesNow.length > beforeCount || (domTxt && domTxt !== beforeLastText);
                if (isNewAssistantTurn && domTxt) {
                  st.text = domTxt;
                  push({ t: domTxt });
                  finish();
                  return;
                }
              }
              if (checkLimitBanner()) {
                finish({ limitReached: true, error: "WEB_LIMIT_REACHED: Limite do plano free / conversa longa atingido no ChatGPT." });
                return;
              }
              if (streamDoneTicks > 25) {
                finish({ error: "ChatGPT encerrou a resposta sem conteúdo visível." });
                return;
              }
            }
            await new Promise((r) => setTimeout(r, sseStarted ? 120 : 80));
            if (sseStarted && !streamDone) continue;
            if (!sseStarted && checkLimitBanner()) {
              finish({ limitReached: true, error: "WEB_LIMIT_REACHED: Limite do plano free / conversa longa atingido no ChatGPT." });
              return;
            }
            const nodes = getAssistantNodes();
            if (nodes.length > beforeCount) {
              const latestNode = nodes[nodes.length - 1];
              const md = latestNode?.querySelector(".markdown") || latestNode;
              const domTxt = (md?.innerText || "").trim();
              if (!sseStarted && domTxt.length > st.text.length) {
                const td = domTxt.slice(st.text.length);
                st.text = domTxt;
                push({ t: td });
              }
              const stopBtn = document.querySelector('button[data-testid="stop-button"], button[aria-label*="Stop"]');
              if (domTxt && domTxt === lastDomText && !stopBtn) {
                stableDomTicks++;
                if (stableDomTicks >= 3) {
                  finish();
                  return;
                }
              } else {
                lastDomText = domTxt;
                stableDomTicks = 0;
              }
            }
          }
          if (!st.done) {
            if (!st.text.trim() && lastDomText.trim()) {
              st.text = lastDomText.trim();
              push({ t: st.text });
            }
            finish(st.text.trim() ? {} : { error: "ChatGPT não respondeu a tempo." });
          }
        } catch (e) {
          finish({ error: String(e?.message || e) });
        } finally {
          window.fetch = origFetch;
        }
      })();
      return true;
    })()`,
    8_000,
  )

  return await awaitLivePageStream(cdp, runId, "ChatGPT", model.name, callbacks, 220_000)
}
