import { F as e, N as t, P as n, T as r, h as i, i as a, v as o, x as s } from "./solid-DqNkeKnl.js";
import { _ as c, a as l, c as u, f as d, n as f, o as p, p as m, v as h } from "./web-9Hb5TzXy.js";
var g = `/_assets/gambiarra-logo-DUqw1dSh.png`,
  _ = `/_assets/gambiarra-logo-devil-BxHGxnbw.png`,
  v = `gambiarra:auto-jb-ui`;
function y() {
  try {
    return sessionStorage.getItem(v) === `1`;
  } catch {
    return !1;
  }
}
var [b, x] = r(y());
function S(e) {
  typeof document > `u` || document.documentElement.setAttribute(`data-gb-jb`, e ? `on` : `off`);
}
S(b());
function C() {
  return b;
}
function w(e) {
  let t = b();
  x(e), S(e);
  try {
    sessionStorage.setItem(v, e ? `1` : `0`);
  } catch {}
  typeof window < `u` && t !== e && window.dispatchEvent(new CustomEvent(`gambiarra:jb-changed`, {
    detail: {
      enabled: e
    }
  }));
}
function T() {
  return () => b() ? _ : g;
}
var E = c(`<div><span class=gb-glitch-title>`),
  D = c(`<div class=gb-hero-logo-wrap><div class=gb-hero-logo-aura aria-hidden=true></div><img alt aria-hidden=true class=gb-hero-logo-slice><img class=gb-hero-logo-img>`),
  O = c(`<canvas class=gb-composer-halo-canvas aria-hidden=true>`),
  k = c(`<div class=gb-void-ambient aria-hidden=true><canvas class=gb-void-canvas></canvas><div class=gb-void-vignette>`),
  A = `!@#$%^*_+=-<>/?[]01#X`;
function j(e, t) {
  let n = Math.imul(e, 374761393) + Math.imul(t, 668265263) ^ 1540483477;
  return n = Math.imul(n ^ n >>> 13, 1274126177), ((n ^ n >>> 16) >>> 0) / 4294967296;
}
function M(i) {
  let a = () => i.phrases && i.phrases.length > 0 ? i.phrases : [`Create.`, `CatHorizon`],
    c = C(),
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
          a = t.map((e, t) => e === ` ` ? ` ` : t < i ? e : A[Math.floor(Math.random() * 21)]).join(``);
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
    var e = E(),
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
function N(i) {
  let a = C(),
    c = T(),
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
    var e = D(),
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
function P() {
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
      y = () => {
        let t = e.getBoundingClientRect();
        s = t.left, c = t.top, !(t.width <= 0 || t.height <= 0) && (a = t.width, o = t.height, e.width = Math.max(1, Math.floor(a)), e.height = Math.max(1, Math.floor(o)), r.setTransform(1, 0, 0, 1, 0, 0));
      },
      b = new ResizeObserver(y);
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
    window.addEventListener(`pointermove`, w, {
      passive: !0
    }), window.addEventListener(`keydown`, T, {
      passive: !0
    }), window.addEventListener(`gambiarra:jb-changed`, E), window.addEventListener(`blur`, D, {
      passive: !0
    }), window.addEventListener(`focus`, O, {
      passive: !0
    });
    let k = e => {
      i = requestAnimationFrame(k);
      let t = document.documentElement;
      if (document.hidden || v || t.dataset.motion === `reduce` || t.getAttribute(`data-gb-lite`) === `on` || a <= 0 || o <= 0) {
        h = e;
        return;
      }
      if (e - g < 33) return;
      g = e;
      let n = h ? Math.min(.05, Math.max(0, (e - h) * .001)) : .033;
      h = e;
      let s = +(t.getAttribute(`data-gb-jb`) === `on`),
        c = 1 - Math.exp(-8 * n);
      l += (s - l) * c, u += (+!!d - u) * (1 - Math.exp(-10 * n)), f *= .06 ** n, _ += n * (1 + l * .35 + f * .6), r.clearRect(0, 0, a, o);
      let y = Math.round(255 - l * 225),
        b = Math.round(255 - l * 203);
      r.fillStyle = `rgb(255,${y},${b})`;
      let x = a * .5,
        S = o * .22,
        C = a * .49,
        w = o * .78,
        T = _ * 4.5,
        E = Math.floor(T / 9),
        D = T - E * 9,
        O = Math.ceil(a / 9) + 1,
        A = Math.ceil(o / 9) + 1;
      for (let e = 0; e < A; e++) {
        let t = e * 9 + 4,
          n = (t - S) / w,
          i = n * n;
        if (!(i >= 1.05)) for (let n = -1; n <= O; n++) {
          let a = n * 9 + D,
            o = (a - x) / C,
            s = o * o + i;
          if (s >= 1.02) continue;
          let c = n - E,
            l = Math.max(0, 1 - s),
            d = l * l,
            h = Math.sin(c * .42 - _ * 2 + e * .28),
            g = Math.cos(e * .55 + _ * 1.4 - c * .16),
            v = .5 + .5 * (h * .6 + g * .4),
            y = j(c, e),
            b = Math.sin(_ * (1.7 + y * 1.1) + y * 6.28318),
            S = b > 0 ? b ** 8 : 0,
            w = 0,
            T = a - p,
            O = t - m,
            k = T * T + O * O;
          k < 14400 && (w = (1 - Math.sqrt(k) / 120) * .55);
          let A = (.14 + v * .25 + S * .48 + u * .24 + f * .32 + w) * d;
          if (A < .025) continue;
          let M = 2 + v * .58 + S * 1.2 + w * 1.15 + f * .58;
          r.globalAlpha = A > .95 ? .95 : A, r.fillRect(a - M * .5, t - M * .5, M, M);
        }
      }
      r.globalAlpha = 1;
    };
    i = requestAnimationFrame(k), n(() => {
      cancelAnimationFrame(i), b.disconnect(), x?.removeEventListener(`focusin`, S), x?.removeEventListener(`focusout`, C), window.removeEventListener(`pointermove`, w), window.removeEventListener(`keydown`, T), window.removeEventListener(`gambiarra:jb-changed`, E), window.removeEventListener(`blur`, D), window.removeEventListener(`focus`, O);
    });
  }), (() => {
    var e = O(),
      n = t;
    return typeof n == `function` ? h(n, e) : t = e, e;
  })();
}
function F() {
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
      x = () => {
        b = !0;
      },
      S = () => {
        b = !1;
      };
    window.addEventListener(`blur`, x, {
      passive: !0
    }), window.addEventListener(`focus`, S, {
      passive: !0
    });
    let C = !1,
      w = 0,
      T = 0,
      E = n => {
        if (r = requestAnimationFrame(E), document.hidden || b || e.dataset.motion === `reduce` || e.getAttribute(`data-gb-lite`) === `on`) {
          d = n;
          return;
        }
        n - w > 250 && (w = n, C = !!document.querySelector(`[data-component="dialog-v2"], [role="dialog"]`));
        let m = C ? 80 : 33;
        if (n - T < m) return;
        T = n;
        let h = d ? Math.min(.05, Math.max(0, (n - d) * .001)) : .016;
        d = n;
        let g = +(e.getAttribute(`data-gb-jb`) === `on`);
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
        let O = Math.round(255 - u * 225),
          k = Math.round(255 - u * 203);
        S.globalAlpha = 1;
        let A = S.createRadialGradient(c, l, 0, c, l, 230);
        A.addColorStop(0, `rgba(255,${O},${k},${(.022 + u * .026).toFixed(3)})`), A.addColorStop(1, `rgba(0,0,0,0)`), S.fillStyle = A, S.fillRect(0, 0, i, a);
        let M = f * 5.8,
          N = f * 4,
          P = Math.floor(M / 20),
          F = Math.floor(N / 20),
          I = M - P * 20,
          L = N - F * 20,
          R = Math.ceil(i / 20) + 1,
          z = Math.ceil(a / 20) + 1,
          B = p.length > 0;
        S.fillStyle = `rgb(255,${O},${k})`;
        for (let e = -1; e <= z; e++) {
          let t = e * 20 + L,
            n = e - F,
            r = Math.cos(n * .28 + f * .95) * 1.3,
            i = t - l,
            a = i * i;
          for (let e = -1; e <= R; e++) {
            let i = e * 20 + I,
              o = e - P,
              s = .5 + .5 * Math.sin(o * .35 - f * 1.35 + r),
              l = j(o, n),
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
            if (B) for (let e = 0; e < p.length; e++) {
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
        let V = 1 + u * .6;
        for (let e = 0; e < v.length; e++) {
          let t = v[e];
          t.x += (t.vx * V + Math.sin(f * 1.2 + t.ph) * 5) * h, t.y += t.vy * V * h, t.y < -8 && (t.y = a + 8, t.x = Math.random() * i), t.x < -8 && (t.x = i + 8), t.x > i + 8 && (t.x = -8);
          let n = t.a * (.65 + .35 * Math.sin(f * 2 + t.ph)) * (1 + u * .45);
          S.globalAlpha = n > .28 ? .28 : n, S.fillRect(t.x, t.y, t.s, t.s);
        }
        S.globalAlpha = 1;
      };
    r = requestAnimationFrame(E), n(() => {
      cancelAnimationFrame(r), window.removeEventListener(`pointermove`, h), window.removeEventListener(`pointerdown`, g), window.removeEventListener(`gambiarra:jb-changed`, _), window.removeEventListener(`resize`, y), window.removeEventListener(`blur`, x), window.removeEventListener(`focus`, S);
    });
  }), i(a, {
    fallback: [],
    get children() {
      return i(f, {
        get mount() {
          return document.body;
        },
        get children() {
          var e = k(),
            n = e.firstChild,
            r = t;
          return typeof r == `function` ? h(r, n) : t = n, e;
        }
      });
    }
  });
}
p([`click`]);
export { w as a, g as c, M as i, F as n, C as o, N as r, T as s, P as t };
