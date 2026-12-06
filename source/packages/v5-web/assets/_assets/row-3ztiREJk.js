import { c as e, h as t, x as n } from "./solid-DqNkeKnl.js";
import { _ as r, c as i, f as a, u as o } from "./web-9Hb5TzXy.js";
import { t as s } from "./icon-DBZoqc_u.js";
import { c } from "./gui-B_ZczzYZ.js";
import { t as l } from "./button-OngjAQ2b.js";
import { t as u } from "./icon-button-tTjrRo1U.js";
import { t as d } from "./loader-D-4iAQbB.js";
import { t as f } from "./menu-B1McHSKr.js";
import { m as p } from "./index-DQ8o4doe.js";
var m = r(`<span class=settings-servers-meta>`),
  h = r(`<div class=settings-servers-row><div class=settings-servers-lead><div class=settings-servers-copy><span class="flex min-w-0 items-center gap-1"><bdi class="settings-servers-name truncate"></bdi><span class="shrink-0 rounded-[3px] border border-v2-border-border-base px-1 py-0.5 text-[9px] leading-none text-v2-text-text-muted"></span></span></div></div><div class=settings-servers-actions>`),
  g = r(`<span class=settings-servers-meta>v`);
function _(r) {
  let _ = c(),
    v = () => r.ssh.pending(r.id);
  return t(e, {
    get when() {
      return r.ssh.item(r.id);
    },
    children: c => {
      let y = () => {
        if (c().stage === `ready`) return r.row.health() ?? {
          healthy: !0
        };
        if (c().stage === `incompatible`) return {
          healthy: !1,
          incompatible: !0
        };
        if (c().stage === `failed`) return {
          healthy: !1
        };
      };
      return (() => {
        var b = h(),
          x = b.firstChild,
          S = x.firstChild,
          C = S.firstChild.firstChild,
          w = C.nextSibling,
          T = x.nextSibling;
        return i(x, t(r.row.Indicator, {
          get health() {
            return y();
          },
          get connecting() {
            return c().stage === `connecting`;
          },
          get auth() {
            return c().stage === `authentication`;
          }
        }), S), i(C, () => p(c().config)), i(w, () => _.t(`label`)), i(S, t(e, {
          get when() {
            return c().stage === `authentication`;
          },
          get fallback() {
            return t(e, {
              get when() {
                return r.row.health()?.version;
              },
              children: e => (() => {
                var t = g();
                return t.firstChild, i(t, e, null), t;
              })()
            });
          },
          get children() {
            var e = m();
            return i(e, () => _.t(`stage.authentication`)), e;
          }
        }), null), i(T, t(e, {
          get when() {
            return c().stage === `authentication` || v();
          },
          get children() {
            return t(l, {
              size: `small`,
              variant: `ghost-muted`,
              get disabled() {
                return v();
              },
              get "aria-busy"() {
                return v();
              },
              onClick: () => r.ssh.connect(c().config),
              get children() {
                return [t(e, {
                  get when() {
                    return v();
                  },
                  get children() {
                    return t(d, {
                      class: `size-3.5`
                    });
                  }
                }), o(() => o(() => !!v())() ? _.t(`session.connecting`) : _.t(`action.authenticate`))];
              }
            });
          }
        }), null), i(T, t(f, {
          gutter: 4,
          modal: !1,
          placement: `bottom-end`,
          get children() {
            return [t(f.Trigger, {
              as: u,
              variant: `ghost-muted`,
              size: `small`,
              get icon() {
                return t(s, {
                  name: `outline-dots`
                });
              },
              get "aria-label"() {
                return _.t(`common.moreOptions`);
              }
            }), t(f.Portal, {
              get children() {
                return t(f.Content, {
                  get children() {
                    return t(f.Group, {
                      get children() {
                        return [t(f.GroupLabel, {
                          get children() {
                            return _.t(`server.menu.label`);
                          }
                        }), t(r.row.Items, {}), t(f.Separator, {}), t(f.Item, {
                          onSelect: () => void r.row.remove(),
                          get children() {
                            return _.t(`menu.delete`);
                          }
                        })];
                      }
                    });
                  }
                });
              }
            })];
          }
        }), null), n(() => a(C, `dir`, c().config.name ? `auto` : `ltr`)), b;
      })();
    }
  });
}
export { _ as default };
