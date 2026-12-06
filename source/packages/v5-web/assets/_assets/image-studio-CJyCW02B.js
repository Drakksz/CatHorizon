import { F as e, P as t, T as n, a as r, c as i, h as a, v as o, x as s, y as c } from "./solid-DqNkeKnl.js";
import { _ as l, a as u, c as d, f, o as p, p as m, u as h, v as g } from "./web-9Hb5TzXy.js";
import { i as _, r as ee, s as te, t as v } from "./gambiarra-glitch-fx-C27E4U0G.js";
import { O as y, Qn as b, Vn as x, n as S } from "./current-CVmUuhob.js";
import { t as C } from "./icon-DBZoqc_u.js";
import { i as ne } from "./language-B_v-O6-g.js";
import { C as w, D as re, m as ie } from "./health-Dl7rgX9b.js";
import { t as T } from "./button-OngjAQ2b.js";
import { M as E } from "./session-message-BiliX4oa.js";
import { t as D } from "./icon-button-tTjrRo1U.js";
import { t as O } from "./loader-D-4iAQbB.js";
import { t as k } from "./tooltip-wFIVTIbq.js";
import { Jt as A, Qt as j, Yt as M, Zt as N } from "./index-DQ8o4doe.js";
var P = `w-full max-w-[880px] px-0`,
  F = l(`<svg viewBox="0 0 24 24"fill=none stroke=currentColor stroke-width=2 stroke-linecap=round stroke-linejoin=round><rect x=9 y=2 width=6 height=12 rx=3></rect><path d="M5 10a7 7 0 0 0 14 0"></path><line x1=12 y1=17 x2=12 y2=21></line><line x1=8 y1=21 x2=16 y2=21>`),
  ae = l(`<button type=button data-slot=gb-stt-live aria-label="Parar gravação de voz"class=gb-stt-live><span class=gb-stt-eq aria-hidden=true><span class=gb-stt-bar></span><span class=gb-stt-bar></span><span class=gb-stt-bar></span><span class=gb-stt-bar>`),
  oe = l(`<button type=button data-slot=gb-stt-trigger title="Segure para falar ou clique para ditar em tempo real (Alt+V)"aria-label="Segure para falar ou clique para ditar por voz"class=gb-stt-btn>`),
  se = l(`<span class=gb-stt-busy aria-hidden=true><span class=gb-stt-busy-sq></span><span class=gb-stt-busy-sq></span><span class=gb-stt-busy-sq>`);
function ce(e, t) {
  let n = 16e3,
    r = t / n,
    i = Math.max(1, Math.floor(e.length / r)),
    a = new Float32Array(i),
    o = 0;
  if (Math.abs(t - n) < 1) for (let t = 0; t < i; t++) {
    let n = e[t] ?? 0;
    a[t] = n, o += n;
  } else for (let t = 0; t < i; t++) {
    let n = Math.floor(t * r),
      i = Math.min(e.length, Math.max(n + 1, Math.floor((t + 1) * r))),
      s = 0;
    for (let t = n; t < i; t++) s += e[t] ?? 0;
    let c = s / (i - n);
    a[t] = c, o += c;
  }
  let s = i > 0 ? o / i : 0,
    c = 0;
  for (let e = 0; e < i; e++) {
    let t = (a[e] ?? 0) - s;
    a[e] = t;
    let n = t < 0 ? -t : t;
    n > c && (c = n);
  }
  let l = c > .0025 && c < .8 ? Math.min(16, .8 / c) : 1,
    u = new ArrayBuffer(44 + i * 2),
    d = new DataView(u),
    f = (e, t) => {
      for (let n = 0; n < t.length; n++) d.setUint8(e + n, t.charCodeAt(n));
    };
  f(0, `RIFF`), d.setUint32(4, 36 + i * 2, !0), f(8, `WAVE`), f(12, `fmt `), d.setUint32(16, 16, !0), d.setUint16(20, 1, !0), d.setUint16(22, 1, !0), d.setUint32(24, n, !0), d.setUint32(28, n * 2, !0), d.setUint16(32, 2, !0), d.setUint16(34, 16, !0), f(36, `data`), d.setUint32(40, i * 2, !0);
  let p = 44;
  for (let e = 0; e < i; e++) {
    let t = Math.max(-1, Math.min(1, (a[e] ?? 0) * l));
    d.setInt16(p, t < 0 ? t * 32768 : t * 32767, !0), p += 2;
  }
  let m = new Uint8Array(u),
    h = ``,
    g = 32768;
  for (let e = 0; e < m.length; e += g) h += String.fromCharCode(...m.subarray(e, e + g));
  return btoa(h);
}
function I(...e) {
  let t = ``;
  for (let n of e) {
    let e = n.trim();
    if (e) {
      if (!t) t = e;else {
        let n = !/\s$/.test(t) && !/^[,.;:!?)]/.test(e);
        t = `${t}${n ? ` ` : ``}${e}`;
      }
    }
  }
  return t;
}
function le(e) {
  return (() => {
    var t = F();
    return s(() => f(t, `class`, e.class ?? `size-4`)), t;
  })();
}
var L = 320,
  ue = .25,
  R = .26,
  z = .15,
  B = 850,
  V = 240,
  de = 4.5,
  fe = 7,
  H = r => {
    let c = re(),
      [l, u] = n(!1),
      [p, h] = n(!1),
      [g, _] = n(0),
      [ee, te] = n(!1),
      v,
      b,
      x,
      S,
      C,
      ne,
      w = ``,
      T = ``,
      E = ``,
      D = ``,
      O = [],
      k = 0,
      A = [],
      j = 0,
      M = !1,
      N = 0,
      P = 0,
      F = 0,
      H = .0012,
      U = !1,
      W = null,
      G = !1,
      K = 0,
      q = 0,
      J = 0,
      Y = !1,
      pe = !1,
      me = () => {
        let e = c.list.find(e => `http` in e && e.http?.url);
        return e && `http` in e ? e : void 0;
      },
      he = () => {
        let e = me(),
          t = e?.http?.url ?? (typeof window < `u` ? window.location.origin : ``),
          n = {
            "content-type": `application/json`
          };
        return e?.http?.password && (n.authorization = `Basic ${ie({
          password: e.http.password
        })}`), {
          baseUrl: t,
          headers: n
        };
      },
      ge = () => {
        if (pe) return;
        let {
          baseUrl: e,
          headers: t
        } = he();
        e && (pe = !0, fetch(new URL(`/_larpcode/stt/warmup`, e), {
          method: `POST`,
          headers: t
        }).catch(() => {
          pe = !1;
        }));
      };
    e(() => {
      ge();
    }), o(() => {
      let e = (r.baseText ?? ``).trim();
      G && D && e === `` && (w = ``, T = ``, E = ``, D = ``, q++, A = [], j = 0, O = [], k = 0, M = !1, P = 0, F = 0);
    });
    let _e = () => {
        let e = I(w, T, E);
        e && e !== D && (D = e, r.onTranscript(e));
      },
      ve = (e = 0) => {
        let t = b?.sampleRate ?? 16e3,
          n = Math.floor(t * e),
          r = [],
          i = 0;
        if (n > 0 && A.length > 0) for (let e = A.length - 1; e >= 0 && i < n; e--) {
          let t = A[e];
          r.unshift(t), i += t.length;
        }
        q++, E = ``, A = [], j = 0, O = r, k = i, M = !1, P = 0, F = 0;
      },
      ye = e => {
        if (!G || U || !M) return;
        let t = b?.sampleRate ?? 16e3,
          n = j / t,
          r = e - N,
          i = r >= B && P === 0 && F >= j,
          a = n >= de && r >= V && E.trim().length > 0 || n >= fe && E.trim().length > 0;
        (i || a) && (E.trim() && (T = I(T, E)), ve(a && !i ? .18 : 0), _e());
      },
      X = (e = !1) => {
        if (U || !M || A.length === 0) return W ?? Promise.resolve();
        let {
          baseUrl: t,
          headers: n
        } = he();
        if (!t) return Promise.resolve();
        let r = b?.sampleRate ?? 16e3;
        if (!e && j < r * R) return Promise.resolve();
        let i = K,
          a = q,
          o = j,
          s = new Float32Array(o),
          c = 0;
        for (let e of A) s.set(e, c), c += e.length;
        P = 0, F = o, U = !0;
        let l = (async () => {
          try {
            let o = ce(s, r),
              c = await fetch(new URL(`/_larpcode/stt/transcribe`, t), {
                method: `POST`,
                headers: n,
                body: JSON.stringify({
                  wavBase64: o,
                  language: `pt`
                })
              }),
              l = await c.json().catch(() => null);
            if (!c.ok || !l?.ok) {
              e && y({
                variant: `error`,
                title: `Erro na transcrição`,
                description: l?.error?.message ?? `HTTP ${c.status}`
              });
              return;
            }
            if (i !== K || a !== q) return;
            typeof l.text == `string` && l.text.trim() && (E = l.text.trim(), _e());
          } catch (t) {
            e && y({
              variant: `error`,
              title: `Erro na transcrição`,
              description: t instanceof Error ? t.message : `Falha ao conectar com Whisper local`
            });
          } finally {
            if (U = !1, W = null, G && i === K) {
              let e = performance.now();
              ye(e), G && !U && M && P >= (b?.sampleRate ?? 16e3) * z && X(!1);
            }
          }
        })();
        return W = l, l;
      },
      Z = async () => {
        if (!(!G && !l())) {
          G = !1, Y = !1, te(!1), _(0), ne &&= (clearInterval(ne), void 0), u(!1), h(!0);
          try {
            W && (await W), M && (P > 0 || F < j || !E) && (await X(!0)), E.trim() && (T = I(T, E), E = ``, _e());
          } finally {
            h(!1);
            try {
              x?.disconnect(), S?.disconnect(), C?.disconnect(), v?.getTracks().forEach(e => e.stop()), await b?.close();
            } catch {}
            x = void 0, S = void 0, C = void 0, v = void 0, b = void 0, O = [], k = 0, A = [], j = 0, M = !1, P = 0, F = 0;
          }
        }
      },
      be = () => {
        if (typeof r.baseText == `string` && r.baseText.trim()) return r.baseText.trim();
        if (typeof document < `u`) {
          let e = document.querySelector(`[data-component="composer-editor"]`);
          if (e?.textContent?.trim()) return e.textContent.trim();
        }
        return (r.baseText ?? ``).trim();
      },
      xe = async () => {
        if (!(l() || p() || r.disabled)) {
          ge();
          try {
            K++, q++, w = be(), T = ``, E = ``, D = w, O = [], k = 0, A = [], j = 0, M = !1, P = 0, F = 0, H = .0012, N = performance.now(), v = await navigator.mediaDevices.getUserMedia({
              audio: {
                echoCancellation: !0,
                noiseSuppression: !0,
                autoGainControl: !0,
                channelCount: 1
              }
            });
            try {
              b = new AudioContext({
                sampleRate: 16e3,
                latencyHint: `interactive`
              });
            } catch {
              b = new AudioContext({
                latencyHint: `interactive`
              });
            }
            b.state === `suspended` && (await b.resume());
            let e = b.sampleRate,
              t = e <= 24e3 ? 1024 : 2048;
            if (S = b.createMediaStreamSource(v), x = b.createScriptProcessor(t, 1, 1), C = b.createGain(), C.gain.value = 0, G = !0, x.onaudioprocess = t => {
              if (!G) return;
              let n = new Float32Array(t.inputBuffer.getChannelData(0)),
                r = 0;
              for (let e = 0; e < n.length; e++) r += n[e] ?? 0;
              let i = n.length > 0 ? r / n.length : 0,
                a = 0,
                o = 0;
              for (let e = 0; e < n.length; e++) {
                let t = (n[e] ?? 0) - i;
                a += t * t;
                let r = t < 0 ? -t : t;
                r > o && (o = r);
              }
              let s = Math.sqrt(a / n.length);
              _(Math.min(1, Math.sqrt(s * 24))), s < H ? H = Math.max(4e-4, H * .8 + s * .2) : s < H * 1.6 && (H = Math.min(.0045, H * .98 + s * .02));
              let c = Math.max(.0018, H * 2.1),
                l = Math.max(.0065, H * 4.8),
                u = s >= c || o >= l,
                d = performance.now();
              if (!M) {
                O.push(n), k += n.length;
                let t = Math.floor(e * ue);
                for (; O.length > 1 && k - O[0].length >= t;) {
                  let e = O.shift();
                  k -= e.length;
                }
                u && (M = !0, N = d, A = O, j = k, O = [], k = 0, P = j, !U && j >= e * R && X(!1));
                return;
              }
              A.push(n), j += n.length, u ? (N = d, P += n.length, !U && j >= e * R && P >= e * z && X(!1)) : d - N <= 550 && (P += n.length);
            }, S.connect(x), x.connect(C), C.connect(b.destination), u(!0), !Y && J > 0 && performance.now() - J >= L) {
              await Z();
              return;
            }
            ne = setInterval(() => {
              if (!G) return;
              let t = performance.now();
              if (Y && t - J >= L && !ee() && te(!0), !U && M) {
                let n = t - N;
                P >= e * z || n >= 140 && P > 0 && j >= e * R ? X(!1) : ye(t);
              }
            }, 75);
          } catch (e) {
            y({
              variant: `error`,
              title: `Microfone indisponível`,
              description: e instanceof Error ? e.message : `Não foi possível acessar o microfone.`
            }), await Z();
          }
        }
      },
      Se = e => {
        if (e.button !== 0 || r.disabled || p() || l()) return;
        e.preventDefault(), J = performance.now(), Y = !0, te(!1);
        let t = () => {
          window.removeEventListener(`pointerup`, t), window.removeEventListener(`pointercancel`, t);
          let e = performance.now() - J;
          Y = !1, e >= L && Z();
        };
        window.addEventListener(`pointerup`, t), window.addEventListener(`pointercancel`, t), xe();
      };
    return e(() => {
      let e = 0,
        n = !1,
        i = t => {
          if (!(r.disabled || p())) {
            if (t.altKey && !t.ctrlKey && !t.metaKey && !t.shiftKey && t.code === `KeyV`) {
              if (t.preventDefault(), t.repeat) return;
              if (l() && !n) {
                Z();
                return;
              }
              e = performance.now(), n = !0, xe();
            } else t.key === `Escape` && l() && (t.preventDefault(), Z());
          }
        },
        a = t => {
          if (n && (t.code === `KeyV` || t.key === `Alt`)) {
            let t = performance.now() - e;
            n = !1, t >= L && l() && Z();
          }
        };
      window.addEventListener(`keydown`, i), window.addEventListener(`keyup`, a), t(() => {
        window.removeEventListener(`keydown`, i), window.removeEventListener(`keyup`, a);
      });
    }), t(() => {
      (l() || G) && Z();
    }), a(i, {
      get when() {
        return l();
      },
      get fallback() {
        return (() => {
          var e = oe();
          return e.$$click = e => {
            e.detail === 0 && !l() && !p() && xe();
          }, e.$$pointerdown = Se, e.addEventListener(`mouseenter`, ge), d(e, a(i, {
            get when() {
              return !p();
            },
            get fallback() {
              return se();
            },
            get children() {
              return a(le, {
                class: `size-4`
              });
            }
          })), s(() => e.disabled = r.disabled || p()), e;
        })();
      },
      get children() {
        var e = ae(),
          t = e.firstChild.firstChild,
          n = t.nextSibling,
          r = n.nextSibling,
          i = r.nextSibling;
        return e.$$click = () => {
          performance.now() - J < L || Z();
        }, s(a => {
          var o = ee() ? `Solte para finalizar` : `Gravando — clique para parar (ou Esc / Alt+V)`,
            s = `${Math.max(4, Math.round(4 + g() * 9))}px`,
            c = `${Math.max(7, Math.round(6 + g() * 11))}px`,
            l = `${Math.max(5, Math.round(5 + g() * 10))}px`,
            u = `${Math.max(4, Math.round(4 + g() * 8))}px`;
          return o !== a.e && f(e, `title`, a.e = o), s !== a.t && m(t, `height`, a.t = s), c !== a.a && m(n, `height`, a.a = c), l !== a.o && m(r, `height`, a.o = l), u !== a.i && m(i, `height`, a.i = u), a;
        }, {
          e: void 0,
          t: void 0,
          a: void 0,
          o: void 0,
          i: void 0
        }), e;
      }
    });
  };
p([`click`, `pointerdown`]);
var U = l(`<div class="gb-image-ref-strip flex-wrap gap-2">`),
  W = l(`<span>`),
  G = l(`<span class="hidden sm:inline">`),
  K = l(`<div data-component=composer class="gb-image-composer-box group/composer relative w-full overflow-clip rounded-xl"><input type=file accept=image/* multiple class=hidden><textarea rows=2></textarea><div class="gb-image-composer-footer flex h-11 shrink-0 items-center justify-between gap-2 px-2"><div class="gb-image-composer-meta flex min-w-0 flex-1 items-center gap-1 overflow-x-auto no-scrollbar"><select class=gb-image-pill-select aria-label="Image model"></select><select class=gb-image-pill-select aria-label="Aspect ratio"></select></div><div data-slot=composer-actions class="flex shrink-0 items-center gap-1.5">`),
  q = l(`<div class=gb-image-ref-chip><img><span>#</span><button type=button class="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-v2-text-text-faint hover:bg-v2-background-bg-layer-03 hover:text-v2-text-text-base">`),
  J = l(`<option value=pollinations-free::flux>Pollinations (Free) · flux`),
  Y = l(`<option>`),
  pe = l(`<div class=gb-image-topbar><div class="flex items-center gap-2.5"><span class="inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-200"><svg viewBox="0 0 16 16"fill=none class=size-3.5 stroke=currentColor stroke-width=1.5><rect x=2 y=2.5 width=12 height=11 rx=2></rect><circle cx=5.5 cy=6 r=1 fill=currentColor stroke=none></circle><path d="M2.5 11.5l3-3 2.5 2.5 2-2 3.5 2.5"stroke-linecap=round stroke-linejoin=round></path></svg><span>Chat de Imagem`),
  me = l(`<div class=gb-image-feed>`),
  he = l(`<div class=gb-image-composer-dock><div class="gb-composer-stage gb-composer-stage--session mx-auto w-full max-w-[720px]"><div class="relative z-10">`),
  ge = l(`<div class=gb-image-studio data-component=gambiarra-image-studio>`),
  _e = l(`<div class="absolute inset-x-0 top-[14%] flex justify-center px-6"><div><div data-component=gambiarra-hero-brand class=gb-hero-stage></div><div class="mt-6 flex flex-col gap-3"><div data-slot=new-session-composer class="flex flex-col gap-1"><div class="relative z-10"></div></div><p class="px-1 text-center text-[11px] text-v2-text-text-faint">`),
  ve = l(`<div class="flex flex-wrap gap-1.5">`),
  ye = l(`<div class=gb-image-loader><div class=gb-image-orb><div class=gb-image-ring-outer></div><div class=gb-image-ring></div><img alt></div><div class=gb-image-loader-text><span class="gb-image-loader-title text-[13px] font-semibold"></span><span class="font-mono text-[11px] text-v2-text-text-faint"> · <!>×<!> · <!>s</span><div class=gb-image-loader-bar aria-hidden=true><div class=gb-image-loader-bar-fill>`),
  X = l(`<div class="p-4 text-[12px] text-v2-state-fg-danger">`),
  Z = l(`<img class=gb-image-result>`),
  be = l(`<div class=gb-image-card-bar><span class=font-mono> · <!> · <!>×</span><div class="flex items-center gap-2">`),
  xe = l(`<div class=gb-image-entry><div class=gb-image-prompt-pill><span></span></div><div class=gb-image-card>`),
  Se = l(`<img alt=Reference class=gb-image-prompt-ref>`),
  Ce = [{
    id: `1:1`,
    label: `1:1`,
    width: 1024,
    height: 1024
  }, {
    id: `16:9`,
    label: `16:9`,
    width: 1280,
    height: 720
  }, {
    id: `9:16`,
    label: `9:16`,
    width: 720,
    height: 1280
  }, {
    id: `4:3`,
    label: `4:3`,
    width: 1152,
    height: 896
  }];
async function we(e) {
  let t = await new Promise((t, n) => {
    let r = new FileReader();
    r.onload = () => t(String(r.result ?? ``)), r.onerror = () => n(Error(`Could not read image file`)), r.readAsDataURL(e);
  });
  return new Promise(e => {
    let n = new Image();
    n.onload = () => {
      let r = Math.min(1, 768 / Math.max(n.naturalWidth || 1, n.naturalHeight || 1)),
        i = Math.max(1, Math.round(n.naturalWidth * r)),
        a = Math.max(1, Math.round(n.naturalHeight * r)),
        o = document.createElement(`canvas`);
      o.width = i, o.height = a;
      let s = o.getContext(`2d`);
      if (!s) return e(t);
      s.drawImage(n, 0, 0, i, a), e(o.toDataURL(`image/jpeg`, .84));
    }, n.onerror = () => e(t), n.src = t;
  });
}
async function Te(e) {
  try {
    let t = await (await fetch(e)).blob(),
      n = t.type === `image/png` ? t : await new Promise((t, n) => {
        let r = new Image();
        r.onload = () => {
          let e = document.createElement(`canvas`);
          e.width = r.naturalWidth, e.height = r.naturalHeight;
          let i = e.getContext(`2d`);
          if (!i) return n(Error(`Canvas unavailable`));
          i.drawImage(r, 0, 0), e.toBlob(e => e ? t(e) : n(Error(`PNG encode failed`)), `image/png`);
        }, r.onerror = n, r.src = e;
      });
    return await navigator.clipboard.write([new ClipboardItem({
      "image/png": n
    })]), !0;
  } catch {
    return !1;
  }
}
function Ee(e, t) {
  let n = t.toLowerCase().replace(/[^a-z0-9]+/g, `-`).replace(/^-+|-+$/g, ``).slice(0, 42),
    r = document.createElement(`a`);
  r.href = e, r.download = `gambiarra-image-${n || Date.now()}.png`, document.body.appendChild(r), r.click(), r.remove();
}
var De = l => {
  let p = ne(),
    m = b(),
    F = re(),
    ae = S(),
    oe = te(),
    [se, ce] = n([]),
    [I, le] = n(`pollinations-free::flux`),
    [L, ue] = n(`1:1`),
    [R, z] = n(``),
    [B, V] = n([]),
    [de, fe] = n(!1),
    [De, Oe] = n(Date.now()),
    [ke, Ae] = n(),
    [je, Me] = n(!1),
    Ne,
    Pe,
    Fe = c(() => {
      let e = F.list.find(e => `http` in e && e.http?.url);
      return e && `http` in e ? e : void 0;
    }),
    Q = () => {
      let e = Fe(),
        t = {};
      return e?.http?.password && (t.authorization = `Basic ${ie({
        password: e.http.password
      })}`), t;
    },
    Ie = c(() => l.sessionID ? M(l.sessionID)?.entries ?? [] : []),
    Le = c(() => se().flatMap(e => e.models.map(t => ({
      key: `${e.id}::${t}`,
      providerId: e.id,
      providerName: e.name,
      model: t,
      label: `${e.name} · ${t}`
    })))),
    Re = async () => {
      let e = Fe();
      if (e?.http?.url) try {
        let t = await fetch(new URL(`/_larpcode/images/config`, e.http.url), {
          headers: Q()
        });
        if (!t.ok) return;
        let n = await t.json();
        if (n.ok && Array.isArray(n.providers) && n.providers.length > 0) {
          ce(n.providers);
          let e = n.providers.flatMap(e => e.models.map(t => `${e.id}::${t}`)),
            t = `${n.defaultProviderId ?? `pollinations-free`}::${n.defaultModel ?? `flux`}`;
          e.includes(I()) || le(e.includes(t) ? t : e[0] ?? `pollinations-free::flux`);
        }
      } catch {}
    };
  e(() => {
    Re();
    let e = Fe();
    e?.http?.url && (j(e.http.url, Q()), l.sessionID && A(l.sessionID, e.http.url, Q()));
    let n = setInterval(() => Oe(Date.now()), 200);
    t(() => clearInterval(n));
  }), o(() => {
    let e = Fe();
    e?.http?.url && (Re(), j(e.http.url, Q()), l.sessionID && A(l.sessionID, e.http.url, Q()));
  });
  let ze = async e => {
      if (!e) return;
      let t = Array.from(e).filter(e => e.type.startsWith(`image/`));
      if (t.length !== 0) try {
        let e = await Promise.all(t.slice(0, 4).map(we));
        V(t => Array.from(new Set([...t, ...e])).slice(0, 4));
      } catch {
        y({
          variant: `error`,
          title: p.t(`gb.image.title`),
          description: `Could not read image.`
        });
      }
    },
    Be = e => {
      let t = e.clipboardData?.items;
      if (!t) return;
      let n = [];
      for (let e of Array.from(t)) if (e.type.startsWith(`image/`)) {
        let t = e.getAsFile();
        t && n.push(t);
      }
      n.length > 0 && (e.preventDefault(), ze(n));
    },
    $ = c(() => je() || Ie().some(e => e.status === `loading`)),
    Ve = async () => {
      let e = R().trim(),
        t = Fe();
      if (!e || !t?.http?.url || $()) return;
      let [n, ...r] = I().split(`::`),
        i = r.join(`::`) || `flux`,
        a = Ce.find(e => e.id === L()) ?? Ce[0],
        o = B(),
        s = `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      Me(!0);
      try {
        let r = l.sessionID;
        if (!r) {
          let t = ae.location.default().directory;
          if (!t) {
            y({
              variant: `error`,
              title: p.t(`gb.image.title`),
              description: `This server has no directory yet. Open a project first.`
            });
            return;
          }
          r = E.create(), await ae.session.create({
            id: r,
            title: `🖼️ ${e.slice(0, 44)}`,
            agent: `build`,
            model: {
              id: i,
              providerID: n
            },
            location: {
              directory: t
            }
          }).request;
        }
        z(``), V([]), await N({
          sessionID: r,
          entryId: s,
          title: `🖼️ ${e.slice(0, 44)}`,
          prompt: e,
          providerId: n,
          model: i,
          width: a.width,
          height: a.height,
          referenceImages: o,
          baseUrl: t.http.url,
          headers: Q()
        }), l.sessionID ? queueMicrotask(() => {
          Ne && (Ne.scrollTop = Ne.scrollHeight);
        }) : m(x(w.key(t), r));
      } catch (e) {
        let t = e instanceof Error ? e.message : String(e);
        y({
          variant: `error`,
          title: p.t(`gb.image.title`),
          description: t
        });
      } finally {
        Me(!1);
      }
    },
    He = async e => {
      e.dataUrl && ((await Te(e.dataUrl)) ? (Ae(e.id), setTimeout(() => Ae(t => t === e.id ? void 0 : t), 1600)) : y({
        variant: `error`,
        title: `Copy failed`,
        description: `Clipboard image write was blocked.`
      }));
    },
    Ue = () => (() => {
      var e = K(),
        t = e.firstChild,
        n = t.nextSibling,
        o = n.nextSibling.firstChild,
        c = o.firstChild,
        l = c.nextSibling,
        u = o.nextSibling;
      e.addEventListener(`drop`, e => {
        e.preventDefault(), fe(!1), e.dataTransfer?.files?.length && ze(e.dataTransfer.files);
      }), e.addEventListener(`dragleave`, () => fe(!1)), e.addEventListener(`dragover`, e => {
        e.preventDefault(), fe(!0);
      }), t.addEventListener(`change`, e => {
        let t = e.currentTarget.files;
        t?.length && ze(t), e.currentTarget.value = ``;
      });
      var _ = Pe;
      return typeof _ == `function` ? g(_, t) : Pe = t, d(e, a(i, {
        get when() {
          return B().length > 0;
        },
        get children() {
          var e = U();
          return d(e, a(r, {
            get each() {
              return B();
            },
            children: (e, t) => (() => {
              var n = q(),
                r = n.firstChild,
                i = r.nextSibling;
              i.firstChild;
              var o = i.nextSibling;
              return f(r, `src`, e), d(i, () => t() + 1, null), o.$$click = () => V(e => e.filter((e, n) => n !== t())), d(o, a(C, {
                name: `xmark-small`,
                size: `small`
              })), s(e => {
                var n = `Reference ${t() + 1}`,
                  i = p.t(`gb.image.removeRef`),
                  a = p.t(`gb.image.removeRef`);
                return n !== e.e && f(r, `alt`, e.e = n), i !== e.t && f(o, `aria-label`, e.t = i), a !== e.a && f(o, `title`, e.a = a), e;
              }, {
                e: void 0,
                t: void 0,
                a: void 0
              }), n;
            })()
          })), e;
        }
      }), n), n.$$keydown = e => {
        e.key === `Enter` && !e.shiftKey && (e.preventDefault(), Ve());
      }, n.$$input = e => z(e.currentTarget.value), n.addEventListener(`paste`, Be), d(o, a(k, {
        placement: `top`,
        get value() {
          return p.t(`gb.image.attachRef`);
        },
        get children() {
          return a(T, {
            size: `small`,
            get variant() {
              return B().length > 0 ? `neutral` : `ghost-muted`;
            },
            icon: `plus`,
            get "aria-label"() {
              return p.t(`gb.image.attachRef`);
            },
            onClick: () => Pe?.click(),
            get children() {
              return a(i, {
                get when() {
                  return B().length > 0;
                },
                get fallback() {
                  return (() => {
                    var e = G();
                    return d(e, () => p.t(`gb.image.attachRef`)), e;
                  })();
                },
                get children() {
                  var e = W();
                  return d(e, () => `${p.t(`gb.image.attachRef`)} (${B().length})`), e;
                }
              });
            }
          });
        }
      }), c), c.addEventListener(`change`, e => le(e.currentTarget.value)), d(c, a(i, {
        get when() {
          return Le().length > 0;
        },
        get fallback() {
          return J();
        },
        get children() {
          return a(r, {
            get each() {
              return Le();
            },
            children: e => (() => {
              var t = Y();
              return d(t, () => e.label), s(() => t.value = e.key), t;
            })()
          });
        }
      })), l.addEventListener(`change`, e => ue(e.currentTarget.value)), d(l, a(r, {
        each: Ce,
        children: e => (() => {
          var t = Y();
          return d(t, () => e.label), s(() => t.value = e.id), t;
        })()
      })), d(o, a(T, {
        size: `small`,
        variant: `ghost-muted`,
        icon: `sliders`,
        onClick: () => m(`/settings?tab=images`),
        get children() {
          var e = G();
          return d(e, () => p.t(`gb.image.settings`)), e;
        }
      }), null), d(u, a(H, {
        get baseText() {
          return R();
        },
        get disabled() {
          return $();
        },
        onTranscript: e => z(e)
      }), null), d(u, a(k, {
        placement: `top`,
        get value() {
          return p.t(`gb.image.generate`);
        },
        get children() {
          return a(D, {
            "data-action": `composer-submit`,
            type: `button`,
            variant: `submit`,
            class: `size-7 rounded-md p-[6px]`,
            get disabled() {
              return $() || !R().trim();
            },
            get "aria-busy"() {
              return $();
            },
            get "aria-label"() {
              return p.t(`gb.image.generate`);
            },
            get icon() {
              return h(() => !!$())() ? a(O, {
                class: `size-4`
              }) : a(C, {
                name: `arrow-up`
              });
            },
            onClick: () => void Ve()
          });
        }
      }), null), s(t => {
        var r = !!de(),
          i = $(),
          a = p.t(`gb.image.promptPlaceholder`);
        return r !== t.e && e.classList.toggle(`!border-v2-border-border-focus`, t.e = r), i !== t.t && (n.disabled = t.t = i), a !== t.a && f(n, `placeholder`, t.a = a), t;
      }, {
        e: void 0,
        t: void 0,
        a: void 0
      }), s(() => n.value = R()), s(() => c.value = I()), s(() => l.value = L()), e;
    })();
  return (() => {
    var e = ge();
    return d(e, a(i, {
      get when() {
        return !!l.sessionID || Ie().length > 0;
      },
      get fallback() {
        return (() => {
          var e = _e(),
            t = e.firstChild,
            n = t.firstChild,
            r = n.nextSibling.firstChild,
            o = r.firstChild,
            s = r.nextSibling;
          return u(t, P), d(n, a(ee, {
            size: 96,
            alt: `CatHorizon`
          }), null), d(n, a(_, {
            phrases: [`Image Studio.`, `Create.`]
          }), null), d(n, a(i, {
            get when() {
              return l.modeSwitcher;
            },
            get fallback() {
              return a(T, {
                size: `small`,
                variant: `ghost-muted`,
                onClick: () => l.onBack ? l.onBack() : m(`/`),
                get children() {
                  return p.t(`gb.image.backToChat`);
                }
              });
            },
            get children() {
              return l.modeSwitcher;
            }
          }), null), d(r, a(v, {}), o), d(o, Ue), d(s, () => p.t(`gb.image.subtitle`)), e;
        })();
      },
      get children() {
        return [(() => {
          var e = pe();
          return e.firstChild, d(e, a(T, {
            size: `small`,
            variant: `ghost-muted`,
            onClick: () => m(`/`),
            children: `+ Novo Chat`
          }), null), e;
        })(), (() => {
          var e = me(),
            t = Ne;
          return typeof t == `function` ? g(t, e) : Ne = e, d(e, a(r, {
            get each() {
              return Ie();
            },
            children: e => (() => {
              var t = xe(),
                n = t.firstChild,
                o = n.firstChild,
                c = n.nextSibling;
              return d(n, a(i, {
                get when() {
                  return e.referenceImages?.length;
                },
                get children() {
                  var t = ve();
                  return d(t, a(r, {
                    get each() {
                      return e.referenceImages;
                    },
                    children: e => (() => {
                      var t = Se();
                      return f(t, `src`, e), t;
                    })()
                  })), t;
                }
              }), o), d(o, () => e.prompt), d(c, a(i, {
                get when() {
                  return e.status === `loading`;
                },
                get children() {
                  var t = ye(),
                    n = t.firstChild,
                    r = n.firstChild.nextSibling.nextSibling,
                    i = n.nextSibling.firstChild,
                    a = i.nextSibling,
                    o = a.firstChild,
                    c = o.nextSibling,
                    l = c.nextSibling.nextSibling,
                    u = l.nextSibling.nextSibling;
                  return u.nextSibling, d(i, () => p.t(`gb.image.generating`)), d(a, () => e.model, o), d(a, () => e.width, c), d(a, () => e.height, l), d(a, () => ((De() - e.startedAt) / 1e3).toFixed(1), u), s(() => f(r, `src`, oe())), t;
                }
              }), null), d(c, a(i, {
                get when() {
                  return e.status === `error`;
                },
                get children() {
                  var t = X();
                  return d(t, () => e.error), t;
                }
              }), null), d(c, a(i, {
                get when() {
                  return h(() => e.status === `done`)() && e.dataUrl;
                },
                get children() {
                  return [(() => {
                    var t = Z();
                    return s(n => {
                      var r = e.dataUrl,
                        i = e.prompt;
                      return r !== n.e && f(t, `src`, n.e = r), i !== n.t && f(t, `alt`, n.t = i), n;
                    }, {
                      e: void 0,
                      t: void 0
                    }), t;
                  })(), (() => {
                    var t = be(),
                      n = t.firstChild,
                      r = n.firstChild,
                      i = r.nextSibling,
                      o = i.nextSibling.nextSibling;
                    o.nextSibling;
                    var s = n.nextSibling;
                    return d(n, () => e.providerName, r), d(n, () => e.model, i), d(n, () => e.width, o), d(n, () => e.height, null), d(n, (() => {
                      var t = h(() => !!e.durationMs);
                      return () => t() ? ` · ${(e.durationMs / 1e3).toFixed(1)}s` : ``;
                    })(), null), d(s, a(T, {
                      size: `small`,
                      variant: `ghost-muted`,
                      icon: `plus`,
                      onClick: () => V(t => Array.from(new Set([...t, e.dataUrl])).slice(0, 4)),
                      children: `Usar ref`
                    }), null), d(s, a(T, {
                      size: `small`,
                      variant: `outline`,
                      icon: `copy`,
                      onClick: () => void He(e),
                      get children() {
                        return h(() => ke() === e.id)() ? p.t(`gb.image.copied`) : p.t(`gb.image.copy`);
                      }
                    }), null), d(s, a(T, {
                      size: `small`,
                      variant: `neutral`,
                      icon: `download`,
                      onClick: () => Ee(e.dataUrl, e.prompt),
                      get children() {
                        return p.t(`gb.image.download`);
                      }
                    }), null), t;
                  })()];
                }
              }), null), t;
            })()
          })), e;
        })(), (() => {
          var e = he(),
            t = e.firstChild,
            n = t.firstChild;
          return d(t, a(v, {}), n), d(n, Ue), e;
        })()];
      }
    })), s(() => f(e, `data-embedded`, l.embedded ? `true` : void 0)), e;
  })();
};
p([`input`, `keydown`, `click`]);
export { H as n, P as r, De as t };
