// Independently implemented CatHorizon bridge. This is not recovered original code.
// __BUILD_CONFIG__ is injected by Rust from this build and this sidecar instance.
(() => {
  "use strict";
  const config = __BUILD_CONFIG__;
  if (window.top !== window || location.origin !== config.origin || window.__CATHORIZON_NATIVE__) return;
  const pending = new Map();
  let sequence = 0;
  const invoke = (method, params = {}) => new Promise((resolve, reject) => {
    // Keep window commands reachable even when storage or file calls are stalled.
    const priority = method === "minimize" || method === "confirmDialog" || method === "quit";
    if (pending.size >= (priority ? 64 : 60)) return reject(new Error("Too many pending native requests"));
    const id = `ch_${++sequence}_${Date.now()}`;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("Native request timed out"));
    }, 300000);
    pending.set(id, { resolve, reject, timer });
    try { window.ipc.postMessage(JSON.stringify({ id, method, params, token: config.token })); }
    catch (error) { clearTimeout(timer); pending.delete(id); reject(error); }
  });
  Object.defineProperty(window, "__catHorizonIpcResolve", { value: payload => {
    const entry = pending.get(payload.id);
    if (!entry) return;
    clearTimeout(entry.timer);
    pending.delete(payload.id);
    if (payload.ok) entry.resolve(payload.result);
    else entry.reject(new Error(payload.error || "Native IPC error"));
  }});
  const openExternal = value => {
    try {
      if (typeof value !== "string" || !value.trim() || value.length > 8192 || /[\x00-\x1f\x7f-\x9f]/.test(value)) {
        throw new Error("Invalid external URL");
      }
      // Documentation links can be relative. Pin their base to this engine, not the current page or a <base> element.
      const url = new URL(value, config.origin + "/");
      if (url.href.length > 8192 || !["http:", "https:", "mailto:"].includes(url.protocol) || url.username || url.password) {
        throw new Error("Unsupported external URL");
      }
      return invoke("openExternal", { url: url.href });
    } catch (error) {
      return Promise.reject(error);
    }
  };
  // A close gesture asks to exit. Confirmed exit, explicit native quit and
  // restart share one transition so a second action cannot overtake a save.
  let exitPhase = "idle";
  const requestExit = async (intent, version) => {
    if (exitPhase !== "idle") {
      if (intent === "install") throw Error("Já existe uma saída em andamento.");
      return { ok: false };
    }
    try {
      if (intent === "askToQuit") {
        exitPhase = "confirming";
        const confirmed = await invoke("confirmDialog", {
          title: "Sair do CatHorizon?",
          message: "Sair interrompe as tarefas em andamento. Para mantê-las, use o botão de minimizar da janela. Deseja sair?",
        });
        if (confirmed !== true) return { ok: false };
      }
      exitPhase = "flushing";
      // The UI owns the bounded write deadline. Older frontends have no hook.
      if (window.__CATHORIZON_FLUSH_UI__) {
        try {
          const saved = await window.__CATHORIZON_FLUSH_UI__?.();
          if (saved === false || saved?.ok === false) throw new Error("UI save failed");
        } catch {
          exitPhase = "confirmingUnsaved";
          const proceed = await invoke("confirmDialog", {
            title: "Não foi possível salvar todas as abas, rascunhos e preferências",
            message: intent === "restart" ? "Reiniciar mesmo assim?" : intent === "install" ? "Sair e atualizar mesmo assim?" : "Sair mesmo assim?",
          });
          if (proceed !== true && intent === "install") throw Error("Atualização cancelada. Confira as abas e os rascunhos antes de tentar novamente.");
          if (proceed !== true) return { ok: false };
        }
      }
      if (intent === "install") {
        exitPhase = "installing";
        return await invoke("launchVerifiedInstaller", { version });
      }
      if (intent === "restart") {
        exitPhase = "restarting";
        return await invoke("restart");
      }
      exitPhase = "quitting";
      return await invoke("quit");
    } finally {
      exitPhase = "idle";
    }
  };
  const minimize = () => invoke("minimize");
  const close = () => requestExit("askToQuit");
  const native = Object.freeze({
    version: config.version,
    implementation: "independent-cathorizon-host",
    engine: "rust-webview2",
    openExternal,
    openDirectory: path => invoke("openDirectory", { path }),
    openPath: path => invoke("openPath", { path }),
    revealPath: path => invoke("revealPath", { path }),
    pickDirectory: opts => invoke("pickDirectory", opts || {}),
    pickFiles: opts => invoke("pickFiles", opts || {}),
    saveFile: (opts, content) => invoke("saveFile", { ...(opts || {}), content }),
    minimize,
    close,
    requestExit: close,
    quit: () => requestExit("quit"),
    restart: () => requestExit("restart"),
    workspaceGet: () => invoke("workspaceGet"),
    workspaceSet: snapshot => invoke("workspaceSet", snapshot),
    themeGet: () => invoke("themeGet"),
    themeSet: id => invoke("themeSet", { id }),
    toggleFullscreen: () => invoke("toggleFullscreen"),
    launchVerifiedInstaller: version => requestExit("install", version),
  });
  Object.defineProperty(window, "__CATHORIZON_NATIVE__", { value: native });
  // Historical names are compatibility aliases, not claims about recovered metadata.
  Object.defineProperty(window, "__GAMBIARRA_RUST__", { value: native });
  window.electron = window.electron || {};
  window.electron.larpcode = Object.freeze({
    minimize: native.minimize,
    close: native.close,
    quit: native.quit,
    themeGet: native.themeGet,
    themeSet: native.themeSet,
    backdropLuminance: () => Promise.resolve(0.06),
    updateStatus: () => Promise.resolve({ ready: false }),
    installUpdate: () => Promise.resolve({ ok: false }),
    launchVerifiedInstaller: native.launchVerifiedInstaller,
    confirmUpdate: info => invoke("confirmDialog", { title: "CatHorizon", message: `Atualizar para v${info?.version || ""}?` }).then(ok => ({ ok })),
    onUpdateReady: () => () => {},
    appVersion: () => Promise.resolve(config.version),
    openWebsite: () => native.openExternal("https://github.com/Drakksz/CatHorizon"),
  });

  const runWindowAction = action => action().catch(error => console.error("CatHorizon window:", error));
  // The narrow Home header shares one row with the version badge. Move the
  // floating media controls to a second row; window controls belong to Windows.
  window.addEventListener("DOMContentLoaded", () => {
    const style = document.createElement("style");
    style.textContent = `@media (max-width:540px) {
      body:has(> .ch-st-trigger-floating) [data-slot="larpcode-version-badge"] {
        left:auto; right:10px; translate:none; max-width:100px; overflow:hidden; text-overflow:ellipsis;
      }
      body > :is(.ch-st-trigger-floating,.ch-md-trigger-floating) { top:35px; }
      body:has(> .ch-st-trigger-floating) header[data-slot="titlebar-v2"] {
        min-height:68px !important; max-width:calc(100vw - 196px) !important;
      }
    }`;
    document.head.append(style);
  }, { once: true });
  window.addEventListener("keydown", event => {
    // WebView2 can deliver this key to the document instead of the system menu.
    // During startup, leave the native cancellation path intact.
    if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.key === "F4" &&
        document.readyState === "complete") {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) runWindowAction(native.requestExit);
      return;
    }
    if (event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey && (event.key === "q" || event.key === "Q")) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) runWindowAction(native.requestExit);
      return;
    }
    if (event.key === "F11" && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      native.toggleFullscreen().catch(error => console.error("CatHorizon fullscreen:", error));
    }
  }, true);
})();
