import { N as e, P as t, T as n, a as r, c as i, h as a, y as o } from "./solid-DqNkeKnl.js";
import { _ as s, c, v as ee } from "./web-9Hb5TzXy.js";
import { t as l } from "./icon-DBZoqc_u.js";
import { n as u } from "./eventListener-DveANrYu.js";
import { i as d } from "./i18n-Ce8SjTLp.js";
import { n as f } from "./toast-BWEndE8g.js";
import { r as p } from "./encode-DO9V0ZMq.js";
import { c as te, r as m } from "./gui-B_ZczzYZ.js";
import { t as ne } from "./button-OngjAQ2b.js";
import { t as h } from "./loader-D-4iAQbB.js";
import { n as re } from "./solid-C9Keq-Zj.js";
import { t as ie } from "./markdown-Xw_m6zO6.js";
import { ct as ae, st as oe } from "./index-DQ8o4doe.js";
import { n as g, t as _ } from "./sticky-accordion-header-DNo3gSPt.js";
import { File as v } from "./file-Cm7ss5qL.js";
var y = 6e4;
async function se(e) {
  let t = () => e.signal ? AbortSignal.any([e.signal, AbortSignal.timeout(y)]) : AbortSignal.timeout(y),
    [n, r] = await Promise.all([e.api.session.get({
      sessionID: e.sessionID
    }, {
      signal: t()
    }), e.api.message.list({
      sessionID: e.sessionID,
      limit: 200,
      order: `asc`
    }, {
      signal: t()
    })]),
    i = [r];
  for (; i.at(-1)?.cursor.next;) i.push(await e.api.message.list({
    sessionID: e.sessionID,
    limit: 200,
    cursor: i.at(-1).cursor.next ?? void 0
  }, {
    signal: t()
  }));
  return {
    info: n,
    messages: i.flatMap(e => e.data)
  };
}
function b(e) {
  return `${(e.title || e.slug || e.id).toLowerCase().replace(/[^a-z0-9_-]+/gi, `-`).slice(0, 250).replace(/^-+|-+$/g, ``) || e.id}.json`;
}
function x(e) {
  let t = new Intl.DateTimeFormat(e, {
    year: `numeric`,
    month: `short`,
    day: `numeric`,
    hour: `numeric`,
    minute: `numeric`
  });
  return {
    number(t) {
      return t == null ? `—` : t.toLocaleString(e);
    },
    percent(t) {
      return t == null ? `—` : t.toLocaleString(e) + `%`;
    },
    time(e) {
      return e ? t.format(e) : `—`;
    }
  };
}
function S() {
  return {
    status: `active`,
    issued: 0,
    exporting: {}
  };
}
function ce(e, t) {
  if (e.status === `disposed`) return {
    state: e,
    effects: []
  };
  if (t.type === `disposed`) return {
    state: {
      status: `disposed`
    },
    effects: Object.values(e.exporting).map(e => ({
      type: `export.abort`,
      attempt: e
    }))
  };
  if (t.type === `export.requested`) {
    if (e.exporting[t.sessionKey] !== void 0) return {
      state: e,
      effects: []
    };
    let n = e.issued + 1;
    return {
      state: {
        ...e,
        issued: n,
        exporting: {
          ...e.exporting,
          [t.sessionKey]: n
        }
      },
      effects: [{
        type: `export.fetch`,
        attempt: n,
        sessionKey: t.sessionKey,
        sessionID: t.sessionID
      }]
    };
  }
  if (e.exporting[t.sessionKey] !== t.attempt) return {
    state: e,
    effects: []
  };
  if (t.type === `export.fetched`) return {
    state: e,
    effects: [{
      type: `export.save`,
      attempt: t.attempt,
      sessionKey: t.sessionKey,
      data: t.data
    }]
  };
  let n = {
    ...e,
    exporting: E(e.exporting, t.sessionKey)
  };
  return t.type === `export.failed` ? {
    state: n,
    effects: [{
      type: `toast.export-failed`,
      message: t.message
    }]
  } : {
    state: n,
    effects: t.saved ? [{
      type: `toast.exported`,
      filename: t.filename
    }] : []
  };
}
function le(e, t) {
  return e.status === `active` && e.exporting[t] !== void 0;
}
function ue() {
  return {
    status: `inactive`,
    attempt: 0
  };
}
var C = [];
function de(e, t) {
  if (e.status === `disposed`) return {
    state: e,
    effects: C
  };
  if (t.type === `disposed`) return {
    state: {
      status: `disposed`
    },
    effects: w(e)
  };
  if (t.type === `target.synced`) {
    if (!t.active) return e.status === `inactive` ? {
      state: e,
      effects: C
    } : {
      state: {
        status: `inactive`,
        attempt: e.attempt + 1
      },
      effects: w(e)
    };
    if (e.status !== `inactive` && e.sessionKey === t.sessionKey) return {
      state: e,
      effects: C
    };
    let n = e.attempt + 1;
    return {
      state: {
        status: `restoring`,
        sessionKey: t.sessionKey,
        attempt: n,
        frame: !0,
        applied: void 0
      },
      effects: [...w(e), {
        type: `frame.schedule`,
        kind: `restore`,
        attempt: n
      }]
    };
  }
  if (e.status === `inactive`) return {
    state: e,
    effects: C
  };
  if (e.status === `restoring`) {
    if (t.type === `content.changed`) {
      if (e.frame) return {
        state: e,
        effects: C
      };
      let t = e.attempt + 1;
      return {
        state: {
          ...e,
          attempt: t,
          frame: !0
        },
        effects: [{
          type: `frame.schedule`,
          kind: `restore`,
          attempt: t
        }]
      };
    }
    if (t.type === `restore.applied`) return !e.frame || t.attempt !== e.attempt ? {
      state: e,
      effects: C
    } : {
      state: {
        ...e,
        frame: !1,
        applied: t.applied
      },
      effects: C
    };
    if (t.type === `interacted`) return {
      state: {
        status: `tracking`,
        sessionKey: e.sessionKey,
        attempt: e.attempt + 1,
        pending: void 0
      },
      effects: e.frame ? [{
        type: `frame.cancel`
      }] : C
    };
    if (t.type === `scrolled`) {
      if (e.applied && T(e.applied, t.position)) return {
        state: {
          ...e,
          applied: void 0
        },
        effects: C
      };
      let n = e.attempt + 1,
        r = {
          type: `frame.schedule`,
          kind: `save`,
          attempt: n
        };
      return {
        state: {
          status: `tracking`,
          sessionKey: e.sessionKey,
          attempt: n,
          pending: t.position
        },
        effects: e.frame ? [{
          type: `frame.cancel`
        }, r] : [r]
      };
    }
    return {
      state: e,
      effects: C
    };
  }
  if (t.type === `scrolled`) {
    if (!e.pending) {
      let n = e.attempt + 1;
      return {
        state: {
          ...e,
          attempt: n,
          pending: t.position
        },
        effects: [{
          type: `frame.schedule`,
          kind: `save`,
          attempt: n
        }]
      };
    }
    return T(e.pending, t.position) ? {
      state: e,
      effects: C
    } : {
      state: {
        ...e,
        pending: t.position
      },
      effects: C
    };
  }
  return t.type === `save.flushed` ? !e.pending || t.attempt !== e.attempt ? {
    state: e,
    effects: C
  } : {
    state: {
      ...e,
      pending: void 0
    },
    effects: [{
      type: `save.write`,
      sessionKey: e.sessionKey,
      position: e.pending
    }]
  } : {
    state: e,
    effects: C
  };
}
function w(e) {
  return e.status === `restoring` && e.frame ? [{
    type: `frame.cancel`
  }] : e.status !== `tracking` || !e.pending ? C : [{
    type: `frame.cancel`
  }, {
    type: `save.write`,
    sessionKey: e.sessionKey,
    position: e.pending
  }];
}
function T(e, t) {
  return e.x === t.x && e.y === t.y;
}
function E(e, t) {
  return Object.fromEntries(Object.entries(e).filter(([e]) => e !== t));
}
var D = s(`<div class="flex flex-col gap-1"><div class="text-12-regular text-text-weak"></div><div class="text-12-medium text-text-strong">`),
  O = s(`<div class="flex items-center justify-between gap-2 w-full"><div class="min-w-0 truncate"> <span class=text-text-base>• </span></div><div class="flex items-center gap-3"><div class="shrink-0 text-12-regular text-text-weak">`),
  k = s(`<div class=p-3>`),
  A = s(`<span>`),
  j = s(`<div class="@container h-full overflow-y-auto"data-scrollable><div data-slot=session-usage-content class="px-4 pt-4 pb-6 flex flex-col gap-6 md:px-6 md:pb-10 md:gap-10"><div class="grid grid-cols-1 @[32rem]:grid-cols-2 gap-4"></div><div class="flex flex-col gap-2"><div class="flex items-center justify-between"><div class="text-12-regular text-text-weak">`),
  M = s(`<div class="flex flex-col gap-2"><div class="text-12-regular text-text-weak"></div><div class="border border-v2-border-border-base rounded-md bg-surface-base px-3 py-2">`);
function N(e) {
  return (() => {
    var t = D(),
      n = t.firstChild,
      r = n.nextSibling;
    return c(n, () => e.label), c(r, () => e.value), t;
  })();
}
function P(e) {
  let t = o(() => {
    let t = JSON.stringify(e.message, null, 2);
    return {
      name: `${e.message.type}-${e.message.id}.json`,
      contents: t,
      cacheKey: p(t)
    };
  });
  return a(v, {
    mode: `text`,
    get file() {
      return t();
    },
    overflow: `wrap`,
    class: `select-text`,
    get onRendered() {
      return e.onRendered;
    }
  });
}
function F(e) {
  return a(g.Item, {
    get value() {
      return e.message.id;
    },
    get children() {
      return [a(_, {
        get children() {
          return a(g.Trigger, {
            get children() {
              var t = O(),
                n = t.firstChild,
                r = n.firstChild,
                i = r.nextSibling;
              i.firstChild;
              var o = n.nextSibling,
                s = o.firstChild;
              return c(n, () => e.message.type, r), c(i, () => e.message.id, null), c(s, () => e.time(e.message.time.created)), c(o, a(l, {
                name: `chevron-grabber-vertical`,
                size: `small`,
                class: `shrink-0 text-text-weak`
              }), null), t;
            }
          });
        }
      }), a(g.Content, {
        class: `bg-background-base`,
        get children() {
          var t = k();
          return c(t, a(P, {
            get message() {
              return e.message;
            },
            get onRendered() {
              return e.onRendered;
            }
          })), t;
        }
      })];
    }
  });
}
var I = [];
function L(s) {
  let p = te(),
    _ = p.layout,
    v = p.system,
    y = d(),
    C = () => s.session.server.data;
  ae(() => s.session);
  let w = o(() => s.session.id ? C().session.get(s.session.id) : void 0),
    T = o(() => {
      let e = s.session.id;
      return e ? C().session.message.list(e) : I;
    }, I, {
      equals: R
    }),
    E = o(() => new Intl.NumberFormat(y.locale(), {
      style: `currency`,
      currency: `USD`
    })),
    D = o(() => {
      let e = re(T(), w()?.revert?.messageID);
      if (!e) return;
      let t = oe(s.session, e.model),
        n = e.tokens.input + e.tokens.output + e.tokens.reasoning + e.tokens.cache.read + e.tokens.cache.write;
      return {
        message: e,
        tokens: e.tokens,
        providerLabel: t?.provider.name ?? e.model.providerID,
        modelLabel: t?.model?.name ?? e.model.id,
        limit: t?.model?.limit.context,
        input: e.tokens.input,
        total: n,
        usage: t?.model?.limit.context ? Math.round(n / t.model.limit.context * 100) : null
      };
    }),
    O = o(() => x(y.locale())),
    k = o(() => E().format(s.session.id ? C().session.cost(s.session.id) : 0)),
    P = o(() => {
      let e = T(),
        t = e.reduce((e, t) => e + +(t.type === `user`), 0),
        n = e.reduce((e, t) => e + +(t.type === `assistant`), 0);
      return {
        all: e.length,
        user: t,
        assistant: n
      };
    }),
    L = o(() => {
      let e = T().findLast(e => e.type === `system`)?.text;
      if (!e) return;
      let t = e.trim();
      if (t) return t;
    }),
    z = o(() => {
      let e = D();
      return e ? e.providerLabel : `—`;
    }),
    B = o(() => {
      let e = D();
      return e ? e.modelLabel : `—`;
    }),
    V = [{
      label: `stats.session`,
      value: () => w()?.title ?? (s.session.id || `—`)
    }, {
      label: `stats.messages`,
      value: () => P().all.toLocaleString(y.locale())
    }, {
      label: `stats.provider`,
      value: z
    }, {
      label: `stats.model`,
      value: B
    }, {
      label: `stats.limit`,
      value: () => O().number(D()?.limit)
    }, {
      label: `stats.totalTokens`,
      value: () => O().number(D()?.total)
    }, {
      label: `stats.usage`,
      value: () => O().percent(D()?.usage)
    }, {
      label: `stats.inputTokens`,
      value: () => O().number(D()?.input)
    }, {
      label: `stats.outputTokens`,
      value: () => O().number(D()?.tokens.output)
    }, {
      label: `stats.reasoningTokens`,
      value: () => O().number(D()?.tokens.reasoning)
    }, {
      label: `stats.cacheTokens`,
      value: () => `${O().number(D()?.tokens.cache.read)} / ${O().number(D()?.tokens.cache.write)}`
    }, {
      label: `stats.userMessages`,
      value: () => P().user.toLocaleString(y.locale())
    }, {
      label: `stats.assistantMessages`,
      value: () => P().assistant.toLocaleString(y.locale())
    }, {
      label: `stats.totalCost`,
      value: k
    }, {
      label: `stats.sessionCreated`,
      value: () => O().time(w()?.time.created)
    }, {
      label: `stats.lastActivity`,
      value: () => O().time(D()?.message.time.created)
    }],
    [H, fe] = n(S()),
    U = new Map(),
    W = () => le(H(), s.session.key),
    G = e => {
      let t = ce(H(), e);
      fe(t.state), t.effects.forEach(e => void Promise.try(() => K(e)).catch(e => console.error(`[context] export`, e)));
    },
    K = e => {
      if (e.type === `export.fetch`) {
        let t = new AbortController(),
          n = t => G({
            type: `export.failed`,
            attempt: e.attempt,
            sessionKey: e.sessionKey,
            message: t instanceof Error ? t.message : void 0
          });
        U.set(e.attempt, t);
        let r = s.session.server.client;
        Promise.try(() => se({
          sessionID: e.sessionID,
          api: r,
          signal: t.signal
        })).then(t => G({
          type: `export.fetched`,
          attempt: e.attempt,
          sessionKey: e.sessionKey,
          data: t
        }), n).finally(() => U.delete(e.attempt));
        return;
      }
      if (e.type === `export.save`) {
        let t = b(e.data.info);
        Promise.try(() => v.save({
          name: t,
          content: JSON.stringify(e.data, null, 2)
        })).then(n => G({
          type: `export.saved`,
          attempt: e.attempt,
          sessionKey: e.sessionKey,
          filename: t,
          saved: n
        }), t => G({
          type: `export.failed`,
          attempt: e.attempt,
          sessionKey: e.sessionKey,
          message: t instanceof Error ? t.message : void 0
        }));
        return;
      }
      if (e.type === `export.abort`) return U.get(e.attempt)?.abort();
      if (e.type === `toast.exported`) {
        f({
          variant: `success`,
          icon: () => a(l, {
            name: `circle-check`
          }),
          title: p.t(`export.success.title`),
          description: p.t(`export.success.description`, {
            filename: e.filename
          })
        });
        return;
      }
      f({
        variant: `error`,
        title: p.t(`export.failed.title`),
        description: e.message ?? p.t(`export.failed.description`)
      });
    },
    pe = () => {
      s.session.id && G({
        type: `export.requested`,
        sessionKey: s.session.key,
        sessionID: s.session.id
      });
    };
  t(() => G({
    type: `disposed`
  }));
  let q = ue(),
    J,
    Y,
    X,
    Z = {
      type: `content.changed`
    },
    Q = {
      type: `interacted`
    },
    $ = e => {
      let t = de(q, e);
      q = t.state, t.effects.forEach(e => void Promise.try(() => me(e)).catch(e => console.error(`[context] scroll`, e)));
    },
    me = e => {
      if (e.type === `save.write`) {
        let t = s.session.key === e.sessionKey ? s.session : X;
        t?.key === e.sessionKey && _.scroll.set(t, `context`, e.position);
        return;
      }
      Y !== void 0 && cancelAnimationFrame(Y), Y = void 0, e.type !== `frame.cancel` && (Y = requestAnimationFrame(() => {
        if (Y = void 0, e.kind === `save`) return $({
          type: `save.flushed`,
          attempt: e.attempt
        });
        $({
          type: `restore.applied`,
          attempt: e.attempt,
          applied: he()
        });
      }));
    },
    he = () => {
      let e = J;
      if (!e) return;
      let t = _.scroll.get(s.session, `context`) ?? {
          x: 0,
          y: 0
        },
        n = {
          x: e.scrollLeft,
          y: e.scrollTop
        };
      if (e.scrollTop !== t.y && (e.scrollTop = t.y), e.scrollLeft !== t.x && (e.scrollLeft = t.x), e.scrollTop !== n.y || e.scrollLeft !== n.x) return {
        x: e.scrollLeft,
        y: e.scrollTop
      };
    };
  return m(() => ({
    session: s.session,
    active: _.ready() && s.session.location !== void 0
  }), e => {
    $({
      type: `target.synced`,
      sessionKey: e.session.key,
      active: e.active
    }), X = e.session;
  }, {
    equals: (e, t) => e.session.key === t.session.key && e.active === t.active
  }), m(o(e(T, e => e, {
    defer: !0
  })), () => $(Z)), t(() => $({
    type: `disposed`
  })), (() => {
    var e = j(),
      t = e.firstChild,
      n = t.firstChild,
      o = n.nextSibling,
      d = o.firstChild,
      f = d.firstChild;
    return e.addEventListener(`scroll`, e => $({
      type: `scrolled`,
      position: {
        x: e.currentTarget.scrollLeft,
        y: e.currentTarget.scrollTop
      }
    })), ee(e => {
      J = e, u(e, `wheel`, () => $(Q), {
        passive: !0
      }), u(e, `pointerdown`, () => $(Q), {
        passive: !0
      }), u(e, `touchstart`, () => $(Q), {
        passive: !0
      }), u(e, `keydown`, () => $(Q));
    }, e), c(n, a(r, {
      each: V,
      children: e => a(N, {
        get label() {
          return p.t(e.label);
        },
        get value() {
          return e.value();
        }
      })
    })), c(t, a(i, {
      get when() {
        return L();
      },
      children: e => (() => {
        var t = M(),
          n = t.firstChild,
          r = n.nextSibling;
        return c(n, () => p.t(`systemPrompt.title`)), c(r, a(ie, {
          get text() {
            return e();
          },
          class: `text-12-regular`
        })), t;
      })()
    }), o), c(f, () => p.t(`rawMessages.title`)), c(d, a(ne, {
      size: `small`,
      variant: `ghost`,
      class: `gap-1.5 px-2 text-text-weak hover:text-text-base`,
      get disabled() {
        return !s.session.id || W();
      },
      onClick: pe,
      get children() {
        return [a(i, {
          get when() {
            return W();
          },
          get fallback() {
            return a(l, {
              name: `download`,
              size: `small`
            });
          },
          get children() {
            return a(h, {
              class: `size-4 shrink-0`
            });
          }
        }), (() => {
          var e = A();
          return c(e, () => p.t(`export.session`)), e;
        })()];
      }
    }), null), c(o, a(g, {
      multiple: !0,
      get children() {
        return a(r, {
          get each() {
            return T();
          },
          children: e => a(F, {
            message: e,
            onRendered: () => $(Z),
            get time() {
              return O().time;
            }
          })
        });
      }
    }), null), e;
  })();
}
function R(e, t) {
  return e === t ? !0 : !e || !t || e.length !== t.length ? !1 : e.every((e, n) => e === t[n]);
}
export { L as default };
