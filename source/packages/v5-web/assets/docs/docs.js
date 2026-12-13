/* Navegação e pesquisa locais. Não acessa APIs, perfil, rede ou armazenamento. */
(() => {
  "use strict";
  const articles = Array.from(document.querySelectorAll("#articles article"));
  const articleContainer = document.getElementById("articles");
  const navigation = Array.from(document.querySelectorAll("#guide-nav a"));
  const searchForm = document.getElementById("search-form");
  const input = document.getElementById("search-input");
  const searchView = document.getElementById("search-view");
  const results = document.getElementById("search-results");
  const resultCount = document.getElementById("search-count");
  const toc = document.getElementById("page-toc");
  const pagination = document.getElementById("article-pagination");
  const menu = document.getElementById("navegacao");
  const menuToggle = document.getElementById("menu-toggle");
  const main = document.getElementById("conteudo");
  const normalize = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  const articleText = (article) => {
    const parts = [];
    const walk = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const value = node.nodeValue.replace(/\s+/g, " ").trim();
        if (value) parts.push(value);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.tagName === "BR") { parts.push(" "); return; }
      for (const child of node.childNodes) walk(child);
    };
    walk(article);
    return parts.join(" ").replace(/\s+([.,;:!?)])/g, "$1").replace(/\(\s+/g, "(").replace(/\s+/g, " ").trim();
  };
  const index = articles.map((article) => {
    const text = articleText(article);
    return {
      article,
      title: article.dataset.title,
      text,
      terms: normalize(`${article.dataset.title} ${article.dataset.keywords} ${text}`),
    };
  });
  let current = articles[0];

  function closeMenu() {
    menu.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
  }

  function chapterLink(article, label) {
    const link = document.createElement("a");
    link.href = `#${article.id}`;
    const small = document.createElement("small");
    small.textContent = label;
    const title = document.createElement("span");
    title.textContent = article.dataset.title;
    link.append(small, title);
    return link;
  }

  function render(focus = false) {
    let hash = "";
    try { hash = decodeURIComponent(location.hash.slice(1)); } catch { /* Uma âncora inválida volta ao início. */ }
    const target = document.getElementById(hash);
    current = (target && (target.matches("article") ? target : target.closest("article"))) || articles[0];
    articles.forEach((article) => { article.hidden = article !== current; });
    articleContainer.hidden = false;
    searchView.hidden = true;
    input.value = "";
    navigation.forEach((link) => {
      if (link.hash === `#${current.id}`) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    document.title = `${current.dataset.title} · CatHorizon Docs`;
    document.getElementById("breadcrumb-current").textContent = current.dataset.title;
    toc.replaceChildren();
    current.querySelectorAll("h2[id]").forEach((heading) => {
      const link = document.createElement("a");
      link.href = `#${heading.id}`;
      link.textContent = heading.textContent;
      toc.append(link);
    });
    pagination.replaceChildren();
    const position = articles.indexOf(current);
    pagination.append(position > 0 ? chapterLink(articles[position - 1], "ANTERIOR") : document.createElement("span"));
    if (position < articles.length - 1) pagination.append(chapterLink(articles[position + 1], "PRÓXIMO"));
    pagination.hidden = false;
    closeMenu();
    if (target && target !== current) target.scrollIntoView({ block: "start" });
    else if (focus) window.scrollTo({ top: 0 });
    if (focus) main.focus({ preventScroll: true });
  }

  function search() {
    const query = normalize(input.value).trim();
    if (!query) { render(); return; }
    const terms = query.split(/\s+/);
    const matches = index.filter((item) => terms.every((term) => item.terms.includes(term)));
    results.replaceChildren();
    matches.forEach((item) => {
      const link = document.createElement("a");
      link.className = "search-result";
      link.href = `#${item.article.id}`;
      const title = document.createElement("strong");
      title.textContent = item.title;
      const snippet = document.createElement("p");
      const start = Math.max(0, normalize(item.text).indexOf(terms[0]) - 60);
      snippet.textContent = `${start ? "… " : ""}${item.text.slice(start, start + 210)}${start + 210 < item.text.length ? "…" : ""}`;
      link.append(title, snippet);
      results.append(link);
    });
    resultCount.textContent = matches.length ? `${matches.length} ${matches.length === 1 ? "guia encontrado" : "guias encontrados"}.` : "Nenhum guia encontrado. Tente outro termo, como modelo, WARP ou tokens.";
    articleContainer.hidden = true;
    pagination.hidden = true;
    searchView.hidden = false;
    toc.replaceChildren();
  }

  searchForm.addEventListener("submit", (event) => { event.preventDefault(); search(); });
  input.addEventListener("input", search);
  document.getElementById("search-close").addEventListener("click", () => render(true));
  menuToggle.addEventListener("click", () => {
    const open = menuToggle.getAttribute("aria-expanded") !== "true";
    menu.classList.toggle("is-open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    if (open) input.focus();
  });
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href^='#']");
    if (!link || link.classList.contains("skip-link")) return;
    if (link.hash === location.hash) { event.preventDefault(); render(true); }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!searchView.hidden) render();
      if (menu.classList.contains("is-open")) { closeMenu(); menuToggle.focus(); }
    }
    if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.matches("input, textarea, [contenteditable]")) {
      event.preventDefault();
      if (matchMedia("(max-width: 760px)").matches) { menu.classList.add("is-open"); menuToggle.setAttribute("aria-expanded", "true"); }
      input.focus();
    }
  });
  window.addEventListener("hashchange", () => render(true));
  document.body.classList.add("enhanced");
  searchForm.hidden = false;
  menuToggle.hidden = false;
  render();
})();
