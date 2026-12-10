/* Independent CatHorizon entry point for the authenticated local JB library. */
(() => {
  "use strict";
  if (window.__CATHORIZON_JB_LIBRARY__) return;
  const route = "/_larpcode/jb-repository/panel";
  let dialog, returnFocus = null;
  function open(opener) {
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.className = "ch-jb-library";
      dialog.setAttribute("aria-labelledby", "ch-jb-library-title");
      const heading = document.createElement("header");
      const title = document.createElement("h2");
      title.id = "ch-jb-library-title";
      title.textContent = "Biblioteca de perfis Auto JB";
      const close = document.createElement("button");
      close.type = "button";
      close.textContent = "Fechar biblioteca";
      close.onclick = () => dialog.close();
      heading.append(title, close);
      const frame = document.createElement("iframe");
      frame.title = "Perfis do repositório e seleção por modelo";
      // The local panel owns download consent, persistence and model selection.
      // Keep its navigation inside the dialog so the composer retains its draft.
      frame.addEventListener("load", () => {
        try {
          const back = frame.contentDocument?.querySelector('a[href="/"]');
          if (back) back.onclick = event => { event.preventDefault(); dialog.close(); };
        } catch {
          // A foreign navigation receives no parent bridge or profile access.
        }
      });
      dialog.append(heading, frame);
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
    if (!dialog.open) {
      const active = opener instanceof HTMLElement ? opener : document.activeElement;
      returnFocus = active instanceof HTMLElement && active !== document.body ? active : null;
      // Refresh library metadata and the saved Auto JB state without navigating
      // the parent page or losing its composer draft.
      dialog.querySelector("iframe").src = route;
      dialog.showModal();
    }
  }
  window.__CATHORIZON_JB_LIBRARY__ = Object.freeze({ open });
  window.addEventListener("cathorizon:jb-library-open", open);
})();
