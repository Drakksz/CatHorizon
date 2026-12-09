import { c as e, h as t, y as n } from "./solid-DqNkeKnl.js";
import { n as r, r as i, t as a } from "./current-BIhNefvl.js";
import { D as o, s } from "./health-B_M5r_k4.js";
import { Gt as c, Jt as l, Kt as u, Ot as d, qt as f } from "./index-DwT3m3xH.js";
import { t as p } from "./models-CNcsiO2r.js";
import { t as m } from "./image-studio-C7X_PFT9.js";
function h() {
  let r = o(),
    i = n(() => r.list.find(e => `http` in e && e.http?.url));
  return t(e, {
    get when() {
      return i();
    },
    get fallback() {
      return t(l, {
        padded: !0,
        get children() {
          return t(f, {
            raised: !0,
            get children() {
              return t(u, {
                reason: `unreachable`
              });
            }
          });
        }
      });
    },
    children: e => t(a, {
      get conn() {
        return e();
      },
      get signedOut() {
        return t(l, {
          padded: !0,
          get children() {
            return t(f, {
              raised: !0,
              get children() {
                return t(c, {
                  get conn() {
                    return e();
                  }
                });
              }
            });
          }
        });
      },
      get children() {
        return t(g, {});
      }
    })
  });
}
function g() {
  let a = i(),
    o = r(),
    c = n(() => o.location.default().directory);
  return t(e, {
    get when() {
      return !s(a.health);
    },
    get fallback() {
      return t(l, {
        padded: !0,
        get children() {
          return t(f, {
            raised: !0,
            get children() {
              return t(u, {
                reason: `incompatible`
              });
            }
          });
        }
      });
    },
    get children() {
      return t(e, {
        get when() {
          return c();
        },
        keyed: !0,
        get fallback() {
          return t(m, {});
        },
        children: e => t(p, {
          directory: e,
          get children() {
            return t(d, {
              directory: e,
              get children() {
                return t(m, {});
              }
            });
          }
        })
      });
    }
  });
}
export { h as ImageStudioRoute };
