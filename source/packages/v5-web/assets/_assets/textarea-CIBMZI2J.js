import { r as e } from "./rolldown-runtime-hePW80VL.js";
import { B as t, H as n, M as r, N as i, P as a, T as o, a as s, b as ee, c, d as l, f as te, g as u, h as d, s as f, x as p, y as m } from "./solid-DqNkeKnl.js";
import { _ as h, a as g, c as _, f as v, i as y, m as b, o as x, v as S } from "./web-9Hb5TzXy.js";
import { t as C } from "./icon-DBZoqc_u.js";
import { i as w } from "./language-BrHO2Rsk.js";
import { t as ne } from "./fuzzysort-ukaRp9PC.js";
import { t as T } from "./icon-button-tTjrRo1U.js";
import { t as E } from "./menu-B1McHSKr.js"; /* empty css                 */
var D = e(ne(), 1),
  re = 15e3;
function O(e) {
  return {
    status: `ready`,
    epoch: 0,
    filter: e === void 0 ? {
      type: `uncontrolled`,
      query: ``
    } : {
      type: `controlled`,
      query: e
    },
    groups: [],
    rows: [],
    keys: [],
    highlight: {
      mode: `keyboard`,
      activeKey: null
    }
  };
}
function k(e, t, n) {
  if (e.status === `disposed`) return z(e);
  if (t.type === `disposed`) return R({
    status: `disposed`,
    filter: e.filter,
    groups: e.groups,
    rows: e.rows,
    keys: e.keys,
    highlight: e.highlight
  }, e.status === `loading` ? [{
    type: `cancel.load`
  }] : []);
  if (t.type === `query.change`) return se(e, t.value, t.force === !0);
  if (t.type === `filter.controlled`) return t.value === e.filter.query ? e.filter.type === `controlled` ? z(e) : R({
    ...e,
    filter: {
      type: `controlled`,
      query: t.value
    }
  }) : j(e, {
    type: `controlled`,
    query: t.value
  });
  if (t.type === `filter.uncontrolled`) return e.filter.type === `uncontrolled` ? z(e) : R({
    ...e,
    filter: {
      type: `uncontrolled`,
      query: e.filter.query
    }
  });
  if (t.type === `items.reload`) return j(e, e.filter);
  if (t.type === `load.resolved` || t.type === `load.failed` || t.type === `load.timed-out`) {
    let r = e.status === `loading` ? e.attempt : e.epoch,
      i = e.status === `failed` && t.type === `load.resolved`;
    if (e.status !== `loading` && !i || t.attempt !== r) return z(e);
    let a = t.type === `load.resolved` ? I(t.items, e.filter.query, n) : [],
      o = a.flatMap(e => e.items),
      s = o.map(n.key);
    return R({
      status: t.type === `load.resolved` ? `ready` : `failed`,
      epoch: r,
      filter: e.filter,
      groups: a,
      rows: o,
      keys: s,
      highlight: {
        mode: e.highlight.mode,
        activeKey: s[0] ?? null
      }
    }, i ? [] : [{
      type: `cancel.load`
    }]);
  }
  return t.type === `pointer.move` ? !t.moved || e.highlight.mode === `mouse` && e.highlight.activeKey === t.key ? z(e) : R({
    ...e,
    highlight: {
      mode: `mouse`,
      activeKey: t.key
    }
  }) : t.type === `pointer.leave` ? e.highlight.mode === `keyboard` || e.highlight.activeKey === null ? z(e) : R({
    ...e,
    highlight: {
      mode: `mouse`,
      activeKey: null
    }
  }) : t.type === `active.set` ? M(e, t.key || null) : t.type === `active.reset` ? e.keys.length ? M(e, e.keys[0]) : z(e) : N(e, t);
}
function A(e) {
  return e.status === `loading`;
}
function ie(e) {
  return e.status === `failed`;
}
function ae(e) {
  let t = e.highlight.activeKey === null ? -1 : e.keys.indexOf(e.highlight.activeKey);
  return t < 0 ? void 0 : {
    item: e.rows[t],
    index: t
  };
}
function oe(e, t) {
  let n = {};
  for (let r of e) {
    let e = t.groupBy ? t.groupBy(r) : ``;
    n[e] ??= [], n[e].push(r);
  }
  let r = Object.entries(n).map(([e, n]) => ({
    category: e,
    items: t.sortBy ? n.sort(t.sortBy) : n
  }));
  return t.sortGroupsBy ? r.sort(t.sortGroupsBy) : r;
}
function se(e, t, n) {
  let r = t === e.filter.query;
  if (r && !n) return z(e);
  let i = {
    type: `notify.filter`,
    value: t
  };
  if (e.filter.type === `controlled` && !r) return z(e, [i]);
  let a = j(e, {
    type: e.filter.type,
    query: t
  });
  return {
    ...a,
    effects: [i, ...a.effects]
  };
}
function j(e, t) {
  let n = (e.status === `loading` ? e.attempt : e.epoch) + 1;
  return R({
    status: `loading`,
    attempt: n,
    filter: t,
    groups: e.groups,
    rows: e.rows,
    keys: e.keys,
    highlight: e.highlight
  }, [{
    type: `load`,
    attempt: n,
    query: t.query
  }]);
}
function M(e, t) {
  return t === e.highlight.activeKey ? z(e) : R({
    ...e,
    highlight: {
      mode: e.highlight.mode,
      activeKey: t
    }
  });
}
function N(e, t) {
  let n = e.highlight.mode === `keyboard` ? e : {
    ...e,
    highlight: {
      ...e.highlight,
      mode: `keyboard`
    }
  };
  if (t.claimed) return R(n);
  if (t.key === `Enter` && !t.composing) {
    let e = ae(n);
    return R(n, e ? [{
      type: `select`,
      item: e.item,
      index: e.index
    }] : [], !0);
  }
  let r = P(t, n.keys, n.highlight.activeKey);
  return r ? r.key === void 0 ? R(n, [], !0) : R({
    ...n,
    highlight: {
      mode: `keyboard`,
      activeKey: r.key
    }
  }, [], !0) : R(n);
}
function P(e, t, n) {
  let r = n === null ? -1 : t.indexOf(n);
  if (e.ctrl && !e.meta && !e.alt && !e.shift) return e.key !== `n` && e.key !== `p` ? void 0 : {
    key: F(t, r, e.key === `n` ? 1 : -1)
  };
  if (e.alt || e.meta || t.length === 0) return;
  if (e.key === `ArrowDown`) return {
    key: F(t, r, 1)
  };
  if (e.key === `ArrowUp`) return {
    key: F(t, r, -1)
  };
  if (e.search) return;
  if (e.key === `Home`) return {
    key: t[0]
  };
  if (e.key === `End`) return {
    key: t[t.length - 1]
  };
  if (e.key !== `Tab` || r < 0) return;
  let i = r + (e.shift ? -1 : 1);
  if (!(i < 0 || i >= t.length)) return {
    key: t[i]
  };
}
function F(e, t, n) {
  if (e.length !== 0) return t < 0 ? n === 1 ? e[0] : e[e.length - 1] : e[(t + n + e.length) % e.length];
}
function I(e, t, n) {
  let r = t.toLowerCase();
  return oe(r ? L(e, r, n) : e, n);
}
function L(e, t, n) {
  let r = n.skipFilter,
    i = r ? e.filter(e => !r(e)) : e,
    a = r ? e.filter(r) : [],
    o = !n.filterKeys && i.every(e => typeof e == `string`) ? D.default.go(t, i).map(e => e.target) : D.default.go(t, i, {
      keys: n.filterKeys
    }).map(e => e.obj);
  return a.length ? [...o, ...a] : o;
}
function R(e, t = [], n = !1) {
  return {
    state: e,
    effects: t,
    handled: n
  };
}
function z(e, t = []) {
  return {
    state: e,
    effects: t,
    handled: !1
  };
}
function B(e) {
  let [t, r] = o(O(e.filter)),
    s,
    c = (i, a) => {
      let o = k(n(t), i, e);
      o.handled && a?.preventDefault(), te(() => {
        r(() => o.state), o.effects.forEach(e => {
          e.type === `cancel.load` && clearTimeout(s), e.type === `load` && d(e.attempt, e.query);
        });
      }), o.effects.forEach(t => {
        t.type === `notify.filter` && e.onFilter?.(t.value), t.type === `select` && e.onSelect?.(t.item, t.index);
      });
    },
    l = ee(() => c({
      type: `items.reload`
    })),
    d = (t, r) => {
      clearTimeout(s), l(() => {
        let i = typeof e.items == `function` ? e.items(r) : e.items;
        n(() => f(t, i));
      });
    },
    f = (e, t) => {
      if (Array.isArray(t)) return c({
        type: `load.resolved`,
        attempt: e,
        items: t
      });
      s = setTimeout(() => c({
        type: `load.timed-out`,
        attempt: e
      }), re), t.then(t => c({
        type: `load.resolved`,
        attempt: e,
        items: t ?? []
      }), () => c({
        type: `load.failed`,
        attempt: e
      }));
    };
  u(i(() => e.filter, e => c(e === void 0 ? {
    type: `filter.uncontrolled`
  } : {
    type: `filter.controlled`,
    value: e
  }), {
    defer: !0
  })), a(() => c({
    type: `disposed`
  })), c({
    type: `items.reload`
  });
  let p = m(() => t().groups),
    h = m(() => A(t())),
    g = m(() => ie(t()));
  return {
    state: t,
    dispatch: c,
    grouped: {
      get latest() {
        return p();
      },
      get loading() {
        return h();
      },
      get state() {
        return h() ? `refreshing` : g() ? `errored` : `ready`;
      }
    },
    filter: m(() => t().filter.query),
    flat: m(() => t().rows),
    active: m(() => t().highlight.activeKey),
    reset: () => c({
      type: `active.reset`
    }),
    refetch: () => c({
      type: `items.reload`
    }),
    clear: () => c({
      type: `query.change`,
      value: ``
    }),
    onInput: e => c({
      type: `query.change`,
      value: e
    }),
    setActive: e => c({
      type: `active.set`,
      key: e
    }),
    onKeyDown: (e, t) => c({
      type: `key.down`,
      key: e.key,
      ctrl: e.ctrlKey,
      alt: e.altKey,
      meta: e.metaKey,
      shift: e.shiftKey,
      composing: e.isComposing,
      search: t?.search === !0,
      claimed: t?.claimed === !0
    }, e)
  };
}
var V = h(`<span>`);
function H(e) {
  let [n, i] = t(e, [`class`, `classList`, `children`, `appearance`, `variant`]);
  return (() => {
    var e = V();
    return b(e, r(i, {
      "data-component": `tag`,
      get "data-appearance"() {
        return n.appearance ?? `compact`;
      },
      get "data-variant"() {
        return n.variant ?? `neutral`;
      },
      get classList() {
        return {
          ...n.classList,
          [n.class ?? ``]: !!n.class
        };
      }
    }), !1, !0), _(e, () => n.children), e;
  })();
}
var U = `zhipuai.zhipuai-coding-plan.zenmux.zai.zai-coding-plan.xiaomi.xai.wandb.vultr.vivgrid.vercel.venice.v0.upstage.togetherai.synthetic.submodel.stepfun.stackit.siliconflow.siliconflow-cn.scaleway.sap-ai-core.requesty.reflection.qiniu-ai.qihang-ai.privatemode-ai.poe.perplexity.ovhcloud.openrouter.llmgateway.opencode.opencode-go.openai.ollama-cloud.nvidia.novita-ai.nova.nebius.nano-gpt.morph.moonshotai.moonshotai-cn.modelscope.moark.mistral.minimax.minimax-coding-plan.minimax-cn.minimax-cn-coding-plan.meta.meituan.meganova.lucidquery.lmstudio.llama.kuae-cloud-coding-plan.kimi-for-coding.kilo.jiekou.io-net.inference.inception.iflowcn.huggingface.helicone.groq.google.google-vertex.google-vertex-anthropic.gitlab.github-models.github-copilot.friendli.firmware.fireworks-ai.fastrouter.evroc.digitalocean.deepseek.deepinfra.cortecs.cohere.cloudflare-workers-ai.cloudflare-ai-gateway.cloudferro-sherlock.claude-agent.chutes.cerebras.berget.baseten.bailing.azure.azure-cognitive-services.anthropic.amazon-bedrock.alibaba.alibaba-cn.aihubmix.abacus.302ai`.split(`.`),
  W = `/_assets/sprite-B4qgXCdp.svg`,
  G = h(`<svg data-component=provider-icon><use>`);
function K(e) {
  return U.some(t => t === e);
}
var q = e => {
  let [n, i] = t(e, [`id`, `class`, `classList`]),
    a = m(() => K(n.id) ? n.id : `synthetic`);
  return (() => {
    var e = G(),
      t = e.firstChild;
    return b(e, r(i, {
      get classList() {
        return {
          ...n.classList,
          [n.class ?? ``]: !!n.class
        };
      }
    }), !0, !0), p(() => v(t, `href`, `${W}#${a()}`)), e;
  })();
};
function J(e) {
  let t = e.find(e => e.id === `opencode` && e.integrationID === `opencode`);
  if (!t?.name.endsWith(` / CatHorizon`)) return;
  let n = t.name.slice(0, -11).trim();
  if (!n) return;
  let r = `${n} / `;
  return {
    root: t,
    workspace: n,
    prefix: r,
    providers: e.filter(e => e.integrationID === `opencode` && e.name.startsWith(r))
  };
}
function ce(e) {
  return J(e) !== void 0 || e.some(e => e.integrationID === `opencode` && e.id !== `opencode`);
}
function Y(e, t) {
  return t.startsWith(e.prefix) ? t.slice(e.prefix.length) : t;
}
var le = h(`<svg data-component=opencode-logo aria-hidden=true viewBox="0 0 16 16"fill=none xmlns=http://www.w3.org/2000/svg><g transform="translate(1.2 1.2) scale(0.85)"><path opacity=0.2 d="M11.1999 12.8H4.79993V6.40002H11.1999V12.8Z"fill=currentColor></path><path d="M11.2 3.2H4.79998V12.8H11.2V3.2ZM14.4 16H1.59998V0H14.4V16Z"fill=currentColor>`);
function X(e) {
  return (() => {
    var t = le();
    return p(() => v(t, `class`, e.class)), t;
  })();
}
var ue = `/_assets/custom-managed-provider-DsgXGulM.svg`,
  de = h(`<img data-component=custom-managed-provider-icon alt>`),
  fe = h(`<h3 class=settings-models-group-header><button type=button class=settings-models-group-trigger><span class=settings-models-group-chevron></span><span class=settings-models-group-label><bdi class=settings-models-group-title>`),
  pe = h(`<section class=settings-section data-component=settings-models-provider>`),
  me = h(`<div class="provider-model-groups settings-models-console-groups">`),
  he = h(`<section class=settings-section data-component=settings-models-console>`),
  ge = h(`<div class=provider-model-group-models>`),
  _e = h(`<section class=provider-model-group data-component=provider-model-group><h3 class=provider-model-group-header><button type=button class=provider-model-group-trigger><span class=provider-model-group-label><bdi class=provider-model-group-title>`),
  ve = h(`<div class=provider-model-group-actions>`),
  Z = `console:opencode`;
function ye(e) {
  return (() => {
    var t = de();
    return v(t, `src`, ue), p(() => g(t, e.class)), t;
  })();
}
function Q(e) {
  let t = () => [e.provider.canonical, e.provider.canonical?.replace(/-token-plan$/, ``), e.provider.id.replace(/^console-/, ``)].find(e => !!e && e !== `synthetic` && U.includes(e));
  return d(l, {
    get children() {
      return [d(f, {
        get when() {
          return e.provider.id === `opencode`;
        },
        get children() {
          return d(X, {
            get class() {
              return `size-4 ${e.class ?? ``}`;
            }
          });
        }
      }), d(f, {
        get when() {
          return t();
        },
        keyed: !0,
        children: t => d(q, {
          id: t,
          width: 16,
          height: 16,
          get class() {
            return e.class;
          }
        })
      }), d(f, {
        when: !0,
        get children() {
          return d(ye, {
            get class() {
              return `size-4 ${e.class ?? ``}`;
            }
          });
        }
      })];
    }
  });
}
function be(e) {
  return J([...new Map(e.map(e => [e.provider.id, e.provider])).values()]);
}
function xe(e) {
  let t = w(),
    n = m(() => {
      let t = e.managed,
        n = new Set(t?.providers.map(e => e.id)),
        r = e.groups.filter(e => n.has(e.category));
      if (!t || r.length === 0) return e.groups.map(e => ({
        group: e
      }));
      let i = e.groups.findIndex(e => n.has(e.category));
      return e.groups.flatMap((e, a) => n.has(e.category) ? a === i ? [{
        managed: {
          group: t,
          providers: r
        }
      }] : [] : [{
        group: e
      }]);
    }),
    r = e => e.category === `opencode` && e.items.every(e => !e.cost?.input) ? t.t(`provider.connect.opencode.freeName`) : e.items[0].provider.name;
  function i(t) {
    return (() => {
      var n = fe(),
        r = n.firstChild,
        i = r.firstChild,
        a = i.nextSibling,
        o = a.firstChild;
      return r.$$click = () => e.onExpandedChange(t.id, !e.expanded(t.id)), _(i, d(C, {
        name: `chevron-down`,
        size: `small`,
        get classList() {
          return {
            collapsed: !e.expanded(t.id)
          };
        }
      })), _(a, () => t.icon, o), _(o, () => t.title), _(a, d(c, {
        get when() {
          return t.badge;
        },
        children: e => d(H, {
          get children() {
            return e();
          }
        })
      }), null), _(n, () => t.action, null), p(i => {
        var a = !!t.action,
          o = e.expanded(t.id),
          s = e.disabled;
        return a !== i.e && n.classList.toggle(`justify-between`, i.e = a), o !== i.t && v(r, `aria-expanded`, i.t = o), s !== i.a && (r.disabled = i.a = s), i;
      }, {
        e: void 0,
        t: void 0,
        a: void 0
      }), n;
    })();
  }
  return d(s, {
    get each() {
      return n();
    },
    children: n => d(c, {
      get when() {
        return n.managed;
      },
      get fallback() {
        return d(c, {
          get when() {
            return n.group;
          },
          children: t => (() => {
            var n = pe();
            return S(n => e.ref?.(t().category, n), n), _(n, d(i, {
              get id() {
                return t().category;
              },
              get icon() {
                return d(Q, {
                  get provider() {
                    return t().items[0].provider;
                  },
                  class: `shrink-0`
                });
              },
              get title() {
                return r(t());
              },
              get action() {
                return e.action?.(t());
              }
            }), null), _(n, d(c, {
              get when() {
                return e.expanded(t().category);
              },
              get children() {
                return e.rows(t().items);
              }
            }), null), p(() => v(n, `data-expanded`, e.expanded(t().category) ? `` : void 0)), n;
          })()
        });
      },
      children: n => (() => {
        var r = he();
        return _(r, d(i, {
          id: Z,
          get icon() {
            return d(X, {
              class: `size-4 shrink-0`
            });
          },
          get title() {
            return t.t(`provider.connect.opencode.name`);
          },
          get badge() {
            return n().group.workspace;
          }
        }), null), _(r, d(c, {
          get when() {
            return e.expanded(Z);
          },
          get children() {
            var t = me();
            return _(t, d(s, {
              get each() {
                return n().providers;
              },
              children: t => d($, {
                ref: n => e.ref?.(t.category, n),
                get provider() {
                  return t.items[0].provider;
                },
                get name() {
                  return Y(n().group, t.items[0].provider.name);
                },
                get expanded() {
                  return e.expanded(t.category);
                },
                get disabled() {
                  return e.disabled;
                },
                get onSetVisibility() {
                  return e.onSetVisibility ? n => e.onSetVisibility?.(t.category, n) : void 0;
                },
                onExpandedChange: n => e.onExpandedChange(t.category, n),
                get children() {
                  return e.rows(t.items);
                }
              })
            })), t;
          }
        }), null), p(() => v(r, `data-expanded`, e.expanded(`console:opencode`) ? `` : void 0)), r;
      })()
    })
  });
}
function $(e) {
  let t = w();
  return (() => {
    var n = _e(),
      r = n.firstChild,
      i = r.firstChild,
      a = i.firstChild,
      o = a.firstChild,
      s = e.ref;
    return typeof s == `function` ? S(s, n) : e.ref = n, i.$$click = () => e.onExpandedChange(!e.expanded), _(a, d(Q, {
      get provider() {
        return e.provider;
      },
      class: `shrink-0`
    }), o), _(o, () => e.name ?? e.provider.name), _(a, d(C, {
      name: `chevron-down`,
      size: `small`,
      get classList() {
        return {
          "provider-model-group-chevron": !0,
          collapsed: !e.expanded
        };
      }
    }), null), _(r, d(c, {
      get when() {
        return e.onSetVisibility;
      },
      keyed: !0,
      children: e => (() => {
        var n = ve();
        return _(n, d(E, {
          gutter: 4,
          modal: !1,
          placement: `bottom-end`,
          get children() {
            return [d(E.Trigger, {
              as: T,
              variant: `ghost-muted`,
              size: `small`,
              get icon() {
                return d(C, {
                  name: `outline-dots`
                });
              },
              get "aria-label"() {
                return t.t(`common.moreOptions`);
              }
            }), d(E.Portal, {
              get children() {
                return d(E.Content, {
                  get children() {
                    return [d(E.Item, {
                      onSelect: () => e(!0),
                      get children() {
                        return t.t(`settings.models.enableAll`);
                      }
                    }), d(E.Item, {
                      onSelect: () => e(!1),
                      get children() {
                        return t.t(`settings.models.disableAll`);
                      }
                    })];
                  }
                });
              }
            })];
          }
        })), n;
      })()
    }), null), _(n, d(c, {
      get when() {
        return e.expanded;
      },
      get children() {
        var t = ge();
        return _(t, () => e.children), t;
      }
    }), null), p(t => {
      var r = e.provider.id,
        a = e.expanded ? `` : void 0,
        o = e.expanded,
        s = e.disabled;
      return r !== t.e && v(n, `data-provider`, t.e = r), a !== t.t && v(n, `data-expanded`, t.t = a), o !== t.a && v(i, `aria-expanded`, t.a = o), s !== t.o && (i.disabled = t.o = s), t;
    }, {
      e: void 0,
      t: void 0,
      a: void 0,
      o: void 0
    }), n;
  })();
}
x([`click`]);
var Se = h(`<a>`);
function Ce(e) {
  let [n, i] = t(e, [`href`, `children`, `class`, `target`, `rel`]);
  return (() => {
    var e = Se();
    return b(e, r({
      get href() {
        return n.href;
      },
      get class() {
        return `text-text-strong underline ${n.class ?? ``}`;
      },
      get target() {
        return n.target ?? `_blank`;
      },
      get rel() {
        return n.rel ?? `noopener noreferrer`;
      }
    }, i), !1, !0), _(e, () => n.children), e;
  })();
}
var we = h(`<div data-component=settings-list>`),
  Te = e => (() => {
    var t = we();
    return _(t, () => e.children), p(() => v(t, `data-variant`, e.variant)), t;
  })(),
  Ee = h(`<div data-component=textarea-v2><textarea>`);
function De(e) {
  let [n, i] = t(e, [`class`, `classList`, `invalid`, `disabled`, `rows`, `surface`]);
  return (() => {
    var e = Ee(),
      t = e.firstChild;
    return b(t, r(i, {
      get rows() {
        return n.rows ?? 3;
      },
      get disabled() {
        return n.disabled;
      },
      get "aria-invalid"() {
        return n.invalid ? !0 : void 0;
      },
      "data-slot": `textarea-v2-textarea`
    }), !1, !1), p(t => {
      var r = n.surface ?? `base`,
        i = n.disabled ? `` : void 0,
        a = n.invalid ? `` : void 0,
        o = {
          ...n.classList,
          [n.class ?? ``]: !!n.class
        };
      return r !== t.e && v(e, `data-surface`, t.e = r), i !== t.t && v(e, `data-disabled`, t.t = i), a !== t.a && v(e, `data-invalid`, t.a = a), t.o = y(e, o, t.o), t;
    }, {
      e: void 0,
      t: void 0,
      a: void 0,
      o: void 0
    }), e;
  })();
}
export { $ as a, be as c, J as d, Y as f, B as g, H as h, Z as i, X as l, K as m, Te as n, Q as o, q as p, Ce as r, xe as s, De as t, ce as u };
