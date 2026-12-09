const __vite__mapDeps = (i, m = __vite__mapDeps, d = m.f || (m.f = ["_assets/scanner-BRtPZeQi.js", "_assets/solid-DqNkeKnl.js", "_assets/rolldown-runtime-hePW80VL.js", "_assets/web-9Hb5TzXy.js", "_assets/language-BrHO2Rsk.js", "_assets/store-Dd_eI9Ib.js", "_assets/dist-B9YgRPxJ.js", "_assets/helper-lIsiF35T.js", "_assets/i18n-Ce8SjTLp.js", "_assets/LP6E37CW-CwzTDif9.js", "_assets/toast-BWEndE8g.js", "_assets/reduced-nsQJmDHw.js", "_assets/toast-H4Zvf7UO.css", "_assets/button-JBQJKnwd.css", "_assets/encode-DO9V0ZMq.js", "_assets/path-m0dFCAHb.js", "_assets/desktop-native-BhP_3w8L.js", "_assets/preload-helper-Czpn1I53.js", "_assets/button-OngjAQ2b.js", "_assets/icon-DBZoqc_u.js", "_assets/icon-BDQzFLnz.css", "_assets/method-BdS442G5.js", "_assets/health-B_M5r_k4.js", "_assets/promise-CKCZkyvx.js", "_assets/shared-events-BRO736Wd.js", "_assets/scanner-mqYrisfU.css"])) => i.map(i => d[i]);
import { A as e, c as t, h as n, l as r, x as i } from "./solid-DqNkeKnl.js";
import { _ as a, c as o, f as s, i as c } from "./web-9Hb5TzXy.js";
import { i as l } from "./language-BrHO2Rsk.js";
import { t as u } from "./preload-helper-Czpn1I53.js";
import { t as d } from "./button-OngjAQ2b.js";
import { t as f } from "./text-input-D5cDrw0p.js";
import { n as p, t as m } from "./method-BdS442G5.js";
var h = a(`<svg xmlns=http://www.w3.org/2000/svg viewBox="0 0 260 42"fill=none><text x=130 y=30 text-anchor=middle font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"font-size=24 font-weight=700 letter-spacing=1.5>CatHorizon`);
function g(e) {
  return (() => {
    var t = h(),
      n = t.firstChild;
    return i(r => {
      var i = {
          [e.class ?? ``]: !!e.class
        },
        a = e.outline ? `none` : `currentColor`,
        o = e.outline ? `currentColor` : void 0,
        l = e.outline ? 1 : void 0,
        u = e.muted === !1 ? 1 : .7;
      return r.e = c(t, i, r.e), a !== r.t && s(n, `fill`, r.t = a), o !== r.a && s(n, `stroke`, r.a = o), l !== r.o && s(n, `stroke-width`, r.o = l), u !== r.i && s(n, `opacity`, r.i = u), r;
    }, {
      e: void 0,
      t: void 0,
      a: void 0,
      o: void 0,
      i: void 0
    }), t;
  })();
}
var _ = a(`<div class=server-connect-field><label for=server-connect-url>`),
  v = a(`<div class=server-connect-field><label for=server-connect-password></label><p id=server-connect-password-hint class=server-connect-hint>`),
  y = a(`<p id=server-connect-error class=server-connect-error role=alert>`),
  b = a(`<form>`),
  x = a(`<footer><p></p><code dir=ltr>opencode pair`),
  S = a(`<main data-component=connect-server aria-labelledby=server-connect-title><div class=server-connect-content><div class=server-connect-brand role=img></div><header><h1 id=server-connect-title></h1><p>`),
  C = a(`<p role=status>`),
  w = a(`<div class=server-connect-field><label for=server-connect-link>`),
  T = a(`<p>`),
  E = e(() => u(() => import(`./scanner-BRtPZeQi.js`).then(e => ({
    default: e.PairingScanner
  })), __vite__mapDeps([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25])));
function D(e = {}) {
  let a = l(),
    c = p({
      surface: `screen`,
      target: {
        kind: `connect`,
        url: e.url
      }
    }),
    u = c.view;
  return (() => {
    var e = S(),
      l = e.firstChild,
      p = l.firstChild,
      h = p.nextSibling.firstChild,
      D = h.nextSibling;
    return o(p, n(g, {})), o(h, () => a.t(`server.connect.title`)), o(D, () => a.t(u().draft.method === `link` ? `server.connect.description.pairing` : `server.connect.description`)), o(l, n(t, {
      get when() {
        return !u().scanning;
      },
      get fallback() {
        return n(r, {
          get fallback() {
            return (() => {
              var e = C();
              return o(e, () => a.t(`server.connect.camera.starting`)), e;
            })();
          },
          get children() {
            return n(E, {
              get redeem() {
                return c.redeem;
              },
              onCancel: () => c.dispatch({
                type: `scan.cancelled`
              }),
              onScan: e => c.dispatch({
                type: `scan.completed`,
                link: e
              })
            });
          }
        });
      },
      get children() {
        return [(() => {
          var e = b();
          return e.addEventListener(`submit`, e => {
            e.preventDefault(), c.dispatch({
              type: `submitted`
            });
          }), o(e, n(t, {
            get when() {
              return u().draft.method === `password`;
            },
            get fallback() {
              return (() => {
                var e = w(),
                  t = e.firstChild;
                return o(t, () => a.t(`server.connect.link`)), o(e, n(f, {
                  id: `server-connect-link`,
                  name: `link`,
                  dir: `ltr`,
                  type: `text`,
                  inputMode: `url`,
                  autocapitalize: `off`,
                  spellcheck: !1,
                  required: !0,
                  appearance: `large`,
                  get placeholder() {
                    return a.t(`server.connect.link.placeholder`);
                  },
                  get value() {
                    return u().draft.link;
                  },
                  get disabled() {
                    return u().disabled;
                  },
                  get "aria-describedby"() {
                    return u().error ? `server-connect-error` : void 0;
                  },
                  onInput: e => c.dispatch({
                    type: `field.changed`,
                    field: `link`,
                    value: e.currentTarget.value
                  })
                }), null), e;
              })();
            },
            get children() {
              return [(() => {
                var e = _(),
                  t = e.firstChild;
                return o(t, () => a.t(`dialog.server.add.url`)), o(e, n(f, {
                  id: `server-connect-url`,
                  name: `server`,
                  dir: `ltr`,
                  type: `text`,
                  inputMode: `url`,
                  autocomplete: `url`,
                  autocapitalize: `off`,
                  spellcheck: !1,
                  required: !0,
                  appearance: `large`,
                  get placeholder() {
                    return a.t(`dialog.server.add.placeholder`);
                  },
                  get value() {
                    return u().draft.url;
                  },
                  get disabled() {
                    return u().disabled;
                  },
                  get "aria-describedby"() {
                    return u().error ? `server-connect-error` : void 0;
                  },
                  onInput: e => c.dispatch({
                    type: `field.changed`,
                    field: `url`,
                    value: e.currentTarget.value
                  })
                }), null), e;
              })(), (() => {
                var e = v(),
                  t = e.firstChild,
                  r = t.nextSibling;
                return o(t, () => a.t(`dialog.server.add.password`)), o(e, n(f, {
                  id: `server-connect-password`,
                  name: `password`,
                  type: `password`,
                  autocomplete: `current-password`,
                  appearance: `large`,
                  get value() {
                    return u().draft.password;
                  },
                  get disabled() {
                    return u().disabled;
                  },
                  "aria-describedby": `server-connect-password-hint`,
                  onInput: e => c.dispatch({
                    type: `field.changed`,
                    field: `password`,
                    value: e.currentTarget.value
                  })
                }), r), o(r, () => a.t(`server.connect.password.hint`)), e;
              })()];
            }
          }), null), o(e, n(t, {
            get when() {
              return u().error;
            },
            get children() {
              var e = y();
              return o(e, () => u().error), e;
            }
          }), null), o(e, n(d, {
            type: `submit`,
            variant: `contrast`,
            size: `large`,
            get disabled() {
              return !u().canSubmit;
            },
            get children() {
              return a.t(u().busy ? `dialog.server.add.checking` : `server.connect.button`);
            }
          }), null), e;
        })(), n(t, {
          get when() {
            return u().showScan;
          },
          get children() {
            return n(d, {
              variant: `neutral`,
              size: `large`,
              get disabled() {
                return !u().canScan;
              },
              onClick: () => c.dispatch({
                type: `scan.started`
              }),
              get children() {
                return a.t(`server.connect.scan`);
              }
            });
          }
        }), n(t, {
          get when() {
            return u().cameraHint;
          },
          children: e => (() => {
            var t = T();
            return o(t, e), t;
          })()
        }), n(m, {
          get method() {
            return u().draft.method;
          },
          get disabled() {
            return u().disabled;
          },
          onChange: e => c.dispatch({
            type: `method.changed`,
            method: e
          })
        }), n(t, {
          get when() {
            return u().draft.method === `link`;
          },
          get children() {
            var e = x(),
              t = e.firstChild;
            return o(t, () => a.t(`server.connect.pair.link`)), e;
          }
        })];
      }
    }), null), i(() => s(p, `aria-label`, a.t(`server.connect.brand`))), e;
  })();
}
export { D as ConnectServerScreen };
