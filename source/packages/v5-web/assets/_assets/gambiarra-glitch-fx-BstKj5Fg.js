import { F as e, N as t, P as n, T as r, h as i, i as a, v as o, x as s } from "./solid-DqNkeKnl.js";
import { _ as c, a as l, c as u, f as d, n as f, o as p, p as m, v as h } from "./web-9Hb5TzXy.js";
var g = `/_assets/gambiarra-logo-DUqw1dSh.png`,
  _ = `/_assets/gambiarra-logo-devil-BxHGxnbw.png`,
  v = `gambiarra:auto-jb-ui`,
  y = `gambiarracode:custom-theme`;
function b() {
  try {
    return sessionStorage.getItem(v) === `1`;
  } catch {
    return !1;
  }
}
function x() {
  try {
    let e = localStorage.getItem(y);
    if (!e) return !0;
    let t = JSON.parse(e);
    return typeof t.jbOverridesAccent != `boolean` || t.jbOverridesAccent;
  } catch {
    return !0;
  }
}
var [S, C] = r(b()),
  [w, T] = r(x());
function E(e, t = w()) {
  if (typeof document > `u`) return;
  const root = document.documentElement;
  // The temporary application palette follows Auto JB without changing saved themes.
  const active = e ? `on` : `off`, accent = e && t ? `on` : `off`;
  if (root.getAttribute(`data-ch-autojb`) !== active) root.setAttribute(`data-ch-autojb`, active);
  if (root.getAttribute(`data-gb-jb`) !== accent) root.setAttribute(`data-gb-jb`, accent);
}
E(S(), w());
function D() {
  return S;
}
function O() {
  return () => S() && w();
}
function k(e) {
  let t = typeof e == `boolean` ? e : w();
  T(t), E(S(), t);
}
function A(e) {
  let t = S();
  C(e), E(e, w());
  try {
    sessionStorage.setItem(v, e ? `1` : `0`);
  } catch {}
  typeof window < `u` && t !== e && window.dispatchEvent(new CustomEvent(`gambiarra:jb-changed`, {
    detail: {
      enabled: e
    }
  }));
}
function j() {
  let e = O();
  return () => e() ? _ : g;
}
// Keep the OLED base and derive both canvas colors from the same swatches as the UI.
function matrixPreset(palette) {
  return {
    ...palette,
    bgBase: `#000000`,
    onAccent: `#000000`,
    matrixRgb: H(palette.accent),
    matrixTrailRgb: H(palette.accentHover)
  };
}
var M = [{
    id: `ink`,
    name: `Infinity Matrix V5`,
    tagline: `Preto puro OLED + Matrix`,
    bgBase: `#000000`,
    bgDeep: `#030304`,
    bgLayer1: `#070709`,
    bgLayer2: `#0d0d10`,
    bgLayer3: `#141418`,
    accent: `#ffffff`,
    accentHover: `#e5e5ea`,
    onAccent: `#000000`,
    text: `#f5f5f7`,
    textMuted: `#8f8f99`,
    border: `#1f1f26`,
    matrixRgb: [255, 255, 255]
  }, matrixPreset({
    id: `matrix-aurora`,
    name: `Infinity Matrix · Aurora`,
    tagline: `Verde e turquesa · OLED`,
    bgDeep: `#020605`,
    bgLayer1: `#06100d`,
    bgLayer2: `#0a1915`,
    bgLayer3: `#102520`,
    accent: `#52f59c`,
    accentHover: `#2cdecf`,
    text: `#effff7`,
    textMuted: `#99b9ad`,
    border: `#24483d`
  }), matrixPreset({
    id: `matrix-orbita`,
    name: `Infinity Matrix · Órbita`,
    tagline: `Violeta e azul · OLED`,
    bgDeep: `#05030a`,
    bgLayer1: `#0e0a18`,
    bgLayer2: `#15112a`,
    bgLayer3: `#201c3a`,
    accent: `#bd90ff`,
    accentHover: `#66a7ff`,
    text: `#f6f3ff`,
    textMuted: `#b0a8cd`,
    border: `#3d355c`
  }), matrixPreset({
    id: `matrix-solar`,
    name: `Infinity Matrix · Solar`,
    tagline: `Ouro e âmbar · OLED`,
    bgDeep: `#080502`,
    bgLayer1: `#120e05`,
    bgLayer2: `#1e1608`,
    bgLayer3: `#2a2010`,
    accent: `#ffdb57`,
    accentHover: `#ff993d`,
    text: `#fff9e8`,
    textMuted: `#c3ae8a`,
    border: `#50401e`
  }), matrixPreset({
    id: `matrix-sakura`,
    name: `Infinity Matrix · Sakura`,
    tagline: `Rosa e coral · OLED`,
    bgDeep: `#080306`,
    bgLayer1: `#150a11`,
    bgLayer2: `#21101b`,
    bgLayer3: `#301824`,
    accent: `#ff91cc`,
    accentHover: `#ff776d`,
    text: `#fff3f9`,
    textMuted: `#c5a2b6`,
    border: `#533043`
  }), matrixPreset({
    id: `matrix-glacial`,
    name: `Infinity Matrix · Glacial`,
    tagline: `Gelo e ciano · OLED`,
    bgDeep: `#020508`,
    bgLayer1: `#060f16`,
    bgLayer2: `#0a1923`,
    bgLayer3: `#102531`,
    accent: `#bbebff`,
    accentHover: `#40d9ff`,
    text: `#effbff`,
    textMuted: `#9eb8c8`,
    border: `#284557`
  }), {
    id: `obsidian-violet`,
    name: `Obsidian Violet`,
    tagline: `Roxo neon escuro`,
    bgBase: `#05040a`,
    bgDeep: `#080610`,
    bgLayer1: `#0d0a18`,
    bgLayer2: `#141024`,
    bgLayer3: `#1d1733`,
    accent: `#a855f7`,
    accentHover: `#c084fc`,
    onAccent: `#ffffff`,
    text: `#f5f3ff`,
    textMuted: `#9b93b3`,
    border: `#282040`,
    matrixRgb: [168, 85, 247]
  }, {
    id: `cyber-cyan`,
    name: `Cyber Cyan`,
    tagline: `Ciano elétrico OLED`,
    bgBase: `#02070a`,
    bgDeep: `#040b10`,
    bgLayer1: `#071219`,
    bgLayer2: `#0c1b25`,
    bgLayer3: `#122634`,
    accent: `#22d3ee`,
    accentHover: `#67e8f9`,
    onAccent: `#02070a`,
    text: `#ecfeff`,
    textMuted: `#89a8b5`,
    border: `#173242`,
    matrixRgb: [34, 211, 238]
  }, {
    id: `emerald-matrix`,
    name: `Emerald Matrix`,
    tagline: `Verde terminal hacker`,
    bgBase: `#020805`,
    bgDeep: `#040d08`,
    bgLayer1: `#07140d`,
    bgLayer2: `#0c1f15`,
    bgLayer3: `#122c1e`,
    accent: `#34d399`,
    accentHover: `#6ee7b7`,
    onAccent: `#020805`,
    text: `#ecfdf5`,
    textMuted: `#86a897`,
    border: `#183828`,
    matrixRgb: [52, 211, 153]
  }, {
    id: `amber-gold`,
    name: `Amber Gold`,
    tagline: `Dourado quente escuro`,
    bgBase: `#080602`,
    bgDeep: `#0e0a04`,
    bgLayer1: `#141007`,
    bgLayer2: `#1d170c`,
    bgLayer3: `#292112`,
    accent: `#fbbf24`,
    accentHover: `#fcd34d`,
    onAccent: `#080602`,
    text: `#fffbeb`,
    textMuted: `#a89d86`,
    border: `#362b16`,
    matrixRgb: [251, 191, 36]
  }, {
    id: `crimson-velvet`,
    name: `Crimson Velvet`,
    tagline: `Rubi escuro elegante`,
    bgBase: `#090305`,
    bgDeep: `#100508`,
    bgLayer1: `#16080d`,
    bgLayer2: `#210c14`,
    bgLayer3: `#2e121c`,
    accent: `#fb7185`,
    accentHover: `#fda4af`,
    onAccent: `#090305`,
    text: `#fff1f2`,
    textMuted: `#ad8e94`,
    border: `#3b1824`,
    matrixRgb: [251, 113, 133]
  }, {
    id: `midnight-cobalt`,
    name: `Midnight Cobalt`,
    tagline: `Azul profundo studio`,
    bgBase: `#030711`,
    bgDeep: `#060c1a`,
    bgLayer1: `#0a1224`,
    bgLayer2: `#101b33`,
    bgLayer3: `#172645`,
    accent: `#60a5fa`,
    accentHover: `#93c5fd`,
    onAccent: `#030711`,
    text: `#eff6ff`,
    textMuted: `#8c9db8`,
    border: `#1d2e52`,
    matrixRgb: [96, 165, 250]
  }, {
    id: `graphite-studio`,
    name: `Graphite Studio`,
    tagline: `Grafite fosco suave`,
    bgBase: `#0b0c10`,
    bgDeep: `#101218`,
    bgLayer1: `#151821`,
    bgLayer2: `#1d212c`,
    bgLayer3: `#262b38`,
    accent: `#e4e4e7`,
    accentHover: `#ffffff`,
    onAccent: `#0b0c10`,
    text: `#f4f4f5`,
    textMuted: `#989da8`,
    border: `#2c3140`,
    matrixRgb: [228, 228, 231]
  }],
  N = `gambiarracode:custom-theme`,
  P = `gb-custom-theme-style`,
  F = `gb-bg-layer`,
  I = `gambiarra_appearance_v5`,
  L = `wallpapers`,
  R = `active`,
  ee = 20971520,
  z = {
    preset: `ink`,
    backgroundMode: `default`,
    backgroundColor: `#000000`,
    bgOpacity: .45,
    surfaceOpacity: .86,
    surfaceBlur: 10,
    showMatrix: !0,
    matrixOpacity: .78,
    jbOverridesAccent: !0,
    customColors: !1,
    colors: {
      bgBase: `#000000`,
      bgSurface: `#070709`,
      accent: `#ffffff`,
      text: `#f5f5f7`,
      border: `#1f1f26`
    }
  };
function B(e, t, n) {
  return Number.isFinite(e) ? Math.min(n, Math.max(t, e)) : t;
}
function V(e) {
  return typeof e == `string` && /^#[0-9a-fA-F]{6}$/.test(e.trim());
}
function H(e) {
  let t = V(e) ? e.trim().slice(1) : `000000`;
  return [parseInt(t.slice(0, 2), 16), parseInt(t.slice(2, 4), 16), parseInt(t.slice(4, 6), 16)];
}
function U(e, t) {
  let [n, r, i] = H(e);
  return `rgba(${n}, ${r}, ${i}, ${B(t, 0, 1).toFixed(3)})`;
}
function W(e, t, n) {
  let [r, i, a] = H(e),
    [o, s, c] = H(t),
    l = B(n, 0, 1),
    u = Math.round(r + (o - r) * l),
    d = Math.round(i + (s - i) * l),
    f = Math.round(a + (c - a) * l);
  return `#${u.toString(16).padStart(2, `0`)}${d.toString(16).padStart(2, `0`)}${f.toString(16).padStart(2, `0`)}`;
}
function te(e) {
  let [t, n, r] = H(e);
  return (.299 * t + .587 * n + .114 * r) / 255 > .62 ? `#000000` : `#ffffff`;
}
function G(e) {
  return M.find(t => t.id === e) ?? M[0];
}
function K(e) {
  let t = e && typeof e == `object` ? e : {},
    n = G(t.preset).id,
    r = t.backgroundMode === `image` || t.backgroundMode === `color` ? t.backgroundMode : `default`,
    i = t.colors && typeof t.colors == `object` ? t.colors : {};
  return {
    preset: n,
    backgroundMode: r,
    backgroundColor: V(t.backgroundColor) ? t.backgroundColor : z.backgroundColor,
    bgOpacity: B(typeof t.bgOpacity == `number` ? t.bgOpacity : z.bgOpacity, .1, 1),
    surfaceOpacity: B(typeof t.surfaceOpacity == `number` ? t.surfaceOpacity : z.surfaceOpacity, .55, 1),
    surfaceBlur: B(typeof t.surfaceBlur == `number` ? t.surfaceBlur : z.surfaceBlur, 0, 20),
    showMatrix: typeof t.showMatrix == `boolean` ? t.showMatrix : z.showMatrix,
    matrixOpacity: B(typeof t.matrixOpacity == `number` ? t.matrixOpacity : z.matrixOpacity, .15, 1),
    jbOverridesAccent: typeof t.jbOverridesAccent == `boolean` ? t.jbOverridesAccent : z.jbOverridesAccent,
    customColors: !!t.customColors,
    colors: {
      bgBase: V(i.bgBase) ? i.bgBase : z.colors.bgBase,
      bgSurface: V(i.bgSurface) ? i.bgSurface : z.colors.bgSurface,
      accent: V(i.accent) ? i.accent : z.colors.accent,
      text: V(i.text) ? i.text : z.colors.text,
      border: V(i.border) ? i.border : z.colors.border
    }
  };
}
function ne() {
  if (typeof window > `u`) return z;
  try {
    let e = window.localStorage.getItem(N);
    return e ? K(JSON.parse(e)) : z;
  } catch {
    return z;
  }
}
var [q, re] = r(ne());
function ie() {
  return q;
}
var J, Y;
function X() {
  return typeof indexedDB > `u` ? Promise.resolve(void 0) : new Promise(e => {
    try {
      let t = indexedDB.open(I, 1);
      t.onupgradeneeded = () => {
        let e = t.result;
        e.objectStoreNames.contains(L) || e.createObjectStore(L);
      }, t.onsuccess = () => e(t.result), t.onerror = () => e(void 0);
    } catch {
      e(void 0);
    }
  });
}
async function ae() {
  if (J) return J;
  if (Y) return Y;
  Y = (async () => {
    let e = await X();
    if (e) return await new Promise(t => {
      try {
        let n = e.transaction(L, `readonly`).objectStore(L).get(R);
        n.onsuccess = () => {
          let e = n.result;
          e instanceof Blob ? (J = URL.createObjectURL(e), t(J)) : typeof e == `string` && e.startsWith(`data:image/`) ? (J = e, t(e)) : t(void 0);
        }, n.onerror = () => t(void 0);
      } catch {
        t(void 0);
      }
    });
  })();
  try {
    return await Y;
  } finally {
    Y = void 0;
  }
}
async function oe(e) {
  let t = await X();
  if (J && J.startsWith(`blob:`)) try {
    URL.revokeObjectURL(J);
  } catch {}
  return J = URL.createObjectURL(e), t && (await new Promise(n => {
    try {
      let r = t.transaction(L, `readwrite`);
      r.objectStore(L).put(e, R), r.oncomplete = () => n(), r.onerror = () => n();
    } catch {
      n();
    }
  })), J;
}
async function se() {
  if (J && J.startsWith(`blob:`)) try {
    URL.revokeObjectURL(J);
  } catch {}
  J = void 0;
  let e = await X();
  e && (await new Promise(t => {
    try {
      let n = e.transaction(L, `readwrite`);
      n.objectStore(L).delete(R), n.oncomplete = () => t(), n.onerror = () => t();
    } catch {
      t();
    }
  }));
}
function ce() {
  if (typeof document > `u` || !document.head) return;
  let e = document.getElementById(P);
  return e ? document.head.lastElementChild !== e && document.head.appendChild(e) : (e = document.createElement(`style`), e.id = P, document.head.appendChild(e)), e;
}
function Z(e, t) {
  if (typeof document > `u` || !document.body) return;
  let n = document.getElementById(F);
  e.backgroundMode === `image` && t ? (n || (n = document.createElement(`div`), n.id = F, n.setAttribute(`aria-hidden`, `true`), document.body.prepend(n)), n.style.position = `fixed`, n.style.inset = `0`, n.style.zIndex = `0`, n.style.pointerEvents = `none`, n.style.backgroundImage = `url("${t}")`, n.style.backgroundSize = `cover`, n.style.backgroundPosition = `center`, n.style.backgroundRepeat = `no-repeat`, n.style.opacity = B(e.bgOpacity, .1, 1).toFixed(3), n.style.transition = `opacity 240ms ease`) : n && n.remove();
}
function le(e) {
  let t = e ? K(e) : q();
  return t.customColors ? H(t.colors.accent) : G(t.preset).matrixRgb;
}
function Q(e) {
  if (typeof document > `u`) return;
  let t = e ? K(e) : ne();
  re(t);
  let n = G(t.preset),
    r = document.documentElement;
  r.style.colorScheme = `dark`, r.setAttribute(`data-gb-preset`, n.id), r.setAttribute(`data-gb-bg-mode`, t.backgroundMode), r.setAttribute(`data-gb-matrix`, t.showMatrix ? `on` : `off`), r.setAttribute(`data-gb-jb-accent`, t.jbOverridesAccent ? `crimson` : `preserve`), k(t.jbOverridesAccent), t.customColors ? r.setAttribute(`data-gb-custom-colors`, `on`) : r.removeAttribute(`data-gb-custom-colors`);
  let i = t.backgroundMode === `color` ? t.backgroundColor : t.customColors ? t.colors.bgBase : n.bgBase,
    a = t.customColors ? t.colors.bgSurface : n.bgLayer1,
    o = t.customColors ? W(i, a, .45) : n.bgDeep,
    s = t.customColors ? W(a, `#ffffff`, .05) : n.bgLayer2,
    c = t.customColors ? W(a, `#ffffff`, .1) : n.bgLayer3,
    l = t.customColors ? t.colors.accent : n.accent,
    u = t.customColors ? W(l, `#ffffff`, .18) : n.accentHover,
    d = t.customColors ? te(l) : n.onAccent,
    f = t.customColors ? t.colors.text : n.text,
    p = t.customColors ? W(f, i, .42) : n.textMuted,
    m = t.customColors ? t.colors.border : n.border,
    h = W(m, l, .32),
    [g, _, v] = t.customColors ? H(l) : n.matrixRgb;
  r.style.setProperty(`--gb-matrix-r`, String(g)), r.style.setProperty(`--gb-matrix-g`, String(_)), r.style.setProperty(`--gb-matrix-b`, String(v)), r.style.setProperty(`--gb-matrix-opacity`, B(t.matrixOpacity, .15, 1).toFixed(3));
  let y = t.backgroundMode === `image`,
    b = y ? B(t.surfaceOpacity, .55, 1) : .94,
    x = y ? B(t.surfaceOpacity, .58, .96) : .9,
    S = y ? Math.max(.94, B(t.surfaceOpacity, .55, 1)) : .98,
    C = y && t.surfaceBlur > 0 ? `backdrop-filter: blur(${Math.round(t.surfaceBlur)}px);` : ``,
    w = ce();
  w && (w.textContent = `
html, body {
  background-color: ${i} !important;
  color: ${f} !important;
}
#root {
  position: relative !important;
  z-index: 1 !important;
  background: transparent !important;
}
html, :root {
  --kit-bg-base: ${i} !important;
  --kit-bg-subtle: ${o} !important;
  --kit-bg-layer-01: ${a} !important;
  --kit-bg-layer-02: ${s} !important;
  --kit-bg-layer-03: ${c} !important;
  --kit-accent: ${l} !important;
  --kit-accent-hover: ${u} !important;
  --kit-on-accent: ${d} !important;
  --kit-text-base: ${f} !important;
  --kit-text-muted: ${p} !important;
  --kit-border-base: ${m} !important;
  --kit-border-strong: ${h} !important;

  --v2-background-bg-base: ${i} !important;
  --v2-background-bg-deep: ${o} !important;
  --v2-background-bg-subtle: ${o} !important;
  --v2-background-bg-layer-01: ${a} !important;
  --v2-background-bg-layer-02: ${s} !important;
  --v2-background-bg-layer-03: ${c} !important;
  --v2-background-bg-layer-04: ${c} !important;
  --v2-background-bg-accent: ${l} !important;
  --v2-text-text-base: ${f} !important;
  --v2-text-text-muted: ${p} !important;
  --v2-text-text-accent: ${l} !important;
  --v2-text-text-accent-hover: ${u} !important;
  --v2-text-text-contrast: ${d} !important;
  --v2-icon-icon-contrast: ${d} !important;
  --v2-icon-icon-accent: ${l} !important;
  --v2-border-border-base: ${m} !important;
  --v2-border-border-strong: ${h} !important;
  --v2-border-border-focus: ${l} !important;

  --color-v2-background-bg-base: ${i} !important;
  --color-v2-background-bg-deep: ${o} !important;
  --color-v2-background-bg-layer-01: ${a} !important;
  --color-v2-background-bg-layer-02: ${s} !important;
  --color-v2-background-bg-layer-03: ${c} !important;

  --background-base: ${i} !important;
  --background-weak: ${o} !important;
  --background-strong: ${a} !important;
  --background-stronger: ${s} !important;
}

/* Auto JB Evil Crimson override — cleanly takes precedence when Auto JB is ON */
html[data-gb-jb="on"][data-gb-jb-accent="crimson"] {
  --kit-accent: #ff1e34 !important;
  --kit-accent-hover: #ff3b4e !important;
  --kit-on-accent: #ffffff !important;
  --kit-border-strong: rgba(255, 30, 52, 0.42) !important;
  --v2-background-bg-accent: #ff1e34 !important;
  --v2-border-border-focus: rgba(255, 30, 52, 0.72) !important;
  --v2-text-text-accent: #ff384b !important;
  --v2-text-text-accent-hover: #ff5c6c !important;
  --v2-icon-icon-accent: #ff384b !important;
  --v2-text-text-contrast: #ffffff !important;
  --v2-icon-icon-contrast: #ffffff !important;
}

/* Hide matrix layer cleanly when user turns it off */
html[data-gb-matrix="off"] .gb-void-ambient,
html[data-gb-matrix="off"] .gb-void-canvas {
  display: none !important;
}

.gb-void-canvas {
  opacity: var(--gb-matrix-opacity, 0.78) !important;
}

[data-slot="gambiarra-shell-root"],
[data-component="new-session"],
[data-slot="session-chat-panel"],
[data-slot="session-panel-frame"],
[data-component="session-preparing"],
[data-component="gambiarra-image-studio"],
.gb-image-feed,
.gb-image-composer-dock {
  background: transparent !important;
}
.gb-image-topbar {
  background: ${U(i, Math.min(.82, b))} !important;
  ${C}
}
[data-slot="session-location-bar"] {
  background: ${U(i, Math.min(.88, b))} !important;
  backdrop-filter: blur(${y ? Math.round(t.surfaceBlur) : 10}px);
}
.settings-screen,
.settings-panel {
  background: ${U(i, x)} !important;
  ${C}
}
[data-slot="vertical-tabs-sidebar"],
[data-slot="vertical-tabs-panel"],
.settings-nav,
.oc-toolbar {
  background: ${U(o, b)} !important;
  ${C}
}
[data-component="dialog-content"],
[role="dialog"],
[role="menu"],
[role="listbox"] {
  background-color: ${U(a, S)} !important;
}
`), t.backgroundMode === `image` ? J ? Z(t, J) : ae().then(e => {
    q().backgroundMode === `image` && Z(q(), e);
  }) : Z(t, void 0), typeof window < `u` && window.dispatchEvent(new CustomEvent(`gambiarra:theme-changed`, {
    detail: t
  }));
}
function $(e) {
  let t = K(e);
  if (typeof window < `u`) try {
    window.localStorage.setItem(N, JSON.stringify(t));
  } catch {}
  Q(t);
}
function ue() {
  if (typeof window < `u`) try {
    window.localStorage.removeItem(N);
  } catch {}
  return Q(z), z;
}
async function de(e) {
  if (!e || !e.type.startsWith(`image/`)) return;
  if (e.size > ee) throw Error(`A imagem deve ter no máximo 20 MB.`);
  let t = await oe(e);
  return $({
    ...q(),
    backgroundMode: `image`
  }), t;
}
async function fe() {
  await se();
  let e = q();
  $({
    ...e,
    backgroundMode: e.backgroundMode === `image` ? `default` : e.backgroundMode
  });
}
async function pe() {
  return ae();
}
var me = c(`<div><span class=gb-glitch-title>`),
  he = c(`<div class=gb-hero-logo-wrap><div class=gb-hero-logo-aura aria-hidden=true></div><img alt aria-hidden=true class=gb-hero-logo-slice><img class=gb-hero-logo-img>`),
  ge = c(`<canvas class=gb-composer-halo-canvas aria-hidden=true>`),
  _e = c(`<div class=gb-void-ambient aria-hidden=true><canvas class=gb-void-canvas></canvas><div class=gb-void-vignette>`),
  ve = `!@#$%^*_+=-<>/?[]01#X`;
function ye(e, t) {
  let n = Math.imul(e, 374761393) + Math.imul(t, 668265263) ^ 1540483477;
  return n = Math.imul(n ^ n >>> 13, 1274126177), ((n ^ n >>> 16) >>> 0) / 4294967296;
}
// Each stream has a fixed phase and speed, so it needs no timer or particle store.
// The appearance cards use the same renderer at a fixed time and smaller pitch.
function drawMatrixRain(ctx, preset, time, intensity, sample = false) {
  const { width, height } = ctx.canvas;
  const gap = sample ? 8 : 42;
  const step = sample ? 5 : 10;
  const span = height + step * (sample ? 2 : 6);
  const trail = `rgb(${preset.matrixTrailRgb.join(`,`)})`;
  ctx.save();
  for (let column = 0; column * gap < width; column++) {
    const speed = 18 + 22 * ye(column, 1);
    const x = Math.floor((column + .5 + (sample ? 0 : .6 * (ye(column, 2) - .5))) * gap);
    const y = Math.floor((ye(column, 3) * span + time * speed) % span);
    ctx.fillStyle = preset.accent;
    ctx.globalAlpha = intensity;
    ctx.fillRect(x - 1, y, 3, 3);
    ctx.fillStyle = trail;
    for (let offset = 1; offset <= 6 && y >= offset * step; offset++) {
      ctx.globalAlpha = intensity * (7 - offset) / 8;
      ctx.fillRect(x - 1, y - offset * step, 2, 2);
    }
  }
  ctx.restore();
}
function matrixPreview(preset) {
  if (!preset.matrixTrailRgb) return;
  const sample = document.createElement(`canvas`);
  sample.className = `gb-ap-matrix-sample`;
  sample.setAttribute(`aria-hidden`, `true`);
  sample.width = 88;
  sample.height = 36;
  const ctx = sample.getContext(`2d`);
  if (!ctx) return;
  drawMatrixRain(ctx, preset, 0, 1, true);
  return sample;
}
function be(i) {
  let a = () => i.phrases && i.phrases.length > 0 ? i.phrases : [`Create.`, `CatHorizon`],
    c = O(),
    [f, p] = r(0),
    [m, h] = r(a()[0]),
    [g, _] = r(!1),
    v,
    y = e => {
      if (v && clearInterval(v), typeof document < `u` && document.documentElement.dataset.motion === `reduce`) {
        h(e), _(!1);
        return;
      }
      _(!0);
      let t = Array.from(e),
        n = 0,
        r = Math.max(10, t.length + 5);
      v = setInterval(() => {
        n += 1;
        let i = Math.floor(n / r * t.length),
          a = t.map((e, t) => e === ` ` ? ` ` : t < i ? e : ve[Math.floor(Math.random() * 21)]).join(``);
        h(a), n >= r && (v && clearInterval(v), v = void 0, h(e), _(!1));
      }, 26);
    },
    b = () => {
      let e = a(),
        t = (f() + 1) % e.length;
      p(t), y(e[t]);
    };
  return o(t(c, () => {
    y(a()[f()]);
  }, {
    defer: !0
  })), e(() => {
    y(a()[0]), n(() => {
      v && clearInterval(v);
    });
  }), (() => {
    var e = me(),
      t = e.firstChild;
    return e.$$click = b, u(t, m), s(n => {
      var r = `gb-glitch-title-row ${i.class ?? ``}`,
        a = c() ? `on` : void 0,
        o = g() ? `true` : void 0;
      return r !== n.e && l(e, n.e = r), a !== n.t && d(e, `data-jb`, n.t = a), o !== n.a && d(t, `data-scrambling`, n.a = o), n;
    }, {
      e: void 0,
      t: void 0,
      a: void 0
    }), e;
  })();
}
function xe(i) {
  let a = O(),
    c = j(),
    [l, u] = r(!1),
    f,
    p = (e = 280) => {
      f && clearTimeout(f), u(!0), f = setTimeout(() => u(!1), e);
    };
  o(t(a, () => {
    p(420);
  }, {
    defer: !0
  })), e(() => {
    n(() => {
      f && clearTimeout(f);
    });
  });
  let h = () => i.size ?? 96;
  return (() => {
    var e = he(),
      t = e.firstChild.nextSibling,
      n = t.nextSibling;
    return e.$$click = () => {
      p(320), i.onClick?.();
    }, e.addEventListener(`mouseenter`, () => p(260)), s(r => {
      var o = `${h()}px`,
        s = `${h()}px`,
        u = l() ? `true` : void 0,
        f = a() ? `on` : void 0,
        p = c(),
        g = c(),
        _ = i.alt ?? `CatHorizon`;
      return o !== r.e && m(e, `width`, r.e = o), s !== r.t && m(e, `height`, r.t = s), u !== r.a && d(e, `data-glitching`, r.a = u), f !== r.o && d(e, `data-jb`, r.o = f), p !== r.i && d(t, `src`, r.i = p), g !== r.n && d(n, `src`, r.n = g), _ !== r.s && d(n, `alt`, r.s = _), r;
    }, {
      e: void 0,
      t: void 0,
      a: void 0,
      o: void 0,
      i: void 0,
      n: void 0,
      s: void 0
    }), e;
  })();
}
function Se() {
  let t;
  return e(() => {
    let e = t;
    if (!e) return;
    let r = e.getContext(`2d`);
    if (!r) return;
    let i = 0,
      a = 0,
      o = 0,
      s = 0,
      c = 0,
      l = +(document.documentElement.getAttribute(`data-gb-jb`) === `on`),
      u = 0,
      d = !1,
      f = 0,
      p = -9999,
      m = -9999,
      h = 0,
      g = 0,
      _ = 0,
      v = !document.hasFocus(),
      haloReady = !1,
      y = () => {
        let t = e.getBoundingClientRect();
        s = t.left, c = t.top, !(t.width <= 0 || t.height <= 0) && (a = t.width, o = t.height, e.width = Math.max(1, Math.floor(a)), e.height = Math.max(1, Math.floor(o)), r.setTransform(1, 0, 0, 1, 0, 0));
      },
      b = new ResizeObserver(() => { y(); if (haloReady) wakeHalo(); });
    b.observe(e), y();
    let x = e.parentElement,
      S = () => {
        d = !0;
      },
      C = () => {
        d = !1;
      };
    x?.addEventListener(`focusin`, S, {
      passive: !0
    }), x?.addEventListener(`focusout`, C, {
      passive: !0
    });
    let w = e => {
        p = e.clientX - s, m = e.clientY - c;
      },
      T = () => {
        f = Math.min(1, f + .32);
      },
      E = () => {
        f = 1;
      },
      D = () => {
        v = !0;
      },
      O = () => {
        v = !1, y();
      };
    let navPauseUntil = 0;
    const isHaloPaused = () => {
      let t = document.documentElement;
      return document.hidden || v || t.dataset.motion === `reduce` || t.getAttribute(`data-gb-lite`) === `on` || a <= 0 || o <= 0;
    };
    const wakeHalo = () => {
      if (haloReady && !i && !isHaloPaused()) i = requestAnimationFrame(k);
    };
    const onTabSwitchHalo = () => { navPauseUntil = performance.now() + 180; };
    const onVisHalo = () => { if (document.hidden && i) { cancelAnimationFrame(i); i = 0; } else wakeHalo(); };
    const onFocusHalo = () => { O(); wakeHalo(); };
    const onBlurHalo = () => { D(); if (i) { cancelAnimationFrame(i); i = 0; } };
    const haloAttrObs = new MutationObserver(wakeHalo);
    haloAttrObs.observe(document.documentElement, { attributes: !0, attributeFilter: [`data-motion`, `data-gb-lite`, `data-gb-jb`] });
    window.addEventListener(`pointermove`, w, {
      passive: !0
    }), window.addEventListener(`keydown`, T, {
      passive: !0
    }), window.addEventListener(`gambiarra:jb-changed`, E), window.addEventListener(`blur`, onBlurHalo, {
      passive: !0
    }), window.addEventListener(`focus`, onFocusHalo, {
      passive: !0
    }), document.addEventListener(`visibilitychange`, onVisHalo), window.addEventListener(`cathorizon:tab-switch`, onTabSwitchHalo);
    let k = e => {
      i = 0;
      let t = document.documentElement;
      if (isHaloPaused()) {
        h = e;
        return;
      }
      i = requestAnimationFrame(k);
      if (e < navPauseUntil) { h = e; return; }
      if (e - g < 33) return;
      g = e;
      let n = h ? Math.min(.05, Math.max(0, (e - h) * .001)) : .033;
      h = e;
      let s = +(t.getAttribute(`data-gb-jb`) === `on` && t.getAttribute(`data-gb-jb-accent`) !== `preserve`),
        c = 1 - Math.exp(-8 * n);
      l += (s - l) * c, u += (+!!d - u) * (1 - Math.exp(-10 * n)), f *= .06 ** n, _ += n * (1 + l * .35 + f * .6), r.clearRect(0, 0, a, o);
      let [y, b, x] = le(),
        S = Math.round(y + (255 - y) * l),
        C = Math.round(b + (30 - b) * l),
        w = Math.round(x + (52 - x) * l);
      r.fillStyle = `rgb(${S},${C},${w})`;
      let T = a * .5,
        E = o * .22,
        D = a * .49,
        O = o * .78,
        A = _ * 4.5,
        j = Math.floor(A / 9),
        M = A - j * 9,
        N = Math.ceil(a / 9) + 1,
        P = Math.ceil(o / 9) + 1;
      for (let e = 0; e < P; e++) {
        let t = e * 9 + 4,
          n = (t - E) / O,
          i = n * n;
        if (!(i >= 1.05)) for (let n = -1; n <= N; n++) {
          let a = n * 9 + M,
            o = (a - T) / D,
            s = o * o + i;
          if (s >= 1.02) continue;
          let c = n - j,
            l = Math.max(0, 1 - s),
            d = l * l,
            h = Math.sin(c * .42 - _ * 2 + e * .28),
            g = Math.cos(e * .55 + _ * 1.4 - c * .16),
            v = .5 + .5 * (h * .6 + g * .4),
            y = ye(c, e),
            b = Math.sin(_ * (1.7 + y * 1.1) + y * 6.28318),
            x = b > 0 ? b ** 8 : 0,
            S = 0,
            C = a - p,
            w = t - m,
            E = C * C + w * w;
          E < 14400 && (S = (1 - Math.sqrt(E) / 120) * .55);
          let O = (.14 + v * .25 + x * .48 + u * .24 + f * .32 + S) * d;
          if (O < .025) continue;
          let k = 2 + v * .58 + x * 1.2 + S * 1.15 + f * .58;
          r.globalAlpha = O > .95 ? .95 : O, r.fillRect(a - k * .5, t - k * .5, k, k);
        }
      }
      r.globalAlpha = 1;
    };
    haloReady = !0, wakeHalo(), n(() => {
      haloReady = !1;
      if (i) cancelAnimationFrame(i), i = 0;
      haloAttrObs.disconnect(), b.disconnect(), x?.removeEventListener(`focusin`, S), x?.removeEventListener(`focusout`, C), window.removeEventListener(`pointermove`, w), window.removeEventListener(`keydown`, T), window.removeEventListener(`gambiarra:jb-changed`, E), window.removeEventListener(`blur`, onBlurHalo), window.removeEventListener(`focus`, onFocusHalo), document.removeEventListener(`visibilitychange`, onVisHalo), window.removeEventListener(`cathorizon:tab-switch`, onTabSwitchHalo);
    });
  }), (() => {
    var e = ge(),
      n = t;
    return typeof n == `function` ? h(n, e) : t = e, e;
  })();
}
function Ce() {
  let t;
  return e(() => {
    let e = document.documentElement,
      r = 0,
      i = window.innerWidth,
      a = window.innerHeight,
      o = i * .52,
      s = a * .44,
      c = o,
      l = s,
      u = +(e.getAttribute(`data-gb-jb`) === `on`),
      d = 0,
      f = 0,
      p = [],
      m = (e, t, n = 340, r = .85) => {
        p.length > 6 && p.shift(), p.push({
          x: e,
          y: t,
          r: 6,
          maxR: n,
          str: r
        });
      },
      h = e => {
        o = e.clientX, s = e.clientY;
      },
      g = e => {
        m(e.clientX, e.clientY, 340, .85);
      },
      _ = () => {
        m(i * .5, a * .45, Math.max(i, a) * .85, 1);
      };
    window.addEventListener(`pointermove`, h, {
      passive: !0
    }), window.addEventListener(`pointerdown`, g, {
      passive: !0
    }), window.addEventListener(`gambiarra:jb-changed`, _);
    let v = Array.from({
        length: 18
      }, () => ({
        x: Math.random() * i,
        y: Math.random() * a,
        vx: (Math.random() - .5) * 11,
        vy: -6 - Math.random() * 11,
        s: 1.2 + Math.random() * 1.1,
        a: .05 + Math.random() * .11,
        ph: Math.random() * 6.28318
      })),
      y = () => {
        if (!t) return;
        i = window.innerWidth, a = window.innerHeight, t.width = Math.max(1, Math.floor(i)), t.height = Math.max(1, Math.floor(a));
        let e = t.getContext(`2d`);
        e && e.setTransform(1, 0, 0, 1, 0, 0);
      };
    y(), window.addEventListener(`resize`, y);
    let b = !document.hasFocus(),
      navPauseUntil = 0,
      isVoidPaused = () => document.hidden || b || e.dataset.motion === `reduce` || e.getAttribute(`data-gb-lite`) === `on` || e.getAttribute(`data-gb-matrix`) === `off` || e.dataset.chBgActive === `1`,
      wakeVoid = () => {
        if (!r && !isVoidPaused()) r = requestAnimationFrame(E);
      },
      x = () => {
        b = !0;
        if (r) cancelAnimationFrame(r), r = 0;
      },
      S = () => {
        b = !1;
        wakeVoid();
      },
      onVisVoid = () => {
        if (document.hidden) { if (r) cancelAnimationFrame(r), r = 0; }
        else wakeVoid();
      },
      onTabSwitchVoid = () => {
        navPauseUntil = performance.now() + 200;
      },
      voidAttrObs = new MutationObserver(wakeVoid);
    voidAttrObs.observe(e, { attributes: !0, attributeFilter: [`data-motion`, `data-gb-lite`, `data-gb-matrix`, `data-ch-bg-active`, `data-gb-jb`] });
    window.addEventListener(`blur`, x, {
      passive: !0
    }), window.addEventListener(`focus`, S, {
      passive: !0
    }), document.addEventListener(`visibilitychange`, onVisVoid), window.addEventListener(`cathorizon:tab-switch`, onTabSwitchVoid);
    let C = !1,
      w = 0,
      T = 0,
      E = n => {
        r = 0;
        if (isVoidPaused()) {
          d = n;
          return;
        }
        r = requestAnimationFrame(E);
        if (n < navPauseUntil) {
          d = n;
          return;
        }
        n - w > 600 && (w = n, C = !!document.querySelector(`[data-component="dialog-v2"], [role="dialog"], dialog[open]`));
        let m = C ? 96 : 33;
        if (n - T < m) return;
        T = n;
        let h = d ? Math.min(.05, Math.max(0, (n - d) * .001)) : .016;
        d = n;
        let g = +(e.getAttribute(`data-gb-jb`) === `on` && e.getAttribute(`data-gb-jb-accent`) !== `preserve`);
        u += (g - u) * (1 - Math.exp(-7 * h));
        let _ = 1 - Math.exp(-10 * h);
        c += (o - c) * _, l += (s - l) * _;
        let y = 1 + u * .35;
        f += h * y;
        let x = t;
        if (!x) return;
        let S = x.getContext(`2d`);
        if (!S) return;
        S.clearRect(0, 0, i, a);
        let D = .11 ** h;
        for (let e = p.length - 1; e >= 0; e--) {
          let t = p[e];
          t.r += (430 + u * 130) * h, t.str *= D, (t.r > t.maxR || t.str < .02) && p.splice(e, 1);
        }
        const appearance = q();
        const preset = appearance.customColors ? null : G(appearance.preset);
        let [O, k, A] = preset ? preset.matrixRgb : le(),
          j = Math.round(O + (255 - O) * u),
          M = Math.round(k + (30 - k) * u),
          N = Math.round(A + (52 - A) * u);
        S.globalAlpha = 1;
        let P = S.createRadialGradient(c, l, 0, c, l, 230);
        P.addColorStop(0, `rgba(${j},${M},${N},${(.022 + u * .026).toFixed(3)})`), P.addColorStop(1, `rgba(0,0,0,0)`), S.fillStyle = P, S.fillRect(0, 0, i, a);
        let F = f * 5.8,
          I = f * 4,
          L = Math.floor(F / 20),
          R = Math.floor(I / 20),
          ee = F - L * 20,
          z = I - R * 20,
          B = Math.ceil(i / 20) + 1,
          V = Math.ceil(a / 20) + 1,
          H = p.length > 0;
        S.fillStyle = `rgb(${j},${M},${N})`;
        for (let e = -1; e <= V; e++) {
          let t = e * 20 + z,
            n = e - R,
            r = Math.cos(n * .28 + f * .95) * 1.3,
            i = t - l,
            a = i * i;
          for (let e = -1; e <= B; e++) {
            let i = e * 20 + ee,
              o = e - L,
              s = .5 + .5 * Math.sin(o * .35 - f * 1.35 + r),
              l = ye(o, n),
              d = Math.sin(f * (1.2 + l * 1.3) + l * 6.28318),
              m = d > 0 ? d ** 14 : 0,
              h = 0,
              g = i - c,
              _ = g * g + a;
            if (_ < 4e4) {
              let e = 1 - Math.sqrt(_) / 200;
              h = e * e * .16;
            }
            let v = 0;
            if (H) for (let e = 0; e < p.length; e++) {
              let n = p[e],
                r = Math.abs(Math.hypot(i - n.x, t - n.y) - n.r);
              r < 44 && (v += (1 - r / 44) * n.str * .34);
            }
            let y = .014 + s * (.022 + u * .015) + m * (.12 + u * .07) + h + v;
            if (y < .016) continue;
            let b = 1.5 + s * .35 + m * .75 + h * .9 + v * 1.25,
              x = b * .5;
            S.globalAlpha = y > .44 ? .44 : y, S.fillRect(i - x, t - x, b, b);
          }
        }
        let U = 1 + u * .6;
        for (let e = 0; e < v.length; e++) {
          let t = v[e];
          t.x += (t.vx * U + Math.sin(f * 1.2 + t.ph) * 5) * h, t.y += t.vy * U * h, t.y < -8 && (t.y = a + 8, t.x = Math.random() * i), t.x < -8 && (t.x = i + 8), t.x > i + 8 && (t.x = -8);
          let n = t.a * (.65 + .35 * Math.sin(f * 2 + t.ph)) * (1 + u * .45);
          S.globalAlpha = n > .28 ? .28 : n, S.fillRect(t.x, t.y, t.s, t.s);
        }
        // Fade back to the original crimson effect when the JB override takes over.
        if (preset?.matrixTrailRgb && u < .99 && e.dataset.chBgActive !== `1`) {
          drawMatrixRain(S, preset, f, .32 * (1 - u));
        }
        S.globalAlpha = 1;
      };
    wakeVoid(), n(() => {
      if (r) cancelAnimationFrame(r), r = 0;
      voidAttrObs.disconnect(), window.removeEventListener(`pointermove`, h), window.removeEventListener(`pointerdown`, g), window.removeEventListener(`gambiarra:jb-changed`, _), window.removeEventListener(`resize`, y), window.removeEventListener(`blur`, x), window.removeEventListener(`focus`, S), document.removeEventListener(`visibilitychange`, onVisVoid), window.removeEventListener(`cathorizon:tab-switch`, onTabSwitchVoid);
    });
  }), i(a, {
    fallback: [],
    get children() {
      return i(f, {
        get mount() {
          return document.body;
        },
        get children() {
          var e = _e(),
            n = e.firstChild,
            r = t;
          return typeof r == `function` ? h(r, n) : t = n, e;
        }
      });
    }
  });
}
p([`click`]);
export { g as _, M as a, pe as c, $ as d, de as f, j as g, D as h, be as i, fe as l, A as m, matrixPreview, Ce as n, Q as o, ie as p, xe as r, G as s, Se as t, ue as u };
