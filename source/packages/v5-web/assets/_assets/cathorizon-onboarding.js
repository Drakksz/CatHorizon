/* Standalone CatHorizon first-visit guide. No external content or dependencies. */
(() => {
  "use strict";

  const STORAGE_KEY = "cathorizon.onboarding.v1.state";
  const ROOT_ID = "cathorizon-onboarding";
  const steps = [
    {
      selector: '.session-header-actions, [data-slot="titlebar-v2"], [data-component="titlebar"]',
      title: "Navegação rápida",
      body: "Use esta área para acompanhar a sessão e acessar os controles disponíveis na janela.",
    },
    {
      selector: '[data-component="composer"], [data-component="new-session"]',
      title: "Composer e sessão",
      body: "Escreva seu pedido no composer. A sessão mantém o contexto do trabalho enquanto você avança.",
    },
    {
      selector: '[data-slot="composer-access"], [data-slot="composer-usage"], .ch-st-trigger, .ch-md-trigger, .ch-jb-library-launcher',
      title: "Acesso e uso",
      body: "Abra as permissões e acompanhe tokens, custo registrado e uma estimativa do contexto da sessão.",
    },
  ];

  let root;
  let backdrop;
  let spotlight;
  let welcome;
  let tour;
  let stepLabel;
  let progress;
  let title;
  let body;
  let notice;
  let previous;
  let next;
  let phase = "closed";
  let stepIndex = 0;
  let returnFocus;
  let firstVisitTimer;
  let syncFrame = 0;
  let memoryState = "";

  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function readState() {
    try {
      return window.localStorage.getItem(STORAGE_KEY) || memoryState;
    } catch {
      return memoryState;
    }
  }

  function writeState(value) {
    memoryState = value;
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // A blocked store still allows the guide to run for this page visit.
    }
  }

  function visibleTarget(selector) {
    let candidates;
    try {
      candidates = document.querySelectorAll(selector);
    } catch {
      return null;
    }
    for (const candidate of candidates) {
      const style = window.getComputedStyle(candidate);
      const rect = candidate.getBoundingClientRect();
      if (
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        style.opacity !== "0" &&
        rect.width >= 12 &&
        rect.height >= 12 &&
        rect.bottom > 0 &&
        rect.right > 0 &&
        rect.top < window.innerHeight &&
        rect.left < window.innerWidth
      ) {
        return { element: candidate, rect };
      }
    }
    return null;
  }

  function scheduleSync() {
    if (syncFrame || phase !== "tour") return;
    syncFrame = window.requestAnimationFrame(() => {
      syncFrame = 0;
      updateSpotlight();
    });
  }

  function updateSpotlight() {
    if (phase !== "tour") return;
    const step = steps[stepIndex];
    const target = step && visibleTarget(step.selector);
    if (!target) {
      spotlight.hidden = true;
      notice.hidden = false;
      notice.textContent = "Aviso: o alvo desta etapa não está visível. Você pode continuar usando Próximo.";
      tour.classList.remove("is-top");
      return;
    }

    const pad = 8;
    const rect = target.rect;
    spotlight.hidden = false;
    spotlight.style.top = `${Math.max(4, Math.round(rect.top - pad))}px`;
    spotlight.style.left = `${Math.max(4, Math.round(rect.left - pad))}px`;
    spotlight.style.width = `${Math.max(12, Math.round(rect.width + pad * 2))}px`;
    spotlight.style.height = `${Math.max(12, Math.round(rect.height + pad * 2))}px`;
    notice.hidden = true;
    tour.classList.toggle("is-top", rect.bottom > window.innerHeight * 0.62);
  }

  function renderStep() {
    const step = steps[stepIndex];
    if (!step) return;
    stepLabel.textContent = `Etapa ${stepIndex + 1} de ${steps.length}`;
    title.textContent = step.title;
    body.textContent = step.body;
    progress.style.width = `${Math.round(((stepIndex + 1) / steps.length) * 100)}%`;
    previous.disabled = stepIndex === 0;
    next.textContent = stepIndex === steps.length - 1 ? "Concluir" : "Próximo";
    updateSpotlight();
  }

  function restoreFocus() {
    const target = returnFocus;
    returnFocus = null;
    if (target && target.isConnected && typeof target.focus === "function") {
      window.queueMicrotask(() => target.focus({ preventScroll: true }));
    }
  }

  function close(reason) {
    phase = "closed";
    root.hidden = true;
    root.dataset.phase = phase;
    spotlight.hidden = true;
    if (syncFrame) {
      window.cancelAnimationFrame(syncFrame);
      syncFrame = 0;
    }
    if (reason) writeState(reason);
    restoreFocus();
  }

  function openWelcome(opener) {
    if (firstVisitTimer) {
      window.clearTimeout(firstVisitTimer);
      firstVisitTimer = undefined;
    }
    const active = opener instanceof HTMLElement ? opener : document.activeElement;
    returnFocus = active instanceof HTMLElement && active !== document.body ? active : null;
    phase = "welcome";
    root.hidden = false;
    root.dataset.phase = phase;
    welcome.hidden = false;
    tour.hidden = true;
    window.setTimeout(() => root.querySelector(".ch-onboarding-start")?.focus(), 0);
  }

  function start() {
    writeState("started");
    phase = "tour";
    stepIndex = 0;
    root.hidden = false;
    root.dataset.phase = phase;
    welcome.hidden = true;
    tour.hidden = false;
    renderStep();
    window.setTimeout(() => next.focus(), 0);
  }

  function advance() {
    if (stepIndex >= steps.length - 1) {
      close("done");
      return;
    }
    stepIndex += 1;
    renderStep();
  }

  function back() {
    stepIndex = Math.max(0, stepIndex - 1);
    renderStep();
  }

  function mount() {
    if (root || !document.body) return;
    root = make("div", "ch-onboarding-root");
    root.id = ROOT_ID;
    root.hidden = true;
    root.dataset.phase = phase;

    backdrop = make("button", "ch-onboarding-backdrop");
    backdrop.type = "button";
    backdrop.tabIndex = -1;
    backdrop.setAttribute("aria-label", "Fechar guia");
    backdrop.onclick = () => close("skipped");

    spotlight = make("div", "ch-onboarding-spotlight");
    spotlight.hidden = true;
    spotlight.setAttribute("aria-hidden", "true");

    welcome = make("section", "ch-onboarding-card ch-onboarding-welcome");
    welcome.setAttribute("role", "dialog");
    welcome.setAttribute("aria-modal", "true");
    welcome.setAttribute("aria-labelledby", "cathorizon-onboarding-welcome-title");
    const welcomeTitle = make("h2", "ch-onboarding-title", "Bem-vindo ao CatHorizon");
    welcomeTitle.id = "cathorizon-onboarding-welcome-title";
    welcome.append(
      welcomeTitle,
      make("p", "ch-onboarding-copy", "Este guia apresenta pontos principais da interface em poucos passos."),
    );
    const welcomeActions = make("div", "ch-onboarding-actions");
    const skip = make("button", "ch-onboarding-button ch-onboarding-button-muted", "Agora não");
    skip.type = "button";
    skip.onclick = () => close("skipped");
    const startButton = make("button", "ch-onboarding-button ch-onboarding-start", "Começar guia");
    startButton.type = "button";
    startButton.onclick = start;
    welcomeActions.append(skip, startButton);
    welcome.append(welcomeActions);

    tour = make("section", "ch-onboarding-card ch-onboarding-tour");
    tour.setAttribute("role", "dialog");
    tour.setAttribute("aria-modal", "true");
    tour.setAttribute("aria-labelledby", "cathorizon-onboarding-title");
    const tourHeader = make("div", "ch-onboarding-header");
    const headerText = make("div");
    stepLabel = make("p", "ch-onboarding-step");
    title = make("h2", "ch-onboarding-title");
    title.id = "cathorizon-onboarding-title";
    headerText.append(stepLabel, title);
    const closeButton = make("button", "ch-onboarding-close", "Fechar");
    closeButton.type = "button";
    closeButton.onclick = () => close("skipped");
    tourHeader.append(headerText, closeButton);
    body = make("p", "ch-onboarding-copy");
    notice = make("p", "ch-onboarding-notice");
    notice.setAttribute("role", "status");
    progress = make("span", "ch-onboarding-progress-value");
    const progressTrack = make("div", "ch-onboarding-progress");
    progressTrack.setAttribute("aria-hidden", "true");
    progressTrack.append(progress);
    const controls = make("div", "ch-onboarding-actions");
    previous = make("button", "ch-onboarding-button ch-onboarding-button-muted", "Anterior");
    previous.type = "button";
    previous.onclick = back;
    next = make("button", "ch-onboarding-button", "Próximo");
    next.type = "button";
    next.onclick = advance;
    controls.append(previous, next);
    tour.append(tourHeader, body, notice, progressTrack, controls);

    root.append(backdrop, spotlight, welcome, tour);
    document.body.append(root);

    window.addEventListener("resize", scheduleSync);
    window.addEventListener("scroll", scheduleSync, true);
    window.addEventListener("keydown", (event) => {
      if (phase === "closed") return;
      if (event.key === "Escape") {
        event.preventDefault();
        close("skipped");
      } else if (event.key === "Tab") {
        const card = phase === "welcome" ? welcome : tour;
        const focusable = [...card.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
          .filter((node) => !node.closest("[hidden]") && node.getClientRects().length > 0);
        if (!focusable.length) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || !card.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !card.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      } else if (phase === "tour" && !(event.target instanceof Element && event.target.closest("input,textarea,select,button,a[href],[contenteditable='true']")) && event.key === "ArrowLeft") {
        event.preventDefault();
        back();
      } else if (phase === "tour" && !(event.target instanceof Element && event.target.closest("input,textarea,select,button,a[href],[contenteditable='true']")) && event.key === "ArrowRight") {
        event.preventDefault();
        advance();
      }
    });
    window.addEventListener("cathorizon:onboarding-open", openWelcome);

    window.__CATHORIZON_ONBOARDING__ = Object.freeze({ open: openWelcome });
    if (!readState()) {
      firstVisitTimer = window.setTimeout(openWelcome, 500);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
})();
