/* Independent CatHorizon entry point for the authenticated local JB library. */
(() => {
  "use strict";
  if (window.__CATHORIZON_JB_LIBRARY__) return;
  const route = "/_larpcode/jb-repository/panel";
  let dialog;
  function open() {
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
      document.body.append(dialog);
    }
    if (!dialog.open) {
      // Refresh library metadata and the saved Auto JB state without navigating
      // the parent page or losing its composer draft.
      dialog.querySelector("iframe").src = route;
      dialog.showModal();
    }
  }
  window.__CATHORIZON_JB_LIBRARY__ = Object.freeze({ open });
  window.addEventListener("cathorizon:jb-library-open", open);
  const mount = () => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ch-jb-library-launcher";
    button.textContent = "Perfis JB";
    button.title = "Abrir biblioteca e selecionar um perfil por modelo";
    button.onclick = open;
    document.body.append(button);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
})();
