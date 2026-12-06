import { h as e, x as t } from "./solid-DqNkeKnl.js";
import { _ as n, c as r, f as i } from "./web-9Hb5TzXy.js";
import { t as a } from "./icon-DBZoqc_u.js";
import { i as o } from "./i18n-Ce8SjTLp.js";
import { t as s } from "./icon-button-tTjrRo1U.js";
import { t as c } from "./tooltip-wFIVTIbq.js";
var l = n(`<div data-component=preview-controls role=group><span data-slot=preview-controls-divider aria-hidden></span><span data-slot=preview-controls-divider aria-hidden>`);
function u(n) {
  let u = o();
  return (() => {
    var o = l(),
      d = o.firstChild,
      f = d.nextSibling;
    return r(o, e(c, {
      get value() {
        return u.t(`ui.preview.zoomIn`);
      },
      placement: `top`,
      get children() {
        return e(s, {
          variant: `ghost-muted`,
          size: `large`,
          get "aria-label"() {
            return u.t(`ui.preview.zoomIn`);
          },
          get disabled() {
            return n.disabled || n.zoomInDisabled;
          },
          get onClick() {
            return n.onZoomIn;
          },
          get icon() {
            return e(a, {
              name: `outline-magnifier-plus`,
              size: `normal`
            });
          }
        });
      }
    }), d), r(o, e(c, {
      get value() {
        return u.t(`ui.preview.zoomOut`);
      },
      placement: `top`,
      get children() {
        return e(s, {
          variant: `ghost-muted`,
          size: `large`,
          get "aria-label"() {
            return u.t(`ui.preview.zoomOut`);
          },
          get disabled() {
            return n.disabled || n.zoomOutDisabled;
          },
          get onClick() {
            return n.onZoomOut;
          },
          get icon() {
            return e(a, {
              name: `outline-magnifier-minus`,
              size: `normal`
            });
          }
        });
      }
    }), f), r(o, e(c, {
      get value() {
        return u.t(`ui.preview.fit`);
      },
      placement: `top`,
      get children() {
        return e(s, {
          variant: `ghost-muted`,
          size: `large`,
          get "aria-label"() {
            return u.t(`ui.preview.fit`);
          },
          get disabled() {
            return n.disabled;
          },
          get onClick() {
            return n.onFit;
          },
          get icon() {
            return e(a, {
              name: `outline-expand`,
              size: `normal`
            });
          }
        });
      }
    }), null), t(() => i(o, `aria-label`, u.t(`ui.preview.controls`))), o;
  })();
}
export { u as t };
