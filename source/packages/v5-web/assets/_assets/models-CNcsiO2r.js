import { v as e, y as t } from "./solid-DqNkeKnl.js";
import { Nt as n, Pt as r, a as i, n as a } from "./current-BIhNefvl.js";
import { Fi as o, Ii as s, Ra as c } from "./dist-B9YgRPxJ.js";
import { t as l } from "./helper-lIsiF35T.js";
function u(t) {
  let n = r(),
    i = a();
  e(() => {
    if (n.connection.status() !== `connected`) return;
    let e = t();
    (async () => {
      let t = e ? {
        directory: e
      } : void 0;
      t || (await i.location.syncInfo()), await i.location.integration.sync(t ?? i.location.default());
    })().catch(() => void 0);
  });
  let o = () => {
    let e = t();
    return e ? {
      directory: e
    } : void 0;
  };
  return {
    ready: () => i.location.integration.list(o()) !== void 0,
    list: () => i.location.integration.list(o()) ?? []
  };
}
var d = [`opencode-go`, `opencode`, `pollinations`, `ovhcloud`, `kilo-free`, `vireonix`, `jarvisclaw`, `apisfreellm`, `beaverai`, `llm7`, `aihorde`, `aihorde-native`, `yqcloud`, `deepai-chat`, `chat-public`, `anthropic`, `github-copilot`, `google`, `openrouter`, `vercel`],
  f = {
    all: new Map(),
    connected: [],
    default: {}
  },
  p = new Set(d);
function m(i) {
  let l = a(),
    d = r(),
    m = () => {
      let e = i();
      return e ? {
        directory: e
      } : void 0;
    };
  e(() => {
    if (d.connection.status() !== `connected`) return;
    let e = m();
    (async () => {
      e || (await l.location.syncInfo());
      let t = e ?? l.location.default();
      await Promise.all([l.location.provider.sync(t), l.location.model.sync(t)]);
    })().catch(() => void 0);
  });
  let h = u(i),
    g = t(() => {
      let e = m(),
        t = l.location.provider.list(e),
        r = l.location.model.list(e);
      return !t || !r ? f : n(t, r);
    }),
    _ = () => {
      let e = m();
      return l.location.provider.list(e) !== void 0 && l.location.model.list(e) !== void 0;
    };
  return {
    ready: _,
    all: () => g().all,
    default: () => g().default,
    popular: () => {
      let e = h.list().filter(e => p.has(e.id)).map(e => ({
          id: e.id,
          name: e.name
        })),
        t = new Set(e.map(e => e.id));
      return c(g().all, s(([, e]) => e), o(e => p.has(e.id) && !t.has(e.id)), s(e => ({
        id: e.id,
        name: e.name
      })), t => [...e, ...t]);
    },
    connected: () => {
      let e = new Set(g().connected);
      return c(g().all, s(([, e]) => e), o(t => e.has(t.id)), e => Array.from(e));
    },
    anyConnection: () => {
      if (!(!h.ready() || !_())) return h.list().some(e => e.connections.length > 0) ? !0 : g().connected.some(e => e !== `opencode` && Object.keys(g().all.get(e)?.models ?? {}).length > 0);
    },
    paid: () => {
      let e = new Set(g().connected);
      return [...o(g().all, ([t]) => e.has(t) && (t !== `opencode` || Object.values(g().all.get(t)?.models ?? {}).some(e => e.cost?.input)))];
    }
  };
}
var h = 5,
  g = 262974.6 * 60 * 1e3;
function _(e) {
  return `${e.providerID}:${e.modelID}`;
}
var v = new Set(["opencode", "pollinations", "beaverai", "ovhcloud", "kilo-free", "vireonix", "jarvisclaw", "apisfreellm", "miklium"]),
  y = e => v.has(e.provider.id) && (!e.cost || e.cost.input === 0);
function b(e) {
  return [...Map.groupBy(e, e => e.provider.id).values()].flatMap(e => [...Map.groupBy(e, e => `${e.family}:${y(e)}`).values()].map(e => {
    let t = e.reduce((e, t) => t.release_date > e.release_date ? t : e);
    return {
      modelID: t.id,
      providerID: t.provider.id
    };
  }));
}
function x(e) {
  let t = new Set();
  return e.filter(e => {
    let n = _(e);
    return !t.has(n) && (t.add(n), !0);
  });
}
var S = e => {
    let n = m(() => e()),
      r = i().models,
      a = r.store,
      o = r.set,
      s = t(() => n.connected().flatMap(e => Object.values(e.models).map(t => ({
        ...t,
        provider: e
      })))),
      c = t(() => new Map(s().map(e => [_({
        providerID: e.provider.id,
        modelID: e.id
      }), Date.parse(e.release_date)]))),
      l = t(() => b(s().filter(e => {
        let t = c().get(_({
          providerID: e.provider.id,
          modelID: e.id
        })) ?? NaN;
        return Math.abs(Date.now() - t) < g;
      }))),
      u = t(() => new Set(l().map(e => _(e)))),
      d = t(() => new Set(s().filter(y).map(e => _({
        providerID: e.provider.id,
        modelID: e.id
      })))),
      f = t(() => {
        let e = new Map();
        for (let t of a.user) e.set(`${t.providerID}:${t.modelID}`, t.visibility);
        return e;
      }),
      p = t(() => s().map(e => ({
        ...e,
        name: e.name.replace(`(latest)`, ``).trim(),
        latest: e.name.includes(`(latest)`)
      }))),
      v = t(() => new Map(p().map(e => [_({
        providerID: e.provider.id,
        modelID: e.id
      }), e]))),
      S = e => v().get(_(e));
    function C(e, t) {
      let n = a.user.findIndex(t => t.modelID === e.modelID && t.providerID === e.providerID);
      if (n >= 0) {
        o(`user`, n, e => ({
          ...e,
          visibility: t
        }));
        return;
      }
      o(`user`, a.user.length, {
        ...e,
        visibility: t
      });
    }
    let w = e => {
        let t = _(e),
          n = f().get(t);
        return n === `hide` ? !1 : n === `show` || u().has(t) || d().has(t) ? !0 : !Number.isFinite(c().get(t) ?? NaN);
      },
      T = (e, t) => {
        C(e, t ? `show` : `hide`);
      },
      E = e => {
        let t = x([e, ...a.recent]);
        t.length > h && t.pop(), o(`recent`, t);
      },
      D = e => {
        let t = _(e),
          n = a.favorite.filter(e => _(e) !== t);
        o(`favorite`, n.length === a.favorite.length ? [{
          providerID: e.providerID,
          modelID: e.modelID
        }, ...n] : n);
      },
      O = e => `${e.providerID}/${e.modelID}`;
    return {
      ready: r.ready,
      list: p,
      find: S,
      visible: w,
      setVisibility: T,
      recent: {
        list: r.recent,
        push: E
      },
      favorite: {
        list: r.favorite,
        toggle: D
      },
      variant: {
        get: e => a.variant?.[O(e)],
        set: (e, t) => {
          let n = O(e);
          if (!a.variant) {
            o(`variant`, {
              [n]: t ?? `default`
            });
            return;
          }
          o(`variant`, n, t ?? `default`);
        }
      }
    };
  },
  {
    use: C,
    provider: w
  } = l({
    name: `Models`,
    gate: !1,
    init: (e = {}) => S(() => e.directory)
  });
export { d as a, m as i, y as n, u as o, C as r, w as t };
