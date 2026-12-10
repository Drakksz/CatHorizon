/* Standalone CatHorizon permission controls. The server owns persistence and authorization. */
(() => {
  "use strict";
  if (window.__CATHORIZON_ACCESS__) return;
  const presets = [
    ["", "Manter regras atuais", "Usa as regras e aprovações existentes, sem selecionar um preset."],
    ["full", "Acesso total", "Autoriza ações locais disponíveis neste app. Regras manuais, políticas e proteções do Windows continuam valendo."],
    ["partial", "Parcial", "Leitura de arquivos conforme as regras atuais. Alterações, shell, navegador e controle do PC pedem autorização."],
    ["ask", "Perguntar sempre", "Pede autorização em cada operação, inclusive quando existe aprovação salva. Restrições explícitas continuam valendo."],
    ["blocked", "Bloqueado", "Bloqueia as operações das ferramentas neste escopo. Não encerra ações que já começaram."],
  ];
  let dialog, sessionID = null, state = null, sequence = 0, returnFocus = null;
  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  function currentSession() {
    const match = /(?:\/session\/|\/s\/)(ses_[A-Za-z0-9_-]+)/.exec(location.pathname + location.hash);
    return match ? match[1] : null;
  }
  async function request(method, body) {
    const query = method === "GET" && sessionID ? "?sessionID=" + encodeURIComponent(sessionID) : "";
    const response = await fetch("/api/permission/access" + query, {
      method, credentials: "same-origin", cache: "no-store",
      headers: { "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) throw new Error("Não foi possível " + (method === "GET" ? "ler" : "salvar") + " as permissões (HTTP " + response.status + ").");
    const value = await response.json();
    return value.data;
  }
  function mount() {
    dialog = element("dialog", undefined, "cathorizon-access");
    dialog.id = "cathorizon-access-dialog";
    dialog.setAttribute("aria-labelledby", "cathorizon-access-title");
    const head = element("div", undefined, "cathorizon-access-head");
    const title = element("h2", "Acesso e permissões"); title.id = "cathorizon-access-title";
    const close = element("button", "Fechar"); close.type = "button"; close.onclick = () => dialog.close();
    head.append(title, close); dialog.append(head);
    dialog.append(element("p", "Escolha explicitamente o acesso. Nenhuma opção eleva privilégios do Windows ou altera suas regras manuais."));
    const label = element("label", "Aplicar em ");
    const scope = element("select"); scope.id = "cathorizon-access-scope";
    scope.append(new Option("Perfil deste app", "profile"), new Option("Esta sessão", "session"));
    label.append(scope); dialog.append(label);
    const context = element("p", "", "cathorizon-access-context"); dialog.append(context);
    const choices = element("fieldset"); choices.append(element("legend", "Nível de acesso"));
    for (const [value, name, description] of presets) {
      const row = element("label", undefined, "cathorizon-access-choice");
      const input = element("input"); input.type = "radio"; input.name = "cathorizon-access-preset"; input.value = value;
      const copy = element("span"); copy.append(element("strong", name), element("small", description));
      row.append(input, copy); choices.append(row);
    }
    dialog.append(choices);
    const consent = element("label", undefined, "cathorizon-access-consent");
    const checked = element("input"); checked.type = "checkbox"; checked.id = "cathorizon-access-confirm";
    consent.append(checked, element("span", "Confirmo a mudança de acesso neste escopo.")); dialog.append(consent);
    const status = element("p", ""); status.id = "cathorizon-access-status"; status.setAttribute("role", "status"); dialog.append(status);
    const save = element("button", "Salvar acesso", "cathorizon-access-save"); save.type = "button"; save.disabled = true;
    const render = () => {
      if (!sessionID) scope.value = "profile";
      const selected = state && (scope.value === "session" ? state.session : state.profile);
      for (const input of choices.querySelectorAll("input")) input.checked = input.value === (selected || "");
      scope.options[1].disabled = !sessionID;
      context.textContent = sessionID ? "Sessão: " + sessionID + ". Sem preset próprio, ela herda o perfil ou a sessão de origem." : "Nenhuma sessão selecionada. O perfil será aplicado às sessões sem escolha própria.";
      checked.checked = false;
      save.disabled = true;
    };
    scope.onchange = render;
    choices.onchange = () => { checked.checked = false; save.disabled = true; };
    checked.onchange = () => { save.disabled = !checked.checked || !state; };
    save.onclick = async () => {
      const preset = choices.querySelector("input:checked");
      if (!checked.checked || !preset || !state) return;
      save.disabled = true; scope.disabled = true; choices.disabled = true; checked.disabled = true;
      const selectedID = sessionID;
      const revision = ++sequence;
      try {
        const next = await request("PATCH", { scope: scope.value, ...(selectedID ? { sessionID: selectedID } : {}), preset: preset.value || null, confirmed: true });
        if (revision !== sequence) return;
        state = next;
        status.textContent = "Acesso salvo. Regras manuais e aprovações anteriores preservadas.";
        render();
      } catch (error) {
        if (revision === sequence) { checked.checked = false; save.disabled = true; status.textContent = error.message; }
      } finally {
        if (revision === sequence) { scope.disabled = false; choices.disabled = !state; checked.disabled = !state; }
      }
    };
    dialog.append(save);
    dialog.load = async () => {
      const revision = ++sequence;
      state = null; save.disabled = true; scope.disabled = true; choices.disabled = true; checked.disabled = true;
      checked.checked = false; status.textContent = "Lendo permissões…";
      try {
        const next = await request("GET");
        if (revision !== sequence) return;
        state = next; render(); status.textContent = "Atual: " + (presets.find(([value]) => value === (state.effective || "")) || presets[0])[1] + ".";
      } catch (error) { if (revision === sequence) status.textContent = error.message; }
      finally { if (revision === sequence) { scope.disabled = false; choices.disabled = !state; checked.disabled = !state; } }
    };
    dialog.addEventListener("close", () => {
      const target = returnFocus;
      returnFocus = null;
      if (!target) return;
      const restore = () => { if (target.isConnected) target.focus({ preventScroll: true }); };
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => requestAnimationFrame(restore));
      else setTimeout(restore, 0);
    });
    document.body.append(dialog);
  }
  function open(id) {
    sessionID = typeof id === "string" && /^ses_[A-Za-z0-9_-]+$/.test(id) ? id : currentSession();
    if (!dialog) mount();
    if (!dialog.open) {
      const active = document.activeElement;
      returnFocus = active instanceof HTMLElement && active !== document.body ? active : null;
    }
    if (!dialog.open) dialog.showModal();
    dialog.load();
  }
  window.__CATHORIZON_ACCESS__ = { open, setSession(id) { sessionID = typeof id === "string" && /^ses_[A-Za-z0-9_-]+$/.test(id) ? id : null; if (dialog?.open) dialog.load(); } };
  window.addEventListener("cathorizon:access-open", event => open(event.detail?.sessionID));
})();
