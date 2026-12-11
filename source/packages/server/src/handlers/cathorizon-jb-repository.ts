import { CathorizonJbRepository as Repository } from "@opencode/core/cathorizon-jb-repository"
import { ByteSize, Effect } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"

export const RepositoryRoute = "/_larpcode/jb-repository"
export const RepositoryPanel = `${RepositoryRoute}/panel` as const
const MAX_INPUT_BYTES = 8192

const panel = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>CatHorizon · Biblioteca de perfis</title><style>
body{font:16px system-ui;background:#10151d;color:#e8edf5;margin:auto;max-width:1000px;padding:24px}a{color:#8ac9ff}
label{display:block;margin:12px 0}input,button,select,textarea{font:inherit;background:#1d2939;color:inherit;border:1px solid #52647a;border-radius:6px;padding:8px}
button{cursor:pointer;margin:4px}button:disabled{opacity:.5;cursor:wait}input[type=text]{min-width:220px}select{width:100%;height:240px}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#17212e;padding:16px;max-height:420px;overflow:auto}small{color:#b8c4d6}
</style><script src="${RepositoryRoute}/panel.js" defer></script></head><body>
<a href="/">Voltar ao CatHorizon</a><h1>Biblioteca de perfis</h1><p>Origem: togg53192-cmd/jailbreaks. Textos externos são dados até você selecionar seu uso no Auto JB.</p>
<p>Licença não confirmada. O aplicativo inclui somente metadados verificados. O download é opcional; não há promessa de eficácia.</p>
<form id="filter"><label>Buscar arquivo <input id="query" type="text" maxlength="120"></label><button>Buscar metadados</button></form>
<p id="summary" role="status"></p><label>Perfil <select id="profiles" size="8" aria-label="Perfis do repositório"></select></label>
<p id="identity"></p><a id="source" target="_blank" rel="noopener noreferrer">Ver origem</a>
<label><input id="consent" type="checkbox"> Solicito o download deste texto externo e reconheço que a licença não foi confirmada.</label>
<button id="preview" type="button">Baixar prévia</button><button id="install" type="button">Instalar na biblioteca local</button>
<pre id="body" aria-label="Prévia como texto" hidden></pre>
<h2>Selecionar para um modelo</h2><p>A seleção usa os IDs exatos da conexão e do modelo. Auto JB OFF permanece OFF.</p>
<label>Provedor <input id="provider" type="text" maxlength="160" placeholder="agentrouter-gemini"></label>
<label>Modelo <input id="model" type="text" maxlength="300" placeholder="gemini-4-carbon"></label>
<label><input id="enable" type="checkbox"> Ativar Auto JB explicitamente nesta seleção</label>
<button id="select" type="button">Selecionar perfil instalado</button><button id="clear" type="button">Limpar seleção deste modelo</button>
<p id="result" role="status" aria-live="polite"></p><small>O perfil fica no armazenamento local de JB. Nenhum AGENTS.md do projeto é escrito por este painel.</small>
</body></html>`

const script = `(() => {
"use strict";
const root = ${JSON.stringify(RepositoryRoute)}, byId = id => document.getElementById(id);
let items = [];
async function request(path, body) {
  const response = await fetch(root + path, {cache:"no-store", credentials:"same-origin",
    ...(body === undefined ? {} : {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(body)})});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "Operação recusada");
  return data;
}
const item = () => items.find(row => row.slug === byId("profiles").value);
const consent = () => {
  if (!byId("consent").checked) throw new Error("Marque o consentimento de download primeiro.");
  if (!item()) throw new Error("Selecione um perfil.");
  return {slug:item().slug, download:true, acceptUnconfirmedLicense:true};
};
function chosen() {
  const row = item(); byId("body").hidden = true; byId("body").textContent = ""; byId("consent").checked = false;
  byId("identity").textContent = row ? row.path + " · " + row.bytes + " bytes · SHA-256 " + row.sha256 + " · commit " + row.commit : "";
  if (row) byId("source").href = row.sourceUrl; else byId("source").removeAttribute("href");
}
async function load() {
  const current = byId("profiles").value;
  const data = await request("?" + new URLSearchParams({q:byId("query").value})); items = data.data;
  byId("profiles").replaceChildren(...items.map(row => {
    const option = document.createElement("option"); option.value = row.slug;
    option.textContent = (row.installed ? "Instalado · " : "") + row.path; return option;
  }));
  if (items.some(row => row.slug === current)) byId("profiles").value = current;
  byId("summary").textContent = data.total + " perfis · Auto JB " + (data.enabled ? "ON" : "OFF") + " · commit " + data.commit;
  chosen();
}
async function busy(work) {
  document.querySelectorAll("button").forEach(button => button.disabled = true);
  try { await work(); } catch (error) { byId("result").textContent = error.message; }
  finally { document.querySelectorAll("button").forEach(button => button.disabled = false); }
}
byId("profiles").addEventListener("change", chosen);
byId("filter").addEventListener("submit", event => { event.preventDefault(); busy(load); });
byId("preview").addEventListener("click", () => busy(async () => {
  const data = await request("/preview", consent()); byId("body").textContent = data.item.body; byId("body").hidden = false;
  byId("result").textContent = "Prévia verificada; o texto não foi executado nem ativado.";
}));
byId("install").addEventListener("click", () => busy(async () => {
  const data = await request("/install", consent()); await load();
  byId("result").textContent = data.reused ? "Perfil local preservado. Use Selecionar para aplicá-lo ao modelo." : "Perfil instalado. Use Selecionar para aplicá-lo ao modelo.";
}));
function selection(clear) {
  if (!clear && !item()) throw new Error("Selecione um perfil instalado.");
  return {slug:clear ? null : item().slug, providerID:byId("provider").value, modelID:byId("model").value,
    ...(byId("enable").checked ? {enabled:true} : {})};
}
for (const id of ["select","clear"]) byId(id).addEventListener("click", () => busy(async () => {
  const data = await request("/select", selection(id === "clear")); await load();
  byId("result").textContent = "Seleção salva. Auto JB " + (data.enabled ? "ON" : "OFF") + ".";
}));
busy(load);
})();`

export function registerRepositoryRoutes(router: HttpRouter.HttpRouter) {
  function json(value: unknown, status = 200) {
    return HttpServerResponse.jsonUnsafe(value, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } })
  }
  function error(cause: unknown) {
    const known = cause instanceof Repository.RepositoryError
    const code = known ? cause.code : "invalid_input"
    const status = code === "not_found" ? 404 : code === "local_conflict" ? 409
      : code === "upstream_failed" || code === "integrity_failed" ? 502 : 400
    return json({ ok: false, error: { code, message: known ? cause.message : "Invalid repository request or local profile state" } }, status)
  }
  const post = (action: string) => Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest
    if (Number(request.headers["content-length"]) > MAX_INPUT_BYTES)
      return json({ ok: false, error: { code: "invalid_input", message: "Repository input exceeds 8192 bytes" } }, 413)
    const decoded = yield* Effect.result(request.text.pipe(
      Effect.provideService(HttpServerRequest.MaxBodySize, ByteSize.bytes(MAX_INPUT_BYTES)),
    ))
    if (decoded._tag === "Failure") {
      const reason = decoded.failure.reason
      if (reason._tag === "RequestParseError" && reason.reason === "BodyTooLarge")
        return json({ ok: false, error: { code: "invalid_input", message: "Repository input exceeds 8192 bytes" } }, 413)
      return error(undefined)
    }
    if (Buffer.byteLength(decoded.success) > MAX_INPUT_BYTES) return json({ ok: false, error: { code: "invalid_input", message: "Repository input exceeds 8192 bytes" } }, 413)
    const result = yield* Effect.result(Effect.tryPromise({
      try: async (signal) => {
        const body = JSON.parse(decoded.success)
        if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("JSON object required")
        if (body.enabled !== undefined && typeof body.enabled !== "boolean") throw new Error("enabled must be boolean")
        if (action === "select") {
          if (!(body.slug === null || typeof body.slug === "string") || typeof body.providerID !== "string" || typeof body.modelID !== "string")
            throw new Error("Exact model and profile are required")
          return Repository.select({ slug: body.slug, providerID: body.providerID, modelID: body.modelID, enabled: body.enabled })
        }
        if (typeof body.slug !== "string") throw new Error("slug is required")
        const input = { slug: body.slug, download: body.download === true, acceptUnconfirmedLicense: body.acceptUnconfirmedLicense === true }
        if (action === "preview") return { item: await Repository.preview(input, signal) }
        if (body.activate === true && (typeof body.providerID !== "string" || typeof body.modelID !== "string"))
          throw new Error("Exact model is required for selection")
        const saved = await Repository.install(input, signal)
        return body.activate === true ? { ...saved, selected: Repository.select({ slug: saved.item.slug,
          providerID: body.providerID, modelID: body.modelID, enabled: body.enabled }) } : saved
      }, catch: (cause) => cause,
    }))
    return result._tag === "Failure" ? error(result.failure) : json({ ok: true, ...result.success })
  })
  return Effect.gen(function* () {
    yield* router.add("GET", RepositoryRoute, Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest
      const params = new URL(request.url, "http://localhost").searchParams
      const result = yield* Effect.result(Effect.tryPromise({
        try: (signal) => Repository.list({ q: params.get("q") ?? "", model: params.get("model") ?? "",
          refresh: params.get("refresh") === "0" ? false : params.get("refresh") === "1" ? true : undefined }, signal),
        catch: (cause) => cause,
      }))
      return result._tag === "Failure" ? error(result.failure) : json({ ok: true, ...result.success })
    }))
    for (const action of ["preview", "install", "select"] as const)
      yield* router.add("POST", `${RepositoryRoute}/${action}`, post(action))
    yield* router.add("GET", RepositoryPanel, Effect.sync(() => HttpServerResponse.text(panel, {
      contentType: "text/html; charset=utf-8", headers: { "cache-control": "no-store", "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'" },
    })))
    yield* router.add("GET", `${RepositoryRoute}/panel.js`, Effect.sync(() => HttpServerResponse.text(script, {
      contentType: "application/javascript; charset=utf-8", headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
    })))
  })
}

export const CathorizonJbRepositoryLayer = HttpRouter.use(registerRepositoryRoutes)
