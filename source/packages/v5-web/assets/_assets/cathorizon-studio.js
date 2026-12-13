import { startUiPreferencesSync, getUiPreferencesSync } from "./cathorizon-client-integrations.js";

/* CatHorizon Studio 0.2.0 — Modular Web UI Enhancement Layer
 * CSP 'self' compliant ES module; zero mutation to recovered SolidJS chunks.
 * Safe DOM helpers (textContent only for all dynamic/API strings) to prevent XSS.
 */
(() => {
  "use strict";
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.__CATHORIZON_STUDIO__ && typeof window.__CATHORIZON_STUDIO__.dispose === "function") {
    window.__CATHORIZON_STUDIO__.dispose();
  }

  const STORAGE_KEY = "cathorizon.studio.state.v1";

  const DEFAULT_STATE = {
    theme: "default",
    customTheme: {
      scheme: "dark",
      bg: "#0b0e14",
      panel: "#121824",
      accent: "#a78bfa",
      text: "#f1f5f9",
      line: "#243044",
      font: "default",
      radius: "default",
      size: "default",
      glow: false,
    },
    ascii: {
      enabled: false,
      scene: "catnap",
      ramp: "ascii",
      scale: "normal",
      intensity: 85,
      paused: false,
      frosted: true,
    },
    wallpaper: {
      enabled: false,
      opacity: 85,
      blur: 0,
      dim: 35,
      fit: "cover",
      rev: "",
      mime: "",
      file: "",
      name: "",
    },
    prism: { enabled: false, intensity: 80 },
    mascot: {
      enabled: false,
      primary: "cat",
      secondary: "",
      duo: false,
      scale: 1,
      position: "right",
      glow: true,
    },
    hud: { enabled: false, showHomeCard: false },
    promptEnhancer: { enabled: false, mode: "auto" },
    media: { enabled: true, source: "auto" },
  };

  const THEME_PRESETS = [
    { id: "default", name: "Padrão CatHorizon", desc: "Visual original do CatHorizon sem alterações.", scheme: "dark", p: ["#08080a", "#141418", "#a78bfa", "#f1f5f9"] },
    { id: "cathorizon-obsidian", name: "CatHorizon Obsidian", desc: "Preto profundo, bordas translúcidas e destaque azul-violeta.", scheme: "dark", p: ["#05070b", "#0a0f18", "#38bdf8", "#f1f5f9"], full: { bg: "#05070b", deep: "#030407", panel: "#0a0f18", raised: "#111927", hover: "#182336", line: "#1e2d45", strong: "#38bdf8", text: "#f1f5f9", muted: "#94a3b8", faint: "#64748b", accent: "#38bdf8", secondary: "#7dd3fc", onAccent: "#030712" } },
    { id: "cathorizon-daylight", name: "CatHorizon Daylight", desc: "Superfície clara arquitetônica com contraste descansado.", scheme: "light", p: ["#f4f7fb", "#ffffff", "#0ea5e9", "#090d16"], full: { bg: "#f4f7fb", deep: "#eaf0f7", panel: "#ffffff", raised: "#f1f5f9", hover: "#e2e8f0", line: "#cbd5e1", strong: "#0284c7", text: "#090d16", muted: "#475569", faint: "#64748b", accent: "#0ea5e9", secondary: "#090d16", onAccent: "#ffffff" } },
    { id: "aurora", name: "Aurora", desc: "Verde boreal, menta e a tranquilidade da meia-noite.", scheme: "dark", p: ["#0b1718", "#122325", "#84e5c0", "#e0f4ef"], full: { bg: "#0b1718", deep: "#071011", panel: "#122325", raised: "#193033", hover: "#224044", line: "#29464a", strong: "#3d666a", text: "#e0f4ef", muted: "#a1bfba", faint: "#789b96", accent: "#84e5c0", secondary: "#8fcfdf", onAccent: "#08231b" } },
    { id: "nebula", name: "Nebula", desc: "Índigo profundo com luzes violeta e azul glacial.", scheme: "dark", p: ["#10101f", "#19192c", "#b8a1ff", "#eeebff"], full: { bg: "#10101f", deep: "#0a0a15", panel: "#19192c", raised: "#23233b", hover: "#2e2e49", line: "#373750", strong: "#535374", text: "#eeebff", muted: "#b5afd2", faint: "#9189b0", accent: "#b8a1ff", secondary: "#8ec8f5", onAccent: "#1b1236" } },
    { id: "ember", name: "Ember", desc: "Carvão quente, cobre e pontos de luz âmbar.", scheme: "dark", p: ["#19130f", "#251c16", "#f4b97a", "#f7eadb"], full: { bg: "#19130f", deep: "#100c09", panel: "#251c16", raised: "#30251c", hover: "#403025", line: "#4b392c", strong: "#6d503a", text: "#f7eadb", muted: "#c8b19c", faint: "#a98d76", accent: "#f4b97a", secondary: "#e38d77", onAccent: "#301d0a" } },
    { id: "rose", name: "Rose Quartz", desc: "Bordô aveludado, rosa suave e detalhes champanhe.", scheme: "dark", p: ["#1a111b", "#291b2a", "#f2b1d2", "#f7e8f3"], full: { bg: "#1a111b", deep: "#100b12", panel: "#291b2a", raised: "#352336", hover: "#452d45", line: "#51344e", strong: "#74506c", text: "#f7e8f3", muted: "#cbb0c5", faint: "#ad89a6", accent: "#f2b1d2", secondary: "#d6b5f5", onAccent: "#321329" } },
    { id: "porcelain", name: "Porcelain", desc: "Papel claro, azul cerâmico e contraste suave.", scheme: "light", p: ["#f4f1eb", "#fffcf7", "#315e9a", "#292e37"], full: { bg: "#f4f1eb", deep: "#e9e5dd", panel: "#fffcf7", raised: "#ede9e1", hover: "#e2e7eb", line: "#d1cec6", strong: "#aaa9a2", text: "#292e37", muted: "#59616c", faint: "#737b85", accent: "#315e9a", secondary: "#7b559d", onAccent: "#ffffff" } },
    { id: "custom", name: "Personalizado", desc: "Suas próprias cores, fonte, raio e brilho.", scheme: "dark", p: ["#0b0e14", "#121824", "#a78bfa", "#f1f5f9"] },
  ];

  const MASCOT_OPTIONS = [
    { id: "cat", label: "Gato CatHorizon" },
    { id: "dog", label: "Cachorro" },
    { id: "dragon", label: "Dragon" },
    { id: "whale", label: "Whale" },
    { id: "wizard", label: "Wizard" },
    { id: "clawd", label: "Clawd" },
    { id: "cowboy", label: "Cowboy" },
    { id: "shades", label: "Shades" },
  ];

  const PET_PALS = {
    cat:    { "#": "#a78bfa", s: "#7c3aed", o: "#141413", a: "#f472b6", h: "#e9d5ff" },
    dog: { "#": "#d6b28a", s: "#8d6145", o: "#141413", a: "#f472b6", h: "#f5e6cf" },
    dragon: { "#": "#cbd5e1", s: "#8fa1c0", o: "#1e1936", a: "#38bdf8", h: "#a855f7" },
    whale:  { "#": "#4e8cff", s: "#2f63d6", o: "#141413", a: "#bae6fd", h: "#38bdf8" },
    wizard: { "#": "#8a74cf", s: "#654ea8", o: "#141413", a: "#fde047", h: "#4c1d95" },
    clawd:  { "#": "#d97757", s: "#b55c3f", o: "#141413", a: "#f0a689", h: "#8b5e3c" },
    cowboy: { "#": "#d97757", s: "#b55c3f", o: "#141413", a: "#f5c26b", h: "#8b5e3c" },
    shades: { "#": "#e0896b", s: "#ba664a", o: "#111827", a: "#38bdf8", h: "#111827" },
  };

  // --- Safe DOM Helpers (never innerHTML with untrusted values) ---
  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs && typeof attrs === "object") {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === "className") node.className = String(v);
        else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
        else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === "dataset" && typeof v === "object") {
          for (const [dk, dv] of Object.entries(v)) {
            if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
          }
        } else if (k === "checked" || k === "disabled" || k === "hidden" || k === "value" || k === "selected") {
          node[k] = v;
        } else {
          node.setAttribute(k, v === true ? "" : String(v));
        }
      }
    }
    for (const child of children.flat()) {
      if (child === undefined || child === null || child === false) continue;
      node.appendChild(typeof child === "string" || typeof child === "number" ? document.createTextNode(String(child)) : child);
    }
    return node;
  }

  function setChildren(node, ...children) {
    node.replaceChildren(
      ...children
        .flat()
        .filter((c) => c !== undefined && c !== null && c !== false)
        .map((c) => (typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c)),
    );
  }

  function svgEl(viewBox, paths) {
    const ns = "http://www.w3.org/2000/svg";
    const s = document.createElementNS(ns, "svg");
    s.setAttribute("viewBox", viewBox);
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("fill", "none");
    for (const p of paths) {
      const n = document.createElementNS(ns, p.t || "path");
      for (const [k, v] of Object.entries(p)) {
        if (k === "t") continue;
        n.setAttribute(k, String(v));
      }
      s.appendChild(n);
    }
    return s;
  }

  const ICONS = {
    studio: () => svgEl("0 0 24 24", [
      { d: "M12 2.5 14.3 8.4 20.5 9.2 15.8 13.3 17.2 19.5 12 16.2 6.8 19.5 8.2 13.3 3.5 9.2 9.7 8.4Z", stroke: "currentColor", "stroke-width": "1.7", "stroke-linejoin": "round" },
    ]),
    music: () => svgEl("0 0 24 24", [
      { d: "M9 18V6l11-2v12", stroke: "currentColor", "stroke-width": "1.7", "stroke-linecap": "round", "stroke-linejoin": "round" },
      { t: "circle", cx: "6.5", cy: "18", r: "2.5", stroke: "currentColor", "stroke-width": "1.7" },
      { t: "circle", cx: "17.5", cy: "16", r: "2.5", stroke: "currentColor", "stroke-width": "1.7" },
    ]),
    prev: () => svgEl("0 0 24 24", [{ d: "M5 5h3v14H5zm14 0L9 12l10 7Z", fill: "currentColor" }]),
    next: () => svgEl("0 0 24 24", [{ d: "M16 5h3v14h-3zM5 5l10 7-10 7Z", fill: "currentColor" }]),
    play: () => svgEl("0 0 24 24", [{ d: "m8 5 12 7-12 7Z", fill: "currentColor" }]),
    pause: () => svgEl("0 0 24 24", [{ d: "M7 5h4v14H7zm6 0h4v14h-4Z", fill: "currentColor" }]),
  };

  function fmtTok(n) {
    const v = Number(n) || 0;
    if (v >= 1e9) return (v / 1e9).toFixed(2) + "B";
    if (v >= 1e6) return (v / 1e6).toFixed(1) + "M";
    if (v >= 1e3) return (v / 1e3).toFixed(1) + "k";
    return String(Math.round(v));
  }

  function fmtSec(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  function hexRgb(h) {
    const clean = /^#[0-9a-f]{6}$/i.test(h || "") ? h : "#0b0e14";
    return [parseInt(clean.slice(1, 3), 16), parseInt(clean.slice(3, 5), 16), parseInt(clean.slice(5, 7), 16)];
  }

  function rgba(hex, alpha) {
    const [r, g, b] = hexRgb(hex);
    return `rgba(${r},${g},${b},${alpha.toFixed(2)})`;
  }

  function mixHex(h1, h2, t) {
    const [r1, g1, b1] = hexRgb(h1);
    const [r2, g2, b2] = hexRgb(h2);
    const c = (a, b) => Math.max(0, Math.min(255, Math.round(a + (b - a) * t))).toString(16).padStart(2, "0");
    return "#" + c(r1, r2) + c(g1, g2) + c(b1, b2);
  }

  function onColor(hex) {
    const [r, g, b] = hexRgb(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.56 ? "#090d14" : "#ffffff";
  }

  async function apiJson(url, opts = {}) {
    const res = await fetch(url, {
      cache: "no-store",
      ...opts,
      headers: {
        ...(opts.body && !(opts.body instanceof ArrayBuffer) && !(opts.body instanceof Uint8Array)
          ? { "content-type": "application/json" }
          : {}),
        ...(opts.headers || {}),
      },
    });
    let data = null;
    try { data = await res.json(); } catch {}
    return { ok: res.ok, status: res.status, data };
  }

  function mergeState(base, patch) {
    const next = structuredClone(base);
    if (!patch || typeof patch !== "object") return next;
    if (typeof patch.theme === "string") next.theme = patch.theme;
    for (const k of ["customTheme", "ascii", "wallpaper", "prism", "mascot", "hud", "media", "promptEnhancer"]) {
      if (patch[k] && typeof patch[k] === "object") Object.assign(next[k], patch[k]);
    }
    return next;
  }

  // --- Shared Runtime State ---
  let disposed = false;
  let state = structuredClone(DEFAULT_STATE);
  try {
    const cached = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (cached && typeof cached === "object") state = mergeState(DEFAULT_STATE, cached);
  } catch {}

  let winBlurred = typeof document.hasFocus === "function" ? !document.hasFocus() : false;
  const reducedMotion = () =>
    document.documentElement.dataset.motion === "reduce" ||
    (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  // --- Dynamic Theme / Frosted Glass Style Layer ---
  const dynStyle = document.createElement("style");
  dynStyle.id = "cathorizon-studio-theme-css";
  document.head.appendChild(dynStyle);

  // --- Wallpaper & ASCII Background Nodes ---
  const wpBox = el("div", { id: "ch-st-wp-bg", "aria-hidden": "true" });
  const wpImg = el("div", { className: "ch-st-wp-img" });
  const wpDim = el("div", { className: "ch-st-wp-dim" });
  wpBox.append(wpImg, wpDim);

  const asciiCanvas = el("canvas", { id: "ch-st-ascii-bg", "aria-hidden": "true" });
  const asciiCtx = asciiCanvas.getContext("2d");

  function attachBgNodes() {
    if (!document.body) return;
    if (!wpBox.isConnected) document.body.insertBefore(wpBox, document.body.firstChild);
    if (!asciiCanvas.isConnected) document.body.insertBefore(asciiCanvas, wpBox.nextSibling);
  }

  let wpBlobUrl = "";
  let wpLoadedRev = "";
  function releaseWallpaperBlob() {
    if (wpBlobUrl) {
      try { URL.revokeObjectURL(wpBlobUrl); } catch {}
      wpBlobUrl = "";
    }
    wpLoadedRev = "";
    wpImg.style.backgroundImage = "none";
  }

  let asciiMod = null;
  let asciiLoading = null;
  async function loadAsciiEngine() {
    if (asciiMod) return asciiMod;
    if (!asciiLoading) {
      asciiLoading = import("/_assets/cathorizon-ascii-scenes.js")
        .then((m) => { asciiMod = m; return m; })
        .catch(() => null);
    }
    return asciiLoading;
  }

  function buildPaletteFromState() {
    if (state.theme === "custom") {
      const c = state.customTheme;
      const dark = c.scheme !== "light";
      return {
        scheme: dark ? "dark" : "light",
        bg: c.bg,
        deep: mixHex(c.bg, dark ? "#000000" : "#dce3ec", 0.35),
        panel: c.panel,
        raised: mixHex(c.panel, dark ? "#ffffff" : "#000000", dark ? 0.06 : 0.03),
        hover: mixHex(c.panel, c.accent, 0.14),
        line: c.line,
        strong: mixHex(c.line, c.accent, 0.45),
        text: c.text,
        muted: mixHex(c.text, c.bg, 0.34),
        faint: mixHex(c.text, c.bg, 0.52),
        accent: c.accent,
        secondary: mixHex(c.accent, dark ? "#ffffff" : "#000000", 0.25),
        onAccent: onColor(c.accent),
      };
    }
    const found = THEME_PRESETS.find((t) => t.id === state.theme);
    return found && found.full ? { scheme: found.scheme, ...found.full } : null;
  }

  function buildDynamicCss() {
    const parts = [];
    const wpActive = Boolean(state.wallpaper.enabled && state.wallpaper.file);
    const asciiActive = Boolean(!wpActive && state.ascii.enabled);
    const pal = buildPaletteFromState();

    if (pal) {
      const vars = {
        "--background-base": pal.bg,
        "--background-stronger": pal.bg,
        "--v2-background-bg-base": pal.bg,
        "--background-strong": pal.deep,
        "--v2-background-bg-deep": pal.deep,
        "--background-weak": pal.panel,
        "--surface-base": pal.panel,
        "--surface-raised-base": pal.panel,
        "--input-base": pal.panel,
        "--v2-background-bg-layer-01": pal.panel,
        "--surface-raised-strong": pal.raised,
        "--surface-float-base": pal.raised,
        "--v2-background-bg-layer-02": pal.raised,
        "--surface-raised-stronger": pal.hover,
        "--v2-background-bg-layer-03": pal.hover,
        "--v2-background-bg-layer-04": pal.line,
        "--text-base": pal.text,
        "--text-strong": pal.text,
        "--v2-text-text-base": pal.text,
        "--v2-icon-icon-base": pal.text,
        "--text-weak": pal.muted,
        "--v2-text-text-muted": pal.muted,
        "--v2-icon-icon-muted": pal.muted,
        "--text-weaker": pal.faint,
        "--v2-text-text-faint": pal.faint,
        "--border-base": pal.line,
        "--v2-border-border-base": pal.line,
        "--v2-border-border-muted": pal.line,
        "--border-strong-base": pal.strong,
        "--v2-border-border-strong": pal.strong,
        "--border-focus": pal.accent,
        "--text-interactive-base": pal.accent,
        "--v2-text-text-accent": pal.accent,
        "--v2-background-bg-accent": pal.accent,
        "--v2-text-text-inverse": pal.onAccent,
        "--text-on-brand-base": pal.onAccent,
      };
      const body = Object.entries(vars).map(([k, v]) => `${k}:${v}!important`).join(";");
      parts.push(`html[data-ch-theme]{color-scheme:${pal.scheme};${body}}`);
      parts.push(`html[data-ch-theme] body{background:${pal.bg};color:${pal.text}}`);
    }

    if (state.theme === "custom") {
      const c = state.customTheme;
      const fonts = {
        inter: '"Inter","Segoe UI",system-ui,sans-serif',
        segoe: '"Segoe UI",system-ui,sans-serif',
        mono: '"JetBrains Mono","Cascadia Mono",Consolas,monospace',
      };
      const radii = { sharp: "4px", round: "16px" };
      const sizes = { compact: "12.5px", large: "14.5px" };
      if (fonts[c.font]) parts.push(`html[data-ch-theme="custom"] body{font-family:${fonts[c.font]}!important}`);
      if (sizes[c.size]) parts.push(`html[data-ch-theme="custom"] body{font-size:${sizes[c.size]}!important}`);
      if (radii[c.radius]) parts.push(`html[data-ch-theme="custom"] [data-component=composer],html[data-ch-theme="custom"] button{border-radius:${radii[c.radius]}!important}`);
      if (c.glow) parts.push(`html[data-ch-theme="custom"] [data-component=composer]{box-shadow:0 0 28px ${c.accent}33!important;border-color:${c.accent}88!important}`);
    }

    if (wpActive || (asciiActive && state.ascii.frosted)) {
      const asciiTheme = asciiActive && asciiMod && asciiMod.ASCII_BY_ID ? asciiMod.ASCII_BY_ID[state.ascii.scene] : null;
      const light = asciiTheme ? Boolean(asciiTheme.light) : pal ? pal.scheme === "light" : false;
      const panelHex = asciiTheme ? asciiTheme.panel : pal ? pal.panel : "#0f1218";
      const cardHex = asciiTheme ? asciiTheme.card : pal ? pal.raised : "#151924";
      const chromeHex = asciiTheme ? asciiTheme.chrome : pal ? pal.deep : "#0b0e14";
      const borderHex = asciiTheme ? asciiTheme.border : pal ? pal.line : "#2a3242";
      const panelGlass = rgba(panelHex, light ? 0.46 : 0.42);
      const chromeGlass = rgba(chromeHex, light ? 0.6 : 0.56);
      const cardGlass = rgba(cardHex, light ? 0.82 : 0.78);
      const dialogGlass = rgba(panelHex, light ? 0.92 : 0.9);
      const glassVars = [
        `--background-base:transparent!important`,
        `--background-stronger:transparent!important`,
        `--v2-background-bg-base:transparent!important`,
        `--background-strong:${chromeGlass}!important`,
        `--v2-background-bg-deep:${chromeGlass}!important`,
        `--background-weak:${panelGlass}!important`,
        `--surface-base:${panelGlass}!important`,
        `--v2-background-bg-layer-01:${panelGlass}!important`,
        `--surface-raised-base:${cardGlass}!important`,
        `--surface-raised-strong:${cardGlass}!important`,
        `--surface-float-base:${cardGlass}!important`,
        `--input-base:${cardGlass}!important`,
        `--v2-background-bg-layer-02:${cardGlass}!important`,
      ].join(";");
      parts.push(`html[data-ch-bg-active="1"]{${glassVars}}`);
      parts.push(`html[data-ch-bg-active="1"] body{background:transparent!important}`);
      parts.push(`html[data-ch-bg-active="1"] #root,html[data-ch-bg-active="1"] main{position:relative;z-index:1;background:transparent!important}`);
      parts.push(`html[data-ch-bg-active="1"] [data-component=composer]{background:${cardGlass}!important;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-color:${borderHex}!important}`);
      parts.push(`html[data-ch-bg-active="1"] [role=dialog]:not(.ch-st-modal):not(.ch-md-panel),html[data-ch-bg-active="1"] [data-component=menu-v2-content],html[data-ch-bg-active="1"] [data-composer-pill]{background:${dialogGlass}!important;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}`);
    }

    return parts.join("\n");
  }

  // --- ASCII Full-Screen Background Loop (anti-RAM-leak) ---
  let asciiRaf = 0;
  let asciiLastTick = 0;
  let asciiElapsed = 0;

  function stopAsciiLoop(clearCanvas) {
    if (asciiRaf) {
      cancelAnimationFrame(asciiRaf);
      asciiRaf = 0;
    }
    asciiLastTick = 0;
    if (clearCanvas) {
      asciiCanvas.style.display = "none";
      if (asciiCanvas.width || asciiCanvas.height) {
        asciiCanvas.width = 0;
        asciiCanvas.height = 0;
      }
    }
  }

  function stepAscii(now) {
    asciiRaf = 0;
    if (disposed || !state.ascii.enabled || (state.wallpaper.enabled && state.wallpaper.file)) {
      stopAsciiLoop(true);
      return;
    }
    if (document.hidden || winBlurred || !asciiMod || !asciiCtx) return;
    const isReduced = reducedMotion();
    if (!asciiLastTick) asciiLastTick = now;
    const dt = now - asciiLastTick;
    if (dt >= 42 || asciiElapsed === 0) {
      asciiLastTick = now;
      if (!state.ascii.paused && !isReduced) asciiElapsed += Math.min(dt, 120) / 1000;
      const w = window.innerWidth || 1280;
      const h = window.innerHeight || 800;
      if (asciiCanvas.width !== w || asciiCanvas.height !== h) {
        asciiCanvas.width = w;
        asciiCanvas.height = h;
      }
      asciiCtx.setTransform(1, 0, 0, 1, 0, 0);
      const comp = document.querySelector("[data-component=composer]");
      let calm = null;
      if (comp) {
        const r = comp.getBoundingClientRect();
        if (r.width > 180) calm = { l: Math.max(0, r.left - 24), r: Math.min(w, r.right + 24), t: 40 };
      }
      const themeObj = (asciiMod.ASCII_BY_ID && asciiMod.ASCII_BY_ID[state.ascii.scene]) || asciiMod.ASCII_THEMES[0];
      try {
        asciiMod.drawAsciiScene(
          asciiCtx,
          w,
          h,
          themeObj,
          asciiElapsed,
          Math.max(0.2, Math.min(1, (state.ascii.intensity || 85) / 100)),
          calm,
          { glyphs: state.ascii.ramp || "ascii", scale: state.ascii.scale || "normal" },
        );
      } catch {}
    }
    if (!state.ascii.paused && !isReduced) {
      asciiRaf = requestAnimationFrame(stepAscii);
    }
  }

  function syncAsciiBackground() {
    const wpActive = Boolean(state.wallpaper.enabled && state.wallpaper.file);
    if (!state.ascii.enabled || wpActive) {
      stopAsciiLoop(true);
      return;
    }
    attachBgNodes();
    asciiCanvas.style.display = "block";
    if (!asciiMod) {
      loadAsciiEngine().then((mod) => {
        if (mod && !disposed && state.ascii.enabled && !(state.wallpaper.enabled && state.wallpaper.file)) {
          dynStyle.textContent = buildDynamicCss();
          if (!document.hidden && !winBlurred) asciiRaf = requestAnimationFrame(stepAscii);
        }
      });
      return;
    }
    if (!document.hidden && !winBlurred) {
      if (asciiRaf) cancelAnimationFrame(asciiRaf);
      asciiLastTick = 0;
      asciiRaf = requestAnimationFrame(stepAscii);
    }
  }

  function syncWallpaperBackground() {
    const wp = state.wallpaper;
    if (!wp.enabled || !wp.file) {
      wpBox.style.display = "none";
      releaseWallpaperBlob();
      return;
    }
    attachBgNodes();
    wpBox.style.display = "block";
    const fit = wp.fit === "contain" ? "contain" : wp.fit === "center" ? "auto" : "cover";
    const blur = Math.max(0, Math.min(24, Number(wp.blur) || 0));
    const op = Math.max(10, Math.min(100, Number(wp.opacity) || 85)) / 100;
    const dim = Math.max(0, Math.min(85, Number(wp.dim) || 35)) / 100;
    wpImg.style.backgroundSize = fit;
    wpImg.style.opacity = String(op);
    wpImg.style.filter = blur > 0 ? `blur(${blur}px)` : "none";
    wpImg.style.transform = blur > 0 ? "scale(1.06)" : "none";
    wpDim.style.background = `rgba(0,0,0,${dim})`;
    const rev = wp.rev || "1";
    if (wpLoadedRev === rev && wpBlobUrl) return;
    wpLoadedRev = rev;
    fetch("/_larpcode/studio/wallpaper?v=" + encodeURIComponent(rev), { cache: "no-store" })
      .then((r) => (r.ok ? r.blob() : null))
      .then((blob) => {
        if (!blob || disposed) return;
        if (wpBlobUrl) { try { URL.revokeObjectURL(wpBlobUrl); } catch {} }
        wpBlobUrl = URL.createObjectURL(blob);
        wpImg.style.backgroundImage = `url("${wpBlobUrl}")`;
      })
      .catch(() => {});
  }

  // --- Pixel-Art Mascots, Prismatic Composer Rim & Token HUD ---
  const petSlots = [];
  let petStep = 0;
  let typingUntil = 0;
  let mouseX = -9999;
  let mouseY = -9999;
  let moveQueued = false;
  let usageStats = null;
  let hudDrawerOpen = false;

  const mascotDock = el("div", { className: "ch-pr-mascot-dock" });
  const hudPill = el("button", {
    type: "button",
    className: "ch-pr-hud-pill",
    title: "Uso de tokens & atividade (CatHorizon Studio)",
    onClick: (e) => {
      e.stopPropagation();
      hudDrawerOpen = !hudDrawerOpen;
      hudDrawer.style.display = hudDrawerOpen ? "block" : "none";
      if (hudDrawerOpen) {
        renderHudDrawer();
        fetchUsageStats();
      }
    },
  });
  const hudDrawer = el("div", { className: "ch-pr-drawer" });

  // Original CatHorizon companion artwork. Paths use a 96 × 88 logical canvas;
  // ears, muzzles, paws and tails have separate silhouettes for each species.
  const companionPaths = new Map();
  function companionPath(ctx, data, fill, stroke, width = 2) {
    let path = companionPaths.get(data);
    if (!path) {
      path = new Path2D(data);
      companionPaths.set(data, path);
    }
    if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(path); }
  }

  function companionOval(ctx, x, y, rx, ry, fill, stroke, width = 2) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }

  function drawCompanion(canvas, kind, blink, step, jump, scale, activity = {}) {
    const width = Math.round(60 * scale);
    const height = Math.round(55 * scale);
    const density = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const bitmapWidth = Math.round(width * density);
    const bitmapHeight = Math.round(height * density);
    if (canvas.width !== bitmapWidth || canvas.height !== bitmapHeight) {
      canvas.width = bitmapWidth;
      canvas.height = bitmapHeight;
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(canvas.width / 96, 0, 0, canvas.height / 88, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const cat = kind === "cat";
    const ink = cat ? "#101319" : "#51372b";
    const fur = cat ? "#1c2129" : "#e8b679";
    const shade = cat ? "#343d49" : "#c68b50";
    const cream = cat ? "#fafbf9" : "#fff0d7";
    const sleeping = activity.mode === "sleeping";
    const walking = activity.mode === "walking";
    const breath = Math.sin(step * 0.16) * 0.45;
    const stride = walking ? Math.sin(step * 1.7) * 2 : 0;
    companionOval(ctx, 48, 83, jump ? 23 : 29, 2.5, "rgba(30, 24, 44, 0.18)");
    ctx.save();
    ctx.translate(0, jump ? -4 : 0);

    // The cat curls a long tail; the dog wags a shorter, rounded tail.
    ctx.save();
    ctx.translate(67, 67);
    ctx.rotate(sleeping ? 0 : Math.sin(step * (cat ? 0.16 : 0.5)) * (cat ? 0.08 : 0.18));
    ctx.translate(-67, -67);
    if (cat) {
      companionPath(ctx, "M65 68 C81 73 88 66 88 54 C88 47 82 43 83 38 C84 34 89 35 91 40 C97 55 94 75 80 79 C74 81 67 79 63 76 Z", shade, ink);
      companionPath(ctx, "M84 38 C85 35 88 36 90 40 L92 46 Q88 48 85 45 Z", cream);
    } else {
      companionPath(ctx, "M65 64 Q77 65 80 56 Q82 51 80 46 Q79 41 83 40 Q88 39 90 45 Q96 64 81 73 Q74 77 66 74 Z", shade, ink);
      companionPath(ctx, "M80 46 Q78 41 83 40 Q88 39 90 45 L91 49 Q86 52 81 49 Z", cream);
    }
    ctx.restore();

    companionPath(ctx, "M34 58 Q23 66 25 77 Q28 83 39 81 L60 81 Q74 84 75 76 Q75 64 63 58 Z", shade, ink);
    companionOval(ctx, 49, 69 + breath, 18, 13, fur, ink);
    companionOval(ctx, 49, 71 + breath, cat ? 10 : 12, 10, cream);
    companionPath(ctx, "M36 66 L35 77 Q32 82 38 83 L44 83 Q48 82 46 77 L45 68 M53 68 L52 77 Q50 82 55 83 L61 83 Q67 82 63 77 L62 66", fur, ink, 1.8);
    companionOval(ctx, 40 + stride, 80 - Math.max(0, stride), 7, 3.6, cream, ink, 1.5);
    companionOval(ctx, 58 - stride, 80 - Math.max(0, -stride), 7, 3.6, cream, ink, 1.5);
    companionPath(ctx, "M38 80 L38 82 M42 80 L42 82 M56 80 L56 82 M60 80 L60 82", null, cat ? "#89929c" : "#c9a784", 1);

    companionPath(ctx, "M32 61 Q48 65 65 61 L64 67 Q48 72 33 67 Z", activity.autoJB ? "#bb4b87" : cat ? "#4b9ca5" : "#318d93", ink, 1.5);
    companionOval(ctx, 49, 68, 3.3, 3.8, "#f7d37b", ink, 1.1);
    companionPath(ctx, "M50 65.8 Q46.5 68 50 70.3 Q47 70.4 47 68 Q47 65.7 50 65.8", "#fff7d6");

    ctx.save();
    ctx.translate(48, 60 + breath + (sleeping ? 3 : 0));
    ctx.rotate(sleeping ? -0.07 : Math.sin(step * 0.1) * (cat ? 0.012 : 0.02));
    ctx.translate(-48, -60);
    if (cat) {
      companionPath(ctx, "M20 36 L22 11 Q22 7 26 10 L40 22 Q48 20 56 22 L70 10 Q74 7 74 12 L77 36 Q83 42 80 51 Q79 62 65 65 Q48 70 31 65 Q16 62 16 48 Q15 41 20 36 Z", fur, "#778391", 1.7);
      companionPath(ctx, "M25 15 L27 32 L37 25 Z M70 15 L60 25 L71 32 Z", "#e7a9c7", ink, 1.2);
      companionPath(ctx, "M21 39 Q25 33 28 34 M67 34 Q73 34 76 40", null, "#747f8e", 1.7);
      companionPath(ctx, "M48 23 C44 33 42 38 39 46 Q38 51 39 55 L57 55 Q58 51 57 46 C53 38 52 33 48 23 Z", cream);
      companionOval(ctx, 39, 55, 9, 6, cream);
      companionOval(ctx, 56, 55, 9, 6, cream);
      if (blink || sleeping) {
        companionPath(ctx, "M28 44 Q33 48 39 44 M57 44 Q62 48 68 44", null, cream, 2.2);
      } else {
        companionPath(ctx, "M27 43 Q32 36 40 42 Q39 50 31 48 Q28 47 27 43 Z M56 42 Q64 36 69 43 Q68 48 62 48 Q57 48 56 42 Z", "#bce8c5", ink, 1.5);
        companionOval(ctx, 34, 43, 1.8, 4.3, ink);
        companionOval(ctx, 62, 43, 1.8, 4.3, ink);
        companionOval(ctx, 32.3, 41, 1.2, 1.4, "#fffdfa");
        companionOval(ctx, 60.3, 41, 1.2, 1.4, "#fffdfa");
      }
      companionPath(ctx, "M44 51 Q48 49 52 51 L48 55 Z", "#cf83a7", ink, 1.1);
      companionPath(ctx, "M48 55 L48 57 M41 57 Q44 61 48 57 Q52 61 55 57", null, ink, 1.3);
      companionPath(ctx, "M27 52 L14 49 M27 56 L12 56 M28 60 L17 63 M68 52 L81 49 M69 56 L84 56 M67 60 L78 63", null, "#bdc5ce", 1.2);
    } else {
      companionPath(ctx, "M25 25 Q15 22 11 33 Q6 52 17 57 Q25 61 29 42 L31 29 Z M66 25 Q77 22 82 33 Q88 53 77 57 Q69 61 65 42 L62 29 Z", "#ad703e", ink, 2.2);
      companionPath(ctx, "M24 32 Q24 21 46 20 Q68 19 73 32 L76 45 Q78 58 64 64 Q47 71 31 64 Q18 60 19 47 Z", fur, ink, 2.2);
      companionPath(ctx, "M43 22 Q48 21 52 23 L55 43 Q48 48 40 43 Z", cream);
      companionPath(ctx, "M25 27 Q17 26 15 37 L14 47 M71 27 Q78 28 79 39 L80 47", null, "#dca16a", 2.8);
      companionPath(ctx, "M28 34 Q33 31 37 34 M59 34 Q63 31 68 34", null, ink, 1.6);
      if (blink || sleeping) {
        companionPath(ctx, "M28 42 Q33 46 38 42 M58 42 Q63 46 68 42", null, ink, 2.2);
      } else {
        companionOval(ctx, 33, 41, 4.6, 5.5, ink);
        companionOval(ctx, 63, 41, 4.6, 5.5, ink);
        companionOval(ctx, 31.5, 39, 1.6, 1.9, "#fffdfa");
        companionOval(ctx, 61.5, 39, 1.6, 1.9, "#fffdfa");
      }
      companionOval(ctx, 48, 54, 18, 11, cream, "#d39c64", 1.2);
      if (sleeping) {
        companionPath(ctx, "M40 57 Q48 62 56 57", null, ink, 1.4);
      } else {
        companionPath(ctx, "M39 56 Q48 66 57 56 Q52 57 48 57 Q44 57 39 56 Z", ink);
        companionPath(ctx, "M44 59 Q48 58 52 59 L52 63 Q48 69 44 63 Z", "#e99caa", ink, 1);
        companionPath(ctx, "M48 61 L48 64", null, "#bf728b", 0.9);
      }
      companionPath(ctx, "M41 49 Q48 45 55 49 Q54 54 48 55 Q42 54 41 49 Z", ink);
      companionPath(ctx, "M44 49 Q47 48 49 49", null, "#9c8177", 1.2);
      companionPath(ctx, "M48 55 L48 57 M37 54 L38 54 M58 54 L59 54", null, ink, 1.2);
    }
    ctx.restore();
    ctx.restore();
    if (sleeping) {
      companionPath(ctx, "M78 16 L85 16 L78 23 L85 23 M85 8 L90 8 L85 13 L90 13", null, cat ? "#9fa9b7" : "#bd8b54", 1.7);
    }
    if (activity.autoJB) {
      companionPath(ctx, "M10 15 L11.5 19 L16 20.5 L11.5 22 L10 26 L8.5 22 L4 20.5 L8.5 19 Z", "#efb9dc", "#96537a", 1);
    }
  }

  function getSprite(kind, blink, step, jump) {
    const base = [
      "................",
      "................",
      "..############..",
      "..############..",
      "..##o######o##..",
      "..##o######o##..",
      "..############..",
      "################",
      "################",
      "..############..",
      "...#.#....#.#...",
      "...#.#....#.#...",
      "................",
    ];
    const g = base.map((r) => r.split(""));
    if (kind === "cat") {
      g[1][2] = "#"; g[1][3] = "#"; g[1][12] = "#"; g[1][13] = "#";
      g[0][2] = "s"; g[0][13] = "s";
      g[6][14] = "#"; g[5][15] = "#"; g[4][15] = "a";
      g[7][0] = "."; g[7][1] = "."; g[8][0] = "."; g[8][1] = ".";
    } else if (kind === "dog") {
      for (let y=1;y<=5;y++) { g[y][1]="s"; g[y][2]="s"; g[y][13]="s"; g[y][14]="s"; }
      g[6][7]="o"; g[6][8]="o"; g[7][7]="a"; g[5][15]="#";
    } else if (kind === "dragon") {
      g[0][3] = "h"; g[1][3] = "h"; g[0][12] = "h"; g[1][12] = "h";
      g[6][5] = "a"; g[6][6] = "a"; g[6][9] = "a"; g[6][10] = "a";
      g[7][5] = "a"; g[7][6] = "a"; g[7][9] = "a"; g[7][10] = "a";
      g[5][15] = "h"; g[6][14] = "s";
    } else if (kind === "whale") {
      g[0][7] = "a"; g[0][8] = "a"; g[1][6] = "a"; g[1][9] = "a";
      for (let x = 4; x <= 11; x++) g[8][x] = "a";
    } else if (kind === "cowboy") {
      for (let x = 4; x <= 11; x++) g[0][x] = "h";
      for (let x = 1; x <= 14; x++) g[1][x] = "h";
      g[1][7] = "a"; g[1][8] = "a";
    } else if (kind === "shades") {
      for (let x = 3; x <= 12; x++) g[4][x] = "h";
      for (let x = 3; x <= 6; x++) g[5][x] = "h";
      for (let x = 9; x <= 12; x++) g[5][x] = "h";
      g[4][4] = "a"; g[4][10] = "a";
    } else if (kind === "wizard") {
      g[0][7] = "h"; g[0][8] = "h";
      for (let x = 5; x <= 10; x++) g[1][x] = "h";
      g[1][7] = "a";
      for (let x = 2; x <= 13; x++) g[2][x] = "h";
    }
    if (blink && kind !== "shades") {
      g[4][4] = "#"; g[4][11] = "#";
      g[5][4] = "s"; g[5][11] = "s";
    }
    if (jump) {
      g[10] = "................".split("");
      g[11] = "...#.#....#.#...".split("");
    } else if (step % 2 === 1) {
      g[11][3] = "."; g[11][12] = ".";
    }
    return g;
  }

  function drawPet(canvas, kind, blink, step, jump, scale, activity) {
    if (kind === "cat" || kind === "dog") {
      drawCompanion(canvas, kind, blink, step, jump, Math.max(0.7, Math.min(1.5, Number(scale) || 1)), activity);
      return;
    }
    const px = Math.max(2, Math.round(3 * scale));
    const w = 16 * px;
    const h = 13 * px;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    const pal = PET_PALS[kind] || PET_PALS.cat;
    const grid = getSprite(kind, blink, step, jump);
    const dy = jump ? -px : step % 4 === 2 ? -1 : 0;
    for (let y = 0; y < grid.length; y++) {
      const row = grid[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === "." || !pal[ch]) continue;
        ctx.fillStyle = pal[ch];
        ctx.fillRect(x * px, y * px + dy, px, px);
      }
    }
  }

  function findVisibleComposer() {
    // Prefer the real input surface. Older and alternative renderers do not
    // always carry the same form marker, especially after returning from Settings.
    for (const selector of [
      '[data-component="composer"]',
      '[data-component="composer-editor"]',
      '[data-slot="new-session-composer"]',
      '[data-component="dock-prompt"]:not([data-kind="question"])',
      '[data-cathorizon-pet-host]',
    ]) {
      for (const node of document.querySelectorAll(selector)) {
        if (node.closest('[aria-hidden="true"]')) continue;
        const r = visiblePetBounds(node);
        if (r && r.right - r.left > 40 && r.bottom - r.top > 20) return node;
      }
    }
    return null;
  }

  function visiblePetBounds(node) {
    if (!node || !node.isConnected || node.closest("[hidden],[inert]")) return null;
    const original = node.getBoundingClientRect();
    if (!original.width || !original.height) return null;
    const bounds = {
      left: Math.max(0, original.left), top: Math.max(0, original.top),
      right: Math.min(window.innerWidth, original.right), bottom: Math.min(window.innerHeight, original.bottom),
    };
    for (let parent = node; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || Number(style.opacity) === 0) return null;
      if (parent === node) continue;
      const r = parent.getBoundingClientRect();
      if (/hidden|clip|scroll|auto/.test(style.overflowX)) {
        bounds.left = Math.max(bounds.left, r.left);
        bounds.right = Math.min(bounds.right, r.right);
      }
      if (/hidden|clip|scroll|auto/.test(style.overflowY)) {
        bounds.top = Math.max(bounds.top, r.top);
        bounds.bottom = Math.min(bounds.bottom, r.bottom);
      }
    }
    return bounds.right > bounds.left && bounds.bottom > bounds.top ? bounds : null;
  }

  function clearMascotDock() {
    mascotDock.querySelectorAll("canvas").forEach((cv) => { cv.width = 0; cv.height = 0; });
    mascotDock.replaceChildren();
    petSlots.length = 0;
    mascotDock.dataset.sig = "";
  }

  function companionActivity(comp) {
    const host = comp?.closest("[data-cathorizon-pet-host]") || comp?.parentElement;
    const stage = host?.querySelector(".gb-dog-pet-stage[data-cathorizon-pet]");
    const toggle = comp?.querySelector('[data-slot="larpcode-abliterated-toggle"]') || document.querySelector('[data-slot="larpcode-abliterated-toggle"]');
    return {
      mode: stage?.dataset.petMode === "sleeping" ? "sleeping" : performance.now() < typingUntil || stage?.dataset.petMode === "walking" ? "walking" : "idle",
      autoJB: toggle?.getAttribute("data-jb-active") === "true" || toggle?.getAttribute("aria-pressed") === "true",
    };
  }

  function positionMascotDock() {
    if (disposed || !state.mascot.enabled) {
      mascotDock.style.display = "none";
      return;
    }
    const comp = findVisibleComposer();
    if (!comp) {
      mascotDock.style.display = "none";
      return;
    }
    // A mounted but hidden/clipped native sprite cannot replace the fallback.
    // Studio now renders both single pets and pairs with the same original art.
    const r = comp.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0 || r.bottom < 0 || r.top > window.innerHeight) {
      mascotDock.style.display = "none";
      return;
    }
    mascotDock.style.display = "flex";
    const dockW = mascotDock.offsetWidth || 60;
    const dockH = mascotDock.offsetHeight || 39;
    let left = r.right - dockW - 18;
    if (state.mascot.position === "left") left = r.left + 18;
    else if (state.mascot.position === "center") left = r.left + (r.width - dockW) / 2;
    left = Math.max(8, Math.min(window.innerWidth - dockW - 8, left));
    const top = Math.max(4, r.top - dockH + 5);
    mascotDock.style.left = Math.round(left) + "px";
    mascotDock.style.top = Math.round(top) + "px";
  }

  function syncMascots() {
    if (!document.body) return;
    document.documentElement.dataset.chPetRenderer = "studio";
    if (!mascotDock.isConnected) document.body.appendChild(mascotDock);
    if (!state.mascot.enabled) {
      if (mascotDock.dataset.sig) clearMascotDock();
      mascotDock.style.display = "none";
      return;
    }
    const desired = [state.mascot.primary || "cat"];
    if (state.mascot.duo) desired.push(state.mascot.secondary || (desired[0] === "dog" ? "cat" : "dog"));
    const sig = desired.join(",") + "|" + state.mascot.position + "|" + state.mascot.scale + "|" + (state.mascot.glow ? 1 : 0);
    if (mascotDock.dataset.sig !== sig) {
      clearMascotDock();
      mascotDock.dataset.sig = sig;
      desired.forEach((kind, idx) => {
        const label = MASCOT_OPTIONS.find((option) => option.id === kind)?.label || kind;
        const cv = el("canvas", { "data-cathorizon-pet": kind, "aria-hidden": "true" });
        const wrap = el("button", {
          type: "button",
          className: "ch-pr-pet",
          dataset: { glow: state.mascot.glow ? "1" : "0", kind, art: ["cat", "dog"].includes(kind) ? "companion" : "pixel" },
          "aria-label": label + " · Fazer carinho",
          title: label + " · Clique ou use Enter para fazer carinho",
        }, cv);
        const slot = { cv, wrap, kind, jumpUntil: 0, phase: idx * 7, lastPaint: "" };
        wrap.addEventListener("click", () => {
          slot.jumpUntil = reducedMotion() ? 0 : performance.now() + 650;
          const sp = el("span", {
            className: "ch-pr-spark",
            "aria-hidden": "true",
            style: { color: idx === 0 ? "#c084fc" : "#f472b6" },
          }, idx === 0 ? "✦" : "♥");
          sp.style.setProperty("--dx", ((Math.random() - 0.5) * 28).toFixed(0) + "px");
          wrap.appendChild(sp);
          setTimeout(() => sp.remove(), 760);
        });
        mascotDock.appendChild(wrap);
        petSlots.push(slot);
        drawPet(cv, kind, false, 0, false, state.mascot.scale || 1);
      });
    }
    positionMascotDock();
  }

  function syncComposerRim() {
    const composers = document.querySelectorAll("[data-component=composer]");
    const opacity = Math.max(0.1, Math.min(1, (state.prism.intensity || 80) / 100));
    composers.forEach((comp) => {
      let rim = comp.querySelector(":scope > .ch-pr-rim-line");
      let spot = comp.querySelector(":scope > .ch-pr-rim-spot");
      if (state.prism.enabled) {
        if (getComputedStyle(comp).position === "static") comp.classList.add("ch-pr-anchor");
        if (!rim) {
          rim = el("div", { className: "ch-pr-rim-line" });
          comp.appendChild(rim);
        }
        rim.style.opacity = String(opacity);
        if (!spot) {
          spot = el("div", { className: "ch-pr-rim-spot" });
          comp.appendChild(spot);
        }
      } else {
        comp.classList.remove("ch-pr-anchor");
        if (rim) rim.remove();
        if (spot) spot.remove();
      }
    });
  }

  function paintRimSpot() {
    moveQueued = false;
    if (disposed || !state.prism.enabled || document.hidden || winBlurred) return;
    document.querySelectorAll("[data-component=composer]").forEach((comp) => {
      const spot = comp.querySelector(":scope > .ch-pr-rim-spot");
      if (!spot) return;
      const r = comp.getBoundingClientRect();
      const near = mouseX >= r.left - 80 && mouseX <= r.right + 80 && mouseY >= r.top - 90 && mouseY <= r.bottom + 40;
      if (near) {
        spot.style.left = Math.max(20, Math.min(r.width - 20, mouseX - r.left)) + "px";
        spot.style.opacity = "0.92";
      } else if (spot.style.opacity !== "0") {
        spot.style.opacity = "0";
      }
    });
  }

  // --- Usage Analytics Normalizer (supports both camelCase & snake_case) ---
  function normalizeUsage(raw) {
    if (!raw || typeof raw !== "object") return null;
    const t = raw.totals || {};
    const sk = raw.streak || {};
    const total = Number(t.total ?? t.totalTokens ?? 0);
    const available = Boolean(raw.available ?? total > 0 ?? (Array.isArray(raw.models) && raw.models.length > 0));
    return {
      available,
      note: raw.note || "",
      totals: {
        total,
        input: Number(t.input ?? 0),
        output: Number(t.output ?? 0),
        reasoning: Number(t.reasoning ?? 0),
        cacheHitPct: Number(t.cacheHitPct ?? t.cache_hit_pct ?? 0),
        avgTps: Number(t.avgTps ?? t.avg_tps ?? 0),
        avgTtftMs: Number(t.avgTtftMs ?? t.avg_ttft_ms ?? 0),
        todayTokens: Number(t.todayTokens ?? t.today_tokens ?? 0),
        messages: Number(t.messages ?? 0),
        sessions: Number(t.sessions ?? 0),
        books: Number(t.books ?? (total > 0 ? Math.round((total / 100000) * 10) / 10 : 0)),
      },
      streak: {
        current: Number(sk.current ?? 0),
        best: Number(sk.best ?? 0),
        activeDays: Number(sk.activeDays ?? sk.active_days ?? 0),
      },
      heatmap: Array.isArray(raw.heatmap) ? raw.heatmap : [],
      models: Array.isArray(raw.models)
        ? raw.models.map((m) => ({
            id: String(m.id || m.modelId || m.name || "desconhecido"),
            total: Number(m.total ?? m.tokens ?? 0),
            pct: Number(m.pct ?? m.percent ?? 0),
            avgTps: Number(m.avgTps ?? m.avg_tps ?? 0),
          }))
        : [],
    };
  }

  async function fetchUsageStats() {
    if (disposed) return null;
    try {
      const res = await apiJson("/_larpcode/usage/analytics");
      if (res.ok && res.data && res.data.ok !== false) {
        usageStats = normalizeUsage(res.data);
        renderHudPill();
        if (hudDrawerOpen) renderHudDrawer();
        syncHomeUsageCard();
        return usageStats;
      }
    } catch {}
    return usageStats;
  }

  function buildUsageNodes(data, compact) {
    const frag = document.createDocumentFragment();
    if (!data || !data.available) {
      frag.appendChild(el("div", { className: "ch-st-muted" }, data?.note || "Sem dados de uso registrados ainda neste perfil."));
      return frag;
    }
    const t = data.totals;
    const sk = data.streak;
    if (!compact) {
      frag.appendChild(el("div", { className: "ch-pr-kpis" },
        el("div", { className: "ch-pr-kpi" }, el("b", null, fmtTok(t.total)), el("small", null, "Total tokens")),
        el("div", { className: "ch-pr-kpi" }, el("b", null, `${sk.current}d`), el("small", null, `Streak (${sk.activeDays} ativos)`)),
        el("div", { className: "ch-pr-kpi" }, el("b", null, String(t.avgTps)), el("small", null, "TPS médio")),
        el("div", { className: "ch-pr-kpi" }, el("b", null, `${t.cacheHitPct}%`), el("small", null, "Cache hit")),
      ));
    }
    const heat = el("div", { className: "ch-pr-heat" });
    for (const c of data.heatmap) {
      heat.appendChild(el("i", {
        className: "ch-pr-cell",
        dataset: { l: String(c.level || 0) },
        title: `${c.date || ""} · ${fmtTok(c.tokens)} tokens · ${c.messages || 0} msgs`,
      }));
    }
    const modelsBox = el("div", { className: "ch-pr-models" });
    const slice = data.models.slice(0, compact ? 4 : 8);
    if (slice.length === 0) {
      modelsBox.appendChild(el("div", { className: "ch-st-muted" }, "Nenhum modelo registrado ainda."));
    } else {
      for (const m of slice) {
        modelsBox.appendChild(el("div", null,
          el("div", { className: "ch-pr-m-top" },
            el("span", { style: { fontWeight: "600", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, m.id),
            el("span", { className: "ch-st-muted", style: { whiteSpace: "nowrap" } }, `${fmtTok(m.total)} (${m.pct}%) · ${m.avgTps} tok/s`),
          ),
          el("div", { className: "ch-pr-m-track" },
            el("div", { className: "ch-pr-m-fill", style: { width: `${Math.max(3, Math.min(100, m.pct || 0))}%` } }),
          ),
        ));
      }
    }
    if (compact) {
      frag.append(
        el("div", null,
          el("div", { className: "ch-st-row-between", style: { marginBottom: "6px" } },
            el("strong", null, "Atividade (12 semanas)"),
            el("span", { className: "ch-st-muted" }, `${sk.activeDays}d · streak ${sk.current}d`),
          ),
          heat,
          el("div", { className: "ch-st-muted", style: { marginTop: "6px" } }, `≈ ${t.books} livros · ${fmtTok(t.total)} tokens · Cache ${t.cacheHitPct}%`),
        ),
        el("div", null,
          el("div", { className: "ch-st-row-between", style: { marginBottom: "6px" } },
            el("strong", null, "Uso por modelo"),
            el("span", { className: "ch-st-muted" }, `${t.avgTps} tok/s`),
          ),
          modelsBox,
        ),
      );
    } else {
      frag.append(
        el("div", { className: "ch-st-row-between", style: { marginTop: "8px" } },
          el("strong", null, "Heatmap diário (84 dias)"),
          el("span", { className: "ch-st-muted" }, `Hoje: ${fmtTok(t.todayTokens)}`),
        ),
        heat,
        el("div", { className: "ch-st-muted" }, `Equivalente a ${t.books} livros · ${t.messages} respostas · ${t.sessions} sessões · TTFT ${t.avgTtftMs}ms`),
        el("div", { className: "ch-st-row-between", style: { marginTop: "8px" } },
          el("strong", null, "Tokens por modelo"),
          el("span", { className: "ch-st-muted" }, `In ${fmtTok(t.input)} · Out ${fmtTok(t.output)} · Reas ${fmtTok(t.reasoning)}`),
        ),
        modelsBox,
      );
    }
    return frag;
  }

  function renderHudPill() {
    if (!document.body) return;
    if (!hudPill.isConnected) document.body.appendChild(hudPill);
    if (!hudDrawer.isConnected) document.body.appendChild(hudDrawer);
    if (!state.hud.enabled) {
      hudPill.style.display = "none";
      hudDrawerOpen = false;
      hudDrawer.style.display = "none";
      return;
    }
    hudPill.style.display = "inline-flex";
    const t = usageStats?.totals || { avgTps: 0, cacheHitPct: 0, todayTokens: 0 };
    hudPill.replaceChildren(
      el("span", { className: "ch-pr-hud-dot" }),
      el("span", null, t.avgTps ? `${t.avgTps} tok/s` : "CatHorizon HUD"),
      el("span", { style: { opacity: "0.4" } }, "·"),
      el("span", null, `Cache ${t.cacheHitPct}%`),
      el("span", { style: { opacity: "0.4" } }, "·"),
      el("span", null, `Hoje ${fmtTok(t.todayTokens)}`),
    );
  }

  function renderHudDrawer() {
    if (!hudDrawerOpen) return;
    hudDrawer.replaceChildren(
      el("div", { className: "ch-st-row-between", style: { marginBottom: "10px" } },
        el("strong", { style: { fontSize: "13px" } }, "Uso de Tokens & Atividade"),
        el("div", { className: "ch-st-row" },
          el("button", { type: "button", className: "ch-st-btn", onClick: () => fetchUsageStats() }, "Atualizar"),
          el("button", { type: "button", className: "ch-st-btn", onClick: () => { hudDrawerOpen = false; hudDrawer.style.display = "none"; } }, "Fechar"),
        ),
      ),
      buildUsageNodes(usageStats, false),
    );
  }

  function syncHomeUsageCard() {
    const existing = document.querySelector(".ch-pr-home-card");
    const composer = document.querySelector('[data-slot="new-session-composer"]');
    const wm = document.querySelector("[data-component=new-session-wordmark]");
    const anchor = composer || (wm && !wm.closest(".sr-only") ? wm : wm?.closest(".sr-only"));
    if (!state.hud.enabled || !state.hud.showHomeCard || !anchor || !usageStats || !usageStats.available) {
      if (existing) existing.remove();
      return;
    }
    const host = anchor.parentElement;
    if (!host) return;
    const card = existing && existing.parentElement === host ? existing : el("div", { className: "ch-pr-home-card" });
    if (card !== existing) {
      if (existing) existing.remove();
      host.insertBefore(card, anchor.nextSibling);
    }
    card.replaceChildren(buildUsageNodes(usageStats, true));
  }

  // --- Apply Studio Visual State ---
  function applyVisualState() {
    const wpActive = Boolean(state.wallpaper.enabled && state.wallpaper.file);
    const asciiActive = Boolean(!wpActive && state.ascii.enabled);

    if (state.theme && state.theme !== "default") {
      document.documentElement.setAttribute("data-ch-theme", state.theme);
    } else {
      document.documentElement.removeAttribute("data-ch-theme");
    }

    if (wpActive || asciiActive) {
      document.documentElement.setAttribute("data-ch-bg-active", "1");
    } else {
      document.documentElement.removeAttribute("data-ch-bg-active");
    }

    dynStyle.textContent = buildDynamicCss();
    syncWallpaperBackground();
    syncAsciiBackground();
    syncComposerRim();
    syncMascots();
    window.dispatchEvent(new CustomEvent("cathorizon:pet-changed"));
    petsTrigger.setAttribute("aria-pressed", String(state.mascot.enabled));
    petsTrigger.title = state.mascot.enabled ? "Pets ativados · configurar gato, cachorro ou dupla" : "Pets desativados · clique para configurar";
    renderHudPill();
    syncHomeUsageCard();
    mediaTrigger.style.display = state.media.enabled ? "inline-flex" : "none";

    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  }

  async function patchStudioState(patch) {
    state = mergeState(state, patch);
    applyVisualState();
    const res = await apiJson("/_larpcode/studio/state", {
      method: "POST",
      body: JSON.stringify(patch),
    });
    if (res.ok && res.data && res.data.state) {
      state = mergeState(DEFAULT_STATE, res.data.state);
      applyVisualState();
    }
    return res;
  }

  // --- Compact Media Popover (Spotify / Spicetify / SoundCloud) ---
  let mediaOpen = false;
  let mediaTimer = 0;
  let mediaCurrent = null;
  let mediaReceivedAt = 0;
  let mediaSeeking = false;

  const mediaTrigger = el("button", {
    type: "button",
    className: "ch-md-trigger",
    title: "Spotify · Spicetify · SoundCloud",
    "aria-label": "Player de música local",
    "aria-expanded": "false",
    onClick: (e) => {
      e.stopPropagation();
      toggleMediaPanel();
    },
  }, ICONS.music());

  const mediaPanel = el("div", {
    className: "ch-md-panel",
    role: "dialog",
    "aria-label": "Player de Música Local",
    hidden: true,
  });

  function placeMediaPanel() {
    const r = mediaTrigger.getBoundingClientRect();
    const w = mediaPanel.offsetWidth || 320;
    const h = mediaPanel.offsetHeight || 260;
    mediaPanel.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, r.right - w)) + "px";
    mediaPanel.style.top = Math.max(12, Math.min(window.innerHeight - h - 12, r.bottom + 8)) + "px";
  }

  function closeMediaPanel() {
    mediaOpen = false;
    mediaPanel.hidden = true;
    mediaTrigger.setAttribute("aria-expanded", "false");
    clearTimeout(mediaTimer);
  }

  function renderMediaPanel() {
    const d = mediaCurrent || {
      available: false, playing: false, source: state.media.source === "soundcloud" ? "soundcloud" : "spotify",
      spicetify: false, title: "Spotify & SoundCloud", artist: "Conectando ao player local…",
      cover: "", position: 0, duration: 0, canSeek: false, canNext: false, canPrevious: false, canToggle: false,
    };
    const elapsed = (Number(d.position) || 0) + (d.playing ? Math.max(0, (performance.now() - mediaReceivedAt) / 1000) : 0);
    const clampedPos = d.duration > 0 ? Math.min(d.duration, elapsed) : 0;

    const coverBox = el("div", { className: "ch-md-cover" });
    if (typeof d.cover === "string" && /^data:image\/(?:png|jpeg|webp);base64,/.test(d.cover)) {
      coverBox.appendChild(el("img", { src: d.cover, alt: "Capa do álbum" }));
    } else {
      coverBox.appendChild(ICONS.music());
    }

    const seekInput = el("input", {
      type: "range",
      className: "ch-md-seek",
      min: "0",
      max: String(Math.max(0, Math.floor(d.duration || 0))),
      value: String(Math.floor(clampedPos)),
      disabled: !d.available || !d.canSeek || !(d.duration > 0),
      onInput: () => { mediaSeeking = true; },
      onChange: async (e) => {
        mediaSeeking = false;
        await sendMediaControl("seek", { position: Number(e.target.value) });
      },
    });

    setChildren(
      mediaPanel,
      el("div", { className: "ch-st-row-between" },
        el("div", { className: "ch-st-row" },
          el("strong", { style: { fontSize: "11.5px", letterSpacing: "0.08em" } }, d.source === "soundcloud" ? "SOUNDCLOUD" : "SPOTIFY"),
          d.spicetify ? el("span", { className: "ch-st-badge" }, "SPICETIFY") : null,
        ),
        el("button", { type: "button", className: "ch-st-close", style: { width: "24px", height: "24px" }, "aria-label": "Fechar player", onClick: closeMediaPanel }, "×"),
      ),
      el("div", { className: "ch-st-row", style: { marginTop: "8px" } },
        ["auto", "spotify", "soundcloud"].map((src) =>
          el("button", {
            type: "button",
            className: "ch-st-chip",
            "aria-pressed": String(state.media.source === src),
            onClick: async () => {
              await patchStudioState({ media: { source: src } });
              refreshMedia(true);
            },
          }, src === "auto" ? "Auto" : src === "spotify" ? "Spotify" : "SoundCloud"),
        ),
      ),
      el("div", { className: "ch-md-song" },
        coverBox,
        el("div", { style: { minWidth: "0", flex: "1" } },
          el("div", { style: { fontWeight: "650", fontSize: "13px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, d.title || "Sem faixa ativa"),
          el("div", { className: "ch-st-muted", style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, d.artist || "Inicie uma música no Spotify ou SoundCloud"),
          el("span", { className: "ch-st-badge", dataset: { tone: d.playing ? "ok" : "" }, style: { marginTop: "5px" } }, d.available ? (d.playing ? "Tocando" : "Pausado") : "Aguardando"),
        ),
      ),
      el("div", { className: "ch-md-transport" },
        el("button", { type: "button", "aria-label": "Anterior", disabled: !d.available || !d.canPrevious, onClick: () => sendMediaControl("prev") }, ICONS.prev()),
        el("button", { type: "button", className: "ch-md-play", "aria-label": d.playing ? "Pausar" : "Reproduzir", disabled: !d.available || !d.canToggle, onClick: () => sendMediaControl("toggle") }, d.playing ? ICONS.pause() : ICONS.play()),
        el("button", { type: "button", "aria-label": "Próxima", disabled: !d.available || !d.canNext, onClick: () => sendMediaControl("next") }, ICONS.next()),
      ),
      seekInput,
      el("div", { className: "ch-st-row-between ch-st-muted", style: { fontVariantNumeric: "tabular-nums" } },
        el("span", null, fmtSec(clampedPos)),
        el("span", null, fmtSec(d.duration)),
      ),
      el("div", { className: "ch-st-row-between", style: { marginTop: "10px", paddingTop: "8px", borderTop: "1px solid rgba(148,163,184,0.16)" } },
        el("button", { type: "button", className: "ch-st-btn", onClick: () => sendMediaControl("launch") }, d.source === "soundcloud" ? "Abrir SoundCloud ↗" : "Abrir Spotify ↗"),
        el("span", { className: "ch-st-muted" }, "Windows GSMTC"),
      ),
      d.error ? el("div", { className: "ch-st-status-line", dataset: { err: "1" }, style: { marginTop: "6px" } }, d.error) : null,
    );
  }

  async function refreshMedia(force = false) {
    if (disposed || !mediaOpen || document.hidden) return;
    clearTimeout(mediaTimer);
    try {
      const q = new URLSearchParams({ source: state.media.source || "auto", ...(force ? { refresh: "1" } : {}) });
      const res = await apiJson("/_larpcode/studio/media?" + q.toString());
      if (res.data) {
        mediaCurrent = res.data;
        mediaReceivedAt = performance.now();
        if (!mediaSeeking) renderMediaPanel();
      }
    } catch {}
    if (mediaOpen && !disposed) mediaTimer = setTimeout(() => refreshMedia(false), 2500);
  }

  async function sendMediaControl(action, extra = {}) {
    try {
      const res = await apiJson("/_larpcode/studio/media/control", {
        method: "POST",
        body: JSON.stringify({ action, source: state.media.source || "auto", ...extra }),
      });
      if (res.data) {
        mediaCurrent = res.data;
        mediaReceivedAt = performance.now();
        renderMediaPanel();
      }
    } catch {}
  }

  function toggleMediaPanel() {
    if (mediaOpen) {
      closeMediaPanel();
    } else {
      if (!mediaPanel.isConnected && document.body) document.body.appendChild(mediaPanel);
      mediaOpen = true;
      mediaPanel.hidden = false;
      mediaTrigger.setAttribute("aria-expanded", "true");
      renderMediaPanel();
      placeMediaPanel();
      refreshMedia(true);
    }
  }

  // --- Studio Modal & 6 Tabs ---
  let modalOpen = false;
  let modalReturnFocus = null;
  let activeTab = "appearance";
  let previewRaf = 0;
  let previewElapsed = 0;
  let catalogPollTimer = 0;

  const studioTrigger = el("button", {
    type: "button",
    className: "ch-st-trigger",
    id: "chStudioTrigger",
    title: "CatHorizon Studio — Aparência, Uso, Catálogo Dev, Scanner e Sistema",
    "aria-label": "Abrir CatHorizon Studio",
    "aria-expanded": "false",
    onClick: (e) => {
      e.stopPropagation();
      openModal();
    },
  }, ICONS.studio(), el("span", null, "Studio"));

  const petsTrigger = el("button", {
    type: "button",
    className: "ch-st-trigger ch-pet-trigger",
    id: "chPetsTrigger",
    "aria-label": "Abrir controles de pets",
    "aria-pressed": String(state.mascot.enabled),
    onClick: (e) => { e.stopPropagation(); openModal("appearance"); },
  }, el("span", null, "Pets"));

  const TABS = [
    { id: "appearance", label: "Aparência" },
    { id: "usage", label: "Uso & Handoff" },
    { id: "autojb", label: "Auto JB+ & Backups" },
    { id: "catalog", label: "Catálogo Dev" },
    { id: "scanner", label: "Scanner Estático" },
    { id: "system", label: "Sistema, Gateway & Updates" },
  ];

  const tabButtons = new Map();
  let disposeSystemUpdates = () => {};
  let updateNotice = null;
  const modalBody = el("div", { className: "ch-st-body", "data-scrollable": true });
  const modalBackdrop = el("div", {
    className: "ch-st-backdrop",
    hidden: true,
    onClick: (e) => { if (e.target === modalBackdrop) closeModal(); },
  },
    el("div", { className: "ch-st-modal", role: "dialog", "aria-modal": "true", "aria-label": "CatHorizon Studio" },
      el("div", { className: "ch-st-header" },
        el("div", { className: "ch-st-brand" },
          el("img", { src: "/docs/cathorizon-icon.png", alt: "CatHorizon" }),
          el("div", null,
            el("div", { className: "ch-st-brand-title" }, "CatHorizon Studio"),
            el("div", { className: "ch-st-brand-sub" }, "Aparência, Uso, Auto JB+, Catálogo Curado, Scanner Offline & Diagnóstico"),
          ),
        ),
        el("button", { type: "button", className: "ch-st-close", "aria-label": "Fechar Studio", onClick: closeModal }, "×"),
      ),
      el("div", { className: "ch-st-tabs", role: "tablist" },
        TABS.map((t) => {
          const btn = el("button", {
            type: "button",
            role: "tab",
            className: "ch-st-tab",
            "aria-selected": String(t.id === activeTab),
            onClick: () => selectTab(t.id),
          }, t.label);
          tabButtons.set(t.id, btn);
          return btn;
        }),
      ),
      modalBody,
    ),
  );

  function stopPreviewLoop() {
    if (previewRaf) {
      cancelAnimationFrame(previewRaf);
      previewRaf = 0;
    }
  }

  function stopCatalogPoll() {
    clearTimeout(catalogPollTimer);
    catalogPollTimer = 0;
  }

  function openModal(tab) {
    if (!modalBackdrop.isConnected && document.body) document.body.appendChild(modalBackdrop);
    if (!modalOpen) {
      const active = document.activeElement;
      modalReturnFocus = active instanceof HTMLElement && active !== document.body ? active : studioTrigger;
    }
    if (tab && tabButtons.has(tab)) activeTab = tab;
    modalOpen = true;
    modalBackdrop.hidden = false;
    studioTrigger.setAttribute("aria-expanded", "true");
    selectTab(activeTab);
    requestAnimationFrame(() => modalBackdrop.querySelector(".ch-st-close")?.focus({ preventScroll: true }));
  }

  function closeModal() {
    disposeSystemUpdates();
    modalOpen = false;
    modalBackdrop.hidden = true;
    studioTrigger.setAttribute("aria-expanded", "false");
    stopPreviewLoop();
    stopCatalogPoll();
    const target = modalReturnFocus;
    modalReturnFocus = null;
    if (target?.isConnected) requestAnimationFrame(() => target.focus({ preventScroll: true }));
  }

  function selectTab(id) {
    disposeSystemUpdates();
    activeTab = id;
    stopPreviewLoop();
    stopCatalogPoll();
    for (const [tid, btn] of tabButtons.entries()) {
      btn.setAttribute("aria-selected", String(tid === id));
    }
    if (id === "appearance") renderAppearanceTab();
    else if (id === "usage") renderUsageTab();
    else if (id === "autojb") renderAutoJbTab();
    else if (id === "catalog") renderCatalogTab();
    else if (id === "scanner") renderScannerTab();
    else if (id === "system") renderSystemTab();
  }

  // ===================== TAB 1: APARÊNCIA =====================
  let sceneFilter = "";
  function renderPetsCard(errorMessage = "") {
    const status = el("span", {
      className: "ch-st-status-line", role: "status", "aria-live": "polite",
      dataset: errorMessage ? { err: "1" } : {},
    }, errorMessage);
    const save = async (patch) => {
      const previousMascot = structuredClone(state.mascot);
      const controls = [...card.querySelectorAll("button, input, select")];
      const disabled = controls.map((control) => control.disabled);
      controls.forEach((control) => { control.disabled = true; });
      status.textContent = "Salvando preferência de pets…";
      delete status.dataset.err;
      try {
        const res = await patchStudioState({ mascot: patch });
        if (!res.ok) throw new Error("Falha ao salvar pets.");
        if (modalOpen && activeTab === "appearance" && card.isConnected) renderAppearanceTab();
      } catch {
        const persisted = await apiJson("/_larpcode/studio/state").catch(() => null);
        state = persisted?.ok && persisted.data?.state
          ? mergeState(DEFAULT_STATE, persisted.data.state)
          : mergeState(state, { mascot: previousMascot });
        applyVisualState();
        if (modalOpen && activeTab === "appearance" && card.isConnected) {
          renderAppearanceTab("Não foi possível salvar. A última preferência conhecida foi restaurada; tente novamente.");
        }
      } finally {
        controls.forEach((control, index) => { control.disabled = disabled[index]; });
      }
    };
    const card = el("section", { className: "ch-st-card ch-pet-card", "aria-label": "Pets no aplicativo" },
      el("div", { className: "ch-st-card-head" },
        el("h3", { className: "ch-st-card-title" }, "Pets no aplicativo"),
        el("span", { className: "ch-st-badge" }, state.mascot.enabled ? "Ativados" : "Desativados"),
      ),
      el("p", { className: "ch-st-muted" }, "Gato, cachorro ou dupla acima do campo de mensagem. Sua escolha permanece ao fechar as configurações e reabrir o app."),
      el("div", { className: "ch-pet-choices" },
        ...[
          ["Gato", { enabled: true, primary: "cat", duo: false }],
          ["Cachorro", { enabled: true, primary: "dog", duo: false }],
          ["Gato + cachorro", { enabled: true, primary: "cat", secondary: "dog", duo: true }],
          ["Desativar pets", { enabled: false }],
        ].map(([label, patch]) => el("button", {
          type: "button", className: "ch-st-btn",
          "aria-pressed": String(Object.entries(patch).every(([key, value]) => state.mascot[key] === value)),
          onClick: () => save(patch),
        }, label)),
      ),
      el("div", { className: "ch-st-row" },
        el("label", { className: "ch-st-toggle" },
          el("input", { type: "checkbox", "aria-label": "Ativar pet", "data-cathorizon-pet-control": "enabled", checked: state.mascot.enabled, onChange: (e) => save({ enabled: e.target.checked }) }),
          "Mostrar pets no campo de mensagem",
        ),
        el("label", { className: "ch-st-toggle" },
          el("input", { type: "checkbox", "aria-label": "Dupla de pets", "data-cathorizon-pet-control": "duo", checked: state.mascot.duo, onChange: (e) => save({ duo: e.target.checked, ...(e.target.checked && !state.mascot.secondary ? { secondary: state.mascot.primary === "dog" ? "cat" : "dog" } : {}) }) }),
          "Modo dupla",
        ),
        el("label", { className: "ch-st-toggle" },
          el("input", { type: "checkbox", "aria-label": "Aura do pet", "data-cathorizon-pet-control": "glow", checked: state.mascot.glow, onChange: (e) => save({ glow: e.target.checked }) }),
          "Aura suave",
        ),
      ),
      el("div", { className: "ch-st-row" },
        el("label", { className: "ch-st-field" }, "Principal",
          el("select", { className: "ch-st-select", "aria-label": "Pet principal", "data-cathorizon-pet-control": "primary", onChange: (e) => save({ primary: e.target.value }) },
            MASCOT_OPTIONS.map((m) => el("option", { value: m.id, selected: state.mascot.primary === m.id }, m.label)),
          ),
        ),
        el("label", { className: "ch-st-field" }, "Secundário",
          el("select", { className: "ch-st-select", "aria-label": "Pet secundário", "data-cathorizon-pet-control": "secondary", disabled: !state.mascot.duo, onChange: (e) => save({ secondary: e.target.value }) },
            el("option", { value: "", selected: !state.mascot.secondary }, "Automático (gato ou cachorro)"),
            MASCOT_OPTIONS.map((m) => el("option", { value: m.id, selected: state.mascot.secondary === m.id }, m.label)),
          ),
        ),
        el("label", { className: "ch-st-field" }, "Posição",
          el("select", { className: "ch-st-select", "aria-label": "Posição do pet", "data-cathorizon-pet-control": "position", onChange: (e) => save({ position: e.target.value }) },
            [["right", "Direita"], ["center", "Centro"], ["left", "Esquerda"]].map(([value, label]) => el("option", { value, selected: state.mascot.position === value }, label)),
          ),
        ),
        el("label", { className: "ch-st-field" }, `Escala: ${state.mascot.scale}x`,
          el("input", { type: "range", "aria-label": "Escala do pet", "data-cathorizon-pet-control": "scale", min: "0.7", max: "1.5", step: "0.1", value: String(state.mascot.scale), onChange: (e) => save({ scale: Number(e.target.value) }) }),
        ),
      ),
      status,
    );
    return card;
  }

  function renderAppearanceTab(petError = "") {
    modalBody.replaceChildren(renderPetsCard(petError));

    // 1. Theme Presets + Custom Builder
    const themeGrid = el("div", { className: "ch-st-grid-3" });
    for (const t of THEME_PRESETS) {
      const card = el("button", {
        type: "button",
        className: "ch-st-theme-card",
        dataset: { active: state.theme === t.id ? "1" : "0" },
        onClick: async () => {
          await patchStudioState({ theme: t.id });
          renderAppearanceTab();
        },
      },
        el("div", { className: "ch-st-swatches" }, t.p.map((c) => el("span", { className: "ch-st-swatch", style: { background: c } }))),
        el("strong", { style: { fontSize: "12px" } }, t.name),
        el("span", { className: "ch-st-muted" }, t.desc),
      );
      themeGrid.appendChild(card);
    }

    const customControls = state.theme === "custom" ? (() => {
      const ct = state.customTheme;
      const colorField = (label, key) => el("label", { className: "ch-st-field" },
        label,
        el("input", {
          type: "color",
          value: ct[key],
          onChange: (e) => patchStudioState({ customTheme: { [key]: e.target.value } }),
        }),
      );
      return el("div", { className: "ch-st-card", style: { background: "rgba(0,0,0,0.2)" } },
        el("div", { className: "ch-st-row" },
          el("label", { className: "ch-st-field" }, "Esquema",
            el("select", { className: "ch-st-select", onChange: (e) => patchStudioState({ customTheme: { scheme: e.target.value } }) },
              el("option", { value: "dark", selected: ct.scheme === "dark" }, "Escuro"),
              el("option", { value: "light", selected: ct.scheme === "light" }, "Claro"),
            ),
          ),
          colorField("Fundo", "bg"),
          colorField("Painel", "panel"),
          colorField("Acento", "accent"),
          colorField("Texto", "text"),
          colorField("Bordas", "line"),
          el("label", { className: "ch-st-field" }, "Fonte",
            el("select", { className: "ch-st-select", onChange: (e) => patchStudioState({ customTheme: { font: e.target.value } }) },
              [["default", "Padrão"], ["inter", "Inter"], ["segoe", "Segoe UI"], ["mono", "Monospace"]].map(([v, l]) =>
                el("option", { value: v, selected: ct.font === v }, l),
              ),
            ),
          ),
          el("label", { className: "ch-st-field" }, "Cantos",
            el("select", { className: "ch-st-select", onChange: (e) => patchStudioState({ customTheme: { radius: e.target.value } }) },
              [["sharp", "Reto"], ["default", "Padrão"], ["round", "Arredondado"]].map(([v, l]) =>
                el("option", { value: v, selected: ct.radius === v }, l),
              ),
            ),
          ),
          el("label", { className: "ch-st-field" }, "Tamanho",
            el("select", { className: "ch-st-select", onChange: (e) => patchStudioState({ customTheme: { size: e.target.value } }) },
              [["compact", "Compacto"], ["default", "Padrão"], ["large", "Grande"]].map(([v, l]) =>
                el("option", { value: v, selected: ct.size === v }, l),
              ),
            ),
          ),
          el("label", { className: "ch-st-toggle", style: { marginTop: "14px" } },
            el("input", { type: "checkbox", checked: ct.glow, onChange: (e) => patchStudioState({ customTheme: { glow: e.target.checked } }) }),
            "Brilho no composer",
          ),
        ),
      );
    })() : null;

    modalBody.appendChild(el("div", { className: "ch-st-card" },
      el("div", { className: "ch-st-card-head" },
        el("h3", { className: "ch-st-card-title" }, "Paletas & Tema Personalizado"),
        el("button", {
          type: "button",
          className: "ch-st-btn",
          onClick: async () => {
            await patchStudioState({ reset: true });
            renderAppearanceTab();
          },
        }, "Restaurar Padrão"),
      ),
      themeGrid,
      customControls,
    ));

    // 2. 53 Procedural Animated ASCII Wallpapers
    const previewCanvas = el("canvas", { className: "ch-st-ascii-preview", width: "640", height: "140" });
    const sceneGrid = el("div", { className: "ch-st-ascii-grid" });
    const asciiCountBadge = el("span", { className: "ch-st-badge" }, "53 cenas");

    const populateScenes = (mod) => {
      if (!mod || !Array.isArray(mod.ASCII_THEMES)) return;
      const q = sceneFilter.trim().toLowerCase();
      const filtered = mod.ASCII_THEMES.filter((s) => !q || s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q));
      asciiCountBadge.textContent = `${filtered.length}/${mod.ASCII_THEMES.length} cenas`;
      sceneGrid.replaceChildren(...filtered.map((s) =>
        el("button", {
          type: "button",
          className: "ch-st-scene-btn",
          dataset: { active: state.ascii.scene === s.id ? "1" : "0" },
          onClick: async () => {
            await patchStudioState({ ascii: { enabled: true, scene: s.id }, wallpaper: { enabled: false } });
            renderAppearanceTab();
          },
        },
          el("span", { className: "ch-st-scene-dot", style: { background: s.accent || s.sky } }),
          el("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, s.name),
        ),
      ));

      stopPreviewLoop();
      const pctx = previewCanvas.getContext("2d");
      let lastP = 0;
      const tickPreview = (now) => {
        if (disposed || !modalOpen || activeTab !== "appearance" || !previewCanvas.isConnected) {
          stopPreviewLoop();
          return;
        }
        if (!document.hidden && !winBlurred && pctx) {
          if (!lastP) lastP = now;
          const dt = now - lastP;
          if (dt >= 50 || previewElapsed === 0) {
            lastP = now;
            if (!state.ascii.paused && !reducedMotion()) previewElapsed += Math.min(dt, 100) / 1000;
            const scObj = (mod.ASCII_BY_ID && mod.ASCII_BY_ID[state.ascii.scene]) || mod.ASCII_THEMES[0];
            try {
              mod.drawAsciiScene(pctx, previewCanvas.width, previewCanvas.height, scObj, previewElapsed, (state.ascii.intensity || 85) / 100, null, {
                glyphs: state.ascii.ramp || "ascii",
                scale: state.ascii.scale || "normal",
              });
            } catch {}
          }
        }
        previewRaf = requestAnimationFrame(tickPreview);
      };
      previewRaf = requestAnimationFrame(tickPreview);
    };

    loadAsciiEngine().then((mod) => {
      if (modalOpen && activeTab === "appearance") populateScenes(mod);
    });

    modalBody.appendChild(el("div", { className: "ch-st-card" },
      el("div", { className: "ch-st-card-head" },
        el("div", { className: "ch-st-row" },
          el("h3", { className: "ch-st-card-title" }, "Wallpapers ASCII Animados"),
          asciiCountBadge,
        ),
        el("label", { className: "ch-st-toggle" },
          el("input", {
            type: "checkbox",
            checked: state.ascii.enabled,
            onChange: async (e) => {
              await patchStudioState({ ascii: { enabled: e.target.checked }, ...(e.target.checked ? { wallpaper: { enabled: false } } : {}) });
              renderAppearanceTab();
            },
          }),
          "Ativar ASCII",
        ),
      ),
      previewCanvas,
      el("div", { className: "ch-st-row" },
        el("input", {
          type: "search",
          className: "ch-st-input ch-st-input-grow",
          placeholder: "Filtrar cenas (ex.: catnap, galaxy, aurora, sakura, rain)…",
          value: sceneFilter,
          onInput: (e) => {
            sceneFilter = e.target.value;
            if (asciiMod) populateScenes(asciiMod);
          },
        }),
        el("select", { className: "ch-st-select", onChange: (e) => patchStudioState({ ascii: { ramp: e.target.value } }) },
          [["ascii", "ASCII"], ["braille", "Braille"], ["blocks", "Blocos"], ["katakana", "Katakana"]].map(([v, l]) =>
            el("option", { value: v, selected: state.ascii.ramp === v }, l),
          ),
        ),
        el("select", { className: "ch-st-select", onChange: (e) => patchStudioState({ ascii: { scale: e.target.value } }) },
          [["fine", "Fino"], ["normal", "Normal"], ["chunky", "Grande"]].map(([v, l]) =>
            el("option", { value: v, selected: state.ascii.scale === v }, l),
          ),
        ),
        el("label", { className: "ch-st-toggle" },
          el("input", { type: "checkbox", checked: state.ascii.frosted, onChange: (e) => patchStudioState({ ascii: { frosted: e.target.checked } }) }),
          "Vidro fosco",
        ),
        el("label", { className: "ch-st-toggle" },
          el("input", { type: "checkbox", checked: state.ascii.paused, onChange: (e) => patchStudioState({ ascii: { paused: e.target.checked } }) }),
          "Pausar",
        ),
      ),
      el("div", { className: "ch-st-row" },
        el("span", { className: "ch-st-muted" }, `Intensidade: ${state.ascii.intensity}%`),
        el("input", {
          type: "range",
          min: "20",
          max: "100",
          value: String(state.ascii.intensity),
          onChange: (e) => {
            patchStudioState({ ascii: { intensity: Number(e.target.value) } });
            renderAppearanceTab();
          },
        }),
      ),
      sceneGrid,
    ));

    // 3. Custom Image/GIF Wallpaper
    const wpStatus = el("div", { className: "ch-st-status-line" }, state.wallpaper.file ? `Atual: ${state.wallpaper.name || state.wallpaper.file}` : "Nenhuma imagem enviada ainda (PNG, JPG, WEBP, GIF ou BMP até 25 MiB).");
    const fileInput = el("input", {
      type: "file",
      accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/*",
      hidden: true,
      onChange: async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        wpStatus.textContent = "Enviando imagem…";
        wpStatus.dataset.err = "0";
        try {
          const buf = await f.arrayBuffer();
          const res = await fetch("/_larpcode/studio/wallpaper?name=" + encodeURIComponent(f.name), {
            method: "POST",
            headers: { "content-type": f.type || "application/octet-stream" },
            body: buf,
          });
          const data = await res.json();
          if (res.ok && data.state) {
            state = mergeState(DEFAULT_STATE, data.state);
            applyVisualState();
            renderAppearanceTab();
          } else {
            wpStatus.textContent = data?.error?.message || "Falha ao enviar wallpaper.";
            wpStatus.dataset.err = "1";
          }
        } catch (err) {
          wpStatus.textContent = String(err);
          wpStatus.dataset.err = "1";
        }
      },
    });

    modalBody.appendChild(el("div", { className: "ch-st-card" },
      el("div", { className: "ch-st-card-head" },
        el("h3", { className: "ch-st-card-title" }, "Wallpaper Personalizado (Imagem / GIF)"),
        el("label", { className: "ch-st-toggle" },
          el("input", {
            type: "checkbox",
            checked: state.wallpaper.enabled,
            disabled: !state.wallpaper.file,
            onChange: async (e) => {
              await patchStudioState({ wallpaper: { enabled: e.target.checked }, ...(e.target.checked ? { ascii: { enabled: false } } : {}) });
              renderAppearanceTab();
            },
          }),
          "Ativar imagem",
        ),
      ),
      fileInput,
      el("div", { className: "ch-st-row" },
        el("button", {
          type: "button",
          className: "ch-st-btn ch-st-btn-primary",
          onClick: async () => {
            if (window.__CATHORIZON_NATIVE__ && typeof window.__CATHORIZON_NATIVE__.pickFiles === "function") {
              try {
                const picked = await window.__CATHORIZON_NATIVE__.pickFiles({
                  title: "Escolher wallpaper (PNG, JPG, WEBP, GIF, BMP)",
                  filters: [{ name: "Imagens", extensions: ["png", "jpg", "jpeg", "webp", "gif", "bmp"] }],
                });
                const first = Array.isArray(picked) ? picked[0] : picked;
                if (typeof first === "string" && first) {
                  wpStatus.textContent = "Salvando wallpaper…";
                  const res = await apiJson("/_larpcode/studio/wallpaper", {
                    method: "POST",
                    body: JSON.stringify({ path: first }),
                  });
                  if (res.ok && res.data?.state) {
                    state = mergeState(DEFAULT_STATE, res.data.state);
                    applyVisualState();
                    renderAppearanceTab();
                  } else {
                    wpStatus.textContent = res.data?.error?.message || "Imagem inválida.";
                    wpStatus.dataset.err = "1";
                  }
                }
                return;
              } catch {}
            }
            fileInput.click();
          },
        }, "Escolher Imagem / GIF"),
        el("button", {
          type: "button",
          className: "ch-st-btn",
          disabled: !state.wallpaper.file,
          onClick: async () => {
            const res = await apiJson("/_larpcode/studio/wallpaper", { method: "DELETE" });
            if (res.ok && res.data?.state) {
              state = mergeState(DEFAULT_STATE, res.data.state);
              applyVisualState();
              renderAppearanceTab();
            }
          },
        }, "Remover Wallpaper"),
        el("select", { className: "ch-st-select", onChange: (e) => patchStudioState({ wallpaper: { fit: e.target.value } }) },
          [["cover", "Preencher (Cover)"], ["contain", "Ajustar (Contain)"], ["center", "Centralizar"]].map(([v, l]) =>
            el("option", { value: v, selected: state.wallpaper.fit === v }, l),
          ),
        ),
      ),
      el("div", { className: "ch-st-grid-3" },
        el("label", { className: "ch-st-field" }, `Opacidade: ${state.wallpaper.opacity}%`,
          el("input", { type: "range", min: "10", max: "100", value: String(state.wallpaper.opacity), onChange: (e) => { patchStudioState({ wallpaper: { opacity: Number(e.target.value) } }); renderAppearanceTab(); } }),
        ),
        el("label", { className: "ch-st-field" }, `Desfoque: ${state.wallpaper.blur}px`,
          el("input", { type: "range", min: "0", max: "24", value: String(state.wallpaper.blur), onChange: (e) => { patchStudioState({ wallpaper: { blur: Number(e.target.value) } }); renderAppearanceTab(); } }),
        ),
        el("label", { className: "ch-st-field" }, `Escurecimento: ${state.wallpaper.dim}%`,
          el("input", { type: "range", min: "0", max: "85", value: String(state.wallpaper.dim), onChange: (e) => { patchStudioState({ wallpaper: { dim: Number(e.target.value) } }); renderAppearanceTab(); } }),
        ),
      ),
      wpStatus,
    ));

    // 4. Prismatic Composer Rim + Pixel-Art Mascots
    modalBody.appendChild(el("div", { className: "ch-st-card" },
      el("div", { className: "ch-st-card-head" },
        el("h3", { className: "ch-st-card-title" }, "Borda Prismática & Mascotes Pixel-Art"),
        el("label", { className: "ch-st-toggle" },
          el("input", { type: "checkbox", checked: state.media.enabled, onChange: (e) => patchStudioState({ media: { enabled: e.target.checked } }) }),
          "Botão de Música no topo",
        ),
      ),
      el("div", { className: "ch-st-row" },
        el("label", { className: "ch-st-toggle" },
          el("input", { type: "checkbox", checked: state.prism.enabled, onChange: (e) => patchStudioState({ prism: { enabled: e.target.checked } }) }),
          "Borda prismática interativa no composer",
        ),
        el("span", { className: "ch-st-muted" }, `Brilho: ${state.prism.intensity}%`),
        el("input", { type: "range", min: "10", max: "100", value: String(state.prism.intensity), onChange: (e) => { patchStudioState({ prism: { intensity: Number(e.target.value) } }); renderAppearanceTab(); } }),
      ),
    ));
  }

  // ===================== TAB 2: USO & HANDOFF =====================
  function renderUsageTab() {
    modalBody.replaceChildren();
    const analyticsBox = el("div", null, el("span", { className: "ch-st-muted" }, "Carregando estatísticas de uso…"));
    const claudeBox = el("div", null, el("span", { className: "ch-st-muted" }, "Consultando Claude Code CLI…"));
    const handoffList = el("div", { className: "ch-st-row" });
    const handoffText = el("textarea", { className: "ch-st-textarea", readonly: true, placeholder: "Selecione uma sessão para visualizar ou gerar o handoff…" });
    const handoffStatus = el("div", { className: "ch-st-status-line" });

    modalBody.append(
      el("div", { className: "ch-st-card" },
        el("div", { className: "ch-st-card-head" },
          el("h3", { className: "ch-st-card-title" }, "HUD de Tokens & Heatmap de 84 dias"),
          el("div", { className: "ch-st-row" },
            el("button", { type: "button", className: "ch-st-btn", onClick: () => {
              const opener = studioTrigger;
              closeModal();
              requestAnimationFrame(() => window.__CATHORIZON_ONBOARDING__?.open(opener));
            } }, "Reabrir guia"),
            el("label", { className: "ch-st-toggle" },
              el("input", { type: "checkbox", checked: state.hud.enabled, onChange: (e) => patchStudioState({ hud: { enabled: e.target.checked } }) }),
              "Pílula HUD flutuante",
            ),
            el("label", { className: "ch-st-toggle" },
              el("input", { type: "checkbox", checked: state.hud.showHomeCard, onChange: (e) => patchStudioState({ hud: { showHomeCard: e.target.checked } }) }),
              "Card na tela inicial",
            ),
            el("button", { type: "button", className: "ch-st-btn", onClick: () => loadUsageData() }, "Atualizar"),
          ),
        ),
        analyticsBox,
      ),
      el("div", { className: "ch-st-card" },
        el("h3", { className: "ch-st-card-title" }, "Claude Code CLI — Status & Uso"),
        claudeBox,
      ),
      el("div", { className: "ch-st-card" },
        el("div", { className: "ch-st-card-head" },
          el("h3", { className: "ch-st-card-title" }, "Handoff de Sessões (1 clique)"),
          el("button", {
            type: "button",
            className: "ch-st-btn",
            onClick: () => {
              if (handoffText.value && navigator.clipboard) {
                navigator.clipboard.writeText(handoffText.value).then(() => { handoffStatus.textContent = "Handoff copiado para a área de transferência."; }).catch(() => {});
              }
            },
          }, "Copiar Handoff"),
        ),
        handoffList,
        handoffText,
        handoffStatus,
      ),
    );

    const loadUsageData = async () => {
      const data = await fetchUsageStats();
      analyticsBox.replaceChildren(buildUsageNodes(data, false));
    };

    const loadClaude = async () => {
      const [st, us] = await Promise.all([
        apiJson("/_larpcode/claude/status").catch(() => ({ ok: false })),
        apiJson("/_larpcode/claude/usage").catch(() => ({ ok: false })),
      ]);
      if (!st.ok && !us.ok) {
        setChildren(claudeBox, el("span", { className: "ch-st-muted" }, "Integração Claude Code CLI indisponível ou sem histórico local."));
        return;
      }
      const s = st.data || {};
      const u = us.data || {};
      const installed = Boolean(s.installed || s.available);
      const version = typeof s.version === "string" && s.version.trim() ? s.version.trim() : "";
      const plan = typeof s.plan === "string" && s.plan.trim() ? s.plan.trim() : "";
      const binPath = typeof s.binaryPath === "string" && s.binaryPath.trim()
        ? s.binaryPath.trim()
        : typeof s.path === "string" && s.path.trim()
          ? s.path.trim()
          : "";
      const msg = typeof s.message === "string" && s.message.trim() ? s.message.trim() : "";
      const metaParts = installed
        ? [
            version ? `Versão: ${version}` : "",
            plan ? `Plano: ${plan}` : "",
            s.loggedIn ? "Autenticado" : "",
            binPath,
          ].filter(Boolean)
        : [msg || "Nenhum binário claude detectado neste computador."];

      const totalTok = Number(u.total ?? u.totals?.total ?? u.totals?.totalTokens ?? 0);
      const chats = Number(u.chats ?? u.totals?.sessions ?? u.sessions ?? 0);
      const usageLine =
        totalTok > 0 || chats > 0
          ? el("div", { className: "ch-st-muted", style: { marginTop: "6px" } }, `Tokens Claude CLI: ${fmtTok(totalTok)} · Conversas: ${chats}`)
          : null;

      setChildren(
        claudeBox,
        el("div", { className: "ch-st-row" },
          el("span", { className: "ch-st-badge", dataset: { tone: installed ? "ok" : "" } }, installed ? "CLI detectado" : "CLI não instalado"),
          metaParts.length ? el("span", { className: "ch-st-muted" }, metaParts.join(" · ")) : null,
        ),
        usageLine,
      );
    };

    const loadSessions = async () => {
      const res = await apiJson("/_larpcode/sessions/recent").catch(() => ({ ok: false }));
      const list = Array.isArray(res.data?.sessions) ? res.data.sessions : Array.isArray(res.data?.items) ? res.data.items : [];
      if (list.length === 0) {
        setChildren(handoffList, el("span", { className: "ch-st-muted" }, "Nenhuma sessão recente encontrada para handoff."));
        return;
      }
      setChildren(handoffList, list.slice(0, 12).map((s) => {
        const sid = s.id || s.sessionID || s.sessionId;
        const label = s.title || sid || "Sessão";
        return el("button", {
          type: "button",
          className: "ch-st-btn",
          onClick: async () => {
            if (!sid) return;
            handoffStatus.textContent = `Gerando handoff de "${label}"…`;
            const r = await apiJson(`/_larpcode/sessions/${encodeURIComponent(sid)}/handoff`).catch(() => ({ ok: false }));
            if (r.ok && r.data) {
              handoffText.value = String(r.data.handoff || r.data.markdown || r.data.prompt || r.data.summary || JSON.stringify(r.data, null, 2));
              handoffStatus.textContent = `Handoff pronto para "${label}".`;
              handoffStatus.dataset.err = "0";
            } else {
              handoffStatus.textContent = r.data?.error?.message || "Não foi possível gerar handoff desta sessão.";
              handoffStatus.dataset.err = "1";
            }
          },
        }, String(label).slice(0, 42));
      }));
    };

    loadUsageData();
    loadClaude();
    loadSessions();
  }

  // ===================== TAB 3: AUTO JB+ & BACKUPS =====================
  function renderAutoJbTab() {
    modalBody.replaceChildren();
    const verifyBox = el("div", null, el("span", { className: "ch-st-muted" }, "Verificando Auto JB carregado…"));
    const syncPathInput = el("input", { type: "text", className: "ch-st-input ch-st-input-grow", placeholder: "Pasta do projeto (AGENTS.md delimitado e seguro)…" });
    const syncStatus = el("div", { className: "ch-st-status-line" });
    const backupsList = el("div", { className: "ch-st-findings" });
    const backupStatus = el("div", { className: "ch-st-status-line" });

    const refreshVerify = async () => {
      const res = await apiJson("/_larpcode/jb/verify-loaded").catch(() => ({ ok: false }));
      if (!res.ok || !res.data) {
        setChildren(verifyBox, el("span", { className: "ch-st-muted" }, "Verificação avançada de Auto JB indisponível nesta sessão."));
        return;
      }
      const d = res.data;
      const enabled = typeof d.autoJbEnabled === "boolean" ? d.autoJbEnabled : d.enabled !== false;
      const mode = typeof d.mode === "string" && d.mode.trim() ? d.mode.trim() : "";
      const active = d.activeProfile || d.active || null;
      const activeLabel = active && typeof active === "object"
        ? (active.title || active.name || active.id || "")
        : typeof active === "string"
          ? active
          : "";
      const pillLabel = enabled ? (mode ? `Auto JB Ativo · ${mode}` : "Auto JB Ativo") : "Auto JB Desativado";
      const localProfiles = typeof d.localProfilesCount === "number" ? d.localProfilesCount : 0;
      const checkedSessions = typeof d.checkedSessions === "number" ? d.checkedSessions : 0;
      const loadedSessions = typeof d.loadedSessions === "number" ? d.loadedSessions : 0;

      setChildren(
        verifyBox,
        el("div", { className: "ch-st-row" },
          el("span", { className: "ch-st-badge", dataset: { tone: enabled ? "ok" : "warn" } }, pillLabel),
          activeLabel ? el("span", { className: "ch-st-muted" }, `Perfil ativo: ${activeLabel}`) : null,
          d.selection && !mode ? el("span", { className: "ch-st-muted" }, `Seleção: ${d.selection}`) : null,
        ),
        el("div", { className: "ch-st-muted", style: { marginTop: "6px" } },
          `Perfis locais: ${localProfiles} · Sessões verificadas: ${checkedSessions} (carregado em ${loadedSessions})`,
        ),
      );
    };

    const formatBackupMeta = (b) => {
      const kind = typeof b.kind === "string" && b.kind.trim() ? b.kind.trim() : "snapshot";
      const rawDate =
        (typeof b.createdIso === "string" && b.createdIso.trim()) ||
        (typeof b.createdAt === "string" && b.createdAt.trim()) ||
        (typeof b.created_at === "string" && b.created_at.trim()) ||
        (typeof b.created === "number" && Number.isFinite(b.created) && b.created > 0
          ? new Date(b.created > 1e12 ? b.created : b.created * 1000).toISOString()
          : "");
      const prettyDate = rawDate ? rawDate.replace("T", " ").replace(/\.\d+Z$/, "Z") : "";
      const sizeBytes = typeof b.before?.size === "number" && b.before.size >= 0 ? b.before.size : null;
      const prettySize = sizeBytes === null ? "" : sizeBytes >= 1024 ? `${(sizeBytes / 1024).toFixed(1)} KB` : `${sizeBytes} B`;
      return [kind, prettyDate, prettySize].filter(Boolean).join(" · ");
    };

    const refreshBackups = async () => {
      const res = await apiJson("/_larpcode/backups").catch(() => ({ ok: false }));
      const items = Array.isArray(res.data?.backups) ? res.data.backups : Array.isArray(res.data?.items) ? res.data.items : [];
      if (items.length === 0) {
        setChildren(backupsList, el("div", { className: "ch-st-muted" }, "Nenhum backup nomeado registrado ainda."));
        return;
      }
      setChildren(backupsList, items.map((b) => {
        const id = b.id || b.name;
        const metaText = formatBackupMeta(b);
        return el("div", { className: "ch-st-finding" },
          el("div", { className: "ch-st-row-between" },
            el("div", null,
              el("strong", null, String(b.name || b.label || id)),
              metaText ? el("span", { className: "ch-st-muted", style: { marginLeft: "8px" } }, metaText) : null,
            ),
            el("div", { className: "ch-st-row" },
              el("button", {
                type: "button",
                className: "ch-st-btn",
                onClick: async () => {
                  const r = await apiJson("/_larpcode/backups/restore", { method: "POST", body: JSON.stringify({ id }) });
                  backupStatus.textContent = r.ok ? `Backup "${b.name || id}" restaurado.` : (r.data?.error?.message || "Falha ao restaurar backup.");
                  backupStatus.dataset.err = r.ok ? "0" : "1";
                },
              }, "Restaurar"),
              el("button", {
                type: "button",
                className: "ch-st-btn ch-st-btn-danger",
                onClick: async () => {
                  const r = await apiJson("/_larpcode/backups/delete", { method: "POST", body: JSON.stringify({ id }) });
                  backupStatus.textContent = r.ok ? "Backup removido." : (r.data?.error?.message || "Falha ao remover.");
                  backupStatus.dataset.err = r.ok ? "0" : "1";
                  refreshBackups();
                },
              }, "Excluir"),
            ),
          ),
          b.reason ? el("div", { className: "ch-st-muted" }, String(b.reason)) : null,
        );
      }));
    };

    modalBody.append(
      el("div", { className: "ch-st-card" },
        el("div", { className: "ch-st-card-head" },
          el("h3", { className: "ch-st-card-title" }, "Verificação de Carregamento Auto JB"),
          el("div", { className: "ch-st-row" },
            el("button", { type: "button", className: "ch-st-btn", onClick: refreshVerify }, "Reverificar"),
            el("button", {
              type: "button",
              className: "ch-st-btn ch-st-btn-primary",
              onClick: async () => {
                const r = await apiJson("/_larpcode/jb/backup-snapshot", { method: "POST", body: JSON.stringify({}) });
                backupStatus.textContent = r.ok ? "Snapshot do Auto JB criado com sucesso." : (r.data?.error?.message || "Falha ao criar snapshot.");
                backupStatus.dataset.err = r.ok ? "0" : "1";
                refreshBackups();
              },
            }, "Snapshot Auto JB (1 clique)"),
          ),
        ),
        verifyBox,
      ),
      el("div", { className: "ch-st-card" },
        el("h3", { className: "ch-st-card-title" }, "Sincronização Segura de AGENTS.md (Opt-in)"),
        el("div", { className: "ch-st-muted" }, "Sincroniza apenas um bloco delimitado no AGENTS.md do projeto escolhido, preservando todo o restante do arquivo."),
        el("div", { className: "ch-st-row" },
          syncPathInput,
          el("button", {
            type: "button",
            className: "ch-st-btn",
            onClick: async () => {
              if (window.__CATHORIZON_NATIVE__ && typeof window.__CATHORIZON_NATIVE__.pickDirectory === "function") {
                try {
                  const dir = await window.__CATHORIZON_NATIVE__.pickDirectory({ title: "Escolher pasta do projeto" });
                  if (typeof dir === "string" && dir.trim()) {
                    syncPathInput.value = dir.trim();
                    const r = await apiJson("/_larpcode/jb/agents-sync?project=" + encodeURIComponent(dir.trim())).catch(() => ({ ok: false }));
                    if (r.ok && r.data) {
                      syncStatus.textContent = r.data.hasBlock
                        ? `Bloco ativo em AGENTS.md${r.data.syncedName ? ` (${r.data.syncedName})` : ""}.`
                        : "Projeto selecionado · nenhum bloco sincronizado ainda.";
                      syncStatus.dataset.err = "0";
                    }
                  }
                } catch {}
              }
            },
          }, "Escolher Pasta"),
          el("button", {
            type: "button",
            className: "ch-st-btn ch-st-btn-primary",
            onClick: async () => {
              const project = syncPathInput.value.trim();
              if (!project) {
                syncStatus.textContent = "Informe ou escolha a pasta do projeto primeiro.";
                syncStatus.dataset.err = "1";
                return;
              }
              const r = await apiJson("/_larpcode/jb/agents-sync", {
                method: "POST",
                body: JSON.stringify({ project, action: "apply" }),
              });
              syncStatus.textContent = r.ok ? "Bloco AGENTS.md sincronizado com segurança." : (r.data?.error?.message || "Falha ao sincronizar AGENTS.md.");
              syncStatus.dataset.err = r.ok ? "0" : "1";
            },
          }, "Sincronizar"),
          el("button", {
            type: "button",
            className: "ch-st-btn",
            onClick: async () => {
              const project = syncPathInput.value.trim();
              if (!project) {
                syncStatus.textContent = "Informe ou escolha a pasta do projeto primeiro.";
                syncStatus.dataset.err = "1";
                return;
              }
              const r = await apiJson("/_larpcode/jb/agents-sync", {
                method: "POST",
                body: JSON.stringify({ project, action: "clear" }),
              });
              syncStatus.textContent = r.ok ? "Bloco removido do AGENTS.md." : (r.data?.error?.message || "Falha ao remover bloco.");
              syncStatus.dataset.err = r.ok ? "0" : "1";
            },
          }, "Desativar Bloco"),
        ),
        syncStatus,
      ),
      el("div", { className: "ch-st-card" },
        el("div", { className: "ch-st-card-head" },
          el("h3", { className: "ch-st-card-title" }, "Linha do Tempo de Backups Nomeados"),
          el("button", { type: "button", className: "ch-st-btn", onClick: refreshBackups }, "Atualizar Lista"),
        ),
        backupsList,
        backupStatus,
      ),
    );

    refreshVerify();
    refreshBackups();
  }

  // ===================== TAB 4: CATÁLOGO DEV =====================
  let catItems = [];
  let catSearch = "";
  let catKind = "all";
  let catInstalledOnly = false;
  let catCategory = "all";
  const catCart = new Set();

  function renderCatalogTab() {
    modalBody.replaceChildren();
    const listBox = el("div", { className: "ch-st-catalog-grid" });
    const progressWrap = el("div", { className: "ch-st-card", hidden: true });
    const progressBar = el("div", { className: "ch-st-progress-fill" });
    const progressLabel = el("div", { className: "ch-st-muted" });
    const progressResults = el("div", { className: "ch-st-findings", style: { maxHeight: "140px" } });
    const cancelBtn = el("button", {
      type: "button",
      className: "ch-st-btn ch-st-btn-danger",
      onClick: async () => { await apiJson("/_larpcode/studio/catalog/cancel", { method: "POST", body: JSON.stringify({}) }); },
    }, "Cancelar");
    progressWrap.append(
      el("div", { className: "ch-st-row-between" }, progressLabel, cancelBtn),
      el("div", { className: "ch-st-progress-track" }, progressBar),
      progressResults,
    );

    const cartLabel = el("strong", null, "Carrinho vazio");
    const installCartBtn = el("button", {
      type: "button",
      className: "ch-st-btn ch-st-btn-primary",
      disabled: true,
      onClick: () => startBatchInstall(Array.from(catCart)),
    }, "Instalar selecionados");
    const clearCartBtn = el("button", {
      type: "button",
      className: "ch-st-btn",
      disabled: true,
      onClick: () => { catCart.clear(); drawCatalogItems(); },
    }, "Limpar");

    const catChipsBox = el("div", { className: "ch-st-row" });
    const statusLine = el("div", { className: "ch-st-status-line" });

    const updateCartUi = () => {
      const n = catCart.size;
      cartLabel.textContent = n === 0 ? "Carrinho vazio" : `${n} item(ns) no carrinho`;
      installCartBtn.disabled = n === 0;
      clearCartBtn.disabled = n === 0;
    };

    const drawCatalogItems = () => {
      updateCartUi();
      const q = catSearch.trim().toLowerCase();
      const filtered = catItems.filter((item) => {
        if (catKind !== "all" && item.kind !== catKind) return false;
        if (catInstalledOnly && !item.installed) return false;
        if (catCategory !== "all" && item.category !== catCategory) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          (item.description || "").toLowerCase().includes(q) ||
          (item.category || "").toLowerCase().includes(q) ||
          (item.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      });

      if (filtered.length === 0) {
        listBox.replaceChildren(el("div", { className: "ch-st-muted" }, "Nenhum item encontrado para esse filtro."));
        return;
      }

      listBox.replaceChildren(...filtered.map((item) => {
        const selected = catCart.has(item.id);
        const testStatus = el("div", { className: "ch-st-status-line" });
        const actions = [
          el("button", {
            type: "button",
            className: "ch-st-btn",
            onClick: () => {
              if (catCart.has(item.id)) catCart.delete(item.id);
              else catCart.add(item.id);
              drawCatalogItems();
            },
          }, selected ? "No carrinho ✓" : "+ Carrinho"),
          el("button", {
            type: "button",
            className: "ch-st-btn ch-st-btn-primary",
            onClick: () => startBatchInstall([item.id]),
          }, item.installed ? "Reinstalar" : "Instalar"),
        ];
        if (item.kind === "mcp") {
          actions.push(el("button", {
            type: "button",
            className: "ch-st-btn",
            onClick: async () => {
              testStatus.textContent = "Testando handshake stdio…";
              testStatus.dataset.err = "0";
              const r = await apiJson("/_larpcode/studio/catalog/test-mcp", {
                method: "POST",
                body: JSON.stringify({ id: item.id, name: item.name }),
              });
              testStatus.textContent = r.data?.message || (r.ok ? "Handshake OK." : "Falha no handshake MCP.");
              testStatus.dataset.err = r.ok ? "0" : "1";
            },
          }, "Testar MCP"));
        }
        return el("div", { className: "ch-st-cat-item", dataset: { selected: selected ? "1" : "0" } },
          el("div", { className: "ch-st-row-between" },
            el("strong", null, item.name),
            el("span", { className: "ch-st-badge", dataset: { tone: item.installed ? "ok" : "" } }, item.installed ? "Instalado" : item.kind.toUpperCase()),
          ),
          el("div", { className: "ch-st-muted" }, `${item.category} · ${item.status || ""}`),
          el("div", { style: { fontSize: "12px" } }, item.description || ""),
          item.notes ? el("div", { className: "ch-st-muted", style: { fontSize: "11px" } }, item.notes) : null,
          el("div", { className: "ch-st-row" }, actions),
          testStatus,
        );
      }));
    };

    const pollJob = async () => {
      if (disposed || !modalOpen || activeTab !== "catalog") return;
      const res = await apiJson("/_larpcode/studio/catalog/job").catch(() => ({ ok: false }));
      const job = res.data?.job;
      if (!job) {
        progressWrap.hidden = true;
        return;
      }
      progressWrap.hidden = false;
      const pct = job.total > 0 ? Math.round((job.done / job.total) * 100) : 0;
      progressBar.style.width = `${pct}%`;
      cancelBtn.disabled = !job.running;
      progressLabel.textContent = job.running
        ? `Instalando ${job.done}/${job.total} (${pct}%) · ${job.current || ""}`
        : `Concluído: ${job.done}/${job.total}${job.cancelled ? " (cancelado)" : ""}`;
      progressResults.replaceChildren(...(job.results || []).map((r) =>
        el("div", { className: "ch-st-row-between" },
          el("span", null, `${r.name}: ${r.message}`),
          el("span", { className: "ch-st-badge", dataset: { tone: r.ok ? "ok" : "danger" } }, r.ok ? "OK" : "Erro"),
        ),
      ));
      if (job.running) {
        catalogPollTimer = setTimeout(pollJob, 250);
      } else {
        catCart.clear();
        await loadCatalog();
      }
    };

    const startBatchInstall = async (ids) => {
      if (!ids || ids.length === 0) return;
      statusLine.textContent = "Iniciando instalação…";
      statusLine.dataset.err = "0";
      const res = await apiJson("/_larpcode/studio/catalog/install", {
        method: "POST",
        body: JSON.stringify({ ids }),
      });
      if (!res.ok) {
        statusLine.textContent = res.data?.error?.message || "Falha ao iniciar instalação.";
        statusLine.dataset.err = "1";
        return;
      }
      statusLine.textContent = "";
      pollJob();
    };

    const loadCatalog = async () => {
      const res = await apiJson("/_larpcode/studio/catalog").catch(() => ({ ok: false }));
      if (res.ok && Array.isArray(res.data?.items)) {
        catItems = res.data.items;
      } else {
        try {
          const fallback = await fetch("/_assets/cathorizon-catalog.json").then((r) => r.json());
          catItems = Array.isArray(fallback?.entries) ? fallback.entries.map((e) => ({ ...e, installed: false })) : [];
        } catch {
          catItems = [];
        }
      }
      const categories = ["all", ...Array.from(new Set(catItems.map((i) => i.category).filter(Boolean)))];
      catChipsBox.replaceChildren(...categories.map((cat) =>
        el("button", {
          type: "button",
          className: "ch-st-chip",
          "aria-pressed": String(catCategory === cat),
          onClick: () => { catCategory = cat; loadCatalog(); },
        }, cat === "all" ? "Todas categorias" : cat),
      ));
      drawCatalogItems();
    };

    modalBody.append(
      el("div", { className: "ch-st-card" },
        el("div", { className: "ch-st-row" },
          el("input", {
            type: "search",
            className: "ch-st-input ch-st-input-grow",
            placeholder: "Buscar skills dev, RE, SAST ou templates MCP…",
            value: catSearch,
            onInput: (e) => { catSearch = e.target.value; drawCatalogItems(); },
          }),
          [["all", "Todos"], ["skill", "Skills (offline)"], ["mcp", "MCPs"]].map(([k, lbl]) =>
            el("button", {
              type: "button",
              className: "ch-st-chip",
              "aria-pressed": String(catKind === k),
              onClick: () => { catKind = k; renderCatalogTab(); },
            }, lbl),
          ),
          el("button", {
            type: "button",
            className: "ch-st-chip",
            "aria-pressed": String(catInstalledOnly),
            onClick: () => { catInstalledOnly = !catInstalledOnly; renderCatalogTab(); },
          }, "Instalados"),
        ),
        catChipsBox,
        el("div", { className: "ch-st-row-between" },
          cartLabel,
          el("div", { className: "ch-st-row" }, clearCartBtn, installCartBtn),
        ),
        statusLine,
      ),
      progressWrap,
      listBox,
    );

    loadCatalog();
    pollJob();
  }

  // ===================== TAB 5: SCANNER ESTÁTICO =====================
  let lastScan = null;
  let scanSeverityFilter = "all";

  function renderScannerTab() {
    modalBody.replaceChildren();
    const pathInput = el("input", {
      type: "text",
      className: "ch-st-input ch-st-input-grow",
      placeholder: "Cole o caminho de uma pasta, .zip, .exe, .dll ou script…",
      value: lastScan?.target || "",
    });
    const statusLine = el("div", { className: "ch-st-status-line" });
    const resultHost = el("div", { style: { display: "flex", flexDirection: "column", gap: "10px" } });

    const runScan = async () => {
      const target = pathInput.value.trim();
      if (!target) {
        statusLine.textContent = "Informe ou escolha uma pasta, arquivo ou .zip.";
        statusLine.dataset.err = "1";
        return;
      }
      statusLine.textContent = "Analisando estaticamente (100% offline)…";
      statusLine.dataset.err = "0";
      const res = await apiJson("/_larpcode/studio/scanner/scan", {
        method: "POST",
        body: JSON.stringify({ path: target }),
      });
      if (!res.ok || !res.data || !res.data.ok) {
        statusLine.textContent = res.data?.error?.message || res.data?.error || "Falha ao analisar caminho.";
        statusLine.dataset.err = "1";
        return;
      }
      lastScan = res.data;
      statusLine.textContent = "";
      drawScanResult();
    };

    const drawScanResult = () => {
      resultHost.replaceChildren();
      if (!lastScan) return;
      const s = lastScan;
      const findings = (s.findings || []).filter((f) => scanSeverityFilter === "all" || f.severity === scanSeverityFilter);
      const sevChips = ["all", "critical", "high", "medium", "info"].map((sev) => {
        const labelMap = { all: "Todos", critical: `Crítico (${s.counts?.critical || 0})`, high: `Alto (${s.counts?.high || 0})`, medium: `Médio (${s.counts?.medium || 0})`, info: `Info (${s.counts?.info || 0})` };
        return el("button", {
          type: "button",
          className: "ch-st-chip",
          "aria-pressed": String(scanSeverityFilter === sev),
          onClick: () => { scanSeverityFilter = sev; drawScanResult(); },
        }, labelMap[sev]);
      });

      const findingsBox = el("div", { className: "ch-st-findings" });
      if (findings.length === 0) {
        findingsBox.appendChild(el("div", { className: "ch-st-muted" }, "Nenhum achado para o filtro selecionado."));
      } else {
        for (const f of findings) {
          findingsBox.appendChild(el("div", { className: "ch-st-finding" },
            el("div", { className: "ch-st-row-between" },
              el("strong", null, f.title),
              el("span", { className: "ch-st-badge", dataset: { tone: f.severity } }, `${f.severity.toUpperCase()} · ${f.category}`),
            ),
            el("div", { className: "ch-st-muted" }, `${f.file}${f.line ? ":" + f.line : ""}`),
            f.snippet ? el("div", { className: "ch-st-code" }, f.snippet) : null,
            f.detail ? el("div", { className: "ch-st-muted" }, f.detail) : null,
          ));
        }
      }

      resultHost.append(
        el("div", { className: "ch-st-card" },
          el("div", { className: "ch-st-row-between" },
            el("div", null,
              el("h3", { className: "ch-st-card-title" }, s.verdictLabel || "Resultado"),
              el("div", { className: "ch-st-muted" }, `${s.name} (${s.kind}) · ${s.filesScanned} arquivo(s) · ${s.elapsedMs}ms${s.truncated ? " · truncado" : ""}${s.signed === true ? " · PE Assinado" : s.signed === false ? " · PE Sem assinatura" : ""}`),
            ),
            el("span", { className: "ch-st-badge", dataset: { tone: s.verdict } }, `Risco ${s.score}/100`),
          ),
          s.sha256 ? el("div", { className: "ch-st-row" },
            el("code", { className: "ch-st-code", style: { flex: "1" } }, `SHA-256: ${s.sha256}`),
            el("button", {
              type: "button",
              className: "ch-st-btn",
              onClick: () => {
                if (navigator.clipboard) navigator.clipboard.writeText(s.sha256).then(() => { statusLine.textContent = "SHA-256 copiado."; }).catch(() => {});
              },
            }, "Copiar SHA-256"),
            el("button", {
              type: "button",
              className: "ch-st-btn",
              onClick: () => {
                const vtUrl = `https://www.virustotal.com/gui/file/${encodeURIComponent(s.sha256)}`;
                if (window.__CATHORIZON_NATIVE__ && typeof window.__CATHORIZON_NATIVE__.openExternal === "function") {
                  window.__CATHORIZON_NATIVE__.openExternal(vtUrl).catch(() => {});
                } else {
                  window.open(vtUrl, "_blank", "noopener,noreferrer");
                }
              },
            }, "Ver no VirusTotal ↗"),
          ) : null,
          el("div", { className: "ch-st-row" }, sevChips),
          findingsBox,
        ),
      );
    };

    modalBody.append(
      el("div", { className: "ch-st-card" },
        el("div", { className: "ch-st-card-head" },
          el("h3", { className: "ch-st-card-title" }, "Scanner Estático Defensivo"),
          el("span", { className: "ch-st-badge", dataset: { tone: "ok" } }, "100% Offline · Sem execução"),
        ),
        el("div", { className: "ch-st-muted" }, "Inspeciona pastas, .zip, .exe, .dll e scripts em busca de hooks de build, PE disfarçado, alta entropia/packers, webhooks de exfiltração e ofuscação."),
        el("div", { className: "ch-st-row" },
          pathInput,
          el("button", {
            type: "button",
            className: "ch-st-btn",
            onClick: async () => {
              if (window.__CATHORIZON_NATIVE__ && typeof window.__CATHORIZON_NATIVE__.pickDirectory === "function") {
                try {
                  const p = await window.__CATHORIZON_NATIVE__.pickDirectory({ title: "Escolher pasta para análise" });
                  if (typeof p === "string" && p) { pathInput.value = p; runScan(); }
                } catch {}
              }
            },
          }, "Pasta"),
          el("button", {
            type: "button",
            className: "ch-st-btn",
            onClick: async () => {
              if (window.__CATHORIZON_NATIVE__ && typeof window.__CATHORIZON_NATIVE__.pickFiles === "function") {
                try {
                  const p = await window.__CATHORIZON_NATIVE__.pickFiles({ title: "Escolher arquivo (.zip, .exe, .dll, script)" });
                  const first = Array.isArray(p) ? p[0] : p;
                  if (typeof first === "string" && first) { pathInput.value = first; runScan(); }
                } catch {}
              }
            },
          }, "Arquivo / .zip"),
          el("button", { type: "button", className: "ch-st-btn ch-st-btn-primary", onClick: runScan }, "Analisar"),
        ),
        statusLine,
      ),
      resultHost,
    );

    if (lastScan) drawScanResult();
  }

  // ===================== TAB 6: SISTEMA, GATEWAY & UPDATES =====================
  function promptEnhancerCard() {
    const choice = state.promptEnhancer;
    const message = el("span", { className: "ch-st-muted", role: "status" });
    const enabled = el("input", { type: "checkbox", checked: choice.enabled, onChange: save });
    const mode = el("select", { className: "ch-st-select", "aria-label": "Modo de aprimoramento", onChange: save },
      ...[["auto", "Automático"], ["architect", "Arquitetura"], ["surgical", "Depuração"], ["ultra", "Detalhado"]]
        .map(([value, label]) => el("option", { value, selected: value === choice.mode }, label)));
    const sample = el("textarea", { className: "ch-st-textarea", rows: 2, maxlength: 16000, "aria-label": "Texto para prévia", placeholder: "Digite um pedido para ver como será enviado." });
    const result = el("pre", { className: "ch-st-pre", "aria-live": "polite", hidden: true, style: { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } });
    const preview = el("button", { type: "button", className: "ch-st-btn", onClick: showPreview }, "Ver prévia");

    async function save() {
      const preference = { enabled: enabled.checked, mode: mode.value };
      enabled.disabled = mode.disabled = true;
      try {
        const reply = await apiJson("/_larpcode/studio/state", { method: "POST", body: JSON.stringify({ promptEnhancer: preference }) });
        if (!reply.ok || !reply.data?.state?.promptEnhancer) throw new Error("Não foi possível salvar.");
        state.promptEnhancer = reply.data.state.promptEnhancer;
        applyVisualState();
        message.textContent = "Preferência salva.";
      } catch {
        enabled.checked = state.promptEnhancer.enabled;
        mode.value = state.promptEnhancer.mode;
        message.textContent = "Não foi possível salvar a preferência.";
      } finally {
        enabled.disabled = mode.disabled = false;
      }
    }

    async function showPreview() {
      if (!sample.value.trim()) { sample.focus(); return; }
      const text = sample.value;
      const selected = mode.value;
      preview.disabled = true;
      result.hidden = true;
      try {
        const reply = await apiJson("/_larpcode/studio/prompts/preview", { method: "POST", body: JSON.stringify({ text, mode: selected }) });
        if (!reply.ok || typeof reply.data?.text !== "string") throw new Error("Prévia indisponível.");
        if (sample.value === text && mode.value === selected) {
          result.textContent = reply.data.text;
          result.hidden = false;
        }
      } catch {
        message.textContent = "Não foi possível carregar a prévia.";
      } finally {
        preview.disabled = false;
      }
    }
    sample.addEventListener("input", () => { result.hidden = true; });
    mode.addEventListener("change", () => { result.hidden = true; });
    return el("section", { className: "ch-st-card" },
      el("h3", { className: "ch-st-card-title" }, "Aprimoramento de prompts"),
      el("div", { className: "ch-st-row" },
        el("label", { className: "ch-st-toggle" }, enabled, "Aprimorar ao enviar"), mode, message),
      el("p", { className: "ch-st-muted" }, "Ajusta pedidos de texto no próprio CatHorizon. Use #raw em uma mensagem para enviar o original."),
      sample, preview, result);
  }

  function renderSystemTab() {
    modalBody.replaceChildren();
    const gwBox = el("div", null, el("span", { className: "ch-st-muted" }, "Carregando status do Gateway…"));
    const diagBox = el("div", null, el("span", { className: "ch-st-muted" }, "Clique em Executar Diagnóstico para verificar rede, motor e perfil."));
    const updBox = el("div", null, el("span", { className: "ch-st-muted" }, "Consultando status de atualizações…"));

    const loadGateway = async () => {
      const res = await apiJson("/_larpcode/gateway").catch(() => ({ ok: false }));
      if (!res.ok || !res.data) {
        gwBox.replaceChildren(el("span", { className: "ch-st-muted" }, "Gateway local indisponível."));
        return;
      }
      const d = res.data;
      const cfg = d.config || d.settings || d;
      const toggleGw = async (patch) => {
        await apiJson("/_larpcode/gateway", { method: "POST", body: JSON.stringify(patch) });
        loadGateway();
      };
      setChildren(
        gwBox,
        el("div", { className: "ch-st-row" },
          el("span", { className: "ch-st-badge", dataset: { tone: d.running || d.enabled ? "ok" : "" } }, d.running || d.enabled ? "Gateway Ativo" : "Gateway Inativo"),
          d.url || d.baseUrl ? el("span", { className: "ch-st-muted" }, String(d.url || d.baseUrl)) : null,
        ),
        el("div", { className: "ch-st-row", style: { marginTop: "8px" } },
          el("label", { className: "ch-st-toggle" },
            el("input", { type: "checkbox", checked: Boolean(cfg.failoverEnabled ?? cfg.failover), onChange: (e) => toggleGw({ failoverEnabled: e.target.checked, failover: e.target.checked }) }),
            "Failover automático (opt-in)",
          ),
          el("label", { className: "ch-st-toggle" },
            el("input", { type: "checkbox", checked: Boolean(cfg.cooldownEnabled ?? cfg.cooldown), onChange: (e) => toggleGw({ cooldownEnabled: e.target.checked, cooldown: e.target.checked }) }),
            "Cooldown por erro",
          ),
          el("label", { className: "ch-st-toggle" },
            el("input", { type: "checkbox", checked: Boolean(cfg.contextSanitize ?? cfg.sanitizeContext), onChange: (e) => toggleGw({ contextSanitize: e.target.checked, sanitizeContext: e.target.checked }) }),
            "Sanitização de contexto",
          ),
          el("button", {
            type: "button",
            className: "ch-st-btn",
            onClick: async () => {
              await apiJson("/_larpcode/gateway/cooldowns/clear", { method: "POST", body: JSON.stringify({}) });
              loadGateway();
            },
          }, "Limpar Cooldowns"),
        ),
      );
    };

    const runDiagnostics = async () => {
      diagBox.replaceChildren(el("span", { className: "ch-st-muted" }, "Executando diagnóstico unificado…"));
      const res = await apiJson("/_larpcode/diagnostics?probe=1").catch(() => ({ ok: false }));
      if (!res.ok || !res.data) {
        diagBox.replaceChildren(el("span", { className: "ch-st-muted" }, "Endpoint de diagnóstico ainda não disponível nesta sessão."));
        return;
      }
      const checks = Array.isArray(res.data.checks) ? res.data.checks : [];
      const wrap = el("div", { className: "ch-st-findings" });
      for (const c of checks) {
        const tone = c.status === "ok" || c.ok === true ? "ok" : c.status === "warn" ? "warn" : "danger";
        wrap.appendChild(el("div", { className: "ch-st-finding" },
          el("div", { className: "ch-st-row-between" },
            el("strong", null, String(c.label || c.name || c.id || "Check")),
            el("div", { className: "ch-st-row" },
              el("span", { className: "ch-st-badge", dataset: { tone } }, String(c.status || (c.ok ? "OK" : "Falha"))),
              c.repairAction || c.repairId
                ? el("button", {
                    type: "button",
                    className: "ch-st-btn",
                    onClick: async () => {
                      await apiJson("/_larpcode/diagnostics/repair", {
                        method: "POST",
                        body: JSON.stringify({ action: c.repairAction || c.repairId, id: c.repairId || c.id }),
                      });
                      runDiagnostics();
                    },
                  }, "Reparar")
                : null,
            ),
          ),
          c.detail || c.message ? el("div", { className: "ch-st-muted" }, String(c.detail || c.message)) : null,
        ));
      }
      diagBox.replaceChildren(wrap.childNodes.length ? wrap : el("span", { className: "ch-st-muted" }, "Diagnóstico concluído sem pendências."));
    };

    const updateAbort = new AbortController();
    const dismissedKey = "cathorizon.update.dismissed.v1";
    let updateStatus = null, updatePending = false, updateAlive = true, failedUpdateAction = "status";
    const validVersion = value => typeof value === "string" && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value)
      && value.split(".").every(part => Number.isSafeInteger(Number(part)));
    const releaseLink = value => {
      if (!validVersion(value?.latestVersion) || value.repo !== "Drakksz/CatHorizon") return null;
      const url = `https://github.com/Drakksz/CatHorizon/releases/tag/v${value.latestVersion}`;
      return !value.releaseUrl || value.releaseUrl === url ? url : null;
    };
    const verifiedInstaller = value => value?.ready === true && typeof value.stagedPath === "string" && value.stagedPath.length > 0
      && value.verified?.repo === "Drakksz/CatHorizon" && value.verified?.file === "CatHorizon-Setup.exe"
      && validVersion(value.verified?.version) && value.verified.version === value.latestVersion
      && /^[a-fA-F0-9]{64}$/.test(value.verified.sha256) && Number.isSafeInteger(value.verified.size) && value.verified.size >= 1024;
    const deferred = version => { try { return localStorage.getItem(dismissedKey) === version; } catch { return false; } };
    const closeUpdateNotice = () => { updateNotice?.close(); updateNotice?.remove(); updateNotice = null; };
    const deferVersion = version => {
      if (!validVersion(version)) return;
      try { localStorage.setItem(dismissedKey, version); } catch {}
      closeUpdateNotice();
      drawUpdates();
    };
    const showUpdateNotice = () => {
      const value = updateStatus;
      if (!updateAlive || !value?.available || !releaseLink(value) || deferred(value.latestVersion) || updateNotice) return;
      updateNotice = el("dialog", { className: "ch-st-update-dialog", "aria-label": `Atualização CatHorizon ${value.latestVersion}` },
        el("h2", null, `CatHorizon ${value.latestVersion} disponível`),
        el("p", { className: "ch-st-muted" }, "Você pode atualizar quando quiser. As opções continuam disponíveis na aba Sistema."),
        el("div", { className: "ch-st-row" },
          el("button", { type: "button", className: "ch-st-btn", onClick: () => deferVersion(value.latestVersion) }, `Adiar v${value.latestVersion}`),
          el("button", { type: "button", className: "ch-st-btn ch-st-btn-primary", onClick: closeUpdateNotice }, "Ver opções")));
      updateNotice.addEventListener("cancel", event => { event.preventDefault(); deferVersion(value.latestVersion); });
      document.body.append(updateNotice);
      updateNotice.showModal();
    };
    const updateMessage = (message, failure = false) => {
      const node = updBox.querySelector("[data-update-result]");
      if (!node) return;
      node.textContent = message;
      node.dataset.err = failure ? "1" : "0";
      node.setAttribute("role", failure ? "alert" : "status");
    };
    const failUpdate = (action, error) => {
      failedUpdateAction = action;
      drawUpdates();
      updateMessage(error.message || "Não foi possível concluir a atualização.", true);
      const retry = el("button", { type: "button", className: "ch-st-btn", "data-update-retry": action,
        onClick: () => void loadUpdates(failedUpdateAction) }, "Tentar novamente");
      updBox.append(retry);
      retry.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    const launchInstaller = async () => {
      if (updatePending || !verifiedInstaller(updateStatus)) return;
      updatePending = true;
      drawUpdates();
      try {
        if (typeof window.__CATHORIZON_NATIVE__?.launchVerifiedInstaller !== "function") throw Error("Abra o CatHorizon desktop para iniciar o instalador verificado.");
        await window.__CATHORIZON_NATIVE__.launchVerifiedInstaller(updateStatus.verified.version);
        if (updateAlive) updateMessage("Instalador verificado iniciado.");
      } catch (error) { if (updateAlive) updateMessage(error.message || String(error), true); }
      finally { updatePending = false; updBox.querySelectorAll("button").forEach(node => { node.disabled = false; }); }
    };
    const drawUpdates = () => {
      if (!updateAlive) return;
      const value = updateStatus;
      const version = value?.latestVersion;
      const url = releaseLink(value);
      const controls = el("div", { className: "ch-st-row" },
        el("button", { type: "button", className: "ch-st-btn", onClick: () => void loadUpdates("check") }, "Verificar Atualizações"));
      const message = el("div", { className: "ch-st-status-line", "data-update-result": true, "aria-live": "polite" });
      updBox.replaceChildren(el("p", { className: "ch-st-muted" }, value?.available && validVersion(version) ? `Nova versão: ${version}`
        : value?.checkedAt ? `Versão atual: ${value.currentVersion || "indisponível"}` : "Nenhuma verificação concluída nesta sessão."), controls, message);
      if (value?.available && url) {
        controls.append(el("button", { type: "button", className: "ch-st-btn ch-st-btn-primary", onClick: () => void loadUpdates("download") }, "Baixar & Verificar SHA-256"));
        const link = el("a", { className: "ch-st-btn", href: url, target: "_blank", rel: "noopener noreferrer", onClick: async event => {
          updateMessage("Download manual pela release não verifica SHA-256 no CatHorizon.");
          if (typeof window.__CATHORIZON_NATIVE__?.openExternal === "function") {
            event.preventDefault();
            try { await window.__CATHORIZON_NATIVE__.openExternal(url); }
            catch (error) { if (updateAlive) updateMessage(error.message || "Não foi possível abrir a release.", true); }
          }
        } }, "Abrir release");
        controls.append(link);
        controls.append(el("button", { type: "button", className: "ch-st-btn", onClick: () => {
          if (deferred(version)) { try { localStorage.removeItem(dismissedKey); } catch {} showUpdateNotice(); }
          else deferVersion(version);
        } }, deferred(version) ? `Mostrar aviso de v${version}` : `Adiar v${version}`));
        if (deferred(version)) updBox.append(el("p", { className: "ch-st-muted", "data-update-deferred": version }, `Aviso de v${version} adiado. Download e suporte continuam disponíveis.`));
      }
      if (verifiedInstaller(value)) controls.append(el("button", { type: "button", className: "ch-st-btn ch-st-btn-primary", onClick: () => void launchInstaller() }, "Executar Instalador Verificado"));
      if (value?.ready && !verifiedInstaller(value)) updateMessage("O motor não confirmou os metadados do instalador. Verifique a atualização novamente.", true);
      for (const control of controls.querySelectorAll("button")) control.disabled = updatePending || value?.busy === true;
    };
    async function loadUpdates(action = "status") {
      if (!updateAlive || updatePending) return;
      updatePending = true;
      drawUpdates();
      updateMessage(action === "download" ? "Baixando e verificando SHA-256…" : "Consultando atualizações…");
      try {
        const res = await apiJson(`/_larpcode/updates/${action}`, {
          ...(action === "status" ? {} : { method: "POST", body: JSON.stringify({}) }), signal: updateAbort.signal,
        });
        if (!updateAlive) return;
        if (!res.ok || res.data?.ok !== true) throw Error(typeof res.data?.error === "string" ? res.data.error : res.data?.error?.message || res.data?.message || "Verificador de atualizações indisponível.");
        if (res.data.repo !== "Drakksz/CatHorizon") throw Error("Origem de atualização não reconhecida.");
        updateStatus = res.data;
        if (action === "download" && !verifiedInstaller(updateStatus)) throw Error("O download não confirmou um instalador verificado.");
        updatePending = false;
        drawUpdates();
        if (action === "download") updateMessage("Setup verificado pronto para instalar.");
        if (action !== "download") showUpdateNotice();
      } catch (error) {
        updatePending = false;
        if (updateAlive && error.name !== "AbortError") failUpdate(action, error);
      } finally { updatePending = false; }
    }
    disposeSystemUpdates = () => { updateAlive = false; updateAbort.abort(); closeUpdateNotice(); };

    modalBody.append(
      el("div", { className: "ch-st-card" },
        el("div", { className: "ch-st-card-head" },
          el("h3", { className: "ch-st-card-title" }, "Gateway Local — Failover, Cooldown & Sanitização"),
          el("button", { type: "button", className: "ch-st-btn", onClick: loadGateway }, "Atualizar"),
        ),
        gwBox,
      ),
      promptEnhancerCard(),
      el("div", { className: "ch-st-card" },
        el("div", { className: "ch-st-card-head" },
          el("h3", { className: "ch-st-card-title" }, "Diagnóstico Unificado & Reparos Seguros"),
          el("button", { type: "button", className: "ch-st-btn ch-st-btn-primary", onClick: runDiagnostics }, "Executar Diagnóstico"),
        ),
        diagBox,
      ),
      el("div", { className: "ch-st-card", "data-cathorizon-updates": true },
        el("h3", { className: "ch-st-card-title" }, "Atualizações Verificadas (Drakksz/CatHorizon)"),
        updBox,
      ),
    );

    loadGateway();
    loadUpdates();
  }

  // --- Mount Triggers cleanly without disturbing SolidJS ---
  function isVisibleNode(node) {
    if (!node || !node.isConnected) return false;
    const r = node.getBoundingClientRect();
    return Boolean(r.width && r.height && r.top >= 0 && r.top < window.innerHeight && !node.closest("[hidden],[aria-hidden=true],[inert]"));
  }

  function mountTriggers() {
    if (disposed || !document.body) return;
    const hosts = [...document.querySelectorAll(".session-header-actions")]
      .filter(isVisibleNode)
      .sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right);
    const host = hosts[0] || document.body;
    const floating = host === document.body;
    studioTrigger.classList.toggle("ch-st-trigger-floating", floating);
    petsTrigger.classList.toggle("ch-st-trigger-floating", floating);
    mediaTrigger.classList.toggle("ch-md-trigger-floating", floating);
    if (studioTrigger.parentNode !== host) host.prepend(studioTrigger);
    if (petsTrigger.parentNode !== host) host.prepend(petsTrigger);
    if (mediaTrigger.parentNode !== host) host.prepend(mediaTrigger);
  }

  let scanQueued = false;
  function queueDomSync() {
    if (disposed || scanQueued || document.hidden) return;
    scanQueued = true;
    requestAnimationFrame(() => {
      scanQueued = false;
      if (disposed) return;
      mountTriggers();
      if (state.prism.enabled) syncComposerRim();
      if (state.mascot.enabled) syncMascots();
      if (state.hud.enabled && state.hud.showHomeCard) syncHomeUsageCard();
    });
  }

  // --- Event Listeners & Lifecycle ---
  const onVis = () => {
    if (document.hidden) {
      stopAsciiLoop(false);
    } else if (!winBlurred) {
      if (state.ascii.enabled && !(state.wallpaper.enabled && state.wallpaper.file)) syncAsciiBackground();
      if (mediaOpen) refreshMedia(false);
    }
  };
  const onBlur = () => {
    winBlurred = true;
    stopAsciiLoop(false);
  };
  const onFocus = () => {
    winBlurred = false;
    if (state.ascii.enabled && !(state.wallpaper.enabled && state.wallpaper.file)) syncAsciiBackground();
    queueDomSync();
  };
  const onResize = () => {
    if (state.ascii.enabled && !document.hidden && !winBlurred) syncAsciiBackground();
    if (state.mascot.enabled) positionMascotDock();
    if (mediaOpen) placeMediaPanel();
    mountTriggers();
  };
  const onScroll = () => {
    if (state.mascot.enabled) positionMascotDock();
  };
  const onMouseMove = (e) => {
    if (!state.prism.enabled || document.hidden || winBlurred) return;
    mouseX = e.clientX;
    mouseY = e.clientY;
    if (!moveQueued) {
      moveQueued = true;
      requestAnimationFrame(paintRimSpot);
    }
  };
  const onKeyDown = (e) => {
    if (updateNotice?.open) return;
    if (modalOpen && e.key === "Tab") {
      const dialog = modalBackdrop.querySelector(".ch-st-modal");
      const focusable = [...dialog.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
        .filter((node) => !node.closest("[hidden]") && node.getClientRects().length > 0);
      if (!focusable.length) { e.preventDefault(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        e.preventDefault(); first.focus();
      }
    }
    if (e.key === "Escape") {
      if (modalOpen) { e.preventDefault(); closeModal(); return; }
      if (mediaOpen) { e.preventDefault(); closeMediaPanel(); return; }
      if (hudDrawerOpen) { hudDrawerOpen = false; hudDrawer.style.display = "none"; return; }
    }
    if (state.mascot.enabled && e.target && e.target.closest && e.target.closest('[data-component="composer"], [data-component="composer-editor"], [data-slot="new-session-composer"], [data-component="dock-prompt"], [data-cathorizon-pet-host]')) {
      typingUntil = performance.now() + 900;
    }
  };
  const onPointerDown = (e) => {
    if (mediaOpen && !mediaPanel.contains(e.target) && !mediaTrigger.contains(e.target)) {
      closeMediaPanel();
    }
  };

  document.addEventListener("visibilitychange", onVis);
  window.addEventListener("blur", onBlur);
  window.addEventListener("focus", onFocus);
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("scroll", onScroll, { capture: true, passive: true });
  window.addEventListener("mousemove", onMouseMove, { passive: true });
  window.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("pointerdown", onPointerDown, true);

  const petTimer = setInterval(() => {
    if (disposed || document.hidden || winBlurred || !state.mascot.enabled) return;
    positionMascotDock();
    if (petSlots.length === 0 || mascotDock.style.display === "none") return;
    const reduce = reducedMotion();
    if (!reduce) petStep++;
    const now = performance.now();
    const activity = companionActivity(findVisibleComposer());
    for (let i = petSlots.length - 1; i >= 0; i--) {
      const s = petSlots[i];
      if (!s.cv.isConnected) {
        s.cv.width = 0; s.cv.height = 0;
        petSlots.splice(i, 1);
        continue;
      }
      const paintKey = reduce + "|" + activity.mode + "|" + activity.autoJB + "|" + window.devicePixelRatio;
      if (reduce && s.lastPaint === paintKey) continue;
      s.lastPaint = paintKey;
      s.cv.dataset.petMode = activity.mode;
      s.wrap.dataset.mode = activity.mode;
      s.wrap.dataset.jbActive = String(activity.autoJB);
      const blink = !reduce && (petStep + s.phase) % 34 === 0;
      const jump = !reduce && now < s.jumpUntil;
      s.cv.style.transform = !reduce && activity.mode === "walking" ? "translateX(" + (Math.sin((petStep + s.phase) * 0.23) * 4).toFixed(1) + "px)" : "none";
      drawPet(s.cv, s.kind, blink, reduce ? 0 : petStep + s.phase, jump, state.mascot.scale || 1, activity);
    }
  }, 120);

  const hudTimer = setInterval(() => {
    if (!disposed && !document.hidden && !winBlurred && state.hud.enabled) {
      fetchUsageStats();
    }
  }, 25000);

  const mo = new MutationObserver(queueDomSync);
  const ownsUiPreferencesSync = !getUiPreferencesSync();
  let uiPreferencesSync;
  try { uiPreferencesSync = startUiPreferencesSync(); } catch { /* Rendering remains available through the current session cookie. */ }

  function boot() {
    if (disposed) return;
    attachBgNodes();
    mountTriggers();
    applyVisualState();
    mo.observe(document.documentElement, { childList: true, subtree: true });
    // Fetch persisted state from server (never blocks initial render)
    apiJson("/_larpcode/studio/state")
      .then((res) => {
        if (!disposed && res.ok && res.data && res.data.state) {
          state = mergeState(DEFAULT_STATE, res.data.state);
          applyVisualState();
          if (state.hud.enabled) fetchUsageStats();
        }
      })
      .catch(() => {});
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }

  window.__CATHORIZON_STUDIO__ = {
    open: openModal,
    close: closeModal,
    getState: () => structuredClone(state),
    dispose() {
      disposed = true;
      disposeSystemUpdates();
      if (ownsUiPreferencesSync) uiPreferencesSync?.dispose();
      mo.disconnect();
      clearInterval(petTimer);
      clearInterval(hudTimer);
      stopAsciiLoop(true);
      stopPreviewLoop();
      stopCatalogPoll();
      clearTimeout(mediaTimer);
      releaseWallpaperBlob();
      clearMascotDock();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
      dynStyle.remove();
      wpBox.remove();
      asciiCanvas.remove();
      mascotDock.remove();
      hudPill.remove();
      hudDrawer.remove();
      studioTrigger.remove();
      petsTrigger.remove();
      mediaTrigger.remove();
      mediaPanel.remove();
      modalBackdrop.remove();
      document.documentElement.removeAttribute("data-ch-theme");
      document.documentElement.removeAttribute("data-ch-bg-active");
      if (document.documentElement.dataset.chPetRenderer === "studio") document.documentElement.removeAttribute("data-ch-pet-renderer");
    },
  };
})();
