import { C as e, H as t, P as n, T as r, f as i, k as a } from "./solid-DqNkeKnl.js";
import { a as o, r as s, t as c } from "./store-Dd_eI9Ib.js";
import { $ as l, Gt as u, H as d, X as ee, Xt as f, Y as p, Zt as m, at as h, cn as g, dt as _, et as v, ft as y, nn as b, qt as te, xt as x } from "./dist-B9YgRPxJ.js";
import { n as S } from "./eventListener-DveANrYu.js";
import { t as C } from "./uuid-DhWL7h7D.js";
import { r as w } from "./path-m0dFCAHb.js";
import { n as T } from "./core-BXqU3ikT.js";
import { r as E } from "./gui-B_ZczzYZ.js";
import { S as ne, b as re, y as ie } from "./index-DwT3m3xH.js";
import { a as D, i as O, o as k, r as ae, s as A } from "./comment-DwrXZ4V9.js";
function oe(e) {
  let t = e.client,
    n = C(),
    r = {
      closed: !1
    },
    i = e.listen(n, t => {
      r.closed || e.listener(t);
    }),
    a = t.register({
      binding: n,
      ...e.target
    });
  return a.then(() => {
    r.closed || e.accepted();
  }, t => {
    r.closed || e.failed(t);
  }), {
    load(e) {
      r.closed || a.then(() => t.load({
        binding: n,
        tabID: e
      })).catch(() => void 0);
    },
    command: e => a.then(() => t.command({
      binding: n,
      command: e
    })),
    inspect(e, i) {
      r.closed || a.then(() => t.inspect({
        binding: n,
        tabID: e,
        enabled: i
      })).catch(() => void 0);
    },
    highlight(e, i) {
      r.closed || a.then(() => t.highlight(i === void 0 ? {
        binding: n,
        tabID: e
      } : {
        binding: n,
        tabID: e,
        ref: i
      })).catch(() => void 0);
    },
    zoom(e, i) {
      r.closed || a.then(() => t.zoom({
        binding: n,
        tabID: e,
        zoom: i
      })).catch(() => void 0);
    },
    site: e => a.then(() => t.site({
      binding: n,
      tabID: e
    })),
    clearSite: e => a.then(() => t.clearSite({
      binding: n,
      tabID: e
    })),
    close() {
      r.closed || (r.closed = !0, i(), a.then(() => t.close({
        binding: n
      })).catch(() => void 0));
    }
  };
}
function se(e) {
  return e instanceof Error && `code` in e && e.code === `unavailable`;
}
function ce(e, t) {
  return `file://${w(`${e.root.replaceAll(`\\`, `/`).replace(/\/+$/, ``)}/${t}`)}`;
}
var j = e => _.check(m(1), f(e)),
  M = e => _.check(f(e)),
  N = j(128),
  le = 24576,
  P = y({
    ref: D,
    selector: M(2048),
    label: M(512),
    role: g(M(128)),
    name: g(M(512)),
    text: g(M(512)),
    rect: y({
      x: p,
      y: p,
      width: p,
      height: p
    })
  }),
  F = x([y({
    type: l(`focus`),
    tabID: A
  }), y({
    type: l(`preview`),
    path: j(2048)
  }), y({
    type: l(`state`),
    state: h(k),
    error: g(_)
  }), y({
    type: l(`embed`),
    tabID: A,
    embed: j(256)
  }), y({
    type: l(`inspect`),
    tabID: A,
    active: d,
    element: g(P)
  }), y({
    type: l(`page`),
    tabID: A,
    icon: g(M(le).check(b(`data:image/`))),
    zoom: p.check(u({
      minimum: .25,
      maximum: 5
    }))
  }), y({
    type: l(`focused`),
    tabID: A
  }), y({
    type: l(`shortcut`),
    key: j(64),
    code: M(64),
    ctrl: d,
    meta: d,
    shift: d,
    alt: d
  })]);
v([`browser.pane.unsupported`, `browser.pane.replaced`, `browser.pane.suspended`, `browser.pane.missing`, `browser.pane.registration.closed`]);
var ue = T.define({
    id: `browser.pane`,
    methods: {
      register: {
        input: y({
          binding: N,
          server: j(16384),
          session: j(256).check(b(`ses`)),
          restore: g(k)
        })
      },
      load: {
        input: y({
          binding: N,
          tabID: A
        })
      },
      command: {
        input: y({
          binding: N,
          command: O
        })
      },
      inspect: {
        input: y({
          binding: N,
          tabID: A,
          enabled: d
        })
      },
      highlight: {
        input: y({
          binding: N,
          tabID: A,
          ref: g(D)
        })
      },
      zoom: {
        input: y({
          binding: N,
          tabID: A,
          zoom: v([`in`, `out`, `reset`])
        })
      },
      site: {
        input: y({
          binding: N,
          tabID: A
        }),
        output: y({
          cookies: ee.check(te(0))
        })
      },
      clearSite: {
        input: y({
          binding: N,
          tabID: A
        })
      },
      close: {
        input: y({
          binding: N
        })
      }
    },
    events: {
      event: y({
        binding: _,
        event: F
      })
    }
  }),
  de = 2e4,
  fe = 1e3,
  pe = 3e4,
  I = () => ({
    status: `none`
  });
function me(e) {
  return {
    status: `open`,
    ipc: e,
    issued: 0,
    unsupported: {},
    sessions: {}
  };
}
function he(e, t) {
  if (e.status === `disposed`) return {
    state: e,
    effects: []
  };
  if (t.type === `disposed`) return Ee(e);
  if (t.type === `ipc.changed`) return De(e, t.ipc);
  if (t.type === `server.changed`) return Oe(e, t.serverID);
  if (t.type === `session.attached`) return z(e, t);
  if (t.type === `session.removed`) return B(e, t.sessionKeys);
  if (t.type === `session.routed`) return V(e, t.sessionKey);
  let n = e.sessions[t.sessionKey];
  return n ? H(e, t.sessionKey, n, t) : {
    state: e,
    effects: []
  };
}
function L(e, t) {
  return e.status === `open` && !e.unsupported[t];
}
function R(e, t) {
  return e.status === `open` ? e.sessions[t] : void 0;
}
function ge(e, t) {
  let n = R(e, t);
  return !!n && (n.phase.status === `ready` || n.browser !== null);
}
function _e(e, t) {
  if (e.status === `disposed`) return !1;
  let n = e.sessions[t.key];
  if (!n) return !e.unsupported[t.server.id] && t.server.compatible && !t.pending;
  if (n.browser || n.error) return !1;
  let r = n.phase;
  return r.status === `registering` || r.status === `ready` || r.status === `suspended` && r.reason === `ipc` && e.ipc.status === `pending`;
}
function ve(e, t, n) {
  return _e(e, t) ? n : ge(e, t.key) ? R(e, t.key)?.browser?.tabs.flatMap(e => n.includes(e.id) ? [e.id] : []) ?? [] : [];
}
function ye(e, t) {
  return R(e, t)?.browser ?? null;
}
function be(e, t, n) {
  return ye(e, t)?.tabs.find(e => e.id === n);
}
function xe(e, t) {
  return R(e, t)?.phase.status === `suspended`;
}
function Se(e, t) {
  return R(e, t)?.error;
}
function Ce(e, t, n) {
  return R(e, t)?.embeds[n];
}
function we(e, t) {
  let n = R(e, t)?.phase;
  return n?.status === `registering` || n?.status === `ready` ? n.attempt : void 0;
}
function Te(e, t) {
  let n = R(e, t)?.addressFocus;
  return n?.status === `ready` ? n.tabID : void 0;
}
function Ee(e) {
  return {
    state: {
      status: `disposed`
    },
    effects: [...$(e.sessions).flatMap(([e, t]) => [...Z(e, t.phase), Pe(e)]), ...Object.keys(e.unsupported).map(e => ({
      type: `unwatch-server`,
      serverID: e
    }))]
  };
}
function De(e, t) {
  let n = e.ipc;
  if (n.status === t.status && (n.status !== `active` || t.status !== `active` || n.generation === t.generation)) return {
    state: e,
    effects: []
  };
  let r = n.status === `active`;
  return $(e.sessions).reduce((e, [n, i]) => {
    let a = i.phase,
      o = a.status === `registering` || a.status === `ready` || a.status === `backoff`,
      s = a.status === `suspended` && a.reason === `ipc`;
    if (t.status !== `active`) return o ? Q(e.state, n, J(i, `ipc`), [...e.effects, ...Z(n, a)]) : e;
    if (!s && !(r && o)) return e;
    let c = e.state.issued + 1;
    return Q(e.state, n, {
      ...i,
      phase: {
        status: `registering`,
        attempt: c,
        attempts: 0
      },
      embeds: {},
      error: void 0
    }, [...e.effects, ...Z(n, a), ...X(n, c, i.browser)], c);
  }, {
    state: {
      ...e,
      ipc: t
    },
    effects: []
  });
}
function Oe(e, t) {
  return e.unsupported[t] ? {
    state: {
      ...e,
      unsupported: Object.fromEntries(Object.entries(e.unsupported).filter(e => e[0] !== t))
    },
    effects: [{
      type: `unwatch-server`,
      serverID: t
    }]
  } : {
    state: e,
    effects: []
  };
}
function z(e, t) {
  return e.unsupported[t.serverID] || e.sessions[t.sessionKey] ? {
    state: e,
    effects: []
  } : Q(e, t.sessionKey, {
    serverID: t.serverID,
    phase: {
      status: `idle`
    },
    browser: null,
    embeds: {},
    error: void 0,
    strip: {
      located: t.located,
      mirrored: [],
      prune: !1,
      focus: void 0
    },
    addressFocus: I()
  });
}
function B(e, t) {
  let n = $(e.sessions).filter(e => t.includes(e[0]));
  return n.length === 0 ? {
    state: e,
    effects: []
  } : {
    state: {
      ...e,
      sessions: Object.fromEntries($(e.sessions).filter(e => !t.includes(e[0])))
    },
    effects: n.flatMap(([e, t]) => [...Z(e, t.phase), Pe(e)])
  };
}
function V(e, t) {
  let n = $(e.sessions).filter(([e, n]) => e !== t && n.addressFocus.status !== `none`);
  return n.length === 0 ? {
    state: e,
    effects: []
  } : {
    state: {
      ...e,
      sessions: {
        ...e.sessions,
        ...Object.fromEntries(n.map(([e, t]) => [e, {
          ...t,
          addressFocus: I()
        }]))
      }
    },
    effects: []
  };
}
function H(e, t, n, r) {
  let i = n.phase;
  switch (r.type) {
    case `session.located`:
      return U(e, t, n, r.located);
    case `session.wake`:
      return W(e, t, n, !1);
    case `session.created`:
      return W(e, t, n, !0);
    case `session.command`:
      return G(e, t, n, r);
    case `command.settled`:
      {
        let i = n.addressFocus;
        return i.status !== `opening` || i.request !== r.request ? {
          state: e,
          effects: []
        } : Q(e, t, {
          ...n,
          addressFocus: {
            ...i,
            settled: !0
          }
        });
      }
    case `command.failed`:
      return ke(e, t, n, r);
    case `address.focused`:
      return n.addressFocus.status !== `ready` || n.addressFocus.tabID !== r.tabID ? {
        state: e,
        effects: []
      } : Q(e, t, {
        ...n,
        addressFocus: I()
      });
    case `register.accepted`:
      return i.status !== `registering` || i.attempt !== r.attempt ? {
        state: e,
        effects: []
      } : Q(e, t, {
        ...n,
        phase: {
          status: `ready`,
          attempt: i.attempt
        }
      }, [{
        type: `cancel-register-timeout`,
        sessionKey: t
      }]);
    case `register.failed`:
      return i.status !== `registering` || i.attempt !== r.attempt ? {
        state: e,
        effects: []
      } : r.unavailable ? Q(e, t, J(n, `ipc`), Z(t, i)) : r.closed ? {
        state: e,
        effects: []
      } : K(e, t, n, i);
    case `register.timed-out`:
      return i.status !== `registering` || i.attempt !== r.attempt ? {
        state: e,
        effects: []
      } : K(e, t, n, i);
    case `retry.due`:
      {
        if (i.status !== `backoff` || i.attempt !== r.attempt) return {
          state: e,
          effects: []
        };
        if (e.ipc.status !== `active`) return Q(e, t, J(n, `ipc`));
        let a = e.issued + 1;
        return Q(e, t, {
          ...n,
          phase: {
            status: `registering`,
            attempt: a,
            attempts: i.attempts
          },
          embeds: {},
          error: void 0
        }, X(t, a, n.browser), a);
      }
    case `pane.state`:
      return Ae(e, t, n, r);
    case `pane.embed`:
      return !Y(i, r.attempt) || n.embeds[r.tabID] === r.embed ? {
        state: e,
        effects: []
      } : Q(e, t, {
        ...n,
        embeds: {
          ...n.embeds,
          [r.tabID]: r.embed
        }
      });
    case `pane.focus`:
      return Y(i, r.attempt) ? n.strip.located ? {
        state: e,
        effects: [{
          type: `focus-strip-tab`,
          sessionKey: t,
          tabID: r.tabID
        }]
      } : Q(e, t, {
        ...n,
        strip: {
          ...n.strip,
          focus: r.tabID
        }
      }) : {
        state: e,
        effects: []
      };
  }
}
function U(e, t, n, r) {
  let i = n.strip;
  if (i.located === r) return {
    state: e,
    effects: []
  };
  if (!r) return Q(e, t, {
    ...n,
    strip: {
      ...i,
      located: !1
    }
  });
  let a = n.browser?.tabs.map(e => e.id),
    o = i.focus;
  return Q(e, t, {
    ...n,
    strip: {
      located: !0,
      mirrored: a ?? [],
      prune: !1,
      focus: void 0
    }
  }, [...(a ? je(t, a, i.mirrored, i.prune) : []), ...(o && a?.includes(o) ? [{
    type: `focus-strip-tab`,
    sessionKey: t,
    tabID: o
  }] : [])]);
}
function W(e, t, n, r) {
  let i = n.phase;
  if (i.status === `registering` || i.status === `ready` || i.status === `backoff` || i.status === `blocked` && (i.reason === `replaced` || !r)) return {
    state: e,
    effects: []
  };
  if (e.ipc.status !== `active`) return i.status === `suspended` && i.reason === `ipc` ? {
    state: e,
    effects: []
  } : Q(e, t, J(n, `ipc`));
  let a = e.issued + 1,
    o = i.status === `blocked` ? null : n.browser;
  return Q(e, t, {
    ...n,
    phase: {
      status: `registering`,
      attempt: a,
      attempts: 0
    },
    embeds: {},
    error: void 0
  }, X(t, a, o), a);
}
function G(e, t, n, r) {
  let i = n.phase,
    a = e.issued + 1,
    o = r.focusAddress ? {
      status: `opening`,
      request: a,
      known: n.browser?.tabs.map(e => e.id) ?? [],
      settled: !1
    } : n.addressFocus;
  if (i.status === `registering` || i.status === `ready`) return Q(e, t, {
    ...n,
    error: void 0,
    addressFocus: o
  }, [{
    type: `send-command`,
    sessionKey: t,
    attempt: i.attempt,
    request: a,
    action: r.action
  }], a);
  if (i.status === `backoff` || i.status === `blocked`) {
    let r = i.status === `blocked` && i.reason === `replaced` ? `browser.pane.replaced` : `browser.pane.unavailable`;
    return Q(e, t, {
      ...n,
      error: void 0,
      addressFocus: I()
    }, [{
      type: `reject-command`,
      sessionKey: t,
      request: a,
      error: r,
      unavailable: !1
    }], a);
  }
  if (e.ipc.status !== `active`) return Q(e, t, {
    ...J(n, `ipc`),
    addressFocus: I()
  }, [{
    type: `reject-command`,
    sessionKey: t,
    request: a,
    error: `browser.pane.unavailable`,
    unavailable: !0
  }], a);
  let s = a + 1;
  return Q(e, t, {
    ...n,
    phase: {
      status: `registering`,
      attempt: s,
      attempts: 0
    },
    embeds: {},
    error: void 0,
    addressFocus: o
  }, [...X(t, s, n.browser), {
    type: `send-command`,
    sessionKey: t,
    attempt: s,
    request: a,
    action: r.action
  }], s);
}
function ke(e, t, n, r) {
  let i = n.addressFocus.status === `opening` && n.addressFocus.request === r.request ? I() : n.addressFocus;
  if (r.unavailable) {
    let a = r.attempt === void 0 ? void 0 : Y(n.phase, r.attempt);
    return a ? Q(e, t, J(n, `ipc`), Z(t, a)) : i === n.addressFocus ? {
      state: e,
      effects: []
    } : Q(e, t, {
      ...n,
      addressFocus: i
    });
  }
  let a = n.phase.status === `blocked` && n.phase.reason === `replaced`;
  return Q(e, t, {
    ...n,
    error: a ? `browser.pane.replaced` : r.error,
    addressFocus: i
  });
}
function Ae(e, t, n, r) {
  let i = Y(n.phase, r.attempt);
  if (!i) return {
    state: e,
    effects: []
  };
  if (r.error === `browser.pane.unsupported`) {
    let t = n.serverID,
      r = $(e.sessions).filter(e => e[1].serverID === t);
    return {
      state: {
        ...e,
        unsupported: {
          ...e.unsupported,
          [t]: !0
        },
        sessions: Object.fromEntries($(e.sessions).filter(e => e[1].serverID !== t))
      },
      effects: [...r.flatMap(([e, t]) => [...Z(e, t.phase), Pe(e)]), {
        type: `watch-server`,
        serverID: t
      }]
    };
  }
  if (r.error === `browser.pane.replaced` || r.error === `browser.pane.missing`) {
    let a = r.error === `browser.pane.replaced`;
    return Q(e, t, {
      ...n,
      phase: {
        status: `blocked`,
        reason: a ? `replaced` : `missing`
      },
      browser: null,
      embeds: {},
      error: a ? r.error : void 0,
      strip: {
        located: n.strip.located,
        mirrored: [],
        prune: !1,
        focus: void 0
      },
      addressFocus: I()
    }, Z(t, i));
  }
  if (r.error === `browser.pane.registration.closed`) return K(e, t, n, i);
  if (r.error === `browser.pane.suspended`) {
    let a = r.state ?? n.browser,
      o = r.state ? q(t, n.strip, a, !1) : void 0;
    return Q(e, t, {
      ...J(n, `idle`, a),
      strip: o?.strip ?? n.strip
    }, [...Z(t, i), ...(o?.effects ?? [])]);
  }
  let a = q(t, n.strip, r.state, !0);
  return Q(e, t, {
    ...n,
    phase: {
      status: `ready`,
      attempt: i.attempt
    },
    browser: r.state,
    error: r.error,
    strip: a.strip,
    addressFocus: Me(n.addressFocus, r.state)
  }, [...(i.status === `registering` ? [{
    type: `cancel-register-timeout`,
    sessionKey: t
  }] : []), ...a.effects, ...(r.state ? [{
    type: `record-history`,
    sessionKey: t
  }] : [])]);
}
function K(e, t, n, r) {
  let i = r.status === `registering` ? r.attempts : 0,
    a = e.issued + 1;
  return Q(e, t, {
    ...n,
    phase: {
      status: `backoff`,
      attempt: a,
      attempts: i + 1
    },
    embeds: {},
    error: void 0,
    addressFocus: I()
  }, [...Z(t, r), {
    type: `schedule-retry`,
    sessionKey: t,
    attempt: a,
    delayMs: Math.min(pe, fe * 2 ** i)
  }], a);
}
function q(e, t, n, r) {
  if (!n) return {
    strip: {
      located: t.located,
      mirrored: [],
      prune: !1,
      focus: void 0
    },
    effects: []
  };
  let i = n.tabs.map(e => e.id);
  return t.located ? {
    strip: {
      ...t,
      mirrored: i
    },
    effects: je(e, i, t.mirrored, r)
  } : {
    strip: {
      ...t,
      prune: t.prune || r,
      focus: t.focus && i.includes(t.focus) ? t.focus : void 0
    },
    effects: []
  };
}
function je(e, t, n, r) {
  let i = t.filter(e => !n.includes(e));
  return !r && i.length === 0 ? [] : [{
    type: `sync-strip`,
    sessionKey: e,
    keep: r ? t : void 0,
    open: i
  }];
}
function Me(e, t) {
  if (e.status === `none`) return e;
  let n = t?.tabs ?? [];
  if (e.status === `ready`) {
    let t = n.find(t => t.id === e.tabID);
    return t && Ne(t) ? e : I();
  }
  let r = n.filter(t => !e.known.includes(t.id));
  if (r.length === 0) return e.settled ? I() : e;
  let i = r.find(Ne);
  return i ? {
    status: `ready`,
    tabID: i.id
  } : I();
}
function Ne(e) {
  return !e.url || e.url === `about:blank`;
}
function J(e, t, n = e.browser) {
  return {
    ...e,
    phase: {
      status: `suspended`,
      reason: t
    },
    browser: n,
    embeds: {},
    error: void 0,
    addressFocus: I()
  };
}
function Y(e, t) {
  return (e.status === `registering` || e.status === `ready`) && e.attempt === t ? e : void 0;
}
function X(e, t, n) {
  return [{
    type: `open-registration`,
    sessionKey: e,
    attempt: t,
    restore: n ?? void 0
  }, {
    type: `schedule-register-timeout`,
    sessionKey: e,
    attempt: t,
    delayMs: de
  }];
}
function Z(e, t) {
  return t.status === `registering` ? [{
    type: `cancel-register-timeout`,
    sessionKey: e
  }, {
    type: `close-registration`,
    sessionKey: e,
    attempt: t.attempt
  }] : t.status === `ready` ? [{
    type: `close-registration`,
    sessionKey: e,
    attempt: t.attempt
  }] : t.status === `backoff` ? [{
    type: `cancel-retry`,
    sessionKey: e
  }] : [];
}
function Pe(e) {
  return {
    type: `detach`,
    sessionKey: e
  };
}
function Q(e, t, n, r = [], i = e.issued) {
  return {
    state: {
      ...e,
      issued: i,
      sessions: {
        ...e.sessions,
        [t]: n
      }
    },
    effects: r
  };
}
function $(e) {
  return Object.entries(e).filter(e => e[1] !== void 0);
}
function Fe(l) {
  let u = l.sessions,
    d = l.layout,
    ee = l.links,
    f = l.use(ue),
    p = () => {
      let e = f();
      return e.status === `active` ? e.value : void 0;
    },
    m = () => {
      let e = f();
      return e.status === `active` ? {
        status: `active`,
        generation: e.generation
      } : {
        status: e.status
      };
    },
    h = a(),
    g = l.stores.history,
    [_, v] = c({
      machine: me(t(m)),
      pages: {}
    }),
    y = () => _.machine,
    [b, te] = r([]),
    x = new Map(),
    C = new Map(),
    w = new Map(),
    T = new Map(),
    D = new Map(),
    O = new Map(),
    k = new Map(),
    A = new Map(),
    j = e => `${l.id}:${e}`,
    M = e => e === `browser.pane.replaced` ? l.t(`replaced`) : e === `browser.address.credentials` ? l.t(`refused.credentials`) : e === `browser.address.workspace` ? l.t(`refused.workspace`) : e === `browser.address.web` ? l.t(`refused.web`) : l.t(`common.requestFailed`),
    N = e => {
      let n = t(() => o(_.machine)),
        r = he(n, e);
      r.state !== n && v(`machine`, s(structuredClone(r.state))), r.effects.forEach(le);
    },
    le = e => {
      if (e.type === `open-registration`) return de(e);
      if (e.type === `close-registration`) {
        let t = C.get(e.sessionKey);
        if (t?.attempt !== e.attempt) return;
        C.delete(e.sessionKey), t.registration.close();
        return;
      }
      if (e.type === `schedule-register-timeout`) return P(w, e.sessionKey, e.delayMs, () => N({
        type: `register.timed-out`,
        sessionKey: e.sessionKey,
        attempt: e.attempt
      }));
      if (e.type === `cancel-register-timeout`) return F(w, e.sessionKey);
      if (e.type === `schedule-retry`) return P(T, e.sessionKey, e.delayMs, () => N({
        type: `retry.due`,
        sessionKey: e.sessionKey,
        attempt: e.attempt
      }));
      if (e.type === `cancel-retry`) return F(T, e.sessionKey);
      if (e.type === `send-command`) return pe(e);
      if (e.type === `reject-command`) return queueMicrotask(() => N({
        type: `command.failed`,
        sessionKey: e.sessionKey,
        attempt: void 0,
        request: e.request,
        error: e.error,
        unavailable: e.unavailable
      }));
      if (e.type === `sync-strip`) return I(e);
      if (e.type === `focus-strip-tab`) {
        let t = x.get(e.sessionKey)?.ref;
        t && d.open(j(e.tabID), t, {
          tab: `select`
        });
        return;
      }
      if (e.type === `record-history`) return R(e.sessionKey);
      if (e.type === `detach`) return De(e.sessionKey);
      if (e.type === `watch-server`) return Oe(e.serverID);
      D.get(e.serverID)?.(), D.delete(e.serverID);
    },
    P = (e, t, n, r) => {
      F(e, t), e.set(t, setTimeout(() => {
        e.delete(t), r();
      }, n));
    },
    F = (e, t) => {
      clearTimeout(e.get(t)), e.delete(t);
    },
    de = e => {
      let t = e.sessionKey,
        n = e.attempt,
        r = x.get(t),
        i = p();
      if (!r) return;
      if (!i) return N({
        type: `register.failed`,
        sessionKey: t,
        attempt: n,
        unavailable: !0,
        closed: !1
      });
      C.get(t)?.registration.close();
      let a = {
        server: r.ref.server.id,
        session: r.ref.id
      };
      C.set(t, {
        attempt: n,
        registration: oe({
          client: i,
          listen(e, t) {
            return O.set(e, t), () => void O.delete(e);
          },
          target: e.restore ? {
            ...a,
            restore: e.restore
          } : a,
          accepted: () => N({
            type: `register.accepted`,
            sessionKey: t,
            attempt: n
          }),
          failed: e => N({
            type: `register.failed`,
            sessionKey: t,
            attempt: n,
            unavailable: se(e),
            closed: e instanceof Error && e.message === `browser.pane.registration.closed`
          }),
          listener: e => fe(r, n, e)
        })
      });
    },
    fe = (e, t, n) => {
      let r = e.ref.key;
      if (n.type === `state`) return N({
        type: `pane.state`,
        sessionKey: r,
        attempt: t,
        state: n.state,
        error: n.error
      });
      if (n.type === `embed`) return N({
        type: `pane.embed`,
        sessionKey: r,
        attempt: t,
        tabID: n.tabID,
        embed: n.embed
      });
      if (n.type === `focus`) return N({
        type: `pane.focus`,
        sessionKey: r,
        attempt: t,
        tabID: n.tabID
      });
      if (n.type === `preview`) return q(e, n.path);
      if (n.type === `inspect`) return k.get(r)?.forEach(e => e(n));
      if (n.type === `page`) return Ee(r, n);
      if (u.current()?.key === r) {
        if (n.type === `shortcut`) return b()[0]?.press(n);
        b()[0]?.focused();
      }
    },
    pe = e => {
      let t = e.sessionKey,
        n = C.get(t);
      if (n?.attempt !== e.attempt) return queueMicrotask(() => N({
        type: `command.failed`,
        sessionKey: t,
        attempt: e.attempt,
        request: e.request,
        error: `browser.pane.unavailable`,
        unavailable: !0
      }));
      n.registration.command(e.action).then(() => N({
        type: `command.settled`,
        sessionKey: t,
        request: e.request
      }), n => N({
        type: `command.failed`,
        sessionKey: t,
        attempt: e.attempt,
        request: e.request,
        error: n instanceof Error && n.message ? n.message : `browser.command.failed`,
        unavailable: se(n)
      }));
    },
    I = e => {
      let t = x.get(e.sessionKey)?.ref;
      if (!t) return;
      let n = e.keep ? new Set(e.keep) : void 0;
      i(() => {
        n && d.stored(t).filter(e => !n.has(e)).forEach(e => d.close(j(e), t)), e.open.forEach(e => {
          d.state(j(e), t) === `closed` && d.open(j(e), t, {
            tab: `append`
          });
        });
      });
    },
    R = e => {
      let t = y(),
        n = t.status === `open` ? t.sessions[e] : void 0;
      n?.browser?.tabs.forEach(t => {
        if (t.loading || t.loadError || !n.embeds[t.id] || !ie(t.url)) return;
        let r = `${t.url}\n${t.title}`;
        A.get(`${e}\n${t.id}`) !== r && (A.set(`${e}\n${t.id}`, r), g.set({
          visits: re(g.value.visits, {
            url: t.url,
            title: t.title
          }, _.pages[e]?.[t.id]?.icon)
        }));
      });
    },
    Ee = (e, t) => {
      v(`pages`, e, e => ({
        ...e,
        [t.tabID]: t.icon ? {
          icon: t.icon,
          zoom: t.zoom
        } : {
          zoom: t.zoom
        }
      }));
      let n = be(y(), e, t.tabID)?.url,
        r = n && t.icon ? ne(g.value.visits, n, t.icon) : void 0;
      r && g.set({
        visits: r
      });
    },
    De = e => {
      let t = x.get(e);
      x.delete(e), t?.dispose(), Array.from(A.keys()).filter(t => t.startsWith(`${e}\n`)).forEach(e => A.delete(e)), v(`pages`, e, void 0);
    },
    Oe = r => {
      D.get(r)?.();
      let i = () => queueMicrotask(() => N({
          type: `server.changed`,
          serverID: r
        })),
        a = () => u.list().find(e => e.server.id === r)?.server,
        o = t(a)?.data;
      if (!o) return i();
      D.set(r, e(e => (E(() => a()?.data, e => {
        if (e !== o) return i();
        n(e.on(`server.connected`, i)), n(e.on(`plugin.updated`, i));
      }, {
        otherwise: i
      }), e), h));
    };
  E(f, e => e.on(`event`, e => O.get(e.binding)?.(e.event)));
  let z = () => {
    if (document.visibilityState !== `visible`) return;
    let e = u.current();
    e && N({
      type: `session.wake`,
      sessionKey: e.key
    });
  };
  E(f, () => {
    N({
      type: `ipc.changed`,
      ipc: t(m)
    }), z();
  }, {
    otherwise: () => N({
      type: `ipc.changed`,
      ipc: t(m)
    })
  }), E(() => {
    let e = u.current();
    if (!e?.id) return;
    let t = u.list().find(t => t.key === e.key);
    return t?.server.compatible && L(y(), t.server.id) ? t : void 0;
  }, r => {
    let i = r.key;
    if (x.has(i) || !L(t(y), r.server.id)) return;
    let a = {
      ref: r,
      previews: [],
      dispose: () => void 0
    };
    x.set(i, a), N({
      type: `session.attached`,
      sessionKey: i,
      serverID: r.server.id,
      located: !!r.location
    }), a.dispose = e(e => (E(() => r.server.data, e => {
      n(e.on(`session.created`, e => {
        e.data.sessionID === r.id && N({
          type: `session.created`,
          sessionKey: i
        });
      })), n(e.on(`session.execution.started`, e => {
        e.data.sessionID === r.id && N({
          type: `session.wake`,
          sessionKey: i
        });
      }));
    }), E(() => !r.pending, () => N({
      type: `session.wake`,
      sessionKey: i
    })), E(() => !!r.location, () => N({
      type: `session.located`,
      sessionKey: i,
      located: !0
    }), {
      otherwise: () => N({
        type: `session.located`,
        sessionKey: i,
        located: !1
      })
    }), E(() => u.current()?.key === i && l.screen.current(), () => a.previews.splice(0).forEach(e => q(a, e))), e), h);
  }), E(() => {
    let e = y();
    if (e.status !== `open`) return;
    let t = new Set(u.list().map(e => e.key)),
      n = Object.keys(e.sessions).filter(e => {
        let n = x.get(e);
        return !!n && !(t.has(e) && n.ref.server.compatible);
      });
    return n.length > 0 ? n : void 0;
  }, e => N({
    type: `session.removed`,
    sessionKeys: e
  })), n(() => {
    N({
      type: `disposed`
    }), A.clear();
  }), E(() => u.current()?.key, e => {
    N({
      type: `session.routed`,
      sessionKey: e
    }), z();
  }, {
    otherwise: () => N({
      type: `session.routed`,
      sessionKey: void 0
    })
  }), S(window, `focus`, z), S(document, `visibilitychange`, z), S(document, `pointerdown`, z), S(document, `keydown`, z);
  let B = e => ge(y(), e.key),
    V = e => L(y(), e.server.id) && !!e.id && e.server.compatible && !d.narrow(),
    H = (e, t) => be(y(), e.key, t),
    U = e => C.get(e.key)?.registration,
    W = (e, t) => N({
      type: `session.command`,
      sessionKey: e.key,
      action: t,
      focusAddress: !1
    }),
    G = (e, t) => W(e, {
      type: `tabs.open`,
      url: t
    }),
    ke = e => {
      let t = l.screen.current();
      return t && u.current()?.key === e.key ? t.file : void 0;
    },
    Ae = (e, t) => {
      if (!e.server.builtin || !V(e) || !B(e)) return !1;
      if (t === void 0) return !0;
      let n = ke(e);
      return !!n && !n.absolute(t);
    },
    K = (e, t) => {
      let n = ke(e);
      n && G(e, ce(n, t));
    },
    q = (e, t) => {
      let n = u.current();
      if (n?.key === e.ref.key && l.screen.current()) {
        ee.open({
          href: t,
          session: n,
          background: !0
        });
        return;
      }
      e.previews.includes(t) || e.previews.push(t);
    };
  return {
    available: V,
    attached: B,
    canOpen: Ae,
    openFile: K,
    openURL: G,
    command: W,
    tab: H,
    open(e) {
      V(e) && N({
        type: `session.command`,
        sessionKey: e.key,
        action: {
          type: `tabs.open`
        },
        focusAddress: !0
      });
    },
    opened(e, n) {
      return Te(t(y), e.key) === n && (N({
        type: `address.focused`,
        sessionKey: e.key,
        tabID: n
      }), !0);
    },
    page: (e, t) => _.pages[e.key]?.[t],
    zoom(e, t, n) {
      U(e)?.zoom(t, n);
    },
    site: (e, t) => U(e)?.site(t),
    clearSite: (e, t) => U(e)?.clearSite(t),
    visits: () => g.value.visits,
    clearHistory: () => {
      A.clear(), g.set({
        visits: []
      });
    },
    pending: e => _e(y(), e),
    tabs: (e, t) => ve(y(), e, t),
    error(e) {
      let t = Se(y(), e.key);
      return t === void 0 ? void 0 : M(t);
    },
    suspended: e => xe(y(), e.key),
    embed: (e, t) => Ce(y(), e.key, t),
    load(e, t) {
      E(() => we(y(), e.key), () => U(e)?.load(t));
    },
    closeTab(e, t) {
      let n = H(e, t);
      n && W(e, {
        type: `tabs.close`,
        tabID: n.id
      });
    },
    close(e, t) {
      if (d.state(j(t), e) === `closed`) return this.closeTab(e, t);
      d.close(j(t), e);
    },
    focusTab(e, t) {
      let n = H(e, t);
      n && n.id !== ye(y(), e.key)?.focusedTabID && W(e, {
        type: `tabs.focus`,
        tabID: n.id
      });
    },
    onInspect(e, t) {
      let n = k.get(e.key) ?? new Set();
      return n.add(t), k.set(e.key, n), () => {
        n.delete(t), n.size || k.delete(e.key);
      };
    },
    inspect(e, t, n) {
      U(e)?.inspect(t, n);
    },
    highlight(e, t, n) {
      U(e)?.highlight(t, n);
    },
    reveal(e, t) {
      let n = ae(t),
        r = n && H(e, n.tabID);
      r && (d.open(j(r.id), e, {
        tab: `select`
      }), n.ref && U(e)?.highlight(r.id, n.ref));
    },
    pane: () => b()[0],
    mount(e) {
      return te(t => [e, ...t]), () => te(t => t.filter(t => t !== e));
    }
  };
}
export { Fe as createModel };
