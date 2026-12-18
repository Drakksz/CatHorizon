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
  const sourceLabels = {
    session: "Sessão",
    parent: "Herdado",
    profile: "Perfil",
    existing: "Regras atuais",
  };
  let dialog, sessionID = null, state = null, sequence = 0, returnFocus = null;
  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const presetLabel = (value) => (presets.find(([key]) => key === (value || "")) || presets[0])[1];
  function currentSession() {
    const match = /(?:\/session\/|\/s\/)(ses_[A-Za-z0-9_-]+)/.exec(location.pathname + location.hash + location.search);
    return match ? match[1] : null;
  }
  function notifyAccessChanged(next) {
    if (!next) return;
    try {
      const effective = next.effective || "";
      for (const btn of document.querySelectorAll('[data-slot="composer-access"]')) {
        btn.dataset.accessPreset = effective || "default";
        btn.title = "Acesso e permissões · Atual: " + presetLabel(effective);
      }
      window.dispatchEvent(new CustomEvent("cathorizon:access-changed", { detail: { sessionID, state: next } }));
    } catch {}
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
    const shell = element("div", undefined, "cathorizon-access-shell");
    const head = element("div", undefined, "cathorizon-access-head");
    const titleWrap = element("div", undefined, "cathorizon-access-title-wrap");
    const eyebrow = element("p", "CAT HORIZON · PERMISSÕES", "cathorizon-access-eyebrow");
    const title = element("h2", "Acesso e permissões"); title.id = "cathorizon-access-title";
    titleWrap.append(eyebrow, title);
    const headActions = element("div", undefined, "cathorizon-access-head-actions");
    const badge = element("span", "", "cathorizon-access-badge");
    badge.id = "cathorizon-access-badge";
    badge.hidden = true;
    const close = element("button", "Fechar"); close.type = "button"; close.onclick = () => dialog.close();
    headActions.append(badge, close);
    head.append(titleWrap, headActions);
    shell.append(head);
    shell.append(element("p", "Escolha explicitamente o acesso. Nenhuma opção eleva privilégios do Windows ou altera suas regras manuais.", "cathorizon-access-lead"));

    const scopeBox = element("div", undefined, "cathorizon-access-scope-box");
    const label = element("label", "Aplicar em ", "cathorizon-access-scope-row");
    const scope = element("select"); scope.id = "cathorizon-access-scope";
    scope.append(new Option("Perfil deste app", "profile"), new Option("Esta sessão", "session"));
    label.append(scope);
    const context = element("p", "", "cathorizon-access-context");
    scopeBox.append(label, context);
    shell.append(scopeBox);

    const choices = element("fieldset"); choices.append(element("legend", "Nível de acesso"));
    for (const [value, name, description] of presets) {
      const row = element("label", undefined, "cathorizon-access-choice");
      row.dataset.preset = value || "default";
      const input = element("input"); input.type = "radio"; input.name = "cathorizon-access-preset"; input.value = value;
      const copy = element("span"); copy.append(element("strong", name), element("small", description));
      row.append(input, copy); choices.append(row);
    }
    shell.append(choices);

    const footer = element("div", undefined, "cathorizon-access-footer");
    const consent = element("label", undefined, "cathorizon-access-consent");
    const checked = element("input"); checked.type = "checkbox"; checked.id = "cathorizon-access-confirm";
    consent.append(checked, element("span", "Confirmo a mudança de acesso neste escopo."));
    const status = element("p", "", "cathorizon-access-status"); status.id = "cathorizon-access-status"; status.setAttribute("role", "status");
    const save = element("button", "Salvar acesso", "cathorizon-access-save"); save.type = "button"; save.disabled = true;
    footer.append(consent, status, save);
    shell.append(footer);
    dialog.append(shell);

    const updateBadge = () => {
      if (!state) { badge.hidden = true; return; }
      const effective = state.effective || "";
      const src = sourceLabels[state.source] || "";
      badge.dataset.preset = effective || "default";
      badge.textContent = src && state.source !== "existing" ? presetLabel(effective) + " · " + src : presetLabel(effective);
      badge.hidden = false;
    };
    const render = () => {
      if (!sessionID) scope.value = "profile";
      const selected = state && (scope.value === "session" ? state.session : state.profile);
      for (const input of choices.querySelectorAll("input")) input.checked = input.value === (selected || "");
      scope.options[1].disabled = !sessionID;
      context.textContent = sessionID ? "Sessão: " + sessionID + ". Sem preset próprio, ela herda o perfil ou a sessão de origem." : "Nenhuma sessão selecionada. O perfil será aplicado às sessões sem escolha própria.";
      checked.checked = false;
      save.disabled = true;
      updateBadge();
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
        status.dataset.kind = "ok";
        status.textContent = "Acesso salvo. Regras manuais e aprovações anteriores preservadas.";
        render();
        notifyAccessChanged(state);
      } catch (error) {
        if (revision === sequence) {
          checked.checked = false; save.disabled = true;
          status.dataset.kind = "error";
          status.textContent = error.message;
        }
      } finally {
        if (revision === sequence) { scope.disabled = false; choices.disabled = !state; checked.disabled = !state; }
      }
    };
    dialog.load = async () => {
      const revision = ++sequence;
      state = null; save.disabled = true; scope.disabled = true; choices.disabled = true; checked.disabled = true;
      checked.checked = false; badge.hidden = true; status.dataset.kind = "info"; status.textContent = "Lendo permissões…";
      try {
        const next = await request("GET");
        if (revision !== sequence) return;
        state = next; render();
        status.dataset.kind = "info";
        status.textContent = "Atual: " + presetLabel(state.effective || "") + ".";
        notifyAccessChanged(state);
      } catch (error) {
        if (revision === sequence) { status.dataset.kind = "error"; status.textContent = error.message; }
      } finally {
        if (revision === sequence) { scope.disabled = false; choices.disabled = !state; checked.disabled = !state; }
      }
    };
    let backdropDown = false;
    dialog.addEventListener("pointerdown", (event) => {
      backdropDown = event.target === dialog;
    });
    dialog.addEventListener("click", (event) => {
      if (backdropDown && event.target === dialog) dialog.close();
      backdropDown = false;
    });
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
  window.__CATHORIZON_ACCESS__ = {
    open,
    setSession(id) {
      const next = typeof id === "string" && /^ses_[A-Za-z0-9_-]+$/.test(id) ? id : null;
      if (next !== sessionID) {
        sessionID = next;
        for (const trigger of document.querySelectorAll('[data-slot="composer-access"]')) {
          trigger.removeAttribute("data-access-preset");
          trigger.title = "Configurar acesso e permissões";
        }
      }
      if (dialog?.open) dialog.load();
    },
  };
  window.addEventListener("cathorizon:access-open", event => open(event.detail?.sessionID));
})();
