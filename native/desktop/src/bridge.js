// Independently implemented CatHorizon bridge. This is not recovered original code.
// __BUILD_CONFIG__ is injected by Rust from this build and this sidecar instance.
(() => {
  "use strict";
  const config = __BUILD_CONFIG__;
  if (window.top !== window || location.origin !== config.origin || window.__CATHORIZON_NATIVE__) return;
  const pending = new Map();
  let sequence = 0;
  const invoke = (method, params = {}) => new Promise((resolve, reject) => {
    if (pending.size >= 64) return reject(new Error("Too many pending native requests"));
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
    restart: () => invoke("restart"),
    themeGet: () => invoke("themeGet"),
    themeSet: id => invoke("themeSet", { id }),
    toggleFullscreen: () => invoke("toggleFullscreen"),
    launchVerifiedInstaller: version => invoke("launchVerifiedInstaller", { version }),
  });
  Object.defineProperty(window, "__CATHORIZON_NATIVE__", { value: native });
  // Historical names are compatibility aliases, not claims about recovered metadata.
  Object.defineProperty(window, "__GAMBIARRA_RUST__", { value: native });
  window.electron = window.electron || {};
  window.electron.larpcode = Object.freeze({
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
  window.addEventListener("keydown", event => {
    if (event.key === "F11" && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      native.toggleFullscreen().catch(error => console.error("CatHorizon fullscreen:", error));
    }
  }, true);
})();
