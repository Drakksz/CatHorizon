import { h as component, P as onCleanup, x as effect } from "./solid-DqNkeKnl.js";
import { n as useDialog } from "./dialog-CVhNi0n7.js";
import { i as DialogHeader, n as DialogBody, o as DialogTitle, t as Dialog } from "./dialog-Doyo_TVA.js";
import { localManagementURL, localManagementHeaders } from "./cathorizon-local-management.js";

const MAX_JSON_BYTES = 64 * 1024 * 1024;
const object = value => value && typeof value === `object` && !Array.isArray(value);
const migrationWarnings = Object.freeze({
  external_attachment_bytes_not_copied: `Anexos sem bytes não foram copiados.`,
  empty_attachment_bytes: `Há anexos sem conteúdo; seus bytes não foram copiados.`,
  source_permissions_not_imported: `As permissões da origem não foram importadas.`,
  source_workspace_snapshots_not_imported: `Os snapshots do projeto de origem não foram importados.`,
  source_system_messages_kept_as_history: `As mensagens de sistema da origem foram mantidas somente como histórico.`,
  unfinished_tools_settled_without_execution: `As ferramentas pendentes foram encerradas sem execução.`
});

export function migrationWarningText(warnings) {
  if (!Array.isArray(warnings) || !warnings.length) return ``;
  const known = new Set();
  let unknown = 0;
  for (const code of warnings) {
    if (typeof code === `string` && Object.hasOwn(migrationWarnings, code)) known.add(migrationWarnings[code]);
    else unknown++;
  }
  return ` ${warnings.length} aviso(s) de compatibilidade. ${[...known, ...(unknown ? [`${unknown} aviso(s) adicional(is) de compatibilidade; confira o histórico antes de continuar.`] : [])].join(` `)}`;
}

/** Both settings and project history use the same canonical server/session navigator. */
export function openImportedConversation({ connection, contexts, serverKey, navigator, onError }, result) {
  const server = typeof connection === `function` ? connection() : connection;
  return Promise.resolve().then(async () => {
    const context = server && contexts.serverCtx(serverKey(server));
    if (!context) throw new Error(`imported_session_context_unavailable`);
    const session = await context.sdk.api.session.get({ sessionID: result.sessionID });
    navigator.openProjectSession(server, result.directory, session);
  }).catch(() => onError?.());
}

/** Only transfer metadata enters the preview. Transcript bodies remain in memory. */
function previewText(value, fallback, maximum = 240) {
  if (typeof value !== `string` || !value.trim()) return fallback;
  return value.replace(/[\u0000-\u001f\u007f]/g, ` `)
    .replace(/\b(?:sk|cathorizon|gbr)[-_][A-Za-z0-9_-]{6,}/gi, `[chave ocultada]`)
    .replace(/\b(?:Bearer|Basic)\s+\S+/gi, `[credencial ocultada]`)
    .replace(/(?:api[-_ ]?key|authorization|password|token)\s*[:=]\s*[^\s,;]+/gi, `[credencial ocultada]`)
    .slice(0, maximum);
}

export function readOpenCodeTransfer(document) {
  const transfer = object(document?.data) ? document.data : document;
  if (!object(transfer) || !object(transfer.info) || !Array.isArray(transfer.messages)
      || typeof transfer.info.id !== `string` || !transfer.info.id.startsWith(`ses_`)
      || transfer.messages.some(message => !object(message) || typeof message.type !== `string`)) {
    throw new Error(`Selecione o JSON de uma sessão exportada pelo OpenCode, com info e messages. Backups de banco de dados não são aceitos.`);
  }
  let parts = 0;
  const types = { user: 0, assistant: 0, other: 0, compactions: 0 };
  for (const message of transfer.messages) {
    types[message.type === `user` ? `user` : message.type === `assistant` ? `assistant` : `other`]++;
    if (message.type === `compaction`) types.compactions++;
    if (Array.isArray(message.content)) parts += message.content.length;
    if (Array.isArray(message.parts)) parts += message.parts.length;
  }
  const provider = transfer.info.model?.provider?.id ?? transfer.info.model?.providerID
    ?? transfer.messages.find(message => message.model?.provider?.id)?.model.provider.id;
  const source = transfer.info.source;
  const instance = typeof source === `string` ? source : object(source) ? source.instanceId ?? source.id : undefined;
  const instanceId = typeof instance === `string` && /^[A-Za-z0-9._-]{1,160}$/.test(instance.trim())
    ? instance.trim() : `opencode-local`;
  return {
    transcript: { info: transfer.info, messages: transfer.messages },
    source: { format: `opencode-session-transfer`, instanceId },
    preview: {
      title: previewText(transfer.info.title, `Conversa sem título`),
      directory: previewText(transfer.info.location?.directory, `Não informado`, 1024),
      provider: previewText(provider, `Não informado`),
      messages: transfer.messages.length, parts, ...types
    }
  };
}

function absoluteDirectory(value) {
  return typeof value === `string` && value.length <= 4096 && !/[\u0000-\u001f]/.test(value)
    && /^(?:[A-Za-z]:[\\/]|\/|\\\\)/.test(value);
}

export function OpenCodeImportPanel(props) {
  const panel = document.createElement(`section`);
  panel.className = `settings-section flex flex-col gap-3`;
  panel.dataset.cathorizonSessionImport = ``;
  // This template is static. File values are inserted exclusively with textContent/value.
  panel.innerHTML = `<h3 class="settings-section-title">Importar conversas do OpenCode</h3>
    <p class="text-[12px] text-v2-text-text-muted">Escolha o JSON exportado de uma sessão. Revise a prévia e confirme para copiar o histórico para o CatHorizon. O arquivo original permanece intacto. Backups .db e .sqlite não são aceitos.</p>
    <input type="file" accept=".json,application/json" aria-label="JSON de sessão do OpenCode" data-cathorizon-import-file hidden>
    <button type="button" class="self-start rounded-md border border-v2-border-border-muted px-3 py-2 text-[12px]" data-cathorizon-import-action="choose">Escolher JSON</button>
    <label class="flex flex-col gap-1 text-[12px]">Projeto de destino<input type="text" spellcheck="false" autocomplete="off" data-cathorizon-import-directory class="h-8 rounded-md border border-v2-border-border-muted bg-v2-background-bg-base px-2 text-v2-text-text-base" placeholder="C:/meu-projeto"></label>
    <dl data-cathorizon-import-preview class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[12px]" hidden></dl>
    <p role="alert" class="text-[12px] text-v2-state-fg-danger" data-cathorizon-import-error></p>
    <p role="status" aria-live="polite" class="text-[12px] text-v2-text-text-muted" data-cathorizon-import-status></p>
    <div class="flex flex-wrap gap-2"><button type="button" data-cathorizon-import-action="confirm" class="rounded-md border border-v2-border-border-muted px-3 py-2 text-[12px]" disabled>Confirmar importação</button><button type="button" data-cathorizon-import-action="open" class="rounded-md border border-v2-border-border-muted px-3 py-2 text-[12px]" hidden>Abrir conversa</button></div>`;
  const file = panel.querySelector(`[data-cathorizon-import-file]`);
  const directory = panel.querySelector(`[data-cathorizon-import-directory]`);
  const preview = panel.querySelector(`[data-cathorizon-import-preview]`);
  const error = panel.querySelector(`[data-cathorizon-import-error]`);
  const status = panel.querySelector(`[data-cathorizon-import-status]`);
  const choose = panel.querySelector(`[data-cathorizon-import-action="choose"]`);
  const confirm = panel.querySelector(`[data-cathorizon-import-action="confirm"]`);
  const open = panel.querySelector(`[data-cathorizon-import-action="open"]`);
  let transfer, completed, busy = false, disposed = false, generation = 0, controller, selectedConnection;
  let editedDirectory = false;
  const connection = () => props.connection;
  const update = () => {
    choose.disabled = file.disabled = directory.disabled = busy;
    confirm.disabled = busy || !transfer || !absoluteDirectory(directory.value.trim()) || !!completed;
  };
  const clear = () => {
    transfer = completed = undefined;
    file.value = ``;
    preview.replaceChildren(); preview.hidden = true; open.hidden = true;
    error.textContent = status.textContent = ``;
    update();
  };
  effect(() => {
    const server = connection();
    if (selectedConnection !== server) {
      selectedConnection = server; generation++; controller?.abort(); busy = false; clear();
    }
    if (!editedDirectory) directory.value = props.directory ?? ``;
    update();
  });
  onCleanup(() => { disposed = true; generation++; controller?.abort(); transfer = completed = undefined; file.value = ``; });
  directory.addEventListener(`input`, () => { editedDirectory = true; completed = undefined; open.hidden = true; update(); });
  choose.addEventListener(`click`, () => file.click());
  file.addEventListener(`change`, async () => {
    const selected = file.files?.[0];
    const attempt = ++generation;
    clear();
    if (!selected) return;
    if (!/\.json$/i.test(selected.name) || selected.size > MAX_JSON_BYTES) {
      error.textContent = selected.size > MAX_JSON_BYTES ? `O JSON deve ter no máximo 64 MiB.` : `Use o JSON exportado de uma sessão do OpenCode. Backups de banco de dados não são aceitos.`;
      return;
    }
    busy = true; update(); status.textContent = `Lendo a prévia…`;
    try {
      const bytes = await selected.arrayBuffer();
      if (disposed || attempt !== generation) return;
      transfer = readOpenCodeTransfer(JSON.parse(new TextDecoder(`utf-8`, { fatal: true }).decode(bytes)));
      if (!directory.value && absoluteDirectory(transfer.transcript.info.location?.directory)) directory.value = transfer.transcript.info.location.directory;
      for (const [label, value] of [
        [`Conversa`, transfer.preview.title], [`Projeto de origem`, transfer.preview.directory],
        [`Provedor histórico`, transfer.preview.provider], [`Mensagens`, String(transfer.preview.messages)],
        [`Participantes`, `${transfer.preview.user} do usuário · ${transfer.preview.assistant} do assistente · ${transfer.preview.other} outros eventos`],
        [`Blocos de conteúdo`, String(transfer.preview.parts)], [`Compactações`, String(transfer.preview.compactions)]
      ]) {
        const term = document.createElement(`dt`), description = document.createElement(`dd`);
        term.textContent = label; description.textContent = value; description.className = `min-w-0 break-words`;
        preview.append(term, description);
      }
      preview.hidden = false;
      status.textContent = `Prévia pronta. O histórico só será importado após sua confirmação; provedores e modelos históricos serão preservados.`;
    } catch {
      error.textContent = `Arquivo inválido. Use o JSON de uma sessão exportada pelo OpenCode, com info e messages.`;
      status.textContent = ``;
      transfer = undefined;
    } finally {
      if (!disposed && attempt === generation) { busy = false; update(); }
    }
  });
  confirm.addEventListener(`click`, async () => {
    if (confirm.disabled || !transfer) return;
    const server = connection(), attempt = ++generation;
    let url;
    try { url = localManagementURL(server, `/_cathorizon/session-migration/import`); }
    catch { error.textContent = `Selecione o servidor local do CatHorizon para importar conversas.`; return; }
    const body = JSON.stringify({ source: transfer.source, location: { directory: directory.value.trim() }, transcript: transfer.transcript });
    if (new Blob([body]).size > MAX_JSON_BYTES) { error.textContent = `A transferência completa excede o limite de 64 MiB.`; return; }
    busy = true; update(); error.textContent = ``; status.textContent = `Importando histórico…`;
    const requestController = controller = new AbortController();
    const timeout = setTimeout(() => requestController.abort(), 120000);
    try {
      const response = await fetch(url, { method: `POST`, headers: { ...localManagementHeaders(server), "content-type": `application/json` },
        body, signal: requestController.signal, redirect: `error`, cache: `no-store` });
      const result = await response.json().catch(() => ({}));
      if (disposed || attempt !== generation || connection() !== server) return;
      if (!response.ok || !/^ses_[A-Za-z0-9_-]+$/.test(result.sessionID ?? ``)
          || result.imported !== true && result.alreadyImported !== true) {
        error.textContent = response.status === 413 ? `O servidor recusou o tamanho da transferência.`
          : `Não foi possível importar o histórico (HTTP ${response.status}). Confira o formato e a conexão local.`;
        status.textContent = ``;
        return;
      }
      completed = { sessionID: result.sessionID, directory: directory.value.trim() };
      status.textContent = `${result.alreadyImported ? `Esta conversa já foi importada; nenhuma cópia adicional foi criada.` : `Conversa importada com sucesso.`}${migrationWarningText(result.warnings)}`;
      open.hidden = typeof props.onOpen !== `function`;
      props.onImported?.(completed);
      window.dispatchEvent(new CustomEvent(`cathorizon:sessions-imported`, { detail: { sessionID: result.sessionID } }));
    } catch {
      if (!disposed && attempt === generation) {
        error.textContent = `A importação não foi confirmada. Confira a conexão local; uma nova confirmação identifica uma importação já concluída.`;
        status.textContent = ``;
      }
    } finally {
      clearTimeout(timeout);
      if (!disposed && attempt === generation) { busy = false; update(); }
    }
  });
  open.addEventListener(`click`, () => { if (completed) props.onOpen?.(completed); });
  return panel;
}

export function OpenCodeImportDialog(props) {
  const dialog = useDialog();
  return component(Dialog, { size: `large`, containerClass: `!w-[min(680px,94vw)]`,
    get children() {
      return [component(DialogHeader, { get children() { return component(DialogTitle, { title: `Importar conversas do OpenCode` }); } }),
        component(DialogBody, { class: `px-5 pb-5`, get children() { return component(OpenCodeImportPanel, {
          get connection() { return props.connection; }, get directory() { return props.directory; },
          onImported: props.onImported, onOpen: props.onOpen ? result => { dialog.close(); props.onOpen(result); } : undefined
        }); } })];
    }
  });
}
