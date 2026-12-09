import { P as e, T as t, a as n, c as r, d as i, h as a, s as o, v as s, x as c, y as l } from "./solid-DqNkeKnl.js";
import { _ as u, c as d, f, o as p, u as m, v as h } from "./web-9Hb5TzXy.js";
import { t as g } from "./icon-DBZoqc_u.js";
import { i as _ } from "./i18n-Ce8SjTLp.js";
import { n as v, t as y } from "./loop-BI4bKJ7M.js";
import { n as b, t as x } from "./reduced-nsQJmDHw.js";
import { c as S } from "./gui-B_ZczzYZ.js";
import { R as C, _t as w, d as T, f as E, gt as D } from "./index-DwT3m3xH.js";
import { t as O } from "./sources-BA-QyzzY.js";
var k = Object.freeze({
    duration: .15,
    bounce: 0
  }),
  A = Object.freeze({
    status: `closed`,
    attempt: 0
  }),
  j = Object.freeze({
    status: `disposed`
  }),
  M = Object.freeze({
    type: `reduced`
  }),
  N = Object.freeze({
    type: `collapse`
  }),
  P = Object.freeze({
    type: `disposed`
  });
function F(e, t) {
  return e.status === `disposed` ? e : t.type === `disposed` ? j : t.type === `toggle` ? z(e, t) : t.type === `collapse` ? e.status === `closed` ? e : {
    status: `closed`,
    attempt: e.attempt + 1
  } : e.status !== `opening` && e.status !== `closing` ? e : t.type === `reduced` || t.attempt === e.attempt ? B(e) : e;
}
function I(e) {
  return e.status === `opening` || e.status === `open`;
}
function L(e) {
  return e.status === `opening` || e.status === `open` || e.status === `closing`;
}
function R(e) {
  return e.status === `opening` || e.status === `closing`;
}
function z(e, t) {
  let n = e.attempt + 1;
  return e.status === `closed` || e.status === `closing` ? t.expandable ? t.reduced ? {
    status: `opening`,
    attempt: n,
    mode: `fade`,
    reversed: !1
  } : {
    status: `opening`,
    attempt: n,
    mode: `height`,
    reversed: e.status === `closing`
  } : e : t.reduced ? {
    status: `closed`,
    attempt: n
  } : {
    status: `closing`,
    attempt: n,
    mode: `height`,
    reversed: e.status === `opening` && e.mode === `height`
  };
}
function B(e) {
  return {
    status: e.status === `opening` ? `open` : `closed`,
    attempt: e.attempt
  };
}
var V = u(`<div data-component=sources-panel>`),
  H = u(`<span data-slot=sources-step-count>`),
  U = u(`<div data-slot=sources-step><button type=button data-slot=sources-step-row><span data-slot=sources-step-icon></span><span data-slot=sources-step-text><span data-slot=sources-step-label></span><span data-slot=sources-step-detail></span></span></button><div data-slot=sources-step-results style=height:0px><div data-slot=sources-step-list>`),
  W = u(`<span data-slot=sources-step-error>`),
  G = u(`<a data-slot=sources-result><span data-slot=sources-result-text><span data-slot=sources-result-title></span><span data-slot=sources-result-site>`),
  K = u(`<div data-slot=sources-step><a data-slot=sources-step-row><span data-slot=sources-step-icon></span><span data-slot=sources-step-text><span data-slot=sources-step-label></span><span data-slot=sources-step-detail><span data-slot=sources-step-path>`);
function q(e) {
  return (() => {
    var t = V();
    return d(t, a(n, {
      get each() {
        return e.sources.steps;
      },
      children: t => a(i, {
        get children() {
          return [a(o, {
            get when() {
              return t.type === `search` ? t : void 0;
            },
            children: t => a(J, {
              get step() {
                return t();
              },
              get icons() {
                return e.icons;
              },
              get onOpen() {
                return e.onOpen;
              }
            })
          }), a(o, {
            get when() {
              return t.type === `fetch` ? t : void 0;
            },
            children: t => a(X, {
              get step() {
                return t();
              },
              get onOpen() {
                return e.onOpen;
              }
            })
          })];
        }
      })
    })), t;
  })();
}
function J(i) {
  let o = _(),
    u = A,
    [p, S] = t(u),
    C = l(() => I(p())),
    w = l(() => L(p())),
    T = () => i.step.results.length > 0,
    E,
    O,
    j,
    z = new v(0),
    B = e => {
      let t = u,
        n = F(t, e);
      if (n !== t && (u = n, R(t) && (j?.(), j = void 0, E && delete E.dataset.moving, O && (O.style.opacity = ``)), n.status !== `disposed`)) {
        if (S(n), !R(n)) {
          E && (E.style.height = n.status === `open` ? `` : `0px`);
          return;
        }
        if (!E?.isConnected || !O?.isConnected) return B({
          type: `detached`,
          attempt: n.attempt
        });
        if (n.mode === `fade` && (V(k), z.snap(0).set(1), E.style.height = ``, O.style.opacity = `0`), n.mode === `height` && (V(D()), n.reversed || z.snap(E.offsetHeight), z.set(n.status === `opening` ? O.offsetHeight : 0), E.dataset.moving = ``, E.style.height = `${z.value}px`), z.resting) return B({
          type: `settled`,
          attempt: n.attempt
        });
        j = y.add(G);
      }
    },
    V = e => {
      z.omega = 2 * Math.PI / e.duration, z.zeta = 1 - e.bounce;
    },
    G = e => {
      let t = u;
      if (!R(t)) return !1;
      if (!E?.isConnected || !O?.isConnected) return B({
        type: `detached`,
        attempt: t.attempt
      }), !1;
      let n = z.step(e);
      return z.resting ? (B({
        type: `settled`,
        attempt: t.attempt
      }), !1) : (t.mode === `fade` && (O.style.opacity = String(n)), t.mode === `height` && (E.style.height = `${Math.max(0, n)}px`), !0);
    };
  s(() => {
    T() || B(N);
  }), e(x(() => {
    b() && B(M);
  })), e(() => B(P));
  let K = () => B({
    type: `toggle`,
    expandable: T(),
    reduced: b()
  });
  return (() => {
    var e = U(),
      t = e.firstChild,
      s = t.firstChild,
      l = s.nextSibling,
      u = l.firstChild,
      p = u.nextSibling,
      _ = t.nextSibling,
      v = _.firstChild;
    t.$$click = K, d(s, a(g, {
      name: `magnifying-glass`,
      size: `small`
    })), d(u, () => o.t(i.step.status === `error` ? `ui.sources.searchFailed` : `ui.sources.searched`)), d(p, () => i.step.query), d(l, a(r, {
      get when() {
        return i.step.error;
      },
      children: e => (() => {
        var t = W();
        return d(t, e), t;
      })()
    }), null), d(t, a(r, {
      get when() {
        return i.step.status === `completed`;
      },
      get children() {
        var e = H();
        return d(e, (() => {
          var e = m(() => !!T());
          return () => e() ? i.step.results.length : o.t(`ui.sources.noResults`);
        })()), c(() => f(e, `data-empty`, T() ? void 0 : ``)), e;
      }
    }), null);
    var y = E;
    typeof y == `function` ? h(y, _) : E = _;
    var b = O;
    return typeof b == `function` ? h(b, v) : O = v, d(v, a(r, {
      get when() {
        return w();
      },
      get children() {
        return a(n, {
          get each() {
            return i.step.results;
          },
          children: e => a(Y, {
            result: e,
            get icons() {
              return i.icons;
            },
            get onOpen() {
              return i.onOpen;
            }
          })
        });
      }
    })), c(n => {
      var r = C() ? `` : void 0,
        i = T() ? C() : void 0,
        a = !T();
      return r !== n.e && f(e, `data-open`, n.e = r), i !== n.t && f(t, `aria-expanded`, n.t = i), a !== n.a && (t.disabled = n.a = a), n;
    }, {
      e: void 0,
      t: void 0,
      a: void 0
    }), e;
  })();
}
function Y(e) {
  return (() => {
    var t = G(),
      n = t.firstChild,
      r = n.firstChild,
      i = r.nextSibling;
    return t.$$click = t => {
      t.preventDefault(), e.onOpen(e.result.url);
    }, d(t, a(O, {
      get site() {
        return e.result.site;
      },
      get host() {
        return e.result.host;
      },
      get mode() {
        return e.icons;
      }
    }), n), d(r, () => e.result.title ?? e.result.url), d(i, () => e.result.site), c(n => {
      var r = e.result.url,
        i = e.result.url;
      return r !== n.e && f(t, `href`, n.e = r), i !== n.t && f(t, `title`, n.t = i), n;
    }, {
      e: void 0,
      t: void 0
    }), t;
  })();
}
function X(e) {
  let t = _();
  return (() => {
    var n = K(),
      i = n.firstChild,
      o = i.firstChild,
      s = o.nextSibling,
      l = s.firstChild,
      u = l.nextSibling,
      p = u.firstChild;
    return i.$$click = t => {
      t.preventDefault(), e.onOpen(e.step.url);
    }, d(o, a(g, {
      name: `window-cursor`,
      size: `small`
    })), d(l, () => t.t(e.step.status === `error` ? `ui.sources.openFailed` : `ui.sources.opened`)), d(u, () => e.step.site, p), d(p, () => e.step.path), d(s, a(r, {
      get when() {
        return e.step.error;
      },
      children: e => (() => {
        var t = W();
        return d(t, e), t;
      })()
    }), null), c(t => {
      var n = e.step.url,
        r = e.step.url;
      return n !== t.e && f(i, `href`, t.e = n), r !== t.t && f(i, `title`, t.t = r), t;
    }, {
      e: void 0,
      t: void 0
    }), n;
  })();
}
p([`click`]);
var Z = u(`<div class="flex h-full min-h-0 flex-col bg-v2-background-bg-base"data-slot=session-sources-panel><div class="min-h-0 flex-1 overflow-y-auto"data-scrollable>`);
function Q(e) {
  let t = S(),
    n = l(() => E(T(e.session.server.data.session.message.list(e.session.id), e.from))),
    r = n => {
      let r = t.use(C)();
      if (r.status === `active` && r.value.canOpen(e.session)) return r.value.open(e.session, n);
      t.system.openExternal(n);
    };
  return (() => {
    var e = Z(),
      t = e.firstChild;
    return d(t, a(q, {
      get sources() {
        return n();
      },
      get icons() {
        return w.icons;
      },
      onOpen: r
    })), e;
  })();
}
export { Q as default };
