import { h as component, P as onCleanup, x as effect } from "./solid-DqNkeKnl.js";
import { n as useDialog } from "./dialog-CVhNi0n7.js";
import { i as DialogHeader, n as DialogBody, o as DialogTitle, t as Dialog } from "./dialog-Doyo_TVA.js";
import { localManagementURL, localManagementHeaders } from "./cathorizon-local-management.js";

const endpoint = `/_cathorizon/provider-proxy/provider/key`;
const messages = {
  key_pool_configured: `Este provedor usa várias chaves. Edite o conjunto na configuração avançada; nenhuma chave foi substituída.`,
  provider_not_found: `O provedor não foi encontrado. Atualize a lista de provedores e tente novamente.`,
  credential_sync_failed: `Não foi possível concluir a alteração da credencial. Tente novamente.`,
  credential_restore_failed: `Não foi possível restaurar a credencial anterior. Tente novamente.`,
  credential_status_failed: `Não foi possível confirmar o estado da credencial. Atualize o status antes de tentar novamente.`,
  invalid_key_update: `Informe uma chave literal não vazia, sem quebras de linha ou referências de ambiente/arquivo.`,
  authentication_required: `A conexão local precisa de autenticação. Revise a conexão do CatHorizon.`
};

/** Copy only public flags. Neither response text nor credential material enters the DOM. */
function keyStatus(result, id) {
  const value = result?.provider;
  if (result?.ok !== true || value?.id !== id) return;
  return { apiKeyPresent: value.apiKeyPresent === true, keyOverridden: value.keyOverridden === true,
    canRestore: value.canRestore === true, keyPoolConfigured: value.keyPoolConfigured === true };
}

export function ProviderKeyPanel(props) {
  const panel = document.createElement(`section`);
  panel.dataset.cathorizonProviderKey = ``;
  panel.className = `flex flex-col gap-3`;
  panel.innerHTML = `<p class="text-[12px] text-v2-text-text-muted">Altere somente a chave desta conexão. Modelos, protocolo e arquivos de configuração são preservados. A chave atual não será exibida.</p>
    <p role="status" aria-live="polite" class="text-[12px]" data-cathorizon-key-status></p>
    <label class="flex items-center gap-2 text-[12px]"><input type="checkbox" data-cathorizon-key-replace>Substituir chave</label>
    <label class="flex flex-col gap-1 text-[12px]">Nova chave<input type="password" autocomplete="new-password" spellcheck="false" data-cathorizon-key-value placeholder="Digite a nova chave" class="h-8 rounded-md border border-v2-border-border-muted bg-v2-background-bg-base px-2 text-v2-text-text-base" disabled></label>
    <p role="alert" class="text-[12px] text-v2-state-fg-danger" data-cathorizon-key-error></p>
    <div class="flex flex-wrap gap-2"><button type="button" data-cathorizon-key-action="save" class="rounded-md border border-v2-border-border-muted px-3 py-2 text-[12px]" disabled>Salvar chave</button><button type="button" data-cathorizon-key-action="status" class="rounded-md border border-v2-border-border-muted px-3 py-2 text-[12px]">Atualizar status</button><button type="button" data-cathorizon-key-action="restore" class="rounded-md border border-v2-border-border-muted px-3 py-2 text-[12px]" hidden>Restaurar credencial anterior</button><button type="button" data-cathorizon-key-action="advanced" class="rounded-md border border-v2-border-border-muted px-3 py-2 text-[12px]" hidden>Configuração avançada</button></div>
    <div data-cathorizon-key-restore-confirm hidden><p class="mb-2 text-[12px]">Remover a chave definida por este atalho e recuperar a credencial anterior?</p><div class="flex flex-wrap gap-2"><button type="button" data-cathorizon-key-action="confirm-restore" class="rounded-md border border-v2-border-border-muted px-3 py-2 text-[12px]">Confirmar restauração</button><button type="button" data-cathorizon-key-action="cancel-restore" class="rounded-md border border-v2-border-border-muted px-3 py-2 text-[12px]">Cancelar</button></div></div>`;
  const status = panel.querySelector(`[data-cathorizon-key-status]`);
  const error = panel.querySelector(`[data-cathorizon-key-error]`);
  const choice = panel.querySelector(`[data-cathorizon-key-replace]`);
  const input = panel.querySelector(`[data-cathorizon-key-value]`);
  const buttons = Object.fromEntries(Array.from(panel.querySelectorAll(`[data-cathorizon-key-action]`), button => [button.dataset.cathorizonKeyAction, button]));
  const restoreConfirm = panel.querySelector(`[data-cathorizon-key-restore-confirm]`);
  let current, busy = false, disposed = false, generation = 0, controller;
  const validKey = () => !!input.value.trim() && new TextEncoder().encode(input.value).length <= 8192
    && !/[\x00-\x1f\x7f]|\{(?:env|file):/i.test(input.value);
  const update = () => {
    choice.disabled = busy || !current || current.keyPoolConfigured;
    input.disabled = choice.disabled || !choice.checked;
    buttons.save.disabled = input.disabled || !validKey();
    buttons.status.disabled = busy;
    buttons.restore.hidden = !current?.canRestore;
    buttons.restore.disabled = busy;
    buttons.advanced.hidden = !current?.keyPoolConfigured || typeof props.onAdvanced !== `function`;
    for (const name of [`advanced`, `confirm-restore`, `cancel-restore`]) buttons[name].disabled = busy;
  };
  const request = async mode => {
    if (disposed || busy || mode === `save` && buttons.save.disabled || mode === `restore` && !current?.canRestore) return;
    const server = props.connection, id = props.providerID;
    let url;
    try {
      url = localManagementURL(server, endpoint);
      if (typeof id !== `string` || !/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(id)) throw new Error(`invalid_provider`);
    } catch { error.textContent = `Selecione uma conexão local e um provedor configurado.`; return; }
    const body = mode === `save` ? { id, apiKey: input.value.trim() } : mode === `restore` ? { id, restore: true } : undefined;
    if (!body) url.searchParams.set(`id`, id);
    const attempt = ++generation;
    busy = true; error.textContent = ``; restoreConfirm.hidden = true; update();
    status.textContent = body ? `Aplicando alteração…` : `Consultando status…`;
    const requestController = controller = new AbortController();
    const timeout = setTimeout(() => requestController.abort(), 15000);
    try {
      const response = await fetch(url, { method: body ? `POST` : `GET`,
        headers: { ...localManagementHeaders(server), ...(body ? { "content-type": `application/json` } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}), signal: requestController.signal, redirect: `error`, cache: `no-store` });
      const result = await response.json().catch(() => ({}));
      if (disposed || attempt !== generation || props.connection !== server || props.providerID !== id) return;
      const next = keyStatus(result, id);
      if (!response.ok || !next) {
        if (response.status === 409 && result.error?.code === `key_pool_configured`) {
          current = { ...current, keyPoolConfigured: true }; choice.checked = false; input.value = ``;
        }
        if (body) input.value = ``;
        error.textContent = Object.hasOwn(messages, result.error?.code ?? ``) ? messages[result.error.code]
          : `Não foi possível confirmar a operação (HTTP ${response.status}). Atualize o status e tente novamente.`;
        status.textContent = ``;
        return;
      }
      current = next;
      if (body) {
        input.value = ``; choice.checked = false;
        status.textContent = mode === `restore` ? `Credencial anterior restaurada.` : `Chave atualizada com sucesso.`;
        props.onSaved?.();
        window.dispatchEvent(new CustomEvent(`cathorizon:provider-key-updated`, { detail: { providerID: id } }));
      } else status.textContent = next.keyPoolConfigured ? `Conjunto de várias chaves configurado.`
        : next.keyOverridden ? `Chave definida por este atalho. O valor permanece oculto.`
          : next.apiKeyPresent ? `Chave configurada. O valor permanece oculto.` : `Nenhuma chave configurada.`;
    } catch {
      if (!disposed && attempt === generation) {
        input.value = ``; status.textContent = ``;
        error.textContent = `Não foi possível confirmar a operação. Atualize o status antes de tentar novamente.`;
      }
    } finally {
      clearTimeout(timeout);
      if (!disposed && attempt === generation) { busy = false; update(); }
    }
  };
  effect(() => {
    props.connection; props.providerID;
    generation++; controller?.abort(); busy = false; current = undefined; input.value = ``; choice.checked = false;
    restoreConfirm.hidden = true; update(); void request(`status`);
  });
  onCleanup(() => { disposed = true; generation++; controller?.abort(); input.value = ``; });
  choice.addEventListener(`change`, () => { if (!choice.checked) input.value = ``; update(); if (choice.checked) input.focus(); });
  input.addEventListener(`input`, update);
  buttons.save.addEventListener(`click`, () => void request(`save`));
  buttons.status.addEventListener(`click`, () => void request(`status`));
  buttons.restore.addEventListener(`click`, () => { input.value = ``; choice.checked = false; update(); restoreConfirm.hidden = false; });
  buttons[`cancel-restore`].addEventListener(`click`, () => { restoreConfirm.hidden = true; });
  buttons[`confirm-restore`].addEventListener(`click`, () => void request(`restore`));
  buttons.advanced.addEventListener(`click`, () => props.onAdvanced?.());
  return panel;
}

export function ProviderKeyDialog(props) {
  const dialog = useDialog();
  return component(Dialog, { size: `large`, containerClass: `!w-[min(560px,94vw)]`, get children() {
    return [component(DialogHeader, { get children() { return component(DialogTitle, { title: `Alterar chave`, description: props.providerName ?? props.providerID }); } }),
      component(DialogBody, { class: `px-5 pb-5`, get children() { return component(ProviderKeyPanel, {
        get connection() { return props.connection; }, get providerID() { return props.providerID; },
        onSaved: props.onSaved, onAdvanced: props.onAdvanced ? () => { dialog.close(); props.onAdvanced(); } : undefined
      }); } })];
  } });
}
