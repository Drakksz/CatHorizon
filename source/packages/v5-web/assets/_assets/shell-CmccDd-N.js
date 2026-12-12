import { r as e } from "./rolldown-runtime-hePW80VL.js";
import { E as t, F as n, H as r, N as i, P as a, T as o, a as s, c, d as l, h as u, i as d, s as f, v as p, x as m, y as h } from "./solid-DqNkeKnl.js";
import { _ as g, a as _, c as v, f as y, o as b, p as x, u as S, v as C } from "./web-9Hb5TzXy.js";
import { c as w, r as T } from "./gambiarra-glitch-fx-C27E4U0G.js";
import { Ct as E, En as D, Et as O, Mt as k, O as A, On as j, Pt as M, Qn as N, S as P, T as F, Tn as I, Tt as ee, X as L, Z as te, _ as ne, a as re, at as R, bt as ie, c as ae, ct as oe, dt as se, et as ce, f as le, gt as ue, ht as de, it as fe, l as pe, lt as me, n as he, nt as ge, o as _e, ot as ve, p as ye, qt as be, r as xe, rt as z, st as Se, t as Ce, tt as we, ut as B, v as Te, wn as Ee, y as De, yt as Oe } from "./current-CVmUuhob.js";
import { t as ke } from "./store-Dd_eI9Ib.js";
import { t as V } from "./icon-DBZoqc_u.js";
import { Aa as Ae, H as je, Ht as Me, Pt as Ne, Ri as Pe, ba as Fe, br as Ie, dt as Le, ft as Re, ra as ze } from "./dist-ChKk3hqX.js";
import { n as Be } from "./eventListener-DveANrYu.js";
import { n as Ve, t as H } from "./select-D_AClyqs.js";
import { t as He } from "./dist-QXOOOQd2.js";
import { n as U } from "./dialog-CVhNi0n7.js";
import { A as Ue, C as We, D as Ge, E as Ke, F as qe, G as Je, I as Ye, K as Xe, M as Ze, N as Qe, P as $e, T as et, U as tt, V as nt, f as rt, j as it, k as at, w as ot } from "./host-apis-k2WfHA0x.js";
import { E as st, i as W, m as ct, o as lt, u as ut, v as dt, w as ft } from "./language-B_v-O6-g.js";
import { a as pt, n as mt } from "./path-m0dFCAHb.js";
import { n as ht } from "./context-BRs7_cT0.js";
import { C as gt, D as _t, m as vt } from "./health-Dl7rgX9b.js";
import { c as yt } from "./promise-CKCZkyvx.js";
import { t as bt } from "./fuzzysort-ukaRp9PC.js";
import { t as G } from "./button-OngjAQ2b.js";
import { i as xt, n as St, o as Ct, r as wt, t as Tt } from "./dialog-Doyo_TVA.js";
import { t as Et } from "./dist-BCzSB-0r.js";
import { t as Dt } from "./text-input-D5cDrw0p.js";
import { t as Ot } from "./icon-button-tTjrRo1U.js";
import { i as kt, n as At, s as jt, t as Mt } from "./project-avatar-CaT-rJv6.js";
import { t as Nt } from "./tooltip-wFIVTIbq.js";
import { t as K } from "./menu-B1McHSKr.js";
import { c as Pt, d as Ft, g as It, h as q, i as Lt, l as Rt, n as J, o as zt, r as Bt, s as Vt, t as Ht } from "./textarea-Cr1rsGOm.js";
import { t as Y } from "./switch-BnJyeCOZ.js";
import { At as Ut, Cn as Wt, Dn as Gt, Nn as Kt, On as qt, Ot as Jt, Sn as Yt, Tn as Xt, Vt as Zt, a as Qt, bn as $t, c as en, hn as tn, i as nn, n as rn, pt as an, t as on, tn as sn, vn as cn, xn as ln, yn as un } from "./index-DQ8o4doe.js";
import { a as dn, i as fn, o as pn, r as mn, t as hn } from "./models-BUAMkQrC.js";
import { a as gn, i as X, r as _n, t as vn } from "./search-FCuzevSa.js";
import { t as yn } from "./time-D59Li_bU.js"; /* empty css                 */
import { o as bn, t as xn } from "./mcp-D_j93K52.js";
import { a as Sn, c as Cn, i as wn, l as Tn, o as En, r as Dn, s as On, t as kn } from "./dialog-D6Z3-lGJ.js"; /* empty css                    */
import { t as An } from "./truncated-text-DNIfSYrk.js";
import { t as jn } from "./mcp-dialog-BibN5hjm.js";
import { DialogServer as Mn } from "./dialog-BfSWgPxa.js";
import { n as Nn, r as Pn, t as Z } from "./row-bjb2OIaN.js";
import { t as Q } from "./tabs-DWZmoxcf.js";
import { createWebModelsPanel, createClientIntegrationsPanel, updatePanelLabel } from "./cathorizon-client-integrations.js";
import { providerRequestFailure, providerCredentialFields } from "./cathorizon-provider-feedback.js";
import { OpenCodeImportPanel } from "./cathorizon-session-import.js";
import { ProviderKeyDialog } from "./cathorizon-provider-key.js";
import { localManagementHeaders } from "./cathorizon-local-management.js";
import { useImportedConversationOpener } from "./index-DQ8o4doe.js";
import { T as createUpdateSignal, N as watchUpdateChange, P as disposeUpdatePanel } from "./solid-DqNkeKnl.js";
var Fn = [`Vibecoding`, `Programando`, `Vibecodando`, `Desenvolvendo`, `Codificando`, `Crackeando`, `Planejando`],
  In = [0, 2, 3, 5];
function Ln(e) {
  if (typeof e != `string`) return Fn[0];
  let t = e.trim().toLowerCase();
  return Fn.find(e => e.toLowerCase() === t) ?? Fn[0];
}
function Rn(e) {
  let t = typeof e == `number` ? e : typeof e == `string` && e.trim() ? Number(e) : NaN;
  return t === 0 || t === 2 || t === 3 || t === 5 ? t : 0;
}
var zn = g(`<span>`),
  Bn = g(`<div data-slot=timeline-detail-categories role=group><div data-slot=timeline-detail-columns><span aria-hidden=true></span><span></span><span></span></div><div data-slot=timeline-detail-list>`),
  Vn = g(`<div data-component=timeline-detail-control><div data-slot=settings-row-copy><label data-slot=settings-row-title></label><div data-slot=settings-row-description></div></div><div data-slot=timeline-detail-scale><div data-slot=timeline-detail-track aria-hidden=true></div><input data-action=settings-timeline-detail type=range min=0 step=1></div><p aria-live=polite><span data-slot=timeline-detail-summary></span> `),
  Hn = g(`<div data-slot=timeline-detail-category role=group><div data-slot=timeline-detail-activity><label></label></div><div data-slot=timeline-detail-placement><span data-slot=timeline-detail-field-label aria-hidden=true></span></div><div data-slot=timeline-detail-expansion>`),
  Un = g(`<span data-slot=timeline-detail-unavailable aria-hidden=true>`),
  Wn = g(`<span data-slot=timeline-detail-field-label aria-hidden=true>`),
  Gn = ue.toReversed();
function Kn(e) {
  let n = W(),
    r = t(),
    [i, a] = ke({}),
    o = h(() => de(e.value)),
    l = () => {
      let e = o();
      return e ? Gn.indexOf(e) : 2;
    },
    d = () => {
      let e = o();
      return e ? n.t(`settings.timeline.preset.${e.id}`) : n.t(`settings.timeline.custom`);
    };
  return (() => {
    var t = Vn(),
      f = t.firstChild,
      p = f.firstChild,
      h = p.nextSibling,
      g = f.nextSibling,
      _ = g.firstChild,
      b = _.nextSibling,
      S = g.nextSibling,
      C = S.firstChild;
    return C.nextSibling, y(p, `for`, `${r}-slider`), v(p, () => n.t(`settings.timeline.detail`)), y(h, `id`, `${r}-description`), v(h, () => n.t(`settings.timeline.description`)), v(_, u(s, {
      each: Gn,
      children: (e, t) => (() => {
        var e = zn();
        return m(n => {
          var r = t() <= l() ? `` : void 0,
            i = `${t() / (Gn.length - 1) * 100}%`;
          return r !== n.e && y(e, `data-selected`, n.e = r), i !== n.t && x(e, `inset-inline-start`, n.t = i), n;
        }, {
          e: void 0,
          t: void 0
        }), e;
      })()
    })), b.$$input = t => e.onChange({
      ...Gn[t.currentTarget.valueAsNumber].value
    }), y(b, `id`, `${r}-slider`), y(b, `aria-describedby`, `${r}-description ${r}-preset-description`), y(S, `id`, `${r}-preset-description`), v(C, () => n.t(`settings.timeline.summary`, {
      preset: d()
    })), v(S, () => n.t(`settings.timeline.description.${o()?.id ?? `custom`}`), null), v(t, u(Pn, {
      variant: `ghost`,
      "data-slot": `timeline-detail-advanced`,
      get defaultOpen() {
        return !o();
      },
      get children() {
        return [u(Pn.Trigger, {
          get children() {
            return [(() => {
              var e = zn();
              return v(e, () => n.t(`settings.timeline.advanced`)), e;
            })(), u(Pn.Arrow, {})];
          }
        }), u(Pn.Content, {
          get children() {
            var t = Bn(),
              o = t.firstChild,
              l = o.firstChild.nextSibling,
              d = l.nextSibling,
              f = o.nextSibling;
            return v(l, () => n.t(`settings.timeline.group`)), v(d, () => n.t(`settings.timeline.collapse`)), v(f, u(s, {
              each: se,
              children: t => (() => {
                var o = Hn(),
                  s = o.firstChild,
                  l = s.firstChild,
                  d = s.nextSibling,
                  f = d.firstChild,
                  p = d.nextSibling;
                return y(o, `aria-labelledby`, `${r}-${t}`), v(s, u(Nt, {
                  placement: `top`,
                  get value() {
                    return n.t(e.value[t].placement === `hidden` ? `settings.timeline.visibility.show` : `settings.timeline.visibility.hide`);
                  },
                  get children() {
                    return u(Ot, {
                      id: `${r}-${t}-visibility`,
                      type: `button`,
                      variant: `ghost-muted`,
                      size: `small`,
                      "data-action": `timeline-detail-visibility`,
                      get "aria-label"() {
                        return n.t(`settings.timeline.visibility.label`, {
                          activity: n.t(`settings.timeline.category.${t}`)
                        });
                      },
                      get "aria-pressed"() {
                        return e.value[t].placement !== `hidden`;
                      },
                      onClick: () => {
                        let n = e.value[t].placement;
                        n !== `hidden` && a(t, n), e.onChange({
                          ...e.value,
                          [t]: {
                            ...e.value[t],
                            placement: n === `hidden` ? i[t] ?? `grouped` : `hidden`
                          }
                        });
                      },
                      get icon() {
                        return u(V, {
                          get name() {
                            return e.value[t].placement === `hidden` ? `outline-eye-slash` : `outline-eye`;
                          }
                        });
                      }
                    });
                  }
                }), l), y(l, `id`, `${r}-${t}`), y(l, `for`, `${r}-${t}-visibility`), v(l, () => n.t(`settings.timeline.category.${t}`)), v(f, () => n.t(`settings.timeline.group`)), v(d, u(c, {
                  get when() {
                    return e.value[t].placement !== `hidden`;
                  },
                  get fallback() {
                    return Un();
                  },
                  get children() {
                    return u(Y, {
                      "data-category": t,
                      "data-field": `placement`,
                      hideLabel: !0,
                      get checked() {
                        return e.value[t].placement === `grouped`;
                      },
                      onChange: n => e.onChange({
                        ...e.value,
                        [t]: {
                          ...e.value[t],
                          placement: n ? `grouped` : `separate`
                        }
                      }),
                      get children() {
                        return n.t(`settings.timeline.grouped.label`, {
                          activity: n.t(`settings.timeline.category.${t}`)
                        });
                      }
                    });
                  }
                }), null), v(p, t === `shell` || t === `edit` || t === `thinking` ? [(() => {
                  var e = Wn();
                  return v(e, () => n.t(`settings.timeline.collapse`)), e;
                })(), u(c, {
                  get when() {
                    return e.value[t].placement !== `hidden`;
                  },
                  get fallback() {
                    return Un();
                  },
                  get children() {
                    return u(Y, {
                      "data-category": t,
                      "data-field": `details`,
                      hideLabel: !0,
                      get checked() {
                        return e.value[t].details === `collapsed`;
                      },
                      onChange: n => e.onChange({
                        ...e.value,
                        [t]: {
                          ...e.value[t],
                          details: n ? `collapsed` : `expanded`
                        }
                      }),
                      get children() {
                        return n.t(`settings.timeline.collapsed.label`, {
                          activity: n.t(`settings.timeline.category.${t}`)
                        });
                      }
                    });
                  }
                })] : null), m(() => y(o, `data-hidden`, e.value[t].placement === `hidden` ? `` : void 0)), o;
              })()
            })), m(() => y(t, `aria-label`, n.t(`settings.timeline.advanced.description`))), t;
          }
        })];
      }
    }), null), m(e => {
      var t = `${l() / (Gn.length - 1) * 100}%`,
        n = Gn.length - 1,
        r = d();
      return t !== e.e && x(_, `--timeline-detail-progress`, e.e = t), n !== e.t && y(b, `max`, e.t = n), r !== e.a && y(b, `aria-valuetext`, e.a = r), e;
    }, {
      e: void 0,
      t: void 0,
      a: void 0
    }), m(() => b.value = l()), t;
  })();
}
b([`input`]);
function qn() {
  let e = We();
  return u(s, {
    get each() {
      return e.plugins.pages();
    },
    children: t => u(Q.Content, {
      get value() {
        return t.value.id;
      },
      class: `settings-panel`,
      get children() {
        return u(an, {
          get plugin() {
            return t.plugin;
          },
          children: () => t.value.render({
            get target() {
              let n = e.view();
              return n.tab === t.value.id ? n.target : void 0;
            }
          })
        });
      }
    })
  });
}
function Jn(e) {
  let t = We();
  return u(s, {
    get each() {
      return t.plugins.sections(e.page, e.section);
    },
    children: e => u(an, {
      get plugin() {
        return e.plugin;
      },
      children: () => e.value.render({
        get target() {
          return t.view().target;
        }
      })
    })
  });
}
var Yn = 15e3;
function Xn(e, t) {
  return {
    status: `disabled`,
    issued: 0,
    value: e,
    meta: t
  };
}
function Zn(e, t) {
  return t.type === `source.synced` ? er(e, t.source) : t.type === `write.requested` ? tr(e, t.value) : t.type === `load.succeeded` || t.type === `load.failed` ? nr(e, t) : e.status !== `writing` || e.attempt !== t.attempt ? {
    state: e,
    effects: []
  } : t.type === `write.succeeded` ? rr(e) : ir(e, t.type === `write.failed` ? {
    kind: `failed`,
    message: t.message
  } : {
    kind: `timeout`
  });
}
function Qn(e) {
  return e.status === `writing` ? e.queued ? e.queued.value : e.active : e.value;
}
function $n(e) {
  return e.meta;
}
function er(e, t) {
  let n = Qn(e);
  if (t === void 0) return e.status === `disabled` ? {
    state: e,
    effects: []
  } : {
    state: {
      status: `disabled`,
      issued: e.issued,
      value: n,
      meta: e.meta
    },
    effects: []
  };
  if (e.status !== `disabled` && Object.is(e.source, t)) return {
    state: e,
    effects: []
  };
  let r = e.issued + 1;
  return {
    state: {
      status: `idle`,
      issued: r,
      source: t,
      value: n,
      meta: e.meta,
      load: {
        attempt: r,
        metaOnly: !1
      }
    },
    effects: [{
      type: `load`,
      attempt: r,
      source: t
    }]
  };
}
function tr(e, t) {
  if (e.status === `disabled` || Object.is(t, Qn(e))) return {
    state: e,
    effects: []
  };
  if (e.status === `writing`) return {
    state: {
      ...e,
      queued: Object.is(t, e.active) ? void 0 : {
        value: t
      }
    },
    effects: []
  };
  let n = e.issued + 1;
  return {
    state: {
      status: `writing`,
      issued: n,
      source: e.source,
      meta: e.meta,
      load: e.load,
      attempt: n,
      confirmed: e.value,
      active: t,
      queued: void 0,
      reread: !1
    },
    effects: [sr(n, e.source, t)]
  };
}
function nr(e, t) {
  if (e.status === `disabled` || e.load?.attempt !== t.attempt) return {
    state: e,
    effects: []
  };
  if (t.type === `load.failed`) return {
    state: {
      ...e,
      load: void 0
    },
    effects: []
  };
  let n = !e.load.metaOnly;
  return e.status === `idle` ? {
    state: {
      ...e,
      load: void 0,
      meta: t.meta,
      value: n ? t.value : e.value
    },
    effects: []
  } : {
    state: {
      ...e,
      load: void 0,
      meta: t.meta,
      confirmed: n ? t.value : e.confirmed
    },
    effects: []
  };
}
function rr(e) {
  let t = e.load && {
    attempt: e.load.attempt,
    metaOnly: !0
  };
  return !e.queued || Object.is(e.queued.value, e.active) ? ar({
    ...e,
    load: t
  }, e.active, e.reread, []) : or({
    ...e,
    load: t,
    confirmed: e.active
  }, e.queued.value, e.reread);
}
function ir(e, t) {
  let n = e.reread || t.kind === `timeout`;
  return e.queued && !Object.is(e.queued.value, e.confirmed) ? or(e, e.queued.value, n) : ar(e, e.confirmed, n, e.queued ? [] : [{
    type: `notify.error`,
    failure: t
  }]);
}
function ar(e, t, n, r) {
  let i = {
    status: `idle`,
    issued: e.issued,
    source: e.source,
    value: t,
    meta: e.meta,
    load: e.load
  };
  if (!n) return {
    state: i,
    effects: r
  };
  let a = e.issued + 1;
  return {
    state: {
      ...i,
      issued: a,
      load: {
        attempt: a,
        metaOnly: !1
      }
    },
    effects: [...r, {
      type: `load`,
      attempt: a,
      source: e.source
    }]
  };
}
function or(e, t, n) {
  let r = e.issued + 1;
  return {
    state: {
      ...e,
      issued: r,
      attempt: r,
      active: t,
      queued: void 0,
      reread: n
    },
    effects: [sr(r, e.source, t)]
  };
}
function sr(e, t, n) {
  return {
    type: `write`,
    attempt: e,
    source: t,
    value: n,
    timeoutMs: Yn
  };
}
function cr(e) {
  let [t, n] = o(Xn(e.initial, e.initialMeta)),
    i = new Map(),
    a = e => r(() => {
      let r = t(),
        i = Zn(r, e);
      i.state !== r && n(i.state), i.effects.forEach(c);
    }),
    s = (e, t) => {
      clearTimeout(i.get(e)), i.delete(e), a(t);
    };
  function c(t) {
    if (t.type === `notify.error`) return e.onError?.(t.failure);
    let n = t.attempt;
    if (t.type === `load`) {
      Promise.try(() => e.load(t.source)).then(e => a({
        type: `load.succeeded`,
        attempt: n,
        value: e.value,
        meta: e.meta
      }), () => a({
        type: `load.failed`,
        attempt: n
      }));
      return;
    }
    i.set(n, setTimeout(() => s(n, {
      type: `write.timed-out`,
      attempt: n
    }), t.timeoutMs)), Promise.try(() => e.write(t.value, t.source)).then(() => s(n, {
      type: `write.succeeded`,
      attempt: n
    }), e => s(n, {
      type: `write.failed`,
      attempt: n,
      message: ae(e, ``)
    }));
  }
  return p(() => a({
    type: `source.synced`,
    source: e.source()
  })), {
    value: () => Qn(t()),
    meta: () => $n(t()),
    select: e => a({
      type: `write.requested`,
      value: e
    })
  };
}
function lr(e) {
  let t = W(),
    n = cr({
      source: _e(e),
      initial: ``,
      initialMeta: [],
      load: async e => {
        let [t, n] = await Promise.all([e.sdk.api.config.get().catch(() => []), e.sdk.api.config.shells().catch(() => [])]),
          r = t.findIndex(e => e.type === `directory`);
        return {
          meta: n,
          value: (r === -1 ? t : t.slice(0, r)).flatMap(e => e.type === `document` && e.info.shell !== void 0 ? [e.info.shell] : []).at(-1) ?? ``
        };
      },
      write: async (e, t) => {
        await t.sdk.api.experimental.config.update({
          shell: e || null
        });
      },
      onError: e => A({
        variant: `error`,
        title: t.t(`common.requestFailed`),
        description: e.kind === `timeout` ? t.t(`home.sessions.load.timeout`) : e.message || t.t(`common.requestFailed`)
      })
    });
  return {
    shells: n.meta,
    current: n.value,
    select: n.select
  };
}
function ur() {
  let e = B(),
    t = st(),
    r = W(),
    i = ht(),
    a = h(() => i.ids().map(e => ({
      id: e,
      name: i.name(e)
    })));
  return n(() => void i.loadThemes()), {
    scheme: {
      current: i.colorScheme,
      select: e => i.setColorScheme(e)
    },
    theme: {
      options: a,
      current: h(() => a().find(e => e.id === i.themeId())),
      select: e => e && i.setTheme(e.id)
    },
    zoom: {
      available: () => t.zoomLevel !== void 0,
      options: [...Zt],
      current: () => t.zoomLevel?.() ?? 1,
      label: e => new Intl.NumberFormat(r.intl(), {
        style: `percent`
      }).format(e),
      select: e => void t.setZoomLevel?.(e)
    },
    reduceMotion: {
      current: e.appearance.reduceMotion,
      select: t => e.appearance.setReduceMotion(t)
    },
    fonts: {
      ui: h(() => ({
        value: ve(e.appearance.uiFont()),
        family: R(e.appearance.uiFont()),
        placeholder: fe
      })),
      code: h(() => ({
        value: ge(e.appearance.font()),
        family: we(e.appearance.font()),
        placeholder: ce
      })),
      terminal: h(() => ({
        value: me(e.appearance.terminalFont()),
        family: oe(e.appearance.terminalFont()),
        placeholder: Se
      })),
      setUI: t => e.appearance.setUIFont(t),
      setCode: t => e.appearance.setFont(t),
      setTerminal: t => e.appearance.setTerminalFont(t)
    }
  };
}
var dr = {
    id: `none`,
    label: `sound.option.none`
  },
  fr = [dr, ...L];
function pr() {
  let e = B(),
    t = Wt(te),
    n = (e, n, r, i) => ({
      current: h(() => e() ? fr.find(e => e.id === n()) ?? dr : dr),
      highlight: e => {
        e && t.play(e.id === `none` ? void 0 : e.id);
      },
      select: e => {
        if (e) {
          if (e.id === `none`) {
            r(!1), t.stop();
            return;
          }
          r(!0), i(e.id), t.play(e.id);
        }
      }
    });
  return {
    agent: n(e.sounds.agentEnabled, e.sounds.agent, t => e.sounds.setAgentEnabled(t), t => e.sounds.setAgent(t)),
    permissions: n(e.sounds.permissionsEnabled, e.sounds.permissions, t => e.sounds.setPermissionsEnabled(t), t => e.sounds.setPermissions(t)),
    questions: n(e.sounds.questionsEnabled, e.sounds.questions, t => e.sounds.setQuestionsEnabled(t), t => e.sounds.setQuestions(t)),
    errors: n(e.sounds.errorsEnabled, e.sounds.errors, t => e.sounds.setErrorsEnabled(t), t => e.sounds.setErrors(t))
  };
}
var mr = g(`<fieldset data-component=interface-mode data-action=settings-tab-layout><legend class=sr-only>`),
  hr = g(`<span data-slot=preview-strip>`),
  gr = g(`<span data-slot=preview-rail>`),
  _r = g(`<label data-slot=interface-mode-option><input type=radio><span data-slot=interface-mode-sketch aria-hidden=true><span data-slot=preview-page><span data-slot=preview-line></span><span data-slot=preview-line></span><span data-slot=preview-composer></span></span></span><span data-slot=interface-mode-name>`),
  vr = g(`<span data-slot=preview-tab>`),
  yr = g(`<span data-slot=preview-tab><i>`),
  br = [{
    id: `top`,
    layout: `horizontal`
  }, {
    id: `side`,
    layout: `vertical`
  }, {
    id: `inbox`,
    layout: `inbox`
  }];
function xr() {
  let e = W(),
    n = B(),
    r = t();
  return u(Z, {
    get title() {
      return e.t(`settings.general.row.interfaceMode.title`);
    },
    get description() {
      return e.t(`settings.general.row.interfaceMode.description`);
    },
    align: `start`,
    get children() {
      var t = mr(),
        i = t.firstChild;
      return v(i, () => e.t(`settings.general.row.interfaceMode.title`)), v(t, u(s, {
        each: br,
        children: t => (() => {
          var i = _r(),
            a = i.firstChild,
            o = a.nextSibling,
            c = o.firstChild,
            d = o.nextSibling;
          return a.addEventListener(`change`, () => n.appearance.setTabLayout(t.layout)), y(a, `name`, r), v(o, u(l, {
            get children() {
              return [u(f, {
                get when() {
                  return t.id === `top`;
                },
                get children() {
                  var e = hr();
                  return v(e, u(s, {
                    each: [0, 1, 2],
                    children: e => (() => {
                      var t = vr();
                      return y(t, `data-active`, e === 0 ? `` : void 0), t;
                    })()
                  })), e;
                }
              }), u(f, {
                get when() {
                  return t.id === `side`;
                },
                get children() {
                  var e = gr();
                  return v(e, u(s, {
                    each: [0, 1, 2, 3],
                    children: e => (() => {
                      var t = vr();
                      return y(t, `data-active`, e === 0 ? `` : void 0), t;
                    })()
                  })), e;
                }
              }), u(f, {
                get when() {
                  return t.id === `inbox`;
                },
                get children() {
                  var e = gr();
                  return v(e, u(s, {
                    each: Sr,
                    children: (e, t) => (() => {
                      var n = yr(),
                        r = n.firstChild;
                      return y(r, `data-status`, e), m(() => y(n, `data-active`, t() === 0 ? `` : void 0)), n;
                    })()
                  })), e;
                }
              })];
            }
          }), c), v(d, () => e.t(`settings.general.row.interfaceMode.${t.id}`)), m(e => {
            var r = n.appearance.tabLayout() === t.layout ? `` : void 0,
              a = t.id;
            return r !== e.e && y(i, `data-checked`, e.e = r), a !== e.t && y(o, `data-mode`, e.t = a), e;
          }, {
            e: void 0,
            t: void 0
          }), m(() => a.value = t.id), m(() => a.checked = n.appearance.tabLayout() === t.layout), i;
        })()
      }), null), t;
    }
  });
}
var Sr = [`approval`, `done`, `working`, `working`],
  Cr = g(`<section class=settings-section><h3 class=settings-section-title>`);
function wr() {
  let e = W(),
    t = _t(),
    [n, r] = ke({
      status: `loading`,
      saving: !1
    }),
    i = h(() => t.list.flatMap(e => {
      let t = gt.http(e);
      return t?.url ? [{
        http: t
      }] : [];
    })),
    a = e => localManagementHeaders(e),
    o = async () => {
      let t = i()[0];
      if (!t) {
        r({
          status: `error`,
          error: e.t(`settings.larpcode.egress.unavailable`)
        });
        return;
      }
      try {
        let e = await fetch(new URL(`/_larpcode/settings`, t.http.url), {
          headers: a(t.http)
        });
        if (!e.ok) throw Error(`HTTP ${e.status}`);
        let n = (await e.json()).settings?.egress;
        if (n !== `warp` && n !== `tor`) throw Error(`missing egress setting`);
        r({
          status: `ready`,
          egress: n,
          error: void 0
        });
      } catch (t) {
        r({
          status: `error`,
          error: `${e.t(`settings.larpcode.egress.unavailable`)} ${t instanceof Error ? t.message : String(t)}`
        });
      }
    },
    s = async t => {
      if (!(n.saving || t === n.egress)) {
        r(`saving`, !0);
        try {
          await Promise.all(i().map(async ({
            http: e
          }) => {
            let n = await fetch(new URL(`/_larpcode/settings`, e.url), {
              method: `POST`,
              headers: {
                ...a(e),
                "content-type": `application/json`
              },
              body: JSON.stringify({
                egress: t
              })
            });
            if (!n.ok) throw Error(`HTTP ${n.status}`);
          })), r({
            status: `ready`,
            egress: t,
            saving: !1,
            error: void 0
          });
        } catch (t) {
          r({
            saving: !1,
            error: `${e.t(`settings.larpcode.egress.unavailable`)} ${t instanceof Error ? t.message : String(t)}`
          });
        }
      }
    };
  p(() => {
    i().length !== 0 && o();
  });
  let l = h(() => [{
    value: `warp`,
    label: e.t(`settings.larpcode.egress.warp`)
  }, {
    value: `tor`,
    label: e.t(`settings.larpcode.egress.tor`)
  }]);
  return u(c, {
    get when() {
      return n.egress;
    },
    get children() {
      var t = Cr(),
        r = t.firstChild;
      return v(r, () => e.t(`settings.larpcode.section`)), v(t, u(J, {
        get children() {
          return u(Z, {
            get title() {
              return e.t(`settings.larpcode.egress.title`);
            },
            get description() {
              return n.error ?? (n.egress === `tor` ? e.t(`settings.larpcode.egress.description.tor`) : e.t(`settings.larpcode.egress.description.warp`));
            },
            get children() {
              return u(H, {
                "data-action": `settings-larpcode-egress`,
                get "aria-label"() {
                  return e.t(`settings.larpcode.egress.title`);
                },
                get options() {
                  return l();
                },
                get current() {
                  return l().find(e => e.value === n.egress);
                },
                value: e => e.value,
                label: e => e.label,
                placement: `bottom-end`,
                gutter: 6,
                onSelect: e => e && void s(e.value)
              });
            }
          });
        }
      }), null), m(() => y(t, `aria-label`, e.t(`settings.larpcode.section`))), t;
    }
  });
}
var Tr = g(`<div data-action=settings-auto-accept-permissions>`),
  Er = g(`<div data-action=settings-show-custom-agents>`),
  Dr = g(`<div data-action=settings-rich-presence>`),
  Or = g(`<div data-action=settings-pinch-zoom>`),
  kr = g(`<div data-action=settings-spellcheck>`),
  Ar = g(`<div data-action=settings-mobile-titlebar-bottom>`),
  jr = g(`<div class=settings-section><h3 class=settings-section-title>`),
  Mr = g(`<div class=settings-tab-header><div class=settings-tab-header-row><div class="flex flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted">`),
  Nr = g(`<div class="border-b-[0.5px] border-v2-border-border-base py-5">`),
  Pr = g(`<div data-action=settings-show-turn-diffs>`),
  Fr = g(`<div class="settings-tab-body settings-tab-body--sectioned"><section class=settings-section><h3 class=settings-section-title>`),
  Ir = () => {
    let e = W(),
      t = B();
    return u(Z, {
      get title() {
        return e.t(`command.permissions.autoaccept.enable`);
      },
      get description() {
        return e.t(`settings.permissions.autoAccept.default.description`);
      },
      get children() {
        var e = Tr();
        return v(e, u(Y, {
          get checked() {
            return t.permissions.autoApproveDefault();
          },
          onChange: e => t.permissions.setAutoApproveDefault(e)
        })), e;
      }
    });
  },
  Lr = () => {
    let e = W(),
      t = B(),
      n = h(() => [{
        value: `last-used`,
        label: e.t(`settings.workspaces.default.lastUsed`)
      }, {
        value: `local`,
        label: e.t(`settings.workspaces.default.local`)
      }, {
        value: `new`,
        label: e.t(`settings.workspaces.default.new`)
      }]);
    return u(Z, {
      get title() {
        return e.t(`settings.workspaces.default.title`);
      },
      get description() {
        return e.t(`settings.workspaces.default.description`);
      },
      get children() {
        return u(H, {
          "data-action": `settings-workspace-destination`,
          get options() {
            return n();
          },
          get current() {
            return n().find(e => e.value === t.workspaces.defaultDestination());
          },
          value: e => e.value,
          label: e => e.label,
          placement: `bottom-end`,
          gutter: 6,
          onSelect: e => e && t.workspaces.setDefaultDestination(e.value)
        });
      }
    });
  },
  Rr = e => {
    let t = W(),
      n = h(() => Yt({
        shells: e.controller.shells(),
        current: e.controller.current()
      }));
    return u(Z, {
      get title() {
        return t.t(`settings.general.row.shell.title`);
      },
      get description() {
        return t.t(`settings.general.row.shell.description`);
      },
      get children() {
        return u(H, {
          "data-action": `settings-shell`,
          get options() {
            return n();
          },
          get current() {
            return n().find(t => t.value === e.controller.current()) ?? n()[0];
          },
          placement: `bottom-end`,
          gutter: 6,
          value: e => e.id,
          label: e => e.id === `auto` ? t.t(`settings.general.row.shell.autoDefault`) : e.terminalOnly ? `${e.name} (${t.t(`settings.general.row.shell.terminalOnly`)})` : e.name,
          onSelect: t => t && e.controller.select(t.value)
        });
      }
    });
  },
  zr = () => {
    let e = W(),
      t = B(),
      n = h(() => [{
        value: `queue`,
        label: e.t(`settings.general.row.followUpBehavior.queue`)
      }, {
        value: `steer`,
        label: e.t(`settings.general.row.followUpBehavior.steer`)
      }]);
    return u(Z, {
      get title() {
        return e.t(`settings.general.row.followUpBehavior.title`);
      },
      get description() {
        return e.t(`settings.general.row.followUpBehavior.description`, {
          keybind: nt(`mod+enter`, e.t)
        });
      },
      get children() {
        return u(H, {
          "data-action": `settings-follow-up-behavior`,
          get options() {
            return n();
          },
          get current() {
            return n().find(e => e.value === t.general.followUpBehavior());
          },
          value: e => e.value,
          label: e => e.label,
          placement: `bottom-end`,
          gutter: 6,
          onSelect: e => e && t.general.setFollowUpBehavior(e.value)
        });
      }
    });
  },
  Br = () => {
    let e = W(),
      t = B(),
      n = h(() => [{
        value: `off`,
        label: e.t(`settings.timeline.row.backgroundActivity.off`)
      }, {
        value: `left`,
        label: e.t(`settings.timeline.row.backgroundActivity.left`)
      }, {
        value: `center`,
        label: e.t(`settings.timeline.row.backgroundActivity.center`)
      }, {
        value: `right`,
        label: e.t(`settings.timeline.row.backgroundActivity.right`)
      }]);
    return u(Z, {
      get title() {
        return e.t(`settings.timeline.row.backgroundActivity.title`);
      },
      get description() {
        return e.t(`settings.timeline.row.backgroundActivity.description`);
      },
      get children() {
        return u(H, {
          "data-action": `settings-background-activity`,
          get "aria-label"() {
            return e.t(`settings.timeline.row.backgroundActivity.title`);
          },
          get options() {
            return n();
          },
          get current() {
            return n().find(e => e.value === t.general.backgroundActivity());
          },
          value: e => e.value,
          label: e => e.label,
          placement: `bottom-end`,
          gutter: 6,
          onSelect: e => e && t.general.setBackgroundActivity(e.value)
        });
      }
    });
  },
  Vr = () => {
    let e = W(),
      t = B(),
      n = h(() => [{
        value: `focused`,
        label: e.t(`settings.timeline.row.width.focused`)
      }, {
        value: `comfortable`,
        label: e.t(`settings.timeline.row.width.comfortable`)
      }, {
        value: `wide`,
        label: e.t(`settings.timeline.row.width.wide`)
      }]);
    return u(Z, {
      get title() {
        return e.t(`settings.timeline.row.width.title`);
      },
      get description() {
        return e.t(`settings.timeline.row.width.description`);
      },
      get children() {
        return u(H, {
          "data-action": `settings-timeline-width`,
          get "aria-label"() {
            return e.t(`settings.timeline.row.width.title`);
          },
          get options() {
            return n();
          },
          get current() {
            return n().find(e => e.value === t.general.timelineWidth());
          },
          value: e => e.value,
          label: e => e.label,
          placement: `bottom-end`,
          gutter: 6,
          onSelect: e => e && t.general.setTimelineWidth(e.value)
        });
      }
    });
  },
  Hr = () => {
    let e = W(),
      t = h(() => e.locales.map(t => ({
        value: t,
        label: e.label(t)
      })));
    return u(Z, {
      get title() {
        return e.t(`settings.general.row.language.title`);
      },
      get description() {
        return e.t(`settings.general.row.language.description`);
      },
      get children() {
        return u(H, {
          "data-action": `settings-language`,
          get options() {
            return t();
          },
          placement: `bottom-end`,
          gutter: 6,
          get current() {
            return t().find(t => t.value === e.locale());
          },
          value: e => e.value,
          label: e => e.label,
          onSelect: t => t && e.setLocale(t.value)
        });
      }
    });
  },
  Ur = () => {
    let e = W(),
      t = st(),
      r = B(),
      i = He(`(max-width: 767px)`),
      a = h(() => t.platform === `desktop`),
      s = cr({
        source: () => a() && `getPinchZoomEnabled` in t || void 0,
        initial: !1,
        initialMeta: void 0,
        load: async () => ({
          value: (await t.getPinchZoomEnabled?.()) ?? !1,
          meta: void 0
        }),
        write: e => t.setPinchZoomEnabled?.(e)
      }),
      l = cr({
        source: () => a() && `getSpellcheckEnabled` in t || void 0,
        initial: !0,
        initialMeta: void 0,
        load: async () => ({
          value: (await t.getSpellcheckEnabled?.()) ?? !0,
          meta: void 0
        }),
        write: e => t.setSpellcheckEnabled?.(e)
      }),
      d = _t(),
      [f, p] = o(!0),
      [g, _] = o(Fn[0]),
      [b, x] = o(0),
      S = h(() => {
        for (let e of d.list) {
          let t = gt.http(e);
          if (t?.url) return {
            http: t
          };
        }
      }),
      C = () => localManagementHeaders(S());
    n(() => {
      let e = S();
      e?.http?.url && fetch(new URL(`/_larpcode/rich-presence`, e.http.url), {
        headers: C()
      }).then(e => e.json()).then(e => {
        typeof e.enabled == `boolean` && p(e.enabled), e.mode !== void 0 && _(Ln(e.mode)), e.activityType !== void 0 && x(Rn(e.activityType));
      }).catch(() => void 0);
    });
    let w = e => {
        typeof e.enabled == `boolean` && p(e.enabled), e.mode !== void 0 && _(e.mode), e.activityType !== void 0 && x(e.activityType);
        let t = S();
        t?.http?.url && fetch(new URL(`/_larpcode/rich-presence`, t.http.url), {
          method: `POST`,
          headers: {
            ...C(),
            "content-type": `application/json`
          },
          body: JSON.stringify(e)
        }).catch(() => void 0);
      },
      T = h(() => Fn.map(e => ({
        value: e,
        label: e
      }))),
      E = t => t === 2 ? e.t(`gb.richPresence.type.listening`) : t === 3 ? e.t(`gb.richPresence.type.watching`) : t === 5 ? e.t(`gb.richPresence.type.competing`) : e.t(`gb.richPresence.type.playing`),
      D = h(() => In.map(e => ({
        value: e,
        label: E(e)
      }))),
      O = () => (() => {
        var t = jr(),
          n = t.firstChild;
        return v(n, () => e.t(`settings.general.section.general`)), v(t, u(J, {
          get children() {
            return [u(xr, {}), u(Hr, {}), u(Lr, {}), u(Ir, {}), u(Z, {
              get title() {
                return e.t(`settings.general.row.showCustomAgents.title`);
              },
              get description() {
                return e.t(`settings.general.row.showCustomAgents.description`);
              },
              get children() {
                var e = Er();
                return v(e, u(Y, {
                  get checked() {
                    return r.general.showCustomAgents();
                  },
                  onChange: e => r.general.setShowCustomAgents(e)
                })), e;
              }
            }), u(zr, {}), u(Z, {
              get title() {
                return e.t(`gb.richPresence.title`);
              },
              get description() {
                return e.t(`gb.richPresence.description`);
              },
              get children() {
                var e = Dr();
                return v(e, u(Y, {
                  get checked() {
                    return f();
                  },
                  onChange: e => w({
                    enabled: e
                  })
                })), e;
              }
            }), u(Z, {
              get title() {
                return e.t(`gb.richPresence.mode.title`);
              },
              get description() {
                return e.t(`gb.richPresence.mode.description`);
              },
              get children() {
                return u(H, {
                  "data-action": `settings-rich-presence-mode`,
                  get options() {
                    return T();
                  },
                  get current() {
                    return T().find(e => e.value === g());
                  },
                  value: e => e.value,
                  label: e => e.label,
                  placement: `bottom-end`,
                  gutter: 6,
                  onSelect: e => e && w({
                    mode: e.value
                  })
                });
              }
            }), u(Z, {
              get title() {
                return e.t(`gb.richPresence.type.title`);
              },
              get description() {
                return e.t(`gb.richPresence.type.description`);
              },
              get children() {
                return u(H, {
                  "data-action": `settings-rich-presence-type`,
                  get options() {
                    return D();
                  },
                  get current() {
                    return D().find(e => e.value === b());
                  },
                  value: e => String(e.value),
                  label: e => e.label,
                  placement: `bottom-end`,
                  gutter: 6,
                  onSelect: e => e && w({
                    activityType: e.value
                  })
                });
              }
            }), u(c, {
              get when() {
                return a();
              },
              get children() {
                return [u(Z, {
                  get title() {
                    return e.t(`settings.general.row.pinchZoom.title`);
                  },
                  get description() {
                    return e.t(`settings.general.row.pinchZoom.description`);
                  },
                  get children() {
                    var e = Or();
                    return v(e, u(Y, {
                      get checked() {
                        return s.value();
                      },
                      get onChange() {
                        return s.select;
                      }
                    })), e;
                  }
                }), u(Z, {
                  get title() {
                    return e.t(`settings.general.row.spellcheck.title`);
                  },
                  get description() {
                    return e.t(`settings.general.row.spellcheck.description`);
                  },
                  get children() {
                    var e = kr();
                    return v(e, u(Y, {
                      get checked() {
                        return l.value();
                      },
                      get onChange() {
                        return l.select;
                      }
                    })), e;
                  }
                })];
              }
            }), u(Jn, {
              page: `general`,
              section: `general`
            }), u(c, {
              get when() {
                return i();
              },
              get children() {
                return u(Z, {
                  get title() {
                    return e.t(`settings.general.row.mobileTitlebarBottom.title`);
                  },
                  get description() {
                    return e.t(`settings.general.row.mobileTitlebarBottom.description`);
                  },
                  get children() {
                    var e = Ar();
                    return v(e, u(Y, {
                      get checked() {
                        return r.general.mobileTitlebarPosition() === `bottom`;
                      },
                      onChange: e => r.general.setMobileTitlebarPosition(e ? `bottom` : `top`)
                    })), e;
                  }
                });
              }
            })];
          }
        }), null), t;
      })();
    return [(() => {
      var t = Mr(),
        n = t.firstChild.firstChild.firstChild,
        r = n.nextSibling;
      return v(n, () => e.t(`settings.tab.preferences`)), v(r, () => e.t(`settings.preferences.description`)), t;
    })(), (() => {
      var t = Fr(),
        n = t.firstChild,
        i = n.firstChild;
      return v(t, u(O, {}), n), v(t, u(wr, {}), n), v(i, () => e.t(`settings.timeline.title`)), v(n, u(J, {
        get children() {
          return [(() => {
            var e = Nr();
            return v(e, u(Kn, {
              get value() {
                return r.general.timelineDetail();
              },
              get onChange() {
                return r.general.setTimelineDetail;
              }
            })), e;
          })(), u(Vr, {}), u(Br, {}), u(Z, {
            get title() {
              return e.t(`settings.timeline.row.turnDiffs.title`);
            },
            get description() {
              return e.t(`settings.timeline.row.turnDiffs.description`);
            },
            get children() {
              var e = Pr();
              return v(e, u(Y, {
                get checked() {
                  return r.general.showTurnDiffs();
                },
                onChange: e => r.general.setShowTurnDiffs(e)
              })), e;
            }
          })];
        }
      }), null), v(t, u(Jn, {
        page: `general`
      }), null), m(() => y(n, `aria-label`, e.t(`settings.timeline.title`))), t;
    })()];
  },
  Wr = g(`<div class="w-full sm:w-[220px]">`),
  Gr = g(`<div class=settings-tab-header><div class=settings-tab-header-row><div class="flex flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted">`),
  Kr = g(`<div class="settings-tab-body settings-tab-body--sectioned"><div class=settings-section><h3 class=settings-section-title>`),
  qr = [{
    value: `system`,
    label: `settings.appearance.row.reduceMotion.system`
  }, {
    value: `on`,
    label: `settings.appearance.row.reduceMotion.on`
  }, {
    value: `off`,
    label: `settings.appearance.row.reduceMotion.off`
  }],
  Jr = {
    ui: {
      action: `settings-ui-font`,
      title: `settings.general.row.uiFont.title`,
      description: `settings.general.row.uiFont.description`,
      font: `ui`,
      input: `setUI`
    },
    code: {
      action: `settings-code-font`,
      title: `settings.general.row.font.title`,
      description: `settings.general.row.font.description`,
      font: `code`,
      input: `setCode`
    },
    terminal: {
      action: `settings-terminal-font`,
      title: `settings.general.row.terminalFont.title`,
      description: `settings.general.row.terminalFont.description`,
      font: `terminal`,
      input: `setTerminal`
    }
  },
  Yr = e => {
    let t = W(),
      n = () => Jr[e.kind];
    return u(Z, {
      get title() {
        return t.t(n().title);
      },
      get description() {
        return t.t(n().description);
      },
      get children() {
        var r = Wr();
        return v(r, u(Dt, {
          get "data-action"() {
            return n().action;
          },
          type: `text`,
          appearance: `base`,
          get value() {
            return e.fonts[n().font]().value;
          },
          onInput: t => e.fonts[n().input](t.currentTarget.value),
          get placeholder() {
            return e.fonts[n().font]().placeholder;
          },
          spellcheck: !1,
          autocorrect: `off`,
          autocomplete: `off`,
          autocapitalize: `off`,
          get "aria-label"() {
            return t.t(n().title);
          },
          get style() {
            return {
              "font-family": e.fonts[n().font]().family
            };
          }
        })), r;
      }
    });
  },
  Xr = () => {
    let e = W(),
      t = ur();
    return [(() => {
      var t = Gr(),
        n = t.firstChild.firstChild.firstChild,
        r = n.nextSibling;
      return v(n, () => e.t(`settings.general.section.appearance`)), v(r, () => e.t(`settings.appearance.description`)), t;
    })(), (() => {
      var n = Kr(),
        r = n.firstChild,
        i = r.firstChild;
      return v(i, () => e.t(`gb.theme.typographySection`)), v(r, u(J, {
        get children() {
          return [u(Yr, {
            kind: `ui`,
            get fonts() {
              return t.fonts;
            }
          }), u(Yr, {
            kind: `code`,
            get fonts() {
              return t.fonts;
            }
          }), u(Yr, {
            kind: `terminal`,
            get fonts() {
              return t.fonts;
            }
          }), u(c, {
            get when() {
              return t.zoom.available();
            },
            get children() {
              return u(Z, {
                get title() {
                  return e.t(`settings.appearance.row.zoom.title`);
                },
                get description() {
                  return e.t(`settings.appearance.row.zoom.description`);
                },
                get children() {
                  return u(H, {
                    "data-action": `settings-zoom`,
                    get options() {
                      return t.zoom.options;
                    },
                    get current() {
                      return t.zoom.current();
                    },
                    placement: `bottom-end`,
                    gutter: 6,
                    value: e => String(e),
                    get label() {
                      return t.zoom.label;
                    },
                    onSelect: e => e && t.zoom.select(e)
                  });
                }
              });
            }
          }), u(Z, {
            get title() {
              return e.t(`settings.appearance.row.reduceMotion.title`);
            },
            get description() {
              return e.t(`settings.appearance.row.reduceMotion.description`);
            },
            get children() {
              return u(H, {
                "data-action": `settings-reduce-motion`,
                options: qr,
                get current() {
                  return qr.find(e => e.value === t.reduceMotion.current());
                },
                placement: `bottom-end`,
                gutter: 6,
                value: e => e.value,
                label: t => e.t(t.label),
                onSelect: e => e && t.reduceMotion.select(e.value)
              });
            }
          })];
        }
      }), null), n;
    })()];
  },
  Zr = g(`<div class=settings-tab-header><div class=settings-tab-header-row><div class="flex flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted">`),
  Qr = g(`<div data-action=settings-lite-mode>`),
  $r = g(`<div data-action=settings-new-icons>`),
  ei = g(`<div data-action=settings-fold-user-messages>`),
  ti = g(`<div data-action=settings-new-timeline>`),
  ni = g(`<div data-action=settings-new-question-ui>`),
  ri = g(`<div class=settings-tab-body><div class=settings-section>`),
  ii = () => {
    let e = W(),
      t = B(),
      n = rn();
    return [(() => {
      var t = Zr(),
        n = t.firstChild.firstChild.firstChild,
        r = n.nextSibling;
      return v(n, () => e.t(`settings.tab.experimental`)), v(r, () => e.t(`settings.experimental.description`)), t;
    })(), (() => {
      var r = ri(),
        i = r.firstChild;
      return v(i, u(J, {
        get children() {
          return [u(Z, {
            title: `Lite Mode`,
            description: `Remove efeitos visuais extras e otimiza a interface para PCs fracos ou com placa de vídeo integrada.`,
            get children() {
              var e = Qr();
              return v(e, u(Y, {
                get checked() {
                  return n();
                },
                onChange: e => on(e),
                hideLabel: !0,
                children: `Lite Mode`
              })), e;
            }
          }), u(Z, {
            get title() {
              return e.t(`settings.experimental.row.sidebarOrganize.title`);
            },
            get description() {
              return e.t(`settings.experimental.row.sidebarOrganize.description`);
            },
            get children() {
              return u(H, {
                "data-action": `settings-sidebar-organize`,
                get options() {
                  return t.general.sidebarOrganizeOptions;
                },
                get current() {
                  return t.general.sidebarOrganize();
                },
                label: t => e.t(`settings.experimental.sidebarOrganize.${t}`),
                onSelect: e => e && t.general.setSidebarOrganize(e),
                placement: `bottom-end`,
                gutter: 6
              });
            }
          }), u(Z, {
            get title() {
              return e.t(`settings.experimental.row.newIcons.title`);
            },
            get description() {
              return e.t(`settings.experimental.row.newIcons.description`);
            },
            get children() {
              var e = $r();
              return v(e, u(Y, {
                get checked() {
                  return t.general.newIcons();
                },
                onChange: e => t.general.setNewIcons(e)
              })), e;
            }
          }), u(Z, {
            get title() {
              return e.t(`settings.experimental.row.foldUserMessages.title`);
            },
            get description() {
              return e.t(`settings.experimental.row.foldUserMessages.description`);
            },
            get children() {
              var e = ei();
              return v(e, u(Y, {
                get checked() {
                  return t.general.foldUserMessages();
                },
                onChange: e => t.general.setFoldUserMessages(e)
              })), e;
            }
          }), u(Z, {
            get title() {
              return e.t(`settings.experimental.row.newTimeline.title`);
            },
            get description() {
              return e.t(`settings.experimental.row.newTimeline.description`);
            },
            get children() {
              var n = ti();
              return v(n, u(Y, {
                get checked() {
                  return t.general.newTimeline();
                },
                onChange: e => t.general.setNewTimeline(e),
                hideLabel: !0,
                get children() {
                  return e.t(`settings.experimental.row.newTimeline.title`);
                }
              })), n;
            }
          }), u(Z, {
            get title() {
              return e.t(`settings.experimental.row.newQuestionUI.title`);
            },
            get description() {
              return e.t(`settings.experimental.row.newQuestionUI.description`);
            },
            get children() {
              var n = ni();
              return v(n, u(Y, {
                get checked() {
                  return t.general.newQuestionUI();
                },
                onChange: e => t.general.setNewQuestionUI(e),
                hideLabel: !0,
                get children() {
                  return e.t(`settings.experimental.row.newQuestionUI.title`);
                }
              })), n;
            }
          })];
        }
      })), r;
    })()];
  },
  ai = e(bt(), 1),
  oi = g(`<div class="settings-tab-search settings-filter-search"data-component=settings-filter-search>`);
function si(e) {
  let [t, r] = ke({
      overflow: {
        start: !1,
        end: !1
      }
    }),
    a,
    o,
    s = () => {
      if (!o) return;
      let e = Math.abs(o.scrollLeft);
      r(`overflow`, {
        start: e > 1,
        end: o.scrollWidth - o.clientWidth - e > 1
      });
    },
    c = () => {
      e.onInput(``), o?.focus({
        preventScroll: !0
      });
    };
  return p(i(() => e.value, s)), n(() => {
    let t = a?.closest(`.settings-screen`);
    t && Be(t, `keydown`, t => {
      if (!e.active || t.defaultPrevented || t.isComposing || t.ctrlKey || t.metaKey || t.altKey || t.key.length !== 1 || !t.key.trim() || t.target instanceof Element && t.target.closest(`input, textarea, select, [contenteditable=true]`)) return;
      t.preventDefault(), t.stopPropagation();
      let n = `${e.value}${t.key}`;
      e.onInput(n), o?.focus({
        preventScroll: !0
      }), queueMicrotask(() => o?.setSelectionRange(n.length, n.length));
    });
  }), (() => {
    var n = oi(),
      r = a;
    return typeof r == `function` ? C(r, n) : a = n, v(n, u(Dt, {
      ref: e => {
        o = e, Et(e, s);
      },
      type: `search`,
      appearance: `base`,
      get leadingIcon() {
        return u(V, {
          name: `magnifying-glass`,
          size: `small`
        });
      },
      get value() {
        return e.value;
      },
      get "data-overflow-start"() {
        return t.overflow.start;
      },
      get "data-overflow-end"() {
        return t.overflow.end;
      },
      onScroll: s,
      onInput: t => e.onInput(t.currentTarget.value),
      onKeyDown: t => {
        if (!(t.key !== `Escape` || t.defaultPrevented || t.isComposing)) {
          if (t.preventDefault(), t.stopPropagation(), e.value) {
            c();
            return;
          }
          t.currentTarget.blur(), t.currentTarget.closest(`.settings-screen`)?.focus({
            preventScroll: !0
          });
        }
      },
      get placeholder() {
        return e.placeholder;
      },
      get "aria-label"() {
        return e.placeholder;
      },
      get showClearButton() {
        return !!e.value;
      },
      clearIcon: `circle-xmark`,
      onClearClick: c,
      spellcheck: !1,
      autocorrect: `off`,
      autocomplete: `off`,
      autocapitalize: `off`
    })), n;
  })();
}
var ci = Object.freeze({
    status: `idle`
  }),
  li = Object.freeze({
    status: `disposed`
  }),
  ui = Object.freeze([]),
  di = Object.freeze({
    type: `keybinds.resume`
  });
function fi(e, t) {
  if (e.status === `disposed`) return {
    state: e,
    effects: ui
  };
  let n = e.status === `capturing`,
    r = n ? [di] : ui;
  if (t.type === `disposed`) return {
    state: li,
    effects: r
  };
  if (t.type === `unbind.clicked`) return {
    state: ci,
    effects: [{
      type: `binding.set`,
      id: t.id,
      value: `none`
    }, ...r]
  };
  if (t.type === `reset.clicked`) return {
    state: ci,
    effects: [...r, {
      type: `bindings.reset`
    }, {
      type: `notify.reset`
    }]
  };
  if (t.type === `capture.toggled`) return n ? e.id !== t.id && t.pageActive ? {
    state: {
      status: `capturing`,
      id: t.id
    },
    effects: ui
  } : {
    state: ci,
    effects: r
  } : t.pageActive ? {
    state: {
      status: `capturing`,
      id: t.id
    },
    effects: [{
      type: `keybinds.suspend`
    }]
  } : {
    state: e,
    effects: ui
  };
  if (!n) return {
    state: e,
    effects: ui
  };
  if (t.type === `capture.cancelled`) return {
    state: ci,
    effects: r
  };
  if (t.type === `page.synced`) return t.active ? {
    state: e,
    effects: ui
  } : {
    state: ci,
    effects: r
  };
  if (t.type === `catalog.synced`) return t.ids.has(e.id) ? {
    state: e,
    effects: ui
  } : {
    state: ci,
    effects: r
  };
  let i = t.input;
  return i.kind === `modifier-only` ? {
    state: e,
    effects: ui
  } : i.kind === `escape` ? {
    state: ci,
    effects: r
  } : i.kind === `clear` ? {
    state: ci,
    effects: [{
      type: `binding.set`,
      id: e.id,
      value: `none`
    }, di]
  } : i.conflictTitles.length > 0 ? {
    state: e,
    effects: [{
      type: `notify.conflict`,
      keybind: i.keybind,
      conflictTitles: i.conflictTitles
    }]
  } : {
    state: ci,
    effects: [{
      type: `binding.set`,
      id: e.id,
      value: i.keybind
    }, di]
  };
}
function pi(e) {
  return e.status === `capturing` ? e.id : null;
}
var mi = g(`<div class="settings-tab-header settings-tab-header--stacked"><div class=settings-tab-header-row><div class="flex flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted">`),
  hi = g(`<div class=settings-tab-search-empty>`),
  gi = g(`<div class=settings-tab-body><div class="settings-shortcuts settings-section-stack">`),
  _i = g(`<div class=settings-section><h3 class=settings-section-title>`),
  vi = g(`<div class="flex items-center justify-between gap-4 py-3 border-b border-v2-border-border-base last:border-none"><span></span><div class="flex items-center gap-1">`),
  yi = typeof navigator < `u` && /(Mac|iPod|iPhone|iPad)/.test(navigator.platform),
  bi = `command.palette`,
  xi = [`General`, `Session`, `Navigation`, `Model and agent`, `Terminal`, `Prompt`],
  Si = {
    General: `settings.shortcuts.group.general`,
    Session: `settings.shortcuts.group.session`,
    Navigation: `settings.shortcuts.group.navigation`,
    "Model and agent": `settings.shortcuts.group.modelAndAgent`,
    Terminal: `settings.shortcuts.group.terminal`,
    Prompt: `settings.shortcuts.group.prompt`
  },
  Ci = {
    general: `General`,
    session: `Session`,
    navigation: `Navigation`,
    model: `Model and agent`,
    terminal: `Terminal`,
    prompt: `Prompt`
  };
function wi(e, t) {
  return t ? Ci[t] : e === bi ? `General` : e.startsWith(`model.`) || e.startsWith(`agent.`) || e.startsWith(`mcp.`) ? `Model and agent` : e.startsWith(`file.`) || e.startsWith(`fileTree.`) ? `Navigation` : e.startsWith(`prompt.`) ? `Prompt` : e.startsWith(`session.`) || e.startsWith(`message.`) || e.startsWith(`permissions.`) || e.startsWith(`steps.`) || e.startsWith(`review.`) ? `Session` : `General`;
}
function Ti(e) {
  return e === `Shift` || e === `Control` || e === `Alt` || e === `Meta`;
}
function Ei(e) {
  if (Ti(e.key)) return;
  let t = [];
  (yi ? e.metaKey : e.ctrlKey) && t.push(`mod`), yi && e.ctrlKey && t.push(`ctrl`), !yi && e.metaKey && t.push(`meta`), e.altKey && t.push(`alt`), e.shiftKey && t.push(`shift`);
  let n = tt(e);
  if (n) return t.push(n), t.join(`+`);
}
function Di(e) {
  return e instanceof HTMLElement && (e.isContentEditable || !!e.closest(`input, textarea, select, [contenteditable='true']`));
}
function Oi(e) {
  if (!e) return [];
  let t = [];
  for (let n of Je(e)) {
    let e = [];
    n.ctrl && e.push(`ctrl`), n.alt && e.push(`alt`), n.shift && e.push(`shift`), n.meta && e.push(`meta`), n.key && e.push(n.key), e.length !== 0 && t.push(e.join(`+`));
  }
  return t;
}
function ki(e, t, n, r) {
  let i = new Map();
  i.set(bi, {
    title: n,
    group: `General`
  });
  let a = e => !!e.follows && !Ae(t[e.id]);
  for (let t of e.catalog) t.id.startsWith(`suggested.`) || t.plugin && r && !r.has(t.plugin) || t.hidden || a(t) || i.set(t.id, {
    title: t.title,
    group: wi(t.id, t.section)
  });
  for (let t of e.options) t.id.startsWith(`suggested.`) || t.hidden || a(t) || i.set(t.id, {
    title: t.title,
    group: wi(t.id, t.section)
  });
  for (let [e, n] of Object.entries(t)) Ae(n) && (i.has(e) || i.set(e, {
    title: e,
    group: wi(e)
  }));
  return i;
}
function Ai(e) {
  let t = new Map();
  for (let e of xi) t.set(e, []);
  for (let [n, r] of e) {
    let e = t.get(r.group);
    e && e.push(n);
  }
  for (let n of xi) {
    let r = t.get(n);
    r && r.sort((t, n) => (e.get(t)?.title ?? ``).localeCompare(e.get(n)?.title ?? ``));
  }
  return t;
}
function ji(e, t, n, r) {
  let i = e.toLowerCase().trim();
  if (!i) return n;
  let a = new Map();
  for (let e of xi) a.set(e, []);
  let o = Array.from(t.entries()).map(([e, t]) => ({
      id: e,
      title: t.title,
      group: t.group,
      keybind: r(e)
    })),
    s = ai.default.go(i, o, {
      keys: [`title`, `keybind`],
      threshold: -1e4
    });
  for (let e of s) {
    let t = a.get(e.obj.group);
    t && t.push(e.obj.id);
  }
  return a;
}
function Mi(e, t = W()) {
  let [n, i] = o(ci),
    s = h(() => e.settings.current.keybinds ?? {}),
    c = h(() => (t.locale(), ki(e.command, s(), t.t(`command.palette`), e.plugins?.()))),
    l = h(() => Ai(c())),
    u = e => c().get(e)?.title ?? ``,
    d = t => {
      if (t === bi) return e.settings.keybinds.get(t) ?? `mod+k,mod+shift+p`;
      let n = e.settings.keybinds.get(t);
      if (Ae(n)) return n;
      let r = e.command.options.find(e => e.id === t);
      return r?.keybind ? r.keybind : e.command.catalog.find(e => e.id === t)?.keybind;
    },
    f = h(() => {
      let e = new Map();
      for (let t of c().keys()) for (let n of Oi(d(t))) {
        let r = e.get(n);
        if (r) {
          r.push({
            id: t,
            title: u(t)
          });
          continue;
        }
        e.set(n, [{
          id: t,
          title: u(t)
        }]);
      }
      return e;
    }),
    m = e.notify ?? (e => A(e)),
    g = () => e.active?.() ?? !0,
    _,
    v = e => r(() => {
      let t = n(),
        r = fi(t, e);
      r.state !== t && i(r.state), r.effects.forEach(y);
    });
  function y(n) {
    if (n.type === `keybinds.suspend`) {
      _?.(), _ = e.command.suspend();
      return;
    }
    if (n.type === `keybinds.resume`) {
      _?.(), _ = void 0;
      return;
    }
    if (n.type === `binding.set`) return e.settings.keybinds.set(n.id, n.value);
    if (n.type === `bindings.reset`) return e.settings.keybinds.resetAll();
    if (n.type === `notify.reset`) {
      m({
        title: t.t(`settings.shortcuts.reset.toast.title`),
        description: t.t(`settings.shortcuts.reset.toast.description`)
      });
      return;
    }
    m({
      title: t.t(`settings.shortcuts.conflict.title`),
      description: t.t(`settings.shortcuts.conflict.description`, {
        keybind: nt(n.keybind, t.t),
        titles: n.conflictTitles.join(`, `)
      })
    });
  }
  let b = e => {
      let t = pi(r(n));
      if (t) {
        if (Di(e.target)) return v({
          type: `capture.cancelled`
        });
        e.preventDefault(), e.stopPropagation(), e.stopImmediatePropagation(), v({
          type: `key.pressed`,
          input: x(e, t)
        });
      }
    },
    x = (e, t) => {
      if (e.key === `Escape`) return {
        kind: `escape`
      };
      if ((e.key === `Backspace` || e.key === `Delete`) && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) return {
        kind: `clear`
      };
      let n = Ei(e);
      if (!n) return {
        kind: `modifier-only`
      };
      let r = new Map();
      for (let e of Oi(n)) for (let n of f().get(e) ?? []) n.id !== t && r.set(n.id, n.title);
      return {
        kind: `combo`,
        keybind: n,
        conflictTitles: [...r.values()]
      };
    },
    S = e.target ?? (typeof document < `u` ? document : void 0);
  return S && (Be(S, `keydown`, b, {
    capture: !0
  }), Be(S, `focusin`, e => {
    pi(r(n)) && Di(e.target) && v({
      type: `capture.cancelled`
    });
  }, {
    capture: !0
  })), p(() => v({
    type: `page.synced`,
    active: g()
  })), p(() => v({
    type: `catalog.synced`,
    ids: new Set(c().keys())
  })), a(() => v({
    type: `disposed`
  })), {
    catalog: {
      groups: xi,
      filtered: e => ji(e, c(), l(), e => nt(d(e) ?? ``, t.t)),
      title: u,
      keybind: e => nt(d(e) ?? ``, t.t)
    },
    capture: {
      active: () => pi(n()),
      toggle: e => v({
        type: `capture.toggled`,
        id: e,
        pageActive: g()
      }),
      unbind: e => v({
        type: `unbind.clicked`,
        id: e
      })
    },
    settings: {
      hasOverrides: () => Object.values(s()).some(Ae),
      reset: () => v({
        type: `reset.clicked`
      })
    }
  };
}
function Ni(e) {
  let t = Xe(),
    n = B(),
    r = j(),
    i = Mi({
      command: t,
      plugins: h(() => new Set(r.definitions().map(e => e.id))),
      settings: n,
      active: () => e.active ?? !0
    });
  return u(Pi, {
    get visible() {
      return e.active;
    },
    get groups() {
      return i.catalog.groups;
    },
    get filtered() {
      return i.catalog.filtered;
    },
    get title() {
      return i.catalog.title;
    },
    get keybind() {
      return i.catalog.keybind;
    },
    get active() {
      return i.capture.active();
    },
    get onCapture() {
      return i.capture.toggle;
    },
    get onUnbind() {
      return i.capture.unbind;
    },
    get hasOverrides() {
      return i.settings.hasOverrides();
    },
    get onReset() {
      return i.settings.reset;
    }
  });
}
function Pi(e) {
  let t = W(),
    [n, r] = ke({
      filter: ``
    }),
    i = h(() => e.filtered(n.filter)),
    a = h(() => e.groups.some(e => (i().get(e)?.length ?? 0) > 0));
  return [(() => {
    var i = mi(),
      a = i.firstChild,
      o = a.firstChild.firstChild,
      s = o.nextSibling;
    return v(o, () => t.t(`settings.shortcuts.title`)), v(s, () => t.t(`settings.shortcuts.description`)), v(a, u(G, {
      variant: `ghost`,
      get onClick() {
        return e.onReset;
      },
      get disabled() {
        return !e.hasOverrides;
      },
      get children() {
        return t.t(`settings.shortcuts.reset.button`);
      }
    }), null), v(i, u(si, {
      get value() {
        return n.filter;
      },
      get active() {
        return e.visible ?? !0;
      },
      onInput: e => r(`filter`, e),
      get placeholder() {
        return t.t(`settings.shortcuts.search.placeholder`);
      }
    }), null), i;
  })(), (() => {
    var r = gi(),
      o = r.firstChild;
    return v(o, u(s, {
      get each() {
        return e.groups;
      },
      children: n => u(c, {
        get when() {
          return (i().get(n) ?? []).length > 0;
        },
        get children() {
          var r = _i(),
            a = r.firstChild;
          return v(a, () => t.t(Si[n])), v(r, u(J, {
            get children() {
              return u(s, {
                get each() {
                  return i().get(n) ?? [];
                },
                children: n => {
                  let r = () => e.keybind(n);
                  return (() => {
                    var i = vi(),
                      a = i.firstChild,
                      o = a.nextSibling;
                    return v(a, () => e.title(n)), v(o, u(c, {
                      get when() {
                        return S(() => e.active === n)() && r();
                      },
                      get children() {
                        return u(G, {
                          type: `button`,
                          size: `small`,
                          variant: `ghost-danger`,
                          onClick: () => e.onUnbind(n),
                          get children() {
                            return t.t(`settings.shortcuts.unbind`);
                          }
                        });
                      }
                    }), null), v(o, u(G, {
                      type: `button`,
                      size: `small`,
                      get variant() {
                        return r() ? `ghost` : `ghost-muted`;
                      },
                      "data-keybind-id": n,
                      get "data-expanded"() {
                        return e.active === n ? `` : void 0;
                      },
                      onClick: () => e.onCapture(n),
                      get children() {
                        return u(c, {
                          get when() {
                            return e.active === n;
                          },
                          get fallback() {
                            return r() || t.t(`settings.shortcuts.unassigned`);
                          },
                          get children() {
                            return t.t(`settings.shortcuts.pressKeys`);
                          }
                        });
                      }
                    }), null), i;
                  })();
                }
              });
            }
          }), null), r;
        }
      })
    }), null), v(o, u(c, {
      get when() {
        return S(() => !!n.filter)() && !a();
      },
      get children() {
        var e = hi();
        return v(e, u(_n, {
          get query() {
            return n.filter;
          }
        })), e;
      }
    }), null), r;
  })()];
}
var Fi = g(`<div class=settings-tab-header><div class=settings-tab-header-row><div class="flex flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted">`),
  Ii = g(`<div data-action=settings-notifications-agent>`),
  Li = g(`<div data-action=settings-notifications-permissions>`),
  Ri = g(`<div data-action=settings-notifications-questions>`),
  zi = g(`<div data-action=settings-notifications-errors>`),
  Bi = g(`<div data-action=settings-sounds-interface>`),
  Vi = g(`<div class="settings-tab-body settings-tab-body--sectioned"><div class=settings-section><h3 class=settings-section-title></h3></div><div class=settings-section><h3 class=settings-section-title>`),
  Hi = {
    agent: {
      action: `settings-sounds-agent`,
      title: `settings.general.sounds.agent.title`,
      description: `settings.general.sounds.agent.description`
    },
    permissions: {
      action: `settings-sounds-permissions`,
      title: `settings.general.sounds.permissions.title`,
      description: `settings.general.sounds.permissions.description`
    },
    questions: {
      action: `settings-sounds-questions`,
      title: `settings.general.sounds.questions.title`,
      description: `settings.general.sounds.questions.description`
    },
    errors: {
      action: `settings-sounds-errors`,
      title: `settings.general.sounds.errors.title`,
      description: `settings.general.sounds.errors.description`
    }
  },
  Ui = e => {
    let t = W(),
      n = () => Hi[e.kind];
    return u(Z, {
      get title() {
        return t.t(n().title);
      },
      get description() {
        return t.t(n().description);
      },
      get children() {
        return u(H, {
          get "data-action"() {
            return n().action;
          },
          options: fr,
          get current() {
            return e.channel.current();
          },
          value: e => e.id,
          label: e => t.t(e.label),
          get onHighlight() {
            return e.channel.highlight;
          },
          get onSelect() {
            return e.channel.select;
          },
          placement: `bottom-end`,
          gutter: 6
        });
      }
    });
  },
  Wi = () => {
    let e = W(),
      t = B(),
      n = pr();
    return [(() => {
      var t = Fi(),
        n = t.firstChild.firstChild.firstChild,
        r = n.nextSibling;
      return v(n, () => e.t(`settings.tab.notifications`)), v(r, () => e.t(`settings.notifications.description`)), t;
    })(), (() => {
      var r = Vi(),
        i = r.firstChild,
        a = i.firstChild,
        o = i.nextSibling,
        s = o.firstChild;
      return v(a, () => e.t(`settings.general.section.notifications`)), v(i, u(J, {
        get children() {
          return [u(Z, {
            get title() {
              return e.t(`settings.general.notifications.agent.title`);
            },
            get description() {
              return e.t(`settings.general.notifications.agent.description`);
            },
            get children() {
              var e = Ii();
              return v(e, u(Y, {
                get checked() {
                  return t.notifications.agent();
                },
                onChange: e => t.notifications.setAgent(e)
              })), e;
            }
          }), u(Z, {
            get title() {
              return e.t(`settings.general.notifications.permissions.title`);
            },
            get description() {
              return e.t(`settings.general.notifications.permissions.description`);
            },
            get children() {
              var e = Li();
              return v(e, u(Y, {
                get checked() {
                  return t.notifications.permissions();
                },
                onChange: e => t.notifications.setPermissions(e)
              })), e;
            }
          }), u(Z, {
            get title() {
              return e.t(`settings.general.notifications.questions.title`);
            },
            get description() {
              return e.t(`settings.general.notifications.questions.description`);
            },
            get children() {
              var n = Ri();
              return v(n, u(Y, {
                hideLabel: !0,
                get checked() {
                  return t.notifications.questions();
                },
                onChange: e => t.notifications.setQuestions(e),
                get children() {
                  return e.t(`settings.general.notifications.questions.title`);
                }
              })), n;
            }
          }), u(Z, {
            get title() {
              return e.t(`settings.general.notifications.errors.title`);
            },
            get description() {
              return e.t(`settings.general.notifications.errors.description`);
            },
            get children() {
              var e = zi();
              return v(e, u(Y, {
                get checked() {
                  return t.notifications.errors();
                },
                onChange: e => t.notifications.setErrors(e)
              })), e;
            }
          })];
        }
      }), null), v(s, () => e.t(`settings.general.section.sounds`)), v(o, u(J, {
        get children() {
          return [u(Ui, {
            kind: `agent`,
            get channel() {
              return n.agent;
            }
          }), u(Ui, {
            kind: `permissions`,
            get channel() {
              return n.permissions;
            }
          }), u(Ui, {
            kind: `questions`,
            get channel() {
              return n.questions;
            }
          }), u(Ui, {
            kind: `errors`,
            get channel() {
              return n.errors;
            }
          }), u(Z, {
            get title() {
              return e.t(`settings.general.sounds.interface.title`);
            },
            get description() {
              return e.t(`settings.general.sounds.interface.description`);
            },
            get children() {
              var e = Bi();
              return v(e, u(Y, {
                get checked() {
                  return t.sounds.interfaceEnabled();
                },
                onChange: e => t.sounds.setInterfaceEnabled(e)
              })), e;
            }
          })];
        }
      }), null), r;
    })()];
  },
  Gi = g(`<div class="grid grid-cols-1 gap-3 sm:grid-cols-2"><label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=text placeholder="My API / Groq / DeepSeek"class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus"></label><label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=text placeholder=my-provider class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus disabled:opacity-60">`),
  Ki = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=url placeholder=https://api.example.com/v1 class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  qi = g(`<div class="grid grid-cols-1 gap-3 sm:grid-cols-2"><label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=password placeholder=sk-... class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus"></label><label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><select class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2 text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  Ji = g(`<div class="flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="text-[11px] font-medium text-v2-text-text-muted"></span></div><textarea rows=5 placeholder="gpt-4o
claude-3.5-sonnet
deepseek-chat"class="w-full resize-y rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base p-2.5 font-mono text-[12px] leading-5 text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  Yi = g(`<div class=flex-1>`),
  Xi = g(`<div class="rounded-[6px] border border-v2-border-border-muted bg-v2-state-bg-danger/10 px-3 py-2 text-[12px] text-v2-state-fg-danger">`),
  Zi = g(`<span class="text-[11px] text-amber-400">(<!>)`),
  Qi = g(`<option>`),
  $i = g(`<span class="text-[11px] text-v2-text-text-muted">`),
  ea = g(`<span class="block truncate font-mono text-[11px] text-v2-text-text-faint">`),
  ta = g(`<div class=settings-section data-component=custom-providers-section><div class="flex items-start justify-between gap-4"><div class="flex min-w-0 flex-1 flex-col gap-1"><h3 class=settings-section-title>`),
  na = g(`<div class=settings-provider-empty>`),
  ra = g(`<div class=settings-provider-row><div class="settings-provider-lead min-w-0"><div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-layer-02 text-v2-text-text-muted"></div><div class="settings-provider-copy min-w-0"><div class=settings-provider-main><span class="settings-provider-name truncate"></span></div><p class="settings-provider-description truncate font-mono text-[11px]"></p></div></div><div class="flex shrink-0 items-center gap-1.5">`),
  ia = [{
    value: `@opencode/ai/providers/openai-compatible`,
    label: `OpenAI Chat compatível (/chat/completions)`
  }, {
    value: `@opencode/ai/providers/openai/responses`,
    label: `OpenAI Responses (/responses)`
  }, {
    value: `@opencode/ai/providers/openai-compatible/responses`,
    label: `Responses compatível (pacote existente)`
  }, {
    value: `@opencode/ai/providers/google`,
    label: `Gemini (Google /generateContent)`
  }, {
    value: `@opencode/ai/providers/anthropic-compatible`,
    label: `Anthropic compatível (/messages)`
  }];
const cathorizonProviderPresets = [{
  id: `xingchi`, name: `Xingchi`, baseURL: `http://127.0.0.1:8787/v1`
}, {
  id: `freegg`, name: `FreeGG`, baseURL: `http://127.0.0.1:8787/freegg/v1`
}, {
  id: `agentrouter`, name: `AgentRouter`, baseURL: `http://127.0.0.1:8787/agentrouter/v1`
}, {
  id: `aihorde`, name: `AI Horde`, baseURL: `https://oai.aihorde.net/v1`, package: `@opencode/ai/providers/openai-compatible`
}];
const cathorizonProviderPresetsTemplate = g(`<div class="flex flex-col gap-2" data-cathorizon-provider-presets><span class="text-[12px] text-v2-text-text-muted">Preencher conexão:</span><div class="flex flex-wrap gap-2"></div><p class="text-[11px] text-v2-text-text-muted">Os atalhos só preenchem este formulário. A configuração muda ao salvar.</p></div>`);
const cathorizonProviderNoticeTemplate = g(`<p class="text-[12px] text-v2-text-text-muted" data-cathorizon-provider-import-note>`);
const cathorizonModelDetailsTemplate = g(`<details class="rounded-[6px] border border-v2-border-border-muted p-2.5" data-cathorizon-model-details><summary class="cursor-pointer text-[12px] font-medium text-v2-text-text-base">Nome, limites e protocolo por modelo</summary><div class="mt-3 flex flex-col gap-3"></div></details>`);
const cathorizonAddModelTemplate = g(`<div class="flex items-end gap-2"><label class="flex min-w-0 flex-1 flex-col gap-1 text-[11px] text-v2-text-text-muted">ID do novo modelo<input type=text data-cathorizon-provider-field=new-model-id placeholder="Ex.: gpt-6.1-sol" class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2 text-[12px] text-v2-text-text-base"></label><div></div></div>`);
const cathorizonModelRowTemplate = g(`<div class="flex flex-col gap-2 rounded-[6px] border border-v2-border-border-muted p-2.5"><label class="flex flex-col gap-1 text-[11px] text-v2-text-text-muted">ID do modelo<input type=text readonly data-cathorizon-model-field=id class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2 text-[12px] text-v2-text-text-base"></label><div class="grid grid-cols-1 gap-2 sm:grid-cols-2"><label class="flex flex-col gap-1 text-[11px] text-v2-text-text-muted">Nome do modelo<input type=text data-cathorizon-model-field=name class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2 text-[12px] text-v2-text-text-base"></label><label class="flex flex-col gap-1 text-[11px] text-v2-text-text-muted">Protocolo do modelo<select data-cathorizon-model-field=package class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2 text-[12px] text-v2-text-text-base"></select></label><label class="flex flex-col gap-1 text-[11px] text-v2-text-text-muted">Contexto (tokens)<input type=number min=1 step=1 data-cathorizon-model-field=context class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2 text-[12px] text-v2-text-text-base"></label><label class="flex flex-col gap-1 text-[11px] text-v2-text-text-muted">Saída máxima (tokens)<input type=number min=1 step=1 data-cathorizon-model-field=output class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2 text-[12px] text-v2-text-text-base"></label><label class="flex items-center gap-2 text-[12px] text-v2-text-text-base"><input type=checkbox data-cathorizon-model-field=tools>Ferramentas</label><label class="flex items-center gap-2 text-[12px] text-v2-text-text-base"><input type=checkbox data-cathorizon-model-field=vision>Imagens</label></div></div>`);
const cathorizonProviderShow = c;
function cathorizonProtocolChoices(existing) {
  return existing && !ia.some(option => option.value === existing)
    ? [...ia, { value: existing, label: `Manter pacote existente: ${existing}` }]
    : ia;
}
function cathorizonModelIDs(text) {
  return Array.from(new Set(text.split(/[\n,]+/).map(id => id.trim()).filter(Boolean)));
}
function cathorizonProviderFormBody(props) {
  const body = u(St, props);
  y(body, `data-cathorizon-provider-form`, `true`);
  return body;
}
function aa(e) {
  return e.trim().toLowerCase().normalize(`NFKD`).replace(/[\u0300-\u036f]/g, ``).replace(/[^a-z0-9._-]+/g, `-`).replace(/^-+|-+$/g, ``).slice(0, 48);
}
function oa() {
  let e = _t(),
    t = h(() => {
      let t = e.list.find(e => `http` in e && e.http?.url);
      return t && `http` in t ? t : void 0;
    });
  return {
    connection: t,
    headers: () => localManagementHeaders(t())
  };
}
var sa = e => {
    let t = U(),
      n = W(),
      r = oa(),
      [i, a] = o(e.initial?.name ?? ``),
      [l, d] = o(e.initial?.id ?? ``),
      [f, p] = o(!!(e.initial?.id || e.editing)),
      [h, g] = o(e.initial?.baseURL ?? ``),
      [_, b] = o(``),
      [x, C] = o(e.initial?.package ?? ia[0].value),
      [w, T] = o((e.initial?.models ?? []).map(e => e.id).join(`
`)),
      [E, D] = o(!1),
      [O, k] = o(!1),
      [j, M] = o(),
      [N, P] = o(),
      [newModelID, setNewModelID] = o(``),
      [modelDetails, setModelDetails] = o(Object.fromEntries((e.initial?.models ?? []).map(model => [model.id, { ...model }]))),
      updateModel = (id, field, value) => setModelDetails(current => ({
        ...current,
        [id]: { ...current[id], [field]: value }
      })),
      selectPreset = preset => {
        if (e.editing || O() || E()) return;
        a(preset.name), d(preset.id), p(!0), g(preset.baseURL), b(``);
        C(preset.package ?? `@opencode/ai/providers/openai/responses`), M(void 0), P(void 0);
      },
      addModel = () => {
        const id = newModelID().trim();
        if (O() || !id) return;
        if (/[\s,]/.test(id)) {
          M(`Informe um único ID de modelo, sem espaços ou vírgulas.`);
          return;
        }
        const ids = cathorizonModelIDs(w());
        if (ids.includes(id)) {
          M(`O modelo ${id} já está na lista.`);
          return;
        }
        T([...ids, id].join(`\n`)), setNewModelID(``), M(void 0);
      },
      F = e => {
        a(e), f() || d(aa(e));
      },
      I = async () => {
        let e = r.connection();
        if (!(!e?.http?.url || !h().trim() || E())) {
          D(!0), M(void 0), P(void 0);
          try {
            let t = await fetch(new URL(`/_larpcode/custom-providers/probe`, e.http.url), {
                method: `POST`,
                headers: {
                  ...r.headers(),
                  "content-type": `application/json`
                },
                body: JSON.stringify({
                  baseURL: h().trim(),
                  apiKey: _().trim()
                })
              }),
              n = await t.json().catch(() => ({}));
            if (!t.ok || !n.ok) {
              M(providerRequestFailure(t, n, `probe`));
              return;
            }
            const discovered = n.models ?? [];
            let i = discovered.map(model => model.id);
            if (i.length === 0) {
              P(`Endpoint respondeu, mas não retornou modelos em /models.`);
              return;
            }
            setModelDetails(current => ({
              ...Object.fromEntries(discovered.map(({ id, ...details }) => [id, details])),
              ...current
            }));
            let a = w().split(/[\n,]+/).map(e => e.trim()).filter(Boolean),
              o = Array.from(new Set([...a, ...i]));
            T(o.join(`
`)), P(`${i.length} modelo(s) detectado(s) automaticamente.`);
          } catch {
            M(providerRequestFailure(void 0, void 0, `probe`));
          } finally {
            D(!1);
          }
        }
      },
      ee = async () => {
        let n = r.connection();
        if (!n?.http?.url || O()) return;
        let a = (l().trim() || aa(i())).toLowerCase(),
          o = h().trim();
        if (!a) {
          M(`Informe um ID para o provider (ex: meu-provider).`);
          return;
        }
        if (!o) {
          M(`Informe a Base URL da API (ex: https://api.exemplo.com/v1).`);
          return;
        }
        let s = cathorizonModelIDs(w());
        if (s.length === 0) {
          M(`Adicione pelo menos um modelo (ou clique em Detectar modelos).`);
          return;
        }
        for (const id of s) {
          const details = modelDetails()[id] ?? {};
          for (const field of [`context`, `output`]) {
            const value = details[field];
            if (value !== undefined && value !== null && value !== `` && (!Number.isSafeInteger(Number(value)) || Number(value) <= 0)) {
              M(`Informe um número inteiro positivo para ${field === `context` ? `o contexto` : `a saída máxima`} de ${id}.`);
              return;
            }
          }
        }
        k(!0), M(void 0);
        try {
          let c = await fetch(new URL(`/_larpcode/custom-providers`, n.http.url), {
              method: `POST`,
              headers: {
                ...r.headers(),
                "content-type": `application/json`
              },
              body: JSON.stringify({
                id: a,
                name: i().trim() || a,
                baseURL: o,
                ...providerCredentialFields([_().trim()].filter(Boolean)),
                package: x(),
                // Unedited model settings remain owned by the backend's JSONC merge.
                models: s.map(id => {
                  const details = modelDetails()[id] ?? {};
                  return {
                    id,
                    name: details.name?.trim() || id,
                    context: details.context === undefined || details.context === null || details.context === `` ? undefined : Number(details.context),
                    output: details.output === undefined || details.output === null || details.output === `` ? undefined : Number(details.output),
                    tools: details.tools !== false,
                    vision: details.vision === true,
                    // null copies the provider's current package over an imported model package;
                    // otherwise it removes the local override. Omission preserves the existing choice.
                    ...(Object.prototype.hasOwnProperty.call(details, `package`) ? { package: details.package } : {})
                  };
                })
              })
            }),
            l = await c.json().catch(() => ({}));
          if (!c.ok || !l.ok || !l.provider) {
            M(providerRequestFailure(c, l, `save`));
            return;
          }
          A({
            variant: `success`,
            icon: `circle-check`,
            title: `Provider salvo`,
            description: `Conexão salva no perfil CatHorizon.`
          }), e.onSaved?.(l.provider), t.close();
        } catch {
          M(providerRequestFailure(void 0, void 0, `save`));
        } finally {
          k(!1);
        }
      };
    return u(Tt, {
      size: `large`,
      containerClass: `!w-[min(640px,92vw)]`,
      get children() {
        return [u(xt, {
          get children() {
            return u(Ct, {
              get title() {
                return S(() => !!e.editing)() ? n.t(`gb.providers.editTitle`) : n.t(`gb.providers.addTitle`);
              },
              get description() {
                return n.t(`gb.providers.dialogDesc`);
              }
            });
          }
        }), u(cathorizonProviderFormBody, {
          class: `flex flex-col gap-3 px-4 pb-2`,
          get children() {
            return [u(c, {
              get when() {
                return e.initial?.imported;
              },
              get children() {
                const notice = cathorizonProviderNoticeTemplate();
                v(notice, e.initial?.overridden ? `Este provider tem alterações locais. Salvar mantém o arquivo importado intacto.` : `Provider importado. As alterações serão salvas no perfil CatHorizon.`);
                return notice;
              }
            }), u(c, {
              get when() {
                return !e.editing;
              },
              get children() {
                const presets = cathorizonProviderPresetsTemplate();
                v(presets.children[1], u(s, {
                  each: cathorizonProviderPresets,
                  children: preset => u(G, {
                    type: `button`, size: `normal`, variant: `outline`,
                    "data-cathorizon-provider-preset": preset.id,
                    get disabled() { return O() || E(); },
                    onClick: () => selectPreset(preset),
                    children: preset.name
                  })
                }));
                return presets;
              }
            }), u(c, {
              get when() {
                return j();
              },
              children: e => (() => {
                var t = Xi();
                return v(t, e), t;
              })()
            }), (() => {
              var t = Gi(),
                r = t.firstChild,
                a = r.firstChild,
                o = a.nextSibling,
                s = r.nextSibling.firstChild,
                c = s.nextSibling;
              return y(o, `data-cathorizon-provider-field`, `name`), y(c, `data-cathorizon-provider-field`, `id`), v(a, () => n.t(`gb.providers.name`)), o.$$input = e => F(e.currentTarget.value), v(s, () => n.t(`gb.providers.id`)), c.$$input = e => {
                p(!0), d(e.currentTarget.value);
              }, y(c, `spellcheck`, !1), m(() => c.disabled = e.editing), m(() => o.value = i()), m(() => c.value = l()), t;
            })(), (() => {
              var t = Ki(),
                r = t.firstChild,
                i = r.nextSibling;
              return y(i, `data-cathorizon-provider-field`, `baseURL`), v(r, () => n.t(`gb.providers.baseUrl`)), i.$$input = e => g(e.currentTarget.value), y(i, `spellcheck`, !1), v(t, u(c, {
                get when() {
                  return e.baseUrlHint;
                },
                children: e => (() => {
                  var t = Zi(),
                    n = t.firstChild.nextSibling;
                  return n.nextSibling, v(t, e, n), t;
                })()
              }), null), m(() => i.value = h()), t;
            })(), (() => {
              var e = qi(),
                t = e.firstChild,
                r = t.firstChild,
                i = r.nextSibling,
                a = t.nextSibling.firstChild,
                o = a.nextSibling;
              return y(i, `data-cathorizon-provider-field`, `apiKey`), y(i, `autocomplete`, `new-password`), y(i, `placeholder`, `Deixe vazio para manter a chave atual`), y(o, `data-cathorizon-provider-field`, `package`), v(r, () => n.t(`gb.providers.apiKey`)), i.$$input = e => b(e.currentTarget.value), y(i, `spellcheck`, !1), v(a, `Protocolo da API`), o.addEventListener(`change`, e => C(e.currentTarget.value)), v(o, u(s, {
                get each() { return cathorizonProtocolChoices(x()); },
                children: e => (() => {
                  var t = Qi();
                  return v(t, () => e.label), m(() => t.value = e.value), t;
                })()
              })), m(() => i.value = _()), m(() => o.value = x()), e;
            })(), (() => {
              var e = Ji(),
                t = e.firstChild,
                r = t.firstChild,
                i = t.nextSibling;
              return y(i, `data-cathorizon-provider-field`, `models`), v(r, () => n.t(`gb.providers.models`)), v(t, u(G, {
                type: `button`,
                size: `normal`,
                variant: `outline`,
                "data-cathorizon-provider-action": `probe`,
                get disabled() {
                  return E() || !h().trim();
                },
                onClick: () => void I(),
                get children() {
                  return S(() => !!E())() ? n.t(`gb.providers.detecting`) : n.t(`gb.providers.detect`);
                }
              }), null), i.$$input = e => T(e.currentTarget.value), y(i, `spellcheck`, !1), v(e, u(c, {
                get when() {
                  return N();
                },
                children: e => (() => {
                  var t = $i();
                  return v(t, e), t;
                })()
              }), null), m(() => i.value = w()), e;
            })(), (() => {
              const add = cathorizonAddModelTemplate();
              const input = add.querySelector(`input`);
              input.addEventListener(`input`, event => setNewModelID(event.currentTarget.value));
              input.addEventListener(`keydown`, event => {
                if (event.key === `Enter`) event.preventDefault(), addModel();
              });
              m(() => input.value = newModelID());
              v(add.children[1], u(G, {
                type: `button`, size: `normal`, variant: `outline`,
                "data-cathorizon-provider-action": `add-model`,
                get disabled() { return O() || !newModelID().trim(); },
                onClick: addModel,
                children: `Adicionar modelo`
              }));
              return add;
            })(), (() => {
              const details = cathorizonModelDetailsTemplate();
              v(details.children[1], u(s, {
                get each() { return cathorizonModelIDs(w()); },
                children: id => {
                  const row = cathorizonModelRowTemplate();
                  y(row, `data-cathorizon-model`, id);
                  const fields = Object.fromEntries(Array.from(row.querySelectorAll(`[data-cathorizon-model-field]`), field => [field.dataset.cathorizonModelField, field]));
                  fields.id.value = id;
                  for (const field of [`name`, `context`, `output`]) {
                    fields[field].addEventListener(`input`, event => updateModel(id, field, event.currentTarget.value));
                    m(() => fields[field].value = modelDetails()[id]?.[field] ?? (field === `name` ? id : ``));
                  }
                  for (const field of [`tools`, `vision`]) {
                    fields[field].addEventListener(`change`, event => updateModel(id, field, event.currentTarget.checked));
                    m(() => fields[field].checked = field === `tools` ? modelDetails()[id]?.tools !== false : modelDetails()[id]?.vision === true);
                  }
                  fields.package.addEventListener(`change`, event => updateModel(id, `package`, event.currentTarget.value || null));
                  v(fields.package, u(s, {
                    get each() {
                      return [{ value: ``, label: `Usar protocolo atual do provider` }, ...cathorizonProtocolChoices(modelDetails()[id]?.package)];
                    },
                    children: option => {
                      const element = Qi();
                      v(element, option.label), m(() => element.value = option.value);
                      return element;
                    }
                  }));
                  m(() => fields.package.value = modelDetails()[id]?.package ?? ``);
                  v(row, u(G, {
                    type: `button`, size: `normal`, variant: `ghost-muted`,
                    "data-cathorizon-model-action": `remove`,
                    "aria-label": `Remover modelo ${id}`,
                    get disabled() { return O(); },
                    onClick: () => T(cathorizonModelIDs(w()).filter(value => value !== id).join(`\n`)),
                    children: `Remover modelo`
                  }), null);
                  return row;
                }
              }));
              return details;
            })()];
          }
        }), u(wt, {
          get children() {
            return [Yi(), u(G, {
              type: `button`,
              variant: `ghost`,
              get disabled() {
                return O();
              },
              onClick: () => t.close(),
              get children() {
                return n.t(`gb.market.cancel`);
              }
            }), u(G, {
              type: `button`,
              variant: `submit`,
              "data-cathorizon-provider-action": `save`,
              get disabled() {
                return O();
              },
              onClick: () => void ee(),
              get children() {
                return S(() => !!O())() ? n.t(`gb.providers.saving`) : n.t(`gb.providers.save`);
              }
            })];
          }
        })];
      }
    });
  },
  ca = e => {
    let t = U(),
      r = W(),
      i = oa(),
      [a, l] = o([]),
      [d, f] = o(``),
      [h, g] = o(`loading`),
      [_, b] = o(),
      x = async () => {
        let e = i.connection();
        if (e?.http?.url) {
          g(`loading`);
          try {
            let t = await fetch(new URL(`/_larpcode/custom-providers`, e.http.url), {
              headers: i.headers()
            });
            if (!t.ok) throw Error(`HTTP ${t.status}`);
            let n = await t.json();
            if (!n.ok || !Array.isArray(n.providers)) throw Error(`Resposta de providers inválida.`);
            f(n.configPath ?? ``), l(n.providers), g(`ready`);
          } catch {
            g(`error`);
          }
        } else {
          g(`unavailable`);
        }
      };
    n(() => void x()), p(() => {
      i.connection() && x();
    });
    let C = n => {
        t.show(() => u(sa, {
          initial: n,
          get editing() {
            return !!n;
          },
          onSaved: () => {
            x(), e.onChanged?.();
          }
        }));
      },
      openKey = provider => t.show(() => u(ProviderKeyDialog, {
        get connection() { return i.connection(); },
        providerID: provider.id,
        providerName: provider.name,
        onSaved: () => { x(); e.onChanged?.(); },
        onAdvanced: () => C(provider)
      })),
      w = async t => {
        let n = i.connection();
        if (!(!n?.http?.url || _())) {
          b(t.id);
          try {
            let r = await fetch(new URL(`/_larpcode/custom-providers/remove`, n.http.url), {
              method: `POST`,
              headers: {
                ...i.headers(),
                "content-type": `application/json`
              },
              body: JSON.stringify({
                id: t.id
              })
            });
            if (!r.ok) throw Error(`HTTP ${r.status}`);
            A({
              variant: `success`,
              icon: `circle-check`,
              title: `Provider removido`,
              description: t.imported ? `As alterações locais de ${t.name} foram removidas. A configuração importada foi restaurada.` : `${t.name} foi removido da configuração local do CatHorizon.`
            }), await x(), e.onChanged?.();
          } catch (e) {
            A({
              variant: `error`,
              title: `Erro ao remover provider`,
              description: e instanceof Error ? e.message : String(e)
            });
          } finally {
            b(void 0);
          }
        }
      };
    return (() => {
      var e = ta(),
        t = e.firstChild,
        n = t.firstChild,
        i = n.firstChild;
      return m(() => y(e, `data-cathorizon-providers-state`, h())), v(i, () => r.t(`gb.providers.section`)), v(n, u(c, {
        get when() {
          return d();
        },
        get children() {
          var e = ea();
          return v(e, d), m(() => y(e, `title`, d())), e;
        }
      }), null), v(t, u(G, {
        size: `normal`,
        variant: `neutral`,
        icon: `plus`,
        class: `shrink-0`,
        "data-cathorizon-provider-action": `add`,
        onClick: () => C(),
        get children() {
          return r.t(`gb.providers.add`);
        }
      }), null), v(e, u(J, {
        variant: `catalog`,
        get children() {
          return u(c, {
            get when() {
              return a().length > 0;
            },
            get fallback() {
              return (() => {
                var e = na();
                return v(e, (() => {
                  return () => h() === `loading` ? r.t(`gb.providers.loading`) : h() === `error` ? `Não foi possível carregar os providers.` : r.t(`gb.providers.empty`);
                })()), e;
              })();
            },
            get children() {
              return u(s, {
                get each() {
                  return a();
                },
                children: e => (() => {
                  var t = ra(),
                    n = t.firstChild,
                    i = n.firstChild,
                    a = i.nextSibling.firstChild,
                    o = a.firstChild,
                    s = a.nextSibling,
                    c = n.nextSibling;
                  return y(t, `data-cathorizon-provider-row`, e.id), v(i, u(V, {
                    name: `providers`,
                    size: `small`
                  })), v(o, () => e.name), v(a, u(q, {
                    get children() {
                      return e.id;
                    }
                  }), null), v(a, u(q, {
                    get children() {
                      return `${e.models.length} modelo${e.models.length === 1 ? `` : `s`}`;
                    }
                  }), null), v(a, u(cathorizonProviderShow, {
                    get when() { return e.imported; },
                    get children() { return u(q, { children: e.overridden ? `Importado com alterações locais` : `Importado` }); }
                  }), null), v(s, () => e.baseURL), v(c, u(G, {
                    size: `normal`,
                    variant: `neutral`,
                    "data-cathorizon-provider-action": `key`,
                    onClick: () => openKey(e),
                    children: `Alterar chave`
                  }), null), v(c, u(G, {
                    size: `normal`,
                    variant: `ghost-muted`,
                    "data-cathorizon-provider-action": `edit`,
                    onClick: () => C(e),
                    get children() {
                      return r.t(`gb.market.edit`);
                    }
                  }), null), v(c, u(cathorizonProviderShow, {
                    get when() { return !e.imported || e.overridden; },
                    get children() {
                      return u(G, {
                        size: `normal`,
                        variant: `ghost-muted`,
                        "data-cathorizon-provider-action": e.imported ? `restore` : `remove`,
                        get disabled() { return _() === e.id; },
                        onClick: () => void w(e),
                        get children() { return e.imported ? `Restaurar configuração importada` : r.t(`gb.market.remove`); }
                      });
                    }
                  }), null), t;
                })()
              });
            }
          });
        }
      }), null), e;
    })();
  };
b([`input`]);
var la = g(`<div class="flex items-center gap-2"><code class="rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 py-1 font-mono text-[11px] text-v2-text-text-base">`),
  ua = g(`<div class="flex min-w-0 flex-wrap items-center gap-2"><input type=password minlength=16 maxlength=256 autocomplete=new-password spellcheck=false aria-label="Chave própria do servidor CatHorizon" data-cathorizon-gateway=apiKey class="h-8 w-full max-w-[320px] rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  da = g(`<div class="flex items-center gap-2"><input type=number min=1024 max=65535 step=1 aria-label="Porta do servidor CatHorizon" data-cathorizon-gateway=port class="h-7 w-[92px] rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  fa = g(`<div class="flex flex-wrap gap-1.5 rounded-[10px] border border-v2-border-border-muted bg-v2-background-bg-layer-01 p-3">`),
  pa = g(`<div class=settings-section data-component=local-gateway-section><div class="flex flex-wrap items-center justify-between gap-2"><div class="flex items-center gap-2"><h3 class=settings-section-title>`),
  ma = g(`<div class="px-4 py-2 text-[12px] text-v2-state-fg-danger">`),
  ha = g(`<button type=button class="gb-market-model-tag cursor-pointer hover:border-v2-border-border-strong">`),
  cathorizonGatewayModelTemplate = g(`<select aria-label="Modelo padrão do servidor CatHorizon" data-cathorizon-gateway=model class="h-8 w-full max-w-[360px] rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2 text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  ga = () => {
    let e = W(),
      t = _t(),
      [r, i] = o(),
      [a, l] = o([]),
      [d, f] = o(`4199`),
      [g, _] = o(!1),
      [b, x] = o(),
      [C, w] = o(),
      [T, E] = o(!1),
      [gatewayKey, setGatewayKey] = o(``),
      [gatewayModel, setGatewayModel] = o(``),
      gatewayMessage = value => {
        let message = String(value);
        for (const key of [gatewayKey(), r()?.apiKey]) {
          if (key) message = message.replaceAll(key, `[chave ocultada]`);
        }
        return message;
      },
      acceptGateway = (reply, submitted) => {
        const status = reply.status;
        const excluded = new Set([`xingchi`, `freegg`, `agentrouter`, `agentrouter-gemini`, ...(Array.isArray(status.excludedProviders) ? status.excludedProviders : [])]);
        const models = (Array.isArray(reply.models) ? reply.models : []).filter(model =>
          typeof model?.id === `string` && !excluded.has(model.providerID) && !excluded.has(model.id.split(`/`)[0]));
        i(status), l(models), f(String(status.port));
        if (!submitted || Object.prototype.hasOwnProperty.call(submitted, `apiKey`)) setGatewayKey(status.apiKey ?? ``);
        if (!submitted || Object.prototype.hasOwnProperty.call(submitted, `model`)) setGatewayModel(status.defaultModel ?? ``);
      },
      D = h(() => {
        let e = t.list.find(e => `http` in e && e.http?.url);
        return e && `http` in e ? e : void 0;
      }),
      O = () => localManagementHeaders(D()),
      k = async () => {
        let e = D();
        if (e?.http?.url) try {
          let t = await fetch(new URL(`/_larpcode/gateway`, e.http.url), {
            headers: O(),
            signal: AbortSignal.timeout(15000)
          });
          if (D() !== e) return;
          if (!t.ok) {
            x(`HTTP ${t.status}`);
            return;
          }
          let n = await t.json();
          if (D() !== e) return;
          if (!n.ok || !n.status) {
            x(`Não foi possível carregar o servidor de APIs.`);
            return;
          }
          x(void 0), acceptGateway(n);
        } catch (e) {
          x(`Não foi possível carregar o servidor de APIs.`);
        }
      };
    p(() => {
      D() && k();
    });
    let j = async t => {
        let n = D();
        if (!(!n?.http?.url || g())) {
          _(!0), x(void 0);
          try {
            let r = await fetch(new URL(`/_larpcode/gateway`, n.http.url), {
                method: `POST`,
                headers: {
                  ...O(),
                  "content-type": `application/json`
                },
                body: JSON.stringify(t),
                signal: AbortSignal.timeout(15000)
              }),
              a = await r.json().catch(() => ({}));
            if (D() !== n) return;
            if (!r.ok || !a.ok || !a.status) {
              let t = `Não foi possível salvar o servidor de APIs (HTTP ${r.status}).`;
              x(t), A({
                variant: `error`,
                title: `Servidor de APIs CatHorizon`,
                description: t
              });
              return;
            }
            acceptGateway(a, t), x(a.status.error ? gatewayMessage(a.status.error) : void 0);
          } catch (t) {
            let n = `Não foi possível salvar o servidor de APIs. Tente novamente.`;
            x(n), A({
              variant: `error`,
              title: `Servidor de APIs CatHorizon`,
              description: n
            });
          } finally {
            _(!1);
          }
        }
      },
      saveGateway = () => {
        if (g() || !r()) return;
        const key = gatewayKey().trim();
        if (key.length < 16 || key.length > 256) {
          x(`A chave própria deve ter entre 16 e 256 caracteres.`);
          return;
        }
        if (gatewayModel() && !a().some(model => model.id === gatewayModel())) {
          x(`Escolha um modelo disponível deste servidor ou use a seleção automática.`);
          return;
        }
        const patch = {};
        if (key !== r().apiKey) patch.apiKey = key;
        if (gatewayModel() !== (r().defaultModel ?? ``)) patch.model = gatewayModel();
        if (Object.keys(patch).length) void j(patch);
      },
      M = async (e, t) => {
        try {
          await navigator.clipboard.writeText(t), w(e), setTimeout(() => w(t => t === e ? void 0 : t), 1500);
        } catch {
          x(`Não foi possível copiar. Selecione e copie o campo manualmente.`);
        }
      };
    return (() => {
      var t = pa(),
        n = t.firstChild,
        i = n.firstChild,
        o = i.firstChild;
      return m(() => y(t, `data-cathorizon-gateway-state`, g() ? `saving` : b() || r()?.error ? `error` : !r() ? `loading` : r().running ? `running` : `stopped`)), v(o, `Servidor de APIs CatHorizon`), v(i, u(c, {
        get when() {
          return r();
        },
        children: t => u(q, {
          get children() {
            return S(() => !!t().running)() ? `Em execução` : `Parado`;
          }
        })
      }), null), v(n, u(c, {
        get when() {
          return a().length > 0;
        },
        get children() {
          return u(G, {
            size: `normal`,
            variant: `ghost-muted`,
            "data-cathorizon-gateway": `models-list`,
            onClick: () => E(!T()),
            get children() {
              return `${a().length} modelos deste servidor`;
            }
          });
        }
      }), null), v(t, u(J, {
        get children() {
          return [u(Z, {
            get title() {
              return `Ativar servidor de APIs`;
            },
            get description() {
              return `Porta padrão 4199, separada do proxy privado em 8787. Xingchi, FreeGG e AgentRouter continuam na seção de providers e no seletor de modelos do chat. Limites e disponibilidade dependem do serviço escolhido.`;
            },
            get children() {
              const control = document.createElement(`div`);
              y(control, `data-cathorizon-gateway`, `enabled`);
              v(control, u(Y, {
                get checked() {
                  return r()?.enabled ?? !1;
                },
                get disabled() {
                  return g() || !D() || !r();
                },
                onChange: e => void j({
                  enabled: e
                }),
                hideLabel: !0,
                get children() {
                  return `Ativar servidor de APIs`;
                }
              }));
              return control;
            }
          }), u(c, {
            get when() {
              return r()?.error || b();
            },
            children: e => (() => {
              var t = ma();
              return y(t, `data-cathorizon-gateway`, `error`), v(t, () => gatewayMessage(e())), t;
            })()
          }), u(c, {
            get when() {
              return r();
            },
            get children() {
              return [u(Z, {
                get title() {
                  return `Endereço local`;
                },
                description: `API compatível com OpenAI: /v1/chat/completions e /v1/models. Requer a chave própria deste servidor com o aplicativo aberto.`,
                get children() {
                  var t = la(),
                    n = t.firstChild;
                  return y(n, `data-cathorizon-gateway`, `baseURL`), v(n, () => r().baseURL), v(t, u(G, {
                    size: `normal`,
                    variant: `outline`,
                    "data-cathorizon-gateway": `copy-baseURL`,
                    onClick: () => void M(`baseURL`, r().baseURL),
                    get children() {
                      return S(() => C() === `baseURL`)() ? `Copiado` : `Copiar`;
                    }
                  }), null), t;
                }
              }), u(Z, {
                get title() {
                  return `Chave própria do servidor`;
                },
                get description() {
                  return `Use de 16 a 256 caracteres. Copiar usa a chave salva. Alterações só valem após salvar; as chaves dos providers privados permanecem separadas.`;
                },
                get children() {
                  var t = ua(),
                    keyInput = t.firstChild;
                  keyInput.addEventListener(`input`, event => setGatewayKey(event.currentTarget.value));
                  return m(() => keyInput.value = gatewayKey()), m(() => keyInput.disabled = g()), v(t, u(G, {
                    size: `normal`,
                    variant: `outline`,
                    "data-cathorizon-gateway": `copy-apiKey`,
                    get disabled() { return !r()?.apiKey; },
                    onClick: () => void M(`apiKey`, r().apiKey),
                    get children() {
                      return S(() => C() === `apiKey`)() ? `Copiada` : `Copiar chave salva`;
                    }
                  }), null), t;
                }
              }), u(Z, {
                title: `Modelo padrão do servidor`,
                description: `A seleção automática usa somente as origens deste servidor. Escolher aqui não altera o modelo do chat.`,
                get children() {
                  const select = cathorizonGatewayModelTemplate();
                  select.addEventListener(`change`, event => setGatewayModel(event.currentTarget.value));
                  v(select, u(s, {
                    get each() {
                      return [{ id: ``, name: `Usar seleção automática` }, ...a()];
                    },
                    children: model => {
                      const option = document.createElement(`option`);
                      option.value = model.id;
                      v(option, model.id ? `${model.name || model.title || model.id} (${model.id})` : model.name);
                      return option;
                    }
                  }));
                  m(() => { a(); select.value = gatewayModel(); }), m(() => select.disabled = g());
                  return select;
                }
              }), u(Z, {
                title: `Salvar chave e modelo`,
                description: `Grava somente as alterações deste servidor no perfil CatHorizon.`,
                get children() {
                  return u(G, {
                    type: `button`, size: `normal`, variant: `outline`,
                    "data-cathorizon-gateway": `save`,
                    get disabled() {
                      return g() || gatewayKey().trim() === r()?.apiKey && gatewayModel() === (r()?.defaultModel ?? ``);
                    },
                    onClick: saveGateway,
                    get children() { return g() ? `Salvando…` : `Salvar chave e modelo`; }
                  });
                }
              }), u(Z, {
                get title() {
                  return `Porta local`;
                },
                description: `1024–65535 (127.0.0.1)`,
                get children() {
                  var e = da(),
                    t = e.firstChild;
                  return t.$$input = e => f(e.currentTarget.value), v(e, u(G, {
                    size: `normal`,
                    variant: `outline`,
                    "data-cathorizon-gateway": `apply-port`,
                    get disabled() {
                      return g() || !Number.isInteger(Number(d())) || Number(d()) < 1024 || Number(d()) > 65535 || Number(d()) === r()?.port;
                    },
                    onClick: () => void j({
                      port: Number(d())
                    }),
                    children: `Aplicar`
                  }), null), m(() => t.value = d()), e;
                }
              })];
            }
          })];
        }
      }), null), v(t, u(c, {
        get when() {
          return S(() => !!T())() && a().length > 0;
        },
        get children() {
          var t = fa();
          return v(t, u(s, {
            get each() {
              return a();
            },
            children: t => (() => {
              var n = ha();
              return n.$$click = () => void M(t.id, t.id), v(n, (() => {
                var n = S(() => C() === t.id);
                return () => n() ? `Copiado` : t.id;
              })()), m(() => y(n, `title`, `Copiar modelo: ${t.name || t.id}`)), n;
            })()
          })), t;
        }
      }), null), t;
    })();
  };
b([`input`, `click`]);
var _a = {
  status: `connected`
};
function va() {
  return {
    status: `live`,
    rows: {},
    nextAttempt: 1
  };
}
function ya(e, t) {
  if (t.type === `dialog.opened`) {
    let n = e.nextAttempt;
    return {
      state: wa({
        ...e,
        nextAttempt: n + 1
      }, e.status === `holding` ? e.held : t.catalog, {
        phase: `open`,
        attempt: n
      }, e.account, e.renaming),
      effects: [{
        type: `dialog.open`,
        attempt: n,
        provider: t.provider
      }]
    };
  }
  if (t.type === `dialog.closed`) return e.status !== `holding` || e.dialog?.phase !== `open` || e.dialog.attempt !== t.attempt ? {
    state: e,
    effects: []
  } : {
    state: wa(e, e.held, {
      phase: `refreshing`,
      attempt: t.attempt
    }, e.account, e.renaming),
    effects: [{
      type: `catalog.refresh`,
      attempt: t.attempt
    }]
  };
  if (t.type === `dialog.refresh.settled`) return e.status !== `holding` || e.dialog?.phase !== `refreshing` || e.dialog.attempt !== t.attempt ? {
    state: e,
    effects: []
  } : {
    state: wa(e, e.held, void 0, e.account, e.renaming),
    effects: []
  };
  if (t.type === `account.rename.started`) return e.account || e.renaming === t.credentialID ? {
    state: e,
    effects: []
  } : {
    state: {
      ...e,
      renaming: t.credentialID
    },
    effects: []
  };
  if (t.type === `account.rename.closed`) return e.account || e.renaming === void 0 ? {
    state: e,
    effects: []
  } : {
    state: {
      ...e,
      renaming: void 0
    },
    effects: []
  };
  if (t.type === `account.activate.requested` || t.type === `account.remove.requested`) {
    if (e.account || t.type === `account.activate.requested` && t.account.id === t.activeCredentialID) return {
      state: e,
      effects: []
    };
    let n = e.nextAttempt,
      r = t.type === `account.activate.requested` ? `activating` : `removing`;
    return {
      state: wa({
        ...e,
        nextAttempt: n + 1
      }, e.status === `holding` ? e.held : t.catalog, e.status === `holding` ? e.dialog : void 0, {
        phase: r,
        attempt: n,
        credentialID: t.account.id
      }, void 0),
      effects: [t.type === `account.activate.requested` ? {
        type: `account.activate.run`,
        attempt: n,
        integrationID: t.integrationID,
        providerName: t.providerName,
        account: t.account
      } : {
        type: `account.remove.run`,
        attempt: n,
        integrationID: t.integrationID,
        providerName: t.providerName,
        account: t.account,
        final: t.final
      }]
    };
  }
  return t.type === `account.settled` ? e.account?.attempt !== t.attempt || e.status !== `holding` ? {
    state: e,
    effects: []
  } : {
    state: wa(e, e.held, e.dialog, void 0, void 0),
    effects: []
  } : t.type === `disconnect.requested` ? Ta(e, t) : t.type === `disconnect.succeeded` ? Ea(e, t.attempt, void 0) : t.type === `disconnect.failed` ? Ea(e, t.attempt, t.reason) : t.type === `provider.reconnected` ? {
    state: Da(e, (e, n) => e === t.providerID || n.integrationID === t.providerID ? _a : n),
    effects: []
  } : {
    state: Da(e, (e, n) => {
      let r = t.providerIDs.includes(e);
      return n.status === `removed` ? r ? n : _a : n.inCatalog === r ? n : {
        ...n,
        inCatalog: r
      };
    }),
    effects: []
  };
}
function ba(e, t) {
  return e.status === `holding` ? e.held : t;
}
function xa(e) {
  return {
    busy: e.account !== void 0,
    renaming: e.renaming
  };
}
function Sa(e, t) {
  return e.rows[t] ?? _a;
}
function Ca(e, t) {
  return t.filter(t => Sa(e, t.id).status === `connected`);
}
function wa(e, t, n, r, i) {
  let a = e.rows,
    o = e.nextAttempt;
  return r ? {
    status: `holding`,
    rows: a,
    nextAttempt: o,
    held: t,
    dialog: n,
    account: r
  } : n ? {
    status: `holding`,
    rows: a,
    nextAttempt: o,
    held: t,
    dialog: n,
    renaming: i
  } : {
    status: `live`,
    rows: a,
    nextAttempt: o,
    renaming: i
  };
}
function Ta(e, t) {
  if (t.providerIDs.some(t => Sa(e, t).status !== `connected`)) return {
    state: e,
    effects: []
  };
  let n = e.nextAttempt;
  return {
    state: {
      ...e,
      rows: {
        ...e.rows,
        ...Object.fromEntries(t.providerIDs.map(e => [e, {
          status: `removing`,
          attempt: n,
          integrationID: t.integrationID,
          providerName: t.providerName,
          inCatalog: !0
        }]))
      },
      nextAttempt: n + 1
    },
    effects: [{
      type: `disconnect.run`,
      attempt: n,
      integrationID: t.integrationID
    }]
  };
}
function Ea(e, t, n) {
  let r = Object.values(e.rows).find(e => e.status === `removing` && e.attempt === t);
  return r?.status === `removing` ? {
    state: Da(e, (e, r) => r.status !== `removing` || r.attempt !== t ? r : n || !r.inCatalog ? _a : {
      status: `removed`,
      integrationID: r.integrationID
    }),
    effects: [n ? {
      type: `toast.failed`,
      providerName: r.providerName,
      reason: n
    } : {
      type: `toast.disconnected`,
      providerName: r.providerName
    }]
  } : {
    state: e,
    effects: []
  };
}
function Da(e, t) {
  let n = Object.entries(e.rows).map(([e, n]) => [e, n, t(e, n)]);
  return n.every(([, e, t]) => e === t) ? e : {
    ...e,
    rows: Object.fromEntries(n.flatMap(([e,, t]) => t.status === `connected` ? [] : [[e, t]]))
  };
}
var Oa = g(`<span>`),
  ka = g(`<div class=settings-provider-account-actions>`),
  Aa = g(`<span class=settings-provider-account-label>`),
  ja = g(`<div class=settings-tab-header><div class=settings-tab-header-row><div class="flex min-w-0 flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted"></span></div><div class=settings-tab-header-actions>`),
  Ma = g(`<div class="settings-tab-body settings-tab-body--sectioned settings-providers"><div class=settings-section data-component=connected-providers-section><h3 class=settings-section-title></h3></div><div class=settings-section><h3 class=settings-section-title></h3><button type=button class=settings-providers-view-all>`),
  Na = g(`<div class=settings-provider-empty>`),
  Pa = g(`<div class="settings-provider-row group"><div class=settings-provider-lead><div class=settings-provider-main><span class="settings-provider-name truncate">`),
  Fa = g(`<span class=settings-provider-env-hint>`),
  Ia = g(`<button type=button class=settings-provider-console-toggle><span>`),
  La = g(`<div class=settings-provider-console-list><div class=settings-provider-console-separator aria-hidden=true>`),
  Ra = g(`<div class="settings-provider-console group"><div class=settings-provider-console-header><div class=settings-provider-lead><div class=settings-provider-console-summary><div class=settings-provider-main><span class="settings-provider-name truncate">`),
  za = g(`<button type=button class=settings-provider-console-item><span>`),
  Ba = g(`<div class=settings-provider-row><div class=settings-provider-lead><div class=settings-provider-copy><div class=settings-provider-main><span class=settings-provider-name>`),
  Va = g(`<p class=settings-provider-description>`),
  Ha = [{
    match: e => e === `opencode`,
    key: `dialog.provider.opencode.note`
  }, {
    match: e => e === `opencode-go`,
    key: `dialog.provider.opencodeGo.tagline`
  }, {
    match: e => e === `anthropic`,
    key: `dialog.provider.anthropic.note`
  }, {
    match: e => e === `claude-agent`,
    key: `dialog.provider.claudeAgent.note`
  }, {
    match: e => e.startsWith(`github-copilot`),
    key: `dialog.provider.copilot.note`
  }, {
    match: e => e === `openai`,
    key: `dialog.provider.openai.note`
  }, {
    match: e => e === `google`,
    key: `dialog.provider.google.note`
  }, {
    match: e => e === `openrouter`,
    key: `dialog.provider.openrouter.note`
  }, {
    match: e => e === `vercel`,
    key: `dialog.provider.vercel.note`
  }],
  Ua = e => {
    let t = U(),
      n = W(),
      a = M(),
      l = fn(() => e.directory),
      d = pn(() => e.directory),
      f = Dn(),
      g = En(() => e.directory),
      [_, b] = o(!1),
      [x, C] = o(va()),
      w = h(() => xa(x())),
      T = e => {
        let t = ya(r(x), e);
        C(t.state), t.effects.forEach(e => void Promise.try(() => E(e)).catch(e => console.error(e)));
      },
      E = r => {
        if (r.type === `dialog.open`) {
          f.select(r.provider), t.show(() => u(kn, {
            get directory() {
              return e.directory;
            },
            get defaultLocation() {
              return e.directory === void 0;
            },
            controller: f,
            onConnected: e => T({
              type: `provider.reconnected`,
              providerID: e
            })
          }), () => T({
            type: `dialog.closed`,
            attempt: r.attempt
          }));
          return;
        }
        if (r.type === `catalog.refresh`) {
          g.refresh().catch(() => void 0).finally(() => T({
            type: `dialog.refresh.settled`,
            attempt: r.attempt
          }));
          return;
        }
        if (r.type === `account.activate.run` || r.type === `account.remove.run`) {
          let e = {
            integrationID: r.integrationID,
            provider: r.providerName,
            account: r.account
          };
          Promise.try(() => r.type === `account.activate.run` ? g.activate(e) : g.remove({
            ...e,
            final: r.final
          })).catch(e => A({
            title: n.t(`common.requestFailed`),
            description: F(e, n.t)
          })).finally(() => T({
            type: `account.settled`,
            attempt: r.attempt
          }));
          return;
        }
        if (r.type === `disconnect.run`) {
          a.api.integration.get({
            integrationID: r.integrationID,
            location: e.directory ? {
              directory: e.directory
            } : void 0
          }).then(async e => {
            let t = e.data?.connections.filter(e => e.type === `credential`) ?? [];
            if (t.length === 0) {
              T({
                type: `disconnect.failed`,
                attempt: r.attempt,
                reason: {
                  kind: `no-credentials`
                }
              });
              return;
            }
            await Promise.all(t.map(e => a.api.credential.remove({
              credentialID: e.id
            }))), T({
              type: `disconnect.succeeded`,
              attempt: r.attempt
            });
          }).catch(e => T({
            type: `disconnect.failed`,
            attempt: r.attempt,
            reason: {
              kind: `request`,
              error: e
            }
          }));
          return;
        }
        if (r.type === `toast.disconnected`) {
          A({
            variant: `success`,
            icon: `circle-check`,
            title: n.t(`provider.disconnect.toast.disconnected.title`, {
              provider: r.providerName
            }),
            description: n.t(`provider.disconnect.toast.disconnected.description`, {
              provider: r.providerName
            })
          });
          return;
        }
        A({
          title: n.t(`common.requestFailed`),
          description: r.reason.kind === `no-credentials` ? n.t(`provider.disconnect.toast.noCredentials.description`, {
            provider: r.providerName
          }) : n.tDynamic(`provider.disconnect.toast.failed.description`, F(r.reason.error, n.t), {
            provider: r.providerName
          })
        });
      },
      D = e => {
        let t = e.integrationID ?? e.id;
        return d.list().find(e => e.id === t);
      },
      O = e => T({
        type: `dialog.opened`,
        provider: e,
        catalog: r(j)
      }),
      k = h(() => {
        let e = l.connected(),
          t = Ft(e),
          n = d.list().find(e => e.id === Tn)?.connections.some(e => e.type === `credential` || e.type === `env`);
        return e.filter(e => e.id !== `opencode` || t !== void 0 || n || Object.values(e.models).some(e => e.cost.input > 0)).toSorted((e, t) => Number(t.id === `opencode-go`) - Number(e.id === `opencode-go`));
      }),
      j = h(() => ba(x(), k()));
    p(i(() => j().map(e => e.id), e => T({
      type: `catalog.synced`,
      providerIDs: e
    })));
    let N = h(() => Ca(x(), j())),
      P = h(() => Ft(j())),
      I = h(() => {
        let e = P();
        if (!e) return N();
        let t = new Set(e.providers.filter(t => t.id !== e.root.id).map(e => e.id));
        return N().filter(e => !t.has(e.id));
      }),
      ee = h(() => {
        let e = new Set(N().map(e => e.id)),
          t = d.list().find(e => e.id === Tn),
          n = l.popular().filter(n => n.id !== `opencode` || !t ? !e.has(n.id) : t.connections.find(e => e.type === `credential`)?.method !== `oauth`).slice();
        return n.sort((e, t) => dn.indexOf(e.id) - dn.indexOf(t.id)), n;
      }),
      L = e => {
        let t = D(e),
          n = t?.connections.find(e => e.type === `credential`);
        if (n) return n.method === `key` ? `api` : `account`;
        if (t?.connections.some(e => e.type === `env`)) return `env`;
        if (t) return `config`;
        if (!(`source` in e)) return;
        let r = e.source;
        if (r === `env` || r === `api` || r === `config` || r === `custom`) return r;
      },
      te = e => {
        let t = L(e);
        return t === `env` ? n.t(`settings.providers.tag.environment`) : t === `api` ? n.t(`provider.connect.method.apiKey`) : t === `account` ? n.t(`settings.providers.tag.account`) : t === `config` ? n.t(`settings.providers.tag.config`) : t === `custom` ? n.t(`settings.providers.tag.custom`) : n.t(`settings.providers.tag.other`);
      },
      ne = e => {
        let t = D(e);
        if (t) return t.connections.some(e => e.type === `credential`);
        let n = L(e);
        return n !== `env` && n !== `config`;
      },
      re = e => Cn(D(e)).length > 0,
      R = e => Ha.find(t => t.match(e))?.key,
      ie = (e, t) => {
        let n = P();
        T({
          type: `disconnect.requested`,
          providerIDs: n?.root.id === e.id ? n.providers.map(e => e.id) : [e.id],
          integrationID: e.integrationID ?? e.id,
          providerName: t
        });
      },
      ae = (e, t, n) => T({
        type: `account.activate.requested`,
        integrationID: e.integrationID ?? e.id,
        providerName: t,
        account: n,
        activeCredentialID: On(D(e))?.id,
        catalog: r(j)
      }),
      oe = (e, t, n) => T({
        type: `account.remove.requested`,
        integrationID: e.integrationID ?? e.id,
        providerName: t,
        account: n,
        final: Cn(D(e)).length === 1,
        catalog: r(j)
      });
    function se(e) {
      let t = () => Cn(D(e.provider)),
        n = () => On(D(e.provider)),
        r = () => e.name ?? e.provider.name,
        i = () => t().find(e => e.id === w().renaming);
      return u(c, {
        get when() {
          return i();
        },
        get fallback() {
          return u(ce, {
            get provider() {
              return e.provider;
            },
            get name() {
              return r();
            },
            get accounts() {
              return t();
            },
            get active() {
              return n();
            }
          });
        },
        children: e => u(wn, {
          get value() {
            return e().label;
          },
          class: `settings-provider-account-input`,
          onSave: t => g.rename(e(), t),
          onClose: () => T({
            type: `account.rename.closed`
          })
        })
      });
    }
    function ce(e) {
      let t = () => e.accounts,
        r = () => e.active,
        i = () => e.name;
      return (() => {
        var a = ka();
        return v(a, u(K, {
          placement: `bottom-end`,
          gutter: 6,
          get children() {
            return [u(K.Trigger, {
              as: G,
              size: `normal`,
              variant: `ghost-muted`,
              class: `settings-provider-account-trigger`,
              get "aria-label"() {
                return n.t(`settings.providers.account.manage`, {
                  provider: i()
                });
              },
              get children() {
                return [(() => {
                  var e = Oa();
                  return v(e, () => r()?.label), e;
                })(), u(V, {
                  name: `chevron-down`,
                  size: `small`
                })];
              }
            }), u(K.Portal, {
              get children() {
                return u(K.Content, {
                  class: `settings-provider-account-menu`,
                  onEscapeKeyDown: e => e.stopPropagation(),
                  get children() {
                    return [u(K.Group, {
                      get children() {
                        return [u(K.GroupLabel, {
                          get children() {
                            return n.t(`settings.providers.account.group`);
                          }
                        }), u(K.RadioGroup, {
                          class: `settings-provider-account-list`,
                          get value() {
                            return r()?.id;
                          },
                          onChange: n => {
                            let r = t().find(e => e.id === n);
                            r && ae(e.provider, i(), r);
                          },
                          get children() {
                            return u(s, {
                              get each() {
                                return t();
                              },
                              children: e => u(K.RadioItem, {
                                get value() {
                                  return e.id;
                                },
                                closeOnSelect: !0,
                                get disabled() {
                                  return w().busy;
                                },
                                get children() {
                                  var t = Aa();
                                  return v(t, () => e.label), t;
                                }
                              })
                            });
                          }
                        })];
                      }
                    }), u(K.Separator, {}), u(K.Item, {
                      get disabled() {
                        return w().busy;
                      },
                      onSelect: () => O(e.provider.id),
                      get children() {
                        return [u(V, {
                          name: `plus`,
                          size: `small`,
                          class: `shrink-0`
                        }), S(() => n.t(`settings.providers.account.add`))];
                      }
                    })];
                  }
                });
              }
            })];
          }
        }), null), v(a, u(K, {
          placement: `bottom-end`,
          gutter: 6,
          get children() {
            return [u(K.Trigger, {
              as: Ot,
              variant: `ghost-muted`,
              size: `large`,
              get icon() {
                return u(V, {
                  name: `outline-dots`
                });
              },
              get disabled() {
                return w().busy || !r();
              },
              get "aria-label"() {
                return n.t(`dialog.provider.accounts.options`, {
                  account: r()?.label ?? ``
                });
              }
            }), u(K.Portal, {
              get children() {
                return u(K.Content, {
                  onCloseAutoFocus: e => w().renaming && e.preventDefault(),
                  get children() {
                    return [u(K.Item, {
                      onSelect: () => {
                        let e = r();
                        e && T({
                          type: `account.rename.started`,
                          credentialID: e.id
                        });
                      },
                      get children() {
                        return n.t(`common.rename`);
                      }
                    }), u(K.Item, {
                      onSelect: () => {
                        let t = r();
                        t && oe(e.provider, i(), t);
                      },
                      get children() {
                        return n.t(`dialog.provider.accounts.remove`);
                      }
                    })];
                  }
                });
              }
            })];
          }
        }), null), a;
      })();
    }
    return [(() => {
      var t = ja(),
        r = t.firstChild.firstChild,
        i = r.firstChild,
        a = i.nextSibling,
        o = r.nextSibling;
      return v(i, () => n.t(`settings.providers.title`)), v(a, () => n.t(`settings.providers.description`)), v(o, () => e.headerAction), t;
    })(), (() => {
      var t = Ma(),
        r = t.firstChild,
        i = r.firstChild,
        a = r.nextSibling,
        o = a.firstChild,
        l = o.nextSibling;
      return v(t, u(ga, {}), r), v(t, u(ca, {
        onChanged: () => void g.refresh().catch(() => void 0)
      }), r), v(i, () => n.t(`settings.providers.section.connected`)), v(r, u(J, {
        variant: `catalog`,
        get children() {
          return u(c, {
            get when() {
              return I().length > 0;
            },
            get fallback() {
              return (() => {
                var e = Na();
                return v(e, () => n.t(`settings.providers.connected.empty`)), e;
              })();
            },
            get children() {
              return u(s, {
                get each() {
                  return I();
                },
                children: t => {
                  let r = () => P()?.root.id === t.id ? P() : void 0;
                  return u(c, {
                    get when() {
                      return r();
                    },
                    get fallback() {
                      return (() => {
                        var e = Pa(),
                          r = e.firstChild,
                          i = r.firstChild,
                          a = i.firstChild;
                        return v(r, u(zt, {
                          provider: t,
                          class: `settings-provider-icon shrink-0`
                        }), i), v(a, () => t.name), v(i, u(q, {
                          get children() {
                            return te(t);
                          }
                        }), null), v(e, u(c, {
                          get when() {
                            return re(t);
                          },
                          get fallback() {
                            return u(c, {
                              get when() {
                                return ne(t);
                              },
                              get fallback() {
                                return (() => {
                                  var e = Fa();
                                  return v(e, () => n.t(`settings.providers.connected.environmentDescription`)), e;
                                })();
                              },
                              get children() {
                                return u(G, {
                                  size: `normal`,
                                  variant: `ghost-muted`,
                                  onClick: () => ie(t, t.name),
                                  get children() {
                                    return n.t(`common.disconnect`);
                                  }
                                });
                              }
                            });
                          },
                          get children() {
                            return [u(c, {
                              get when() {
                                return On(D(t))?.status;
                              },
                              children: e => u(G, {
                                size: `normal`,
                                variant: `ghost-muted`,
                                class: `text-[var(--v2-state-fg-warning)]`,
                                get title() {
                                  return e().message;
                                },
                                onClick: () => O(t.id),
                                get children() {
                                  return n.t(`dialog.provider.needsSignIn`);
                                }
                              })
                            }), u(se, {
                              provider: t
                            })];
                          }
                        }), null), e;
                      })();
                    },
                    children: r => (() => {
                      var i = Ra(),
                        a = i.firstChild,
                        o = a.firstChild,
                        l = o.firstChild,
                        d = l.firstChild,
                        f = d.firstChild;
                      return v(o, u(Rt, {
                        class: `settings-provider-icon size-4 shrink-0`
                      }), l), v(f, () => n.t(`provider.connect.opencode.name`)), v(d, u(q, {
                        get children() {
                          return r().workspace;
                        }
                      }), null), v(l, u(c, {
                        get when() {
                          return r().providers.length > 1;
                        },
                        get children() {
                          var e = Ia(),
                            t = e.firstChild;
                          return e.$$click = () => b(e => !e), v(t, () => n.plural(`settings.providers.console.available`, r().providers.length, {
                            count: r().providers.length
                          })), v(e, u(V, {
                            name: `chevron-right`,
                            size: `small`,
                            get classList() {
                              return {
                                "settings-provider-console-chevron": !0,
                                open: _()
                              };
                            }
                          }), null), m(() => y(e, `aria-expanded`, _())), e;
                        }
                      }), null), v(a, u(c, {
                        get when() {
                          return re(t);
                        },
                        get fallback() {
                          return u(G, {
                            size: `normal`,
                            variant: `ghost-muted`,
                            onClick: () => ie(t, n.t(`provider.connect.opencode.name`)),
                            get children() {
                              return n.t(`common.disconnect`);
                            }
                          });
                        },
                        get children() {
                          return u(se, {
                            provider: t,
                            get name() {
                              return n.t(`provider.connect.opencode.name`);
                            }
                          });
                        }
                      }), null), v(i, u(c, {
                        get when() {
                          return _();
                        },
                        get children() {
                          var t = La();
                          return t.firstChild, v(t, u(s, {
                            get each() {
                              return r().providers;
                            },
                            children: t => (() => {
                              var n = za(),
                                i = n.firstChild;
                              return n.$$click = () => e.onSelectProvider?.(t.id), v(i, () => t.name.slice(r().prefix.length)), v(n, u(V, {
                                name: `chevron-right`,
                                size: `small`,
                                class: `settings-provider-console-item-chevron`
                              }), null), n;
                            })()
                          }), null), t;
                        }
                      }), null), i;
                    })()
                  });
                }
              });
            }
          });
        }
      }), null), v(o, () => n.t(`settings.providers.section.popular`)), v(a, u(J, {
        variant: `catalog`,
        get children() {
          return u(s, {
            get each() {
              return ee();
            },
            children: e => (() => {
              var t = Ba(),
                r = t.firstChild,
                i = r.firstChild,
                a = i.firstChild,
                o = a.firstChild;
              return v(r, u(zt, {
                provider: e,
                class: `settings-provider-icon shrink-0`
              }), i), v(o, () => e.name), v(a, u(c, {
                get when() {
                  return e.id === `opencode` || e.id === `opencode-go`;
                },
                get children() {
                  return u(q, {
                    get children() {
                      return n.t(`dialog.provider.tag.recommended`);
                    }
                  });
                }
              }), null), v(i, u(c, {
                get when() {
                  return R(e.id);
                },
                children: e => (() => {
                  var t = Va();
                  return v(t, () => n.t(e())), t;
                })()
              }), null), v(t, u(G, {
                size: `normal`,
                variant: `neutral`,
                icon: `plus`,
                onClick: () => O(e.id),
                get children() {
                  return n.t(`common.connect`);
                }
              }), null), t;
            })()
          });
        }
      }), l), l.$$click = () => O(), v(l, () => n.t(`dialog.provider.viewAll`)), t;
    })()];
  };
b([`click`]);
var Wa = 5e3,
  Ga = Object.freeze([]),
  Ka = Object.freeze({
    type: `target.consume`
  });
function qa() {
  return {
    status: `idle`,
    attempt: 0
  };
}
function Ja(e, t) {
  if (t.type === `target.synced`) return Xa(e, t);
  if (e.status === `idle`) return eo(e);
  if (t.type === `catalog.synced`) {
    if (e.status !== `waiting` || t.hasFilter || !t.inCatalog) return eo(e);
    let n = {
      type: `section.expand`,
      provider: e.provider,
      expandConsole: t.inConsoleGroup
    };
    return t.sectionReady ? Za(e, e.expanded ? [] : [n]) : e.expanded ? eo(e) : {
      state: {
        ...e,
        expanded: !0
      },
      effects: [n]
    };
  }
  return t.type === `section.ready` ? e.status !== `waiting` || !e.expanded || t.provider !== e.provider ? eo(e) : Za(e, []) : t.type === `frame.completed` ? e.status !== `scrolling` || t.attempt !== e.attempt ? eo(e) : {
    state: $a(e),
    effects: [Ka]
  } : t.type === `reveal.timed-out` ? e.status !== `waiting` || t.attempt !== e.attempt ? eo(e) : {
    state: $a(e),
    effects: [Ka]
  } : {
    state: $a(e),
    effects: [...Qa(e), Ka]
  };
}
function Ya(e) {
  return e.status === `idle` ? void 0 : e.provider;
}
function Xa(e, t) {
  if (!t.provider) return e.status === `idle` ? eo(e) : {
    state: $a(e),
    effects: Qa(e)
  };
  if (!t.active) return e.status === `idle` ? eo(e) : {
    state: $a(e),
    effects: [...Qa(e), Ka]
  };
  if (e.status !== `idle` && e.provider === t.provider) return eo(e);
  let n = e.attempt + 1;
  return {
    state: {
      status: `waiting`,
      attempt: n,
      provider: t.provider,
      expanded: !1
    },
    effects: [...(e.status === `idle` ? [] : Qa(e)), ...(t.hasFilter ? [{
      type: `filter.clear`
    }] : []), {
      type: `timeout.start`,
      attempt: n,
      timeoutMs: Wa
    }]
  };
}
function Za(e, t) {
  return {
    state: {
      status: `scrolling`,
      attempt: e.attempt,
      provider: e.provider
    },
    effects: [...t, {
      type: `timeout.cancel`
    }, {
      type: `frame.scroll`,
      attempt: e.attempt,
      provider: e.provider
    }]
  };
}
function Qa(e) {
  return e.status === `waiting` ? [{
    type: `timeout.cancel`
  }] : [{
    type: `frame.cancel`
  }];
}
function $a(e) {
  return {
    status: `idle`,
    attempt: e.attempt
  };
}
function eo(e) {
  return {
    state: e,
    effects: Ga
  };
}
var to = g(`<div>`),
  no = g(`<div class="settings-tab-header settings-tab-header--stacked"><div class=settings-tab-header-row><div class="flex min-w-0 flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted"></span></div><div class="settings-tab-header-actions flex items-center gap-2">`),
  ro = g(`<div class="settings-tab-body settings-models">`),
  io = g(`<div class=settings-models-status>`),
  ao = g(`<div class=settings-tab-search-empty>`),
  oo = Re({
    collapsed: dt(ct(je, () => !1))
  }),
  so = e => {
    let t = W(),
      n = U(),
      i = mn(),
      l = M(),
      [d, f] = ut(lt.serverGlobal(l.scope, `settings-v2.models.providers`), oo, {
        collapsed: {}
      }),
      m = new Map(),
      g = It({
        items: e => i.list(),
        key: e => `${e.provider.id}:${e.id}`,
        filterKeys: [`provider.name`, `name`, `id`],
        sortBy: (e, t) => e.name.localeCompare(t.name),
        groupBy: e => e.provider.id,
        sortGroupsBy: (e, t) => {
          let n = dn.indexOf(e.category),
            r = dn.indexOf(t.category),
            i = n >= 0,
            a = r >= 0;
          if (i && !a) return -1;
          if (!i && a) return 1;
          if (i && a) return n - r;
          let o = e.items[0].provider.name,
            s = t.items[0].provider.name;
          return o.localeCompare(s);
        }
      }),
      _ = h(() => Pt(i.list())),
      y = () => g.filter().length > 0,
      b = e => y() || !d.collapsed[e],
      x = (e, t) => i.list().filter(t => t.provider.id === e).forEach(n => i.setVisibility({
        providerID: e,
        modelID: n.id
      }, t));
    function S(e) {
      return u(J, {
        variant: `catalog`,
        get children() {
          return u(s, {
            get each() {
              return e.items;
            },
            children: e => {
              let t = {
                providerID: e.provider.id,
                modelID: e.id
              };
              return u(Z, {
                get title() {
                  return e.name;
                },
                description: ``,
                get children() {
                  var n = to();
                  return v(n, u(Y, {
                    get checked() {
                      return i.visible(t);
                    },
                    onChange: e => i.setVisibility(t, e),
                    hideLabel: !0,
                    get children() {
                      return e.name;
                    }
                  })), n;
                }
              });
            }
          });
        }
      });
    }
    let [C, w] = o(qa()),
      T,
      E,
      D = t => r(() => {
        let n = Ja(C(), t);
        w(n.state), n.effects.forEach(t => {
          if (t.type === `filter.clear`) return g.clear();
          if (t.type === `section.expand`) {
            t.expandConsole && f(`collapsed`, Lt, !1), f(`collapsed`, t.provider, !1);
            return;
          }
          if (t.type === `timeout.start`) {
            T = setTimeout(() => D({
              type: `reveal.timed-out`,
              attempt: t.attempt
            }), t.timeoutMs);
            return;
          }
          if (t.type === `timeout.cancel`) {
            clearTimeout(T), T = void 0;
            return;
          }
          if (t.type === `frame.cancel`) {
            E !== void 0 && cancelAnimationFrame(E), E = void 0;
            return;
          }
          if (t.type === `target.consume`) return e.onConsumeTarget?.();
          E = requestAnimationFrame(() => {
            E = void 0, co(m.get(t.provider)), D({
              type: `frame.completed`,
              attempt: t.attempt
            });
          });
        });
      });
    return p(() => D({
      type: `target.synced`,
      active: !!e.active,
      provider: e.provider,
      hasFilter: r(() => !!g.filter())
    })), p(() => {
      let e = Ya(C());
      e && D({
        type: `catalog.synced`,
        hasFilter: !!g.filter(),
        inCatalog: g.grouped.latest.some(t => t.category === e),
        inConsoleGroup: !!_()?.providers.some(t => t.id === e),
        sectionReady: !!m.get(e)?.isConnected
      });
    }), a(() => D({
      type: `disposed`
    })), [(() => {
      var r = no(),
        i = r.firstChild.firstChild,
        a = i.firstChild,
        o = a.nextSibling,
        s = i.nextSibling;
      return v(a, () => t.t(`settings.models.title`)), v(o, () => t.t(`settings.models.description`)), v(s, u(G, {
        size: `normal`,
        variant: `neutral`,
        icon: `plus`,
        onClick: () => n.show(() => u(sa, {})),
        get children() {
          return t.t(`gb.providers.add`);
        }
      }), null), v(s, () => e.headerAction, null), v(r, u(si, {
        get value() {
          return g.filter();
        },
        get active() {
          return e.active ?? !0;
        },
        onInput: e => {
          D({
            type: `filter.typed`
          }), g.onInput(e);
        },
        get placeholder() {
          return t.t(`dialog.model.search.placeholder`);
        }
      }), null), r;
    })(), (() => {
      var e = ro();
      return v(e, u(c, {
        get when() {
          return !g.grouped.loading;
        },
        get fallback() {
          return (() => {
            var e = io();
            return v(e, () => t.t(`common.loading`), null), v(e, () => t.t(`common.loading.ellipsis`), null), e;
          })();
        },
        get children() {
          return u(c, {
            get when() {
              return g.flat().length > 0;
            },
            get fallback() {
              return u(c, {
                get when() {
                  return g.filter();
                },
                get fallback() {
                  return (() => {
                    var e = io();
                    return v(e, () => t.t(`dialog.model.empty`)), e;
                  })();
                },
                get children() {
                  var e = ao();
                  return v(e, u(_n, {
                    get query() {
                      return g.filter();
                    }
                  })), e;
                }
              });
            },
            get children() {
              return u(Vt, {
                get groups() {
                  return g.grouped.latest;
                },
                get managed() {
                  return _();
                },
                expanded: b,
                get disabled() {
                  return y();
                },
                onExpandedChange: (e, t) => f(`collapsed`, e, !t),
                onSetVisibility: x,
                ref: (e, t) => {
                  m.set(e, t), queueMicrotask(() => {
                    t.isConnected && D({
                      type: `section.ready`,
                      provider: e
                    });
                  });
                },
                rows: e => u(S, {
                  items: e
                })
              });
            }
          });
        }
      })), e;
    })()];
  };
function co(e) {
  if (!e?.isConnected) return;
  let t = e.closest(`.settings-panel`),
    n = t?.querySelector(`.settings-tab-header`);
  t && n ? et(t).scrollBy({
    top: e.getBoundingClientRect().top - n.getBoundingClientRect().bottom - 24
  }) : e.scrollIntoView({
    block: `start`
  }), e.querySelector(`.provider-model-group-trigger, .settings-models-group-trigger`)?.focus({
    preventScroll: !0
  });
}
var lo = g(`<img loading=lazy>`, !0, !1, !1),
  uo = g(`<div class=gb-market-api-logo>`),
  fo = g(`<span>`),
  po = g(`<div class="py-8 text-center text-[12px] text-v2-text-text-muted">`),
  mo = g(`<div class=flex-1>`),
  ho = g(`<div class="rounded-[6px] border border-v2-border-border-muted bg-v2-state-bg-danger/10 px-3 py-2 text-[12px] text-v2-state-fg-danger">`),
  go = g(`<span class=gb-market-benefit-badge>`),
  _o = g(`<div class="flex items-center gap-3"><div class="flex flex-wrap items-center gap-1.5">`),
  vo = g(`<p class="text-[12px] leading-relaxed text-v2-text-text-muted">`),
  yo = g(`<div class="flex flex-col gap-1.5"><span class="text-[11px] font-semibold uppercase tracking-wide text-v2-text-text-muted">Models (<!>)</span><div class=gb-market-models>`),
  bo = g(`<span class=gb-market-model-tag>`),
  xo = g(`<span class="text-[12px] text-v2-text-text-muted">`),
  So = g(`<div class="flex flex-col gap-2 rounded-[8px] border border-v2-border-border-muted bg-v2-background-bg-layer-01 p-3"><div class="flex flex-col gap-0.5"><span class="text-[13px] font-semibold text-v2-text-text-base"></span></div><ol class="flex flex-col gap-2 pl-4 text-[12px] text-v2-text-text-base list-decimal">`),
  Co = g(`<li class=space-y-0.5><div class=font-medium></div><div class="text-v2-text-text-muted whitespace-pre-wrap">`),
  wo = g(`<div class=gb-market-models>`),
  To = g(`<textarea readonly class="min-h-0 flex-1 resize-none rounded-[8px] border border-v2-border-border-muted bg-v2-background-bg-base p-3 font-mono text-[12px] leading-5 text-v2-text-text-base outline-none">`),
  Eo = g(`<div class="py-10 text-center text-[12px] text-v2-text-text-muted">`),
  Do = g(`<div class="grid grid-cols-1 gap-3 sm:grid-cols-2"><label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted">Title</span><input type=text placeholder="DeepSeek V4.1 Custom"class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus"></label><label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted">Compatible models (comma-separated)</span><input type=text placeholder="deepseek-v4.1, gpt-6.1, claude, universal"class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  Oo = g(`<textarea class="min-h-0 flex-1 resize-none rounded-[8px] border border-v2-border-border-muted bg-v2-background-bg-base p-3 font-mono text-[12px] leading-5 text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  ko = g(`<label class="flex items-center gap-2 text-[12px] text-v2-text-text-muted"><input type=checkbox><span>`),
  Ao = g(`<div class=settings-tab-header><div class=settings-tab-header-row><div class="flex min-w-0 flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted"></span></div><div class="flex shrink-0 items-center gap-2">`),
  jo = g(`<div class=gb-market-key-bar data-cathorizon-marketplace-key><label class="flex min-w-0 flex-1 flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=password autocomplete=new-password aria-describedby=ch-marketplace-key-help class="gb-market-search gb-market-search--plain font-mono"></label><p id=ch-marketplace-key-help class="w-full text-[12px] text-v2-text-text-muted" style="order:1">Esta chave pertence à sua conta no Marketplace externo. A chave dos modelos fica em Provedores. O catálogo público continua disponível sem chave. <a href=https://gambiarraapi.cloud target=_blank rel="noopener noreferrer" class=settings-link>Obter chave no Marketplace externo</a> · <a href=/docs/#marketplace target=_blank rel="noopener noreferrer" class=settings-link>Entender as chaves</a></p>`),
  Mo = g(`<div class=gb-market-chips><button type=button class=gb-market-chip>`),
  No = g(`<div class=gb-market-grid>`),
  Po = g(`<div class=gb-market-pagination><span> / <!> (<!>)</span><div class="flex items-center gap-2">`),
  Fo = g(`<div class="flex flex-col gap-3"><div class=gb-market-toolbar><div class=gb-market-input-wrap><input type=search class=gb-market-search>`),
  Io = g(`<div class="flex flex-col gap-3"><div class=gb-market-toolbar><div class=gb-market-input-wrap><input type=search class=gb-market-search></div><div class="gb-market-input-wrap gb-market-input-wrap--model"><input type=text class="gb-market-search font-mono"></div><div class=gb-market-sort role=group>`),
  Lo = g(`<div class="flex justify-end">`),
  Ro = g(`<div class="flex flex-col gap-3">`),
  zo = g(`<div class="settings-tab-body settings-tab-body--sectioned"><div class=gb-market-nav><div class=gb-market-tabs role=tablist><button type=button role=tab class=gb-market-tab><span></span></button><button type=button role=tab class=gb-market-tab><span></span></button><button type=button role=tab class=gb-market-tab><span></span></button></div><div class="flex items-center gap-2">`),
  Bo = g(`<span class="text-[12px] text-v2-state-fg-danger">`),
  Vo = g(`<div class=gb-market-gate><div class=gb-market-gate-brand><img alt="CatHorizon"><div class="flex flex-col gap-0.5"><h3 class="text-[15px] font-semibold text-v2-text-text-base"></h3><span class="text-[12px] text-v2-text-text-muted"></span></div></div><label class="flex flex-col gap-1.5"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=password class="gb-market-search gb-market-search--plain h-9 font-mono"></label><div class="flex items-center justify-between gap-2">`),
  Ho = g(`<button type=button class=gb-market-chip>`),
  Uo = g(`<span>· `),
  Wo = g(`<p class=gb-market-card-desc>`),
  Go = g(`<span class=gb-market-model-tag>+`),
  Ko = g(`<article class=gb-market-card><div class=gb-market-card-head><div class=gb-market-api-brand><div class="flex flex-col gap-0.5 min-w-0"><span class="gb-market-card-title truncate"></span><div class=gb-market-card-meta></div></div></div></div><div class=gb-market-card-foot><div class="flex items-center gap-1.5">`),
  qo = g(`<button type=button>`),
  Jo = g(`<span>· ★ `),
  Yo = g(`<span>· <!> views`),
  Xo = g(`<article class=gb-market-card><div class=gb-market-card-head><div class="flex flex-col gap-0.5 min-w-0"><span class="gb-market-card-title truncate"></span><div class=gb-market-card-meta><span></span></div></div></div><div class=gb-market-card-foot>`),
  Zo = g(`<article class=gb-market-card><div class=gb-market-card-head><div class="flex flex-col gap-0.5 min-w-0"><span class="gb-market-card-title truncate"></span><span class="text-[11px] text-v2-text-text-faint"> · <!> chars</span></div></div><p class=gb-market-card-desc></p><div class=gb-market-card-foot><div class="flex items-center gap-1.5">`);
function Qo() {
  let e = _t(),
    t = h(() => {
      let t = e.list.find(e => `http` in e && e.http?.url);
      return t && `http` in t ? t : void 0;
    }),
    n = () => localManagementHeaders(t());
  return {
    connection: t,
    request: async (e, r) => {
      let i = t();
      if (!i?.http?.url) throw Error(`Local server unavailable.`);
      let a = await fetch(new URL(e, i.http.url), {
          ...r,
          headers: {
            ...n(),
            ...(r?.body ? {
              "content-type": `application/json`
            } : {}),
            ...(r?.headers ?? {})
          }
        }),
        o = await a.json().catch(() => null);
      if (!a.ok) throw Error(o?.error?.message ?? o?.error?.code ?? `HTTP ${a.status}`);
      return o;
    }
  };
}
var $o = e => {
    let [t, n] = o(e.logo || e.favicon),
      [r, i] = o(!1);
    return p(() => {
      n(e.logo || e.favicon), i(!1);
    }), (() => {
      var a = uo();
      return v(a, u(c, {
        get when() {
          return S(() => !!t())() && !r();
        },
        get fallback() {
          return (() => {
            var t = fo();
            return v(t, () => (e.name || `?`).slice(0, 2).toUpperCase()), t;
          })();
        },
        get children() {
          var r = lo();
          return r.addEventListener(`error`, () => {
            t() === e.logo && e.favicon && e.favicon !== e.logo ? n(e.favicon) : i(!0);
          }), m(n => {
            var i = t(),
              a = e.name;
            return i !== n.e && y(r, `src`, n.e = i), a !== n.t && y(r, `alt`, n.t = a), n;
          }, {
            e: void 0,
            t: void 0
          }), r;
        }
      })), a;
    })();
  },
  es = e => {
    let t = U(),
      r = W(),
      i = st(),
      [a, l] = o(!0),
      [d, f] = o(),
      [p, h] = o();
    n(() => {
      e.request(`/_larpcode/marketplace/apis/${encodeURIComponent(e.slug)}`).then(e => f(e.data)).catch(e => h(e instanceof Error ? e.message : String(e))).finally(() => l(!1));
    });
    let g = e => {
      e && (i.openLink ? i.openLink(e) : window.open(e, `_blank`, `noopener,noreferrer`));
    };
    return u(Tt, {
      size: `large`,
      containerClass: `!w-[min(700px,92vw)] !max-h-[85vh]`,
      get children() {
        return [u(xt, {
          get children() {
            return u(Ct, {
              get title() {
                return d()?.name ?? e.slug;
              },
              get description() {
                return d()?.benefitLabel ?? d()?.benefit_headline ?? d()?.category?.name ?? ``;
              }
            });
          }
        }), u(St, {
          class: `flex flex-col gap-3 overflow-y-auto px-4 pb-2`,
          get children() {
            return [u(c, {
              get when() {
                return a();
              },
              get children() {
                var e = po();
                return v(e, () => r.t(`gb.market.apis.loading`)), e;
              }
            }), u(c, {
              get when() {
                return p();
              },
              children: e => (() => {
                var t = ho();
                return v(t, e), t;
              })()
            }), u(c, {
              get when() {
                return d();
              },
              children: e => [(() => {
                var t = _o(),
                  n = t.firstChild;
                return v(t, u($o, {
                  get name() {
                    return e().name;
                  },
                  get logo() {
                    return e().logo;
                  }
                }), n), v(n, u(c, {
                  get when() {
                    return e().category?.name;
                  },
                  get children() {
                    return u(q, {
                      get children() {
                        return e().category.name;
                      }
                    });
                  }
                }), null), v(n, u(c, {
                  get when() {
                    return e().benefitLabel;
                  },
                  get children() {
                    var t = go();
                    return v(t, () => e().benefitLabel), m(() => y(t, `title`, e().benefitLabel)), t;
                  }
                }), null), v(n, u(c, {
                  get when() {
                    return e().difficulty;
                  },
                  get children() {
                    return u(q, {
                      get children() {
                        return e().difficulty;
                      }
                    });
                  }
                }), null), v(n, u(c, {
                  get when() {
                    return e().speed;
                  },
                  get children() {
                    return u(q, {
                      get children() {
                        return e().speed;
                      }
                    });
                  }
                }), null), t;
              })(), u(c, {
                get when() {
                  return e().description;
                },
                get children() {
                  var t = vo();
                  return v(t, () => e().description), t;
                }
              }), u(c, {
                get when() {
                  return (e().models?.length ?? 0) > 0;
                },
                get children() {
                  var t = yo(),
                    n = t.firstChild,
                    r = n.firstChild.nextSibling;
                  r.nextSibling;
                  var i = n.nextSibling;
                  return v(n, () => e().models.length, r), v(i, u(s, {
                    get each() {
                      return e().models;
                    },
                    children: e => (() => {
                      var t = bo();
                      return v(t, () => e.name || e.slug), t;
                    })()
                  })), t;
                }
              }), u(c, {
                get when() {
                  return e().tutorial;
                },
                children: e => (() => {
                  var t = So(),
                    n = t.firstChild,
                    r = n.firstChild,
                    i = n.nextSibling;
                  return v(r, () => e().title), v(n, u(c, {
                    get when() {
                      return e().summary;
                    },
                    get children() {
                      var t = xo();
                      return v(t, () => e().summary), t;
                    }
                  }), null), v(i, u(s, {
                    get each() {
                      return e().steps ?? [];
                    },
                    children: e => (() => {
                      var t = Co(),
                        n = t.firstChild,
                        r = n.nextSibling;
                      return v(n, () => e.title), v(r, () => e.body), v(t, u(c, {
                        get when() {
                          return e.link;
                        },
                        get children() {
                          return u(Bt, {
                            get href() {
                              return e.link;
                            },
                            class: `settings-link text-[11px]`,
                            get children() {
                              return e.link;
                            }
                          });
                        }
                      }), null), t;
                    })()
                  })), t;
                })()
              })]
            })];
          }
        }), u(wt, {
          get children() {
            return [u(c, {
              get when() {
                return d()?.benefitOfficialUrl || d()?.website;
              },
              get children() {
                return u(G, {
                  variant: `outline`,
                  onClick: () => g(d().benefitOfficialUrl || d().website),
                  get children() {
                    return [u(V, {
                      name: `globe`,
                      size: `small`
                    }), (() => {
                      var e = fo();
                      return v(e, () => r.t(`gb.market.apis.getKey`)), e;
                    })()];
                  }
                });
              }
            }), mo(), u(G, {
              variant: `ghost`,
              onClick: () => t.close(),
              get children() {
                return r.t(`gb.market.close`);
              }
            }), u(c, {
              get when() {
                return d();
              },
              children: n => u(G, {
                variant: `submit`,
                onClick: () => {
                  t.close(), e.onAddCustom(n());
                },
                get children() {
                  return r.t(`gb.market.apis.useApi`);
                }
              })
            })];
          }
        })];
      }
    });
  },
  ts = e => {
    let t = U(),
      r = W(),
      [i, a] = o(!0),
      [l, d] = o(``),
      [f, p] = o([]),
      [h, g] = o(),
      [_, y] = o(!1),
      [b, x] = o();
    n(() => {
      e.request(`/_larpcode/marketplace/jailbreaks/${encodeURIComponent(e.slug)}`).then(e => {
        d(e.data?.body ?? ``);
        let t = Array.isArray(e.data?.models) ? e.data.models : Array.isArray(e.data?.modelNames) ? e.data.modelNames : [];
        p(t), g(e.data?.author);
      }).catch(e => x(e instanceof Error ? e.message : String(e))).finally(() => a(!1));
    });
    let C = async n => {
      y(!0);
      try {
        await e.onInstall(e.slug, n), t.close();
      } finally {
        y(!1);
      }
    };
    return u(Tt, {
      size: `large`,
      containerClass: `!w-[min(780px,92vw)] !h-[min(640px,86vh)]`,
      get children() {
        return [u(xt, {
          get children() {
            return u(Ct, {
              get title() {
                return e.title;
              },
              get description() {
                return S(() => !!h())() ? `${h()} · ${l().length.toLocaleString()} chars` : `${l().length.toLocaleString()} chars`;
              }
            });
          }
        }), u(St, {
          class: `flex min-h-0 flex-col gap-2 px-4 pb-2`,
          get children() {
            return [u(c, {
              get when() {
                return f().length > 0;
              },
              get children() {
                var e = wo();
                return v(e, u(s, {
                  get each() {
                    return f();
                  },
                  children: e => (() => {
                    var t = bo();
                    return v(t, e), t;
                  })()
                })), e;
              }
            }), u(c, {
              get when() {
                return b();
              },
              children: e => (() => {
                var t = ho();
                return v(t, e), t;
              })()
            }), u(c, {
              get when() {
                return !i();
              },
              get fallback() {
                return (() => {
                  var e = Eo();
                  return v(e, () => r.t(`gb.market.jbs.loading`)), e;
                })();
              },
              get children() {
                var e = To();
                return m(() => e.value = l()), e;
              }
            })];
          }
        }), u(wt, {
          get children() {
            return [mo(), u(G, {
              variant: `ghost`,
              onClick: () => t.close(),
              get children() {
                return r.t(`gb.market.close`);
              }
            }), u(G, {
              variant: `outline`,
              get disabled() {
                return _() || i();
              },
              onClick: () => void C(!1),
              get children() {
                return r.t(`gb.market.jbs.install`);
              }
            }), u(G, {
              variant: `submit`,
              get disabled() {
                return _() || i();
              },
              onClick: () => void C(!0),
              get children() {
                return r.t(`gb.market.jbs.useNow`);
              }
            })];
          }
        })];
      }
    });
  },
  ns = e => {
    let t = U(),
      n = W(),
      [r, i] = o(e.initial?.title ?? ``),
      [a, s] = o((e.initial?.models ?? []).join(`, `)),
      [l, d] = o(e.initial?.body ?? ``),
      [f, p] = o(!1),
      [h, g] = o(!1),
      [_, b] = o(),
      x = async () => {
        if (!r().trim() || !l().trim()) {
          b(`Title and prompt body are required.`);
          return;
        }
        g(!0), b(void 0);
        try {
          await e.request(`/_larpcode/jb/install`, {
            method: `POST`,
            body: JSON.stringify({
              slug: e.initial?.slug,
              title: r().trim(),
              models: a().split(`,`).map(e => e.trim()).filter(Boolean),
              body: l(),
              activate: f()
            })
          }), A({
            variant: `success`,
            icon: `circle-check`,
            title: n.t(`gb.market.jbs.installed`),
            description: r().trim()
          }), e.onSaved(), t.close();
        } catch (e) {
          b(e instanceof Error ? e.message : String(e));
        } finally {
          g(!1);
        }
      };
    return u(Tt, {
      size: `large`,
      containerClass: `!w-[min(760px,92vw)] !h-[min(640px,86vh)]`,
      get children() {
        return [u(xt, {
          get children() {
            return u(Ct, {
              get title() {
                return n.t(`gb.market.newLocalJb`);
              },
              description: `/jb`
            });
          }
        }), u(St, {
          class: `flex min-h-0 flex-col gap-3 px-4 pb-2`,
          get children() {
            return [u(c, {
              get when() {
                return _();
              },
              children: e => (() => {
                var t = ho();
                return v(t, e), t;
              })()
            }), (() => {
              var e = Do(),
                t = e.firstChild,
                n = t.firstChild.nextSibling,
                o = t.nextSibling.firstChild.nextSibling;
              return n.$$input = e => i(e.currentTarget.value), o.$$input = e => s(e.currentTarget.value), m(() => n.value = r()), m(() => o.value = a()), e;
            })(), (() => {
              var e = Oo();
              return e.$$input = e => d(e.currentTarget.value), y(e, `spellcheck`, !1), m(() => e.value = l()), e;
            })(), (() => {
              var e = ko(),
                t = e.firstChild,
                r = t.nextSibling;
              return t.addEventListener(`change`, e => p(e.currentTarget.checked)), v(r, () => n.t(`gb.market.jbs.useNow`)), m(() => t.checked = f()), e;
            })()];
          }
        }), u(wt, {
          get children() {
            return [mo(), u(G, {
              variant: `ghost`,
              get disabled() {
                return h();
              },
              onClick: () => t.close(),
              get children() {
                return n.t(`gb.market.cancel`);
              }
            }), u(G, {
              variant: `submit`,
              get disabled() {
                return h();
              },
              onClick: () => void x(),
              get children() {
                return S(() => !!h())() ? `…` : n.t(`gb.market.jbs.install`);
              }
            })];
          }
        })];
      }
    });
  },
  rs = () => {
    let e = U(),
      t = W(),
      r = st(),
      i = Qo(),
      [a, d] = o(!1),
      [h, g] = o(``),
      [_, b] = o(``),
      [x, C] = o(!1),
      [T, E] = o(``),
      [D, O] = o(!1),
      [k, j] = o(),
      [M, N] = o(!1),
      [P, F] = o(`apis`),
      [I, ee] = o([]),
      [L, te] = o(``),
      [ne, re] = o(``),
      [R, ie] = o(1),
      [ae, oe] = o([]),
      [se, ce] = o(),
      [le, ue] = o(!1),
      [de, fe] = o(),
      [pe, me] = o(``),
      [he, ge] = o(``),
      [_e, ve] = o(`popular`),
      [ye, be] = o(1),
      [xe, z] = o([]),
      [Se, Ce] = o(),
      [we, B] = o(!1),
      [Te, Ee] = o(),
      [De, Oe] = o(),
      [ke, Ae] = o([]),
      [je, Me] = o(`auto`),
      [Ne, Pe] = o(!1),
      Fe = e => {
        e && (r.openLink ? r.openLink(e) : window.open(e, `_blank`, `noopener,noreferrer`));
      },
      Ie = async () => {
        if (_()) try {
          await navigator.clipboard.writeText(_()), C(!0), setTimeout(() => C(!1), 1600);
        } catch {}
      },
      Le = async () => {
        try {
          let e = await i.request(`/_larpcode/marketplace/status`);
          d(e.configured), g(e.keyPreview), b(e.jbDir), e.configured && (Re(), ze(1)), Be(1), !e.configured && F(`jailbreaks`), Ve();
        } catch {}
      },
      Re = async () => {
        try {
          let e = await i.request(`/_larpcode/marketplace/categories`);
          ee(Array.isArray(e.data) ? e.data : []);
        } catch {}
      },
      ze = async (e = R()) => {
        if (a()) {
          ue(!0), fe(void 0);
          try {
            let t = new URLSearchParams({
              page: String(e),
              perPage: `12`
            });
            ne().trim() && t.set(`q`, ne().trim()), L() && t.set(`category`, L());
            let n = await i.request(`/_larpcode/marketplace/apis?${t.toString()}`);
            oe(Array.isArray(n.data) ? n.data : []), ce(n.pagination);
          } catch (e) {
            fe(e instanceof Error ? e.message : String(e));
          } finally {
            ue(!1);
          }
        }
      },
      Be = async (e = ye()) => {
          B(!0), Ee(void 0);
          try {
            let t = new URLSearchParams({
              page: String(e),
              perPage: `12`,
              sort: _e()
            });
            pe().trim() && t.set(`q`, pe().trim()), he().trim() && t.set(`model`, he().trim());
            let n = await i.request(`/_larpcode/marketplace/jailbreaks?${t.toString()}`);
            z(Array.isArray(n.data) ? n.data : []), Ce(n.pagination);
          } catch (e) {
            Ee(e instanceof Error ? e.message : String(e));
          } finally {
            B(!1);
          }
      },
      Ve = async () => {
        Pe(!0);
        try {
          let e = await i.request(`/_larpcode/jb`);
          b(e.jbDir), Me(e.selection), Ae(Array.isArray(e.items) ? e.items : []);
        } catch {} finally {
          Pe(!1);
        }
      };
    n(() => void Le()), p(() => {
      i.connection() && Le();
    });
    let H = async e => {
        O(!0), j(void 0);
        try {
          let t = await i.request(`/_larpcode/marketplace/key`, {
            method: `POST`,
            body: JSON.stringify({
              apiKey: e.trim()
            })
          });
          d(t.configured), g(t.keyPreview), b(t.jbDir), E(``), N(!1), window.dispatchEvent(new CustomEvent(`gambiarracode:jb-updated`)), t.configured && (Re(), ze(1)), Be(1);
        } catch (e) {
          j(e instanceof Error ? e.message : String(e));
        } finally {
          O(!1);
        }
      },
      He = async (e, n = !1) => {
        Oe(e);
        try {
          await i.request(`/_larpcode/jb/install`, {
            method: `POST`,
            body: JSON.stringify({
              slug: e,
              activate: n
            })
          }), A({
            variant: `success`,
            icon: `circle-check`,
            title: t.t(`gb.market.jbs.installed`),
            description: e
          }), await Promise.all([Ve(), Be(ye())]), window.dispatchEvent(new CustomEvent(`gambiarracode:jb-updated`));
        } catch (e) {
          A({
            variant: `error`,
            title: `Install failed`,
            description: e instanceof Error ? e.message : String(e)
          });
        } finally {
          Oe(void 0);
        }
      },
      Ue = async (e, n) => {
        try {
          await i.request(`/_larpcode/jb/remove`, {
            method: `POST`,
            body: JSON.stringify({
              slug: e
            })
          }), A({
            title: t.t(`gb.market.remove`),
            description: n
          }), await Promise.all([Ve(), Be(ye())]), window.dispatchEvent(new CustomEvent(`gambiarracode:jb-updated`));
        } catch (e) {
          A({
            variant: `error`,
            title: `Remove failed`,
            description: e instanceof Error ? e.message : String(e)
          });
        }
      },
      We = async (e, t) => {
        try {
          await i.request(`/_larpcode/abliterated/content`, {
            method: `POST`,
            body: JSON.stringify({
              profile: e
            })
          }), await i.request(`/_larpcode/abliterated?enabled=1`, {
            method: `POST`
          }), Me(e), window.dispatchEvent(new CustomEvent(`gambiarracode:jb-updated`)), A({
            variant: `success`,
            icon: `circle-check`,
            title: `Auto JB`,
            description: t
          });
        } catch (e) {
          A({
            variant: `error`,
            title: `Activation failed`,
            description: e instanceof Error ? e.message : String(e)
          });
        }
      },
      Ge = t => {
        let n = t.website ? `${t.website.replace(/\/+$/, ``)}/v1` : ``;
        e.show(() => u(sa, {
          baseUrlHint: `base url errada, coloque a certa que o site fornece`,
          get initial() {
            return {
              id: t.slug,
              name: t.name,
              baseURL: n,
              models: (t.models ?? []).map(e => ({
                id: e,
                name: e,
                tools: !0
              }))
            };
          }
        }));
      },
      Ke = async t => {
        try {
          let n = await i.request(`/_larpcode/jb/${encodeURIComponent(t)}`);
          e.show(() => u(ns, {
            get initial() {
              return n.item;
            },
            get request() {
              return i.request;
            },
            onSaved: () => {
              Ve(), window.dispatchEvent(new CustomEvent(`gambiarracode:jb-updated`));
            }
          }));
        } catch {}
      };
    return [(() => {
      var e = Ao(),
        n = e.firstChild.firstChild,
        r = n.firstChild,
        i = r.nextSibling,
        o = n.nextSibling;
      return v(r, () => t.t(`gb.market.title`)), v(i, () => t.t(`gb.market.subtitle`)), v(o, u(c, {
        get when() {
          return a();
        },
        get children() {
          return [u(q, {
            get children() {
              return h();
            }
          }), u(G, {
            size: `normal`,
            variant: `ghost-muted`,
            onClick: () => N(!M()),
            get children() {
              return t.t(`gb.market.changeKey`);
            }
          })];
        }
      })), e;
    })(), (() => {
      var n = zo(),
        r = n.firstChild,
        o = r.firstChild,
        d = o.firstChild,
        p = d.firstChild,
        h = d.nextSibling,
        g = h.firstChild,
        b = h.nextSibling,
        C = b.firstChild,
        O = o.nextSibling;
      return v(n, u(c, {
        get when() {
          return M();
        },
        get children() {
          return [(() => {
            var e = jo(),
              label = e.firstChild,
              title = label.firstChild,
              n = title.nextSibling;
            return v(title, () => t.t(`gb.market.unlock.label`)), n.$$keydown = e => {
              e.key === `Enter` && T().trim() && H(T());
            }, n.$$input = e => E(e.currentTarget.value), v(e, u(G, {
              size: `normal`,
              variant: `submit`,
              get disabled() {
                return D() || !T().trim();
              },
              onClick: () => void H(T()),
              get children() {
                return S(() => !!D())() ? t.t(`gb.market.validating`) : t.t(`gb.market.saveKey`);
              }
            }), null), v(e, u(G, {
              size: `normal`,
              variant: `ghost-muted`,
              get disabled() {
                return D();
              },
              onClick: () => void H(``),
              get children() {
                return t.t(`gb.market.removeKey`);
              }
            }), null), m(() => y(n, `placeholder`, t.t(`gb.market.unlock.placeholder`))), m(() => n.value = T()), e;
          })(), u(c, {
            get when() {
              return k();
            },
            children: e => (() => {
              var t = Bo();
              return v(t, e), t;
            })()
          })];
        }
      }), r), d.$$click = () => F(`apis`), v(d, u(V, {
        name: `providers`,
        size: `small`
      }), p), v(p, () => t.t(`gb.market.tab.apis`)), h.$$click = () => F(`jailbreaks`), v(h, u(V, {
        name: `grid-plus`,
        size: `small`
      }), g), v(g, () => t.t(`gb.market.tab.jailbreaks`)), b.$$click = () => {
        F(`installed`), Ve();
      }, v(b, u(V, {
        name: `folder`,
        size: `small`
      }), C), v(C, () => t.t(`gb.market.tab.installed`)), v(b, u(q, {
        get children() {
          return String(ke().length);
        }
      }), null), v(O, u(c, {
        get when() {
          return _();
        },
        get children() {
          return u(G, {
            size: `normal`,
            variant: `ghost-muted`,
            get title() {
              return _();
            },
            onClick: () => void Ie(),
            get children() {
              return [u(V, {
                name: `folder`,
                size: `small`
              }), (() => {
                var e = fo();
                return v(e, (() => {
                  var e = S(() => !!x());
                  return () => e() ? t.t(`gb.market.jbs.copiedPath`) : t.t(`gb.market.jbs.copyPath`);
                })()), e;
              })()];
            }
          });
        }
      }), null), v(O, u(G, {
        size: `normal`,
        variant: `neutral`,
        icon: `plus`,
        onClick: () => e.show(() => u(ns, {
          get request() {
            return i.request;
          },
          onSaved: () => {
            Ve(), window.dispatchEvent(new CustomEvent(`gambiarracode:jb-updated`));
          }
        })),
        get children() {
          return t.t(`gb.market.newLocalJb`);
        }
      }), null), v(n, u(c, {
        get when() {
          return a() || P() !== `apis`;
        },
        get fallback() {
          return (() => {
            var e = Vo(),
              n = e.firstChild,
              r = n.firstChild,
              i = r.nextSibling.firstChild,
              a = i.nextSibling,
              o = n.nextSibling,
              s = o.firstChild,
              l = s.nextSibling,
              d = o.nextSibling;
            return y(r, `src`, w), v(i, () => t.t(`gb.market.unlock.title`)), v(a, () => t.t(`gb.market.unlock.desc`)), v(e, u(c, {
              get when() {
                return k();
              },
              children: e => (() => {
                var t = ho();
                return v(t, e), t;
              })()
            }), o), v(s, () => t.t(`gb.market.unlock.label`)), l.$$keydown = e => {
              e.key === `Enter` && T().trim() && H(T());
            }, l.$$input = e => E(e.currentTarget.value), y(l, `spellcheck`, !1), v(d, u(Bt, {
              href: `https://gambiarraapi.cloud`,
              class: `settings-link text-[12px]`,
              get children() {
                return t.t(`gb.market.unlock.getKey`);
              }
            }), null), v(d, u(G, {
              size: `normal`,
              variant: `submit`,
              get disabled() {
                return D() || !T().trim();
              },
              onClick: () => void H(T()),
              get children() {
                return S(() => !!D())() ? t.t(`gb.market.validating`) : t.t(`gb.market.unlock.button`);
              }
            }), null), m(() => y(l, `placeholder`, t.t(`gb.market.unlock.placeholder`))), m(() => l.value = T()), e;
          })();
        },
        get children() {
          return u(l, {
            get children() {
              return [u(f, {
                get when() {
                  return P() === `apis`;
                },
                get children() {
                  var n = Fo(),
                    r = n.firstChild,
                    a = r.firstChild,
                    o = a.firstChild;
                  return v(a, u(V, {
                    name: `magnifying-glass`,
                    size: `small`,
                    class: `gb-market-input-icon`
                  }), o), o.$$keydown = e => {
                    e.key === `Enter` && (ie(1), ze(1));
                  }, o.$$input = e => re(e.currentTarget.value), v(r, u(G, {
                    size: `normal`,
                    variant: `outline`,
                    get disabled() {
                      return le();
                    },
                    onClick: () => {
                      ie(1), ze(1);
                    },
                    get children() {
                      return t.t(`gb.market.search`);
                    }
                  }), null), v(n, u(c, {
                    get when() {
                      return I().length > 0;
                    },
                    get children() {
                      var e = Mo(),
                        n = e.firstChild;
                      return n.$$click = () => {
                        te(``), ie(1), ze(1);
                      }, v(n, () => t.t(`gb.market.apis.allCategories`)), v(e, u(s, {
                        get each() {
                          return I();
                        },
                        children: e => (() => {
                          var t = Ho();
                          return t.$$click = () => {
                            te(e.slug), ie(1), ze(1);
                          }, v(t, () => e.name), m(() => y(t, `aria-pressed`, L() === e.slug)), t;
                        })()
                      }), null), m(() => y(n, `aria-pressed`, L() === ``)), e;
                    }
                  }), null), v(n, u(c, {
                    get when() {
                      return de();
                    },
                    children: e => (() => {
                      var t = ho();
                      return v(t, e), t;
                    })()
                  }), null), v(n, u(c, {
                    get when() {
                      return !le();
                    },
                    get fallback() {
                      return (() => {
                        var e = Eo();
                        return v(e, () => t.t(`gb.market.apis.loading`)), e;
                      })();
                    },
                    get children() {
                      return u(c, {
                        get when() {
                          return ae().length > 0;
                        },
                        get fallback() {
                          return (() => {
                            var e = Eo();
                            return v(e, () => t.t(`gb.market.apis.empty`)), e;
                          })();
                        },
                        get children() {
                          var n = No();
                          return v(n, u(s, {
                            get each() {
                              return ae();
                            },
                            children: n => (() => {
                              var r = Ko(),
                                a = r.firstChild,
                                o = a.firstChild,
                                l = o.firstChild,
                                d = l.firstChild,
                                f = d.nextSibling,
                                p = a.nextSibling,
                                h = p.firstChild;
                              return v(o, u($o, {
                                get name() {
                                  return n.name;
                                },
                                get logo() {
                                  return n.logo;
                                },
                                get favicon() {
                                  return n.favicon;
                                }
                              }), l), v(d, () => n.name), v(f, u(c, {
                                get when() {
                                  return n.category;
                                },
                                get children() {
                                  var e = fo();
                                  return v(e, () => n.category), e;
                                }
                              }), null), v(f, u(c, {
                                get when() {
                                  return n.speed;
                                },
                                get children() {
                                  var e = Uo();
                                  return e.firstChild, v(e, () => n.speed, null), e;
                                }
                              }), null), v(f, u(c, {
                                get when() {
                                  return n.difficulty;
                                },
                                get children() {
                                  var e = Uo();
                                  return e.firstChild, v(e, () => n.difficulty, null), e;
                                }
                              }), null), v(a, u(c, {
                                get when() {
                                  return n.benefitLabel;
                                },
                                get children() {
                                  var e = go();
                                  return v(e, () => n.benefitLabel), m(() => y(e, `title`, n.benefitLabel)), e;
                                }
                              }), null), v(r, u(c, {
                                get when() {
                                  return n.description;
                                },
                                get children() {
                                  var e = Wo();
                                  return v(e, () => n.description), e;
                                }
                              }), p), v(r, u(c, {
                                get when() {
                                  return (n.models?.length ?? 0) > 0;
                                },
                                get children() {
                                  var e = wo();
                                  return v(e, u(s, {
                                    get each() {
                                      return n.models.slice(0, 5);
                                    },
                                    children: e => (() => {
                                      var t = bo();
                                      return v(t, e), t;
                                    })()
                                  }), null), v(e, u(c, {
                                    get when() {
                                      return n.models.length > 5;
                                    },
                                    get children() {
                                      var e = Go();
                                      return e.firstChild, v(e, () => n.models.length - 5, null), e;
                                    }
                                  }), null), e;
                                }
                              }), p), v(h, u(c, {
                                get when() {
                                  return n.benefitOfficialUrl || n.website;
                                },
                                get children() {
                                  return u(G, {
                                    size: `normal`,
                                    variant: `outline`,
                                    onClick: () => Fe(n.benefitOfficialUrl || n.website),
                                    get children() {
                                      return [u(V, {
                                        name: `globe`,
                                        size: `small`
                                      }), (() => {
                                        var e = fo();
                                        return v(e, () => t.t(`gb.market.apis.getKey`)), e;
                                      })()];
                                    }
                                  });
                                }
                              }), null), v(h, u(G, {
                                size: `normal`,
                                variant: `ghost-muted`,
                                onClick: () => e.show(() => u(es, {
                                  get slug() {
                                    return n.slug;
                                  },
                                  get request() {
                                    return i.request;
                                  },
                                  onAddCustom: e => Ge({
                                    slug: e.slug,
                                    name: e.name,
                                    website: e.website,
                                    models: e.models?.map(e => e.slug || e.name) ?? n.models
                                  })
                                })),
                                get children() {
                                  return t.t(`gb.market.apis.tutorial`);
                                }
                              }), null), v(p, u(G, {
                                size: `normal`,
                                variant: `neutral`,
                                icon: `plus`,
                                onClick: () => Ge(n),
                                get children() {
                                  return t.t(`gb.market.apis.useApi`);
                                }
                              }), null), r;
                            })()
                          })), n;
                        }
                      });
                    }
                  }), null), v(n, u(c, {
                    get when() {
                      return S(() => !!se())() && se().totalPages > 1;
                    },
                    get children() {
                      var e = Po(),
                        n = e.firstChild,
                        r = n.firstChild,
                        i = r.nextSibling,
                        a = i.nextSibling.nextSibling;
                      a.nextSibling;
                      var o = n.nextSibling;
                      return v(n, () => se().page, r), v(n, () => se().totalPages, i), v(n, () => se().total, a), v(o, u(G, {
                        size: `normal`,
                        variant: `outline`,
                        get disabled() {
                          return R() <= 1 || le();
                        },
                        onClick: () => {
                          let e = Math.max(1, R() - 1);
                          ie(e), ze(e);
                        },
                        get children() {
                          return t.t(`gb.market.prev`);
                        }
                      }), null), v(o, u(G, {
                        size: `normal`,
                        variant: `outline`,
                        get disabled() {
                          return R() >= se().totalPages || le();
                        },
                        onClick: () => {
                          let e = R() + 1;
                          ie(e), ze(e);
                        },
                        get children() {
                          return t.t(`gb.market.next`);
                        }
                      }), null), e;
                    }
                  }), null), m(() => y(o, `placeholder`, t.t(`gb.market.apis.search`))), m(() => o.value = ne()), n;
                }
              }), u(f, {
                get when() {
                  return P() === `jailbreaks`;
                },
                get children() {
                  var n = Io(),
                    r = n.firstChild,
                    a = r.firstChild,
                    o = a.firstChild,
                    l = a.nextSibling,
                    d = l.firstChild,
                    f = l.nextSibling;
                  return v(a, u(V, {
                    name: `magnifying-glass`,
                    size: `small`,
                    class: `gb-market-input-icon`
                  }), o), o.$$keydown = e => {
                    e.key === `Enter` && (be(1), Be(1));
                  }, o.$$input = e => me(e.currentTarget.value), v(l, u(V, {
                    name: `models`,
                    size: `small`,
                    class: `gb-market-input-icon`
                  }), d), d.$$keydown = e => {
                    e.key === `Enter` && (be(1), Be(1));
                  }, d.$$input = e => ge(e.currentTarget.value), v(f, () => [`popular`, `rating`, `recent`].map(e => (() => {
                    var n = qo();
                    return n.$$click = () => {
                      ve(e), be(1), Be(1);
                    }, v(n, () => t.t(`gb.market.jbs.sort.${e}`)), m(() => y(n, `aria-pressed`, _e() === e)), n;
                  })())), v(r, u(G, {
                    size: `normal`,
                    variant: `outline`,
                    get disabled() {
                      return we();
                    },
                    onClick: () => {
                      be(1), Be(1);
                    },
                    get children() {
                      return t.t(`gb.market.search`);
                    }
                  }), null), v(n, u(c, {
                    get when() {
                      return Te();
                    },
                    children: e => (() => {
                      var t = ho();
                      return v(t, e), t;
                    })()
                  }), null), v(n, u(c, {
                    get when() {
                      return !we();
                    },
                    get fallback() {
                      return (() => {
                        var e = Eo();
                        return v(e, () => t.t(`gb.market.jbs.loading`)), e;
                      })();
                    },
                    get children() {
                      return u(c, {
                        get when() {
                          return xe().length > 0;
                        },
                        get fallback() {
                          return (() => {
                            var e = Eo();
                            return v(e, () => t.t(`gb.market.jbs.empty`)), e;
                          })();
                        },
                        get children() {
                          var n = No();
                          return v(n, u(s, {
                            get each() {
                              return xe();
                            },
                            children: n => {
                              let r = () => n.models ?? n.modelNames ?? [],
                                a = () => n.installed === !0 || ke().some(e => e.slug === n.slug),
                                o = () => n.rating ?? n.ratingAverage;
                              return (() => {
                                var l = Xo(),
                                  d = l.firstChild,
                                  f = d.firstChild.firstChild,
                                  p = f.nextSibling,
                                  m = p.firstChild,
                                  h = d.nextSibling;
                                return v(f, () => n.title), v(m, () => n.author || `community`), v(p, u(c, {
                                  get when() {
                                    return typeof o() == `number`;
                                  },
                                  get children() {
                                    var e = Jo();
                                    return e.firstChild, v(e, () => o().toFixed(1), null), e;
                                  }
                                }), null), v(p, u(c, {
                                  get when() {
                                    return (n.views ?? 0) > 0;
                                  },
                                  get children() {
                                    var e = Yo(),
                                      t = e.firstChild.nextSibling;
                                    return t.nextSibling, v(e, () => n.views, t), e;
                                  }
                                }), null), v(d, u(c, {
                                  get when() {
                                    return a();
                                  },
                                  get children() {
                                    return u(q, {
                                      get children() {
                                        return t.t(`gb.market.jbs.installed`);
                                      }
                                    });
                                  }
                                }), null), v(l, u(c, {
                                  get when() {
                                    return n.excerpt;
                                  },
                                  get children() {
                                    var e = Wo();
                                    return v(e, () => n.excerpt), e;
                                  }
                                }), h), v(l, u(c, {
                                  get when() {
                                    return r().length > 0;
                                  },
                                  get children() {
                                    var e = wo();
                                    return v(e, u(s, {
                                      get each() {
                                        return r().slice(0, 5);
                                      },
                                      children: e => (() => {
                                        var t = bo();
                                        return v(t, e), t;
                                      })()
                                    }), null), v(e, u(c, {
                                      get when() {
                                        return r().length > 5;
                                      },
                                      get children() {
                                        var e = Go();
                                        return e.firstChild, v(e, () => r().length - 5, null), e;
                                      }
                                    }), null), e;
                                  }
                                }), h), v(h, u(G, {
                                  size: `normal`,
                                  variant: `ghost-muted`,
                                  onClick: () => e.show(() => u(ts, {
                                    get slug() {
                                      return n.slug;
                                    },
                                    get title() {
                                      return n.title;
                                    },
                                    get installed() {
                                      return a();
                                    },
                                    get request() {
                                      return i.request;
                                    },
                                    onInstall: He
                                  })),
                                  get children() {
                                    return t.t(`gb.market.jbs.preview`);
                                  }
                                }), null), v(h, u(c, {
                                  get when() {
                                    return a();
                                  },
                                  get fallback() {
                                    return u(G, {
                                      size: `normal`,
                                      variant: `neutral`,
                                      get disabled() {
                                        return De() === n.slug;
                                      },
                                      onClick: () => void He(n.slug, !1),
                                      get children() {
                                        return S(() => De() === n.slug)() ? t.t(`gb.market.jbs.installing`) : t.t(`gb.market.jbs.install`);
                                      }
                                    });
                                  },
                                  get children() {
                                    return u(G, {
                                      size: `normal`,
                                      variant: `outline`,
                                      onClick: () => void We(`jb:${n.slug}`, n.title),
                                      get children() {
                                        return t.t(`gb.market.jbs.useNow`);
                                      }
                                    });
                                  }
                                }), null), l;
                              })();
                            }
                          })), n;
                        }
                      });
                    }
                  }), null), v(n, u(c, {
                    get when() {
                      return S(() => !!Se())() && Se().totalPages > 1;
                    },
                    get children() {
                      var e = Po(),
                        n = e.firstChild,
                        r = n.firstChild,
                        i = r.nextSibling,
                        a = i.nextSibling.nextSibling;
                      a.nextSibling;
                      var o = n.nextSibling;
                      return v(n, () => Se().page, r), v(n, () => Se().totalPages, i), v(n, () => Se().total, a), v(o, u(G, {
                        size: `normal`,
                        variant: `outline`,
                        get disabled() {
                          return ye() <= 1 || we();
                        },
                        onClick: () => {
                          let e = Math.max(1, ye() - 1);
                          be(e), Be(e);
                        },
                        get children() {
                          return t.t(`gb.market.prev`);
                        }
                      }), null), v(o, u(G, {
                        size: `normal`,
                        variant: `outline`,
                        get disabled() {
                          return ye() >= Se().totalPages || we();
                        },
                        onClick: () => {
                          let e = ye() + 1;
                          be(e), Be(e);
                        },
                        get children() {
                          return t.t(`gb.market.next`);
                        }
                      }), null), e;
                    }
                  }), null), m(e => {
                    var n = t.t(`gb.market.jbs.search`),
                      r = t.t(`gb.market.jbs.modelFilter`);
                    return n !== e.e && y(o, `placeholder`, e.e = n), r !== e.t && y(d, `placeholder`, e.t = r), e;
                  }, {
                    e: void 0,
                    t: void 0
                  }), m(() => o.value = pe()), m(() => d.value = he()), n;
                }
              }), u(f, {
                get when() {
                  return P() === `installed`;
                },
                get children() {
                  var e = Ro();
                  return v(e, u(c, {
                    get when() {
                      return je() !== `auto`;
                    },
                    get children() {
                      var e = Lo();
                      return v(e, u(G, {
                        size: `normal`,
                        variant: `outline`,
                        onClick: () => void We(`auto`, `Auto`),
                        get children() {
                          return t.t(`gb.market.jbs.backToAuto`);
                        }
                      })), e;
                    }
                  }), null), v(e, u(c, {
                    get when() {
                      return !Ne();
                    },
                    get fallback() {
                      return (() => {
                        var e = Eo();
                        return v(e, () => t.t(`gb.market.jbs.loading`)), e;
                      })();
                    },
                    get children() {
                      return u(c, {
                        get when() {
                          return ke().length > 0;
                        },
                        get fallback() {
                          return (() => {
                            var e = Eo();
                            return v(e, () => t.t(`gb.market.jbs.emptyInstalled`)), e;
                          })();
                        },
                        get children() {
                          var e = No();
                          return v(e, u(s, {
                            get each() {
                              return ke();
                            },
                            children: e => {
                              let n = () => je() === `jb:${e.slug}`;
                              return (() => {
                                var r = Zo(),
                                  i = r.firstChild,
                                  a = i.firstChild.firstChild,
                                  o = a.nextSibling,
                                  l = o.firstChild,
                                  d = l.nextSibling;
                                d.nextSibling;
                                var f = i.nextSibling,
                                  p = f.nextSibling,
                                  m = p.firstChild;
                                return v(a, () => e.title), v(o, () => e.source === `marketplace` ? `Marketplace` : `Local`, l), v(o, () => e.length.toLocaleString(), d), v(i, u(c, {
                                  get when() {
                                    return n();
                                  },
                                  get children() {
                                    return u(q, {
                                      get children() {
                                        return t.t(`gb.market.jbs.active`);
                                      }
                                    });
                                  }
                                }), null), v(f, () => e.excerpt), v(r, u(c, {
                                  get when() {
                                    return e.models.length > 0;
                                  },
                                  get children() {
                                    var t = wo();
                                    return v(t, u(s, {
                                      get each() {
                                        return e.models;
                                      },
                                      children: e => (() => {
                                        var t = bo();
                                        return v(t, e), t;
                                      })()
                                    })), t;
                                  }
                                }), p), v(m, u(G, {
                                  size: `normal`,
                                  variant: `ghost-muted`,
                                  onClick: () => void Ke(e.slug),
                                  get children() {
                                    return t.t(`gb.market.edit`);
                                  }
                                }), null), v(m, u(G, {
                                  size: `normal`,
                                  variant: `ghost-muted`,
                                  onClick: () => void Ue(e.slug, e.title),
                                  get children() {
                                    return t.t(`gb.market.remove`);
                                  }
                                }), null), v(p, u(G, {
                                  size: `normal`,
                                  get variant() {
                                    return n() ? `outline` : `neutral`;
                                  },
                                  onClick: () => void We(`jb:${e.slug}`, e.title),
                                  get children() {
                                    return S(() => !!n())() ? t.t(`gb.market.jbs.selected`) : t.t(`gb.market.jbs.useNow`);
                                  }
                                }), null), r;
                              })();
                            }
                          })), e;
                        }
                      });
                    }
                  }), null), e;
                }
              })];
            }
          });
        }
      }), null), m(e => {
        var t = P() === `apis`,
          n = P() === `jailbreaks`,
          r = P() === `installed`;
        return t !== e.e && y(d, `aria-selected`, e.e = t), n !== e.t && y(h, `aria-selected`, e.t = n), r !== e.a && y(b, `aria-selected`, e.a = r), e;
      }, {
        e: void 0,
        t: void 0,
        a: void 0
      }), n;
    })()];
  };
b([`input`, `keydown`, `click`]);
var is = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=text placeholder="Pollinations Pro / OpenAI Images / Together"class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  as = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=url placeholder=https://gen.pollinations.ai/v1 class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  os = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=password placeholder=sk-... class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  ss = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><textarea rows=4 class="w-full rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base p-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  cs = g(`<div class=flex-1>`),
  ls = g(`<div class="rounded-[6px] border border-v2-border-border-muted bg-v2-state-bg-danger/10 px-3 py-2 text-[12px] text-v2-state-fg-danger">`),
  us = g(`<div class=settings-tab-header><div class=settings-tab-header-row><div class="flex min-w-0 flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted">`),
  ds = g(`<div class="settings-tab-body settings-tab-body--sectioned"><div class=settings-section><h3 class=settings-section-title></h3></div><div class=settings-section><div class="flex items-center justify-between gap-2"><h3 class=settings-section-title>`),
  fs = g(`<div class=settings-provider-row><div class="settings-provider-lead min-w-0"><div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-layer-02 text-v2-text-text-muted"></div><div class="settings-provider-copy min-w-0"><div class=settings-provider-main><span class=settings-provider-name></span></div><p class="settings-provider-description font-mono text-[11px]">`),
  ps = g(`<div class=settings-provider-empty>`),
  ms = g(`<div class=settings-provider-row><div class="settings-provider-lead min-w-0"><div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-layer-02 text-v2-text-text-muted"></div><div class="settings-provider-copy min-w-0"><div class=settings-provider-main><span class="settings-provider-name truncate"></span></div><p class="settings-provider-description truncate font-mono text-[11px]"></p></div></div><div class="flex shrink-0 items-center gap-1.5">`),
  hs = e => {
    let t = U(),
      n = W(),
      [r, i] = o(e.initial?.name ?? ``),
      [a, s] = o(e.initial?.baseURL ?? ``),
      [l, d] = o(e.initial?.apiKey ?? ``),
      [f, p] = o((e.initial?.models ?? [`flux`, `gpt-image-1`]).join(`
`)),
      [h, g] = o(!1),
      [_, b] = o(),
      x = async () => {
        if (!r().trim() || !a().trim()) {
          b(`Name and Base URL are required.`);
          return;
        }
        g(!0), b(void 0);
        try {
          let i = await fetch(new URL(`/_larpcode/images/providers`, e.url), {
              method: `POST`,
              headers: {
                ...e.headers,
                "content-type": `application/json`
              },
              body: JSON.stringify({
                id: e.initial?.id,
                name: r().trim(),
                baseURL: a().trim(),
                apiKey: l().trim(),
                models: f().split(/[\n,]+/).map(e => e.trim()).filter(Boolean)
              })
            }),
            o = await i.json().catch(() => null);
          if (!i.ok || !o?.ok) throw Error(o?.error?.message ?? `HTTP ${i.status}`);
          A({
            variant: `success`,
            icon: `circle-check`,
            title: n.t(`gb.image.title`),
            description: r().trim()
          }), e.onSaved(), t.close();
        } catch (e) {
          b(e instanceof Error ? e.message : String(e));
        } finally {
          g(!1);
        }
      };
    return u(Tt, {
      size: `large`,
      containerClass: `!w-[min(560px,92vw)]`,
      get children() {
        return [u(xt, {
          get children() {
            return u(Ct, {
              get title() {
                return n.t(`gb.image.addProvider`);
              },
              description: `OpenAI-compatible /images/generations`
            });
          }
        }), u(St, {
          class: `flex flex-col gap-3 px-4 pb-2`,
          get children() {
            return [u(c, {
              get when() {
                return _();
              },
              children: e => (() => {
                var t = ls();
                return v(t, e), t;
              })()
            }), (() => {
              var e = is(),
                t = e.firstChild,
                a = t.nextSibling;
              return v(t, () => n.t(`gb.providers.name`)), a.$$input = e => i(e.currentTarget.value), m(() => a.value = r()), e;
            })(), (() => {
              var e = as(),
                t = e.firstChild,
                r = t.nextSibling;
              return v(t, () => n.t(`gb.providers.baseUrl`)), r.$$input = e => s(e.currentTarget.value), y(r, `spellcheck`, !1), m(() => r.value = a()), e;
            })(), (() => {
              var e = os(),
                t = e.firstChild,
                r = t.nextSibling;
              return v(t, () => n.t(`gb.providers.apiKey`)), r.$$input = e => d(e.currentTarget.value), y(r, `spellcheck`, !1), m(() => r.value = l()), e;
            })(), (() => {
              var e = ss(),
                t = e.firstChild,
                r = t.nextSibling;
              return v(t, () => n.t(`gb.providers.models`)), r.$$input = e => p(e.currentTarget.value), y(r, `spellcheck`, !1), m(() => r.value = f()), e;
            })()];
          }
        }), u(wt, {
          get children() {
            return [cs(), u(G, {
              variant: `ghost`,
              get disabled() {
                return h();
              },
              onClick: () => t.close(),
              get children() {
                return n.t(`gb.market.cancel`);
              }
            }), u(G, {
              variant: `submit`,
              get disabled() {
                return h();
              },
              onClick: () => void x(),
              get children() {
                return S(() => !!h())() ? n.t(`gb.providers.saving`) : n.t(`gb.providers.save`);
              }
            })];
          }
        })];
      }
    });
  },
  gs = () => {
    let e = W(),
      t = N(),
      r = U(),
      i = _t(),
      [a, l] = o([]),
      d = h(() => {
        let e = i.list.find(e => `http` in e && e.http?.url);
        return e && `http` in e ? e : void 0;
      }),
      f = () => localManagementHeaders(d()),
      m = async () => {
        let e = d();
        if (e?.http?.url) try {
          let t = await fetch(new URL(`/_larpcode/images/config`, e.http.url), {
            headers: f()
          });
          if (!t.ok) return;
          let n = await t.json();
          n.ok && Array.isArray(n.providers) && l(n.providers);
        } catch {}
      };
    n(() => void m()), p(() => {
      d() && m();
    });
    let g = e => {
        let t = d();
        t?.http?.url && r.show(() => u(hs, {
          initial: e,
          get url() {
            return t.http.url;
          },
          get headers() {
            return f();
          },
          onSaved: () => void m()
        }));
      },
      _ = async e => {
        let t = d();
        t?.http?.url && (await fetch(new URL(`/_larpcode/images/providers/remove`, t.http.url), {
          method: `POST`,
          headers: {
            ...f(),
            "content-type": `application/json`
          },
          body: JSON.stringify({
            id: e
          })
        }), m());
      },
      y = h(() => a().filter(e => e.builtin)),
      b = h(() => a().filter(e => !e.builtin));
    return [(() => {
      var n = us(),
        r = n.firstChild,
        i = r.firstChild.firstChild,
        a = i.nextSibling;
      return v(i, () => e.t(`gb.image.configTitle`)), v(a, () => e.t(`gb.image.configDesc`)), v(r, u(G, {
        size: `normal`,
        variant: `submit`,
        icon: `photo`,
        onClick: () => t(`/image`),
        get children() {
          return e.t(`gb.image.openStudio`);
        }
      }), null), n;
    })(), (() => {
      var n = ds(),
        r = n.firstChild,
        i = r.firstChild,
        a = r.nextSibling,
        o = a.firstChild,
        l = o.firstChild;
      return v(i, () => e.t(`gb.image.builtinFree`)), v(r, u(J, {
        variant: `catalog`,
        get children() {
          return u(s, {
            get each() {
              return y();
            },
            children: n => (() => {
              var r = fs(),
                i = r.firstChild.firstChild,
                a = i.nextSibling.firstChild,
                o = a.firstChild,
                s = a.nextSibling;
              return v(i, u(V, {
                name: `photo`,
                size: `small`
              })), v(o, () => n.name), v(a, u(q, {
                children: `Free · No Key`
              }), null), v(s, () => n.models.join(`, `)), v(r, u(G, {
                size: `normal`,
                variant: `outline`,
                onClick: () => t(`/image`),
                get children() {
                  return e.t(`gb.image.openStudio`);
                }
              }), null), r;
            })()
          });
        }
      }), null), v(l, () => e.t(`gb.image.customSection`)), v(o, u(G, {
        size: `normal`,
        variant: `neutral`,
        icon: `plus`,
        onClick: () => g(),
        get children() {
          return e.t(`gb.image.addProvider`);
        }
      }), null), v(a, u(J, {
        variant: `catalog`,
        get children() {
          return u(c, {
            get when() {
              return b().length > 0;
            },
            get fallback() {
              return (() => {
                var t = ps();
                return v(t, () => e.t(`gb.image.noCustom`)), t;
              })();
            },
            get children() {
              return u(s, {
                get each() {
                  return b();
                },
                children: t => (() => {
                  var n = ms(),
                    r = n.firstChild,
                    i = r.firstChild,
                    a = i.nextSibling.firstChild,
                    o = a.firstChild,
                    s = a.nextSibling,
                    c = r.nextSibling;
                  return v(i, u(V, {
                    name: `photo`,
                    size: `small`
                  })), v(o, () => t.name), v(a, u(q, {
                    get children() {
                      return `${t.models.length} models`;
                    }
                  }), null), v(s, () => t.baseURL), v(c, u(G, {
                    size: `normal`,
                    variant: `ghost-muted`,
                    onClick: () => g(t),
                    get children() {
                      return e.t(`gb.market.edit`);
                    }
                  }), null), v(c, u(G, {
                    size: `normal`,
                    variant: `ghost-muted`,
                    onClick: () => void _(t.id),
                    get children() {
                      return e.t(`gb.market.remove`);
                    }
                  }), null), n;
                })()
              });
            }
          });
        }
      }), null), n;
    })()];
  };
b([`input`]);
var _s = g(`<span>`),
  vs = g(`<div class="flex flex-col gap-2">`),
  ys = g(`<div class="flex flex-col gap-5"><div class=settings-tab-header><div class=settings-tab-header-row><div class="flex flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted"></span></div></div></div><div class=settings-section><h3 class=settings-section-title></h3><div class="flex flex-wrap gap-2"></div></div><div class=settings-section><h3 class=settings-section-title></h3></div><div class="flex items-center gap-3"><span class="text-[11px] text-v2-text-text-muted">`),
  bs = g(`<button type=button>`),
  xs = g(`<div class="text-[12px] text-v2-text-text-muted">`),
  Ss = g(`<label class="flex cursor-pointer items-center justify-between gap-3 rounded-[8px] border border-v2-border-border-muted bg-v2-background-bg-layer-01 px-3 py-2.5"><div class="flex items-center gap-3"><input type=checkbox class="h-4 w-4 accent-emerald-500"><div class="flex flex-col gap-0.5"><div class="flex items-center gap-2"><span class="text-[13px] font-medium text-v2-text-text-base"></span></div><span class="text-[11px] text-v2-text-text-muted">Skills: <!> · Plugins: <!> · MCPs: <!> · <!>: <!> · Keys: `),
  Cs = g(`<div class="flex flex-col gap-2 rounded-[8px] border border-v2-border-border-muted bg-v2-background-bg-layer-01 p-3 text-[12px]"><div class="font-medium text-v2-text-text-base">`),
  ws = g(`<div class="text-[11px] text-v2-text-text-muted">: <!> skills, <!> plugins, <!> MCPs, <!> conversas, <!> keys`),
  Ts = [{
    id: `skills`,
    labelKey: `gb.export.cat.skills`
  }, {
    id: `plugins`,
    labelKey: `gb.export.cat.plugins`
  }, {
    id: `mcps`,
    labelKey: `gb.export.cat.mcps`
  }, {
    id: `conversations`,
    labelKey: `gb.export.cat.conversations`
  }, {
    id: `apiKeys`,
    labelKey: `gb.export.cat.apiKeys`
  }],
  Es = () => {
    let e = W(),
      t = _t(),
      r = h(() => {
        let e = t.list.find(e => `http` in e && e.http?.url);
        return e && `http` in e ? e : void 0;
      }),
      i = () => localManagementHeaders(r()),
      [a, l] = o([]),
      [d, f] = o(!0),
      [p, g] = o(!1),
      [y, b] = o([]),
      [x, C] = o([`skills`, `plugins`, `mcps`, `conversations`, `apiKeys`]),
      [w, T] = o(),
      E = async () => {
        let e = r();
        if (!e?.http?.url) {
          f(!1);
          return;
        }
        f(!0);
        try {
          let t = (await (await fetch(new URL(`/_larpcode/export/sources`, e.http.url), {
            headers: i()
          })).json()).sources ?? [];
          l(t), b(t.filter(e => e.detected).map(e => e.id));
        } catch {
          l([]);
        } finally {
          f(!1);
        }
      };
    n(() => {
      E();
    });
    let D = e => {
        b(t => t.includes(e) ? t.filter(t => t !== e) : [...t, e]);
      },
      O = e => {
        C(t => t.includes(e) ? t.filter(t => t !== e) : [...t, e]);
      },
      k = async () => {
        let t = r();
        if (!(!t?.http?.url || p()) && y().length !== 0 && x().length !== 0) {
          g(!0);
          try {
            let n = await (await fetch(new URL(`/_larpcode/export/run`, t.http.url), {
              method: `POST`,
              headers: {
                ...i(),
                "content-type": `application/json`
              },
              body: JSON.stringify({
                agents: y(),
                categories: x()
              })
            })).json();
            T(n);
            let r = n.imported.skills + n.imported.plugins + n.imported.mcps + n.imported.conversations + n.imported.apiKeys;
            A({
              title: e.t(`gb.export.doneTitle`),
              description: e.t(`gb.export.doneDesc`, {
                count: r
              })
            });
          } catch (t) {
            A({
              title: e.t(`gb.export.errorTitle`),
              description: t instanceof Error ? t.message : String(t)
            });
          } finally {
            g(!1);
          }
        }
      };
    return (() => {
      var t = ys(),
        n = t.firstChild,
        r = n.firstChild,
        i = r.firstChild.firstChild,
        o = i.nextSibling,
        l = n.nextSibling,
        f = l.firstChild,
        h = f.nextSibling,
        g = l.nextSibling,
        b = g.firstChild,
        C = g.nextSibling,
        T = C.firstChild;
      return v(i, () => e.t(`settings.tab.export`)), v(o, () => e.t(`gb.export.description`)), v(r, u(G, {
        variant: `outline`,
        size: `small`,
        onClick: () => void E(),
        get disabled() {
          return d();
        },
        get children() {
          return [u(V, {
            name: `refresh`,
            size: `small`
          }), (() => {
            var t = _s();
            return v(t, () => e.t(`gb.export.rescan`)), t;
          })()];
        }
      }), null), v(f, () => e.t(`gb.export.categoriesTitle`)), v(h, u(s, {
        each: Ts,
        children: t => {
          let n = () => x().includes(t.id);
          return (() => {
            var r = bs();
            return r.$$click = () => O(t.id), v(r, () => n() ? `✓ ` : ``, null), v(r, () => e.t(t.labelKey), null), m(() => _(r, `rounded-[6px] border px-3 py-1.5 text-[12px] font-medium transition-colors ${n() ? `border-v2-border-border-focus bg-v2-background-bg-layer-02 text-v2-text-text-base` : `border-v2-border-border-muted bg-v2-background-bg-base text-v2-text-text-muted opacity-70`}`)), r;
          })();
        }
      })), v(b, () => e.t(`gb.export.agentsTitle`)), v(g, u(c, {
        get when() {
          return !d();
        },
        get fallback() {
          return (() => {
            var t = xs();
            return v(t, () => e.t(`gb.export.scanning`)), t;
          })();
        },
        get children() {
          var t = vs();
          return v(t, u(s, {
            get each() {
              return a();
            },
            children: t => {
              let n = () => y().includes(t.id);
              return (() => {
                var r = Ss(),
                  i = r.firstChild.firstChild,
                  a = i.nextSibling.firstChild,
                  o = a.firstChild,
                  s = a.nextSibling,
                  l = s.firstChild.nextSibling,
                  d = l.nextSibling.nextSibling,
                  f = d.nextSibling.nextSibling,
                  p = f.nextSibling.nextSibling,
                  h = p.nextSibling.nextSibling;
                return h.nextSibling, i.addEventListener(`change`, () => D(t.id)), v(o, () => t.name), v(a, u(c, {
                  get when() {
                    return t.detected;
                  },
                  get fallback() {
                    return u(q, {
                      get children() {
                        return e.t(`gb.export.notFound`);
                      }
                    });
                  },
                  get children() {
                    return u(q, {
                      get children() {
                        return e.t(`gb.export.detected`);
                      }
                    });
                  }
                }), null), v(s, () => t.counts.skills, l), v(s, () => t.counts.plugins, d), v(s, () => t.counts.mcps, f), v(s, () => e.t(`gb.export.cat.conversations`), p), v(s, () => t.counts.conversations, h), v(s, () => t.counts.apiKeys, null), m(() => i.checked = n()), r;
              })();
            }
          })), t;
        }
      }), null), v(C, u(G, {
        variant: `submit`,
        get disabled() {
          return p() || y().length === 0 || x().length === 0;
        },
        onClick: () => void k(),
        get children() {
          return [u(V, {
            name: `download`,
            size: `small`
          }), (() => {
            var t = _s();
            return v(t, (() => {
              var t = S(() => !!p());
              return () => t() ? e.t(`gb.export.running`) : e.t(`gb.export.runButton`);
            })()), t;
          })()];
        }
      }), T), v(T, () => e.t(`gb.export.mergeNote`)), v(t, u(c, {
        get when() {
          return w();
        },
        children: t => (() => {
          var n = Cs(),
            r = n.firstChild;
          return v(r, () => e.t(`gb.export.summary`, {
            skills: t().imported.skills,
            plugins: t().imported.plugins,
            mcps: t().imported.mcps,
            conversations: t().imported.conversations,
            keys: t().imported.apiKeys
          })), v(n, u(s, {
            get each() {
              return t().details;
            },
            children: e => (() => {
              var t = ws(),
                n = t.firstChild,
                r = n.nextSibling,
                i = r.nextSibling.nextSibling,
                a = i.nextSibling.nextSibling,
                o = a.nextSibling.nextSibling,
                s = o.nextSibling.nextSibling;
              return s.nextSibling, v(t, () => e.name, n), v(t, () => e.imported.skills, r), v(t, () => e.imported.plugins, i), v(t, () => e.imported.mcps, a), v(t, () => e.imported.conversations, o), v(t, () => e.imported.apiKeys, s), t;
            })()
          }), null), n;
        })()
      }), null), t;
    })();
  };
b([`click`]);
function Ds(e) {
  let t = D(() => e.server);
  return u(s, {
    get each() {
      return t();
    },
    children: t => u(K.Item, {
      get disabled() {
        return t.enabled?.(e.server) === !1;
      },
      onSelect: () => t.run(e.server),
      get children() {
        return t.title;
      }
    })
  });
}
function Os(e) {
  let t = Ee(),
    n = r(() => t.entry(e.server)),
    i = {
      key: e.server,
      health: () => ks(e.controller.collection.health()[e.server]),
      Indicator: e => u($t, {
        get health() {
          return As(e);
        }
      }),
      remove: () => e.controller.connection.remove(e.server),
      Items: () => u(Ds, {
        get server() {
          return e.server;
        }
      })
    };
  return n ? u(an, {
    get plugin() {
      return n.plugin;
    },
    children: () => r(() => n.entry.row?.(i))
  }) : null;
}
function ks(e) {
  if (e?.type === `healthy`) return {
    healthy: !0,
    version: e.version
  };
  if (e?.type === `checking`) return e.managed ? {
    healthy: !1,
    checking: !0
  } : void 0;
  if (e?.type === `unreachable` || e?.type === `unauthorized`) return {
    healthy: !1
  };
  if (e?.type === `incompatible`) return {
    healthy: !1,
    incompatible: !0
  };
}
function As(e) {
  if (e.auth) return {
    type: `auth`
  };
  if (e.connecting || e.health?.checking) return {
    type: `starting`
  };
  if (e.health?.incompatible) return {
    type: `incompatible`
  };
  if (e.health !== void 0) return e.health.healthy ? {
    type: `healthy`,
    version: e.health.version
  } : {
    type: `unreachable`
  };
}
function js(e) {
  let t = W(),
    n = I();
  return u(c, {
    get when() {
      return n().length > 0;
    },
    get fallback() {
      return u(c, {
        get when() {
          return e.compact;
        },
        get fallback() {
          return u(G, {
            variant: `ghost-muted`,
            icon: `plus`,
            get onClick() {
              return e.onAddServer;
            },
            get children() {
              return t.t(`dialog.server.add.button`);
            }
          });
        },
        get children() {
          return u(Ot, {
            variant: `ghost-muted`,
            size: `small`,
            get icon() {
              return u(V, {
                name: `plus`
              });
            },
            get "aria-label"() {
              return t.t(`dialog.server.add.button`);
            },
            get onClick() {
              return e.onAddServer;
            }
          });
        }
      });
    },
    get children() {
      return u(K, {
        gutter: 4,
        modal: !1,
        placement: `bottom-end`,
        get children() {
          return [u(c, {
            get when() {
              return e.compact;
            },
            get fallback() {
              return u(K.Trigger, {
                as: G,
                variant: `ghost-muted`,
                icon: `plus`,
                get children() {
                  return t.t(`dialog.server.add.button`);
                }
              });
            },
            get children() {
              return u(K.Trigger, {
                as: Ot,
                variant: `ghost-muted`,
                size: `small`,
                get icon() {
                  return u(V, {
                    name: `plus`
                  });
                },
                get "aria-label"() {
                  return t.t(`dialog.server.add.button`);
                }
              });
            }
          }), u(K.Portal, {
            get children() {
              return u(K.Content, {
                get children() {
                  return [u(K.Item, {
                    get onSelect() {
                      return e.onAddServer;
                    },
                    get children() {
                      return t.t(`dialog.server.add.button`);
                    }
                  }), u(s, {
                    get each() {
                      return n();
                    },
                    children: e => u(K.Item, {
                      onSelect: () => e.run(),
                      get children() {
                        return e.title;
                      }
                    })
                  })];
                }
              });
            }
          })];
        }
      });
    }
  });
}
var Ms = g(`<div class="settings-tab-body settings-tab-body--sectioned"><section class="settings-section settings-server-connection"data-component=settings-server-connection><h3 class=settings-section-title>`),
  Ns = g(`<section class=settings-section><h3 class=settings-section-title>`),
  Ps = g(`<div class="settings-tab-body settings-tab-body--sectioned">`),
  Fs = g(`<section class="settings-section settings-server-connection"data-component=settings-server-connection>`),
  Is = g(`<div class=settings-tab-header><div class=settings-tab-header-row><div class="flex min-w-0 flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted"></span></div><div class=settings-tab-header-actions>`),
  Ls = g(`<div class=settings-servers-row><div class=settings-servers-lead><div class=settings-servers-copy><bdi class=settings-servers-name dir=auto></bdi><bdi class=settings-servers-meta dir=ltr></bdi></div></div><div class=settings-servers-actions>`),
  Rs = e => {
    let t = W();
    return [u(Bs, {
      get title() {
        return t.t(`settings.section.server`);
      },
      get onAddServer() {
        return e.onAddServer;
      }
    }), (() => {
      var n = Ms(),
        r = n.firstChild,
        i = r.firstChild;
      return v(i, () => t.t(`settings.server.section.connection`)), v(r, u(J, {
        get children() {
          return u(Vs, {
            get entry() {
              return e.entry;
            }
          });
        }
      }), null), v(n, u(c, {
        get when() {
          return Qe(e.entry.availability);
        },
        keyed: !0,
        children: e => (() => {
          var n = Ns(),
            r = n.firstChild;
          return v(r, () => t.t(`settings.tab.preferences`)), v(n, u(J, {
            get children() {
              return u(Hs, {
                server: e
              });
            }
          }), null), n;
        })()
      }), null), n;
    })()];
  },
  zs = e => {
    let t = W();
    return [u(Bs, {
      get title() {
        return t.t(`settings.tab.servers`);
      },
      get onAddServer() {
        return e.onAddServer;
      }
    }), (() => {
      var t = Ps();
      return v(t, u(s, {
        get each() {
          return e.servers;
        },
        children: t => (() => {
          var n = Fs();
          return v(n, u(J, {
            get children() {
              return u(Vs, {
                entry: t,
                get onServerChange() {
                  return e.onServerChange;
                },
                shellMenu: !0,
                get action() {
                  return S(() => t.key === e.selected)() ? void 0 : `settings-shell:${t.key}`;
                }
              });
            }
          })), m(() => y(n, `aria-label`, t.name)), n;
        })()
      })), t;
    })()];
  };
function Bs(e) {
  let t = W();
  return (() => {
    var n = Is(),
      r = n.firstChild.firstChild,
      i = r.firstChild,
      a = i.nextSibling,
      o = r.nextSibling;
    return v(i, () => e.title), v(a, () => t.t(`settings.servers.description`)), v(o, u(js, {
      get onAddServer() {
        return e.onAddServer;
      }
    })), n;
  })();
}
function Vs(e) {
  let t = U(),
    n = W(),
    r = Gt(),
    i = h(() => r.collection.health()[e.entry.key]),
    a = n => void t.push(() => u(Mn, {
      mode: `edit`,
      server: n,
      get onSave() {
        return e.onServerChange;
      }
    }));
  return u(c, {
    get when() {
      return S(() => !!e.entry.source?.entry.row)() ? e.entry.key : void 0;
    },
    keyed: !0,
    get fallback() {
      return u(c, {
        get when() {
          return e.entry.connection;
        },
        children: t => (() => {
          var o = Ls(),
            s = o.firstChild,
            l = s.firstChild,
            d = l.firstChild,
            f = d.nextSibling,
            p = s.nextSibling;
          return v(s, u($t, {
            get health() {
              return i();
            }
          }), l), v(d, () => e.entry.name), v(f, () => gt.http(t())?.url), v(p, u(c, {
            get when() {
              return qe(e.entry.availability);
            },
            children: e => u(G, {
              size: `small`,
              variant: `neutral`,
              onClick: () => a(e()),
              get children() {
                return n.t(`server.action.authenticate`);
              }
            })
          }), null), v(p, u(c, {
            get when() {
              return S(() => !!e.shellMenu)() && Qe(e.entry.availability);
            },
            keyed: !0,
            get fallback() {
              return u(ln, {
                get server() {
                  return t();
                },
                domain: r,
                onEdit: a
              });
            },
            children: n => u(ln, {
              get server() {
                return t();
              },
              domain: r,
              onEdit: a,
              get shell() {
                return lr(() => n);
              },
              get action() {
                return e.action ?? `settings-shell`;
              }
            })
          }), null), o;
        })()
      });
    },
    children: e => u(Os, {
      server: e,
      controller: r
    })
  });
}
function Hs(e) {
  let t = lr(() => e.server);
  return u(Rr, {
    controller: t
  });
}
var Us = g(`<span class=settings-server-switcher-label>`),
  Ws = g(`<span class=settings-server-switcher-icon>`),
  Gs = g(`<span class=settings-server-switcher-status>`);
function Ks() {
  let e = W(),
    t = We(),
    n = Ke();
  return u(c, {
    get when() {
      return S(() => n().length > 1)() && t.server();
    },
    children: r => u(K, {
      placement: `bottom-end`,
      gutter: 6,
      modal: !1,
      get children() {
        return [u(K.Trigger, {
          as: G,
          size: `small`,
          variant: `outline`,
          class: `settings-server-switcher`,
          "data-action": `settings-server-select`,
          get children() {
            return [u(qs, {
              get server() {
                return r();
              }
            }), (() => {
              var t = Us();
              return v(t, () => e.t(`settings.server.switcher.label`)), t;
            })(), u(Nn, {
              class: `settings-server-switcher-name`,
              get server() {
                return r().connection;
              },
              get name() {
                return r().name;
              }
            }), u(V, {
              name: `chevron-down`,
              class: `settings-server-switcher-chevron`
            })];
          }
        }), u(K.Portal, {
          get children() {
            return u(K.Content, {
              class: `settings-server-switcher-menu`,
              get children() {
                return [u(K.RadioGroup, {
                  get value() {
                    return r().key;
                  },
                  onChange: e => t.selectServer(e),
                  get children() {
                    return u(s, {
                      get each() {
                        return n();
                      },
                      children: t => u(K.RadioItem, {
                        get value() {
                          return t.key;
                        },
                        closeOnSelect: !0,
                        get children() {
                          return [u(qs, {
                            server: t
                          }), u(Nn, {
                            class: `settings-server-switcher-option`,
                            get server() {
                              return t.connection;
                            },
                            get name() {
                              return t.name;
                            },
                            hint: !0
                          }), u(c, {
                            get when() {
                              return it(t.availability);
                            },
                            get children() {
                              var t = Gs();
                              return v(t, () => e.t(`settings.server.switcher.unreachable`)), t;
                            }
                          })];
                        }
                      })
                    });
                  }
                }), u(K.Separator, {}), u(K.Item, {
                  onSelect: () => t.select(`servers`),
                  get children() {
                    return [(() => {
                      var e = Ws();
                      return v(e, u(V, {
                        name: `server`
                      })), e;
                    })(), S(() => e.t(`settings.server.switcher.manage`))];
                  }
                })];
              }
            });
          }
        })];
      }
    })
  });
}
function qs(e) {
  return (() => {
    var t = Ws();
    return v(t, u($t, {
      get health() {
        return Ze(e.server.availability);
      }
    })), t;
  })();
}
var Js = g(`<div class=settings-tab-header><div class=settings-tab-header-row><div class="flex min-w-0 flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted"></span></div><div class=settings-tab-header-actions>`),
  Ys = g(`<div class=settings-server-unavailable role=status><div class=settings-server-unavailable-title></div><div class=settings-server-unavailable-description></div><div class=settings-server-unavailable-actions>`),
  Xs = g(`<div class=settings-tab-body>`);
function Zs(e) {
  let t = W(),
    n = U(),
    i = re(),
    [s, c] = o(at(e.entry.key)),
    l,
    d = e => {
      let t = $e(r(s), e);
      c(t.state), t.effects.forEach(e => {
        clearTimeout(l), l = void 0, e.type !== `timeout.cancel` && (l = setTimeout(() => d({
          type: `retry.timed-out`,
          attempt: e.attempt
        }), e.timeoutMs), i.servers.retry().finally(() => d({
          type: `retry.settled`,
          attempt: e.attempt
        })));
      });
    };
  p(() => d({
    type: `server.synced`,
    server: e.entry.key
  })), a(() => d({
    type: `disposed`
  }));
  let f = () => e.entry.connection?.type === `http` && !gt.builtin(e.entry.connection) ? e.entry.connection : void 0,
    m = () => {
      let t = f();
      if (!t) return e.onManage();
      n.push(() => u(Mn, {
        mode: `edit`,
        server: t,
        get onSave() {
          return e.onServerChange;
        }
      }));
    };
  return [(() => {
    var t = Js(),
      n = t.firstChild.firstChild,
      r = n.firstChild,
      i = r.nextSibling,
      a = n.nextSibling;
    return v(r, () => e.title), v(i, () => e.description), v(a, () => e.headerAction), t;
  })(), (() => {
    var n = Xs();
    return v(n, u(J, {
      get children() {
        var n = Ys(),
          r = n.firstChild,
          i = r.nextSibling,
          a = i.nextSibling;
        return v(n, u(V, {
          name: `outline-hexagonal-warning`,
          class: `settings-server-unavailable-icon`
        }), r), v(r, () => t.t(`settings.server.unreachable.title`, {
          server: e.entry.name
        })), v(i, () => t.t(`settings.server.unreachable.description`, {
          server: e.entry.name
        })), v(a, u(G, {
          size: `normal`,
          variant: `neutral`,
          icon: `refresh`,
          get disabled() {
            return Ue(s());
          },
          onClick: () => d({
            type: `retry.clicked`
          }),
          get children() {
            return t.t(`settings.server.unreachable.retry`);
          }
        }), null), v(a, u(G, {
          size: `normal`,
          variant: `ghost-muted`,
          onClick: m,
          get children() {
            return t.t(`settings.server.unreachable.edit`);
          }
        }), null), n;
      }
    })), n;
  })()];
}
async function Qs(e, t, n) {
  let r = async i => {
    let a = await e.list({
        ...t,
        limit: t.limit ?? 100,
        cursor: i
      }, n),
      o = a.data;
    return a.data.length === 0 || !a.cursor.next ? o : [...o, ...(await r(a.cursor.next))];
  };
  return r();
}
var $s = 6e4,
  ec = 15e3,
  tc = [];
function nc() {
  return {
    status: `idle`,
    issued: 0,
    removed: {}
  };
}
function rc(e, t) {
  if (e.status === `disposed`) return t.type === `delete.succeeded` ? {
    state: e,
    effects: [{
      type: `finalize.removed`,
      target: t.target
    }]
  } : {
    state: e,
    effects: tc
  };
  if (t.type === `disposed`) return e.status === `deleting` ? {
    state: {
      status: `disposed`
    },
    effects: [{
      type: `delete.timer.stop`,
      attempt: e.attempt
    }]
  } : e.status === `collapsing` ? {
    state: {
      status: `disposed`
    },
    effects: [{
      type: `collapse.cancel`
    }, {
      type: `finalize.removed`,
      target: e.current
    }]
  } : {
    state: {
      status: `disposed`
    },
    effects: e.status === `confirming` ? lc(e) : tc
  };
  if (t.type === `inventory.synced`) {
    let n = new Set(t.keys),
      r = Object.keys(e.removed).filter(e => n.has(e));
    return r.length === Object.keys(e.removed).length ? {
      state: e,
      effects: tc
    } : {
      state: {
        ...e,
        removed: Object.fromEntries(r.map(e => [e, !0]))
      },
      effects: tc
    };
  }
  if (t.type === `delete.succeeded` && (e.status !== `deleting` || e.attempt !== t.attempt)) return e.status === `collapsing` && e.attempt === t.attempt ? {
    state: e,
    effects: tc
  } : {
    state: e,
    effects: [{
      type: `finalize.removed`,
      target: t.target
    }]
  };
  if (e.status === `idle`) {
    let [n] = t.type === `confirm.opened` ? t.targets : [];
    if (t.type !== `confirm.opened` || !n) return {
      state: e,
      effects: tc
    };
    let r = e.issued + 1,
      i = {
        type: `open.confirm`,
        attempt: r,
        scope: t.scope,
        active: t.active,
        targets: t.targets
      };
    if (t.scope !== `one`) return {
      state: {
        status: `confirming`,
        issued: r,
        attempt: r,
        scope: t.scope,
        active: t.active,
        targets: t.targets,
        removed: e.removed
      },
      effects: [i]
    };
    let a = r + 1;
    return {
      state: {
        status: `confirming`,
        issued: a,
        attempt: r,
        scope: `one`,
        active: t.active,
        target: n,
        preflight: {
          status: `checking`,
          checkAttempt: a
        },
        removed: e.removed
      },
      effects: [i, uc(a, n, t.active)]
    };
  }
  if (e.status === `confirming`) return cc(e, t);
  if (!(`attempt` in t) || t.attempt !== e.attempt) return {
    state: e,
    effects: tc
  };
  if (e.status === `collapsing`) {
    if (t.type !== `collapse.completed`) return {
      state: e,
      effects: tc
    };
    let n = fc(e, {
      ...e.removed,
      [e.current.key]: !0
    });
    return {
      state: n.state,
      effects: [{
        type: `finalize.removed`,
        target: e.current
      }, ...n.effects]
    };
  }
  let n = {
    type: `delete.timer.stop`,
    attempt: e.attempt
  };
  if (t.type === `delete.succeeded`) return {
    state: {
      ...e,
      status: `collapsing`
    },
    effects: [n, {
      type: `collapse.start`,
      attempt: e.attempt,
      delayMs: 150
    }]
  };
  if (t.type !== `delete.skipped` && t.type !== `delete.timed-out`) return {
    state: e,
    effects: tc
  };
  let r = fc(e, e.removed),
    i = t.type === `delete.skipped` ? t.reason : {
      kind: `timed-out`
    };
  return {
    state: r.state,
    effects: [n, {
      type: `toast.skipped`,
      reason: i
    }, ...r.effects]
  };
}
function ic(e) {
  return e.status === `confirming` || e.status === `deleting` || e.status === `collapsing`;
}
function ac(e, t, n) {
  if (e.status === `disposed` || Object.keys(e.removed).length === 0) return [...t];
  let r = e.removed;
  return t.filter(e => !r[n(e)]);
}
function oc(e, t) {
  return (e.status === `deleting` || e.status === `collapsing`) && e.current.key === t ? {
    deleting: !0,
    collapsing: e.status === `collapsing`
  } : e.status !== `disposed` && e.removed[t] ? {
    deleting: !0,
    collapsing: !0
  } : {
    deleting: !1,
    collapsing: !1
  };
}
function sc(e, t) {
  return e.status === `confirming` && e.scope === `one` && e.attempt === t ? {
    checking: e.preflight.status === `checking`,
    failed: e.preflight.status === `failed`,
    canDelete: e.preflight.status === `ready`,
    inspection: e.preflight.status === `ready` ? e.preflight.inspection : void 0
  } : (e.status === `deleting` || e.status === `collapsing`) && e.confirmed?.attempt === t ? {
    checking: !1,
    failed: !1,
    canDelete: !1,
    inspection: e.confirmed.inspection
  } : {
    checking: !1,
    failed: !1,
    canDelete: !1,
    inspection: void 0
  };
}
function cc(e, t) {
  if (e.scope === `one` && e.preflight.status === `checking` && `attempt` in t) {
    let n = e.preflight.checkAttempt;
    if (t.type === `inspect.succeeded` && t.attempt === n) return {
      state: {
        ...e,
        preflight: {
          status: `ready`,
          inspection: t.inspection
        }
      },
      effects: [{
        type: `inspect.stop`,
        attempt: n
      }]
    };
    if ((t.type === `inspect.failed` || t.type === `inspect.timed-out`) && t.attempt === n) return {
      state: {
        ...e,
        preflight: {
          status: `failed`
        }
      },
      effects: [{
        type: `inspect.stop`,
        attempt: n
      }]
    };
  }
  if (!(`attempt` in t) || t.attempt !== e.attempt) return {
    state: e,
    effects: tc
  };
  if (t.type === `confirm.cancelled`) return {
    state: {
      status: `idle`,
      issued: e.issued,
      removed: e.removed
    },
    effects: lc(e)
  };
  if (e.scope !== `one`) {
    if (t.type !== `confirm.accepted`) return {
      state: e,
      effects: tc
    };
    let [n, ...r] = e.targets;
    return n ? dc({
      issued: e.issued,
      force: !1,
      active: e.active,
      current: n,
      queue: r,
      removed: e.removed
    }) : {
      state: {
        status: `idle`,
        issued: e.issued,
        removed: e.removed
      },
      effects: tc
    };
  }
  if (t.type === `inspect.retried` && e.preflight.status === `failed`) {
    let t = e.issued + 1;
    return {
      state: {
        ...e,
        issued: t,
        preflight: {
          status: `checking`,
          checkAttempt: t
        }
      },
      effects: [uc(t, e.target, e.active)]
    };
  }
  return t.type !== `confirm.accepted` || e.preflight.status !== `ready` ? {
    state: e,
    effects: tc
  } : dc({
    issued: e.issued,
    force: !0,
    active: e.active,
    current: e.target,
    queue: [],
    confirmed: {
      attempt: e.attempt,
      inspection: e.preflight.inspection
    },
    removed: e.removed
  });
}
function lc(e) {
  return e.scope !== `one` || e.preflight.status !== `checking` ? tc : [{
    type: `inspect.stop`,
    attempt: e.preflight.checkAttempt
  }];
}
function uc(e, t, n) {
  return {
    type: `inspect.run`,
    attempt: e,
    directory: t.directory,
    active: n,
    timeoutMs: ec
  };
}
function dc(e) {
  let t = e.issued + 1;
  return {
    state: {
      status: `deleting`,
      issued: t,
      attempt: t,
      force: e.force,
      active: e.active,
      current: e.current,
      queue: e.queue,
      confirmed: e.confirmed,
      removed: e.removed
    },
    effects: [{
      type: `delete.run`,
      attempt: t,
      target: e.current,
      force: e.force,
      active: e.active,
      timeoutMs: $s
    }]
  };
}
function fc(e, t) {
  let [n, ...r] = e.queue;
  return n ? dc({
    ...e,
    current: n,
    queue: r,
    removed: t
  }) : {
    state: {
      status: `idle`,
      issued: e.issued,
      removed: t
    },
    effects: tc
  };
}
function pc(e) {
  return E({
    queryKey: [e.scope, `settings-workspace-project-metadata`],
    queryFn: () => e.api.project.list(),
    staleTime: 3e4
  });
}
function mc(e, t, n, r = n !== void 0) {
  return E({
    queryKey: ie(e.sdk.scope, n),
    queryFn: async () => Promise.all((await t.fetchQuery(pc(e.sdk))).filter(e => n === void 0 || e.id === n).map(async t => {
      let n = (await e.sync.worktrees.list(t.id)) ?? [{
        directory: t.canonical
      }, ...t.sandboxes.map(e => ({
        directory: e
      }))];
      return r && e.sync.worktrees.refresh(t.id), k({
        ...t,
        worktrees: n
      });
    })),
    staleTime: 3e4
  });
}
function hc(e, t) {
  let n = O(),
    r = _e(e);
  return () => {
    let e = r();
    if (!e || e.sdk.connection.status() !== `connected`) return;
    let i = t?.();
    if (i) {
      n.prefetchQuery(mc(e, n, i, !1));
      return;
    }
    n.prefetchQuery(pc(e.sdk));
  };
}
var gc = g(`<span class=settings-workspaces-meta-project>`),
  _c = g(`<div class="settings-tab-header settings-workspaces-header"><div class=settings-tab-header-row><div class="flex min-w-0 flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted"></span></div><div class=settings-tab-header-actions>`),
  vc = g(`<span class="min-w-0 truncate">`),
  yc = g(`<span class=settings-workspaces-delete-all>`),
  bc = g(`<div class=settings-workspaces-toolbar><span class=settings-section-title></span><div class=settings-workspaces-toolbar-actions>`),
  xc = g(`<span class=settings-workspaces-empty-title>`),
  Sc = g(`<span>`),
  Cc = g(`<div class=settings-workspaces-empty-motion><div class=settings-workspaces-empty>`),
  wc = g(`<div class="settings-tab-body settings-workspaces"><div class=settings-workspaces-inventory>`),
  Tc = g(`<span class="min-w-0 flex-1 truncate">`),
  Ec = g(`<span class=settings-workspaces-active>`),
  Dc = g(`<div class=settings-workspaces-sessions>`),
  Oc = g(`<div class=settings-workspaces-row-motion><div class=settings-workspaces-row><div class=settings-workspaces-row-header><div class=settings-workspaces-copy><div class=settings-workspaces-main></div><span class=settings-workspaces-meta></span></div><div class=settings-workspaces-row-actions>`),
  kc = g(`<span tabindex=0 class=settings-workspaces-active>`),
  Ac = g(`<div class=settings-workspaces-session><span>`),
  jc = g(`<span class=settings-workspaces-session-time>`),
  Mc = g(`<span dir=ltr class=settings-workspaces-path><span></span><span class=settings-workspaces-path-name>`),
  Nc = g(`<div class="flex flex-col gap-2"><div></div><div>`),
  Pc = g(`<div class="flex flex-col gap-2"><div class="flex flex-col gap-1"><span class="text-11-regular text-v2-text-text-faint"></span><code class="block w-fit max-w-full rounded-[4px] bg-[color-mix(in_oklch,var(--v2-text-text-base)_8%,transparent)] px-1 py-0.5 font-mono text-xs font-medium leading-4 text-v2-text-text-base break-all"></code></div><div>`),
  Fc = g(`<div>`),
  Ic = e => {
    let t = U(),
      n = W(),
      i = xe(),
      l = i.ctx.sdk,
      d = O(),
      f = i.ctx.data,
      g = be(),
      _ = nn(),
      [b, x] = o(`all`),
      [C, w] = o(nc()),
      T = () => ic(C());
    p(() => {
      if (e.projectID) {
        x(e.projectID);
        return;
      }
      e.resetProjectFilter?.(), x(`all`);
    });
    let E = ee(() => ({
        ...mc(i.ctx, d, e.projectID),
        enabled: l.connection.status() === `connected`,
        refetchOnMount: !0
      })),
      D = h(() => E.isPending ? [] : E.data ?? []),
      k = h(() => P(D())),
      j = h(() => D().filter(e => ne(e).length > 0)),
      M = e => e.name || pt(e.worktree),
      N = h(() => [{
        id: `all`,
        label: n.t(`settings.workspaces.filter.all`)
      }, ...j().map(e => ({
        id: e.id,
        label: M(e)
      }))]),
      F = h(() => e.projectID ? e.projectID : b() === `all` || j().some(e => e.id === b()) ? b() : `all`),
      I = e => String(ft(e.directory)),
      L = h(() => ac(C(), le(k(), F()), I)),
      te = async (e, t) => {
        let n = (await Promise.all(e.map(e => Qs(l.api.session, {
          order: `desc`,
          directory: e
        }, {
          signal: t
        })))).flat();
        return Te(n, f.session.list());
      },
      re = h(() => k().map(e => e.directory)),
      R = ee(() => ({
        queryKey: [l.scope, null, `settings-workspace-sessions`, re().map(e => String(ft(e)))],
        queryFn: () => te(re()),
        enabled: l.connection.status() === `connected` && re().length > 0,
        placeholderData: e => e,
        refetchOnMount: `always`
      })),
      ie = h(() => {
        let e = Te(R.isPending ? [] : R.data ?? [], f.session.list());
        return new Map(k().map(t => [ft(t.directory), De(e, t.directory)]));
      }),
      ae = e => ie().get(ft(e.directory)) ?? [],
      oe = h(() => R.isPending || R.isError || R.isPlaceholderData ? [] : L().filter(e => ae(e).length === 0)),
      se = e => {
        let t = ae(e).length;
        if (!t && R.isPending) return n.t(`session.messages.loading`);
        if (!t && R.isError) return n.t(`common.requestFailed`);
        if (F() !== `all`) return n.plural(`settings.workspaces.sessions.filtered`, t, {
          count: t
        });
        let r = M(e.project),
          i = n.plural(`settings.workspaces.sessions`, t, {
            count: t,
            project: r
          }),
          a = i.lastIndexOf(r);
        return a < 0 ? i : [S(() => i.slice(0, a)), (() => {
          var e = gc();
          return v(e, r), e;
        })(), S(() => i.slice(a + r.length))];
      },
      ce = e => {
        let t = ae(e)[0]?.time.updated;
        if (t) return yn(new Date(t).toISOString(), n.t, n.intl());
      },
      ue = e => {
        if (e.time.updated) return yn(new Date(e.time.updated).toISOString(), n.t, n.intl());
      },
      de = async (e, t, n) => {
        let [r, i, a] = await Promise.all([l.api.vcs.status({
          location: {
            directory: e
          }
        }, {
          signal: n
        }), l.api.vcs.diff({
          location: {
            directory: e
          },
          mode: `branch`
        }, {
          signal: n
        }), te([e], n)]);
        return ye({
          workspace: e,
          activeDirectory: t,
          sessions: a,
          status: r.data.length > 0 || i.data.length > 0 ? `dirty` : `clean`
        });
      },
      fe = e => [e.linked ? n.t(`settings.workspaces.delete.blocked.linked`) : void 0, e.dirty ? n.t(`workspace.status.dirty`) : void 0].filter(e => e !== void 0),
      pe = e => e.kind === `blocked` ? e.inspection.active ? n.t(`settings.workspaces.delete.blocked.active`) : fe(e.inspection)[0] : e.kind === `failed` ? e.message ?? n.t(`common.requestFailed`) : n.t(`common.requestFailed`),
      me = async e => {
        let t = e.target;
        if (!e.force) {
          let n = await de(t.directory, e.active);
          if (n.active || n.linked || n.dirty) return z({
            type: `delete.skipped`,
            attempt: e.attempt,
            reason: {
              kind: `blocked`,
              inspection: n
            }
          });
        }
        await l.api.worktree.remove({
          projectID: t.projectID,
          directory: t.directory,
          force: e.force
        }), z({
          type: `delete.succeeded`,
          attempt: e.attempt,
          target: t
        });
      },
      he = new Map(),
      ge = new Map(),
      _e,
      ve = gt.key(l.server),
      z = e => {
        let t = r(C),
          n = rc(t, e);
        n.state !== t && w(n.state), n.effects.forEach(Se);
      },
      Se = e => {
        if (e.type === `open.confirm`) return Ce(e);
        if (e.type === `inspect.run`) {
          let t = e.attempt,
            n = new AbortController();
          ge.set(t, {
            controller: n,
            timer: setTimeout(() => z({
              type: `inspect.timed-out`,
              attempt: t
            }), e.timeoutMs)
          }), de(e.directory, e.active, n.signal).then(e => z({
            type: `inspect.succeeded`,
            attempt: t,
            inspection: e
          }), () => z({
            type: `inspect.failed`,
            attempt: t
          }));
          return;
        }
        if (e.type === `inspect.stop`) {
          let t = ge.get(e.attempt);
          ge.delete(e.attempt), clearTimeout(t?.timer), t?.controller.abort();
          return;
        }
        if (e.type === `delete.run`) {
          let t = e.attempt;
          he.set(t, setTimeout(() => z({
            type: `delete.timed-out`,
            attempt: t
          }), e.timeoutMs)), me(e).catch(e => z({
            type: `delete.skipped`,
            attempt: t,
            reason: {
              kind: `failed`,
              message: e instanceof Error ? e.message : void 0
            }
          }));
          return;
        }
        if (e.type === `delete.timer.stop`) {
          clearTimeout(he.get(e.attempt)), he.delete(e.attempt);
          return;
        }
        if (e.type === `collapse.start`) {
          let t = e.attempt;
          _e = setTimeout(() => z({
            type: `collapse.completed`,
            attempt: t
          }), e.delayMs);
          return;
        }
        if (e.type === `collapse.cancel`) return clearTimeout(_e);
        if (e.type === `toast.skipped`) return A({
          variant: `error`,
          title: n.t(`workspace.delete.failed.title`),
          description: pe(e.reason)
        });
        let t = e.target;
        g.store.forEach(e => {
          if (e.type !== `draft` || e.server !== ve) return;
          let n = mt(t.directory, e.directory),
            r = e.worktree && mt(t.directory, e.worktree);
          !n && !r || g.updateDraft(e.draftID, {
            directory: n ? t.projectWorktree : e.directory,
            worktree: void 0
          });
        }), _.workspaceRemoved({
          server: ve,
          directory: t.directory
        }), d.invalidateQueries({
          queryKey: Oe(l.scope, t.projectID)
        }), d.invalidateQueries({
          queryKey: [l.scope, `settings-workspace-inventory`]
        });
      },
      Ce = e => {
        let r = e.attempt,
          i = () => z({
            type: `confirm.accepted`,
            attempt: r
          }),
          a = () => z({
            type: `confirm.cancelled`,
            attempt: r
          }),
          o = e.targets[0];
        if (e.scope === `one` && o) {
          t.push(() => u(zc, {
            get directory() {
              return o.directory;
            },
            get view() {
              return sc(C(), r);
            },
            inspectionMessages: fe,
            onRetry: () => z({
              type: `inspect.retried`,
              attempt: r
            }),
            onDelete: i
          }), a);
          return;
        }
        let s = e.scope === `unused` ? {
          title: n.t(`settings.workspaces.deleteWithoutSessions`),
          confirmation: n.plural(`settings.workspaces.deleteWithoutSessions.confirm`, e.targets.length),
          warning: n.t(`settings.workspaces.deleteWithoutSessions.warning`)
        } : {
          title: n.t(`settings.workspaces.deleteAll`),
          confirmation: n.plural(`settings.workspaces.deleteAll.confirm`, e.targets.length),
          warning: n.t(`settings.workspaces.deleteAll.warning`)
        };
        t.push(() => u(Rc, {
          get title() {
            return s.title;
          },
          get confirmation() {
            return s.confirmation;
          },
          get warning() {
            return s.warning;
          },
          onDelete: i
        }), a);
      },
      we = e => ({
        key: I(e),
        directory: e.directory,
        projectID: e.project.id,
        projectWorktree: e.project.worktree
      }),
      B = (t, n) => z({
        type: `confirm.opened`,
        scope: t,
        active: e.activeDirectory,
        targets: n.map(we)
      });
    return p(() => z({
      type: `inventory.synced`,
      keys: k().map(I)
    })), a(() => z({
      type: `disposed`
    })), [(() => {
      var t = _c(),
        r = t.firstChild.firstChild,
        i = r.firstChild,
        a = i.nextSibling,
        o = r.nextSibling;
      return v(i, () => n.t(`settings.tab.workspaces`)), v(a, () => n.t(`settings.workspaces.description`)), v(o, () => e.headerAction), t;
    })(), (() => {
      var t = wc(),
        r = t.firstChild;
      return v(t, u(c, {
        get when() {
          return L().length > 0;
        },
        get children() {
          var t = bc(),
            r = t.firstChild,
            i = r.nextSibling;
          return v(r, () => n.plural(`settings.workspaces.count`, L().length)), v(i, u(c, {
            get when() {
              return S(() => !e.projectID)() && j().length > 1;
            },
            get children() {
              return u(K, {
                placement: `bottom-end`,
                gutter: 6,
                get children() {
                  return [u(K.Trigger, {
                    as: G,
                    size: `small`,
                    variant: `ghost-muted`,
                    class: `max-w-48`,
                    get children() {
                      return [(() => {
                        var e = vc();
                        return v(e, () => N().find(e => e.id === F())?.label), e;
                      })(), u(V, {
                        name: `chevron-down`,
                        size: `small`,
                        class: `shrink-0 text-v2-icon-icon-muted`
                      })];
                    }
                  }), u(K.Portal, {
                    get children() {
                      return u(K.Content, {
                        get children() {
                          return u(s, {
                            get each() {
                              return N();
                            },
                            children: e => u(K.Item, {
                              onSelect: () => x(e.id),
                              get children() {
                                return [(() => {
                                  var t = Tc();
                                  return v(t, () => e.label), t;
                                })(), u(c, {
                                  get when() {
                                    return F() === e.id;
                                  },
                                  get children() {
                                    return u(V, {
                                      name: `check`,
                                      size: `small`,
                                      class: `shrink-0`
                                    });
                                  }
                                })];
                              }
                            })
                          });
                        }
                      });
                    }
                  })];
                }
              });
            }
          }), null), v(i, u(K, {
            placement: `bottom-end`,
            gutter: 4,
            get children() {
              return [u(K.Trigger, {
                as: Ot,
                type: `button`,
                variant: `ghost-muted`,
                size: `small`,
                get "aria-label"() {
                  return n.t(`common.moreOptions`);
                },
                get disabled() {
                  return T();
                },
                get icon() {
                  return u(V, {
                    name: `outline-dots`,
                    size: `small`
                  });
                }
              }), u(K.Portal, {
                get children() {
                  return u(K.Content, {
                    get children() {
                      return [u(c, {
                        get when() {
                          return oe().length > 0;
                        },
                        get children() {
                          return [u(K.Item, {
                            onSelect: () => B(`unused`, oe()),
                            get children() {
                              return n.t(`settings.workspaces.deleteWithoutSessions`);
                            }
                          }), u(K.Separator, {})];
                        }
                      }), u(K.Item, {
                        onSelect: () => B(`all`, L()),
                        get children() {
                          var e = yc();
                          return v(e, () => n.t(`settings.workspaces.deleteAll`)), e;
                        }
                      })];
                    }
                  });
                }
              })];
            }
          }), null), t;
        }
      }), r), v(r, u(J, {
        get children() {
          return [(() => {
            var e = Cc(),
              t = e.firstChild;
            return v(t, u(c, {
              get when() {
                return S(() => !E.isPending)() && !E.isError;
              },
              get fallback() {
                return n.t(E.isPending ? `common.loading` : `common.requestFailed`);
              },
              get children() {
                return [(() => {
                  var e = xc();
                  return v(e, () => n.t(`settings.workspaces.empty`)), e;
                })(), (() => {
                  var e = Sc();
                  return v(e, () => n.t(`settings.workspaces.empty.description`)), e;
                })()];
              }
            })), m(() => y(e, `data-visible`, L().length === 0)), e;
          })(), u(Ve, {
            get each() {
              return L();
            },
            by: e => `${e.project.id}:${ft(e.directory)}`,
            children: e => {
              let t = () => ae(e()),
                r = () => oc(C(), I(e())),
                i = () => r().deleting;
              return (() => {
                var a = Oc(),
                  o = a.firstChild,
                  l = o.firstChild.firstChild,
                  d = l.firstChild,
                  f = d.nextSibling,
                  p = l.nextSibling;
                return v(d, u(Lc, {
                  get directory() {
                    return e().directory;
                  }
                })), v(f, () => se(e())), v(p, u(c, {
                  get when() {
                    return i();
                  },
                  get fallback() {
                    return [u(c, {
                      get when() {
                        return ce(e());
                      },
                      children: e => u(Nt, {
                        get value() {
                          return n.t(`settings.workspaces.lastActiveSession`);
                        },
                        placement: `top-end`,
                        get children() {
                          var t = kc();
                          return v(t, e), t;
                        }
                      })
                    }), u(Ot, {
                      type: `button`,
                      variant: `ghost-muted`,
                      size: `small`,
                      get "aria-label"() {
                        return n.t(`workspace.delete.confirm`, {
                          name: pt(e().directory)
                        });
                      },
                      get disabled() {
                        return T();
                      },
                      get icon() {
                        return u(V, {
                          name: `outline-trash`,
                          size: `small`
                        });
                      },
                      onClick: () => B(`one`, [e()])
                    })];
                  },
                  get children() {
                    var e = Ec();
                    return v(e, () => n.t(`workspace.lifecycle.deleting`)), e;
                  }
                })), v(o, u(c, {
                  get when() {
                    return t().length > 0;
                  },
                  get children() {
                    var e = Dc();
                    return v(e, u(s, {
                      get each() {
                        return t();
                      },
                      children: e => (() => {
                        var n = Ac(),
                          r = n.firstChild;
                        return v(r, () => tn(e)), v(n, u(c, {
                          get when() {
                            return S(() => t().length > 1)() ? ue(e) : void 0;
                          },
                          children: e => (() => {
                            var t = jc();
                            return v(t, e), t;
                          })()
                        }), null), n;
                      })()
                    })), e;
                  }
                }), null), m(() => y(a, `data-removing`, r().collapsing)), a;
              })();
            }
          })];
        }
      })), m(() => y(r, `data-empty`, L().length === 0)), t;
    })()];
  };
function Lc(e) {
  let [t, n] = o(!1),
    r = () => pt(e.directory);
  return u(Nt, {
    get value() {
      return e.directory;
    },
    placement: `top-start`,
    get disabled() {
      return !t();
    },
    contentClass: `max-w-[calc(100vw-32px)] break-all`,
    get children() {
      var i = Mc(),
        a = i.firstChild,
        o = a.nextSibling;
      return C(e => Et(e, () => n(e.scrollWidth > e.clientWidth)), i), v(a, () => e.directory.slice(0, -r().length)), v(o, r), m(n => {
        var r = t() ? 0 : void 0,
          a = e.directory;
        return r !== n.e && y(i, `tabindex`, n.e = r), a !== n.t && y(i, `aria-label`, n.t = a), n;
      }, {
        e: void 0,
        t: void 0
      }), i;
    }
  });
}
function Rc(e) {
  let t = U(),
    n = W(),
    r = () => {
      e.onDelete(), t.close();
    };
  return u(Tt, {
    fit: !0,
    get children() {
      return [u(xt, {
        get children() {
          return u(Ct, {
            get title() {
              return e.title;
            },
            get description() {
              return (() => {
                var t = Nc(),
                  n = t.firstChild,
                  r = n.nextSibling;
                return v(n, () => e.confirmation), v(r, () => e.warning), t;
              })();
            }
          });
        }
      }), u(wt, {
        get children() {
          return [u(G, {
            type: `button`,
            variant: `neutral`,
            autofocus: !0,
            onClick: () => t.close(),
            get children() {
              return n.t(`common.cancel`);
            }
          }), u(G, {
            type: `button`,
            variant: `danger`,
            onClick: r,
            get children() {
              return n.t(`settings.workspaces.delete.button`);
            }
          })];
        }
      })];
    }
  });
}
function zc(e) {
  let t = U(),
    n = W(),
    r = () => e.view.failed ? [n.t(`workspace.status.error`)] : e.view.inspection ? e.inspectionMessages(e.view.inspection) : [],
    i = () => {
      e.onDelete(), t.close();
    };
  return u(Tt, {
    fit: !0,
    get children() {
      return [u(xt, {
        get children() {
          return u(Ct, {
            get title() {
              return n.t(`workspace.delete.confirm`, {
                name: pt(e.directory)
              });
            },
            get description() {
              return (() => {
                var t = Pc(),
                  i = t.firstChild,
                  a = i.firstChild,
                  o = a.nextSibling,
                  c = i.nextSibling;
                return v(a, () => n.t(e.view.checking ? `workspace.status.checking` : `workspace.delete.location`)), v(o, () => e.directory), v(c, () => n.t(`settings.workspaces.delete.warning`)), v(t, u(s, {
                  get each() {
                    return r();
                  },
                  children: e => (() => {
                    var t = Fc();
                    return v(t, e), t;
                  })()
                }), null), t;
              })();
            }
          });
        }
      }), u(wt, {
        get children() {
          return [u(G, {
            type: `button`,
            variant: `neutral`,
            autofocus: !0,
            onClick: () => t.close(),
            get children() {
              return n.t(`common.cancel`);
            }
          }), u(c, {
            get when() {
              return e.view.failed;
            },
            get children() {
              return u(G, {
                type: `button`,
                variant: `neutral`,
                onClick: () => e.onRetry(),
                get children() {
                  return n.t(`common.retry`);
                }
              });
            }
          }), u(G, {
            type: `button`,
            variant: `danger`,
            get disabled() {
              return !e.view.canDelete;
            },
            onClick: i,
            get children() {
              return n.t(`workspace.delete.button`);
            }
          })];
        }
      })];
    }
  });
}
var Bc = e => {
    let t = W(),
      n = st(),
      r = Xt(),
      i = xe().ctx,
      a = () => [e.project.worktree, ...(e.project.sandboxes ?? [])],
      o = () => i.projects.used().some(t => ft(t.worktree) === ft(e.project.worktree)),
      s = () => a().some(e => i.notification.project.hasUnread(e)),
      l = () => {
        a().forEach(e => i.notification.project.markViewed(e));
      },
      d = () => {
        e.onAdd?.(), i.projects.touch(e.project.worktree);
      };
    return u(K, {
      gutter: 4,
      modal: !1,
      placement: `bottom-end`,
      get open() {
        return e.open;
      },
      get onOpenChange() {
        return e.onOpenChange;
      },
      get children() {
        return [u(K.Trigger, {
          as: Ot,
          variant: `ghost-muted`,
          get size() {
            return e.size ?? `small`;
          },
          get class() {
            return e.class;
          },
          get icon() {
            return u(V, {
              name: `outline-dots`
            });
          },
          get "aria-label"() {
            return t.t(`common.moreOptions`);
          }
        }), u(K.Portal, {
          get children() {
            return u(K.Content, {
              get children() {
                return [u(c, {
                  get when() {
                    return !o();
                  },
                  get children() {
                    return u(K.Item, {
                      onSelect: d,
                      get children() {
                        return t.t(`home.project.add`);
                      }
                    });
                  }
                }), u(c, {
                  get when() {
                    return e.onEdit;
                  },
                  keyed: !0,
                  children: e => u(K.Item, {
                    onSelect: e,
                    get children() {
                      return t.t(`common.edit`);
                    }
                  })
                }), u(c, {
                  get when() {
                    return e.onRename;
                  },
                  keyed: !0,
                  children: e => u(K.Item, {
                    onSelect: e,
                    get children() {
                      return t.t(`common.rename`);
                    }
                  })
                }), u(c, {
                  get when() {
                    return r.available(e.server);
                  },
                  get children() {
                    return u(K.Item, {
                      onSelect: () => r.reveal(e.server, e.project),
                      get children() {
                        return t.t(un(n.os ?? `unknown`).actionLabel);
                      }
                    });
                  }
                }), u(c, {
                  get when() {
                    return o();
                  },
                  get children() {
                    return u(K.Item, {
                      get disabled() {
                        return !s();
                      },
                      onSelect: l,
                      get children() {
                        return t.t(`sidebar.project.clearNotifications`);
                      }
                    });
                  }
                })];
              }
            });
          }
        })];
      }
    });
  },
  Vc = g(`<button type=button class="flex h-full min-w-0 flex-1 items-center gap-2 rounded-[4px] bg-transparent text-start focus-visible:outline-none focus-visible:[box-shadow:inset_0_0_0_1px_var(--v2-border-border-focus)]"><bdi class="truncate text-[13px] font-[530] leading-5 tracking-[-0.04px] text-v2-text-text-base">`),
  Hc = g(`<div class=settings-project-row-shell><div role=listitem data-component=settings-project-card class=settings-project-card>`),
  Uc = g(`<div class="flex h-full min-w-0 flex-1 items-center gap-2">`);
function Wc(e) {
  let t = W(),
    r = xe().ctx,
    i,
    a;
  n(() => {
    i && e.onMount?.(i);
  });
  let o = Sn({
    blurPolicy: `cancel`,
    current: () => kt(e.project),
    input: () => a,
    trigger: () => i,
    onSave: async n => {
      let i = n === pt(e.project.worktree) ? `` : n;
      return (e.project.id && e.project.id !== `global` ? r.sdk.api.project.update({
        projectID: e.project.id,
        name: i
      }).then(e => r.sync.project.update(e)) : Promise.resolve(r.sync.project.meta(e.project.worktree, {
        name: i
      }))).then(() => !0).catch(e => (A({
        variant: `error`,
        title: t.t(`common.requestFailed`),
        description: ae(e, t.t(`common.requestFailed`))
      }), !1));
    },
    onTimeout: () => A({
      title: t.t(`common.requestFailed`),
      description: t.t(`home.sessions.load.timeout`)
    })
  });
  return (() => {
    var n = Hc(),
      r = n.firstChild;
    return v(r, u(c, {
      get when() {
        return !o.open();
      },
      get fallback() {
        return (() => {
          var n = Uc();
          return v(n, u(rt, {
            get project() {
              return e.project;
            },
            class: `shrink-0`
          }), null), v(n, u(sn, {
            ref(e) {
              var t = a;
              typeof t == `function` ? t(e) : a = e;
            },
            get "aria-label"() {
              return t.t(`common.rename`);
            },
            dir: `auto`,
            get value() {
              return o.draft();
            },
            get readOnly() {
              return o.saving();
            },
            get "aria-busy"() {
              return o.saving() || void 0;
            },
            class: `w-full text-[13px] font-[530] leading-5 tracking-[-0.04px] text-v2-text-text-base outline-none`,
            style: {
              "border-radius": `0`,
              "text-align": `start`
            },
            onInput: e => o.input(e.currentTarget.value),
            get onKeyDown() {
              return o.keyDown;
            },
            get onBlur() {
              return o.blur;
            }
          }), null), n;
        })();
      },
      get children() {
        return [(() => {
          var t = Vc(),
            n = t.firstChild;
          t.$$click = () => e.onOpen(e.project);
          var r = i;
          return typeof r == `function` ? C(r, t) : i = t, v(t, u(rt, {
            get project() {
              return e.project;
            },
            class: `shrink-0`
          }), n), v(n, () => kt(e.project)), m(n => {
            var r = kt(e.project),
              i = e.project.worktree;
            return r !== n.e && y(t, `aria-label`, n.e = r), i !== n.t && y(t, `title`, n.t = i), n;
          }, {
            e: void 0,
            t: void 0
          }), t;
        })(), u(Bc, {
          get server() {
            return e.server;
          },
          get project() {
            return e.project;
          },
          get open() {
            return o.menuOpen();
          },
          get onOpenChange() {
            return o.setMenu;
          },
          onEdit: () => e.onOpen(e.project),
          onRename: () => o.start(kt(e.project)),
          get onAdd() {
            return e.onAdd;
          }
        })];
      }
    })), m(() => y(r, `data-menu`, o.menuOpen() ? `true` : void 0)), n;
  })();
}
b([`click`]);
var Gc = g(`<div class=settings-tab-header><div class=settings-tab-header-row><div class="flex min-w-0 flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted"></span></div><div class=settings-tab-header-actions>`),
  Kc = g(`<div role=list class=settings-project-list>`),
  qc = g(`<button type=button class="settings-models-group-trigger project-settings-shared-trigger"><span class=settings-models-group-chevron></span><span class=project-settings-shared-label><span class=settings-models-group-title></span><span class=project-settings-shared-count>`),
  Jc = g(`<div class="flex flex-col gap-3">`),
  Yc = g(`<div class=settings-tab-body>`),
  Xc = g(`<div data-component=settings-project-empty-card class="settings-project-empty-card flex flex-col items-center gap-2 py-24 text-center"><div class="text-13-medium text-v2-text-text-base"></div><div class="text-13-regular text-v2-text-text-muted">`),
  Zc = g(`<div class=settings-tab-search-empty>`),
  Qc = g(`<div class="py-12 text-center text-v2-text-text-muted text-13-regular">`),
  $c = g(`<h3 class="text-13-medium text-v2-text-text-muted">`),
  el = e => {
    let t = W(),
      n = xe().ctx,
      r = Ye(),
      [i, a] = ke({
        filter: ``,
        others: !1
      }),
      o,
      s = h(() => n.projects.unique()),
      l = h(() => new Set(n.projects.used().map(e => e.id))),
      d = h(() => s().filter(e => !l().has(e.id))),
      f = h(() => s().length > 7 || d().length > 0),
      g = h(() => f() ? i.filter.trim().toLowerCase() : ``),
      _ = h(() => s().filter(e => !g() || [kt(e), e.worktree].some(e => e.toLowerCase().includes(g())))),
      b = h(() => _().filter(e => l().has(e.id))),
      x = h(() => _().filter(e => !l().has(e.id)));
    p(() => {
      f() || a(`filter`, ``);
    });
    let C = () => r({
      server: e.server,
      title: t.t(`command.project.open`),
      multiple: !0,
      onSelect: t => {
        let r = pe(t);
        qt(n, r).then(t => {
          t && r.length === 1 && e.onOpenProject(t);
        });
      }
    });
    return [(() => {
      var n = Gc(),
        r = n.firstChild.firstChild,
        o = r.firstChild,
        l = o.nextSibling,
        d = r.nextSibling;
      return v(o, () => t.t(`settings.projects.title`)), v(l, () => t.t(`settings.projects.description`)), v(d, u(c, {
        get when() {
          return s().length > 0;
        },
        get children() {
          return u(G, {
            variant: `ghost-muted`,
            icon: `plus`,
            onClick: C,
            get children() {
              return t.t(`home.project.add`);
            }
          });
        }
      }), null), v(d, () => e.headerAction, null), v(n, u(c, {
        get when() {
          return f();
        },
        get children() {
          return u(si, {
            get value() {
              return i.filter;
            },
            get active() {
              return e.active;
            },
            onInput: e => a(`filter`, e),
            get placeholder() {
              return t.t(`settings.projects.search.placeholder`);
            }
          });
        }
      }), null), m(() => n.classList.toggle(`settings-tab-header--stacked`, !!f())), n;
    })(), (() => {
      var n = Yc();
      return v(n, u(c, {
        get when() {
          return _().length > 0;
        },
        get fallback() {
          return u(c, {
            get when() {
              return S(() => !i.filter.trim())() && s().length === 0;
            },
            get fallback() {
              return u(c, {
                get when() {
                  return i.filter.trim();
                },
                get fallback() {
                  return (() => {
                    var e = Qc();
                    return v(e, () => t.t(`settings.projects.empty`)), e;
                  })();
                },
                get children() {
                  var e = Zc();
                  return v(e, u(_n, {
                    get query() {
                      return i.filter;
                    }
                  })), e;
                }
              });
            },
            get children() {
              var e = Xc(),
                n = e.firstChild,
                r = n.nextSibling;
              return v(e, u(V, {
                name: `folder`,
                size: `large`,
                class: `mb-2 text-v2-icon-icon-muted`
              }), n), v(n, () => t.t(`settings.projects.empty.title`)), v(r, () => t.t(`settings.projects.empty.description`)), v(e, u(G, {
                variant: `neutral`,
                icon: `plus`,
                class: `mt-6`,
                onClick: C,
                get children() {
                  return t.t(`home.project.add`);
                }
              }), null), e;
            }
          });
        },
        get children() {
          var n = Jc();
          return v(n, u(c, {
            get when() {
              return b().length > 0;
            },
            get children() {
              var t = Kc();
              return v(t, u(Ve, {
                get each() {
                  return b();
                },
                by: `worktree`,
                children: t => u(Wc, {
                  get project() {
                    return t();
                  },
                  get server() {
                    return e.server;
                  },
                  get onOpen() {
                    return e.onOpenProject;
                  },
                  onMount: e => {
                    o === t().worktree && (o = void 0, requestAnimationFrame(() => e.focus()));
                  }
                })
              })), t;
            }
          }), null), v(n, u(c, {
            get when() {
              return x().length > 0;
            },
            get children() {
              return [u(c, {
                get when() {
                  return !g();
                },
                get fallback() {
                  return (() => {
                    var e = $c();
                    return v(e, () => t.t(`settings.projects.other`)), e;
                  })();
                },
                get children() {
                  var e = qc(),
                    n = e.firstChild,
                    r = n.nextSibling.firstChild,
                    o = r.nextSibling;
                  return e.$$click = () => a(`others`, e => !e), v(n, u(V, {
                    name: `fill-triangle-down`,
                    size: `small`,
                    get classList() {
                      return {
                        "project-settings-shared-chevron": !0,
                        open: i.others
                      };
                    }
                  })), v(r, () => t.t(`settings.projects.other`)), v(o, () => d().length), m(n => {
                    var r = t.t(`settings.projects.other`),
                      a = i.others;
                    return r !== n.e && y(e, `aria-label`, n.e = r), a !== n.t && y(e, `aria-expanded`, n.t = a), n;
                  }, {
                    e: void 0,
                    t: void 0
                  }), e;
                }
              }), u(c, {
                get when() {
                  return i.others || g();
                },
                get children() {
                  var t = Kc();
                  return v(t, u(Ve, {
                    get each() {
                      return x();
                    },
                    by: `worktree`,
                    children: t => u(Wc, {
                      get project() {
                        return t();
                      },
                      get server() {
                        return e.server;
                      },
                      get onOpen() {
                        return e.onOpenProject;
                      },
                      onAdd: () => o = t().worktree
                    })
                  })), t;
                }
              })];
            }
          }), null), n;
        }
      })), n;
    })()];
  };
b([`click`]);
function tl(e) {
  return e.id ? e.id : e.source.type === `package` ? e.source.target : e.source.type === `local` ? e.source.path : e.source.type;
}
function nl(e) {
  return e.flatMap(e => e.source.type === `builtin` ? [] : [tl(e)]);
}
var rl = g(`<div class=settings-extension-row><div class=settings-extension-lead><span class="settings-extension-name truncate">`),
  il = g(`<div class=settings-extension-trailing>`),
  al = g(`<span class="text-11-regular text-v2-text-text-muted">`),
  ol = g(`<span class=settings-server-dialog-error>`),
  sl = g(`<div class=settings-extension-row><div class=settings-extension-lead><div class="flex min-w-0 flex-col gap-0.5"><div class=settings-provider-main><bdi dir=ltr class="settings-extension-name truncate"></bdi></div></div></div><div class=settings-servers-actions>`),
  cl = g(`<span class="w-6 shrink-0"aria-hidden=true>`),
  ll = g(`<p class="text-11-regular text-v2-text-text-muted">`),
  ul = g(`<div class="flex min-w-0 flex-col items-start gap-1"><pre class="settings-server-dialog-error whitespace-pre-wrap">`);
function dl(e) {
  let t = W(),
    n = () => e.plugins.filter(e => e.source.type !== `builtin`);
  return u(c, {
    get when() {
      return e.own;
    },
    get fallback() {
      return u(J, {
        variant: `catalog`,
        get children() {
          return u(s, {
            get each() {
              return n();
            },
            children: n => (() => {
              var r = rl(),
                i = r.firstChild,
                a = i.firstChild;
              return v(i, u(V, {
                name: `cube`,
                class: `text-v2-icon-icon-muted shrink-0`
              }), a), v(a, () => tl(n)), v(r, u(c, {
                get when() {
                  return e.onRemove;
                },
                children: e => (() => {
                  var r = il();
                  return v(r, u(G, {
                    size: `small`,
                    variant: `ghost-muted`,
                    onClick: () => e()(tl(n)),
                    get children() {
                      return t.t(`gb.ext.remove`);
                    }
                  })), r;
                })()
              }), null), r;
            })()
          });
        }
      });
    },
    get children() {
      return u(fl, {
        get plugins() {
          return n();
        },
        get onRemove() {
          return e.onRemove;
        }
      });
    }
  });
}
function fl(e) {
  let t = W(),
    n = j(),
    r = st().plugins,
    i = Qt(),
    a = e => en.some(t => t.id === e),
    o = (e, t) => n.installed().find(n => n.id === e && n.builtin === (t === `builtin`)),
    l = e => !a(e) && n.definitions().some(t => t.id === e),
    d = e => {
      if (!e) return;
      if (i().includes(e)) return `reserved`;
      let t = o(e, `config`);
      if (t?.unsupported) return `unsupported`;
      if (t?.error !== void 0 && !l(e)) return `unreadable`;
      if (t || l(e)) return `loaded`;
    },
    f = h(() => {
      let t = new Set(e.plugins.flatMap(e => e.id ? [e.id] : []));
      return [...new Set([...n.definitions().flatMap(e => a(e.id) ? [] : [e.id]), ...n.installed().flatMap(e => e.builtin ? [] : [e.id]), ...i()])].filter(e => !t.has(e));
    }),
    p = (e, t) => n.failure(e)?.error ?? o(e, t)?.error,
    m = h(() => n.definitions().flatMap(e => a(e.id) && p(e.id, `builtin`) !== void 0 ? [e.id] : [])),
    g = (e, r) => {
      let i = n.status(e) ?? `loading`;
      if (i === `failed` || i === `active` && o(e, r)?.error) return t.t(`settings.plugins.status.failed`);
      if (i !== `active` && i !== `disabled`) return t.t(`settings.plugins.status.loading`);
    },
    _ = e => void e?.catch(e => A({
      variant: `error`,
      title: Fe(e, `code`) && e.code === `notFound` ? t.t(`settings.plugins.error.notFound`) : t.t(`common.requestFailed`)
    })),
    y = (e, t) => _(t ? r?.manager.enable(e) : r?.manager.disable(e)),
    b = e => {
      n.reload(e), _(r?.manager.reload(e));
    },
    x = n => {
      let r = () => n.builtin ? `loaded` : d(n.id),
        i = n.builtin ? `builtin` : `config`,
        a = () => r() === `loaded` ? n.id : void 0;
      return (() => {
        var s = sl(),
          l = s.firstChild,
          d = l.firstChild,
          f = d.firstChild,
          m = f.firstChild,
          h = l.nextSibling;
        return v(l, u(V, {
          name: `cube`,
          class: `text-v2-icon-icon-muted shrink-0`
        }), d), v(m, () => n.name), v(f, u(c, {
          get when() {
            return a();
          },
          children: e => [u(c, {
            get when() {
              return n.builtin;
            },
            get children() {
              return u(q, {
                get children() {
                  return t.t(`settings.plugins.builtin`);
                }
              });
            }
          }), u(c, {
            get when() {
              return o(e(), i)?.server;
            },
            get children() {
              return u(q, {
                get children() {
                  return t.t(`settings.plugins.part.server`);
                }
              });
            }
          }), u(c, {
            get when() {
              return o(e(), i)?.tui;
            },
            get children() {
              return u(q, {
                get children() {
                  return t.t(`settings.plugins.part.tui`);
                }
              });
            }
          }), u(c, {
            get when() {
              return g(e(), i);
            },
            children: e => (() => {
              var t = al();
              return v(t, e), t;
            })()
          })]
        }), null), v(d, u(c, {
          get when() {
            return a();
          },
          children: e => u(c, {
            get when() {
              return p(e(), i);
            },
            children: e => u(pl, {
              get error() {
                return e();
              }
            })
          })
        }), null), v(d, u(c, {
          get when() {
            return r() === `unsupported`;
          },
          get children() {
            var e = al();
            return v(e, () => t.t(`settings.plugins.unsupported`)), e;
          }
        }), null), v(d, u(c, {
          get when() {
            return S(() => !!(r() === `unreadable` && n.id))() && o(n.id, i)?.error;
          },
          children: e => u(pl, {
            get error() {
              return e();
            }
          })
        }), null), v(d, u(c, {
          get when() {
            return r() === `reserved`;
          },
          get children() {
            var e = ol();
            return v(e, () => t.t(`settings.plugins.reserved`)), e;
          }
        }), null), v(h, u(c, {
          get when() {
            return S(() => !n.builtin)() && e.onRemove;
          },
          children: e => u(G, {
            size: `small`,
            variant: `ghost-muted`,
            onClick: () => e()(n.name),
            get children() {
              return t.t(`gb.ext.remove`);
            }
          })
        }), null), v(h, u(c, {
          get when() {
            return a();
          },
          children: e => [u(G, {
            size: `small`,
            variant: `ghost`,
            onClick: () => b(e()),
            get children() {
              return t.t(`settings.plugins.reload`);
            }
          }), u(c, {
            get when() {
              return !n.builtin;
            },
            get fallback() {
              return cl();
            },
            get children() {
              return u(Y, {
                hideLabel: !0,
                get checked() {
                  return o(e(), i)?.enabled ?? !0;
                },
                onChange: t => y(e(), t),
                get children() {
                  return e();
                }
              });
            }
          })]
        }), null), s;
      })();
    };
  return [u(J, {
    variant: `catalog`,
    get children() {
      return [u(s, {
        get each() {
          return e.plugins;
        },
        children: e => x({
          id: e.id,
          name: tl(e)
        })
      }), u(s, {
        get each() {
          return f();
        },
        children: e => x({
          id: e,
          name: e
        })
      }), u(s, {
        get each() {
          return m();
        },
        children: e => x({
          id: e,
          name: e,
          builtin: !0
        })
      })];
    }
  }), u(c, {
    get when() {
      return n.installed().some(e => !e.builtin);
    },
    get children() {
      var e = ll();
      return v(e, () => t.t(`settings.plugins.parts.note`)), e;
    }
  })];
}
function pl(e) {
  let n = W(),
    r = t(),
    [i, a] = o(!1),
    s = () => e.error.split(`
`, 1)[0],
    l = () => e.error.trimEnd().includes(`
`);
  return (() => {
    var t = ul(),
      o = t.firstChild;
    return y(o, `id`, r), v(o, (() => {
      var t = S(() => !!(i() || !l()));
      return () => t() ? e.error : s();
    })()), v(t, u(c, {
      get when() {
        return l();
      },
      get children() {
        return u(G, {
          size: `small`,
          variant: `ghost-muted`,
          class: `settings-plugin-error-toggle`,
          get "aria-expanded"() {
            return i();
          },
          "aria-controls": r,
          onClick: () => a(e => !e),
          get children() {
            return n.t(i() ? `settings.plugins.error.hide` : `settings.plugins.error.show`);
          }
        });
      }
    }), null), t;
  })();
}
var ml = 15e3;
function hl() {
  return {
    status: `idle`,
    issued: 0
  };
}
function gl(e, t) {
  if (e.status === `disposed`) return {
    state: e,
    effects: []
  };
  if (t.type === `disposed`) return {
    state: {
      status: `disposed`
    },
    effects: e.status === `loading` || e.status === `refreshing` ? [bl(e.attempt)] : []
  };
  if (t.type === `target.synced`) {
    if (e.status !== `idle` && Object.is(e.key, t.key)) return {
      state: e,
      effects: []
    };
    let n = vl(e.issued, t.key);
    return e.status === `loading` || e.status === `refreshing` ? {
      state: n.state,
      effects: [bl(e.attempt), ...n.effects]
    } : n;
  }
  if (e.status === `idle`) return {
    state: e,
    effects: []
  };
  if (t.type === `invalidated`) return e.status === `ready` ? yl(e.issued, e.key, e.value) : e.status === `error` ? vl(e.issued, e.key) : e.queued ? {
    state: e,
    effects: []
  } : {
    state: {
      ...e,
      queued: !0
    },
    effects: []
  };
  if (t.type === `retry.requested`) return e.status === `error` ? vl(e.issued, e.key) : {
    state: e,
    effects: []
  };
  if (e.status !== `loading` && e.status !== `refreshing` || e.attempt !== t.attempt) return {
    state: e,
    effects: []
  };
  let n = bl(e.attempt);
  if (t.type === `load.succeeded`) {
    let r = e.queued ? yl(e.issued, e.key, t.value) : {
      state: {
        status: `ready`,
        issued: e.issued,
        key: e.key,
        value: t.value
      },
      effects: []
    };
    return {
      state: r.state,
      effects: [n, ...r.effects]
    };
  }
  if (e.queued) {
    let t = e.status === `refreshing` ? yl(e.issued, e.key, e.value) : vl(e.issued, e.key);
    return {
      state: t.state,
      effects: [n, ...t.effects]
    };
  }
  return {
    state: e.status === `refreshing` ? {
      status: `ready`,
      issued: e.issued,
      key: e.key,
      value: e.value
    } : {
      status: `error`,
      issued: e.issued,
      key: e.key
    },
    effects: [n]
  };
}
function _l(e, t) {
  return e.status === `idle` || e.status === `disposed` || !Object.is(e.key, t) ? {
    status: `loading`
  } : e.status === `ready` || e.status === `refreshing` ? {
    status: `ready`,
    value: e.value
  } : e.status === `error` ? {
    status: `error`
  } : {
    status: `loading`
  };
}
function vl(e, t) {
  let n = e + 1;
  return {
    state: {
      status: `loading`,
      issued: n,
      attempt: n,
      key: t,
      queued: !1
    },
    effects: [{
      type: `run`,
      attempt: n,
      key: t,
      timeoutMs: ml
    }]
  };
}
function yl(e, t, n) {
  let r = e + 1;
  return {
    state: {
      status: `refreshing`,
      issued: r,
      attempt: r,
      key: t,
      value: n,
      queued: !1
    },
    effects: [{
      type: `run`,
      attempt: r,
      key: t,
      timeoutMs: ml
    }]
  };
}
function bl(e) {
  return {
    type: `abort`,
    attempt: e
  };
}
var xl = g(`<div class=project-settings-extension-section-copy role=status><span class=project-settings-extension-empty-description>`);
function Sl(e) {
  let t = M(),
    [n, s] = o(hl()),
    c = new Map(),
    l = e => {
      let t = r(n),
        i = gl(t, e);
      i.state !== t && s(() => i.state), i.effects.forEach(u);
    },
    u = t => {
      if (t.type === `abort`) {
        let e = c.get(t.attempt);
        c.delete(t.attempt), clearTimeout(e?.timer), e?.controller.abort();
        return;
      }
      let n = t.attempt,
        r = new AbortController();
      c.set(n, {
        controller: r,
        timer: setTimeout(() => l({
          type: `load.timed-out`,
          attempt: n
        }), t.timeoutMs)
      }), Promise.try(() => e.task(t.key, r.signal)).then(e => l({
        type: `load.succeeded`,
        attempt: n,
        value: e
      }), () => l({
        type: `load.failed`,
        attempt: n
      }));
    };
  return p(() => {
    let t = e.key();
    r(() => l({
      type: `target.synced`,
      key: t
    }));
  }), p(i(() => t.connection.status() === `connected`, (e, t) => {
    e && t === !1 && l({
      type: `invalidated`
    });
  })), a(() => l({
    type: `disposed`
  })), {
    view: h(() => _l(n(), e.key())),
    retry: () => l({
      type: `retry.requested`
    }),
    invalidate: () => l({
      type: `invalidated`
    })
  };
}
function Cl(e) {
  return (() => {
    var t = xl(),
      n = t.firstChild;
    return v(n, () => e.message), v(t, u(G, {
      variant: `ghost-muted`,
      onClick: () => e.onRetry(),
      get children() {
        return e.retry;
      }
    }), null), t;
  })();
}
var wl = `https://opencode.ai/console`,
  Tl = Ne(Me(Re({
    w: Le
  })));
function El(e, t = e) {
  let n = new Map();
  e.forEach(e => {
    e.type === `document` && Object.entries(e.info.mcp?.servers ?? {}).forEach(([e, t]) => {
      let r = Al(t);
      r && n.set(e, r);
    });
  });
  let r = new Map(t.flatMap(e => e.type === `document` ? Object.entries(e.info.mcp?.servers ?? {}) : []));
  return [...n].toSorted(([e], [t]) => e.localeCompare(t)).map(([e, t]) => {
    let n = r.get(e),
      i = n && Al(n);
    return {
      name: e,
      ...t,
      overridden: i?.server !== t.server || i?.slug !== t.slug
    };
  });
}
function Dl(e) {
  let t = e.find(e => e.workspace);
  return t?.workspace ? {
    server: t.server,
    workspace: t.workspace
  } : void 0;
}
function Ol(e) {
  if (!e.workspace) return {
    manage: e.server,
    connect: e.server
  };
  let t = `${e.server}/${encodeURIComponent(e.workspace)}/extensions`;
  return {
    manage: `${t}/mcp/${encodeURIComponent(e.slug)}`,
    connect: `${t}?connect=${encodeURIComponent(e.slug)}`
  };
}
function kl(e, t, n) {
  if (!n) return;
  let r = /^skill:\/\/([^/]+)\//.exec(e.path)?.[1];
  if (!(!r || [`opencode`, `report`, `browser`].includes(e.id))) return t ? `${t.server}/${encodeURIComponent(t.workspace)}/extensions?kind=skills&search=${encodeURIComponent(r)}` : wl;
}
function Al(e) {
  if (e.type !== `remote` || e.oauth !== !1 || !URL.canParse(e.url)) return;
  let t = new URL(e.url),
    n = /^(.*)\/api\/integration-gateway\/([^/]+)\/mcp$/.exec(t.pathname);
  if (n) return {
    server: `${t.origin}${n[1]}`,
    slug: n[2],
    workspace: jl(e.headers),
    needsConnection: e.protocol === `2026-07-28`
  };
}
function jl(e) {
  let t = Object.entries(e ?? {}).find(([e]) => e.toLowerCase() === `authorization`)?.[1],
    n = /^Bearer ocgw_([^.]+)\./.exec(t ?? ``)?.[1];
  if (!n) return;
  let r = Pe(Ie(n));
  if (r !== void 0) return ze(Tl(r))?.w;
}
var Ml = g(`<button type=button class=settings-console-name><span>`),
  Nl = g(`<button type=button class=settings-mcp-source><span class=truncate>`);
function Pl(e) {
  let t = M(),
    n = he(),
    r = () => {
      let t = e();
      return t ? {
        directory: t
      } : n.location.default();
    },
    i = Sl({
      key: () => `${t.scope}\0${e() ?? ``}`,
      task: async (n, r) => {
        let i = e(),
          [a, o] = await Promise.all([t.api.config.get(void 0, {
            signal: r
          }), i ? t.api.config.get({
            location: {
              directory: i
            }
          }, {
            signal: r
          }) : void 0]);
        return El(a, o ?? a);
      }
    });
  a(t.event.on(`config.updated`, () => i.invalidate())), p(() => {
    t.connection.status() === `connected` && n.location.integration.sync(r()).catch(() => void 0);
  });
  let o = () => !!n.location.integration.list(r())?.find(e => e.id === `opencode`)?.connections.some(e => e.type === `credential`),
    s = () => {
      let e = i.view();
      return e.status === `ready` ? e.value : [];
    },
    c = e => s().find(t => t.name === e),
    l = e => {
      let t = c(e);
      return t && !t.overridden ? t : void 0;
    },
    u = e => {
      let t = c(e);
      return t && Ol(t);
    };
  return {
    view: i.view,
    retry: i.retry,
    mcp: c,
    managed: l,
    links: u,
    connect: e => l(e)?.needsConnection ? u(e)?.connect : void 0,
    skill: e => kl(e, Dl(s()), o())
  };
}
function Fl(e) {
  let t = W(),
    n = st();
  return (() => {
    var r = Ml(),
      i = r.firstChild;
    return r.$$click = () => n.openExternal(e.href), v(i, () => e.name), v(r, u(V, {
      name: `arrow-up-right`
    }), null), m(n => {
      var a = t.t(`settings.extensions.console.manage`, {
          name: e.name
        }),
        o = `settings-extension-name truncate ${e.class ?? ``}`;
      return a !== n.e && y(r, `aria-label`, n.e = a), o !== n.t && _(i, n.t = o), n;
    }, {
      e: void 0,
      t: void 0
    }), r;
  })();
}
function Il(e) {
  let t = W(),
    n = st();
  return (() => {
    var r = Nl(),
      i = r.firstChild;
    return r.$$click = () => n.openExternal(e.href), v(i, () => t.t(`settings.extensions.console.replaced`)), v(r, u(V, {
      name: `arrow-up-right`
    }), null), m(() => y(r, `aria-label`, t.t(`settings.extensions.console.manage`, {
      name: e.name
    }))), r;
  })();
}
b([`click`]);
var Ll = g(`<div class="grid grid-cols-1 gap-3 sm:grid-cols-2"><label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=text placeholder=filesystem class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus disabled:opacity-60"></label><label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><select class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus"><option value=local></option><option value=remote>`),
  Rl = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=text class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  zl = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=text placeholder=C:\\projects class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  Bl = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><textarea rows=3 placeholder="API_TOKEN=..."class="w-full rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base p-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  Vl = g(`<div class=flex-1>`),
  Hl = g(`<div class="rounded-[6px] border border-v2-border-border-muted bg-v2-state-bg-danger/10 px-3 py-2 text-[12px] text-v2-state-fg-danger">`),
  Ul = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=url placeholder=https://mcp.example.com/sse class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  Wl = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><textarea rows=3 placeholder="Authorization: Bearer sk-..."class="w-full rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base p-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  Gl = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=text placeholder="opencode-plugin-name or C:\\path\\to\\plugin"class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  Kl = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><textarea rows=4 placeholder="{&quot;enabled&quot;: true}"class="w-full rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base p-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  ql = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=text placeholder=code-reviewer class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  Jl = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><input type=text placeholder="When and how the assistant should use this skill..."class="h-8 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2.5 text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  Yl = g(`<label class="flex flex-col gap-1"><span class="text-[11px] font-medium text-v2-text-text-muted"></span><textarea rows=8 placeholder="# Instructions

Describe the workflow, rules, and examples..."class="w-full rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base p-2.5 font-mono text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  Xl = g(`<div class=settings-tab-header><div class=settings-tab-header-row><div class="flex min-w-0 flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted"></span></div><div class=settings-tab-header-actions>`),
  Zl = g(`<div class=settings-section><div class="flex items-center justify-between gap-2"><span class="settings-extension-heading text-13-medium">`),
  Ql = g(`<p class=project-settings-extension-empty-description>`),
  $l = g(`<div class="settings-section mt-4"><div class="flex items-center justify-between"><span class="settings-extension-heading text-13-medium">`),
  eu = g(`<div class=settings-tab-body>`),
  tu = g(`<div class=settings-provider-empty>`),
  nu = g(`<div class="settings-extension-row settings-mcp-row"><div class=settings-extension-lead><span class=settings-mcp-status><span class=mcp-status-dot aria-hidden=true></span></span></div><div class=settings-extension-trailing>`),
  ru = g(`<span class=sr-only>`),
  iu = g(`<div class="settings-extension-row settings-mcp-row"><div class="settings-extension-lead min-w-0"></div><div class=settings-extension-trailing>`),
  au = g(`<div class=settings-extension-row><div class="settings-extension-lead min-w-0"><span class="settings-extension-name truncate font-mono text-[12px]"></span></div><div class=settings-extension-trailing>`),
  ou = g(`<span class="truncate text-[11px] text-v2-text-text-muted">`),
  su = g(`<div class=settings-extension-row><div class="settings-extension-lead min-w-0"><div class="flex min-w-0 flex-col"><span class="settings-extension-name truncate"></span></div></div><div class=settings-extension-trailing>`),
  cu = g(`<div class=settings-extension-row><div class=settings-extension-lead></div><div class=settings-extension-trailing>`),
  lu = g(`<span class="settings-extension-name truncate">`),
  uu = {
    connected: `mcp.status.connected`,
    failed: `mcp.status.failed`,
    needs_auth: `mcp.status.needs_auth`,
    disabled: `mcp.status.disabled`
  };
function du(e, t) {
  let n = {};
  for (let r of e.split(/\r?\n/)) {
    let e = r.trim();
    if (!e || e.startsWith(`#`)) continue;
    let i = e.indexOf(t);
    if (i <= 0) continue;
    let a = e.slice(0, i).trim(),
      o = e.slice(i + 1).trim();
    a && (n[a] = o);
  }
  return Object.keys(n).length > 0 ? n : void 0;
}
function fu(e, t) {
  return e ? Object.entries(e).map(([e, n]) => `${e}${t}${n}`).join(`
`) : ``;
}
var pu = e => {
    let t = U(),
      n = W(),
      [r, i] = o(e.initial?.name ?? ``),
      [a, s] = o(e.initial?.type ?? `local`),
      [l, d] = o(e.initial?.type === `local` ? e.initial.command.join(` `) : ``),
      [f, p] = o(e.initial?.type === `local` ? e.initial.cwd ?? `` : ``),
      [h, g] = o(e.initial?.type === `local` ? fu(e.initial.environment, `=`) : ``),
      [_, b] = o(e.initial?.type === `remote` ? e.initial.url : ``),
      [x, C] = o(e.initial?.type === `remote` ? fu(e.initial.headers, `: `) : ``),
      [w, T] = o(!1),
      [E, D] = o(),
      O = async () => {
        T(!0), D(void 0);
        try {
          let i = a() === `local` ? {
              name: r().trim(),
              type: `local`,
              command: l().trim(),
              cwd: f().trim() || void 0,
              environment: du(h(), `=`)
            } : {
              name: r().trim(),
              type: `remote`,
              url: _().trim(),
              headers: du(x(), `:`)
            },
            o = await fetch(new URL(`/_larpcode/extensions/mcp`, e.url), {
              method: `POST`,
              headers: {
                ...e.headers,
                "content-type": `application/json`
              },
              body: JSON.stringify(i)
            }),
            s = await o.json().catch(() => null);
          if (!o.ok || !s?.ok) throw Error(s?.error?.message ?? `HTTP ${o.status}`);
          A({
            variant: `success`,
            icon: `circle-check`,
            title: r().trim(),
            description: n.t(`gb.ext.saved`)
          }), e.onSaved(), t.close();
        } catch (e) {
          D(e instanceof Error ? e.message : String(e));
        } finally {
          T(!1);
        }
      };
    return u(Tt, {
      size: `large`,
      containerClass: `!w-[min(560px,92vw)]`,
      get children() {
        return [u(xt, {
          get children() {
            return u(Ct, {
              get title() {
                return n.t(`gb.ext.mcp.title`);
              },
              get description() {
                return n.t(`gb.ext.mcp.desc`);
              }
            });
          }
        }), u(St, {
          class: `flex flex-col gap-3 px-4 pb-2`,
          get children() {
            return [u(c, {
              get when() {
                return E();
              },
              children: e => (() => {
                var t = Hl();
                return v(t, e), t;
              })()
            }), (() => {
              var t = Ll(),
                o = t.firstChild,
                c = o.firstChild,
                l = c.nextSibling,
                u = o.nextSibling.firstChild,
                d = u.nextSibling,
                f = d.firstChild,
                p = f.nextSibling;
              return v(c, () => n.t(`gb.ext.mcp.name`)), l.$$input = e => i(e.currentTarget.value), y(l, `spellcheck`, !1), v(u, () => n.t(`gb.ext.mcp.type`)), d.addEventListener(`change`, e => s(e.currentTarget.value)), v(f, () => n.t(`gb.ext.mcp.local`)), v(p, () => n.t(`gb.ext.mcp.remote`)), m(() => l.disabled = !!e.initial), m(() => l.value = r()), m(() => d.value = a()), t;
            })(), u(c, {
              get when() {
                return a() === `local`;
              },
              get fallback() {
                return [(() => {
                  var e = Ul(),
                    t = e.firstChild,
                    r = t.nextSibling;
                  return v(t, () => n.t(`gb.ext.mcp.url`)), r.$$input = e => b(e.currentTarget.value), y(r, `spellcheck`, !1), m(() => r.value = _()), e;
                })(), (() => {
                  var e = Wl(),
                    t = e.firstChild,
                    r = t.nextSibling;
                  return v(t, () => n.t(`gb.ext.mcp.headers`)), r.$$input = e => C(e.currentTarget.value), y(r, `spellcheck`, !1), m(() => r.value = x()), e;
                })()];
              },
              get children() {
                return [(() => {
                  var e = Rl(),
                    t = e.firstChild,
                    r = t.nextSibling;
                  return v(t, () => n.t(`gb.ext.mcp.command`)), r.$$input = e => d(e.currentTarget.value), y(r, `spellcheck`, !1), m(() => y(r, `placeholder`, n.t(`gb.ext.mcp.commandPlaceholder`))), m(() => r.value = l()), e;
                })(), (() => {
                  var e = zl(),
                    t = e.firstChild,
                    r = t.nextSibling;
                  return v(t, () => n.t(`gb.ext.mcp.cwd`)), r.$$input = e => p(e.currentTarget.value), y(r, `spellcheck`, !1), m(() => r.value = f()), e;
                })(), (() => {
                  var e = Bl(),
                    t = e.firstChild,
                    r = t.nextSibling;
                  return v(t, () => n.t(`gb.ext.mcp.env`)), r.$$input = e => g(e.currentTarget.value), y(r, `spellcheck`, !1), m(() => r.value = h()), e;
                })()];
              }
            })];
          }
        }), u(wt, {
          get children() {
            return [Vl(), u(G, {
              variant: `ghost`,
              get disabled() {
                return w();
              },
              onClick: () => t.close(),
              get children() {
                return n.t(`gb.market.cancel`);
              }
            }), u(G, {
              variant: `submit`,
              get disabled() {
                return w();
              },
              onClick: () => void O(),
              get children() {
                return S(() => !!w())() ? n.t(`gb.ext.saving`) : n.t(`gb.ext.save`);
              }
            })];
          }
        })];
      }
    });
  },
  mu = e => {
    let t = U(),
      n = W(),
      [r, i] = o(``),
      [a, s] = o(``),
      [l, d] = o(!1),
      [f, p] = o(),
      h = async () => {
        d(!0), p(void 0);
        try {
          let i;
          if (a().trim()) {
            let e = JSON.parse(a());
            if (!e || typeof e != `object` || Array.isArray(e)) throw Error(`Options must be a valid JSON object.`);
            i = e;
          }
          let o = await fetch(new URL(`/_larpcode/extensions/plugin`, e.url), {
              method: `POST`,
              headers: {
                ...e.headers,
                "content-type": `application/json`
              },
              body: JSON.stringify({
                package: r().trim(),
                options: i
              })
            }),
            s = await o.json().catch(() => null);
          if (!o.ok || !s?.ok) throw Error(s?.error?.message ?? `HTTP ${o.status}`);
          A({
            variant: `success`,
            icon: `circle-check`,
            title: r().trim(),
            description: n.t(`gb.ext.saved`)
          }), e.onSaved(), t.close();
        } catch (e) {
          p(e instanceof Error ? e.message : String(e));
        } finally {
          d(!1);
        }
      };
    return u(Tt, {
      size: `large`,
      containerClass: `!w-[min(520px,92vw)]`,
      get children() {
        return [u(xt, {
          get children() {
            return u(Ct, {
              get title() {
                return n.t(`gb.ext.plugin.title`);
              },
              get description() {
                return n.t(`gb.ext.plugin.desc`);
              }
            });
          }
        }), u(St, {
          class: `flex flex-col gap-3 px-4 pb-2`,
          get children() {
            return [u(c, {
              get when() {
                return f();
              },
              children: e => (() => {
                var t = Hl();
                return v(t, e), t;
              })()
            }), (() => {
              var e = Gl(),
                t = e.firstChild,
                a = t.nextSibling;
              return v(t, () => n.t(`gb.ext.plugin.package`)), a.$$input = e => i(e.currentTarget.value), y(a, `spellcheck`, !1), m(() => a.value = r()), e;
            })(), (() => {
              var e = Kl(),
                t = e.firstChild,
                r = t.nextSibling;
              return v(t, () => n.t(`gb.ext.plugin.options`)), r.$$input = e => s(e.currentTarget.value), y(r, `spellcheck`, !1), m(() => r.value = a()), e;
            })()];
          }
        }), u(wt, {
          get children() {
            return [Vl(), u(G, {
              variant: `ghost`,
              get disabled() {
                return l();
              },
              onClick: () => t.close(),
              get children() {
                return n.t(`gb.market.cancel`);
              }
            }), u(G, {
              variant: `submit`,
              get disabled() {
                return l();
              },
              onClick: () => void h(),
              get children() {
                return S(() => !!l())() ? n.t(`gb.ext.saving`) : n.t(`gb.ext.save`);
              }
            })];
          }
        })];
      }
    });
  },
  hu = e => {
    let t = U(),
      n = W(),
      [r, i] = o(e.initial?.name ?? ``),
      [a, s] = o(e.initial?.description ?? ``),
      [l, d] = o(e.initial?.content ?? ``),
      [f, p] = o(!1),
      [h, g] = o(),
      _ = async () => {
        p(!0), g(void 0);
        try {
          let i = await fetch(new URL(`/_larpcode/extensions/skill`, e.url), {
              method: `POST`,
              headers: {
                ...e.headers,
                "content-type": `application/json`
              },
              body: JSON.stringify({
                slug: e.initial?.slug,
                name: r().trim(),
                description: a().trim(),
                content: l()
              })
            }),
            o = await i.json().catch(() => null);
          if (!i.ok || !o?.ok) throw Error(o?.error?.message ?? `HTTP ${i.status}`);
          A({
            variant: `success`,
            icon: `circle-check`,
            title: r().trim(),
            description: n.t(`gb.ext.saved`)
          }), e.onSaved(), t.close();
        } catch (e) {
          g(e instanceof Error ? e.message : String(e));
        } finally {
          p(!1);
        }
      };
    return u(Tt, {
      size: `large`,
      containerClass: `!w-[min(600px,92vw)]`,
      get children() {
        return [u(xt, {
          get children() {
            return u(Ct, {
              get title() {
                return n.t(`gb.ext.skill.title`);
              },
              get description() {
                return n.t(`gb.ext.skill.desc`);
              }
            });
          }
        }), u(St, {
          class: `flex flex-col gap-3 px-4 pb-2`,
          get children() {
            return [u(c, {
              get when() {
                return h();
              },
              children: e => (() => {
                var t = Hl();
                return v(t, e), t;
              })()
            }), (() => {
              var e = ql(),
                t = e.firstChild,
                a = t.nextSibling;
              return v(t, () => n.t(`gb.ext.skill.name`)), a.$$input = e => i(e.currentTarget.value), m(() => a.value = r()), e;
            })(), (() => {
              var e = Jl(),
                t = e.firstChild,
                r = t.nextSibling;
              return v(t, () => n.t(`gb.ext.skill.description`)), r.$$input = e => s(e.currentTarget.value), m(() => r.value = a()), e;
            })(), (() => {
              var e = Yl(),
                t = e.firstChild,
                r = t.nextSibling;
              return v(t, () => n.t(`gb.ext.skill.content`)), r.$$input = e => d(e.currentTarget.value), m(() => r.value = l()), e;
            })()];
          }
        }), u(wt, {
          get children() {
            return [Vl(), u(G, {
              variant: `ghost`,
              get disabled() {
                return f();
              },
              onClick: () => t.close(),
              get children() {
                return n.t(`gb.market.cancel`);
              }
            }), u(G, {
              variant: `submit`,
              get disabled() {
                return f();
              },
              onClick: () => void _(),
              get children() {
                return S(() => !!f())() ? n.t(`gb.ext.saving`) : n.t(`gb.ext.save`);
              }
            })];
          }
        })];
      }
    });
  },
  gu = e => {
    let t = W(),
      r = M(),
      i = he(),
      l = U(),
      d = st(),
      f = _t(),
      g = () => e.directory ? {
        directory: e.directory
      } : i.location.default(),
      _ = xn(() => e.directory),
      [b, x] = o([]),
      [C, w] = o([]),
      [T, E] = o([]),
      D = h(() => {
        let e = f.list.find(e => `http` in e && e.http?.url);
        return e && `http` in e ? e : void 0;
      }),
      O = () => localManagementHeaders(D()),
      k = async () => {
        let e = D();
        if (e?.http?.url) try {
          let t = await fetch(new URL(`/_larpcode/extensions`, e.http.url), {
            headers: O()
          });
          if (!t.ok) return;
          let n = await t.json();
          n.ok && (x(Array.isArray(n.mcps) ? n.mcps : []), w(Array.isArray(n.plugins) ? n.plugins : []), E(Array.isArray(n.skills) ? n.skills : []));
        } catch {}
      },
      j = () => {
        k(), i.location.mcp.server.sync(i.location.default()).catch(() => void 0), e.directory && i.location.mcp.server.sync(g()).catch(() => void 0), i.location.skill.sync().catch(() => void 0), L.invalidate();
      };
    n(() => void k()), p(() => {
      D() && k();
    }), p(() => {
      r.connection.status() === `connected` && (i.location.mcp.server.sync(i.location.default()).catch(() => void 0), e.directory && i.location.mcp.server.sync(g()).catch(() => void 0));
    });
    let N = h(() => {
        let e = i.location.mcp.server.list(g());
        return (i.location.mcp.server.list(i.location.default()) ?? []).map(t => e?.find(e => e.name === t.name) ?? t).toSorted((e, t) => e.name.localeCompare(t.name));
      }),
      P = h(() => new Map(b().map(e => [e.name, e]))),
      F = h(() => {
        let e = new Set(N().map(e => e.name));
        return b().filter(t => !e.has(t.name));
      }),
      I = (e, t) => _.dispatch({
        type: `toggle.requested`,
        name: e.name,
        enabled: t,
        status: e.status.status
      }),
      ee = Pl(() => e.directory),
      L = Sl({
        key: () => r.scope,
        task: (e, t) => r.api.plugin.list(void 0, {
          signal: t
        }).then(e => e.data)
      });
    a(r.event.on(`plugin.updated`, e => {
      e.location || L.invalidate();
    }));
    let te = h(() => {
        let e = L.view();
        return e.status === `ready` ? e.value : void 0;
      }),
      ne = () => !!d.plugins && gt.builtin(r.server);
    p(() => {
      r.connection.status() === `connected` && i.location.skill.sync().catch(() => void 0);
    });
    let re = h(() => (i.location.skill.list() ?? []).toSorted((e, t) => e.name.localeCompare(t.name))),
      R = e => {
        let t = D();
        t?.http?.url && l.show(() => u(pu, {
          initial: e,
          get url() {
            return t.http.url;
          },
          get headers() {
            return O();
          },
          onSaved: j
        }));
      },
      ie = async n => {
        let i = D();
        i?.http?.url && (await Promise.allSettled([fetch(new URL(`/_larpcode/extensions/mcp/remove`, i.http.url), {
          method: `POST`,
          headers: {
            ...O(),
            "content-type": `application/json`
          },
          body: JSON.stringify({
            name: n
          })
        }), r.api.mcp.remove({
          server: n
        }), e.directory ? r.api.mcp.remove({
          server: n,
          location: {
            directory: e.directory
          }
        }) : Promise.resolve()]), A({
          variant: `default`,
          title: n,
          description: t.t(`gb.ext.removed`)
        }), j());
      },
      ae = () => {
        let e = D();
        e?.http?.url && l.show(() => u(mu, {
          get url() {
            return e.http.url;
          },
          get headers() {
            return O();
          },
          onSaved: j
        }));
      },
      oe = async e => {
        let n = D();
        n?.http?.url && (await fetch(new URL(`/_larpcode/extensions/plugin/remove`, n.http.url), {
          method: `POST`,
          headers: {
            ...O(),
            "content-type": `application/json`
          },
          body: JSON.stringify({
            package: e
          })
        }), A({
          variant: `default`,
          title: e,
          description: t.t(`gb.ext.removed`)
        }), j());
      },
      se = e => {
        let t = D();
        t?.http?.url && l.show(() => u(hu, {
          initial: e,
          get url() {
            return t.http.url;
          },
          get headers() {
            return O();
          },
          onSaved: j
        }));
      },
      ce = async e => {
        let n = D();
        if (!n?.http?.url) return;
        let r = typeof e == `string` ? {
            slug: e
          } : e,
          i = typeof e == `string` ? e : e.name ?? e.slug ?? e.id ?? `Skill`;
        await fetch(new URL(`/_larpcode/extensions/skill/remove`, n.http.url), {
          method: `POST`,
          headers: {
            ...O(),
            "content-type": `application/json`
          },
          body: JSON.stringify(r)
        }), A({
          variant: `default`,
          title: i,
          description: t.t(`gb.ext.removed`)
        }), j();
      };
    return [(() => {
      var n = Xl(),
        r = n.firstChild.firstChild,
        i = r.firstChild,
        a = i.nextSibling,
        o = r.nextSibling;
      return v(i, () => t.t(`settings.tab.extensions`)), v(a, () => t.t(`settings.extensions.description`)), v(o, () => e.headerAction), n;
    })(), (() => {
      var n = eu();
      return v(n, u(Q, {
        variant: `pill`,
        get value() {
          return e.subtab ?? `mcps`;
        },
        onChange: t => {
          (t === `mcps` || t === `plugins` || t === `skills`) && e.onSubtab(t);
        },
        class: `settings-extensions-tabs settings-subtabs`,
        get children() {
          return [u(Q.List, {
            get children() {
              return [u(Q.Trigger, {
                value: `mcps`,
                get children() {
                  return t.t(`settings.extensions.tab.mcps`);
                }
              }), u(Q.Trigger, {
                value: `plugins`,
                get children() {
                  return t.t(`settings.extensions.tab.plugins`);
                }
              }), u(Q.Trigger, {
                value: `skills`,
                get children() {
                  return t.t(`settings.extensions.tab.skills`);
                }
              })];
            }
          }), u(Q.Content, {
            value: `mcps`,
            get children() {
              var e = Zl(),
                n = e.firstChild,
                r = n.firstChild;
              return v(r, () => t.t(`settings.extensions.availableAll`)), v(n, u(G, {
                size: `normal`,
                variant: `neutral`,
                icon: `plus`,
                onClick: () => R(),
                get children() {
                  return t.t(`gb.ext.addMcp`);
                }
              }), null), v(e, u(J, {
                variant: `catalog`,
                get children() {
                  return u(c, {
                    get when() {
                      return N().length > 0 || F().length > 0;
                    },
                    get fallback() {
                      return (() => {
                        var e = tu();
                        return v(e, () => t.t(`gb.ext.mcp.empty`)), e;
                      })();
                    },
                    get children() {
                      return [u(s, {
                        get each() {
                          return N();
                        },
                        children: e => {
                          let n = () => bn(_.state(), e.name, e.status.status),
                            r = () => n().busy,
                            i = () => ee.managed(e.name),
                            a = () => ee.links(e.name),
                            o = () => P().get(e.name),
                            s = () => i()?.needsConnection && e.status.status === `connected` ? `needs_auth` : e.status.status,
                            f = () => i() ? t.t(`settings.extensions.console.temporary`) : e.status.status === `pending` ? void 0 : t.t(uu[e.status.status]),
                            p = () => ee.connect(e.name);
                          return (() => {
                            var h = nu(),
                              _ = h.firstChild,
                              b = _.firstChild.firstChild,
                              x = _.nextSibling;
                            return v(_, u(c, {
                              get when() {
                                return S(() => !!i())() && a();
                              },
                              get fallback() {
                                return u(An, {
                                  get text() {
                                    return e.name;
                                  },
                                  class: `settings-extension-name`
                                });
                              },
                              children: t => u(Fl, {
                                get name() {
                                  return e.name;
                                },
                                get href() {
                                  return t().manage;
                                }
                              })
                            }), null), v(_, u(c, {
                              get when() {
                                return S(() => !!ee.mcp(e.name)?.overridden)() && a();
                              },
                              children: t => u(Il, {
                                get name() {
                                  return e.name;
                                },
                                get href() {
                                  return t().manage;
                                }
                              })
                            }), null), v(x, u(c, {
                              get when() {
                                return o();
                              },
                              children: e => u(G, {
                                size: `small`,
                                variant: `ghost-muted`,
                                onClick: () => R(e()),
                                get children() {
                                  return t.t(`gb.ext.edit`);
                                }
                              })
                            }), null), v(x, u(G, {
                              size: `small`,
                              variant: `ghost-muted`,
                              onClick: () => void ie(e.name),
                              get children() {
                                return t.t(`gb.ext.remove`);
                              }
                            }), null), v(x, u(c, {
                              get when() {
                                return e.status.status === `failed`;
                              },
                              get children() {
                                return u(G, {
                                  size: `small`,
                                  variant: `ghost-muted`,
                                  get "aria-label"() {
                                    return t.t(`dialog.mcp.error.viewLabel`, {
                                      name: e.name
                                    });
                                  },
                                  onClick: () => l.show(() => u(jn, {
                                    get directory() {
                                      return g().directory;
                                    },
                                    get server() {
                                      return e.name;
                                    }
                                  })),
                                  get children() {
                                    return t.t(`dialog.mcp.error.view`);
                                  }
                                });
                              }
                            }), null), v(x, u(c, {
                              get when() {
                                return p();
                              },
                              get fallback() {
                                return u(c, {
                                  get when() {
                                    return S(() => e.status.status === `needs_auth`)() && e.integrationID;
                                  },
                                  get fallback() {
                                    return u(Y, {
                                      get checked() {
                                        return e.status.status !== `disabled`;
                                      },
                                      get disabled() {
                                        return n().pending;
                                      },
                                      get description() {
                                        return f();
                                      },
                                      class: `[&_[data-slot=switch-description]]:sr-only`,
                                      onChange: t => I(e, t),
                                      get children() {
                                        var t = ru();
                                        return v(t, () => e.name), t;
                                      }
                                    });
                                  },
                                  get children() {
                                    return u(G, {
                                      size: `small`,
                                      variant: `ghost-muted`,
                                      get disabled() {
                                        return r();
                                      },
                                      get "aria-busy"() {
                                        return r();
                                      },
                                      get "aria-label"() {
                                        return t.t(`dialog.mcp.signIn.open`, {
                                          name: e.name
                                        });
                                      },
                                      onClick: () => I(e, !0),
                                      get children() {
                                        return t.t(r() ? `dialog.mcp.signingIn` : `dialog.mcp.signIn`);
                                      }
                                    });
                                  }
                                });
                              },
                              children: n => u(G, {
                                size: `small`,
                                variant: `ghost-muted`,
                                get "aria-label"() {
                                  return t.t(`settings.extensions.console.connect`, {
                                    name: e.name
                                  });
                                },
                                onClick: () => d.openExternal(n()),
                                get children() {
                                  return t.t(`common.connect`);
                                }
                              })
                            }), null), m(e => {
                              var t = s(),
                                n = s();
                              return t !== e.e && y(h, `data-status`, e.e = t), n !== e.t && y(b, `data-status`, e.t = n), e;
                            }, {
                              e: void 0,
                              t: void 0
                            }), h;
                          })();
                        }
                      }), u(s, {
                        get each() {
                          return F();
                        },
                        children: e => (() => {
                          var n = iu(),
                            r = n.firstChild,
                            i = r.nextSibling;
                          return v(r, u(q, {
                            get children() {
                              return e.type;
                            }
                          }), null), v(r, u(An, {
                            get text() {
                              return e.name;
                            },
                            class: `settings-extension-name`
                          }), null), v(i, u(G, {
                            size: `small`,
                            variant: `ghost-muted`,
                            onClick: () => R(e),
                            get children() {
                              return t.t(`gb.ext.edit`);
                            }
                          }), null), v(i, u(G, {
                            size: `small`,
                            variant: `ghost-muted`,
                            onClick: () => void ie(e.name),
                            get children() {
                              return t.t(`gb.ext.remove`);
                            }
                          }), null), n;
                        })()
                      })];
                    }
                  });
                }
              }), null), v(e, u(c, {
                get when() {
                  return ee.view().status === `error`;
                },
                get children() {
                  return u(Cl, {
                    get message() {
                      return t.t(`settings.extensions.sources.loadFailed`);
                    },
                    get retry() {
                      return t.t(`common.retry`);
                    },
                    get onRetry() {
                      return ee.retry;
                    }
                  });
                }
              }), null), e;
            }
          }), u(Q.Content, {
            value: `plugins`,
            get children() {
              return [(() => {
                var e = Zl(),
                  n = e.firstChild,
                  r = n.firstChild;
                return v(r, () => t.t(`gb.ext.plugin.configured`)), v(n, u(G, {
                  size: `normal`,
                  variant: `neutral`,
                  icon: `plus`,
                  onClick: () => ae(),
                  get children() {
                    return t.t(`gb.ext.addPlugin`);
                  }
                }), null), v(e, u(J, {
                  variant: `catalog`,
                  get children() {
                    return u(c, {
                      get when() {
                        return C().length > 0;
                      },
                      get fallback() {
                        return (() => {
                          var e = tu();
                          return v(e, () => t.t(`gb.ext.plugin.empty`)), e;
                        })();
                      },
                      get children() {
                        return u(s, {
                          get each() {
                            return C();
                          },
                          children: e => (() => {
                            var n = au(),
                              r = n.firstChild,
                              i = r.firstChild,
                              a = r.nextSibling;
                            return v(i, () => e.package), v(a, u(G, {
                              size: `small`,
                              variant: `ghost-muted`,
                              onClick: () => void oe(e.package),
                              get children() {
                                return t.t(`gb.ext.remove`);
                              }
                            })), n;
                          })()
                        });
                      }
                    });
                  }
                }), null), e;
              })(), (() => {
                var e = $l(),
                  n = e.firstChild.firstChild;
                return v(n, () => t.t(`settings.extensions.availableAll`)), v(e, u(c, {
                  get when() {
                    return ne() || te();
                  },
                  get children() {
                    return u(dl, {
                      get plugins() {
                        return te() ?? [];
                      },
                      get own() {
                        return ne();
                      },
                      onRemove: e => void oe(e)
                    });
                  }
                }), null), v(e, u(c, {
                  get when() {
                    return S(() => L.view().status === `loading`)() && !ne();
                  },
                  get children() {
                    var e = Ql();
                    return v(e, () => t.t(`common.loading`)), e;
                  }
                }), null), v(e, u(c, {
                  get when() {
                    return L.view().status === `error`;
                  },
                  get children() {
                    return u(Cl, {
                      get message() {
                        return t.t(`settings.extensions.plugins.loadFailed`);
                      },
                      get retry() {
                        return t.t(`common.retry`);
                      },
                      get onRetry() {
                        return L.retry;
                      }
                    });
                  }
                }), null), e;
              })()];
            }
          }), u(Q.Content, {
            value: `skills`,
            get children() {
              return [(() => {
                var e = Zl(),
                  n = e.firstChild,
                  r = n.firstChild;
                return v(r, () => t.t(`gb.ext.skill.custom`)), v(n, u(G, {
                  size: `normal`,
                  variant: `neutral`,
                  icon: `plus`,
                  onClick: () => se(),
                  get children() {
                    return t.t(`gb.ext.addSkill`);
                  }
                }), null), v(e, u(J, {
                  variant: `catalog`,
                  get children() {
                    return u(c, {
                      get when() {
                        return T().length > 0;
                      },
                      get fallback() {
                        return (() => {
                          var e = tu();
                          return v(e, () => t.t(`gb.ext.skill.empty`)), e;
                        })();
                      },
                      get children() {
                        return u(s, {
                          get each() {
                            return T();
                          },
                          children: e => (() => {
                            var n = su(),
                              r = n.firstChild,
                              i = r.firstChild,
                              a = i.firstChild,
                              o = r.nextSibling;
                            return v(r, u(V, {
                              name: `post-skill`,
                              class: `text-v2-icon-icon-muted shrink-0`
                            }), i), v(a, () => e.name), v(i, u(c, {
                              get when() {
                                return e.description;
                              },
                              get children() {
                                var t = ou();
                                return v(t, () => e.description), t;
                              }
                            }), null), v(o, u(G, {
                              size: `small`,
                              variant: `ghost-muted`,
                              onClick: () => se(e),
                              get children() {
                                return t.t(`gb.ext.edit`);
                              }
                            }), null), v(o, u(G, {
                              size: `small`,
                              variant: `ghost-muted`,
                              onClick: () => void ce({
                                slug: e.slug,
                                name: e.name,
                                filePath: e.filePath
                              }),
                              get children() {
                                return t.t(`gb.ext.remove`);
                              }
                            }), null), n;
                          })()
                        });
                      }
                    });
                  }
                }), null), e;
              })(), u(c, {
                get when() {
                  return re().length > 0;
                },
                get children() {
                  var e = $l(),
                    n = e.firstChild.firstChild;
                  return v(n, () => t.t(`settings.extensions.availableAll`)), v(e, u(J, {
                    variant: `catalog`,
                    get children() {
                      return u(s, {
                        get each() {
                          return re();
                        },
                        children: e => {
                          let n = () => ee.skill(e);
                          return (() => {
                            var r = cu(),
                              i = r.firstChild,
                              a = i.nextSibling;
                            return v(i, u(V, {
                              name: `post-skill`,
                              class: `text-v2-icon-icon-muted shrink-0`
                            }), null), v(i, u(c, {
                              get when() {
                                return n();
                              },
                              get fallback() {
                                return (() => {
                                  var t = lu();
                                  return v(t, () => e.name), t;
                                })();
                              },
                              children: t => u(Fl, {
                                get name() {
                                  return e.name;
                                },
                                get href() {
                                  return t();
                                }
                              })
                            }), null), v(a, u(G, {
                              size: `small`,
                              variant: `ghost-muted`,
                              onClick: () => void ce({
                                slug: e.id,
                                id: e.id,
                                name: e.name,
                                filePath: e.path
                              }),
                              get children() {
                                return t.t(`gb.ext.remove`);
                              }
                            })), r;
                          })();
                        }
                      });
                    }
                  }), null), e;
                }
              }), u(c, {
                get when() {
                  return ee.view().status === `error`;
                },
                get children() {
                  return u(Cl, {
                    get message() {
                      return t.t(`settings.extensions.sources.loadFailed`);
                    },
                    get retry() {
                      return t.t(`common.retry`);
                    },
                    get onRetry() {
                      return ee.retry;
                    }
                  });
                }
              })];
            }
          })];
        }
      })), n;
    })()];
  };
b([`input`]);
var vu = g(`<div class="settings-about-content flex flex-col items-center justify-center gap-6 py-16 text-center"><p class="text-[22px] font-bold tracking-[-0.02em] text-v2-text-text-base">Aqui é o Brasil caralho`);
function yu(e) {
  return (() => {
    var e = vu(),
      n = e.firstChild;
    return v(e, u(T, {
      size: 112,
      alt: `CatHorizon`
    }), n), e;
  })();
}
function bu(e) {
  return u(Ce, {
    get conn() {
      return e.server;
    },
    get children() {
      return u(hn, {
        get directory() {
          return e.directory;
        },
        get children() {
          return e.children;
        }
      });
    }
  });
}
var xu = g(`<span>`),
  Su = g(`<div class=settings-mobile-nav><div class="flex min-w-0 items-center"><button type=button class=settings-back><span></span></button></div><div class=settings-mobile-actions>`),
  Cu = g(`<aside class=settings-sidebar><div class=settings-nav><button type=button class=settings-back><span>`),
  wu = g(`<div class=settings-content>`),
  Tu = g(`<div class=settings-nav-group-header data-component=settings-nav-group-header><span>`),
  Eu = g(`<div class=settings-nav-group>`);
function Du(e) {
  let t = We(),
    n = () => t.view().type === `root`,
    r = W(),
    a = () => {
      if (t.search.canReturn()) return t.search.back();
      e.onBack();
    },
    o = () => t.search.canReturn() ? r.t(`settings.backToSettings`) : e.backLabel,
    l = () => e.groups.flatMap(e => e.items).find(t => t.value === e.value),
    f = n => {
      t.search.clear(), e.onChange(n);
    },
    h;
  return p(i(() => e.value, () => h?.scrollTo({
    top: 0
  }), {
    defer: !0
  })), u(Q, {
    ref(e) {
      var t = h;
      typeof t == `function` ? t(e) : h = e;
    },
    orientation: `vertical`,
    variant: `settings`,
    get value() {
      return e.value;
    },
    onChange: f,
    class: `settings`,
    get children() {
      return [(() => {
        var t = Su(),
          n = t.firstChild,
          r = n.firstChild,
          i = r.firstChild,
          d = n.nextSibling;
        return v(n, u(cn, {
          start: 24,
          class: `h-8`
        }), r), r.$$click = a, v(r, u(V, {
          name: `arrow-left`,
          size: `small`,
          class: `settings-back-icon`
        }), i), v(i, o), v(d, () => e.mobileAction, null), v(d, u(K, {
          placement: `bottom-end`,
          gutter: 8,
          get children() {
            return [u(K.Trigger, {
              as: G,
              size: `normal`,
              variant: `outline`,
              class: `settings-mobile-menu-trigger`,
              get children() {
                return [(() => {
                  var e = xu();
                  return v(e, () => l()?.label), e;
                })(), u(V, {
                  name: `chevron-down`,
                  size: `small`
                })];
              }
            }), u(K.Portal, {
              get children() {
                return u(K.Content, {
                  class: `settings-mobile-menu`,
                  onEscapeKeyDown: e => e.stopPropagation(),
                  get children() {
                    return u(K.RadioGroup, {
                      get value() {
                        return e.value;
                      },
                      onChange: f,
                      get children() {
                        return u(s, {
                          get each() {
                            return e.groups;
                          },
                          children: (e, t) => [u(c, {
                            get when() {
                              return t() > 0;
                            },
                            get children() {
                              return u(K.Separator, {});
                            }
                          }), u(s, {
                            get each() {
                              return e.items;
                            },
                            children: e => u(K.RadioItem, {
                              get value() {
                                return e.value;
                              },
                              get disabled() {
                                return e.disabled;
                              },
                              closeOnSelect: !0,
                              onPointerEnter: t => {
                                e.disabled || t.pointerType === `touch` || e.onPrefetch?.();
                              },
                              onFocus: () => !e.disabled && e.onPrefetch?.(),
                              get children() {
                                return [u(V, {
                                  get name() {
                                    return e.icon;
                                  }
                                }), S(() => e.label)];
                              }
                            })
                          })]
                        });
                      }
                    });
                  }
                });
              }
            })];
          }
        }), null), t;
      })(), (() => {
        var r = Cu(),
          i = r.firstChild,
          l = i.firstChild,
          d = l.firstChild;
        return l.$$click = a, v(l, u(V, {
          name: `arrow-left`,
          size: `small`,
          class: `settings-back-icon`
        }), d), v(d, o), v(i, u(c, {
          get when() {
            return n();
          },
          get children() {
            return u(vn, {});
          }
        }), null), v(i, u(c, {
          get when() {
            return !n() || !t.search.active();
          },
          get children() {
            return u(Q.List, {
              class: `settings-nav-groups`,
              "data-scrollable": !0,
              get children() {
                return u(s, {
                  get each() {
                    return e.groups;
                  },
                  children: e => (() => {
                    var t = Eu();
                    return v(t, u(c, {
                      get when() {
                        return e.label || e.action;
                      },
                      get children() {
                        var t = Tu(),
                          n = t.firstChild;
                        return v(n, () => e.label), v(t, () => e.action, null), t;
                      }
                    }), null), v(t, u(s, {
                      get each() {
                        return e.items;
                      },
                      children: e => u(Q.Trigger, {
                        get value() {
                          return e.value;
                        },
                        get disabled() {
                          return e.disabled;
                        },
                        onPointerEnter: t => {
                          e.disabled || t.pointerType === `touch` || e.onPrefetch?.();
                        },
                        onFocus: () => !e.disabled && e.onPrefetch?.(),
                        get children() {
                          return [u(V, {
                            get name() {
                              return e.icon;
                            }
                          }), S(() => e.label)];
                        }
                      })
                    }), null), t;
                  })()
                });
              }
            });
          }
        }), null), m(() => y(r, `data-searchable`, n())), r;
      })(), (() => {
        var t = wu();
        return v(t, u(d, {
          fallback: (t, n) => (p(i(() => e.value, n, {
            defer: !0
          })), u(Kt, {
            error: t
          })),
          get children() {
            return e.children;
          }
        })), t;
      })()];
    }
  });
}
b([`click`]);
var Ou = g(`<div role=status class=project-settings-folder-missing><div class=project-settings-folder-missing-copy><span class=project-settings-folder-missing-title></span><bdi dir=ltr class=project-settings-folder-missing-path></bdi><span>`);
function ku() {
  let e = W(),
    t = Ut();
  return u(c, {
    get when() {
      return t().missing;
    },
    children: t => (() => {
      var n = Ou(),
        r = n.firstChild,
        i = r.firstChild,
        a = i.nextSibling,
        o = a.nextSibling;
      return v(n, u(V, {
        name: `warning`,
        class: `project-settings-folder-missing-icon`
      }), r), v(i, () => e.t(`project.settings.folderMissing.title`)), v(a, () => t().directory), v(o, () => e.t(`project.settings.folderMissing.description`)), n;
    })()
  });
}
var Au = 15e3,
  ju = [`name`, `icon`, `startup`],
  $ = [];
function Mu(e, t = 0) {
  let n = pt(e.worktree),
    r = e.startup ?? ``;
  return {
    status: `idle`,
    target: {
      id: e.id,
      worktree: e.worktree
    },
    folderName: n,
    saved: {
      name: e.name ?? ``,
      icon: {
        color: e.color ?? ``,
        override: e.iconOverride ?? ``
      },
      startup: r.trim()
    },
    draft: {
      name: e.name || n,
      color: e.color ?? ``,
      iconOverride: e.iconOverride ?? ``,
      startup: r
    },
    failed: [],
    dragOver: !1,
    reading: void 0,
    attempt: t
  };
}
function Nu(e, t) {
  if (e.status === `disposed`) return {
    state: e,
    effects: $
  };
  let n = e.reading === void 0 ? $ : [{
    type: `abort-icon-read`
  }];
  switch (t.type) {
    case `disposed`:
      return {
        state: {
          status: `disposed`
        },
        effects: [...n, ...Iu(e)]
      };
    case `project.synced`:
      return t.project.id === e.target.id && t.project.worktree === e.target.worktree ? {
        state: e,
        effects: $
      } : {
        state: Mu(t.project, e.attempt + 1),
        effects: [...n, ...Iu(e)]
      };
    case `name.edited`:
      return t.value === e.draft.name ? {
        state: e,
        effects: $
      } : Lu(e, `name`, {
        ...e.draft,
        name: t.value
      });
    case `startup.edited`:
      return t.value === e.draft.startup ? {
        state: e,
        effects: $
      } : Lu(e, `startup`, {
        ...e.draft,
        startup: t.value
      });
    case `name.committed`:
      return Ru(e, Hu(e, `name`));
    case `startup.committed`:
      return Ru(e, Hu(e, `startup`));
    case `color.selected`:
      {
        let n = {
          ...e,
          draft: {
            ...e.draft,
            color: t.color ?? ``
          }
        };
        return Ru(n, Hu(n, `icon`));
      }
    case `icon.cleared`:
      {
        if (!e.draft.iconOverride && e.reading === void 0) return {
          state: e,
          effects: $
        };
        let t = {
            ...e,
            draft: {
              ...e.draft,
              iconOverride: ``
            },
            reading: void 0
          },
          r = Ru(t, Hu(t, `icon`));
        return {
          state: r.state,
          effects: [...n, ...r.effects]
        };
      }
    case `icon.drag-over`:
      return e.dragOver ? {
        state: e,
        effects: $
      } : {
        state: {
          ...e,
          dragOver: !0
        },
        effects: $
      };
    case `icon.drag-left`:
      return e.dragOver ? {
        state: {
          ...e,
          dragOver: !1
        },
        effects: $
      } : {
        state: e,
        effects: $
      };
    case `icon.file-selected`:
      {
        if (!t.file.type.startsWith(`image/`)) return {
          state: e.dragOver ? {
            ...e,
            dragOver: !1
          } : e,
          effects: $
        };
        let r = e.attempt + 1;
        return {
          state: {
            ...e,
            attempt: r,
            dragOver: !1,
            reading: r
          },
          effects: [...n, {
            type: `read-icon`,
            attempt: r,
            file: t.file
          }]
        };
      }
    case `icon.file-loaded`:
      {
        if (e.reading !== t.attempt) return {
          state: e,
          effects: $
        };
        let n = {
          ...e,
          draft: {
            ...e.draft,
            iconOverride: t.dataUrl
          },
          reading: void 0
        };
        return Ru(n, Hu(n, `icon`));
      }
    case `icon.file-failed`:
      return e.reading === t.attempt ? {
        state: {
          ...e,
          reading: void 0
        },
        effects: $
      } : {
        state: e,
        effects: $
      };
    case `field.retried`:
      return e.failed.includes(t.field) ? Ru(e, Hu(e, t.field)) : {
        state: e,
        effects: $
      };
    case `save.succeeded`:
      return e.status !== `saving` || e.saveAttempt !== t.saveAttempt ? {
        state: e,
        effects: $
      } : zu({
        ...e,
        saved: {
          ...e.saved,
          ...e.active
        }
      }, e.pending);
    case `save.failed`:
    case `save.timed-out`:
      {
        if (e.status !== `saving` || e.saveAttempt !== t.saveAttempt) return {
          state: e,
          effects: $
        };
        let n = ju.filter(t => e.failed.includes(t) || e.active[t] !== void 0 && e.pending?.[t] === void 0 && !Uu(t, Hu(e, t), e.saved)),
          r = zu({
            ...e,
            failed: n
          }, e.pending);
        return {
          state: r.state,
          effects: [{
            type: `toast-error`,
            error: t.error
          }, ...r.effects]
        };
      }
  }
}
var Pu = {
  busy: !1,
  folderName: ``,
  name: ``,
  color: void 0,
  iconOverride: void 0,
  startup: ``,
  dragOver: !1,
  failed: {
    name: !1,
    icon: !1,
    startup: !1
  }
};
function Fu(e) {
  return e.status === `disposed` ? Pu : {
    busy: e.status === `saving`,
    folderName: e.folderName,
    name: e.draft.name,
    color: e.draft.color || void 0,
    iconOverride: e.draft.iconOverride || void 0,
    startup: e.draft.startup,
    dragOver: e.dragOver,
    failed: {
      name: e.failed.includes(`name`),
      icon: e.failed.includes(`icon`),
      startup: e.failed.includes(`startup`)
    }
  };
}
function Iu(e) {
  return e.status !== `saving` || !e.pending ? $ : [{
    type: `flush`,
    target: e.target,
    patch: Wu(e.pending)
  }];
}
function Lu(e, t, n) {
  return {
    state: {
      ...e,
      draft: n,
      failed: e.failed.filter(e => e !== t)
    },
    effects: $
  };
}
function Ru(e, t) {
  let n = ju.filter(n => t[n] !== void 0 && (e.failed.includes(n) || !Uu(n, t, Vu(e))));
  if (n.length === 0) return {
    state: e,
    effects: $
  };
  let r = Object.fromEntries(n.map(e => [e, t[e]])),
    i = e.failed.filter(e => !n.includes(e));
  return e.status === `saving` ? {
    state: {
      ...e,
      failed: i,
      pending: {
        ...e.pending,
        ...r
      }
    },
    effects: $
  } : Bu({
    ...e,
    failed: i
  }, r);
}
function zu(e, t) {
  return t ? Bu(e, t) : {
    state: {
      status: `idle`,
      target: e.target,
      folderName: e.folderName,
      saved: e.saved,
      draft: e.draft,
      failed: e.failed,
      dragOver: e.dragOver,
      reading: e.reading,
      attempt: e.attempt
    },
    effects: $
  };
}
function Bu(e, t) {
  let n = e.attempt + 1;
  return {
    state: {
      ...e,
      status: `saving`,
      attempt: n,
      saveAttempt: n,
      active: t,
      pending: void 0
    },
    effects: [{
      type: `run-save`,
      saveAttempt: n,
      target: e.target,
      patch: Wu(t)
    }]
  };
}
function Vu(e) {
  return e.status === `saving` ? {
    ...e.saved,
    ...e.active,
    ...e.pending
  } : e.saved;
}
function Hu(e, t) {
  if (t === `icon`) return {
    icon: {
      color: e.draft.color,
      override: e.draft.iconOverride
    }
  };
  if (t === `startup`) return {
    startup: e.draft.startup.trim()
  };
  let n = e.draft.name.trim();
  return {
    name: n === e.folderName ? `` : n
  };
}
function Uu(e, t, n) {
  return e === `icon` ? t.icon?.color === n.icon?.color && t.icon?.override === n.icon?.override : t[e] === n[e];
}
function Wu(e) {
  let t = {};
  return e.name !== void 0 && (t.name = e.name), e.icon && (t.icon = e.icon), e.startup !== void 0 && (t.commands = {
    start: e.startup
  }), t;
}
function Gu(e) {
  let t = W(),
    n = xe().ctx,
    s = () => ({
      id: e.project.id,
      worktree: e.project.worktree,
      name: e.project.name,
      color: e.project.icon?.color,
      iconOverride: e.project.icon?.override,
      startup: e.project.commands?.start
    }),
    [c, l] = o(Mu(r(s))),
    u = h(() => Fu(c())),
    d,
    f,
    m = new Map(),
    g = (e, t) => {
      let n = `${e.id ?? ``}\n${e.worktree}`,
        r = (m.get(n) ?? Promise.resolve()).then(t, t);
      return m.set(n, r.then(() => void 0, () => void 0)), r;
    },
    _ = e => {
      let t = Nu(r(c), e);
      l(t.state), t.effects.forEach(e => void Promise.try(() => y(e)).catch(e => console.error(e)));
    },
    v = (e, t, r) => {
      if (e.id && e.id !== `global`) {
        let i = e.id;
        return n.sdk.api.project.update({
          projectID: i,
          ...t
        }, {
          signal: r
        }).then(e => {
          n.sync.project.update(e);
        });
      }
      return Promise.try(() => n.sync.project.meta(e.worktree, t));
    },
    y = e => {
      if (e.type === `run-save`) {
        let n = new AbortController(),
          r = setTimeout(() => {
            n.abort(), _({
              type: `save.timed-out`,
              saveAttempt: e.saveAttempt,
              error: t.t(`common.requestFailed`)
            });
          }, Au);
        g(e.target, () => n.signal.aborted ? Promise.reject(n.signal.reason) : v(e.target, e.patch, n.signal)).then(() => _({
          type: `save.succeeded`,
          saveAttempt: e.saveAttempt
        }), n => _({
          type: `save.failed`,
          saveAttempt: e.saveAttempt,
          error: n instanceof Error ? n.message : t.t(`common.requestFailed`)
        })).finally(() => clearTimeout(r));
        return;
      }
      if (e.type === `flush`) {
        g(e.target, () => v(e.target, e.patch, AbortSignal.timeout(Au))).catch(e => console.error(e));
        return;
      }
      if (e.type === `read-icon`) {
        f?.abort();
        let t = new FileReader();
        f = t, t.onload = () => {
          let n = t.result;
          if (!n || n instanceof ArrayBuffer) return _({
            type: `icon.file-failed`,
            attempt: e.attempt
          });
          _({
            type: `icon.file-loaded`,
            attempt: e.attempt,
            dataUrl: n
          });
        }, t.onerror = () => _({
          type: `icon.file-failed`,
          attempt: e.attempt
        }), t.readAsDataURL(e.file);
        return;
      }
      if (e.type === `abort-icon-read`) {
        f?.abort(), f = void 0;
        return;
      }
      A({
        variant: `error`,
        title: t.t(`common.requestFailed`),
        description: e.error
      });
    };
  p(i(() => [e.project.id, e.project.worktree], () => _({
    type: `project.synced`,
    project: r(s)
  }), {
    defer: !0
  })), a(() => _({
    type: `disposed`
  }));
  let b = e => _({
    type: `icon.file-selected`,
    file: e
  });
  return {
    view: u,
    defaultName: () => e.project.name || u().folderName,
    editName: e => _({
      type: `name.edited`,
      value: e
    }),
    saveName: () => _({
      type: `name.committed`
    }),
    editStartup: e => _({
      type: `startup.edited`,
      value: e
    }),
    saveStartup: () => _({
      type: `startup.committed`
    }),
    retry: e => _({
      type: `field.retried`,
      field: e
    }),
    setColor: e => _({
      type: `color.selected`,
      color: e
    }),
    drop(e) {
      e.preventDefault();
      let t = e.dataTransfer?.files[0];
      if (t) return b(t);
      _({
        type: `icon.drag-left`
      });
    },
    dragOver(e) {
      e.preventDefault(), _({
        type: `icon.drag-over`
      });
    },
    dragLeave(e) {
      e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget) || _({
        type: `icon.drag-left`
      });
    },
    inputChange(e) {
      let t = e.files?.[0];
      e.value = ``, t && b(t);
    },
    iconClick() {
      if (u().iconOverride) return _({
        type: `icon.cleared`
      });
      d?.click();
    },
    setIconInput(e) {
      d = e;
    }
  };
}
var Ku = g(`<button type=button class=project-settings-server-link><bdi dir=auto>`),
  qu = g(`<div class=settings-tab-header><div class=settings-tab-header-row><div class="flex min-w-0 items-center gap-3"><div class="flex min-w-0 flex-col gap-1"><h2 class="settings-tab-title truncate"><bdi dir=auto>`),
  Ju = g(`<div class=project-settings-name>`),
  Yu = g(`<div class=project-settings-icon-field><button data-action=settings-project-icon type=button class=project-settings-icon><span class=project-settings-icon-overlay>`),
  Xu = g(`<input type=file accept=image/* class=hidden>`),
  Zu = g(`<div class=project-settings-colors data-action=settings-project-color>`),
  Qu = g(`<div class=project-settings-startup><div class=project-settings-startup-copy><span class=project-settings-startup-title></span><span class=project-settings-startup-description></span></div><div class="project-settings-startup-hint flex flex-col"><span></span><span>`),
  $u = g(`<div class="settings-tab-body project-settings-general">`),
  ed = g(`<button type=button class=project-settings-color>`),
  td = g(`<div class=project-settings-save-failed role=alert><span></span><button type=button class=project-settings-save-retry>`),
  nd = g(`<code dir=ltr>`),
  rd = e => {
    let t = W(),
      n = Gu(e),
      r = Ke(),
      i = _t();
    return [(() => {
      var t = qu(),
        a = t.firstChild,
        o = a.firstChild,
        s = o.firstChild,
        l = s.firstChild.firstChild;
      return v(o, u(rt, {
        get project() {
          return e.project;
        },
        get fallback() {
          return n.view().name || n.defaultName();
        },
        get icon() {
          return {
            color: n.view().color,
            url: e.project.icon?.url,
            override: n.view().iconOverride
          };
        },
        class: `!size-8 shrink-0 [&_[data-slot=project-avatar-surface]]:!rounded-[6px] [&_[data-slot=project-avatar-surface]]:!text-[16px]`
      }), s), v(l, () => n.view().name || kt(e.project)), v(s, u(c, {
        get when() {
          return r().length > 1;
        },
        get children() {
          var t = Ku(),
            n = t.firstChild;
          return t.$$click = () => e.onOpenServer(), v(n, () => i.label(e.server)), t;
        }
      }), null), v(a, u(Bc, {
        get server() {
          return e.server;
        },
        get project() {
          return e.project;
        },
        size: `large`
      }), null), t;
    })(), (() => {
      var r = $u();
      return v(r, u(ku, {}), null), v(r, u(J, {
        get children() {
          return [u(Z, {
            get title() {
              return t.t(`project.settings.name.title`);
            },
            get description() {
              return t.t(`project.settings.name.description`);
            },
            get children() {
              var e = Ju();
              return v(e, u(Dt, {
                "data-action": `settings-project-name`,
                type: `text`,
                appearance: `base`,
                get value() {
                  return n.view().name;
                },
                get placeholder() {
                  return n.view().folderName;
                },
                get "aria-label"() {
                  return t.t(`project.settings.name.title`);
                },
                get invalid() {
                  return n.view().failed.name;
                },
                onInput: e => n.editName(e.currentTarget.value),
                get onBlur() {
                  return n.saveName;
                }
              }), null), v(e, u(ad, {
                get when() {
                  return n.view().failed.name;
                },
                onRetry: () => n.retry(`name`)
              }), null), e;
            }
          }), u(Z, {
            get title() {
              return t.t(`dialog.project.edit.icon`);
            },
            get description() {
              return t.t(`project.settings.icon.description`);
            },
            get children() {
              return [(() => {
                var r = Yu(),
                  i = r.firstChild,
                  a = i.firstChild;
                return i.$$click = () => n.iconClick(), i.addEventListener(`dragleave`, e => n.dragLeave(e)), i.addEventListener(`dragover`, e => n.dragOver(e)), i.addEventListener(`drop`, e => n.drop(e)), v(i, u(rt, {
                  get project() {
                    return e.project;
                  },
                  get fallback() {
                    return n.view().name || n.defaultName();
                  },
                  get icon() {
                    return {
                      color: n.view().color,
                      url: e.project.icon?.url,
                      override: n.view().iconOverride
                    };
                  },
                  class: `!size-8 [&_[data-slot=project-avatar-surface]]:!rounded-[6px] [&_[data-slot=project-avatar-surface]]:!text-[16px]`
                }), a), v(a, u(V, {
                  get name() {
                    return n.view().iconOverride ? `close` : `share`;
                  }
                })), v(r, u(ad, {
                  get when() {
                    return n.view().failed.icon;
                  },
                  onRetry: () => n.retry(`icon`)
                }), null), m(e => {
                  var r = t.t(`dialog.project.edit.icon.alt`),
                    a = n.view().failed.icon || void 0,
                    o = !!n.view().dragOver;
                  return r !== e.e && y(i, `aria-label`, e.e = r), a !== e.t && y(i, `aria-invalid`, e.t = a), o !== e.a && i.classList.toggle(`project-settings-icon--active`, e.a = o), e;
                }, {
                  e: void 0,
                  t: void 0,
                  a: void 0
                }), r;
              })(), (() => {
                var e = Xu();
                return e.addEventListener(`change`, e => n.inputChange(e.currentTarget)), C(e => n.setIconInput(e), e), e;
              })()];
            }
          }), u(c, {
            get when() {
              return !n.view().iconOverride;
            },
            get children() {
              return u(Z, {
                get title() {
                  return t.t(`dialog.project.edit.color`);
                },
                get description() {
                  return t.t(`project.settings.color.description`);
                },
                get children() {
                  var e = Zu();
                  return v(e, u(s, {
                    each: Mt,
                    children: e => {
                      let r = () => jt(n.view().color) === e;
                      return (() => {
                        var i = ed();
                        return i.$$click = () => n.setColor(r() ? void 0 : e), v(i, u(At, {
                          fallback: ``,
                          variant: e,
                          class: `!size-5 [&_[data-slot=project-avatar-surface]]:!rounded-[6px]`
                        }), null), v(i, u(c, {
                          get when() {
                            return r();
                          },
                          get children() {
                            return u(V, {
                              name: `check`,
                              size: `small`,
                              class: `project-settings-color-check`
                            });
                          }
                        }), null), m(n => {
                          var a = t.t(`dialog.project.edit.color.select`, {
                              color: t.t(`common.color.${e}`)
                            }),
                            o = r(),
                            s = !!r();
                          return a !== n.e && y(i, `aria-label`, n.e = a), o !== n.t && y(i, `aria-pressed`, n.t = o), s !== n.a && i.classList.toggle(`project-settings-color--selected`, n.a = s), n;
                        }, {
                          e: void 0,
                          t: void 0,
                          a: void 0
                        }), i;
                      })();
                    }
                  })), e;
                }
              });
            }
          }), u(id, {
            get project() {
              return e.project;
            },
            get server() {
              return e.server;
            }
          }), (() => {
            var e = Qu(),
              r = e.firstChild,
              i = r.firstChild,
              a = i.nextSibling,
              o = r.nextSibling,
              s = o.firstChild,
              c = s.nextSibling;
            return v(i, () => t.t(`dialog.project.edit.worktree.startup`)), v(a, () => t.t(`project.settings.worktree.startup.description`)), v(e, u(Ht, {
              class: `!w-full [&_[data-slot=textarea-v2-textarea]]:font-mono`,
              rows: 5,
              get value() {
                return n.view().startup;
              },
              get placeholder() {
                return t.t(`dialog.project.edit.worktree.startup.placeholder`);
              },
              get "aria-label"() {
                return t.t(`dialog.project.edit.worktree.startup`);
              },
              spellcheck: !1,
              get invalid() {
                return n.view().failed.startup;
              },
              onInput: e => n.editStartup(e.currentTarget.value),
              get onBlur() {
                return n.saveStartup;
              }
            }), o), v(e, u(ad, {
              get when() {
                return n.view().failed.startup;
              },
              onRetry: () => n.retry(`startup`)
            }), o), v(s, () => od(t.t(`project.settings.worktree.startup.hint.base`))), v(c, () => od(t.t(`project.settings.worktree.startup.hint.new`))), e;
          })()];
        }
      }), null), m(() => y(r, `aria-busy`, n.view().busy)), r;
    })()];
  },
  id = e => {
    let t = W(),
      n = B(),
      r = _e(() => e.server),
      i = h(() => {
        let t = r()?.sdk.scope;
        return t ? z(t, e.project.id) : void 0;
      }),
      a = h(() => [{
        value: void 0,
        label: n.permissions.autoApproveDefault() ? t.t(`project.settings.autoAccept.default.on`) : t.t(`project.settings.autoAccept.default.off`)
      }, {
        value: !0,
        label: t.t(`project.settings.autoAccept.on`)
      }, {
        value: !1,
        label: t.t(`project.settings.autoAccept.off`)
      }]);
    return u(c, {
      get when() {
        return i();
      },
      children: e => u(Z, {
        get title() {
          return t.t(`command.permissions.autoaccept.enable`);
        },
        get description() {
          return t.t(`project.settings.autoAccept.description`);
        },
        get children() {
          return u(H, {
            "data-action": `settings-project-auto-accept-permissions`,
            get options() {
              return a();
            },
            get current() {
              return a().find(t => t.value === n.permissions.autoApproveOverride(e()));
            },
            value: e => String(e.value),
            label: e => e.label,
            placement: `bottom-end`,
            gutter: 6,
            onSelect: t => t && n.permissions.setAutoApproveOverride(e(), t.value)
          });
        }
      })
    });
  };
function ad(e) {
  let t = W();
  return u(c, {
    get when() {
      return e.when;
    },
    get children() {
      var n = td(),
        r = n.firstChild,
        i = r.nextSibling;
      return v(r, () => t.t(`common.requestFailed`)), i.$$click = () => e.onRetry(), v(i, () => t.t(`common.retry`)), n;
    }
  });
}
function od(e) {
  return e.split(/(\$[A-Z][A-Z0-9_]*)/g).map((e, t) => t % 2 == 0 ? e : (() => {
    var t = nd();
    return v(t, e), t;
  })());
}
b([`click`]);
function sd(e) {
  let t = e.reduce((e, t) => {
    if (t.type !== `document` || t.info.lsp === void 0) return e;
    let n = t.info.lsp;
    return typeof n == `boolean` ? {
      disabled: !n,
      servers: new Map()
    } : (Object.entries(n).forEach(([t, n]) => {
      let r = e.servers.get(t);
      e.servers.set(t, {
        name: t,
        disabled: n.disabled ?? r?.disabled ?? !1,
        extensions: (`extensions` in n ? n.extensions : void 0) ?? r?.extensions ?? []
      });
    }), {
      disabled: !1,
      servers: e.servers
    });
  }, {
    disabled: !1,
    servers: new Map()
  });
  return {
    disabled: t.disabled,
    servers: [...t.servers.values()].sort((e, t) => e.name.localeCompare(t.name))
  };
}
var cd = g(`<span class=project-settings-extension-row-description>`),
  ld = g(`<div class="settings-extension-row project-settings-extension-row"><div class=settings-extension-lead><div class=project-settings-extension-row-copy><span class=project-settings-extension-row-title>`),
  ud = g(`<span class=settings-mcp-status><span class=mcp-status-dot aria-hidden=true>`),
  dd = g(`<span class="project-settings-extension-row-name settings-extension-name">`),
  fd = g(`<span class=project-settings-extension-empty-description>`),
  pd = g(`<div class=project-settings-extension-section-header><div class=project-settings-extension-section-copy><span>`),
  md = g(`<div class=project-settings-shared><button type=button class="settings-models-group-trigger project-settings-shared-trigger"><span class=settings-models-group-chevron></span><span class=project-settings-shared-label><span class=settings-models-group-title></span><span class=project-settings-shared-count>`),
  hd = g(`<div class=project-settings-extension-section><div class=project-settings-extension-section-header><div class=project-settings-extension-section-copy><span></span></div><span>`),
  gd = g(`<p class=project-settings-extension-empty-description>`),
  _d = g(`<span class=project-settings-extension-row-status>`),
  vd = g(`<bdi dir=ltr>`),
  yd = g(`<div class=settings-tab-header><div class=settings-tab-header-row><div class="flex flex-col gap-1"><h2 class=settings-tab-title></h2><span class="text-11-regular text-v2-text-text-muted">`),
  bd = g(`<div class=project-settings-extension-section>`),
  xd = g(`<div class=settings-tab-body>`),
  Sd = g(`<span>`),
  Cd = e => `${e.name}\n${e.path}`,
  wd = e => u(J, {
    variant: `catalog`,
    get children() {
      return e.children;
    }
  }),
  Td = {
    connected: `mcp.status.connected`,
    failed: `mcp.status.failed`,
    needs_auth: `mcp.status.needs_auth`,
    disabled: `mcp.status.disabled`
  },
  Ed = e => (() => {
    var t = ld(),
      n = t.firstChild,
      r = n.firstChild,
      i = r.firstChild;
    return v(n, u(c, {
      get when() {
        return e.status;
      },
      get fallback() {
        return u(c, {
          get when() {
            return e.icon;
          },
          children: e => u(V, {
            get name() {
              return e();
            },
            class: `project-settings-extension-row-icon`
          })
        });
      },
      children: e => (() => {
        var t = ud(),
          n = t.firstChild;
        return m(() => y(n, `data-status`, e())), t;
      })()
    }), r), v(i, u(c, {
      get when() {
        return e.console;
      },
      get fallback() {
        return (() => {
          var t = dd();
          return v(t, () => e.name), t;
        })();
      },
      children: t => u(Fl, {
        get name() {
          return e.name;
        },
        get href() {
          return t();
        },
        class: `project-settings-extension-row-name`
      })
    }), null), v(i, u(c, {
      get when() {
        return e.replaces;
      },
      children: t => u(Il, {
        get name() {
          return e.name;
        },
        get href() {
          return t();
        }
      })
    }), null), v(r, u(c, {
      get when() {
        return e.description;
      },
      get children() {
        var t = cd();
        return v(t, () => e.description), t;
      }
    }), null), v(t, () => e.children, null), t;
  })(),
  Dd = e => {
    let t = W();
    return (() => {
      var n = pd(),
        r = n.firstChild,
        i = r.firstChild;
      return v(i, (() => {
        var n = S(() => !!e.empty);
        return () => n() ? t.t(`project.settings.extensions.empty.${e.kind}.title`) : t.t(`project.settings.extensions.added`);
      })()), v(r, u(c, {
        get when() {
          return e.empty;
        },
        get children() {
          var n = fd();
          return v(n, () => t.t(`project.settings.extensions.empty.${e.kind}.description`)), n;
        }
      }), null), v(n, () => e.action, null), n;
    })();
  },
  Od = e => {
    let t = W(),
      [n, r] = o(!1);
    return u(c, {
      get when() {
        return e.count > 0;
      },
      get children() {
        var i = md(),
          a = i.firstChild,
          o = a.firstChild,
          s = o.nextSibling.firstChild,
          l = s.nextSibling;
        return a.$$click = () => r(e => !e), v(o, u(V, {
          name: `fill-triangle-down`,
          size: `small`,
          get classList() {
            return {
              "project-settings-shared-chevron": !0,
              open: n()
            };
          }
        })), v(s, () => t.t(`project.settings.extensions.shared`)), v(l, () => e.count), v(i, u(c, {
          get when() {
            return n();
          },
          get children() {
            return u(wd, {
              get children() {
                return e.children;
              }
            });
          }
        }), null), m(() => y(a, `aria-expanded`, n())), i;
      }
    });
  },
  kd = () => {
    let e = W(),
      t = M(),
      n = Ut(),
      r = Sl({
        key: () => n().directory,
        task: (e, n) => t.api.config.get({
          location: {
            directory: e
          }
        }, {
          signal: n
        })
      }),
      i = r.view,
      o = h(() => {
        let e = i();
        return sd(e.status === `ready` ? e.value : []);
      }),
      l = () => i().status === `ready` && o().servers.length === 0;
    return a(t.event.on(`config.updated`, e => {
      e.location && e.location.directory !== n().directory || r.invalidate();
    })), (() => {
      var t = hd(),
        n = t.firstChild.firstChild,
        a = n.firstChild,
        d = n.nextSibling;
      return v(a, () => e.t(l() ? o().disabled ? `project.settings.extensions.lsp.disabled.title` : `project.settings.extensions.lsp.empty.title` : `project.settings.extensions.lsp.configured`)), v(n, u(c, {
        get when() {
          return l();
        },
        get children() {
          var t = fd();
          return v(t, () => e.t(o().disabled ? `project.settings.extensions.lsp.disabled.description` : `project.settings.extensions.lsp.empty.description`)), t;
        }
      }), null), v(d, () => e.t(`project.settings.extensions.lsp.description`)), v(t, u(c, {
        get when() {
          return i().status !== `loading`;
        },
        get fallback() {
          return (() => {
            var t = gd();
            return v(t, () => e.t(`common.loading`)), t;
          })();
        },
        get children() {
          return u(c, {
            get when() {
              return i().status !== `error`;
            },
            get fallback() {
              return u(Cl, {
                get message() {
                  return e.t(`project.settings.extensions.lsp.loadFailed`);
                },
                get retry() {
                  return e.t(`project.settings.extensions.lsp.retry`);
                },
                get onRetry() {
                  return r.retry;
                }
              });
            },
            get children() {
              return u(c, {
                get when() {
                  return o().servers.length > 0;
                },
                get children() {
                  return u(wd, {
                    get children() {
                      return u(s, {
                        get each() {
                          return o().servers;
                        },
                        children: t => u(Ed, {
                          icon: `code`,
                          get name() {
                            return t.name;
                          },
                          get description() {
                            return S(() => !!t.extensions.length)() ? (() => {
                              var e = vd();
                              return v(e, () => t.extensions.join(`, `)), e;
                            })() : void 0;
                          },
                          get children() {
                            var n = _d();
                            return v(n, () => e.t(t.disabled ? `project.settings.extensions.lsp.status.disabled` : `project.settings.extensions.lsp.status.enabled`)), n;
                          }
                        })
                      });
                    }
                  });
                }
              });
            }
          });
        }
      }), null), t;
    })();
  },
  Ad = e => {
    let t = W(),
      n = M(),
      i = Ut(),
      o = he(),
      l = xn(() => i().directory),
      d = _t(),
      f = st(),
      m = Pl(() => i().directory),
      g = h(() => {
        let e = d.list.find(e => `http` in e && e.http?.url);
        return e && `http` in e ? e : void 0;
      }),
      _ = () => localManagementHeaders(g()),
      y = () => {
        let e = {
          directory: i().directory
        };
        Promise.all([o.location.mcp.server.sync(), o.location.skill.sync(), o.location.mcp.server.sync(e), o.location.skill.sync(e)]).catch(() => void 0), k.invalidate();
      },
      b = async e => {
        let r = g();
        r?.http?.url && (await Promise.allSettled([fetch(new URL(`/_larpcode/extensions/mcp/remove`, r.http.url), {
          method: `POST`,
          headers: {
            ..._(),
            "content-type": `application/json`
          },
          body: JSON.stringify({
            name: e
          })
        }), n.api.mcp.remove({
          server: e
        }), n.api.mcp.remove({
          server: e,
          location: {
            directory: i().directory
          }
        })]), A({
          variant: `default`,
          title: e,
          description: t.t(`gb.ext.removed`)
        }), y());
      },
      x = async e => {
        let n = g();
        n?.http?.url && (await fetch(new URL(`/_larpcode/extensions/plugin/remove`, n.http.url), {
          method: `POST`,
          headers: {
            ..._(),
            "content-type": `application/json`
          },
          body: JSON.stringify({
            package: e
          })
        }), A({
          variant: `default`,
          title: e,
          description: t.t(`gb.ext.removed`)
        }), y());
      },
      C = async e => {
        let n = g();
        n?.http?.url && (await fetch(new URL(`/_larpcode/extensions/skill/remove`, n.http.url), {
          method: `POST`,
          headers: {
            ..._(),
            "content-type": `application/json`
          },
          body: JSON.stringify({
            slug: e.id,
            id: e.id,
            name: e.name,
            filePath: e.path
          })
        }), A({
          variant: `default`,
          title: e.name,
          description: t.t(`gb.ext.removed`)
        }), y());
      };
    p(() => {
      if (n.connection.status() !== `connected`) return;
      let e = {
        directory: i().directory
      };
      Promise.all([o.location.mcp.server.sync(), o.location.skill.sync(), o.location.mcp.server.sync(e), o.location.skill.sync(e)]).catch(() => void 0);
    });
    let w = h(() => [...new Set((o.location.mcp.server.list() ?? []).map(e => e.name))].sort()),
      T = h(() => {
        let e = new Set(w());
        return (o.location.mcp.server.list({
          directory: i().directory
        }) ?? []).map(e => e.name).filter(t => !e.has(t)).sort();
      }),
      E = e => o.location.mcp.server.list({
        directory: i().directory
      })?.find(t => t.name === e),
      D = e => E(e)?.status.status,
      O = e => {
        let t = E(e);
        return t?.status.status === `needs_auth` && !!t.integrationID;
      },
      k = Sl({
        key: () => i().directory,
        task: (e, t) => Promise.all([n.api.plugin.list(void 0, {
          signal: t
        }).then(e => e.data), n.api.plugin.list({
          location: {
            directory: e
          }
        }, {
          signal: t
        }).then(e => e.data).catch(e => {
          if (yt(e)) return [];
          throw e;
        })])
      });
    a(n.event.on(`plugin.updated`, e => {
      e.location && e.location.directory !== i().directory || k.invalidate();
    }));
    let j = h(() => {
        let e = k.view();
        return e.status === `ready` ? e.value : void 0;
      }),
      N = h(() => nl(j()?.[0] ?? [])),
      P = h(() => {
        let e = new Set(N());
        return nl(j()?.[1] ?? []).filter(t => !e.has(t));
      }),
      F = h(() => o.location.skill.list() ?? []),
      I = h(() => {
        let e = new Set(F().map(Cd));
        return (o.location.skill.list({
          directory: i().directory
        }) ?? []).filter(t => !e.has(Cd(t)));
      }),
      ee = e => {
        let t = D(e) ?? `pending`;
        return m.managed(e)?.needsConnection && t === `connected` ? `needs_auth` : t;
      },
      L = e => {
        let n = D(e);
        return n && n !== `pending` ? t.t(Td[n]) : void 0;
      },
      te = e => u(s, {
        each: e,
        children: e => u(Ed, {
          get status() {
            return ee(e);
          },
          name: e,
          get console() {
            return S(() => !!m.managed(e))() && m.links(e)?.manage;
          },
          get replaces() {
            return S(() => !!m.mcp(e)?.overridden)() ? m.links(e)?.manage : void 0;
          },
          get children() {
            return [u(c, {
              get when() {
                return m.connect(e);
              },
              get fallback() {
                return u(c, {
                  get when() {
                    return O(e);
                  },
                  get fallback() {
                    return u(Y, {
                      get checked() {
                        return D(e) === `connected`;
                      },
                      get disabled() {
                        return bn(l.state(), e, void 0).busy;
                      },
                      get description() {
                        return L(e);
                      },
                      class: `[&_[data-slot=switch-description]]:sr-only`,
                      hideLabel: !0,
                      onChange: t => l.dispatch({
                        type: `toggle.requested`,
                        name: e,
                        enabled: t,
                        status: r(() => D(e))
                      }),
                      children: e
                    });
                  },
                  get children() {
                    return u(G, {
                      size: `small`,
                      variant: `ghost-muted`,
                      get disabled() {
                        return bn(l.state(), e, `needs_auth`).busy;
                      },
                      get "aria-busy"() {
                        return bn(l.state(), e, `needs_auth`).busy;
                      },
                      get "aria-label"() {
                        return t.t(`dialog.mcp.signIn.open`, {
                          name: e
                        });
                      },
                      onClick: () => l.dispatch({
                        type: `toggle.requested`,
                        name: e,
                        enabled: !0,
                        status: `needs_auth`
                      }),
                      get children() {
                        return t.t(bn(l.state(), e, `needs_auth`).busy ? `dialog.mcp.signingIn` : `dialog.mcp.signIn`);
                      }
                    });
                  }
                });
              },
              children: n => u(G, {
                size: `small`,
                variant: `ghost-muted`,
                get "aria-label"() {
                  return t.t(`settings.extensions.console.connect`, {
                    name: e
                  });
                },
                onClick: () => f.openExternal(n()),
                get children() {
                  return t.t(`common.connect`);
                }
              })
            }), u(G, {
              size: `small`,
              variant: `ghost-muted`,
              onClick: () => void b(e),
              get children() {
                return t.t(`gb.ext.remove`);
              }
            })];
          }
        })
      }),
      ne = e => u(s, {
        each: e,
        children: e => u(Ed, {
          icon: `cube`,
          name: e,
          get children() {
            return u(G, {
              size: `small`,
              variant: `ghost-muted`,
              onClick: () => void x(e),
              get children() {
                return t.t(`gb.ext.remove`);
              }
            });
          }
        })
      }),
      re = e => u(s, {
        each: e,
        children: e => u(Ed, {
          icon: `post-skill`,
          get name() {
            return e.name;
          },
          get console() {
            return m.skill(e);
          },
          get children() {
            return u(G, {
              size: `small`,
              variant: `ghost-muted`,
              onClick: () => void C(e),
              get children() {
                return t.t(`gb.ext.remove`);
              }
            });
          }
        })
      });
    return [(() => {
      var e = yd(),
        n = e.firstChild.firstChild.firstChild,
        r = n.nextSibling;
      return v(n, () => t.t(`settings.tab.extensions`)), v(r, () => t.t(`project.settings.extensions.description`)), e;
    })(), (() => {
      var n = xd();
      return v(n, u(ku, {}), null), v(n, u(Q, {
        variant: `pill`,
        get value() {
          return e.subtab ?? `mcps`;
        },
        onChange: t => {
          (t === `mcps` || t === `plugins` || t === `skills` || t === `lsps`) && e.onSubtab(t);
        },
        class: `project-settings-extension-tabs settings-subtabs`,
        get children() {
          return [u(Q.List, {
            get children() {
              return [u(Q.Trigger, {
                value: `mcps`,
                get children() {
                  return t.t(`settings.extensions.tab.mcps`);
                }
              }), u(Q.Trigger, {
                value: `plugins`,
                get children() {
                  return t.t(`settings.extensions.tab.plugins`);
                }
              }), u(Q.Trigger, {
                value: `skills`,
                get children() {
                  return t.t(`settings.extensions.tab.skills`);
                }
              }), u(Q.Trigger, {
                value: `lsps`,
                get children() {
                  return t.t(`project.settings.extensions.tab.lsps`);
                }
              })];
            }
          }), u(Q.Content, {
            value: `mcps`,
            get children() {
              var e = bd();
              return v(e, u(Dd, {
                kind: `mcps`,
                get empty() {
                  return T().length === 0;
                },
                get action() {
                  return (() => {
                    var e = Sd();
                    return v(e, () => t.t(`settings.extensions.manageConfig`)), e;
                  })();
                }
              }), null), v(e, u(c, {
                get when() {
                  return T().length > 0;
                },
                get children() {
                  return u(wd, {
                    get children() {
                      return te(T());
                    }
                  });
                }
              }), null), v(e, u(Od, {
                get count() {
                  return w().length;
                },
                get children() {
                  return te(w());
                }
              }), null), v(e, u(c, {
                get when() {
                  return m.view().status === `error`;
                },
                get children() {
                  return u(Cl, {
                    get message() {
                      return t.t(`settings.extensions.sources.loadFailed`);
                    },
                    get retry() {
                      return t.t(`common.retry`);
                    },
                    get onRetry() {
                      return m.retry;
                    }
                  });
                }
              }), null), e;
            }
          }), u(Q.Content, {
            value: `plugins`,
            get children() {
              var e = bd();
              return v(e, u(Dd, {
                kind: `plugins`,
                get empty() {
                  return S(() => j() !== void 0)() && P().length === 0;
                },
                get action() {
                  return (() => {
                    var e = Sd();
                    return v(e, () => t.t(`settings.extensions.manageConfig`)), e;
                  })();
                }
              }), null), v(e, u(c, {
                get when() {
                  return k.view().status === `loading`;
                },
                get children() {
                  var e = gd();
                  return v(e, () => t.t(`common.loading`)), e;
                }
              }), null), v(e, u(c, {
                get when() {
                  return k.view().status === `error`;
                },
                get children() {
                  return u(Cl, {
                    get message() {
                      return t.t(`settings.extensions.plugins.loadFailed`);
                    },
                    get retry() {
                      return t.t(`common.retry`);
                    },
                    get onRetry() {
                      return k.retry;
                    }
                  });
                }
              }), null), v(e, u(c, {
                get when() {
                  return P().length > 0;
                },
                get children() {
                  return u(wd, {
                    get children() {
                      return ne(P());
                    }
                  });
                }
              }), null), v(e, u(Od, {
                get count() {
                  return N().length;
                },
                get children() {
                  return ne(N());
                }
              }), null), e;
            }
          }), u(Q.Content, {
            value: `skills`,
            get children() {
              var e = bd();
              return v(e, u(Dd, {
                kind: `skills`,
                get empty() {
                  return I().length === 0;
                },
                get action() {
                  return u(Bt, {
                    class: `settings-extension-link`,
                    href: `/docs/#problemas`,
                    get children() {
                      return t.t(`settings.extensions.addSkills`);
                    }
                  });
                }
              }), null), v(e, u(c, {
                get when() {
                  return I().length > 0;
                },
                get children() {
                  return u(wd, {
                    get children() {
                      return re(I());
                    }
                  });
                }
              }), null), v(e, u(Od, {
                get count() {
                  return F().length;
                },
                get children() {
                  return re(F());
                }
              }), null), v(e, u(c, {
                get when() {
                  return m.view().status === `error`;
                },
                get children() {
                  return u(Cl, {
                    get message() {
                      return t.t(`settings.extensions.sources.loadFailed`);
                    },
                    get retry() {
                      return t.t(`common.retry`);
                    },
                    get onRetry() {
                      return m.retry;
                    }
                  });
                }
              }), null), e;
            }
          }), u(Q.Content, {
            value: `lsps`,
            get children() {
              return u(kd, {});
            }
          })];
        }
      }), null), n;
    })()];
  };
b([`click`]);
var jd = g(`<div data-testid=settings-screen class=settings-screen tabindex=-1>`),
  Md = [{
    value: `marketplace`,
    icon: X.marketplace,
    label: `settings.tab.marketplace`
  }, {
    value: `images`,
    icon: X.images,
    label: `settings.tab.images`
  }, {
    value: `export`,
    icon: X.export,
    label: `settings.tab.export`
  }, {
    value: `general`,
    icon: X.general,
    label: `settings.tab.preferences`
  }, {
    value: `appearance`,
    icon: X.appearance,
    label: `settings.general.section.appearance`
  }, {
    value: `notifications`,
    icon: X.notifications,
    label: `settings.tab.notifications`
  }, {
    value: `shortcuts`,
    icon: X.shortcuts,
    label: `settings.tab.shortcuts`
  }],
  Nd = [{
    value: `providers`,
    icon: X.providers,
    label: `settings.providers.title`
  }, {
    value: `models`,
    icon: X.models,
    label: `settings.models.title`
  }, {
    value: `extensions`,
    icon: X.extensions,
    label: `settings.tab.extensions`
  }, {
    value: `projects`,
    icon: X.projects,
    label: `settings.tab.projects`
  }, {
    value: `workspaces`,
    icon: X.workspaces,
    label: `settings.tab.workspaces`
  }],
  Pd = {
    providers: {
      title: `settings.providers.title`,
      description: `settings.providers.description`
    },
    models: {
      title: `settings.models.title`,
      description: `settings.models.description`
    },
    extensions: {
      title: `settings.tab.extensions`,
      description: `settings.extensions.description`
    },
    projects: {
      title: `settings.projects.title`,
      description: `settings.projects.description`
    },
    workspaces: {
      title: `settings.tab.workspaces`,
      description: `settings.workspaces.description`
    }
  },
  Fd = [{
    value: `experimental`,
    icon: X.experimental,
    label: `settings.tab.experimental`
  }],
  Id = [{
    value: `about`,
    icon: X.about,
    label: `settings.tab.about`
  }],
  Ld = [{
    value: `general`,
    icon: X.projects,
    label: `settings.general.section.general`
  }, {
    value: `workspaces`,
    icon: X.workspaces,
    label: `settings.tab.workspaces`
  }, {
    value: `extensions`,
    icon: X.extensions,
    label: `settings.tab.extensions`
  }];
function Rd() {
  let e = We(),
    t = U(),
    r = Ke(),
    o = Ge(),
    s = re(),
    d;
  n(() => {
    d?.focus({
      preventScroll: !0
    }), a(e.search.attach(d));
  }), p(() => e.search.sync(e.view())), p(i(h(() => e.view().type), () => queueMicrotask(() => {
    (e.search.expanded() ? d?.querySelector(`.settings-search input`) : d)?.focus({
      preventScroll: !0
    });
  }), {
    defer: !0
  }));
  let m = e => r().find(t => t.key === e),
    g = (e, t) => s.serverCtx(gt.key(e))?.projects.list().find(e => e.worktree === t),
    _ = h(() => {
      let t = e.view();
      if (t.type !== `project`) return;
      let n = m(t.server);
      return n && Qe(n.availability);
    }),
    y = h(() => {
      let t = e.view(),
        n = _();
      if (!(t.type !== `project` || !n)) return g(n, t.project);
    });
  return p(() => {
    let t = ot({
      view: e.view(),
      loaded: o(),
      servers: r().map(e => ({
        key: e.key,
        availability: e.availability.status
      }))
    });
    t && e.replace(t);
  }), (() => {
    var n = jd();
    n.$$keydown = n => {
      n.key !== `Escape` || n.defaultPrevented || t.active || (n.preventDefault(), e.search.escape());
    };
    var r = d;
    return typeof r == `function` ? C(r, n) : d = n, v(n, u(l, {
      get children() {
        return [u(f, {
          get when() {
            return e.view().type === `root`;
          },
          get children() {
            return u(zd, {});
          }
        }), u(f, {
          get when() {
            return e.view().type === `project`;
          },
          get children() {
            return u(c, {
              get when() {
                return _();
              },
              keyed: !0,
              children: e => u(c, {
                get when() {
                  return y();
                },
                children: t => u(Bd, {
                  server: e,
                  get project() {
                    return t();
                  }
                })
              })
            });
          }
        })];
      }
    })), n;
  })();
}
function zd() {
  const openImported = useImportedConversationOpener();
  let e = W(),
    t = U(),
    n = We(),
    r = Ke(),
    [i, a] = ke({
      worktreeFilterReset: 0,
      modelProvider: void 0
    }),
    o = h(() => r().length > 1),
    l = h(() => {
      let e = n.server();
      return e && Qe(e.availability);
    }),
    d = hc(l),
    f = Vd(l);
  const [updateTab, setUpdateTab] = createUpdateSignal();
  const updatePanel = kind => {
    const panel = kind === "web-models" ? createWebModelsPanel() : createClientIntegrationsPanel();
    p(() => panel.setContext({ connection: l()?.http, active: (updateTab() || n.view().tab) === kind, language: e.intl() }));
    disposeUpdatePanel(() => panel.dispose());
    return panel.element;
  };
  p(watchUpdateChange(() => n.view().tab, () => setUpdateTab(undefined), { defer: true }));
  p(() => {
    let e = n.view();
    e.type === `root` && e.tab;
  });
  let m = e => n.selectServer(gt.key(e)),
    g = () => void t.push(() => u(Mn, {
      mode: `add`,
      onSave: m
    })),
    _ = e => n.plugins.pages().filter(t => t.value.group === e).map(e => ({
      value: e.value.id,
      icon: e.value.icon ?? X.extensions,
      label: e.value.title
    })),
    v = h(() => [{
      items: [...Nd.map(t => ({
        ...t,
        label: e.t(t.label),
        onPrefetch: t.value === `workspaces` ? d : void 0
      })), { value: "web-models", icon: X.providers, label: "Web Models" },
        { value: "clients", icon: X.providers, label: updatePanelLabel(e.intl()) }]
    }, {
      items: [...Md.map(t => ({
        ...t,
        label: e.t(t.label)
      })), ..._(), {
        value: `servers`,
        icon: X.servers,
        label: e.t(o() ? `settings.tab.servers` : gn.servers)
      }]
    }, {
      items: [..._(`about`), ...Fd.map(t => ({
        ...t,
        label: e.t(t.label)
      })), ...Id.map(t => ({
        ...t,
        label: e.t(t.label)
      }))]
    }]);
  return u(Du, {
    get value() {
      return updateTab() || n.view().tab;
    },
    get groups() {
      return v();
    },
    get backLabel() {
      return e.t(`settings.backToApp`);
    },
    onBack: () => n.close(),
    onChange: e => {
      if (e === "web-models" || e === "clients") { setUpdateTab(e); return; }
      setUpdateTab(undefined);
      e === `workspaces` && a(`worktreeFilterReset`, e => e + 1), n.select(e);
    },
    get children() {
      return [u(Q.Content, {
        value: "web-models",
        class: "settings-panel",
        get children() { return updatePanel("web-models"); }
      }), u(Q.Content, {
        value: "clients",
        class: "settings-panel",
        get children() { return updatePanel("clients"); }
      }), u(Q.Content, {
        value: `marketplace`,
        class: `settings-panel`,
        get children() {
          return u(rs, {});
        }
      }), u(Q.Content, {
        value: `images`,
        class: `settings-panel`,
        get children() {
          return u(gs, {});
        }
      }), u(Q.Content, {
        value: `export`,
        class: `settings-panel`,
        get children() {
          return [u(OpenCodeImportPanel, {
            get connection() { return l(); },
            get directory() { return f(); },
            onOpen: result => openImported(l(), result)
          }), u(Es, {})];
        }
      }), u(Q.Content, {
        value: `general`,
        class: `settings-panel`,
        get children() {
          return u(Ur, {});
        }
      }), u(Q.Content, {
        value: `appearance`,
        class: `settings-panel`,
        get children() {
          return u(Xr, {});
        }
      }), u(Q.Content, {
        value: `notifications`,
        class: `settings-panel`,
        get children() {
          return u(Wi, {});
        }
      }), u(Q.Content, {
        value: `shortcuts`,
        class: `settings-panel`,
        get children() {
          return u(Ni, {
            get active() {
              return n.view().tab === `shortcuts`;
            }
          });
        }
      }), u(qn, {}), u(Q.Content, {
        value: `experimental`,
        class: `settings-panel`,
        get children() {
          return u(ii, {});
        }
      }), u(Q.Content, {
        value: `about`,
        class: `settings-panel settings-about`,
        get children() {
          return u(yu, {
            get active() {
              return n.view().tab === `about`;
            }
          });
        }
      }), u(c, {
        get when() {
          return l();
        },
        keyed: !0,
        get fallback() {
          return u(c, {
            get when() {
              return n.server();
            },
            children: t => u(s, {
              each: Nd,
              children: r => u(Q.Content, {
                get value() {
                  return r.value;
                },
                class: `settings-panel`,
                get children() {
                  return u(Zs, {
                    get entry() {
                      return t();
                    },
                    get title() {
                      return e.t(Pd[r.value].title);
                    },
                    get description() {
                      return e.t(Pd[r.value].description);
                    },
                    get headerAction() {
                      return u(Ks, {});
                    },
                    onManage: () => n.openServers(t().key),
                    onServerChange: m
                  });
                }
              })
            })
          });
        },
        children: e => u(bu, {
          server: e,
          get children() {
            return [u(Q.Content, {
              value: `providers`,
              class: `settings-panel`,
              get children() {
                return u(Ua, {
                  directory: void 0,
                  get headerAction() {
                    return u(Ks, {});
                  },
                  onSelectProvider: e => {
                    a(`modelProvider`, e), n.select(`models`);
                  }
                });
              }
            }), u(Q.Content, {
              value: `models`,
              class: `settings-panel`,
              get children() {
                return u(so, {
                  get active() {
                    return n.view().tab === `models`;
                  },
                  get provider() {
                    return i.modelProvider;
                  },
                  get headerAction() {
                    return u(Ks, {});
                  },
                  onConsumeTarget: () => a(`modelProvider`, void 0)
                });
              }
            }), u(Q.Content, {
              value: `extensions`,
              class: `settings-panel`,
              get children() {
                return u(gu, {
                  get directory() {
                    return f();
                  },
                  get subtab() {
                    return n.view().subtab;
                  },
                  get headerAction() {
                    return u(Ks, {});
                  },
                  onSubtab: e => n.subtab(e)
                });
              }
            }), u(Q.Content, {
              value: `projects`,
              class: `settings-panel`,
              get children() {
                return u(el, {
                  server: e,
                  get active() {
                    return n.view().tab === `projects`;
                  },
                  get headerAction() {
                    return u(Ks, {});
                  },
                  onOpenProject: t => n.openProject({
                    server: gt.key(e),
                    project: t.worktree
                  })
                });
              }
            }), u(Q.Content, {
              value: `workspaces`,
              class: `settings-panel`,
              get children() {
                return u(Ic, {
                  get activeDirectory() {
                    return f();
                  },
                  resetProjectFilter: () => i.worktreeFilterReset,
                  get headerAction() {
                    return u(Ks, {});
                  }
                });
              }
            })];
          }
        })
      }), u(Q.Content, {
        value: `servers`,
        class: `settings-panel`,
        get children() {
          return u(c, {
            get when() {
              return S(() => !!o())() ? void 0 : r()[0];
            },
            get fallback() {
              return u(zs, {
                get servers() {
                  return r();
                },
                get selected() {
                  return n.server()?.key;
                },
                onAddServer: g,
                onServerChange: m
              });
            },
            children: e => u(Rs, {
              get entry() {
                return e();
              },
              onAddServer: g
            })
          });
        }
      })];
    }
  });
}
function Bd(e) {
  let t = W(),
    n = We(),
    r = Vd(() => e.server),
    i = hc(() => e.server, () => e.project.id),
    a = [{
      items: Ld.map(e => ({
        ...e,
        label: t.t(e.label),
        onPrefetch: e.value === `workspaces` ? i : void 0
      }))
    }];
  return u(bu, {
    get server() {
      return e.server;
    },
    get directory() {
      return e.project.worktree;
    },
    get children() {
      return u(Jt, {
        get directory() {
          return e.project.worktree;
        },
        get children() {
          return u(Du, {
            get value() {
              return n.view().tab;
            },
            groups: a,
            get backLabel() {
              return t.t(`settings.backToProjects`);
            },
            onBack: () => n.back(),
            onChange: e => n.select(e),
            get children() {
              return [u(Q.Content, {
                value: `general`,
                class: `settings-panel`,
                get children() {
                  return u(rd, {
                    get server() {
                      return e.server;
                    },
                    get project() {
                      return e.project;
                    },
                    onOpenServer: () => n.openServers(gt.key(e.server))
                  });
                }
              }), u(Q.Content, {
                value: `workspaces`,
                class: `settings-panel`,
                get children() {
                  return u(Ic, {
                    get projectID() {
                      return e.project.id;
                    },
                    get activeDirectory() {
                      return r();
                    }
                  });
                }
              }), u(Q.Content, {
                value: `extensions`,
                class: `settings-panel`,
                get children() {
                  return u(Ad, {
                    get subtab() {
                      return n.view().subtab;
                    },
                    onSubtab: e => n.subtab(e)
                  });
                }
              })];
            }
          });
        }
      });
    }
  });
}
function Vd(e) {
  let t = We(),
    n = be(),
    r = _e(e);
  return h(() => {
    let i = e();
    if (!i) return;
    let a = gt.key(i),
      o = t.route();
    if (o.type === `session` && o.server === a) return r()?.data.session.get(o.sessionId)?.location.directory;
    if (o.type !== `draft`) return;
    let s = n.store.find(e => e.type === `draft` && e.draftID === o.draftID);
    return s?.type === `draft` && s.server === a ? s.directory : void 0;
  });
}
b([`keydown`]);
export { Rd as SettingsScreen };
