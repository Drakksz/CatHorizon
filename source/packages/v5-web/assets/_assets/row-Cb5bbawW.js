import { c as e, h as t, y as n } from "./solid-DqNkeKnl.js";
import { _ as r, c as i } from "./web-9Hb5TzXy.js";
import { t as a } from "./icon-DBZoqc_u.js";
import { c as o } from "./gui-B_ZczzYZ.js";
import { t as s } from "./button-OngjAQ2b.js";
import { t as c } from "./icon-button-tTjrRo1U.js";
import { t as l } from "./menu-B1McHSKr.js";
import { p as u } from "./index-DwT3m3xH.js";
var d = r(`<div class=settings-servers-row><div class=settings-servers-lead><div class=settings-servers-copy><span class="flex min-w-0 items-center gap-1"><span class=settings-servers-name></span><span class="shrink-0 rounded-[3px] border border-v2-border-border-base px-1 py-0.5 text-[9px] leading-none text-v2-text-text-muted"></span></span><span class=settings-servers-meta></span></div></div><div class=settings-servers-actions>`);
function f(r) {
  let f = o(),
    p = n(() => u(r.state(), r.distro));
  return t(e, {
    get when() {
      return r.api();
    },
    children: n => (() => {
      var o = d(),
        u = o.firstChild,
        m = u.firstChild,
        h = m.firstChild,
        g = h.firstChild,
        _ = g.nextSibling,
        v = h.nextSibling,
        y = u.nextSibling;
      return i(u, t(r.row.Indicator, {
        get health() {
          return r.row.health();
        }
      }), m), i(g, () => r.distro), i(_, () => f.t(`server.label`)), i(v, t(e, {
        get when() {
          return p().version;
        },
        children: e => `v${e()}`
      })), i(y, t(e, {
        get when() {
          return p().button;
        },
        children: e => t(s, {
          size: `small`,
          get disabled() {
            return e().disabled;
          },
          onClick: () => r.run(() => n().installOpencode({
            name: r.distro
          })),
          get children() {
            return f.t(e().label);
          }
        })
      }), null), i(y, t(l, {
        gutter: 4,
        modal: !1,
        placement: `bottom-end`,
        get children() {
          return [t(l.Trigger, {
            as: c,
            variant: `ghost-muted`,
            size: `small`,
            get icon() {
              return t(a, {
                name: `outline-dots`
              });
            },
            get "aria-label"() {
              return f.t(`common.moreOptions`);
            }
          }), t(l.Portal, {
            get children() {
              return t(l.Content, {
                get children() {
                  return t(l.Group, {
                    get children() {
                      return [t(l.GroupLabel, {
                        get children() {
                          return f.t(`server.menu.label`);
                        }
                      }), t(r.row.Items, {}), t(l.Separator, {}), t(l.Item, {
                        get disabled() {
                          return !p().removable;
                        },
                        onSelect: () => r.run(() => r.row.remove()),
                        get children() {
                          return f.t(`menu.remove`);
                        }
                      })];
                    }
                  });
                }
              });
            }
          })];
        }
      }), null), o;
    })()
  });
}
export { f as default };
