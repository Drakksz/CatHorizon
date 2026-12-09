import { H as e, P as t, T as n, f as r, g as i, y as a } from "./solid-DqNkeKnl.js";
import { r as o, t as s } from "./store-Dd_eI9Ib.js";
import { $ as c, Aa as l, Dt as u, Et as d, H as f, Qr as p, Xn as m, bt as h, ca as g, ct as _, dt as v, et as y, jt as b, on as x, sn as S, xt as ee } from "./dist-B9YgRPxJ.js";
import { t as te } from "./helper-lIsiF35T.js";
import { E as ne, f as C, i as re, o as ie, u as ae, v as w, x as oe, y as T } from "./language-BrHO2Rsk.js";
import { t as se } from "./encode-DO9V0ZMq.js";
import { _ as ce, g as le, i as E, r as ue } from "./promise-CKCZkyvx.js";
var D = v.pipe(d(`ServerConnection.Key`)),
  O = T({
    url: v,
    password: S(v)
  }),
  k = T({
    type: c(`http`),
    http: O,
    authToken: S(f),
    displayName: S(v),
    label: S(v)
  }),
  de = ee([k, O, v]).pipe(b(k, {
    decode: m(e => l(e) ? {
      type: `http`,
      http: {
        url: e
      }
    } : `http` in e ? e : {
      type: `http`,
      http: e
    }),
    encode: m(e => e)
  })),
  fe = T({
    list: C(de),
    hidden: _(v, x(f.pipe(u(() => p(g()))))),
    lastProjectID: _(v, x(v.pipe(u(() => p(g()))))),
    usedProjectIDs: w(C(v)),
    hostnames: _(v, x(v.pipe(u(() => p(g()))))),
    projects: w(C(T({
      worktree: v
    })))
  }),
  pe = T({
    user: C(T({
      providerID: v,
      modelID: v,
      visibility: y([`show`, `hide`]),
      favorite: S(f)
    })),
    recent: C(T({
      providerID: v,
      modelID: v
    })),
    favorite: C(T({
      providerID: v,
      modelID: v
    })),
    variant: _(v, x(h(v).pipe(u(() => p(g())))))
  }),
  me = T({
    value: S(T({
      branch: S(v),
      default_branch: S(v)
    }))
  }),
  he = T({
    name: S(v),
    icon: S(T({
      override: S(v),
      color: S(v)
    })),
    commands: S(T({
      start: S(v)
    }))
  }),
  ge = T({
    value: S(he)
  });
function A(e) {
  let t = e.trim();
  if (t) return (/^https?:\/\//.test(t) ? t : `http://${t}`).replace(/\/+$/, ``);
}
function j(e, t = !1) {
  return e ? e.displayName && !t ? e.displayName : (F.http(e)?.url ?? ``).replace(/^https?:\/\//, ``).replace(/\/+$/, ``) : ``;
}
function _e(e, t) {
  return e.displayName ? e.displayName : t ? t.hostname || t.fallback : j(e);
}
function M(e) {
  if (!URL.canParse(e)) return;
  let t = new URL(e);
  if (t.hostname === `localhost` || t.hostname === `127.0.0.1` || t.hostname === `[::1]`) return `${t.protocol}//127.0.0.1:${t.port || (t.protocol === `https:` ? `443` : `80`)}`;
}
function ve(e) {
  let t = () => e.store.usedProjectIDs[e.scope()] ?? [],
    n = n => {
      let r = t(),
        i = [...new Set([...r, ...n])];
      i.length !== r.length && e.setStore(`usedProjectIDs`, e.scope(), i);
    };
  return {
    last() {
      return e.store.lastProjectID[e.scope()];
    },
    touch(t) {
      r(() => {
        e.setStore(`lastProjectID`, e.scope(), t), n([t]);
      });
    },
    used: t,
    use: n,
    hide(n) {
      e.setStore(`usedProjectIDs`, e.scope(), t().filter(e => !n.includes(e)));
    },
    legacy() {
      return e.store.projects[e.scope()]?.map(e => e.worktree);
    },
    migrate(t) {
      let i = e.scope();
      r(() => {
        n(t), e.setStore(`projects`, o(Object.fromEntries(Object.entries(e.store.projects).filter(([e]) => e !== i))));
      });
    }
  };
}
function N(e) {
  let t = new Map(e.props?.map(e => [F.key(e), e]) ?? []);
  for (let n of e.stored) {
    let e = F.key(n),
      r = t.get(e);
    r ? t.set(e, {
      ...r,
      ...n,
      http: {
        ...F.http(r),
        ...n.http
      }
    }) : t.set(e, n);
  }
  return [...t.values()];
}
function ye(e) {
  return !e.provided?.some(t => F.key(t) === e.key) && e.stored.some(t => t.http.url === e.key);
}
function P(e) {
  let t = e.servers.filter(t => !e.hidden[F.key(t)]);
  return t.length > 0 || e.servers.length === 0 ? t : [e.servers.find(F.builtin) ?? e.servers[0]];
}
var F;
(function (e) {
  e.key = e => {
    switch (e.type) {
      case `http`:
        return t.make(e.http.url);
      case `sidecar`:
        return t.make(`sidecar`);
      case `plugin`:
        return t.make(e.key);
    }
  };
  let t = e.Key = D,
    n = e.builtin = e => e.type === `sidecar` && e.variant === `base`;
  e.authenticate = (e, t) => e.type === `plugin` && e.authenticate(t), e.http = e => e.type === `plugin` ? e.status.type === `ready` ? e.status.http : void 0 : e.http, e.local = (e, t) => {
    if (!e) return !1;
    if (n(e)) return !0;
    if (e.type !== `http` || !t) return !1;
    let r = M(e.http.url);
    return !!r && r === M(t);
  };
})(F ||= {});
var {
  use: be,
  provider: xe
} = te({
  name: `Server`,
  gate: !0,
  init: e => {
    let [t, n, i, o] = ae({
        ...ie.global(`server`),
        sync: !0,
        previousKey: `server.v3`
      }, fe, {
        list: [],
        hidden: {},
        lastProjectID: {},
        usedProjectIDs: {},
        hostnames: {},
        projects: {}
      }),
      s = re(),
      c = a(() => N({
        stored: t.list,
        props: e.servers
      })),
      l = a(() => P({
        servers: c(),
        hidden: t.hidden
      }));
    function u(e) {
      for (let r of P({
        servers: e,
        hidden: t.hidden
      })) {
        let e = F.key(r);
        t.hidden[e] && n(`hidden`, e, !1);
      }
    }
    function d(e) {
      let i = A(e.http.url);
      if (!i) return;
      let a = {
        ...e,
        authToken: void 0,
        http: {
          ...e.http,
          url: i
        }
      };
      return r(() => {
        let e = t.list.findIndex(e => e.http.url === i);
        return e === -1 ? n(`list`, t.list.length, a) : n(`list`, e, a), a;
      });
    }
    function f(i) {
      let a = t.list.filter(e => e.http.url !== i);
      r(() => {
        n(`list`, a), u(N({
          stored: a,
          props: e.servers
        }));
      });
    }
    function p(e, t) {
      t && l().every(t => F.key(t) === e) || n(`hidden`, e, t);
    }
    function m(n) {
      return ye({
        key: n,
        provided: e.servers,
        stored: t.list
      });
    }
    let h = t => oe.fromServerKey(t, e.canonicalLocalServer),
      g = new Map(),
      _ = e => {
        let r = g.get(e);
        if (r) return r;
        let i = ve({
          scope: () => h(e),
          store: t,
          setStore: n
        });
        return g.set(e, i), i;
      },
      v = t => F.builtin(t) || F.key(t) === e.canonicalLocalServer,
      y = () => {
        let t = e.servers?.find(F.builtin);
        return (t && F.http(t)?.url) ?? e.canonicalLocalServer;
      },
      b = e => F.local(e, y()),
      x = e => _e(e, v(e) ? {
        hostname: t.hostnames[F.key(e)],
        fallback: s.t(`server.thisComputer`)
      } : void 0);
    return {
      get list() {
        return c();
      },
      get visible() {
        return l();
      },
      hydrated: o,
      isHidden(e) {
        return !!t.hidden[e] && !l().some(t => F.key(t) === e);
      },
      setHidden: p,
      add: d,
      remove: f,
      canRemove: m,
      scope: h,
      current: v,
      ownUrl: y,
      local: b,
      label: x,
      tag(e) {
        return c().length < 2 || v(e) ? void 0 : x(e);
      },
      hint(e) {
        let t = s.t(`server.thisComputer`);
        return v(e) && x(e) !== t ? t : void 0;
      },
      setHostname(e, r) {
        t.hostnames[e] !== r && n(`hostnames`, e, r);
      },
      projects: {
        forServer: _
      }
    };
  }
});
function I(e) {
  if (e !== void 0) try {
    return se(e);
  } catch {
    return;
  }
}
function L(e) {
  return `${e.url}\n${e.password ?? ``}`;
}
function Se(e) {
  if (e.type === `plugin`) return {
    controller: ``,
    auth: e.status.type === `ready` ? L(e.status.http) : void 0
  };
  let t = L(e.http);
  return {
    controller: e.type === `http` ? t : ``,
    auth: t
  };
}
function Ce() {
  return new Map();
}
function we(e, t) {
  if (t.type === `servers.synced`) {
    let n = new Set(t.entries.map(e => e.key));
    return z(e, [...[...e.keys()].flatMap(e => n.has(e) ? [] : [{
      key: e,
      event: R
    }]), ...t.entries.map(e => ({
      key: e.key,
      event: {
        type: `server.listed`,
        conn: e.conn,
        credentials: e.credentials
      }
    }))]);
  }
  return t.type === `disposed` ? z(e, [...e.keys()].map(e => ({
    key: e,
    event: R
  }))) : z(e, [{
    key: t.key,
    event: t
  }]);
}
function Te(e, t) {
  let n = e.get(t);
  return n?.type === `live` ? n.ctx : void 0;
}
function Ee(e, t) {
  return e.get(t)?.type === `unauthorized`;
}
var R = {
  type: `server.unlisted`
};
function z(e, t) {
  return t.reduce((e, t) => {
    let n = e.state.get(t.key) ?? {
        type: `absent`,
        attempt: 0
      },
      r = De(n, t.event);
    return {
      state: r.state === n ? e.state : new Map(e.state).set(t.key, r.state),
      effects: [...e.effects, ...r.effects.map(e => e.type === `create` ? {
        ...e,
        key: t.key
      } : e)]
    };
  }, {
    state: e,
    effects: []
  });
}
function De(e, t) {
  return t.type === `controller.created` ? e.type === `starting` && e.attempt === t.attempt ? {
    state: {
      type: `live`,
      attempt: e.attempt,
      conn: e.conn,
      credentials: e.credentials,
      ctx: t.ctx,
      dispose: t.dispose
    },
    effects: []
  } : {
    state: e,
    effects: [{
      type: `dispose`,
      dispose: t.dispose
    }]
  } : t.type === `server.unlisted` ? e.type === `absent` ? {
    state: e,
    effects: []
  } : {
    state: {
      type: `absent`,
      attempt: e.attempt
    },
    effects: H(e)
  } : t.type === `server.listed` ? Oe(e, t.conn, t.credentials) : ke(e, t);
}
function Oe(e, t, n) {
  return e.type === `absent` ? B(e, t, n, []) : e.type === `unauthorized` ? n.auth === void 0 || n.auth === e.rejected ? V(e, t, n) : B(e, t, n, []) : n.controller === e.credentials.controller ? V(e, t, n) : B(e, t, n, H(e));
}
function ke(e, t) {
  return e.type === `absent` ? {
    state: e,
    effects: []
  } : e.type === `unauthorized` ? t.result.type === `healthy` && t.auth === e.credentials.auth ? B(e, e.conn, e.credentials, []) : {
    state: e,
    effects: []
  } : t.result.type !== `unauthorized` || t.auth !== e.credentials.auth ? {
    state: e,
    effects: []
  } : {
    state: {
      type: `unauthorized`,
      attempt: e.attempt,
      conn: e.conn,
      credentials: e.credentials,
      rejected: t.auth
    },
    effects: H(e)
  };
}
function B(e, t, n, r) {
  let i = e.attempt + 1;
  return {
    state: {
      type: `starting`,
      attempt: i,
      conn: t,
      credentials: n
    },
    effects: [...r, {
      type: `create`,
      attempt: i,
      conn: t
    }]
  };
}
function V(e, t, n) {
  return e.conn === t && e.credentials.controller === n.controller && e.credentials.auth === n.auth ? {
    state: e,
    effects: []
  } : {
    state: {
      ...e,
      conn: t,
      credentials: n
    },
    effects: []
  };
}
function H(e) {
  return e.type === `live` ? [{
    type: `dispose`,
    dispose: e.dispose
  }] : [];
}
function U(e) {
  return btoa(`opencode:${e.password}`);
}
function Ae(e) {
  let t = I(e ?? void 0);
  if (!t) return;
  let n = t.indexOf(`:`);
  if (n !== -1) return {
    password: t.slice(n + 1)
  };
}
function je(e) {
  return ue(E({
    baseUrl: e.server.url,
    fetch: e.fetch,
    headers: e.server.password ? {
      Authorization: `Basic ${U({
        password: e.server.password
      })}`
    } : void 0
  }));
}
function Me(e, t) {
  if (e.password) return;
  let n = new URL(`api/fs/read/${t.path.split(`/`).map(encodeURIComponent).join(`/`)}`, e.url.endsWith(`/`) ? e.url : `${e.url}/`);
  return n.searchParams.set(`location[directory]`, t.directory), n.href;
}
var W = 1e4;
function G() {
  return {
    entries: new Map(),
    waiters: []
  };
}
function Ne(e, t) {
  return t.type === `servers.synced` ? We(e, t.servers) : t.type === `poll.due` ? Ke(e) : t.type === `retry.requested` ? qe(e, t.resolve) : t.type === `probe.settled` ? Je(e, t) : !e.entries.size && !e.waiters.length ? {
    state: e,
    effects: []
  } : {
    state: G(),
    effects: [...(J(e) ? [{
      type: `timer.stop`
    }] : []), ...X(e.waiters.map(e => e.resolve))]
  };
}
function Pe(e) {
  return Object.fromEntries([...e.entries].map(([e, t]) => [e, Fe(t)]));
}
function Fe(e) {
  return e.type === `staged` ? e.stage === `failed` ? {
    type: `unreachable`
  } : {
    type: e.stage
  } : e.type === `checking` ? {
    type: `checking`,
    managed: e.endpoint.managed
  } : {
    ...e.result
  };
}
function Ie(e) {
  return e?.type === `healthy`;
}
function Le(e) {
  return e === void 0 || e.type === `healthy` || e.type === `checking`;
}
function K(e) {
  return e?.type === `unreachable` || e?.type === `unauthorized` || e?.type === `incompatible`;
}
function Re(e) {
  return e?.type === `unauthorized`;
}
function ze(e) {
  return e?.type === `incompatible`;
}
function Be(e) {
  return e?.type === `healthy` ? e.version : void 0;
}
function Ve(e) {
  return e?.type === `healthy` ? e.hostname : void 0;
}
function He(e) {
  return e?.type === `healthy` ? 0 : K(e) ? 2 : 1;
}
function Ue(e) {
  return e === void 0 || e.type === `stopped` ? `unknown` : e.type === `auth` || e.type === `unauthorized` ? `auth` : e.type === `starting` ? `connecting` : e.type === `checking` ? e.managed ? `connecting` : `unknown` : e.type;
}
function We(e, t) {
  let n = t.map(t => {
    let n = e.entries.get(t.key);
    return {
      key: t.key,
      slot: n,
      next: Ge(n, t)
    };
  });
  return q(e, n.length === e.entries.size && n.every(e => e.next === e.slot) ? e.entries : new Map(n.map(e => [e.key, e.next])), n.flatMap(e => e.next.type === `checking` && e.next.attempt !== e.slot?.attempt ? [Y(e.key, e.next)] : []));
}
function Ge(e, t) {
  if (t.type === `staged`) return e?.type === `staged` && e.stage === t.stage ? e : {
    type: `staged`,
    stage: t.stage,
    attempt: e?.attempt ?? 0
  };
  let n = L(t.http);
  return !e || e.type === `staged` || e.endpoint.auth !== n ? {
    type: `checking`,
    endpoint: {
      http: t.http,
      auth: n,
      managed: t.managed
    },
    attempt: (e?.attempt ?? 0) + 1
  } : e.endpoint.managed === t.managed ? e : {
    ...e,
    endpoint: {
      ...e.endpoint,
      managed: t.managed
    }
  };
}
function Ke(e) {
  let t = [...e.entries].flatMap(([e, t]) => t.type === `settled` ? [{
    key: e,
    next: {
      ...t,
      type: `refreshing`,
      attempt: t.attempt + 1
    }
  }] : []);
  if (!t.length) return {
    state: e,
    effects: []
  };
  let n = new Map(e.entries);
  return t.forEach(e => n.set(e.key, e.next)), {
    state: {
      entries: n,
      waiters: e.waiters
    },
    effects: t.map(e => Y(e.key, e.next))
  };
}
function qe(e, t) {
  let n = [...e.entries].flatMap(([e, t]) => t.type === `staged` ? [] : [{
    key: e,
    next: t.type === `checking` ? {
      ...t,
      attempt: t.attempt + 1
    } : {
      ...t,
      type: `refreshing`,
      attempt: t.attempt + 1
    }
  }]);
  if (!n.length) return {
    state: e,
    effects: X([t])
  };
  let r = new Map(e.entries);
  return n.forEach(e => r.set(e.key, e.next)), {
    state: {
      entries: r,
      waiters: [...e.waiters, {
        resolve: t,
        targets: new Map(n.map(e => [e.key, e.next.attempt]))
      }]
    },
    effects: [...n.map(e => Y(e.key, e.next)), {
      type: `timer.start`,
      intervalMs: W
    }]
  };
}
function Je(e, t) {
  let n = e.entries.get(t.key);
  return !n || n.type !== `checking` && n.type !== `refreshing` || n.attempt !== t.attempt ? {
    state: e,
    effects: []
  } : q(e, new Map(e.entries).set(t.key, {
    type: `settled`,
    endpoint: n.endpoint,
    result: t.result,
    attempt: n.attempt
  }), [{
    type: `notify.probe`,
    probe: {
      key: t.key,
      auth: n.endpoint.auth,
      result: t.result
    }
  }]);
}
function q(e, t, n) {
  if (t === e.entries) return {
    state: e,
    effects: n
  };
  let r = e.waiters.map(e => {
      let n = [...e.targets].filter(([e, n]) => !Ye(t.get(e), n));
      return n.length === e.targets.size ? e : {
        resolve: e.resolve,
        targets: new Map(n)
      };
    }),
    i = {
      entries: t,
      waiters: r.filter(e => e.targets.size > 0)
    };
  return {
    state: i,
    effects: [...n, ...(!J(e) && J(i) ? [{
      type: `timer.start`,
      intervalMs: W
    }] : []), ...(J(e) && !J(i) ? [{
      type: `timer.stop`
    }] : []), ...X(r.flatMap(e => e.targets.size ? [] : [e.resolve]))]
  };
}
function Ye(e, t) {
  return !e || e.type === `staged` || e.type === `settled` && e.attempt >= t;
}
function J(e) {
  return [...e.entries.values()].some(e => e.type !== `staged`);
}
function Y(e, t) {
  return {
    type: `probe`,
    key: e,
    attempt: t.attempt,
    http: t.endpoint.http
  };
}
function X(e) {
  return e.length ? [{
    type: `waiters.resolve`,
    resolvers: e
  }] : [];
}
var Xe = 3e4,
  Ze = 2,
  Qe = 100,
  $e = 750,
  Z = new Map();
function et(e) {
  if (`timeout` in AbortSignal) try {
    return {
      signal: AbortSignal.timeout(e)
    };
  } catch {}
  let t = new AbortController(),
    n = setTimeout(() => t.abort(), e);
  return {
    signal: t.signal,
    clear: () => clearTimeout(n)
  };
}
function tt(e, t) {
  return new Promise((n, r) => {
    if (t?.aborted) {
      r(new DOMException(`Aborted`, `AbortError`));
      return;
    }
    let i = setTimeout(() => {
        t?.removeEventListener(`abort`, a), n();
      }, e),
      a = () => {
        clearTimeout(i), r(new DOMException(`Aborted`, `AbortError`));
      };
    t?.addEventListener(`abort`, a, {
      once: !0
    });
  });
}
function nt(e, t) {
  return t?.aborted ? !1 : e instanceof ce ? e.reason === `Transport` : !(e instanceof Error) || e.name === `AbortError` || e.name === `TimeoutError` ? !1 : e instanceof TypeError || /network|fetch|econnreset|econnrefused|enotfound|timedout/i.test(e.message);
}
var Q = {
  type: `unreachable`
};
async function rt(e, t, n) {
  let r = n?.signal ? void 0 : et(n?.timeoutMs ?? Xe),
    i = n?.signal ?? r?.signal,
    a = n?.retryCount ?? Ze,
    o = n?.retryDelayMs ?? Qe,
    s = e.password ? {
      Authorization: `Basic ${U({
        password: e.password
      })}`
    } : void 0,
    c = (e, t) => e >= a || !t ? Promise.resolve(Q) : tt(o * (e + 1), i).then(() => l(e + 1)).catch(() => Q),
    l = async n => {
      let r = await E({
        baseUrl: e.url,
        fetch: t,
        headers: s
      }).server.info({
        signal: i
      }).then(e => ({
        data: {
          type: `healthy`,
          version: e.version,
          hostname: e.hostname
        }
      })).catch(e => ({
        error: e
      }));
      return `data` in r ? r.data : i?.aborted ? Q : le(r.error) ? {
        type: `unauthorized`
      } : c(n, nt(r.error, i));
    };
  return l(0).finally(() => r?.clear?.());
}
function $() {
  let e = ne().fetch ?? globalThis.fetch;
  return t => {
    let n = L(t),
      r = Z.get(n),
      i = Date.now();
    if (r && r.fetch === e && i - r.at < $e) return r.promise;
    let a = rt(t, e).finally(() => {
      Z.get(n)?.promise === a && Z.set(n, {
        at: Date.now(),
        fetch: e,
        promise: a
      });
    });
    return Z.set(n, {
      at: i,
      fetch: e,
      promise: a
    }), a;
  };
}
var it = (e, t) => at(e, $(), t);
function at(a, c, l) {
  let [u, d] = n(G()),
    [f, p] = s({}),
    m,
    h = t => r(() => {
      let n = e(u),
        r = Ne(n, t);
      r.state.entries !== n.entries && p(o(Pe(r.state))), d(r.state), r.effects.forEach(e => {
        if (e.type === `probe`) {
          let t = t => h({
            type: `probe.settled`,
            key: e.key,
            attempt: e.attempt,
            result: t
          });
          Promise.try(() => c(e.http)).then(t, () => t(Q));
          return;
        }
        if (e.type === `notify.probe`) return l?.(e.probe);
        if (e.type === `waiters.resolve`) return e.resolvers.forEach(e => e());
        clearInterval(m), m = e.type === `timer.start` ? setInterval(() => h({
          type: `poll.due`
        }), e.intervalMs) : void 0;
      });
    });
  return i(() => {
    let t = a().map(ot);
    e(() => h({
      type: `servers.synced`,
      servers: t
    }));
  }), t(() => h({
    type: `disposed`
  })), {
    status: f,
    retry: () => new Promise(e => h({
      type: `retry.requested`,
      resolve: e
    }))
  };
}
function ot(e) {
  let t = F.key(e);
  return e.type === `plugin` ? e.status.type === `ready` ? {
    type: `endpoint`,
    key: t,
    http: e.status.http,
    managed: e.managed
  } : {
    type: `staged`,
    key: t,
    stage: e.status.type
  } : {
    type: `endpoint`,
    key: t,
    http: {
      url: e.http.url,
      password: e.http.password
    },
    managed: !1
  };
}
export { D as A, F as C, be as D, j as E, pe as O, I as S, A as T, Ce as _, K as a, Se as b, Re as c, Ue as d, Be as f, Me as g, je as h, Le as i, me as j, ge as k, He as l, U as m, $ as n, Ie as o, Ae as p, it as r, ze as s, rt as t, Ve as u, Te as v, xe as w, we as x, Ee as y };
