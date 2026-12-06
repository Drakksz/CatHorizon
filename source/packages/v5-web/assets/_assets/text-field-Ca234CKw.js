import { B as e, E as t, H as n, M as r, N as i, P as a, T as o, U as s, _ as c, c as l, h as u, v as d } from "./solid-DqNkeKnl.js";
import { _ as f, c as p } from "./web-9Hb5TzXy.js";
import { t as m } from "./icon-DBZoqc_u.js";
import { n as h } from "./dist-3e61_V1I.js";
import { L as g, M as _, c as v, h as y, n as b, o as x, p as S } from "./JNCCF6MP-CT4mMYxX.js";
import { i as C } from "./i18n-Ce8SjTLp.js";
import { t as w } from "./icon-button-tTjrRo1U.js";
import { a as T, c as E, i as D, n as O, o as k, r as A, s as j, t as M } from "./ZZYKR3VO-C5ejgIrs.js";
import { n as N, t as P } from "./YFEENJN5-Dn_ZlMzi.js";
import { t as F } from "./tooltip-wFIVTIbq.js";
b({}, {
  Description: () => k,
  ErrorMessage: () => M,
  Input: () => R,
  Label: () => A,
  Root: () => B,
  TextArea: () => V,
  TextField: () => U,
  useTextFieldContext: () => L
});
var I = c();
function L() {
  let e = s(I);
  if (e === void 0) throw Error("[kobalte]: `useTextFieldContext` must be used within a `TextField` component");
  return e;
}
function R(e) {
  return u(z, r({
    type: `text`
  }, e));
}
function z(t) {
  let n = E(),
    i = L(),
    a = _({
      id: i.generateId(`input`)
    }, t),
    [o, s, c] = e(a, [`onInput`], P),
    {
      fieldProps: l
    } = N(s);
  return u(v, r({
    as: `input`,
    get id() {
      return l.id();
    },
    get name() {
      return n.name();
    },
    get value() {
      return i.value();
    },
    get required() {
      return n.isRequired();
    },
    get disabled() {
      return n.isDisabled();
    },
    get readonly() {
      return n.isReadOnly();
    },
    get "aria-label"() {
      return l.ariaLabel();
    },
    get "aria-labelledby"() {
      return l.ariaLabelledBy();
    },
    get "aria-describedby"() {
      return l.ariaDescribedBy();
    },
    get "aria-invalid"() {
      return n.validationState() === `invalid` || void 0;
    },
    get "aria-required"() {
      return n.isRequired() || void 0;
    },
    get "aria-disabled"() {
      return n.isDisabled() || void 0;
    },
    get "aria-readonly"() {
      return n.isReadOnly() || void 0;
    },
    get onInput() {
      return S([o.onInput, i.onInput]);
    }
  }, () => n.dataset(), c));
}
function B(n) {
  let i,
    a = `textfield-${t()}`,
    o = _({
      id: a
    }, n),
    [s, c, l] = e(o, [`ref`, `value`, `defaultValue`, `onChange`], D),
    d = s.value,
    [f, p] = x({
      value: () => d === void 0 ? void 0 : s.value ?? ``,
      defaultValue: () => s.defaultValue,
      onChange: e => s.onChange?.(e)
    }),
    {
      formControlContext: m
    } = j(c);
  O(() => i, () => p(s.defaultValue ?? ``));
  let b = {
    value: f,
    generateId: y(() => h(c.id)),
    onInput: e => {
      if (m.isReadOnly() || m.isDisabled()) return;
      let t = e.target;
      p(t.value), t.value = f() ?? ``;
    }
  };
  return u(T.Provider, {
    value: m,
    get children() {
      return u(I.Provider, {
        value: b,
        get children() {
          return u(v, r({
            as: `div`,
            ref(e) {
              var t = g(e => i = e, s.ref);
              typeof t == `function` && t(e);
            },
            role: `group`,
            get id() {
              return h(c.id);
            }
          }, () => m.dataset(), l));
        }
      });
    }
  });
}
function V(t) {
  let n,
    a = L(),
    o = _({
      id: a.generateId(`textarea`)
    }, t),
    [s, c] = e(o, [`ref`, `autoResize`, `submitOnEnter`, `onKeyPress`]);
  d(i([() => n, () => s.autoResize, () => a.value()], ([e, t]) => {
    !e || !t || H(e);
  }));
  let l = e => {
    n && s.submitOnEnter && e.key === `Enter` && !e.shiftKey && n.form && (n.form.requestSubmit(), e.preventDefault());
  };
  return u(z, r({
    as: `textarea`,
    get "aria-multiline"() {
      return s.submitOnEnter ? `false` : void 0;
    },
    get onKeyPress() {
      return S([s.onKeyPress, l]);
    },
    ref(e) {
      var t = g(e => n = e, s.ref);
      typeof t == `function` && t(e);
    }
  }, c));
}
function H(e) {
  let t = e.style.alignSelf,
    n = e.style.overflow;
  `MozAppearance` in e.style || (e.style.overflow = `hidden`), e.style.alignSelf = `start`, e.style.height = `auto`, e.style.height = `${e.scrollHeight + (e.offsetHeight - e.clientHeight)}px`, e.style.overflow = n, e.style.alignSelf = t;
}
var U = Object.assign(B, {
    Description: k,
    ErrorMessage: M,
    Input: R,
    Label: A,
    TextArea: V
  }),
  W = 2e3,
  G = 2e3,
  K = Object.freeze({
    status: `idle`,
    issued: 0
  }),
  q = Object.freeze([]),
  J = Object.freeze({
    type: `timer.clear`
  }),
  Y = Object.freeze({
    status: `disposed`
  });
function X(e, t) {
  if (e.status === `disposed`) return {
    state: e,
    effects: q
  };
  if (t.type === `disposed`) return {
    state: Y,
    effects: e.status === `idle` ? q : [J]
  };
  if (t.type === `copy.requested`) {
    if (!t.enabled || e.status === `copying`) return {
      state: e,
      effects: q
    };
    let n = (e.status === `idle` ? e.issued : e.attempt) + 1,
      r = G,
      i = {
        type: `clipboard.write`,
        attempt: n,
        value: t.value,
        timeoutMs: r
      };
    return e.status === `copied` ? {
      state: {
        status: `copying`,
        attempt: n,
        keepCopied: !0
      },
      effects: [J, i]
    } : {
      state: {
        status: `copying`,
        attempt: n,
        keepCopied: !1
      },
      effects: [i]
    };
  }
  return e.status === `idle` || t.attempt !== e.attempt ? {
    state: e,
    effects: q
  } : e.status === `copying` && t.type === `copy.succeeded` ? {
    state: {
      status: `copied`,
      attempt: e.attempt
    },
    effects: [J, {
      type: `reset.schedule`,
      attempt: e.attempt,
      delayMs: W
    }]
  } : e.status === `copying` && (t.type === `copy.failed` || t.type === `copy.timed-out`) ? {
    state: {
      status: `idle`,
      issued: e.attempt
    },
    effects: [J]
  } : e.status === `copied` && t.type === `reset.elapsed` ? {
    state: {
      status: `idle`,
      issued: e.attempt
    },
    effects: q
  } : {
    state: e,
    effects: q
  };
}
function Z(e) {
  return e.status === `copied` || e.status === `copying` && e.keepCopied;
}
function Q(e, t) {
  return Z(e) ? `ui.textField.copied` : t === `link` ? `ui.textField.copyLink` : `ui.textField.copyToClipboard`;
}
function $(e, t) {
  return Z(e) ? `check` : t === `link` ? `link` : `copy`;
}
var ee = f(`<div data-slot=input-wrapper>`);
function te(t) {
  let i = C(),
    [s, c] = e(t, [`name`, `defaultValue`, `value`, `onChange`, `onKeyDown`, `validationState`, `required`, `disabled`, `readOnly`, `class`, `label`, `hideLabel`, `description`, `error`, `variant`, `copyable`, `copyKind`, `multiline`]),
    [d, f] = o(K),
    h,
    g = e => {
      let t = X(n(d), e);
      t.state !== n(d) && f(t.state), t.effects.forEach(_);
    },
    _ = e => {
      if (e.type === `timer.clear`) {
        clearTimeout(h), h = void 0;
        return;
      }
      if (e.type === `reset.schedule`) {
        h = setTimeout(() => g({
          type: `reset.elapsed`,
          attempt: e.attempt
        }), e.delayMs);
        return;
      }
      h = setTimeout(() => g({
        type: `copy.timed-out`,
        attempt: e.attempt
      }), e.timeoutMs), ne(e.value).then(t => g({
        type: t ? `copy.succeeded` : `copy.failed`,
        attempt: e.attempt
      }), () => g({
        type: `copy.failed`,
        attempt: e.attempt
      }));
    };
  a(() => g({
    type: `disposed`
  }));
  let v = () => Z(d()),
    y = () => i.t(Q(d(), s.copyKind)),
    b = () => g({
      type: `copy.requested`,
      value: s.value ?? s.defaultValue ?? ``,
      enabled: !!s.copyable && !s.disabled
    });
  return u(U, {
    "data-component": `input`,
    get "data-variant"() {
      return s.variant || `normal`;
    },
    get name() {
      return s.name;
    },
    get defaultValue() {
      return s.defaultValue;
    },
    get value() {
      return s.value;
    },
    get onChange() {
      return s.onChange;
    },
    get onKeyDown() {
      return s.onKeyDown;
    },
    onClick: b,
    get required() {
      return s.required;
    },
    get disabled() {
      return s.disabled;
    },
    get readOnly() {
      return s.readOnly;
    },
    get validationState() {
      return s.validationState;
    },
    get children() {
      return [u(l, {
        get when() {
          return s.label;
        },
        get children() {
          return u(U.Label, {
            "data-slot": `input-label`,
            get classList() {
              return {
                "sr-only": s.hideLabel
              };
            },
            get children() {
              return s.label;
            }
          });
        }
      }), (() => {
        var e = ee();
        return p(e, u(l, {
          get when() {
            return s.multiline;
          },
          get fallback() {
            return u(U.Input, r(c, {
              "data-slot": `input-input`,
              get class() {
                return s.class;
              }
            }));
          },
          get children() {
            return u(U.TextArea, r(c, {
              autoResize: !0,
              "data-slot": `input-input`,
              get class() {
                return s.class;
              }
            }));
          }
        }), null), p(e, u(l, {
          get when() {
            return s.copyable;
          },
          get children() {
            return u(F, {
              appearance: `compact`,
              get value() {
                return y();
              },
              placement: `top`,
              gutter: 4,
              get forceOpen() {
                return v() || void 0;
              },
              skipDelayDuration: 0,
              get children() {
                return u(w, {
                  type: `button`,
                  get icon() {
                    return u(m, {
                      get name() {
                        return $(d(), s.copyKind);
                      }
                    });
                  },
                  variant: `ghost`,
                  get disabled() {
                    return s.disabled;
                  },
                  onClick: e => {
                    e.stopPropagation(), b();
                  },
                  tabIndex: -1,
                  "data-slot": `input-copy-button`,
                  get "aria-label"() {
                    return y();
                  }
                });
              }
            });
          }
        }), null), e;
      })(), u(l, {
        get when() {
          return s.description;
        },
        get children() {
          return u(U.Description, {
            "data-slot": `input-description`,
            get children() {
              return s.description;
            }
          });
        }
      }), u(U.ErrorMessage, {
        "data-slot": `input-error`,
        get children() {
          return s.error;
        }
      })];
    }
  });
}
async function ne(e) {
  if (await navigator.clipboard?.writeText(e).then(() => !0, () => !1)) return !0;
  let t = document.activeElement instanceof HTMLElement ? document.activeElement : void 0,
    n = document.createElement(`textarea`);
  n.value = e, n.setAttribute(`readonly`, ``), n.setAttribute(`aria-hidden`, `true`), n.tabIndex = -1, n.style.position = `fixed`, n.style.opacity = `0`, n.style.pointerEvents = `none`, document.body.appendChild(n), n.select();
  let r = document.execCommand(`copy`);
  return n.remove(), t?.focus({
    preventScroll: !0
  }), r;
}
export { te as t };
