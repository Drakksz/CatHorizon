const __vite__mapDeps = (i, m = __vite__mapDeps, d = m.f || (m.f = ["_assets/index-DwT3m3xH.js", "_assets/rolldown-runtime-hePW80VL.js", "_assets/solid-DqNkeKnl.js", "_assets/web-9Hb5TzXy.js", "_assets/gambiarra-glitch-fx-BstKj5Fg.js", "_assets/current-BIhNefvl.js", "_assets/store-Dd_eI9Ib.js", "_assets/icon-DBZoqc_u.js", "_assets/icon-BDQzFLnz.css", "_assets/dist-B9YgRPxJ.js", "_assets/helper-lIsiF35T.js", "_assets/dist-3e61_V1I.js", "_assets/eventListener-DveANrYu.js", "_assets/dist-QXOOOQd2.js", "_assets/dialog-CVhNi0n7.js", "_assets/JNCCF6MP-CT4mMYxX.js", "_assets/UKTBL2JL-DK19neNV.js", "_assets/dist-DugCKMb4.js", "_assets/dist-BhESyvBA.js", "_assets/uuid-DhWL7h7D.js", "_assets/i18n-Ce8SjTLp.js", "_assets/LP6E37CW-CwzTDif9.js", "_assets/toast-BWEndE8g.js", "_assets/reduced-nsQJmDHw.js", "_assets/toast-H4Zvf7UO.css", "_assets/button-JBQJKnwd.css", "_assets/encode-DO9V0ZMq.js", "_assets/path-m0dFCAHb.js", "_assets/preload-helper-Czpn1I53.js", "_assets/health-B_M5r_k4.js", "_assets/promise-CKCZkyvx.js", "_assets/shared-events-BRO736Wd.js", "_assets/gui-B_ZczzYZ.js", "_assets/core-BXqU3ikT.js", "_assets/internal-DPEqReiF.js", "_assets/session-mention-CACczxAs.js", "_assets/host-C9-LjY3o.js", "_assets/fuzzysort-ukaRp9PC.js", "_assets/button-OngjAQ2b.js", "_assets/dialog-Doyo_TVA.js", "_assets/dialog-BUYQZsMU.css", "_assets/dist-BCzSB-0r.js", "_assets/menu-scroll-C9Vf7cAY.js", "_assets/menu-scroll-DvCj7oVt.css", "_assets/text-input-D5cDrw0p.js", "_assets/text-input-CcEpDKKM.css", "_assets/session-message-BRfjdhv1.js", "_assets/session-8b-msFne.js", "_assets/solid-DeAcEVSv.js", "_assets/persistent-pty-DnV75LQ0.js", "_assets/current-tool-state-DTLyKfXf.js", "_assets/current-Bctsudka.css", "_assets/select-D_AClyqs.js", "_assets/ZZYKR3VO-C5ejgIrs.js", "_assets/YFEENJN5-Dn_ZlMzi.js", "_assets/OGE3DKII-DsLoLIY-.js", "_assets/SOM3K36D-C1_aAxJ-.js", "_assets/select-BnNxmmTo.css", "_assets/loop-BI4bKJ7M.js", "_assets/host-apis-CxL00Ts6.js", "_assets/context-BRs7_cT0.js", "_assets/oc-2-DVRU0rgV.js", "_assets/motion-tuning-BWGaRYo_.js", "_assets/icon-button-tTjrRo1U.js", "_assets/icon-button-k4-w3twm.css", "_assets/loader-D-4iAQbB.js", "_assets/loader-g3VDrgIX.css", "_assets/project-avatar-CaT-rJv6.js", "_assets/project-avatar-BY0JVYFk.css", "_assets/tooltip-wFIVTIbq.js", "_assets/tooltip-CLbg2OhN.css", "_assets/menu-B1McHSKr.js", "_assets/VI7QYH27-YkSt2TIl.js", "_assets/menu-Bis7zRqw.css", "_assets/keybind-BdU4y62Y.js", "_assets/keybind-CLxpfiUC.css", "_assets/markdown-Xw_m6zO6.js", "_assets/builtin-Cn-9AMsG.js", "_assets/switch-BnJyeCOZ.js", "_assets/switch-Cjpukgb6.css", "_assets/text-field-Ca234CKw.js", "_assets/index-HTq0aDIH.css", "_assets/hr-pTMnhnfW.js", "_assets/desktop-native-BhP_3w8L.js", "_assets/hu-DCJK2Dvq.js", "_assets/is-DfDpsbHT.js", "_assets/lt-pB-4PBis.js"])) => i.map(i => d[i]);
import { H as e, N as t, P as n, T as r, f as i, h as a, k as o, v as s, y as c } from "./solid-DqNkeKnl.js";
import { r as l, t as u } from "./store-Dd_eI9Ib.js";
import { Aa as d, At as ee, Dt as f, Ea as p, Hi as m, Ht as h, In as g, It as _, Pt as v, Qr as y, Rr as b, Rt as x, Sn as S, St as C, Tn as w, V as T, Vi as E, Vt as D, Xn as O, Yn as k, Zn as A, _n as te, aa as j, an as ne, ba as M, ca as re, ct as ie, dt as ae, et as oe, ft as se, ia as ce, jt as N, la as le, na as ue, ni as de, on as fe, pt as pe, rn as me, sn as he, ua as ge, xn as _e } from "./dist-B9YgRPxJ.js";
import { t as ve } from "./helper-lIsiF35T.js";
import { a as ye, cathorizonServiceLabel, n as be, r as xe, t as Se } from "./i18n-Ce8SjTLp.js";
import { n as Ce } from "./toast-BWEndE8g.js";
import { r as we } from "./encode-DO9V0ZMq.js";
import { registerWorkspaceFlush, trackWorkspaceWrite, workspaceKey } from "./cathorizon-workspace.js";
import { v as watchWorkspaceCommit, V as joinNavigation } from "./solid-DqNkeKnl.js";
import { t as Te } from "./path-m0dFCAHb.js";
import { a as Ee, i as De, o as Oe, r as ke, s as Ae, t as je } from "./desktop-native-BhP_3w8L.js";
import { t as P } from "./preload-helper-Czpn1I53.js";
var {
    use: Me,
    provider: Ne
  } = ve({
    name: `Platform`,
    init: e => e.value
  }),
  Pe = (e = window) => [t => e.addEventListener(`message`, e => {
    t(e.data);
  }), (t, n) => e.postMessage({
    key: t,
    newValue: n,
    timeStamp: +new Date(),
    url: location.href
  }, location.origin)],
  F = e => Te(e),
  I = `\0`;
function L(e, t) {
  if (t.includes(I)) throw Error(`${e} cannot contain null bytes`);
  return t;
}
function Fe(e, t) {
  return [L(`Server scope`, e), ...t.map(e => L(`Scoped key part`, e))].join(I);
}
var R = {
    local: `local`,
    fromServerKey(e, t) {
      return L(`Server scope`, e === `sidecar` || e === t ? R.local : e);
    }
  },
  Ie = {
    fromRoute(e, t) {
      return L(`Session route`, `${e ?? ``}${t ? `/` + t : ``}`);
    }
  },
  Le = {
    is(e) {
      return e.includes(I);
    },
    from(e, t) {
      return Fe(e, [t]);
    },
    route(e) {
      let t = e.lastIndexOf(I);
      if (t === -1) throw Error(`Session state key must include server scope`);
      return L(`Session route`, e.slice(t + 1));
    },
    scope(e) {
      let t = e.indexOf(I);
      if (t === -1) throw Error(`Session state key must include server scope`);
      return L(`Stored server scope`, e.slice(0, t));
    }
  },
  Re = {
    from(e, ...t) {
      return Fe(e, t);
    },
    prefix(e, ...t) {
      return `${Re.from(e, ...t)}${I}`;
    }
  },
  z = Object.freeze([]),
  ze = Object.freeze([{
    type: `schedule-save`
  }]),
  Be = Object.freeze({
    status: `hydrating`,
    edit: void 0
  }),
  Ve = Object.freeze({
    status: `disposed`
  });
function He(e) {
  return `async` in e ? {
    state: Be,
    effects: z
  } : qe(e.raw);
}
function Ue(e, t) {
  let n = {
    state: e,
    effects: z
  };
  if (e.status === `disposed`) return n;
  if (t.type === `disposed`) return Xe(e, t.serialized);
  if (e.status === `hydrating`) {
    let r = e.edit;
    return t.type === `init.resolved` ? r ? Je(t.raw || void 0, r.remote, r.baseline) : qe(t.raw) : t.type === `init.failed` ? r ? Je(void 0, r.remote, r.baseline) : qe(null) : t.type === `edited` ? r ? n : {
      state: {
        status: `hydrating`,
        edit: {
          baseline: t.baseline ?? ``,
          remote: void 0
        }
      },
      effects: ze
    } : t.type === `remote.received` ? r ? r.remote === t.raw ? n : {
      state: {
        status: `hydrating`,
        edit: {
          ...r,
          remote: t.raw
        }
      },
      effects: z
    } : {
      state: B(t.raw),
      effects: [{
        type: `hydrate`,
        raw: t.raw
      }]
    } : t.type === `flushed` && r ? t.serialized === r.baseline && r.remote === void 0 ? {
      state: Be,
      effects: z
    } : Ye(r.baseline, void 0, r.remote, t.serialized) : n;
  }
  return t.type === `init.resolved` || t.type === `init.failed` ? n : t.type === `write.failed` ? e.last !== t.attempted || e.last === t.fallback ? n : {
    state: {
      ...e,
      last: t.fallback
    },
    effects: z
  } : e.status === `clean` ? t.type === `edited` ? {
    state: Je(e.last, void 0, void 0).state,
    effects: ze
  } : t.type === `remote.received` && t.raw !== e.last ? {
    state: B(t.raw),
    effects: [{
      type: `hydrate`,
      raw: t.raw
    }]
  } : n : t.type === `remote.received` ? e.remote === t.raw ? n : {
    state: {
      ...e,
      remote: t.raw
    },
    effects: z
  } : t.type === `flushed` ? Ye(e.baseline, e.last, e.remote, t.serialized) : n;
}
function We(e) {
  return e.status === `clean` || e.status === `dirty`;
}
function Ge(e) {
  return e.status === `dirty` || e.status === `hydrating` && e.edit !== void 0;
}
function Ke(e) {
  return e.status === `hydrating`;
}
function B(e) {
  return {
    status: `clean`,
    last: e
  };
}
function qe(e) {
  return e ? {
    state: B(e),
    effects: [{
      type: `hydrate`,
      raw: e
    }]
  } : {
    state: B(void 0),
    effects: z
  };
}
function Je(e, t, n) {
  return {
    state: {
      status: `dirty`,
      last: e,
      remote: t,
      baseline: n
    },
    effects: z
  };
}
function Ye(e, t, n, r) {
  if (r === e || r === t) {
    let e = n ?? t;
    return e === void 0 || e === r ? {
      state: B(e),
      effects: z
    } : {
      state: B(e),
      effects: [{
        type: `hydrate`,
        raw: e
      }]
    };
  }
  return {
    state: B(r),
    effects: [{
      type: `save`,
      serialized: r,
      fallback: t
    }]
  };
}
function Xe(e, t) {
  return t === void 0 || !Ge(e) ? {
    state: Ve,
    effects: z
  } : {
    state: Ve,
    effects: Ue(e, {
      type: `flushed`,
      serialized: t
    }).effects.filter(e => e.type === `save`)
  };
}
var Ze = 100,
  Qe = new Set(),
  $e = Object.freeze({
    type: `edited`,
    baseline: void 0
  });
function et() {
  for (let e of [...Qe]) e();
}
if (typeof window !== 'undefined') registerWorkspaceFlush(et, joinNavigation);
typeof document < `u` && (document.addEventListener(`visibilitychange`, () => {
  document.visibilityState === `hidden` && et();
}), window.addEventListener(`pagehide`, et));
function tt(t) {
  let a = t.delay ?? Ze,
    s = t.storage.getItem(t.name),
    u = He(s instanceof Promise ? {
      async: !0
    } : {
      raw: s
    }),
    [d, ee] = r(u.state),
    f,
    p = () => {
      clearTimeout(f), f = void 0, Qe.delete(g);
    },
    m = t => {
      let n = e(d),
        r = Ue(n, t);
      (r.state !== n || r.effects.length !== 0) && i(() => {
        ee(r.state), r.effects.forEach(h);
      });
    },
    h = e => {
      if (e.type === `hydrate`) return t.setStore(l(t.deserialize(e.raw)));
      if (e.type === `schedule-save`) {
        Qe.add(g), f ??= setTimeout(g, a);
        return;
      }
      t.sync?.[1](t.name, e.serialized);
      let n = () => m({
          type: `write.failed`,
          attempted: e.serialized,
          fallback: e.fallback
        }),
        r = t.write ? t.write(t.store, e.serialized) : t.storage.setItem(t.name, e.serialized);
      trackWorkspaceWrite(t.workspaceKey, r);
      if (r === !1) return n();
      r instanceof Promise && r.catch(e => {
        console.error(`[persistence] write failed for ${t.name}`, e), n();
      });
    },
    g = () => {
      p(), Ge(e(d)) && m({
        type: `flushed`,
        serialized: e(() => t.serialize(t.store))
      });
    },
    _ = t.setStore;
  // Solid can keep the old, clean signal visible until a navigation commits.
  // Re-arm a timer consumed before commit, including the very first draft.
  if (o() && (workspaceKey(t.workspaceKey) || t.workspaceKey.startsWith('opencode.window.'))) watchWorkspaceCommit(() => {
    if (Ge(d()) && !Qe.has(g)) h({type: `schedule-save`});
  });
  return u.effects.forEach(h), s instanceof Promise && s.then(e => m({
    type: `init.resolved`,
    raw: e
  }), () => m({
    type: `init.failed`
  })), t.sync?.[0](e => {
    e.key === t.name && (e.url ?? location.href) === location.href && e.newValue && m({
      type: `remote.received`,
      raw: e.newValue
    });
  }), o() && n(() => {
    let n = Ge(e(d)) ? e(() => t.serialize(t.store)) : void 0;
    p(), m({
      type: `disposed`,
      serialized: n
    });
  }), {
    setStore: (...n) => {
      let r = e(d),
        i = r.status === `hydrating` && !r.edit ? e(() => t.serialize(t.store)) : void 0;
      _(...n), m(i === void 0 ? $e : {
        type: `edited`,
        baseline: i
      });
    },
    init: s,
    flush: g,
    state: d,
    ready: c(() => We(d()))
  };
}
function nt(e, t) {
  return {
    current: e,
    read: t
  };
}
function rt(e) {
  return `current` in e;
}
function it(e, t) {
  let n = rt(e) ? e.current : e,
    r = rt(e) ? w(e.read) : m,
    i = D(n);
  return C.pipe(ee({
    decode: A(e => b(E(r(e), e => st(t, ot(n.ast, e, t))))),
    encode: O(e => i(e))
  }), N(te(n)));
}
function at(e) {
  return pe(se(e), [ie(ae, C)]);
}
function ot(e, t, n) {
  if (t === void 0) return n;
  if (g(e) && !e.encoding && e.indexSignatures.length === 0 && p(t)) return Object.fromEntries(e.propertySignatures.flatMap(e => {
    let r = p(n) ? n[e.name] : void 0,
      i = ot(e.type, t[e.name], r);
    return i === void 0 && !Object.hasOwn(t, e.name) && r === void 0 ? [] : [[e.name, i]];
  }));
  let r = v(me(e))(t);
  return j(r) ? r.value : n;
}
function st(e, t) {
  return t === void 0 ? e : !p(e) || !p(t) ? t : Object.fromEntries([...new Set([...Object.keys(e), ...Object.keys(t)])].map(n => [n, st(e[n], t[n])]));
}
function ct(e, t) {
  let n = _e(de(t))(e);
  return f(() => de(() => le(t())))(n);
}
function lt(e) {
  let t = he(e);
  return f(() => y(re()))(t);
}
function ut(e) {
  return se(e).mapFields(S(fe));
}
function dt(e) {
  return fe(C.pipe(N(e, {
    decode: k(),
    encode: k()
  })));
}
function ft(e) {
  let t = ie(ae, dt(e));
  return ct(t, () => _(t)({}));
}
function pt(e) {
  let t = v(e),
    n = x(e);
  return ct(T(C).pipe(N(ne(T(te(e))), {
    decode: O(e => e.flatMap(e => ge(t(e)))),
    encode: O(e => e.map(e => n(e)))
  })), () => []);
}
var mt = 5e3,
  ht = 6e4,
  gt = Object.freeze({
    eviction: Object.freeze({
      status: `ready`
    }),
    notice: `none`
  });
function _t(e, t) {
  if (t.type === `notice.shown`) return e.notice === `pending` ? {
    ...e,
    notice: `shown`
  } : e;
  if (t.type === `eviction.succeeded`) return e.eviction.status === `ready` ? e : {
    ...e,
    eviction: gt.eviction
  };
  let n = e.notice === `none` ? `pending` : e.notice;
  if (t.type === `write.failed`) return n === e.notice ? e : {
    ...e,
    notice: n
  };
  let r = (e.eviction.status === `cooldown` ? e.eviction.failures : 0) + 1;
  return {
    eviction: {
      status: `cooldown`,
      failures: r,
      retryAt: t.now + bt(r)
    },
    notice: n
  };
}
function vt(e, t) {
  return e.eviction.status === `ready` || t >= e.eviction.retryAt;
}
function yt(e) {
  return e.notice === `pending`;
}
function bt(e) {
  return Math.min(ht, mt * 2 ** Math.min(e - 1, 4));
}
var xt = `opencode.global.dat`,
  St = `opencode.window`,
  Ct = `opencode.`,
  [wt, Tt] = r(gt);
function V(e) {
  Tt(t => _t(t, e));
}
function Et() {
  return yt(wt());
}
function Dt() {
  V({
    type: `notice.shown`
  });
}
var Ot = 500,
  kt = 8388608,
  H = new Map(),
  U = {
    bytes: 0
  };
function W(e) {
  let t = H.get(e);
  t && (U.bytes -= t.bytes, H.delete(e));
}
function At() {
  for (;;) {
    if (H.size <= Ot && U.bytes <= kt) return;
    let e = H.keys().next();
    if (e.done || !e.value) return;
    W(e.value);
  }
}
function jt(e, t) {
  let n = t.length * 2;
  if (n > kt) {
    W(e);
    return;
  }
  let r = H.get(e);
  r && (U.bytes -= r.bytes), H.delete(e), H.set(e, {
    value: t,
    bytes: n
  }), U.bytes += n, At();
}
function Mt(e) {
  let t = H.get(e);
  if (t) return H.delete(e), H.set(e, t), t.value;
}
function Nt(e) {
  if (e instanceof DOMException) return e.name === `QuotaExceededError` || e.name === `NS_ERROR_DOM_QUOTA_REACHED` || e.name === `QUOTA_EXCEEDED_ERR` || e.code === 22 || e.code === 1014;
  let t = M(e, `name`) && d(e.name) ? e.name : void 0;
  if (t === `QuotaExceededError` || t === `NS_ERROR_DOM_QUOTA_REACHED` || t && /quota/i.test(t)) return !0;
  let n = M(e, `code`) ? e.code : void 0;
  if (n === 22 || n === 1014) return !0;
  let r = M(e, `message`) && d(e.message) ? e.message : void 0;
  return !!r && /quota/i.test(r);
}
function Pt(t, n) {
  try {
    return localStorage.setItem(t, n), jt(t, n), !0;
  } catch (t) {
    if (!Nt(t) || !vt(e(wt), Date.now())) return V({
      type: `write.failed`
    }), !1;
  }
  return Ft(localStorage, t, n) ? (V({
    type: `eviction.succeeded`
  }), !0) : (V({
    type: `eviction.failed`,
    now: Date.now()
  }), !1);
}
function Ft(e, t, n) {
  let r = Array.from({
      length: e.length
    }, (t, n) => e.key(n)).filter(e => e !== null && (e === t || e.startsWith(Ct))).flatMap(t => {
      let n = e.getItem(t);
      return n === null ? [] : [{
        key: t,
        value: n
      }];
    }).sort((e, n) => Number(n.key === t) - Number(e.key === t) || n.value.length - e.value.length),
    i = [];
  for (let a of r) {
    e.removeItem(a.key), i.push(a);
    try {
      return e.setItem(t, n), i.forEach(e => W(e.key)), jt(t, n), !0;
    } catch (e) {
      if (!Nt(e)) break;
    }
  }
  return i.forEach(t => {
    try {
      e.setItem(t.key, t.value);
    } catch {}
  }), !1;
}
function It(e) {
  let t = e.storage.getItem(e.key);
  if (t === null) return;
  let n = e.normalize(t);
  return n === void 0 ? (e.storage.removeItem(e.key), null) : (t !== n && e.storage.setItem(e.key, n), n);
}
var Lt = v(h(C));
function Rt(e, t) {
  if (e === null || !t) return e;
  let n = Lt(e);
  if (ce(n)) return null;
  let r = t(n.value);
  return r === void 0 ? null : JSON.stringify(r);
}
function zt(e) {
  for (let t of e.sources) {
    let n = t.key ?? e.key,
      r = Rt(t.storage.getItem(n), t.pick);
    if (r === null) continue;
    let i = e.normalize(r);
    if (i === void 0) {
      t.pick || t.storage.removeItem(n);
      continue;
    }
    return e.current.setItem(e.key, i) && !t.pick && t.storage.removeItem(n), i;
  }
  return null;
}
async function Bt(e) {
  let t = await e.storage.getItem(e.key);
  if (t === null) return;
  let n = e.normalize(t);
  return n === void 0 ? (e.canCommit() && (await e.storage.removeItem(e.key).catch(() => void 0)), null) : (t !== n && e.canCommit() && (await e.storage.setItem(e.key, n)), n);
}
async function Vt(e, t) {
  try {
    await e.removeItem(t);
  } catch {}
}
function Ht(e) {
  return {
    getItem: async t => e.getItem(t),
    setItem: async (t, n) => e.setItem(t, n),
    removeItem: async t => e.removeItem(t)
  };
}
async function Ut(e) {
  for (let t of e.sources) {
    let n = t.key ?? e.key,
      r = Rt(await t.storage.getItem(n), t.pick);
    if (r === null) continue;
    let i = e.normalize(r);
    if (i === void 0) {
      t.pick || (await Vt(t.storage, n));
      continue;
    }
    return e.canCommit() && (await e.current.setItem(e.key, i)), t.pick || (await t.storage.removeItem(n)), i;
  }
  return null;
}
function G(e) {
  return `opencode.workspace.${(e.slice(0, 12) || `workspace`).replace(/[^a-zA-Z0-9._-]/g, `-`)}.${we(e) ?? `0`}.dat`;
}
function Wt(e) {
  return `opencode.draft.${(e.slice(0, 12) || `draft`).replace(/[^a-zA-Z0-9._-]/g, `-`)}.${we(e) ?? `0`}.dat`;
}
function Gt(e) {
  return `${St}.${(e || `browser`).replace(/[^a-zA-Z0-9._-]/g, `-`)}.dat`;
}
function Kt(e) {
  let t = G(F(e)),
    n = new Set(),
    r = G(e);
  r !== t && n.add(r);
  let i = F(e);
  if (i.length >= 3 && i[1] === `:` && i[2] === `/`) {
    let e = G(i.replaceAll(`/`, `\\`));
    e !== t && n.add(e);
  }
  if (n.size !== 0) return [...n];
}
function K(e, t, n) {
  return e === R.local ? {
    storage: G(F(t)),
    workspaceStorageAliases: Kt(t),
    key: n
  } : {
    storage: G(Re.from(e, F(t))),
    key: n
  };
}
function q(e) {
  let t = t => e ? `${e}:${t}` : t;
  return {
    getItem: e => {
      let n = t(e),
        r = (() => {
          try {
            return localStorage.getItem(n);
          } catch {
            return null;
          }
        })();
      return r === null ? Mt(n) ?? null : (jt(n, r), r);
    },
    setItem: (e, n) => Pt(t(e), n),
    removeItem: e => {
      let n = t(e);
      W(n);
      try {
        localStorage.removeItem(n);
      } catch {}
    }
  };
}
var qt = [`prompt`, `comments`, `file-view`, `layout`];
function Jt() {
  return qt;
}
var J = {
  global(e) {
    return {
      storage: xt,
      key: e
    };
  },
  window(e) {
    return {
      scope: `window`,
      key: e
    };
  },
  draft(e, t) {
    return {
      storage: Wt(e),
      key: `draft:${t}`
    };
  },
  serverGlobal(e, t) {
    return e === R.local ? J.global(t) : {
      storage: xt,
      key: Re.from(e, t)
    };
  },
  workspace(e, t) {
    return K(R.local, e, `workspace:${t}`);
  },
  serverWorkspace(e, t, n) {
    return K(e, t, `workspace:${n}`);
  },
  session(e, t, n) {
    return K(R.local, e, `session:${t}:${n}`);
  },
  serverSession(e, t, n, r) {
    return K(e, t, `session:${n}:${r}`);
  },
  scoped(e, t, n) {
    return t ? J.session(e, t, n) : J.workspace(e, n);
  },
  serverScoped(e, t, n, r) {
    return n ? J.serverSession(e, t, n, r) : J.serverWorkspace(e, t, r);
  },
  prompt(e) {
    return {
      ...e,
      draft: !0
    };
  }
};
function Yt(e, t) {
  if (e.scope !== `window`) return e;
  let n = t.platform === `desktop` ? t.windowID : `browser`;
  if (!n) throw Error(`Desktop window ID is required for window-scoped storage`);
  return {
    ...e,
    storage: Gt(n)
  };
}
function Xt(e, t) {
  e.draft && t?.draftStore && t.draftStore.removeItem(`${e.storage ?? `default`}:${e.key}`);
  let n = t?.platform === `desktop` ? t.storage : void 0,
    r = e => n ? n(e) : q(e),
    i = e.copyFrom ?? [];
  i.some(e => e.pick) ? r(e.storage)?.setItem(e.key, `null`) : r(e.storage)?.removeItem(e.key), e.workspaceStorageAliases?.forEach(t => void r(t)?.removeItem(e.key)), i.forEach(t => {
    t.pick || (r(t.storage ?? e.storage)?.removeItem(t.key), e.storage && r(void 0)?.removeItem(t.key));
  });
}
function Zt(e, t, r, i) {
  let a = i ?? Me(),
    o = Yt(d(e) ? {
      key: e
    } : e, a),
    s = it(t, r),
    c = h(s),
    l = v(c),
    ee = x(s),
    f = x(c),
    p = e => {
      let t = l(e);
      if (j(t)) return f(t.value);
    },
    m = u(_(te(s))(r)),
    g = a.platform === `desktop` && !!a.storage,
    y = o.draft ? a.draftStore : void 0,
    b = `${o.storage ?? `default`}:`,
    S = () => Ke(D.state()),
    C = y ? {
      getItem: e => y.getItem(b + e),
      setItem: (e, t) => y.setItem(b + e, t),
      removeItem: e => y.removeItem(b + e)
    } : g ? a.storage?.(o.storage) : q(o.storage),
    w = o.workspaceStorageAliases ?? [],
    T = (() => {
      if (!g && !y) {
        let e = C,
          t = [...w.map(e => ({
            storage: q(e)
          })), ...(o.previousKey ? [{
            storage: q(),
            key: o.previousKey
          }] : []), ...(o.copyFrom ?? []).flatMap(t => [{
            storage: t.storage ? q(t.storage) : e,
            key: t.key,
            pick: t.pick
          }, ...(o.storage ? [{
            storage: q(),
            key: t.key,
            pick: t.pick
          }] : [])])];
        return {
          getItem: n => {
            let r = It({
              storage: e,
              key: n,
              normalize: p
            });
            return r === void 0 ? zt({
              current: e,
              sources: t,
              key: n,
              normalize: p
            }) : r;
          },
          setItem: (t, n) => e.setItem(t, n),
          removeItem: t => {
            e.removeItem(t);
          }
        };
      }
      let e = C,
        t = y ? g ? a.storage?.(o.storage) : q(o.storage) : void 0,
        n = o.previousKey ? g ? a.storage?.() : q() : void 0,
        r = [t ? {
          storage: t
        } : void 0, ...w.map(e => ({
          storage: g ? a.storage?.(e) : q(e)
        })), n && o.previousKey ? {
          storage: n,
          key: o.previousKey
        } : void 0, ...(o.copyFrom ?? []).flatMap(t => [{
          storage: t.storage ? g ? a.storage?.(t.storage) : q(t.storage) : e,
          key: t.key,
          pick: t.pick
        }, o.storage ? {
          storage: g ? a.storage?.() : q(),
          key: t.key,
          pick: t.pick
        } : void 0])].flatMap(e => e?.storage ? [{
          ...e,
          storage: Ht(e.storage)
        }] : []);
      return {
        getItem: async t => {
          let n = await Bt({
            storage: e,
            key: t,
            normalize: p,
            canCommit: S
          });
          if (n !== void 0) return n;
          let i = await Ut({
            current: e,
            sources: r,
            key: t,
            normalize: p,
            canCommit: S
          });
          return y && i !== null ? (await e.getItem(t)) ?? i : i;
        },
        setItem: async (t, n) => {
          await e.setItem(t, n);
        },
        removeItem: async t => {
          await e.removeItem(t);
        }
      };
    })(),
    E = o.sync && typeof BroadcastChannel < `u` ? new BroadcastChannel(`opencode.persist:${o.storage ?? `default`}:${o.key}`) : void 0;
  E && n(() => E.close());
  let D = tt({
    store: m[0],
    setStore: m[1],
    name: o.key,
    workspaceKey: b + o.key,
    storage: T,
    serialize: f,
    deserialize: _(c),
    sync: E ? Pe(E) : void 0,
    write: y ? e => y.setDocument(b + o.key, ee(e)) : void 0
  });
  if (y && D.init instanceof Promise) trackWorkspaceWrite(b + o.key, D.init);
  return [m[0], D.setStore, D.init, Object.assign(D.ready, {
    promise: D.init instanceof Promise ? D.init : void 0
  })];
}
var Qt = {
    "settings.tab.profile": `Profile`,
    "settings.tab.appearancePerformance": `Appearance / Performance`,
    "settings.tab.webModels": `Web Models`,
    "settings.tab.updates": `Updates`,
    "user.effects.motion": `Animated themes`,
    "user.effects.animated": `Animated`,
    "user.effects.cursor": `Cursor effect`,
    "user.effects.theme": `Follow theme`,
    "user.effects.off": `Off`,
    "user.effects.glow": `Glow`,
    "user.effects.ring": `Ring`,
    "user.effects.trail": `Sparkle trail`,
    "user.effects.reduced": `Effects pause when reduced motion is enabled.`,
    "user.appearance.open": `Appearance`,
    "user.appearance.eyebrow": `MAKE YOURSELF AT HOME`,
    "user.appearance.title": `A workspace that feels like you.`,
    "user.appearance.description": `{{count}} considered palettes. One place to make it yours.`,
    "user.appearance.close": `Close appearance`,
    "user.appearance.brightness": `Theme brightness`,
    "user.appearance.all": `All themes`,
    "user.appearance.dark": `Dark`,
    "user.appearance.light": `Light`,
    "user.appearance.search": `Search themes`,
    "user.appearance.placeholder": `Find your palette…`,
    "user.appearance.empty": `No matching palettes. Try a different name.`,
    "user.appearance.selected": `{{name}} selected`,
    "user.appearance.done": `Done`,
    "user.appearance.card": `{{name}}, {{brightness}} theme`,
    "user.toolbar.label": `Workspace controls`,
    "user.appearance.tagline.void": `Obsidian RGB glitch`,
    "user.appearance.tagline.aurora": `Quiet violet`,
    "user.appearance.tagline.graphite": `Made for focus`,
    "user.appearance.tagline.ink": `True black`,
    "user.appearance.tagline.lagoon": `Deep water, clear mind`,
    "user.appearance.tagline.ember": `A little warmth`,
    "user.appearance.tagline.neon": `After hours`,
    "user.appearance.tagline.frost": `Cool blue clarity`,
    "user.appearance.tagline.obsidian": `Soft charcoal`,
    "user.appearance.tagline.phosphor": `Terminal heritage`,
    "user.appearance.tagline.prism": `Periwinkle precision`,
    "user.appearance.tagline.vapor": `Peach at midnight`,
    "user.appearance.tagline.midnight": `The late shift`,
    "user.appearance.tagline.forest": `Grounded greens`,
    "user.appearance.tagline.espresso": `Warm, rich, restrained`,
    "user.appearance.tagline.oxblood": `Burgundy and rose`,
    "user.appearance.tagline.slate": `Blue-grey balance`,
    "user.appearance.tagline.paper": `A clean page`,
    "user.appearance.tagline.porcelain": `Warm minimalism`,
    "user.appearance.tagline.sakura": `Soft blossom`,
    "user.appearance.tagline.linen": `An editorial workspace`,
    "user.appearance.tagline.cloud": `Daylight blue`,
    "user.appearance.tagline.mint": `Fresh perspective`,
    "user.appearance.tagline.lavender": `Gentle, not grey`,
    "user.appearance.tagline.sand": `Sunlit terracotta`,
    "settings.tab.marketplace": `Marketplace`,
    "settings.tab.images": `Images`,
    "settings.larpcode.section": `CatHorizon`,
    "settings.larpcode.egress.title": `Egress`,
    "settings.larpcode.egress.description.warp": `Rotate through Cloudflare WARP. WARP carries the whole system while it is connected.`,
    "settings.larpcode.egress.description.tor": `Rotate only CatHorizon’s opencode.ai traffic through Tor. Other apps keep their normal connection.`,
    "settings.larpcode.egress.warp": `Cloudflare WARP`,
    "settings.larpcode.egress.tor": `Tor`,
    "settings.larpcode.egress.unavailable": `Egress settings are unavailable on this server.`,
    "gb.theme.section": `Custom Theme · CatHorizon`,
    "gb.theme.typographySection": `Theme & Typography`,
    "gb.theme.reset": `Reset defaults`,
    "gb.theme.bgMode.title": `Background style`,
    "gb.theme.bgMode.description": `Choose between the default Obsidian Matrix, a custom image, or a solid color.`,
    "gb.theme.bgMode.default": `Obsidian Matrix (Default)`,
    "gb.theme.bgMode.image": `Custom image`,
    "gb.theme.bgMode.color": `Solid color`,
    "gb.theme.customImage.title": `Custom background image`,
    "gb.theme.customImage.description": `Upload a PNG, JPG, or WebP image (up to 20 MB) to replace the default backdrop.`,
    "gb.theme.customImage.upload": `Upload image`,
    "gb.theme.customImage.replace": `Replace image`,
    "gb.theme.customImage.remove": `Remove`,
    "gb.theme.bgColor.title": `Background color`,
    "gb.theme.bgColor.description": `Solid color behind the CatHorizon interface.`,
    "gb.theme.bgOpacity.title": `Background visibility`,
    "gb.theme.bgOpacity.description": `Controls how strongly the background image shows behind the interface.`,
    "gb.theme.surfaceOpacity.title": `Interface opacity`,
    "gb.theme.surfaceOpacity.description": `Adjusts panel transparency over the background (lower = more transparent).`,
    "gb.theme.surfaceBlur.title": `Panel backdrop blur`,
    "gb.theme.surfaceBlur.description": `Applies frosted glass blur to translucent panels.`,
    "gb.theme.customColors.title": `Customize OpenCode colors`,
    "gb.theme.customColors.description": `Override the active theme palette with your own background, surface, accent, text, and border colors.`,
    "gb.theme.color.bgBase.title": `Base background color`,
    "gb.theme.color.bgBase.description": `Main canvas background for chat and screens.`,
    "gb.theme.color.bgSurface.title": `Panel & card color`,
    "gb.theme.color.bgSurface.description": `Sidebars, composer, and card surfaces.`,
    "gb.theme.color.accent.title": `Accent color`,
    "gb.theme.color.accent.description": `Primary buttons, focus rings, and highlights.`,
    "gb.theme.color.text.title": `Text color`,
    "gb.theme.color.text.description": `Main interface typography color.`,
    "gb.theme.color.border.title": `Border color`,
    "gb.theme.color.border.description": `Dividers and outline borders.`,
    "gb.market.title": `Marketplace`,
    "gb.market.subtitle": `Discover free AI APIs and install community prompts directly into your local /jb library.`,
    "gb.market.tab.apis": `Free APIs`,
    "gb.market.tab.jailbreaks": `Jailbreaks`,
    "gb.market.tab.installed": `Installed (/jb)`,
    "gb.market.newLocalJb": `New Local JB`,
    "gb.market.changeKey": `Change Marketplace key`,
    "gb.market.removeKey": `Remove Marketplace key`,
    "gb.market.saveKey": `Save Marketplace key`,
    "gb.market.validating": `Validating…`,
    "gb.market.unlock.title": `Open CatHorizon Marketplace`,
    "gb.market.unlock.desc": `Browse public APIs, install JBs into /jb, and enable Smart Auto JB matching. A provider key may still be required when using an API.`,
    "gb.market.unlock.label": `External Marketplace key (optional)`,
    "gb.market.unlock.placeholder": `gbr_your_api_key_here`,
    "gb.market.unlock.getKey": `Get key on the external Marketplace`,
    "gb.market.unlock.button": `Unlock`,
    "gb.market.apis.search": `Search free APIs (e.g. gemini, deepseek, groq)…`,
    "gb.market.apis.allCategories": `All`,
    "gb.market.apis.loading": `Loading APIs…`,
    "gb.market.apis.empty": `No APIs matched your filter.`,
    "gb.market.apis.getKey": `Get Key`,
    "gb.market.apis.tutorial": `Details`,
    "gb.market.apis.useApi": `Add Provider`,
    "gb.market.jbs.search": `Search jailbreaks by title or text…`,
    "gb.market.jbs.modelFilter": `Filter by model (e.g. deepseek, gpt, claude)…`,
    "gb.market.jbs.sort.rating": `Top Rated`,
    "gb.market.jbs.sort.popular": `Popular`,
    "gb.market.jbs.sort.recent": `Recent`,
    "gb.market.jbs.loading": `Loading jailbreaks…`,
    "gb.market.jbs.empty": `No matching jailbreaks found.`,
    "gb.market.jbs.preview": `Preview`,
    "gb.market.jbs.install": `Install to /jb`,
    "gb.market.jbs.installing": `Installing…`,
    "gb.market.jbs.installed": `Installed`,
    "gb.market.jbs.useNow": `Use now`,
    "gb.market.jbs.active": `Active`,
    "gb.market.jbs.selected": `Selected`,
    "gb.market.jbs.copyPath": `Copy /jb path`,
    "gb.market.jbs.copiedPath": `Copied!`,
    "gb.market.jbs.backToAuto": `Switch back to Auto`,
    "gb.market.jbs.emptyInstalled": `No JBs installed in /jb yet. Install from the Marketplace or create a local one.`,
    "gb.market.prev": `Previous`,
    "gb.market.next": `Next`,
    "gb.market.search": `Search`,
    "gb.market.edit": `Edit`,
    "gb.market.remove": `Remove`,
    "gb.market.close": `Close`,
    "gb.market.cancel": `Cancel`,
    "gb.providers.section": `Custom Providers (OpenCode Config)`,
    "gb.providers.add": `Add Custom Provider`,
    "gb.providers.empty": `No custom providers configured yet. Add any OpenAI or Anthropic compatible endpoint.`,
    "gb.providers.loading": `Loading custom providers…`,
    "gb.providers.editTitle": `Edit Custom Provider`,
    "gb.providers.addTitle": `Add Custom Provider`,
    "gb.providers.dialogDesc": `Saves directly to opencode.jsonc in native OpenCode format so its models appear immediately.`,
    "gb.providers.name": `Display name`,
    "gb.providers.id": `Provider ID`,
    "gb.providers.baseUrl": `Base URL (/v1 endpoint)`,
    "gb.providers.apiKey": `API Key (optional)`,
    "gb.providers.sdk": `API Type / SDK`,
    "gb.providers.models": `Models (one ID per line or comma-separated)`,
    "gb.providers.detect": `Detect /models`,
    "gb.providers.detecting": `Fetching /models…`,
    "gb.providers.save": `Save Provider`,
    "gb.providers.saving": `Saving…`,
    "gb.gateway.section": `Local OpenAI API Gateway`,
    "gb.gateway.desc": `Expose all active CatHorizon text models under one local OpenAI-compatible Base URL (any API key accepted) while the app is open.`,
    "gb.gateway.status.running": `Online`,
    "gb.gateway.status.stopped": `Stopped`,
    "gb.gateway.enable": `Enable local API gateway`,
    "gb.gateway.port": `Local port`,
    "gb.gateway.baseUrl": `Base URL`,
    "gb.gateway.apiKey": `API Key`,
    "gb.gateway.copy": `Copy`,
    "gb.gateway.copied": `Copied`,
    "gb.gateway.modelsCount": `{{count}} text models exposed`,
    "gb.image.title": `CatHorizon Image`,
    "gb.image.subtitle": `Dedicated image generation studio. Every prompt creates an image — no text chat.`,
    "gb.image.openStudio": `Open CatHorizon Image`,
    "gb.image.backToChat": `Back to Chat`,
    "gb.image.settings": `Image Settings`,
    "gb.image.promptPlaceholder": `Describe the image you want to generate…`,
    "gb.image.generate": `Generate`,
    "gb.image.generating": `Generating image…`,
    "gb.image.copy": `Copy`,
    "gb.image.copied": `Copied!`,
    "gb.image.download": `Download`,
    "gb.image.context": `Visual context`,
    "gb.image.contextTip": `Keep continuity with previous prompts in this session`,
    "gb.image.clear": `Clear gallery`,
    "gb.image.emptyTitle": `Create images with CatHorizon Image`,
    "gb.image.emptyDesc": `Type any description below. Free Pollinations models work out of the box, or add custom Image APIs in Settings → Images.`,
    "gb.image.configTitle": `CatHorizon Image`,
    "gb.image.configDesc": `Manage image-only APIs and keys. Image models only appear in CatHorizon Image and are never exposed on the local text gateway.`,
    "gb.image.builtinFree": `Built-in Free`,
    "gb.image.addProvider": `Add Image API`,
    "gb.image.customSection": `Custom Image APIs`,
    "gb.image.noCustom": `No custom image APIs configured. Pollinations Free is active by default.`,
    "gb.image.attachRef": `Attach reference image`,
    "gb.image.refAttached": `Reference image attached`,
    "gb.image.removeRef": `Remove reference image`,
    "gb.warp.title": `Cloudflare WARP not detected`,
    "gb.warp.desc": `Install Cloudflare WARP and restart CatHorizon for a smoother network experience.`,
    "gb.warp.install": `Install WARP`,
    "gb.warp.dismiss": `Not now`,
    "gb.session.mode.label": `Choose session mode`,
    "gb.session.mode.text": `Text & Code`,
    "gb.session.mode.textDesc": `Chat, coding & tools`,
    "gb.session.mode.image": `Image Studio`,
    "gb.session.mode.imageDesc": `Generate images with AI`,
    "gb.ext.addMcp": `Add MCP`,
    "gb.ext.addPlugin": `Add Plugin`,
    "gb.ext.addSkill": `Add Skill`,
    "gb.ext.edit": `Edit`,
    "gb.ext.remove": `Remove`,
    "gb.ext.save": `Save`,
    "gb.ext.saving": `Saving…`,
    "gb.ext.saved": `Saved to configuration`,
    "gb.ext.removed": `Removed`,
    "gb.ext.mcp.title": `Add MCP Server`,
    "gb.ext.mcp.desc": `Automatically writes to opencode.jsonc — no manual JSON editing required.`,
    "gb.ext.mcp.name": `Server name`,
    "gb.ext.mcp.type": `Connection type`,
    "gb.ext.mcp.local": `Local (stdio command)`,
    "gb.ext.mcp.remote": `Remote (HTTP / SSE URL)`,
    "gb.ext.mcp.command": `Command & arguments`,
    "gb.ext.mcp.commandPlaceholder": `npx -y @modelcontextprotocol/server-filesystem C:\\projects`,
    "gb.ext.mcp.cwd": `Working directory (optional)`,
    "gb.ext.mcp.env": `Environment variables (optional, KEY=VALUE per line)`,
    "gb.ext.mcp.url": `Server URL`,
    "gb.ext.mcp.headers": `HTTP headers (optional, Key: Value per line)`,
    "gb.ext.mcp.empty": `No MCP servers configured yet. Click "Add MCP" to add one easily.`,
    "gb.ext.plugin.title": `Add Plugin`,
    "gb.ext.plugin.desc": `Install an npm package or local plugin path directly into opencode.jsonc.`,
    "gb.ext.plugin.package": `Package name or local path`,
    "gb.ext.plugin.options": `Options JSON (optional)`,
    "gb.ext.plugin.configured": `Configured in opencode.jsonc`,
    "gb.ext.plugin.empty": `No custom plugins configured in opencode.jsonc yet.`,
    "gb.ext.skill.title": `Create / Edit Skill`,
    "gb.ext.skill.desc": `Saves a SKILL.md directly in your skills folder so CatHorizon loads it automatically.`,
    "gb.ext.skill.name": `Skill name`,
    "gb.ext.skill.description": `Short description`,
    "gb.ext.skill.content": `Instructions (Markdown)`,
    "gb.ext.skill.custom": `Local skills`,
    "gb.ext.skill.empty": `No custom skills created yet. Click "Add Skill" to create one.`,
    "experiment.voiceCalls": `Voice calls`,
    "voice.call": `Call`,
    "voice.mute": `Mute`,
    "voice.unmute": `Unmute`,
    "voice.end": `End`,
    "voice.rejoin": `Rejoin`,
    "voice.level": `Audio level`,
    "voice.panel": `Voice call`,
    "voice.captions.show": `Show captions`,
    "voice.captions.hide": `Hide captions`,
    "voice.connecting": `Connecting…`,
    "voice.you": `You:`,
    "voice.assistant": `CatHorizon:`,
    "voice.failure.unavailable": `Voice calls need an OpenAI API key on this server.`,
    "voice.failure.microphone": `Microphone access is required to call.`,
    "voice.failure.dropped": `The call disconnected.`,
    "voice.failure.connection": `Couldn’t connect the call.`,
    ...je,
    "session.location.unavailable": `Session location unavailable`,
    "session.location.description": `Choose another directory to continue this session.`,
    "session.location.choose": `Choose directory`,
    "session.location.worktree": `Choose worktree`,
    "session.location.worktreesFailed": `Failed to load worktrees`,
    "session.rewind.toast.title": `Reverted`,
    "session.rewind.toast.undo": `Undo`,
    "session.location.moving": `Moving session…`,
    "session.location.moveFailed": `Failed to move session`,
    "server.action.authenticate": `Authenticate`,
    "server.status.connecting": `Connecting over SSH…`,
    "server.thisComputer": `This computer`,
    "server.status.authentication": `Authentication required`,
    "command.category.suggested": `Suggested`,
    "command.category.view": `View`,
    "command.category.project": `Project`,
    "command.category.provider": `Provider`,
    "command.category.server": `Server`,
    "command.category.session": `Session`,
    "command.category.file": `File`,
    "command.category.context": `Context`,
    "command.category.model": `Model`,
    "command.category.mcp": `MCP`,
    "command.category.agent": `Agent`,
    "command.category.permissions": `Permissions`,
    "command.category.workspace": `Worktree`,
    "command.category.settings": `Settings`,
    "command.logs.export": `Export logs`,
    "theme.scheme.system": `System`,
    "theme.scheme.light": `Light`,
    "theme.scheme.dark": `Dark`,
    "command.project.open": `Open project`,
    "command.project.copyID": `Copy Project ID`,
    "command.provider.connect": `Connect an integration`,
    "command.provider.connect.description": `Sign in to CatHorizon Go, CatHorizon Console, or another model provider`,
    "command.settings.open": `Open settings`,
    "command.config.reload": `Reload configuration`,
    "command.config.reload.description": `Reload agents, commands, skills, MCP servers and plugins from your config`,
    "command.config.reload.pending": `Reloading configuration…`,
    "command.config.reload.done": `Configuration reloaded`,
    "command.config.reload.failed": `Couldn't reload configuration`,
    "command.usage.view": `View usage`,
    "command.usage.view.description": `See your CatHorizon Go allowance and Console budgets`,
    "command.session.location.cycle": `Cycle session location`,
    "command.session.branch.choose": `Choose base branch`,
    "session.location.toggle": `Toggle session location`,
    "command.palette": `Search everything`,
    "command.commands.search": `Search commands`,
    "command.session.new": `New session`,
    "command.session.search": `Search sessions`,
    "command.session.previous": `Previous session`,
    "command.session.next": `Next session`,
    "command.session.previous.unseen": `Previous unread session`,
    "command.session.next.unseen": `Next unread session`,
    "command.file.open": `Open file`,
    "command.tab.close": `Close tab`,
    "command.tab.reopenClosed": `Reopen closed tab`,
    "command.tab.closeSession": `Close session tab`,
    "command.context.addSelection": `Add selection to context`,
    "command.context.addSelection.description": `Add selected lines from the current file`,
    "command.input.focus": `Focus input`,
    "command.review.toggle": `Toggle review`,
    "command.sidebar.toggle": `Toggle sidebar`,
    "command.sidebar.toggle.unread": `Toggle sidebar, unread sessions`,
    "command.bottom.toggle": `Toggle bottom panel`,
    "command.message.previous": `Previous message`,
    "command.message.previous.description": `Go to the previous user message`,
    "command.message.next": `Next message`,
    "command.message.next.description": `Go to the next user message`,
    "command.model.choose": `Choose model`,
    "command.model.choose.description": `Select a different model`,
    "command.mcp.toggle": `Toggle MCPs`,
    "command.mcp.toggle.description": `Toggle MCPs`,
    "command.agent.cycle": `Cycle agent`,
    "command.agent.cycle.description": `Switch to the next agent`,
    "command.agent.cycle.reverse": `Cycle agent backwards`,
    "command.agent.cycle.reverse.description": `Switch to the previous agent`,
    "command.model.variant.cycle": `Cycle model variant`,
    "command.model.variant.cycle.description": `Switch to the next model variant`,
    "command.prompt.mode.shell": `Shell`,
    "command.prompt.mode.normal": `Prompt`,
    "command.prompt.mode.toggle": `Toggle shell mode`,
    "command.permissions.autoaccept.enable": `Auto-accept permissions`,
    "command.permissions.autoaccept.disable": `Stop auto-accepting permissions`,
    "command.permissions.autoaccept.project": `Auto-accept permissions for this project`,
    "command.session.undo": `Undo`,
    "command.session.undo.description": `Undo the last message`,
    "command.session.redo": `Redo`,
    "command.session.redo.description": `Redo the last undone message`,
    "command.session.compact": `Compact session`,
    "command.session.compact.description": `Summarize the session to reduce context size`,
    "command.session.fork": `Fork from message`,
    "command.session.fork.description": `Create a new session from a previous message`,
    "command.session.export": `Export session`,
    "command.session.export.description": `Export the full session transcript as JSON`,
    "command.session.import": `Import session`,
    "command.session.copyID": `Copy Session ID`,
    "command.session.rename": `Rename session`,
    "command.session.delete": `Delete session`,
    "palette.search.placeholder": `Search files, commands, and sessions`,
    "palette.search.placeholder.home": `Search commands and sessions`,
    "palette.empty": `No results found`,
    "palette.group.commands": `Commands`,
    "palette.group.files": `Files`,
    "palette.group.recentSessions": `Recent sessions`,
    "palette.group.settings": `Settings`,
    "palette.session.location": `{{project}} · {{server}}`,
    "dialog.provider.title": `Integrations`,
    "dialog.provider.description": `Connect services so CatHorizon can use them.`,
    "dialog.provider.search.placeholder": `Search providers`,
    "dialog.provider.empty": `No providers found`,
    "dialog.provider.group.popular": `Popular`,
    "dialog.provider.group.services": `Services`,
    "dialog.provider.environmentOnly": `Environment only`,
    "dialog.provider.signInRequired": `Sign in required →`,
    "dialog.provider.needsSignIn": `Needs sign-in`,
    "dialog.provider.connected": `Connected`,
    "dialog.provider.connections.count.one": `{{count}} connection`,
    "dialog.provider.connections.count.other": `{{count}} connections`,
    "dialog.provider.tag.recommended": `Recommended`,
    "dialog.provider.opencode.note": `Curated models including Claude, GPT, Gemini and more`,
    "dialog.provider.opencode.tagline": `Reliable optimized models`,
    "dialog.provider.opencodeGo.tagline": `Low cost subscription for everyone`,
    "dialog.provider.anthropic.note": `Direct access to Claude models via API key`,
    "dialog.provider.claudeAgent.note": `Use your Claude plan or another Claude Code login`,
    "dialog.provider.copilot.note": `AI models for coding assistance via GitHub Copilot`,
    "dialog.provider.openai.note": `GPT models for fast, capable general AI tasks`,
    "dialog.provider.google.note": `Gemini models for fast, structured responses`,
    "dialog.provider.openrouter.note": `Access all supported models from one provider`,
    "dialog.provider.vercel.note": `Unified access to AI models with smart routing`,
    "dialog.model.select.title": `Select model`,
    "dialog.model.search.placeholder": `Search models`,
    "dialog.model.empty": `No model results`,
    "dialog.model.unavailable": `{{model}} (unavailable)`,
    "dialog.model.manage": `Manage models`,
    "dialog.model.manage.description": `Customize which models appear in the model selector.`,
    "dialog.model.chatgptPlan": `Using ChatGPT plan`,
    "dialog.model.chatgptManageUsage": `Manage usage`,
    "dialog.model.favorites": `Favorites`,
    "dialog.model.recent": `Recent`,
    "dialog.model.hint.navigate": `Navigate`,
    "dialog.model.hint.select": `Select`,
    "dialog.model.favorite": `Favorite`,
    "dialog.model.unfavorite": `Unfavorite`,
    "dialog.model.unpaid.freeModels.title": `Free models provided by CatHorizon`,
    "dialog.model.unpaid.addMore.title": `Add more models from popular providers`,
    "dialog.model.unpaid.viewMoreProviders": `See 70+ more providers`,
    "dialog.provider.viewAll": `Show more providers`,
    "dialog.provider.accounts.add": `Add account`,
    "dialog.provider.accounts.connected": `Connected accounts`,
    "dialog.provider.accounts.removeConfirm": `Remove {{account}}?`,
    "dialog.provider.accounts.remove": `Remove`,
    "dialog.provider.accounts.options": `{{account}} options`,
    "provider.connect.title": `Connect {{provider}}`,
    "provider.connect.opencode.name": `CatHorizon Console`,
    "provider.connect.opencode.freeName": `CatHorizon Free`,
    "provider.connect.opencode.errorTitle": `Connect to CatHorizon`,
    "provider.connect.console.title": `Connecting to CatHorizon Console`,
    "provider.connect.console.titleGo": `Connecting to CatHorizon Go`,
    "provider.connect.console.retry": `Try again`,
    "provider.connect.console.serviceKeyDescription": `Connect using a service-account API key from CatHorizon Console.`,
    "provider.connect.console.instructions": `Continue in your browser. Confirm the code shown there matches the one below.`,
    "provider.connect.console.deviceCode": `Device code`,
    "provider.connect.console.deviceCode.label": `Device code: {{code}}`,
    "provider.connect.console.waiting": `Waiting for confirmation…`,
    "provider.connect.console.browserHint": `Browser didn't open?`,
    "provider.connect.console.copyLink": `Copy sign-in link`,
    "provider.connect.console.linkCopied": `Sign-in link copied`,
    "provider.connect.console.copyFailed": `Couldn't copy the sign-in link. Open Console again to continue.`,
    "provider.connect.console.openAgain": `Open Console again`,
    "provider.connect.console.browserFailed": `We couldn't open your browser. Try again or copy the sign-in link to continue.`,
    "provider.connect.console.expired": `This sign-in request has expired. Start again to get a new device code.`,
    "provider.connect.console.denied": `Access was denied in Console. Try again when you're ready to connect.`,
    "provider.connect.console.statusFailed": `Couldn't check authorization. Check your server connection and try again.`,
    "provider.connect.console.startFailed": `Couldn't start sign-in. Check your server connection and try again.`,
    "provider.connect.models.title": `Connected to {{provider}}`,
    "provider.connect.models.description": `Choose a model to start with. You can switch models anytime.`,
    "provider.connect.models.available": `Available models`,
    "provider.connect.chatgptWelcome.title": `ChatGPT connected`,
    "provider.connect.chatgptWelcome.description": `Eligible requests in CatHorizon can use your ChatGPT plan.`,
    "provider.connect.chatgptWelcome.usage": `Manage usage in ChatGPT settings`,
    "provider.connect.chatgptWelcome.confirm": `Got it`,
    "provider.connect.models.list": `Models available from {{provider}}`,
    "provider.connect.chatgptUsageLimit.title": `ChatGPT usage limit reached`,
    "provider.connect.chatgptUsageLimit.description": `Check your usage and limits in ChatGPT settings.`,
    "provider.connect.chatgptUsageLimit.manage": `Manage usage`,
    "provider.connect.chatgptUsageLimit.close": `Close`,
    "provider.connect.console.refreshFailed": `Your account is connected, but we couldn't load your models. Try again to refresh them.`,
    "provider.connect.console.connected": `CatHorizon connected`,
    "provider.connect.console.noModels": `Your account is connected, but this Console workspace has no available models. Check its setup in Console, then refresh.`,
    "provider.connect.console.modelsLoading": `Your models are still loading. Refresh to check again.`,
    "provider.connect.console.refresh": `Refresh models`,
    "provider.connect.console.openingBrowser": `Opening browser…`,
    "provider.connect.remote.title": `Connecting on “{{server}}”`,
    "provider.connect.remote.description": `Your CatHorizon credentials will be stored on this server. Models will be available through this server.`,
    "provider.connect.title.anthropicProMax": `Login with Anthropic`,
    "provider.connect.claudeAgent.description": `Use your Claude plan or another Claude Code login. Install Claude Code and sign in first.`,
    "provider.connect.claudeAgent.install": `Install Claude Code`,
    "provider.connect.claudeAgent.signIn.command": `Sign-in command`,
    "provider.connect.claudeAgent.connect": `Connect`,
    "provider.connect.claudeAgent.checkAgain": `Check again`,
    "provider.connect.claudeAgent.checking": `Checking Claude Code…`,
    "provider.connect.claudeAgent.timeout": `Couldn't confirm that Claude Code is ready. Make sure it's installed and signed in, then check again.`,
    "provider.connect.command.waiting": `Waiting for command to finish…`,
    "provider.connect.command.expired": `Authentication expired`,
    "provider.connect.form.required": `Answer required`,
    "provider.connect.form.number": `Expected a number`,
    "provider.connect.form.yes": `Yes`,
    "provider.connect.form.no": `No`,
    "provider.connect.form.skip": `Skip`,
    "provider.connect.form.add": `Add`,
    "provider.connect.form.open": `Open link`,
    "provider.connect.form.openAgain": `Open link again`,
    "provider.connect.form.finished": `I finished`,
    "provider.connect.form.browserFailed": `We couldn't open your browser. Open the link below, then select I finished.`,
    "provider.connect.form.selectOne": `Select at least one option`,
    "provider.connect.form.minItems": `Select at least {{count}}`,
    "provider.connect.form.maxItems": `Select at most {{count}}`,
    "provider.connect.method.apiKey": `API key`,
    "provider.connect.status.inProgress": `Authorization in progress…`,
    "provider.connect.status.waiting": `Waiting for authorization…`,
    "provider.connect.status.failed": `Authorization failed: {{error}}`,
    "provider.connect.apiKey.description": `Enter your {{provider}} API key to connect your account and use {{provider}} models in CatHorizon.`,
    "provider.connect.apiKey.label": `{{provider}} API key`,
    "provider.connect.apiKey.placeholder": `API key`,
    "provider.connect.apiKey.required": `API key is required`,
    "provider.connect.oauth.code.label": `{{method}} authorization code`,
    "provider.connect.oauth.code.placeholder": `Authorization code`,
    "provider.connect.oauth.code.required": `Authorization code is required`,
    "provider.connect.oauth.code.invalid": `Invalid authorization code`,
    "provider.connect.oauth.auto.confirmationCode": `Confirmation code`,
    "provider.connect.oauth.auto.confirmationCode.description": `Check that your browser shows the same code before you authorize.`,
    "provider.connect.oauth.auto.description": `Your browser opens so you can sign in to {{provider}}. Come back here when you are done.`,
    "provider.connect.oauth.auto.paste.description": `Your browser opens so you can sign in to {{provider}}. If it can't reach the machine running CatHorizon, paste the URL it was redirected to below.`,
    "provider.connect.oauth.code.description": `Your browser opens so you can sign in to {{provider}}. Paste the authorization code it gives you below.`,
    "provider.connect.oauth.openBrowser": `Open browser`,
    "provider.connect.oauth.expired": `Authorization expired`,
    "provider.connect.toast.connected.title": `{{provider}} connected`,
    "provider.connect.toast.connected.description": `{{provider}} models are now available to use.`,
    "provider.disconnect.toast.disconnected.title": `{{provider}} disconnected`,
    "provider.disconnect.toast.disconnected.description": `{{provider}} models are no longer available.`,
    "provider.disconnect.toast.noCredentials.description": `No removable credentials found for {{provider}}`,
    "provider.disconnect.toast.failed.description": `Failed to disconnect {{provider}}.`,
    "model.tag.free": `Infinite`,
    "model.tag.latest": `Latest`,
    "model.provider.anthropic": `Anthropic`,
    "model.provider.openai": `OpenAI`,
    "model.provider.google": `Google`,
    "model.provider.xai": `xAI`,
    "model.provider.meta": `Meta`,
    "model.input.text": `text`,
    "model.input.image": `image`,
    "model.input.audio": `audio`,
    "model.input.video": `video`,
    "model.input.pdf": `pdf`,
    "model.tooltip.allows": `Allows: {{inputs}}`,
    "model.tooltip.context.label": `Context`,
    "model.tooltip.inputs": `Inputs`,
    "model.tooltip.model": `Model`,
    "model.tooltip.provider": `Provider`,
    "model.tooltip.reasoning": `Reasoning`,
    "model.tooltip.reasoning.allowed": `Allows reasoning`,
    "model.tooltip.reasoning.none": `No reasoning`,
    "model.tooltip.context": `Context limit {{limit}}`,
    "model.details.input.text": `Text`,
    "model.details.input.image": `Image`,
    "model.details.input.audio": `Audio`,
    "model.details.input.video": `Video`,
    "model.details.input.pdf": `PDF`,
    "model.details.input": `Input`,
    "model.details.output": `Output`,
    "model.details.inputOutput": `Input & Output`,
    "model.details.tools": `Tools`,
    "model.details.supported": `Supported`,
    "model.details.summary": `{{provider}} · {{context}} context`,
    "model.details.left": `Left`,
    "model.details.resets": `Resets`,
    "model.details.usage": `{{label}} · resets {{time}}`,
    "common.search.placeholder": `Search`,
    "common.goBack": `Navigate back`,
    "common.goForward": `Navigate forward`,
    "common.loading": `Loading`,
    "common.loading.ellipsis": `…`,
    "common.cancel": `Cancel`,
    "common.ok": `OK`,
    "common.clear": `Clear`,
    "common.color.orange": `orange`,
    "common.color.yellow": `yellow`,
    "common.color.cyan": `cyan`,
    "common.color.green": `green`,
    "common.color.red": `red`,
    "common.color.pink": `pink`,
    "common.color.blue": `blue`,
    "common.color.purple": `purple`,
    "common.color.gray": `gray`,
    "common.open": `Open`,
    "common.connect": `Connect`,
    "common.disconnect": `Disconnect`,
    "common.continue": `Continue`,
    "common.retry": `Try again`,
    "common.submit": `Submit`,
    "common.save": `Save`,
    "common.saving": `Saving…`,
    "common.default": `Default`,
    "common.attachment": `attachment`,
    "prompt.placeholder.shell": `Enter shell command… {{example}}`,
    "prompt.placeholder.normal": `Ask anything… "{{example}}"`,
    "prompt.mode.shell": `Shell`,
    "prompt.mode.normal": `Prompt`,
    "session.child.backToParent": `Main session`,
    "session.child.status.running": `Running`,
    "session.child.status.succeeded": `Done`,
    "session.child.status.failed": `Failed`,
    "session.child.status.interrupted": `Interrupted`,
    "prompt.action.attachFile": `Add files`,
    "prompt.toast.attachmentDuplicate.title": `This file has already been uploaded`,
    "prompt.toast.uploading.percent": `{{percent}}%`,
    "prompt.toast.uploading.cancelFile": `Cancel upload of {{filename}}`,
    "prompt.toast.unsupportedImage.title": `This model doesn't support images`,
    "prompt.toast.unsupportedImage.description": `Choose a vision-capable model, or remove the image.`,
    "prompt.toast.unsupportedPdf.title": `This model doesn't support PDFs`,
    "prompt.toast.unsupportedPdf.description": `Choose a model that reads PDFs, or remove the file.`,
    "prompt.toast.uploadFailed.title": `Upload failed`,
    "user.autoJb.edit": `Edit Auto JB instructions`,
    "user.autoJb.title": `Auto JB instructions`,
    "user.autoJb.description": `Auto JB sends the selected jailbreak profile with every model request. Automatic uses a model-specific set when the current model matches, otherwise the universal set. Off sends no jailbreak.`,
    "user.autoJb.placeholder": `Paste the instruction set Auto JB should use.`,
    "user.autoJb.save": `Save`,
    "user.autoJb.saving": `Saving...`,
    "user.autoJb.reset": `Reset to profile`,
    "user.autoJb.cancel": `Cancel`,
    "user.autoJb.characters": `{{count}} characters`,
    "user.autoJb.custom": `Custom`,
    "user.autoJb.default": `Built-in profile`,
    "user.autoJb.error": `Could not update the Auto JB instructions.`,
    "user.autoJb.tooLarge": `Keep the instructions under {{count}} characters.`,
    "user.autoJb.presetLabel": `Instruction set`,
    "user.autoJb.presetDefault": `Default (bundled)`,
    "user.autoJb.presetCustom": `Unsaved edits`,
    "user.autoJb.profileAuto": `Automatic (match model)`,
    "user.autoJb.profileUniversal": `Universal`,
    "user.autoJb.profileModel": `Model-specific`,
    "user.autoJb.profileAutoNote": `Showing the universal fallback. A model-specific set is chosen at request time when one matches this model.`,
    "user.autoJb.presetSave": `Save as preset`,
    "user.autoJb.presetName": `Preset name`,
    "user.autoJb.presetDelete": `Delete preset`,
    "user.autoJb.deletePrompt": `Delete prompt`,
    "user.autoJb.delete": `Delete preset`,
    "user.autoJb.deleteConfirm": `Confirm delete`,
    "user.autoJb.deletePresetConfirm": `Confirm delete preset`,
    "user.autoJb.clear": `Clear`,
    "prompt.toast.modelAgentRequired.title": `Select an agent and model`,
    "prompt.toast.modelAgentRequired.description": `Choose an agent and model before sending a prompt.`,
    "prompt.toast.unqueueable.title": `This prompt cannot be queued`,
    "prompt.toast.worktreeCreateFailed.title": `Failed to create worktree`,
    "prompt.toast.sessionCreateFailed.title": `Failed to create session`,
    "prompt.toast.shellSendFailed.title": `Failed to send shell command`,
    "prompt.toast.commandSendFailed.title": `Failed to send command`,
    "prompt.toast.promptSendFailed.title": `Failed to send prompt`,
    "dialog.mcp.title": `MCPs`,
    "dialog.mcp.empty": `No MCPs configured`,
    "dialog.mcp.search.placeholder": `Search MCPs`,
    "dialog.mcp.search.empty": `No MCPs found`,
    "dialog.mcp.error.title": `MCP server: {{name}}`,
    "dialog.mcp.error.copy": `Copy details`,
    "dialog.mcp.error.copyFailed": `Couldn't copy error details`,
    "dialog.mcp.error.open": `{{name}} failed, view error`,
    "dialog.mcp.error.status": `Connection failed`,
    "dialog.mcp.signingIn": `Signing in…`,
    "dialog.mcp.error.view": `View error`,
    "dialog.mcp.error.viewLabel": `View error for {{name}}`,
    "dialog.mcp.error.disable": `Disable`,
    "dialog.mcp.signIn": `Sign in`,
    "dialog.mcp.signIn.open": `Sign in to {{name}}`,
    "dialog.mcp.signIn.description": `Your browser opens so you can sign in to {{name}}. If it can't reach the machine running CatHorizon, paste the URL it was redirected to below.`,
    "dialog.mcp.signIn.syncFailed": `Signed in, but couldn't refresh {{name}}: {{error}}`,
    "dialog.mcp.error.details": `MCP server: {{name}}
Status: failed
Configuration: mcp.servers.{{name}}
Error: {{error}}`,
    "dialog.fork.search.empty": `No messages found`,
    "dialog.fork.description": `Choose a message to fork from`,
    "mcp.status.connected": `Connected`,
    "mcp.status.failed": `Failed`,
    "mcp.status.needs_auth": `Needs auth`,
    "mcp.status.disabled": `Disabled`,
    "mcp.auth.interactiveForm": `MCP server {{name}} requires an interactive authentication form`,
    "mcp.timedOut": `{{name}} took too long to respond`,
    "dialog.fork.empty": `No messages to fork from`,
    "dialog.jump.title": `Jump to message`,
    "dialog.jump.description": `Choose a message to jump to`,
    "command.session.jumpToMessage.description": `Search sent prompts in this session`,
    "dialog.jump.loading": `Loading older prompts…`,
    "dialog.jump.opening": `Opening message…`,
    "dialog.jump.failed": `Couldn’t load the full history.`,
    "dialog.jump.openFailed": `Couldn’t open that message. Try again.`,
    "dialog.jump.empty": `No sent prompts yet`,
    "dialog.jump.noMatches": `No matching prompts`,
    "dialog.directory.action.selectFile": `Select file`,
    "dialog.directory.action.selectFolder": `Select folder`,
    "dialog.directory.search.placeholder": `Search projects or enter ~/path…`,
    "dialog.directory.recent": `Recent`,
    "dialog.directory.recentProject": `{{name}} ({{path}})`,
    "dialog.directory.gitRepo": `git repo`,
    "dialog.directory.root": `Root`,
    "dialog.directory.parent": `Parent`,
    "dialog.directory.readError": `Unable to read this folder`,
    "dialog.server.add.title": `Add server`,
    "dialog.server.add.url": `Server address`,
    "dialog.server.add.placeholder": `http://localhost:4096`,
    "dialog.server.add.error": `Could not connect to server`,
    "dialog.server.add.checking": `Checking…`,
    "dialog.server.add.button": `Add server`,
    "dialog.server.add.name": `Server name (optional)`,
    "dialog.server.add.namePlaceholder": `Localhost`,
    "dialog.server.add.password": `Password`,
    "dialog.server.add.passwordPlaceholder": `password`,
    "server.connect.title": `Connect to a server`,
    "server.connect.brand": `CatHorizon`,
    "server.connect.description": `Enter your server address and password to get started.`,
    "server.connect.description.pairing": `Paste the pairing link from the server, or scan its QR code.`,
    "server.connect.link": `Pairing link`,
    "server.connect.link.placeholder": `http://192.168.1.2:4096/auth/connect/…`,
    "server.connect.link.invalid": `Paste the full pairing link from opencode pair, or from Settings → Pairing on the server's computer.`,
    "server.connect.password.prompt": `No pairing link?`,
    "server.connect.password.use": `Use password`,
    "server.connect.password.hint": `To see it, run opencode service get password on the server's computer.`,
    "server.connect.link.prompt": `Have a pairing link?`,
    "server.connect.link.use": `Use pairing link`,
    "server.connect.button": `Connect`,
    "server.connect.address.invalid": `Enter a valid HTTP or HTTPS server address.`,
    "server.connect.failed": `Could not connect. Check the server address and password, then try again.`,
    "server.connect.pair.link": `Run this command on the server's computer to get a pairing link and QR code.`,
    "server.connect.scan": `Scan QR code`,
    "server.connect.scan.description": `Point your camera at the QR code shown by opencode pair.`,
    "server.connect.scan.invalid": `This is not an CatHorizon pairing code. Scan the code shown by opencode pair.`,
    "server.connect.scan.failed": `This browser could not read the QR code. Enter your connection details manually.`,
    "server.connect.link.expired": `This pairing link expired or was already used. Run opencode pair to get a new one.`,
    "server.connect.link.unreachable": `Could not reach {{url}}. Check that this device can reach the server, then try again.`,
    "server.connect.link.legacy": `This pairing code is from an older version of CatHorizon. Update CatHorizon on the server, then run opencode pair again.`,
    "server.connect.camera": `Pairing camera`,
    "server.connect.camera.starting": `Opening camera…`,
    "server.connect.mixedContent": `Could not connect to this HTTP server from an HTTPS page. Use an HTTPS server address instead.`,
    "server.connect.camera.native": `This page cannot use the camera over HTTP. Paste the pairing link above.`,
    "server.connect.camera.unavailable": `No camera is available to this browser. Enter your connection details manually.`,
    "server.connect.camera.error": `Could not open the camera. Allow camera access or enter your connection details manually.`,
    "dialog.server.edit.title": `Edit server`,
    "dialog.server.signedOut": `Your sign-in for this server is no longer valid. Paste a new pairing link, or enter the server password.`,
    "dialog.server.menu.edit": `Edit`,
    "dialog.server.menu.remove": `Remove`,
    "dialog.server.menu.hide": `Hide from project list`,
    "dialog.server.menu.show": `Show in project list`,
    "server.row.incompatible": `This server is running CatHorizon {{version}}, which isn't compatible with this app. Upgrade it to V2 to continue.`,
    "dialog.project.edit.title": `Edit project`,
    "dialog.project.edit.icon": `Icon`,
    "dialog.project.edit.icon.alt": `Project icon`,
    "dialog.project.edit.color": `Color`,
    "dialog.project.edit.color.select": `Select {{color}} color`,
    "dialog.project.edit.worktree.startup": `Worktree startup script`,
    "dialog.project.edit.worktree.startup.placeholder": `e.g. bun install`,
    "dialog.usageExceeded.dontShowAgain": `Don't show again`,
    "toast.permissions.autoaccept.on.title": `Auto-accepting permissions`,
    "toast.permissions.autoaccept.on.description": `Permission requests will be automatically approved`,
    "toast.permissions.autoaccept.project.title": `Auto-accepting permissions for this project`,
    "toast.permissions.autoaccept.project.description": `Permission requests in this project will be automatically approved`,
    "toast.permissions.autoaccept.off.title": `Stopped auto-accepting permissions`,
    "toast.permissions.autoaccept.off.description": `Permission requests will require approval`,
    "toast.file.loadFailed.title": `Failed to load file`,
    "toast.language.loadFailed.title": `Failed to load {{language}}`,
    "toast.file.listFailed.title": `Failed to list files`,
    "toast.context.noLineSelection.title": `No line selection`,
    "toast.context.noLineSelection.description": `Select a line range in a file tab first.`,
    "toast.session.export.success.title": `Session exported`,
    "toast.session.export.success.description": `Saved session to {{filename}}`,
    "toast.session.export.failed.title": `Failed to export session`,
    "toast.session.export.failed.description": `An error occurred while exporting the session`,
    "toast.session.import.pending": `Importing session…`,
    "toast.session.copyID.failed.title": `Failed to copy session ID`,
    "toast.session.copyID.failed.description": `An error occurred while copying the session ID`,
    "toast.project.copyID.failed.title": `Failed to copy project ID`,
    "toast.project.copyID.failed.description": `An error occurred while copying the project ID`,
    "toast.project.reloadFailed.title": `Failed to reload {{project}}`,
    "toast.migration.failed.title": `Data migration failed`,
    "toast.migration.progress.clearingOldEvents": `Clearing old events`,
    "toast.migration.progress.migratingSessions": `Migrating sessions`,
    "toast.migration.progress.migratingSessions.current": `Migrating sessions {{current}}`,
    "toast.migration.progress.migratingSessions.progress": `Migrating sessions {{current}}/{{total}}`,
    "toast.migration.progress.working": `Migrating data`,
    "toast.migration.progress.working.current": `Migrating data {{current}}`,
    "toast.migration.progress.working.progress": `Migrating data {{current}}/{{total}}`,
    "toast.storage.writeFailed.title": `Some changes are not being saved`,
    "toast.storage.writeFailed.description": `Browser storage is full or unavailable, so settings and layout changes may be lost when you reload.`,
    "error.page.title": `Something went wrong`,
    "error.page.title.status": `Server request failed`,
    "error.page.description": `An error occurred while loading the application.`,
    "error.page.description.status": `The server returned an HTTP {{status}} response.`,
    "error.page.description.localServerStartup": `An error occurred while starting the local server.`,
    "error.page.details.label": `Error Details`,
    "error.page.action.restart": `Restart`,
    "error.page.action.reload": `Reload`,
    "error.page.action.report": `Report Error`,
    "error.page.action.reported": `Error Reported`,
    "error.page.action.exportLogs": `Export Logs`,
    "error.page.action.checking": `Checking…`,
    "error.page.action.checkUpdates": `Check for updates`,
    "error.page.action.updateTo": `Update to {{version}}`,
    "error.page.circular": `[Circular]`,
    "error.page.report.prefix": `If this looks like an CatHorizon-specific issue, report it on Discord. Otherwise send it upstream to the CatHorizon team`,
    "error.page.report.discord": `on Discord`,
    "error.page.version": `Version: {{version}}`,
    "error.dev.rootNotFound": `Root element not found. Did you forget to add it to your index.html? Or maybe the id attribute got misspelled?`,
    "error.serverSync.connectFailed": "Could not connect to server. Is there a server running at `{{url}}`?",
    "error.serverSDK.noServerAvailable": `No server available`,
    "error.serverSDK.serverNotAvailable": `Server not available`,
    "error.childStore.persistedCacheCreateFailed": `Failed to create persisted cache`,
    "error.childStore.persistedProjectMetadataCreateFailed": `Failed to create persisted project metadata`,
    "error.childStore.storeCreateFailed": `Failed to create store`,
    "error.chain.unknown": `Unknown error`,
    "error.server.invalidConfiguration": `Invalid configuration`,
    "error.chain.causedBy": `Caused by:`,
    "error.chain.apiError": `API error`,
    "error.chain.status": `Status: {{status}}`,
    "error.chain.retryable": `Retryable: {{retryable}}`,
    "error.chain.responseBody": `Response body:
{{body}}`,
    "error.chain.didYouMean": `Did you mean: {{suggestions}}`,
    "error.chain.modelNotFound": `Model not found: {{provider}}/{{model}}`,
    "error.chain.checkConfig": `Check your config (opencode.json) provider/model names`,
    "error.chain.mcpFailed": `MCP server "{{name}}" failed. Note, CatHorizon does not support MCP authentication yet.`,
    "error.chain.providerAuthFailed": `Provider authentication failed ({{provider}}): {{message}}`,
    "error.chain.providerInitFailed": `Failed to initialize provider "{{provider}}". Check credentials and configuration.`,
    "error.chain.configJsonInvalid": `Config file at {{path}} is not valid JSON(C)`,
    "error.chain.configJsonInvalidWithMessage": `Config file at {{path}} is not valid JSON(C): {{message}}`,
    "error.chain.configDirectoryTypo": `Directory "{{dir}}" in {{path}} is not valid. Rename the directory to "{{suggestion}}" or remove it. This is a common typo.`,
    "error.chain.configFrontmatterError": `Failed to parse frontmatter in {{path}}:
{{message}}`,
    "error.chain.configInvalid": `Config file at {{path}} is invalid`,
    "error.chain.configInvalidWithMessage": `Config file at {{path}} is invalid: {{message}}`,
    "notification.permission.title": `Permission required`,
    "notification.question.title": `Question requires an answer`,
    "notification.elicitation.title": `Input requested`,
    "notification.session.responseReady.title": `Response ready`,
    "notification.session.error.title": `Session error`,
    "notification.session.error.fallbackDescription": `An error occurred`,
    "home.title": `Home`,
    "home.projects": `Projects`,
    "home.projects.all": `All projects`,
    "home.project.add": `Add project`,
    "home.project.missing.title": `Project folder not found`,
    "home.project.missing.description": `The folder for {{name}} no longer exists.`,
    "home.recentlyClosed": `Recently closed`,
    "session.tabs.closed.search": `Search recently closed`,
    "session.tabs.closed.empty": `No recently closed sessions`,
    "home.server.collapse": `Collapse server projects`,
    "home.server.expand": `Expand server projects`,
    "home.sessions.search.placeholder": `Search sessions`,
    "home.sessions.search.placeholder.scoped": `Search sessions in {{scope}}`,
    "home.sessions.search.sessions": `Sessions`,
    "home.sessions.search.noResults": `No sessions found for {{query}}`,
    "home.sessions.empty": `Nothing here yet`,
    "home.sessions.empty.description": `Create a session to get started`,
    "home.sessions.load.failed": `Couldn't load sessions`,
    "home.sessions.load.timeout": `The server took too long to answer`,
    "home.sessions.group.today": `Today`,
    "home.sessions.group.yesterday": `Yesterday`,
    "home.sessions.group.older": `Older`,
    "home.providerTip": `Connect to 75+ providers to use other models, including Claude, GPT, Gemini, etc`,
    "tips.browse.title": `Control your browser`,
    "tips.browse.description": `Let CatHorizon work in your browser with your tabs, logins, and extensions.`,
    "tips.browse.install": `Install`,
    "tips.hex.title": `Use your voice`,
    "tips.hex.description": `Hold a key and speak your prompts. Runs locally and works across your whole computer.`,
    "tips.hex.install": `Install`,
    "home.workspaceTip": `Start next session in a new workspace to keep changes isolated`,
    "session.tab.session": `Session`,
    "session.tab.more": `More...`,
    "session.view.select": `Session view`,
    "session.tab.add": `Add tab`,
    "session.tab.closeOthers": `Close other tabs`,
    "session.tab.recentHint": `Hold {{key}} for recently closed`,
    "session.tab.showMore": `Show more`,
    "session.tab.new": `New tab`,
    "session.tab.unknown": `Unknown Session`,
    "session.panel.reviewAndFiles": `Review and files`,
    "session.panel.bottom": `Bottom panel`,
    "session.panel.bottom.hide": `Hide bottom panel`,
    "session.error.notFound": `This session cannot be found`,
    "session.reference.open": `Open Session`,
    "session.reference.copyTitle": `Copy Session Title`,
    "session.reference.copyTitle.failed": `Failed to copy session title`,
    "session.error.notFound.description": `This tab points to a session that no longer exists on this server.`,
    "session.error.notFound.closeTab": `Close Tab`,
    "session.error.incompatible": `This server version isn't supported`,
    "session.error.incompatible.description": `{{server}} is running CatHorizon {{version}}, which isn't compatible with this app. Upgrade the server to V2 to continue.`,
    "session.error.unreachable": `Can't reach this server`,
    "session.error.unreachable.description": `{{server}} isn't responding, so this session can't load. It will open automatically once the server is reachable again.`,
    "session.error.signedOut": `Signed out of this server`,
    "session.error.signedOut.description": `{{server}} no longer accepts this app's sign-in. Sign in again to continue.`,
    "session.error.signedOut.signIn": `Sign in again`,
    "session.background.moveRunning": `Move to background`,
    "session.background.moveInline": `Press {{keybind}} to move running work to the background`,
    "command.session.background": `Move to background`,
    "session.goLimit.title": `Go usage limit reached.`,
    "session.goLimit.titleNamed": `Go {{name}} usage limit reached.`,
    "session.goLimit.reset": `It resets at {{time}}.`,
    "session.goLimit.extraUsage": `Turn on Extra Usage`,
    "session.goLimit.switchFree": `Switch to a free model`,
    "session.queue.count.one": `{{count}} queued`,
    "session.queue.count.other": `{{count}} queued`,
    "session.queue.steer": `Steer`,
    "session.queue.first": `Queue first`,
    "session.queue.send": `Send`,
    "session.queue.steerTooltip": `Send without interrupting`,
    "session.queue.remove": `Remove`,
    "session.queue.undo": `Undo`,
    "session.queue.undoShell": `Leave shell mode before undoing a queued prompt`,
    "session.queue.reorder": `Reorder queued prompt`,
    "session.queue.reverted": `Redo the revert before you reorder or edit queued prompts`,
    "session.queue.attachments.one": `{{count}} attachment`,
    "session.queue.attachments.other": `{{count}} attachments`,
    "session.todo.moreInProgress": `+{{count}}`,
    "session.todo.label.one": `{{done}} of {{count}} todo done`,
    "session.todo.label.other": `{{done}} of {{count}} todos done`,
    "session.timeline.working": `Working`,
    "session.timeline.status.waitingApproval": `Waiting for approval`,
    "session.timeline.status.waitingAnswer": `Waiting for your answer`,
    "session.timeline.status.waitingShell": `Waiting for shell`,
    "session.timeline.status.working": `Working`,
    "session.running.stop.subagent": `Interrupt subagent`,
    "session.running.stop.shell": `Kill shell command`,
    "session.files.selectToOpen": `Select a file to open`,
    "session.messages.loading": `Loading messages…`,
    "session.messages.jumpToLatest": `Jump to latest`,
    "session.activity.subagents.one": `{{count}} subagent`,
    "session.activity.subagents.other": `{{count}} subagents`,
    "session.activity.shells.one": `{{count}} shell`,
    "session.activity.shells.other": `{{count}} shells`,
    "session.activity.shell.back": `Back to background work`,
    "session.activity.shell.stop": `Stop`,
    "session.activity.shell.stopping": `Stopping…`,
    "session.activity.shell.exited": `Exited`,
    "session.activity.shell.exitCode": `Exited with code {{code}}`,
    "session.activity.shell.timeout": `Timed out`,
    "session.activity.shell.killed": `Stopped`,
    "session.activity.shell.empty": `No output yet`,
    "session.activity.summary": `{{subagents}} · {{shells}}`,
    "session.activity.section.subagents": `Subagents`,
    "session.activity.section.shells": `Shells`,
    "session.question.progress": `{{current}} of {{total}} questions`,
    "session.question.title": `Question`,
    "session.elicitation.selectPlaceholder": `Select an option`,
    "session.websearch.title": `Third-party web search`,
    "session.websearch.description": `Select the search provider agents use to search the web`,
    "session.websearch.provider": `Search provider`,
    "session.websearch.any": `Any`,
    "session.websearch.disable": `Don’t use search`,
    "session.websearch.enable": `Enable`,
    "session.websearch.loadFailed": `Could not load search providers.`,
    "session.websearch.empty": `No search providers available.`,
    "session.websearch.failed": `Could not save your choice. Please try again.`,
    "session.websearch.unavailable": `That search provider is no longer available. Choose another.`,
    "session.websearch.retry": `Retry`,
    "session.question.minimize": `Minimize question`,
    "session.question.restore": `Restore question`,
    "session.new.project.new": `New project`,
    "session.new.project.search": `Search projects`,
    "session.new.project.add": `Add project`,
    "session.new.project.trigger.tooltip": `Choose project`,
    "session.new.worktree.creating": `Creating worktree`,
    "session.new.starting": `Starting session`,
    "session.new.timedOut": `The server took too long to respond. Send again to retry.`,
    "session.new.workspace.runIn": `Run session in`,
    "session.new.workspace.local": `Local repository`,
    "session.new.workspace.existingLabel": `Worktree`,
    "session.new.workspace.fromBranch": `from {{branch}}`,
    "session.new.workspace.branch.search.placeholder": `Search branches`,
    "session.new.git.none": `No Git`,
    "session.search.placeholder": `Find...`,
    "session.search.noResults": `No matches`,
    "session.quote.actions": `Quote selection`,
    "session.quote.add": `Quote`,
    "session.quote.addWithComment": `Quote and comment`,
    "session.quote.addWithoutComment": `Quote without comment`,
    "session.quote.optionalCommentPlaceholder": `Add an optional comment...`,
    "session.quote.done": `Done`,
    "session.quote.addComment": `Add comment`,
    "session.quote.send": `Send quote`,
    "session.quote.queue": `Queue quote`,
    "session.quote.steer": `Steer with quote`,
    "session.quote.sendFailed": `Couldn’t send. Your comment is still here. Try again.`,
    "session.quote.commentPlaceholder": `Add a comment about this quote`,
    "session.quote.tooLong": `Selection too long`,
    "session.header.open.finder": `Finder`,
    "session.header.open.fileExplorer": `File Explorer`,
    "session.header.open.fileManager": `File Manager`,
    "session.header.reveal.finder": `Reveal in Finder`,
    "session.header.reveal.fileExplorer": `Reveal in File Explorer`,
    "session.header.reveal.containingFolder": `Open containing folder`,
    "session.location.copyPath": `Copy path`,
    "session.location.copyBranch": `Copy branch name`,
    "session.location.noBranch": `No branch`,
    "settings.tab.servers": `Servers`,
    "settings.extensions.tab.plugins": `Plugins`,
    "common.copied": `Copied`,
    "titlebar.tabs": `Tabs`,
    "common.closeTab": `Close tab`,
    "common.closeOtherTabs": `Close other tabs`,
    "common.closeTabsToRight": `Close tabs to the right`,
    "common.closeTabsToLeft": `Close tabs to the left`,
    "common.closeTabsBelow": `Close tabs below`,
    "common.dismiss": `Dismiss`,
    "common.moreCountSuffix": ` (+{{count}} more)`,
    "common.requestFailed": `Request failed`,
    "common.moreOptions": `More options`,
    "common.learnMore": `Learn more`,
    "common.rename": `Rename`,
    "common.export": `Export`,
    "common.reset": `Reset`,
    "common.archive": `Archive`,
    "common.delete": `Delete`,
    "common.close": `Close`,
    "common.edit": `Edit`,
    "common.loadMore": `Load more`,
    "common.key.esc": `ESC`,
    "common.key.ctrl": `Ctrl`,
    "common.key.alt": `Alt`,
    "common.key.shift": `Shift`,
    "common.key.meta": `Meta`,
    "common.key.space": `Space`,
    "common.key.backspace": `Backspace`,
    "common.key.enter": `Enter`,
    "common.key.tab": `Tab`,
    "common.key.delete": `Delete`,
    "common.key.home": `Home`,
    "common.key.end": `End`,
    "common.key.pageUp": `Page Up`,
    "common.key.pageDown": `Page Down`,
    "common.key.insert": `Insert`,
    "common.unknown": `unknown`,
    "common.time.justNow": `Just now`,
    "common.time.minutesAgo.short": `{{count}}m ago`,
    "common.time.hoursAgo.short": `{{count}}h ago`,
    "common.time.daysAgo.short": `{{count}}d ago`,
    "sidebar.settings": `Settings`,
    "sidebar.help": `Help`,
    "sidebar.inbox.empty": `Sessions you work on will appear here`,
    "sidebar.inbox.section.needsAttention": `Needs attention`,
    "sidebar.inbox.section.unread": `Unread`,
    "sidebar.inbox.showMore": `Show more`,
    "sidebar.inbox.showLess": `Show less`,
    "sidebar.inbox.announce.approval": `{{title}} needs approval.`,
    "sidebar.inbox.announce.input": `{{title}} has a question.`,
    "sidebar.inbox.announce.working": `{{title}} is working.`,
    "sidebar.inbox.announce.done": `{{title}} is done.`,
    "sidebar.inbox.announce.failed": `{{title}} failed.`,
    "sidebar.inbox.section.working": `Working`,
    "sidebar.inbox.section.recent": `Recent`,
    "sidebar.inbox.section.archived": `Archived`,
    "sidebar.inbox.archived.title": `Archived sessions`,
    "sidebar.inbox.unarchive": `Unarchive`,
    "sidebar.inbox.status.approval": `Approval`,
    "sidebar.inbox.status.input": `Question`,
    "sidebar.inbox.status.working": `Working`,
    "sidebar.inbox.status.workingFor": `Working {{duration}}`,
    "sidebar.inbox.status.failed": `Failed`,
    "sidebar.inbox.status.done": `Done`,
    "sidebar.inbox.elapsed.seconds.one": `{{count}}s`,
    "sidebar.inbox.elapsed.seconds.other": `{{count}}s`,
    "sidebar.inbox.elapsed.minutes.one": `{{count}}m`,
    "sidebar.inbox.elapsed.minutes.other": `{{count}}m`,
    "sidebar.inbox.elapsed.hours.one": `{{count}}h`,
    "sidebar.inbox.elapsed.hours.other": `{{count}}h`,
    "sidebar.inbox.elapsed.days.one": `{{count}}d`,
    "sidebar.inbox.elapsed.days.other": `{{count}}d`,
    "sidebar.inbox.time.now": `now`,
    "sidebar.recent.pinned": `Pinned`,
    "sidebar.recent.section.recent": `Recent`,
    "sidebar.recent.empty": `No recent sessions`,
    "sidebar.recent.pin": `Pin`,
    "sidebar.recent.mute": `Mute`,
    "sidebar.recent.muted": `Muted`,
    "sidebar.recent.unmute": `Unmute`,
    "sidebar.recent.hide": `Hide`,
    "sidebar.recent.unhide": `Unhide`,
    "sidebar.recent.unpin": `Unpin`,
    "sidebar.recent.moveUp": `Move up`,
    "sidebar.recent.moveDown": `Move down`,
    "sidebar.project.recentSessions": `Recent sessions`,
    "sidebar.project.clearNotifications": `Clear notifications`,
    "settings.section.server": `Server`,
    "settings.backToApp": `Back to app`,
    "settings.backToSettings": `Back to settings`,
    "settings.backToProjects": `Back to projects`,
    "settings.search.placeholder": `Search`,
    "settings.search.results": `Settings results`,
    "settings.search.group.pages": `Pages`,
    "settings.search.group.settings": `Settings`,
    "settings.search.group.projects": `Projects`,
    "settings.search.group.servers": `Servers`,
    "settings.search.result": `{{title}}, {{scope}}, {{page}}`,
    "settings.search.page": `{{title}}, {{scope}}`,
    "settings.search.result.unscoped": `{{title}}, {{page}}`,
    "settings.search.empty": `No results for {{query}}`,
    "settings.search.empty.query": `"{{query}}"`,
    "settings.search.refine": `Narrow your search to see more specific results.`,
    "settings.tab.preferences": `Preferences`,
    "settings.tab.shortcuts": `Shortcuts`,
    "settings.tab.notifications": `Notifications`,
    "settings.tab.projects": `Projects`,
    "settings.tab.extensions": `Extensions`,
    "settings.tab.experimental": `Experimental`,
    "settings.experimental.description": `Try experimental features`,
    "settings.experimental.row.newIcons.title": `New icons`,
    "settings.experimental.row.newIcons.description": `Preview the updated icon set`,
    "settings.experimental.row.foldUserMessages.title": `Fold long messages`,
    "settings.experimental.row.foldUserMessages.description": `Fold your messages past 12 lines behind a Read more button`,
    "settings.experimental.row.newTimeline.title": `New timeline`,
    "settings.experimental.row.newTimeline.description": `A redesigned session timeline that groups what the agent did, with one status line below the turn`,
    "settings.experimental.row.newQuestionUI.title": `New question UI`,
    "settings.experimental.row.newQuestionUI.description": `Preview the keyboard-first question dock`,
    "settings.experimental.row.sidebarOrganize.title": `Organize vertical sidebar`,
    "settings.experimental.row.sidebarOrganize.description": `Choose how sessions are listed in the sidebar. Only applies to side tabs.`,
    "settings.experimental.sidebarOrganize.recent": `Recent`,
    "settings.experimental.sidebarOrganize.projects": `Projects`,
    "settings.experimental.sidebarOrganize.list": `One list`,
    "settings.experimental.sidebarOrganize.customize": `Customize`,
    "sidebar.organize.projects": `Projects`,
    "sidebar.organize.openTab": `Open tab`,
    "sidebar.organize.showMore": `Show more`,
    "sidebar.organize.showLess": `Show less`,
    "sidebar.organize.empty": `No sessions yet`,
    "sidebar.view.sessions": `Sessions`,
    "sidebar.view.options": `View options`,
    "sidebar.view.grouping": `Group by`,
    "sidebar.view.grouping.none": `None`,
    "sidebar.view.grouping.project": `Project`,
    "sidebar.view.grouping.server-project": `Server → Project`,
    "sidebar.view.grouping.server": `Server`,
    "sidebar.view.ordering": `Sort by`,
    "sidebar.view.ordering.manual": `Manual`,
    "sidebar.view.ordering.updated": `Updated`,
    "sidebar.view.ordering.created": `Created`,
    "sidebar.view.ordering.attention": `Attention`,
    "sidebar.view.ordering.hint": `Open tabs stay above recent sessions`,
    "sidebar.view.show": `Show`,
    "sidebar.view.show.recent": `Recent sessions`,
    "sidebar.view.show.subagents": `Subagents`,
    "sidebar.view.show.serverLabels": `Server labels`,
    "sidebar.view.filter.status": `Status`,
    "sidebar.view.filter.server": `Server`,
    "sidebar.view.filter.project": `Project`,
    "sidebar.view.status.input": `Needs input`,
    "sidebar.view.status.running": `Running`,
    "sidebar.view.status.unread": `Unread`,
    "sidebar.view.status.failed": `Failed`,
    "sidebar.view.status.idle": `Idle`,
    "sidebar.view.project.none": `No project`,
    "sidebar.view.other": `Other`,
    "sidebar.view.resetFilters": `Reset filters`,
    "sidebar.view.markAllRead": `Mark all as read`,
    "sidebar.view.noMatch": `No other sessions match`,
    "settings.plugins.reload": `Reload`,
    "settings.plugins.status.loading": `Loading`,
    "settings.plugins.status.failed": `Failed`,
    "settings.plugins.error.notFound": `Plugin not found`,
    "settings.plugins.error.show": `Show details`,
    "settings.plugins.error.hide": `Hide details`,
    "settings.plugins.builtin": `Built-in`,
    "settings.plugins.reserved": `Not loaded. A built-in plugin already uses this ID.`,
    "settings.plugins.unsupported": `Not available on this system.`,
    "settings.plugins.part.server": `Server`,
    "settings.plugins.part.tui": `TUI`,
    "settings.plugins.parts.note": `Switches turn off only a plugin's desktop UI. Add "-<id>" to plugins in your global opencode.json to turn off its server part, or "-" and its TUI plugin's ID to plugins in cli.json to turn off its TUI part.`,
    "settings.tab.about": `About`,
    "settings.about.version": `Version {{version}}`,
    "settings.about.devVersion": `development`,
    "settings.about.copyVersionFailed": `Failed to copy version`,
    "settings.about.license": `Released under the MIT License`,
    "settings.about.writtenByNames": `Written by {{names}}`,
    "settings.about.illustratedByNames": `Illustrated by {{names}}`,
    "settings.about.otherContributor.one": `{{count}} other`,
    "settings.about.otherContributor.other": `{{count}} others`,
    "settings.about.firstPublished": `First published in Missouri, USA`,
    "settings.about.firstIllustrated": `First illustrated in London, England`,
    "larpcode.freeRoute.cooling": `Free pool cooling`,
    "larpcode.freeRoute.fallback": `Fallback: {{provider}}`,
    "larpcode.freeRoute.coolingTitle": `opencode.ai's shared free pool is refusing requests until {{time}}. This is not your local usage. Last fallback: {{provider}}.`,
    "larpcode.freeRoute.coolingTitleNone": `opencode.ai's shared free pool is refusing requests until {{time}}. This is not your local usage.`,
    "larpcode.freeRoute.fallbackTitle": `The last refused free request was served by {{provider}} at {{time}}. opencode.ai's free pool is shared; this is not your local usage.`,
    "larpcode.freeRoute.coolingAria": `Free route is cooling down — retry`,
    "larpcode.freeRoute.fallbackAria": `The last free request used {{provider}} as a fallback`,
    "larpcode.freeRoute.retried": `Free route retry queued`,
    "larpcode.freeRoute.retriedDescription": `The next request will probe opencode.ai again.`,
    "larpcode.freeRoute.retryFailed": `Could not retry the free route`,
    "larpcode.credentialImport.title": `Import OpenCode credentials?`,
    "larpcode.credentialImport.description": `CatHorizon found saved sign-ins from OpenCode on this computer. Importing copies them here; OpenCode's own data is never changed.`,
    "larpcode.credentialImport.summary.one": `{{count}} saved credential`,
    "larpcode.credentialImport.summary.other": `{{count}} saved credentials`,
    "larpcode.credentialImport.profiles.one": `Found in {{count}} OpenCode profile`,
    "larpcode.credentialImport.profiles.other": `Found in {{count}} OpenCode profiles`,
    "larpcode.credentialImport.skippedSources.one": `One saved record could not be read: {{error}}`,
    "larpcode.credentialImport.skippedSources.other": `{{count}} saved records could not be read: {{error}}`,
    "larpcode.credentialImport.import": `Yes, import from OpenCode`,
    "larpcode.credentialImport.manual": `No, I'll connect manually`,
    "larpcode.credentialImport.manualDescription": `Choose an integration and sign in yourself`,
    "larpcode.credentialImport.recommended": `Recommended`,
    "larpcode.credentialImport.importing": `Importing credentials…`,
    "larpcode.credentialImport.checkFailed": `Could not check OpenCode credentials`,
    "larpcode.credentialImport.serverUnavailable": `The local server is not connected.`,
    "larpcode.credentialImport.importFailed": `Import failed`,
    "larpcode.credentialImport.importedTitle": `OpenCode credentials imported`,
    "larpcode.credentialImport.imported.one": `Imported {{count}} credential`,
    "larpcode.credentialImport.imported.other": `Imported {{count}} credentials`,
    "larpcode.credentialImport.importedWithSkipped.one": `Imported {{count}} credential; skipped {{skipped}} already present`,
    "larpcode.credentialImport.importedWithSkipped.other": `Imported {{count}} credentials; skipped {{skipped}} already present`,
    "larpcode.credentialImport.partialTitle": `Some credentials were not imported`,
    "larpcode.credentialImport.errorTitle": `Credentials could not be imported`,
    "larpcode.credentialImport.noneTitle": `No new credentials`,
    "larpcode.credentialImport.none.one": `The OpenCode credential is already present`,
    "larpcode.credentialImport.none.other": `All {{count}} OpenCode credentials are already present`,
    "larpcode.version.aria": `Current version v{{version}} — click to copy`,
    "larpcode.version.label": `v{{version}}`,
    "larpcode.version.copied": `copied`,
    "settings.about.website": `github.com/Drakksz/CatHorizon`,
    "settings.about.description": `CatHorizon, the open-source coding agent`,
    "settings.about.typeset": `Typeset in Inter and IBM Plex Mono`,
    "settings.about.notices.title": `Third-party notices`,
    "settings.about.notices.description": `CatHorizon includes the following open source software.`,
    "settings.about.notices.license": `License text`,
    "settings.about.notices.fonts.title": `Fonts in the Office previews`,
    "settings.about.notices.fonts.description": `Each family is distributed under the SIL Open Font License 1.1, with the copyright lines below.`,
    "settings.about.notices.eigenpal": `Portions of BetterOffice derive from it.`,
    "settings.about.notices.loadFailed": `Could not load the third-party notices`,
    "settings.about.notices.crates.title": `Rust crates in the Office engines`,
    "settings.about.notices.crates.description": `BetterOffice compiles these crates into its Word, Excel and PowerPoint engines. Where a crate offers a choice of licenses, the highlighted license applies.`,
    "settings.about.notices.crates.licenses": `License texts`,
    "settings.about.notices.crates.count.one": `{{count}} crate`,
    "settings.about.notices.crates.count.other": `{{count}} crates`,
    "settings.about.notices.crates.appliesTo": `Applies to {{names}}`,
    "settings.about.tagline": `AI can’t build great software, without you`,
    "settings.about.copyright": `© Anomaly Innovations, Inc.`,
    "settings.preferences.description": `Customize preferences and theme and default behavior`,
    "settings.appearance.description": `Customize theme and fonts`,
    "settings.appearance.row.tabs.title": `Tabs`,
    "settings.appearance.row.tabs.description": `Choose how session tabs are arranged`,
    "settings.appearance.row.tabs.horizontal": `Horizontal`,
    "settings.appearance.row.tabs.vertical": `Vertical`,
    "settings.general.row.interfaceMode.title": `Interface layout`,
    "settings.general.row.interfaceMode.description": `Choose how you switch between sessions and keep track of what's running`,
    "settings.general.row.interfaceMode.top": `Top tabs`,
    "settings.general.row.interfaceMode.side": `Side tabs`,
    "settings.general.row.interfaceMode.inbox": `Inbox`,
    "settings.appearance.row.zoom.title": `Zoom`,
    "settings.appearance.row.zoom.description": `Make text and controls larger across the app`,
    "settings.appearance.row.wallpaper.title": `Background image`,
    "settings.appearance.row.wallpaper.description": `PNG, JPG or WebP up to 20 MB. Applies behind the app glass when the Clear theme is selected.`,
    "settings.appearance.row.wallpaper.upload": `Upload image`,
    "settings.appearance.row.wallpaper.replace": `Replace image`,
    "settings.appearance.row.wallpaper.remove": `Remove`,
    "settings.appearance.row.reduceMotion.title": `Reduce motion`,
    "settings.appearance.row.reduceMotion.description": `Reduce animations or match your system`,
    "settings.appearance.row.reduceMotion.system": `System`,
    "settings.appearance.row.reduceMotion.on": `On`,
    "settings.appearance.row.reduceMotion.off": `Off`,
    "settings.notifications.description": `Choose when to receive notifications and hear sounds`,
    "settings.shortcuts.description": `Customize shortcuts for common actions`,
    "settings.servers.description": `Manage server connections`,
    "settings.server.description": `Manage this server’s connection and preferences`,
    "settings.server.section.connection": `Connection`,
    "settings.server.switcher.label": `Server`,
    "settings.server.switcher.unreachable": `Unreachable`,
    "settings.server.switcher.manage": `Manage servers…`,
    "settings.server.unreachable.title": `Can't reach {{server}}`,
    "settings.server.unreachable.description": `{{server}} isn't responding. Its settings will appear here once it reconnects.`,
    "settings.server.unreachable.retry": `Retry`,
    "settings.server.unreachable.edit": `Edit server`,
    "settings.server.preferences.websearch.title": `Third-party search`,
    "settings.server.preferences.websearch.description": `Select the search provider agents use to search the web`,
    "settings.projects.title": `Projects`,
    "settings.projects.description": `Manage projects and their settings`,
    "settings.projects.other": `Other projects`,
    "settings.projects.empty": `No projects found`,
    "settings.projects.empty.title": `No projects yet`,
    "settings.projects.empty.description": `Add a project to get started`,
    "settings.projects.search.placeholder": `Search projects`,
    "settings.extensions.description": `Manage extensions available on this server`,
    "settings.extensions.tab.mcps": `MCPs`,
    "settings.extensions.tab.skills": `Skills`,
    "settings.extensions.availableAll": `Available to all projects`,
    "settings.extensions.manageConfig": `Manage in opencode.json`,
    "settings.extensions.addSkills": `How to add skills`,
    "settings.extensions.plugins.loadFailed": `Could not load plugins`,
    "settings.extensions.sources.loadFailed": `Could not load extension sources`,
    "settings.extensions.console.temporary": `Switches temporarily control MCP connections for the current project, not your Console preferences. Server configuration changes can reconnect them.`,
    "settings.extensions.console.replaced": `Replaces OpenCode Console`,
    "settings.extensions.console.connect": `Connect {{name}} in Console`,
    "settings.extensions.console.manage": `Manage {{name}} in Console`,
    "project.settings.title": `Edit project`,
    "project.settings.autoAccept.description": `Approve this project's permission requests without asking`,
    "project.settings.autoAccept.default.on": `Use default (On)`,
    "project.settings.autoAccept.default.off": `Use default (Off)`,
    "project.settings.autoAccept.on": `On`,
    "project.settings.autoAccept.off": `Off`,
    "project.settings.name.title": `Project name`,
    "project.settings.name.description": `The name shown for this project throughout CatHorizon`,
    "project.settings.icon.description": `Recommended: 128×128px. Click or drag to upload an image.`,
    "project.settings.color.description": `Used for the project icon when no custom image is set`,
    "project.settings.worktree.startup.description": `Runs once after creating a new worktree`,
    "project.settings.worktree.startup.hint.base": `Use $OPENCODE_WORKTREE_BASE for the base worktree.`,
    "project.settings.worktree.startup.hint.new": `Use $OPENCODE_WORKTREE_PATH for the new worktree.`,
    "project.settings.folderMissing.title": `Project folder not found`,
    "project.settings.folderMissing.description": `Restore the folder or close this project.`,
    "project.settings.extensions.description": `View extensions available to this project`,
    "project.settings.extensions.tab.lsps": `LSPs`,
    "project.settings.extensions.added": `Added to this project`,
    "project.settings.extensions.shared": `Shared with all projects`,
    "project.settings.extensions.empty.mcps.title": `No MCPs yet`,
    "project.settings.extensions.empty.mcps.description": `MCPs available to CatHorizon will appear here`,
    "project.settings.extensions.empty.plugins.title": `No plugins yet`,
    "project.settings.extensions.empty.plugins.description": `Plugins available to CatHorizon will appear here`,
    "project.settings.extensions.empty.skills.title": `No skills yet`,
    "project.settings.extensions.empty.skills.description": `Skills available to CatHorizon will appear here`,
    "project.settings.extensions.lsp.description": `Auto-detected from file types`,
    "project.settings.extensions.lsp.configured": `Configured language servers`,
    "project.settings.extensions.lsp.status.enabled": `Enabled in config`,
    "project.settings.extensions.lsp.status.disabled": `Disabled in config`,
    "project.settings.extensions.lsp.empty.title": `No language servers configured`,
    "project.settings.extensions.lsp.empty.description": `Language servers configured for this project will appear here`,
    "project.settings.extensions.lsp.disabled.title": `Language servers disabled`,
    "project.settings.extensions.lsp.disabled.description": `LSP is disabled in this project’s configuration`,
    "project.settings.extensions.lsp.loadFailed": `Could not load language server configuration`,
    "project.settings.extensions.lsp.retry": `Retry`,
    "settings.general.section.appearance": `Appearance`,
    "settings.general.section.general": `General`,
    "settings.general.section.notifications": `Desktop notifications`,
    "settings.general.section.sounds": `Sound effects`,
    "settings.timeline.title": `Timeline`,
    "settings.timeline.row.backgroundActivity.title": `Background activity`,
    "settings.timeline.row.backgroundActivity.description": `Show running subagents and shells above the composer`,
    "settings.timeline.row.backgroundActivity.off": `Hidden`,
    "settings.timeline.row.backgroundActivity.left": `Left`,
    "settings.timeline.row.backgroundActivity.center": `Center`,
    "settings.timeline.row.backgroundActivity.right": `Right`,
    "settings.timeline.row.width.title": `Timeline width`,
    "settings.timeline.row.width.description": `Narrower lines are easier to scan. Wider lines show more at once`,
    "settings.timeline.row.width.focused": `Focused`,
    "settings.timeline.row.width.comfortable": `Comfortable`,
    "settings.timeline.row.width.wide": `Wide`,
    "settings.timeline.detail": `Timeline detail`,
    "settings.timeline.description": `Choose how much detail appears in the session timeline.`,
    "settings.timeline.summary": `{{preset}}:`,
    "settings.timeline.preset.everything": `Everything`,
    "settings.timeline.preset.detailed": `Detailed`,
    "settings.timeline.preset.compact": `Compact`,
    "settings.timeline.preset.quiet": `Quiet`,
    "settings.timeline.preset.text-only": `Messages only`,
    "settings.timeline.description.everything": `Show all activity separately. Expand shell output, edits, and thinking.`,
    "settings.timeline.description.detailed": `Expand shell output and edits. Show subagents separately and group other activity.`,
    "settings.timeline.description.compact": `Show subagents separately. Group other activity with details collapsed.`,
    "settings.timeline.description.quiet": `Show subagents separately and group edits. Hide other activity.`,
    "settings.timeline.description.text-only": `Hide all activity.`,
    "settings.timeline.description.custom": `Uses advanced settings.`,
    "settings.timeline.custom": `Custom`,
    "settings.timeline.row.turnDiffs.title": `Changed files`,
    "settings.timeline.row.turnDiffs.description": `List the files each turn changed when it finishes`,
    "settings.timeline.advanced": `Advanced`,
    "settings.timeline.advanced.description": `Set placement and details for each activity category.`,
    "settings.timeline.group": `Group`,
    "settings.timeline.collapse": `Collapse`,
    "settings.timeline.visibility.show": `Show`,
    "settings.timeline.visibility.hide": `Hide`,
    "settings.timeline.visibility.label": `{{activity}} visibility`,
    "settings.timeline.grouped.label": `{{activity}} grouped`,
    "settings.timeline.collapsed.label": `{{activity}} collapsed`,
    "settings.timeline.category.shell": `Shell`,
    "settings.timeline.category.edit": `Edits`,
    "settings.timeline.category.thinking": `Thinking`,
    "settings.timeline.category.subagents": `Subagents`,
    "settings.timeline.category.notices": `Notices`,
    "settings.timeline.category.tools": `Other tools`,
    "settings.timeline.category.commentary": `Commentary`,
    "settings.general.row.language.title": `Language`,
    "settings.general.row.language.description": `Change the display language for CatHorizon`,
    "settings.general.row.shell.title": `Terminal shell`,
    "settings.general.row.shell.description": `Shell used by the terminal and agent tools`,
    "settings.general.row.shell.autoDefault": `Auto (Default)`,
    "settings.general.row.shell.terminalOnly": `terminal only`,
    "settings.general.row.colorScheme.title": `Color scheme`,
    "settings.general.row.colorScheme.description": `Choose whether CatHorizon follows the system, light, or dark theme`,
    "settings.general.row.theme.title": `Theme`,
    "settings.general.row.theme.description": `Customise how CatHorizon is themed.`,
    "settings.general.row.font.title": `Code Font`,
    "settings.general.row.font.description": `Customise the font used in code blocks`,
    "settings.general.row.terminalFont.title": `Terminal Font`,
    "settings.general.row.terminalFont.description": `Customise the font used in the terminal`,
    "settings.general.row.uiFont.title": `UI Font`,
    "settings.general.row.uiFont.description": `Customise the font used throughout the interface`,
    "settings.general.row.mobileTitlebarBottom.title": `Bottom navigation`,
    "settings.general.row.mobileTitlebarBottom.description": `Place the title bar at the bottom of the screen on mobile`,
    "settings.general.row.showCustomAgents.title": `Show agent`,
    "settings.general.row.showCustomAgents.description": `Switch between agents in the composer. When hidden, defaults to Build agent.`,
    "settings.general.row.followUpBehavior.title": `Follow-up behavior`,
    "settings.general.row.followUpBehavior.description": `Choose whether to queue follow-ups or steer the current turn. Use {{keybind}} to switch.`,
    "settings.general.row.followUpBehavior.queue": `Queue`,
    "settings.general.row.followUpBehavior.steer": `Steer`,
    "settings.general.row.pinchZoom.title": `Pinch to zoom`,
    "settings.general.row.pinchZoom.description": `Allow trackpad pinch and Ctrl-scroll gestures to zoom`,
    "settings.general.row.spellcheck.title": `Spellcheck`,
    "settings.general.row.spellcheck.description": `Underline misspelled words while typing`,
    "sound.option.none": `None`,
    "sound.option.alert01": `Alert 01`,
    "sound.option.alert02": `Alert 02`,
    "sound.option.alert03": `Alert 03`,
    "sound.option.alert04": `Alert 04`,
    "sound.option.alert05": `Alert 05`,
    "sound.option.alert06": `Alert 06`,
    "sound.option.alert07": `Alert 07`,
    "sound.option.alert08": `Alert 08`,
    "sound.option.alert09": `Alert 09`,
    "sound.option.alert10": `Alert 10`,
    "sound.option.bipbop01": `Bip-bop 01`,
    "sound.option.bipbop02": `Bip-bop 02`,
    "sound.option.bipbop03": `Bip-bop 03`,
    "sound.option.bipbop04": `Bip-bop 04`,
    "sound.option.bipbop05": `Bip-bop 05`,
    "sound.option.bipbop06": `Bip-bop 06`,
    "sound.option.bipbop07": `Bip-bop 07`,
    "sound.option.bipbop08": `Bip-bop 08`,
    "sound.option.bipbop09": `Bip-bop 09`,
    "sound.option.bipbop10": `Bip-bop 10`,
    "sound.option.staplebops01": `Staplebops 01`,
    "sound.option.staplebops02": `Staplebops 02`,
    "sound.option.staplebops03": `Staplebops 03`,
    "sound.option.staplebops04": `Staplebops 04`,
    "sound.option.staplebops05": `Staplebops 05`,
    "sound.option.staplebops06": `Staplebops 06`,
    "sound.option.staplebops07": `Staplebops 07`,
    "sound.option.nope01": `Nope 01`,
    "sound.option.nope02": `Nope 02`,
    "sound.option.nope03": `Nope 03`,
    "sound.option.nope04": `Nope 04`,
    "sound.option.nope05": `Nope 05`,
    "sound.option.nope06": `Nope 06`,
    "sound.option.nope07": `Nope 07`,
    "sound.option.nope08": `Nope 08`,
    "sound.option.nope09": `Nope 09`,
    "sound.option.nope10": `Nope 10`,
    "sound.option.nope11": `Nope 11`,
    "sound.option.nope12": `Nope 12`,
    "sound.option.yup01": `Yup 01`,
    "sound.option.yup02": `Yup 02`,
    "sound.option.yup03": `Yup 03`,
    "sound.option.yup04": `Yup 04`,
    "sound.option.yup05": `Yup 05`,
    "sound.option.yup06": `Yup 06`,
    "settings.general.notifications.agent.title": `Agent`,
    "settings.general.notifications.agent.description": `Show system notification when the agent is complete or needs attention`,
    "settings.general.notifications.permissions.title": `Permissions`,
    "settings.general.notifications.permissions.description": `Show system notification when a permission is required`,
    "settings.general.notifications.questions.title": `Questions`,
    "settings.general.notifications.questions.description": `Show system notification when the agent asks a question`,
    "settings.general.notifications.errors.title": `Errors`,
    "settings.general.notifications.errors.description": `Show system notification when an error occurs`,
    "settings.general.sounds.agent.title": `Agent`,
    "settings.general.sounds.agent.description": `Play sound when the agent is complete or needs attention`,
    "settings.general.sounds.permissions.title": `Permissions`,
    "settings.general.sounds.permissions.description": `Play sound when a permission is required`,
    "settings.general.sounds.questions.title": `Questions`,
    "settings.general.sounds.questions.description": `Play sound when the agent asks a question`,
    "settings.general.sounds.errors.title": `Errors`,
    "settings.general.sounds.errors.description": `Play sound when an error occurs`,
    "settings.general.sounds.interface.title": `Interface`,
    "settings.general.sounds.interface.description": `Play subtle sounds when the wordmark appears and when you play with it`,
    "settings.shortcuts.title": `Keyboard shortcuts`,
    "settings.shortcuts.reset.button": `Reset to defaults`,
    "settings.shortcuts.reset.toast.title": `Shortcuts reset`,
    "settings.shortcuts.reset.toast.description": `Keyboard shortcuts have been reset to defaults.`,
    "settings.shortcuts.conflict.title": `Shortcut already in use`,
    "settings.shortcuts.conflict.description": `{{keybind}} is already assigned to {{titles}}.`,
    "settings.shortcuts.unassigned": `Unassigned`,
    "settings.shortcuts.pressKeys": `Press keys`,
    "settings.shortcuts.unbind": `Unbind`,
    "settings.shortcuts.search.placeholder": `Search shortcuts`,
    "settings.shortcuts.group.general": `General`,
    "settings.shortcuts.group.session": `Session`,
    "settings.shortcuts.group.navigation": `Navigation`,
    "settings.shortcuts.group.modelAndAgent": `Model and agent`,
    "settings.shortcuts.group.terminal": `Terminal`,
    "settings.shortcuts.group.prompt": `Prompt`,
    "settings.providers.title": `Providers`,
    "settings.providers.description": `Connect and manage model providers`,
    "settings.providers.section.connected": `Connected providers`,
    "settings.providers.connected.empty": `No connected providers`,
    "settings.providers.connected.environmentDescription": `Connected from your environment variables`,
    "settings.providers.account.manage": `Manage {{provider}} accounts`,
    "settings.providers.account.group": `Accounts`,
    "settings.providers.account.add": `Add account`,
    "settings.providers.account.name": `Account name`,
    "settings.providers.account.switched.title": `{{provider}} account switched`,
    "settings.providers.account.switched.description": `Now using {{account}}.`,
    "settings.providers.account.removed.title": `{{account}} removed`,
    "settings.providers.account.removed.description": `{{provider}} will no longer use this account.`,
    "settings.providers.console.available.one": `{{count}} provider available`,
    "settings.providers.console.available.other": `{{count}} providers available`,
    "settings.providers.section.popular": `Popular providers`,
    "settings.providers.tag.environment": `Environment`,
    "settings.providers.tag.config": `Config`,
    "settings.providers.tag.custom": `Custom`,
    "settings.providers.tag.account": `Account`,
    "settings.providers.tag.other": `Other`,
    "settings.models.title": `Models`,
    "settings.models.description": `Choose which models appear in model picker`,
    "settings.models.enableAll": `Enable all models`,
    "settings.models.disableAll": `Disable all models`,
    "settings.permissions.tool.read.title": `Read`,
    "settings.permissions.tool.read.description": `Reading a file (matches the file path)`,
    "settings.permissions.tool.edit.title": `Edit`,
    "settings.permissions.tool.edit.description": `Modify files, including edits, writes, and patches`,
    "settings.permissions.tool.glob.title": `Glob`,
    "settings.permissions.tool.glob.description": `Match files using glob patterns`,
    "settings.permissions.tool.grep.title": `Grep`,
    "settings.permissions.tool.grep.description": `Search file contents using regular expressions`,
    "settings.permissions.tool.list.title": `List`,
    "settings.permissions.tool.list.description": `List files within a directory`,
    "settings.permissions.tool.bash.title": `Bash`,
    "settings.permissions.tool.bash.description": `Run shell commands`,
    "settings.permissions.tool.task.title": `Task`,
    "settings.permissions.tool.task.description": `Launch sub-agents`,
    "settings.permissions.tool.skill.title": `Skill`,
    "settings.permissions.tool.skill.description": `Load a skill by name`,
    "settings.permissions.tool.lsp.title": `LSP`,
    "settings.permissions.tool.lsp.description": `Run language server queries`,
    "settings.permissions.tool.todowrite.title": `Todo Write`,
    "settings.permissions.tool.todowrite.description": `Update the todo list`,
    "settings.permissions.tool.webfetch.title": `Web Fetch`,
    "settings.permissions.tool.webfetch.description": `Fetch content from a URL`,
    "settings.permissions.tool.websearch.title": `Web Search`,
    "settings.permissions.tool.websearch.description": `Search the web`,
    "settings.permissions.tool.external_directory.title": `External Directory`,
    "settings.permissions.tool.external_directory.description": `Access files outside the project directory`,
    "settings.permissions.tool.doom_loop.title": `Doom Loop`,
    "settings.permissions.tool.doom_loop.description": `Detect repeated tool calls with identical input`,
    "session.markRead": `Mark as read`,
    "session.markUnread": `Mark as unread`,
    "session.delete.failed.title": `Failed to delete session`,
    "session.delete.title": `Delete session`,
    "session.delete.confirm": `Delete session "{{name}}"?`,
    "session.delete.button": `Delete session`,
    "workspace.new": `New worktree`,
    "common.viewAll": `View all`,
    "session.new.workspace.local.tooltip": `Uses project’s current checkout`,
    "session.new.workspace.new.tooltip": `Creates isolated copy from current checkout`,
    "session.new.workspace.trigger.tooltip": `Select where to run session`,
    "session.new.workspace.search.placeholder": `Search worktrees`,
    "session.new.workspace.search.empty": `No matching worktrees`,
    "session.new.location.select": `Select`,
    "session.new.location.otherProjects": `Other projects`,
    "session.new.location.worktrees": `Worktrees`,
    "session.new.location.back": `Back to projects`,
    "session.new.location.servers": `Servers`,
    "session.new.location.servers.search": `Search servers`,
    "settings.tab.workspaces": `Worktrees`,
    "settings.workspaces.description": `Review worktrees and manage disk usage`,
    "settings.workspaces.filter.all": `All projects`,
    "settings.workspaces.empty": `No worktrees yet`,
    "settings.workspaces.empty.description": `Worktrees created in CatHorizon will appear here`,
    "settings.workspaces.count.one": `{{count}} worktree`,
    "settings.workspaces.count.other": `{{count}} worktrees`,
    "settings.workspaces.sessions.one": `{{count}} session in {{project}}`,
    "settings.workspaces.sessions.other": `{{count}} sessions in {{project}}`,
    "settings.workspaces.sessions.filtered.one": `{{count}} session`,
    "settings.workspaces.sessions.filtered.other": `{{count}} sessions`,
    "settings.workspaces.lastActiveSession": `Last active session`,
    "settings.workspaces.deleteAll": `Delete all worktrees`,
    "settings.workspaces.deleteAll.confirm.one": `This will permanently delete {{count}} selected worktree.`,
    "settings.workspaces.deleteAll.confirm.other": `This will permanently delete {{count}} selected worktrees.`,
    "settings.workspaces.deleteWithoutSessions": `Delete worktrees without sessions`,
    "settings.workspaces.deleteWithoutSessions.confirm.one": `This will permanently delete {{count}} worktree without linked sessions.`,
    "settings.workspaces.deleteWithoutSessions.confirm.other": `This will permanently delete {{count}} worktrees without linked sessions.`,
    "settings.workspaces.deleteWithoutSessions.warning": `Worktrees with unmerged changes or active locations will be kept.`,
    "settings.workspaces.delete.button": `Delete worktrees`,
    "settings.workspaces.delete.warning": `This permanently deletes the worktree and its branch.`,
    "settings.workspaces.deleteAll.warning": `Worktrees with unmerged changes, linked sessions, or active locations will be kept.`,
    "settings.workspaces.delete.blocked.active": `The active worktree cannot be deleted.`,
    "settings.workspaces.delete.blocked.linked": `Linked sessions will remain, but their working directory will no longer exist.`,
    "settings.permissions.autoAccept.default.description": `Approve permission requests without asking. Projects can override this in their settings.`,
    "settings.workspaces.default.title": `Default environment`,
    "settings.workspaces.default.description": `Choose where new sessions start`,
    "settings.workspaces.default.lastUsed": `Last used per project`,
    "settings.workspaces.default.local": `Local directory`,
    "settings.workspaces.default.new": `New worktree`,
    "workspace.lifecycle.deleting": `Deleting…`,
    "workspace.onboarding.title": `Isolate sessions with worktrees`,
    "workspace.onboarding.description": `Each gets its own checkout`,
    "session.summary.basedOn": `Based on {{branch}}`,
    "session.summary.mcp.prepareFailed": `Could not prepare MCP servers`,
    "session.summary.mcp.unavailable": `MCP server {{name}} is not available in this worktree.`,
    "session.summary.mcp.signInBeforeSend": `Sign in to {{name}} before sending the prompt.`,
    "session.summary.mcp.notReady": `MCP server {{name}} is not ready. Resolve its connection before sending the prompt.`,
    "workspace.delete.failed.title": `Failed to delete worktree`,
    "workspace.status.checking": `Checking for unmerged changes…`,
    "workspace.status.error": `Unable to verify git status.`,
    "workspace.status.dirty": `Unmerged changes will be lost.`,
    "workspace.delete.confirm": `Delete “{{name}}”?`,
    "workspace.delete.location": `Location`,
    "workspace.delete.button": `Delete worktree`,
    "lab.components": `Components`,
    "lab.search": `Search components`,
    "lab.theme": `Light or dark`,
    "lab.failed.one": `{{count}} story file failed to load`,
    "lab.failed.other": `{{count}} story files failed to load`,
    "lab.previous": `Previous`,
    "lab.play": `Play`,
    "lab.pause": `Pause`,
    "lab.next": `Next`,
    "lab.empty": `This story has no component or render function`,
    "lab.pick": `Pick a component to preview its states`,
    "lab.noControls": `This story has no controls`,
    "lab.grid": `Grid`,
    "usage.title": `Usage`,
    "usage.section.go": `CatHorizon Go`,
    "usage.section.console": `CatHorizon Console`,
    "usage.workspace.fallback": `your workspace`,
    "usage.time": `{{date}} at {{time}} ({{zone}})`,
    "usage.go.rolling": `Rolling`,
    "usage.go.weekly": `Weekly`,
    "usage.go.monthly": `Monthly`,
    "usage.go.used": `{{percent}}% used`,
    "usage.go.resetsIn": `Resets in {{duration}}`,
    "usage.duration.days": `{{days}}d {{hours}}h`,
    "usage.duration.hours": `{{hours}}h {{minutes}}m`,
    "usage.duration.minutes": `{{minutes}}m`,
    "usage.budget.all": `All spend`,
    "usage.budget.each": `Each model`,
    "usage.budget.vendors": `{{vendors}} models`,
    "usage.budget.vendorsEach": `Each {{vendors}} model`,
    "usage.budget.vendorsPrice": `{{vendors}} models from {{price}} per 1M input`,
    "usage.budget.vendorsPriceEach": `Each {{vendors}} model from {{price}} per 1M input`,
    "usage.budget.price": `Models from {{price}} per 1M input`,
    "usage.budget.priceEach": `Each model from {{price}} per 1M input`,
    "usage.budget.modelsMore.one": `{{first}}, {{second}} +{{count}} more`,
    "usage.budget.modelsMore.other": `{{first}}, {{second}} +{{count}} more`,
    "usage.budget.modelsEach": `Each of {{models}}`,
    "usage.budget.you": `{{limit}} a month, just you`,
    "usage.budget.youEach": `{{limit}} a month per model, just you`,
    "usage.budget.everyone": `{{limit}} a month, shared by everyone in {{workspace}}`,
    "usage.budget.everyoneEach": `{{limit}} a month per model, shared by everyone in {{workspace}}`,
    "usage.budget.group": `{{limit}} a month, shared with your group`,
    "usage.budget.groupEach": `{{limit}} a month per model, shared with your group`,
    "usage.budget.left": `{{amount}} left`,
    "usage.budget.of": `of {{limit}}`,
    "usage.budget.reached": `Budget reached`,
    "usage.budget.spentOf": `{{spent}} of {{limit}}`,
    "usage.note.runsOutFirst": `runs out first`,
    "usage.note.paused": `{{label}} paused`,
    "usage.note.webSearch": `includes web search`,
    "usage.note.pausedByWorkspace": `paused by workspace budget`,
    "usage.note.pausedByBudget": `paused by monthly budget`,
    "usage.note.currentModel": `this is {{model}}`,
    "usage.callout.workspace.title": `Workspace budget reached`,
    "usage.callout.workspace.body": `Paid models and web search are paused for everyone in {{workspace}} until {{time}}. Free models still work.`,
    "usage.callout.personal.title": `Monthly budget reached`,
    "usage.callout.personal.body": `Paid models and web search are paused for you until {{time}}. Free models still work.`,
    "usage.callout.credits.title": `{{workspace}} is out of credits`,
    "usage.callout.credits.body": `Paid models are paused for everyone until an admin adds credits in Console. Your budgets still have room. Free models still work.`,
    "usage.action.otherModels.title": `Other models still have room`,
    "usage.action.otherModels.vendors": `Switch to a non-{{vendors}} model. Only workspace admins can change budgets.`,
    "usage.action.otherModels.body": `Switch to a model this budget doesn't cover. Only workspace admins can change budgets.`,
    "usage.action.each.title": `Other models still work`,
    "usage.action.each.titleVendors": `Other {{vendors}} models still work`,
    "usage.action.each.suggestion": `Each model has its own {{limit}}. {{model}} has {{left}} left.`,
    "usage.action.each.body": `Each model has its own {{limit}}.`,
    "usage.action.switch": `Switch model`,
    "usage.empty.title": `No budgets apply to you`,
    "usage.empty.body": `Paid models stop only if {{workspace}} runs out of credits.`,
    "usage.footer.resets": `Resets {{time}}`,
    "usage.footer.budgetsReset": `Budgets reset {{time}}`,
    "usage.footer.creditsOnly": `Spend is limited only by {{workspace}}'s credits`,
    "usage.footer.details": `View details`,
    "usage.signedOut.title": `Not signed in to CatHorizon Console`,
    "usage.signedOut.body": `Connect CatHorizon Console to see your workspace's budgets and Go usage.`,
    "usage.error": `Usage limits couldn't be loaded.`,
    "usage.retry": `Try again`,
    "settings.tab.export": `Export / Import`,
    "gb.export.description": `Import compatible skills, plugins, MCPs, conversations with context, and API keys from other agents without overwriting.`,
    "gb.export.rescan": `Rescan`,
    "gb.export.categoriesTitle": `What to import`,
    "gb.export.agentsTitle": `Available agents`,
    "gb.export.scanning": `Scanning installed agents...`,
    "gb.export.detected": `Detected`,
    "gb.export.notFound": `Not found`,
    "gb.export.runButton": `Import selected`,
    "gb.export.running": `Importing...`,
    "gb.export.mergeNote": `Additive merge: selecting multiple agents preserves all of them side-by-side.`,
    "gb.export.doneTitle": `Import complete`,
    "gb.export.doneDesc": `{{count}} item(s) imported without overwriting existing data.`,
    "gb.export.errorTitle": `Import failed`,
    "gb.export.summary": `Total imported: {{skills}} skills, {{plugins}} plugins, {{mcps}} MCPs, {{conversations}} conversations, {{keys}} API keys`,
    "gb.export.cat.skills": `Skills`,
    "gb.export.cat.plugins": `Plugins`,
    "gb.export.cat.mcps": `MCPs`,
    "gb.export.cat.conversations": `Conversations`,
    "gb.export.cat.apiKeys": `API Keys`,
    "gb.richPresence.title": `Discord Rich Presence`,
    "gb.richPresence.description": `Show CatHorizon (or Sem Censura when Auto JB is enabled), your active session, and the Instalar Programa button on Discord.`,
    "gb.richPresence.mode.title": `Rich Presence variation`,
    "gb.richPresence.mode.description": `Changes the main status label and session line automatically (e.g., Vibecodando em: ...).`,
    "gb.richPresence.type.title": `Discord activity type`,
    "gb.richPresence.type.description": `Switch between Playing, Listening, Watching, or Competing (all activity types supported by Discord local RPC).`,
    "gb.richPresence.type.playing": `Playing`,
    "gb.richPresence.type.listening": `Listening`,
    "gb.richPresence.type.watching": `Watching`,
    "gb.richPresence.type.competing": `Competing`
  },
  $t = 1e4;
function en(e) {
  return e.cached === void 0 ? an({
    status: `ready`,
    issued: 0,
    locale: e.fallbackLocale,
    dictionary: e.fallbackDictionary
  }, e.initial, !1) : {
    state: {
      status: `ready`,
      issued: 0,
      locale: e.initial,
      dictionary: e.cached
    },
    effects: []
  };
}
function tn(e, t) {
  if (e.status === `disposed`) return {
    state: e,
    effects: []
  };
  let n = e.status === `loading` ? [Y] : [];
  if (t.type === `disposed`) return {
    state: {
      status: `disposed`,
      locale: e.locale,
      dictionary: e.dictionary
    },
    effects: n
  };
  if (t.type === `locale.requested`) {
    let r = {
      type: `persist`,
      locale: t.locale
    };
    return e.status === `ready` && e.locale === t.locale ? {
      state: e,
      effects: [r]
    } : t.cached === void 0 ? e.status === `loading` && e.target === t.locale ? {
      state: e.persist ? e : {
        ...e,
        persist: !0
      },
      effects: []
    } : an(e, t.locale, !0) : {
      state: X(e, t.locale, t.cached),
      effects: [...n, r]
    };
  }
  return t.type === `locale.synced` ? e.status === `loading` && e.persist || e.status === `ready` && e.locale === t.locale ? {
    state: e,
    effects: []
  } : t.cached === void 0 ? e.status === `loading` && e.target === t.locale ? {
    state: e,
    effects: []
  } : an(e, t.locale, !1) : {
    state: X(e, t.locale, t.cached),
    effects: n
  } : e.status !== `loading` || t.attempt !== e.attempt ? {
    state: e,
    effects: []
  } : t.type === `load.succeeded` ? {
    state: X(e, e.target, t.dictionary),
    effects: e.persist ? [Y, {
      type: `persist`,
      locale: e.target
    }] : [Y]
  } : {
    state: X(e, e.locale, e.dictionary),
    effects: e.persist ? [Y, {
      type: `notify.error`,
      locale: e.target
    }] : [Y]
  };
}
function nn(e) {
  return e.locale;
}
function rn(e) {
  return e.dictionary;
}
var Y = {
  type: `timer.stop`
};
function X(e, t, n) {
  return {
    status: `ready`,
    issued: e.issued,
    locale: t,
    dictionary: n
  };
}
function an(e, t, n) {
  let r = e.issued + 1;
  return {
    state: {
      status: `loading`,
      issued: r,
      attempt: r,
      locale: e.locale,
      dictionary: e.dictionary,
      target: t,
      persist: n
    },
    effects: [...(e.status === `loading` ? [Y] : []), {
      type: `load`,
      attempt: r,
      locale: t
    }, {
      type: `timer.start`,
      attempt: r,
      timeoutMs: $t
    }]
  };
}
var on = new Set([`ar`, `he`, `ur`, `pa`, `fa`, `dv`]);
function sn(e) {
  return on.has(e) ? `rtl` : `ltr`;
}
function cn(e, t) {
  return e.split(/({{\s*[^}]+?\s*}})/g).filter(Boolean).map(e => {
    let n = e.match(/^{{\s*([^}]+?)\s*}}$/);
    return n ? t[n[1]] ?? `` : e;
  });
}
function ln(e, t) {
  return new Intl.ListFormat(e, {
    style: `long`,
    type: `conjunction`
  }).formatToParts(t.map((e, t) => String(t))).map(e => e.type === `element` ? t[Number(e.value)] : e.value);
}
function un(e) {
  return `oc_locale=${encodeURIComponent(e)}; Path=/; Max-Age=31536000; SameSite=Lax`;
}
var dn = De,
  fn = oe(De),
  pn = se({
    locale: ae.pipe(N(fn, {
      decode: O(vn),
      encode: O(e => e)
    }))
  }),
  mn = Ee,
  Z = {
    ...Qt,
    ...ye
  },
  Q = new Map([[`en`, Z]]),
  $ = (e, t) => Promise.all([e, t]).then(([e, t]) => ({
    ...Z,
    ...e.dict,
    ...t.dict
  })),
  hn = {
    zh: () => $(P(() => import(`./index-DwT3m3xH.js`).then(e => e.r), __vite__mapDeps([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81])), P(() => import(`./zh-CjUmtA-q.js`), [])),
    zht: () => $(P(() => import(`./zht-C3a6jizb.js`), []), P(() => import(`./zht-UQWk6xGA.js`), [])),
    ko: () => $(P(() => import(`./ko-C9F0omQi.js`), []), P(() => import(`./ko-KCmB1Gkv.js`), [])),
    de: () => $(P(() => import(`./de-4iARfXIS.js`), []), P(() => import(`./de-DjSKfAC1.js`), [])),
    es: () => $(P(() => import(`./es-e8Ri5pN_.js`), []), P(() => import(`./es-BQwLb8d4.js`), [])),
    fr: () => $(P(() => import(`./fr-3qMN3aIO.js`), []), P(() => import(`./fr-Cvr9Lt3a.js`), [])),
    da: () => $(P(() => import(`./da-tjFUlf_b.js`), []), P(() => import(`./da-y3GdJbIC.js`), [])),
    ja: () => $(P(() => import(`./ja-I133AIZq.js`), []), P(() => import(`./ja-B5a_2ZlC.js`), [])),
    pl: () => $(P(() => import(`./pl--C_TDkGW.js`), []), P(() => import(`./pl-BZ08cfEZ.js`), [])),
    ru: () => $(P(() => import(`./ru-P3VPK4t6.js`), []), P(() => import(`./ru-BF6X110o.js`), [])),
    uk: () => $(P(() => import(`./uk-DAWEy343.js`), []), P(() => import(`./uk-D-xFF9lq.js`), [])),
    ar: () => $(P(() => import(`./ar-C9OKooB0.js`), []), P(() => import(`./ar-BpRDrbq8.js`), [])),
    he: () => $(P(() => import(`./he-CQRkCOkC.js`), []), P(() => import(`./he-BtZ0ThKO.js`), [])),
    no: () => $(P(() => import(`./no-C-BzJ8yj.js`), []), P(() => import(`./no-X_FIiwxz.js`), [])),
    br: () => $(P(() => import(`./br-CjnH2Nes.js`), []), P(() => import(`./br-Cg4MZhzu.js`), [])),
    th: () => $(P(() => import(`./th-BUQhuAy1.js`), []), P(() => import(`./th-Dojp3YTS.js`), [])),
    bs: () => $(P(() => import(`./bs-q9Sib3fB.js`), []), P(() => import(`./bs-DaQSAfR-.js`), [])),
    tr: () => $(P(() => import(`./tr-D0h9WsvQ.js`), []), P(() => import(`./tr-BEocIiTg.js`), [])),
    hi: () => $(P(() => import(`./hi-G2geX6W2.js`), []), P(() => import(`./hi-Dz7Hx5Za.js`), [])),
    nl: () => $(P(() => import(`./nl-gJShhRel.js`), []), P(() => import(`./nl-6ZEjbHN-.js`), [])),
    id: () => $(P(() => import(`./id-BEJsqZt7.js`), []), P(() => import(`./id-p1-0U8J2.js`), [])),
    vi: () => $(P(() => import(`./vi-D37QIm9B.js`), []), P(() => import(`./vi-CKTV2kX1.js`), [])),
    it: () => $(P(() => import(`./it-CWSL3Hhz.js`), []), P(() => import(`./it-CnO3Ps94.js`), [])),
    ur: () => $(P(() => import(`./ur-CgZSxt45.js`), []), P(() => import(`./ur-B6ufMKL6.js`), [])),
    pa: () => $(P(() => import(`./pa-Ds3IIuDZ.js`), []), P(() => import(`./pa-D9NW4BXP.js`), [])),
    az: () => $(P(() => import(`./az-BDHFUzQY.js`), []), P(() => import(`./az-DsHpJZdt.js`), [])),
    fi: () => $(P(() => import(`./fi-Cvw-yZDj.js`), []), P(() => import(`./fi-DXnhpcxJ.js`), [])),
    sv: () => $(P(() => import(`./sv-kbhsoQ2i.js`), []), P(() => import(`./sv-Boy_gWiS.js`), [])),
    am: () => $(P(() => import(`./am-Btj_uXLY.js`), []), P(() => import(`./am-BxSUy7lw.js`), [])),
    bg: () => $(P(() => import(`./bg-Bdphr4gD.js`), []), P(() => import(`./bg-CTPT_hg-.js`), [])),
    bn: () => $(P(() => import(`./bn-3cgt_00t.js`), []), P(() => import(`./bn-DRpy6_QM.js`), [])),
    ca: () => $(P(() => import(`./ca-BJ32d9YK.js`), []), P(() => import(`./ca-DGXvX7qi.js`), [])),
    cs: () => $(P(() => import(`./cs-DV0oTXTd.js`), []), P(() => import(`./cs-BRrLeiqr.js`), [])),
    dv: () => $(P(() => import(`./dv-DGvu5QyL.js`), []), P(() => import(`./dv-B5ptVHMz.js`), [])),
    dz: () => $(P(() => import(`./dz-BVPxmu_a.js`), []), P(() => import(`./dz-D1cgeyLz.js`), [])),
    el: () => $(P(() => import(`./el-D77L1PEq.js`), []), P(() => import(`./el-GqwVRKn7.js`), [])),
    et: () => $(P(() => import(`./et-Cm2zJj_G.js`), []), P(() => import(`./et-74RVdw0M.js`), [])),
    fa: () => $(P(() => import(`./fa-RLD-Nu9j.js`), []), P(() => import(`./fa-DIhrDN6l.js`), [])),
    fo: () => $(P(() => import(`./fo-ekCcbh3f.js`), []), P(() => import(`./fo-A8I9kk-w.js`), [])),
    hr: () => $(P(() => import(`./hr-pTMnhnfW.js`), __vite__mapDeps([82, 83, 9, 1])), P(() => import(`./hr-DUa06Nfw.js`), [])),
    hu: () => $(P(() => import(`./hu-DCJK2Dvq.js`), __vite__mapDeps([84, 83, 9, 1])), P(() => import(`./hu-P4v95Pzi.js`), [])),
    hy: () => $(P(() => import(`./hy-BoWDIIAl.js`), []), P(() => import(`./hy-DAQGxhye.js`), [])),
    is: () => $(P(() => import(`./is-DfDpsbHT.js`), __vite__mapDeps([85, 83, 9, 1])), P(() => import(`./is-CxBzRPft.js`), [])),
    ka: () => $(P(() => import(`./ka-BhYHvYKq.js`), []), P(() => import(`./ka-CdYI-62-.js`), [])),
    km: () => $(P(() => import(`./km-BU8cnnEz.js`), []), P(() => import(`./km-BlTyDkcK.js`), [])),
    lo: () => $(P(() => import(`./lo-dW5FNGiS.js`), []), P(() => import(`./lo-D7eDPHRQ.js`), [])),
    lt: () => $(P(() => import(`./lt-pB-4PBis.js`), __vite__mapDeps([86, 83, 9, 1])), P(() => import(`./lt-dgvu8LRW.js`), [])),
    lv: () => $(P(() => import(`./lv-BmtlSRGd.js`), []), P(() => import(`./lv-DwiyVIQ8.js`), [])),
    mk: () => $(P(() => import(`./mk-BMlOEBsA.js`), []), P(() => import(`./mk-C_aSnt3y.js`), [])),
    mn: () => $(P(() => import(`./mn-CiadQJIi.js`), []), P(() => import(`./mn-BL_S6Blb.js`), [])),
    ms: () => $(P(() => import(`./ms-B-KzMwQN.js`), []), P(() => import(`./ms-OaSB15El.js`), [])),
    my: () => $(P(() => import(`./my-DbxoCUA3.js`), []), P(() => import(`./my-B9FV6EYb.js`), [])),
    ne: () => $(P(() => import(`./ne-CJMRsBnK.js`), []), P(() => import(`./ne-BHvfn0v4.js`), [])),
    ro: () => $(P(() => import(`./ro-CElRcL-S.js`), []), P(() => import(`./ro-d3hy7Qjk.js`), [])),
    si: () => $(P(() => import(`./si-Dlk87xRy.js`), []), P(() => import(`./si-MYdqZjNl.js`), [])),
    sk: () => $(P(() => import(`./sk-Dr2mQtVd.js`), []), P(() => import(`./sk-2LixNU3t.js`), [])),
    sl: () => $(P(() => import(`./sl-DjzNwlj2.js`), []), P(() => import(`./sl-DDFiThlm.js`), [])),
    sq: () => $(P(() => import(`./sq-BjiPOz2g.js`), []), P(() => import(`./sq-oglnrABz.js`), [])),
    sr: () => $(P(() => import(`./sr-fxOUu02_.js`), []), P(() => import(`./sr-BBiw8YpK.js`), [])),
    tg: () => $(P(() => import(`./tg-zbqeXlwp.js`), []), P(() => import(`./tg-BGYJFbBf.js`), [])),
    tk: () => $(P(() => import(`./tk-Di8yxgOf.js`), []), P(() => import(`./tk-DKRlkhnb.js`), [])),
    uz: () => $(P(() => import(`./uz-CLrJcLYy.js`), []), P(() => import(`./uz-BVueh3ir.js`), []))
  };
function gn(e) {
  let t = Q.get(e);
  if (t) return Promise.resolve(t);
  if (e === `en`) return Promise.resolve(Z);
  let n = hn[e];
  return n().then(t => (Q.set(e, t), t));
}
function _n() {
  return typeof navigator == `object` ? Ae(navigator.languages?.length ? navigator.languages : [navigator.language]) : `en`;
}
function vn(e) {
  return ue(v(fn)(e), () => `en`);
}
var yn = ut({
  locale: pn.fields.locale
});
function bn() {
  if (typeof localStorage == `object`) try {
    let e = localStorage.getItem(`opencode.global.dat:language`);
    if (!e) return;
    let t = v(h(pn))(e);
    return ce(t) ? void 0 : t.value.locale;
  } catch {
    return;
  }
}
var xn = bn() ?? _n(),
  Sn = xn === `en` ? Promise.resolve(xn) : gn(xn).then(() => xn, () => `en`);
function Cn() {
  return Sn;
}
// Replace product labels before interpolation so real folder names stay intact.
function __ch_brandTranslation(value) {
  return typeof value === `string` ? cathorizonServiceLabel(value).replace(/\bCatHorizon Image\b/g, `CatHorizon Imagem`) : value;
}
var {
  use: wn,
  provider: Tn
} = ve({
  name: `Language`,
  gate: !1,
  init: a => {
    let o = a.locale ?? bn() ?? _n(),
      [l, d, ee, f] = Zt(J.global(`language`), yn, {
        locale: o
      }),
      p = e(() => l.locale),
      m = en({
        initial: p,
        cached: Q.get(p),
        fallbackLocale: `en`,
        fallbackDictionary: Z
      }),
      [h, g] = r(m.state),
      _,
      v = t => i(() => {
        let n = e(h),
          r = tn(n, t);
        r.state !== n && g(r.state), r.effects.forEach(y);
      }),
      y = t => {
        if (t.type === `load`) return void Promise.try(() => gn(t.locale)).then(e => v({
          type: `load.succeeded`,
          attempt: t.attempt,
          dictionary: e
        }), () => v({
          type: `load.failed`,
          attempt: t.attempt
        }));
        if (t.type === `timer.start`) {
          clearTimeout(_), _ = setTimeout(() => v({
            type: `load.timed-out`,
            attempt: t.attempt
          }), t.timeoutMs);
          return;
        }
        if (t.type === `timer.stop`) {
          clearTimeout(_), _ = void 0;
          return;
        }
        if (t.type === `persist`) {
          e(() => l.locale) !== t.locale && d(`locale`, t.locale);
          return;
        }
        Ce({
          variant: `error`,
          title: D(`toast.language.loadFailed.title`, {
            language: re(t.locale)
          })
        });
      },
      b = c(() => nn(h())),
      x = c(() => rn(h())),
      S = c(() => mn[b()]),
      [C, w] = u({
        direction: void 0
      }),
      T = c(() => C.direction ?? sn(b())),
      E = c(() => C.direction ? C.direction === `rtl` ? `ar` : `en` : S()),
      D = (e, t) => {
        let n = x()[e];
        return n === void 0 ? n : xe(__ch_brandTranslation(n), t);
      },
      O = (e, t, n) => {
        let r = x(),
          i = `${e}.${t}`,
          a = `${e}.other`;
        return xe(__ch_brandTranslation(r[i] ?? r[a] ?? a), n);
      },
      k = (e, t, n) => O(e, be(S(), t), {
        ...n,
        count: t
      }),
      A = e => {
        let t = e.subagents ? k(`session.activity.subagents`, e.subagents) : void 0,
          n = e.shells ? k(`session.activity.shells`, e.shells) : void 0;
        return t && n ? D(`session.activity.summary`, {
          subagents: t,
          shells: n
        }) : t ?? n ?? ``;
      },
      te = (e, t, n) => S().toLowerCase().split(`-`)[0] === `en` ? xe(__ch_brandTranslation(t), n) : D(e, n),
      j = (e, t) => cn(__ch_brandTranslation(x()[e] ?? e), t),
      ne = (e, t) => !e.subagents || !e.shells ? t(A(e)) : j(`session.activity.summary`, {
        subagents: t(A({
          subagents: e.subagents,
          shells: 0
        })),
        shells: t(A({
          subagents: 0,
          shells: e.shells
        }))
      }),
      M = e => ln(S(), e),
      re = e => ke[e];
    return s(() => {
      if (typeof document != `object`) return;
      let e = b();
      document.documentElement.lang = S(), document.documentElement.dir = T(), document.cookie = un(e);
    }), s(() => {
      if (!a.onNativeTranslations) return;
      let e = x();
      a.onNativeTranslations(Oe(b(), t => __ch_brandTranslation(e[t] ?? je[t])));
    }), s(t(() => l.locale, e => v({
      type: `locale.synced`,
      locale: e,
      cached: Q.get(e)
    }), {
      defer: !0
    })), n(() => v({
      type: `disposed`
    })), m.effects.forEach(y), {
      ready: f,
      locale: b,
      intl: S,
      direction: T,
      layoutLocale: E,
      locales: dn,
      label: re,
      t: D,
      tDynamic: te,
      plural: k,
      pluralForm: O,
      activitySummary: A,
      activitySummaryRich: ne,
      rich: j,
      list: M,
      setLocale(e) {
        let t = vn(e);
        v({
          type: `locale.requested`,
          locale: t,
          cached: Q.get(t)
        });
      },
      setDirection(e) {
        w(`direction`, e === sn(b()) ? void 0 : e);
      }
    };
  }
});
function En(e) {
  let t = wn();
  return a(Se, {
    get value() {
      return {
        locale: t.intl,
        layoutLocale: t.layoutLocale,
        t: t.t,
        plural: t.plural,
        pluralForm: t.pluralForm
      };
    },
    get children() {
      return e.children;
    }
  });
}
export { Le as C, Me as E, Ie as S, Ne as T, lt as _, Qt as a, Re as b, Jt as c, Xt as d, pt as f, nt as g, at as h, wn as i, Et as l, ct as m, En as n, J as o, dt as p, Cn as r, Dt as s, Tn as t, Zt as u, ft as v, F as w, R as x, ut as y };
