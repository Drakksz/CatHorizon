import { c as e, h as t, y as n } from "./solid-DqNkeKnl.js";
import { n as r, r as i, t as a } from "./current-CVmUuhob.js";
import { D as o, s } from "./health-Dl7rgX9b.js";
import { Gt as c, Kt as l, Ot as u, Ut as d, Wt as f } from "./index-DQ8o4doe.js";
import { t as p } from "./models-BUAMkQrC.js";
import { t as m } from "./image-studio-CJyCW02B.js";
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
          return t(c, {
            raised: !0,
            get children() {
              return t(f, {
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
            return t(c, {
              raised: !0,
              get children() {
                return t(d, {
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
    d = n(() => o.location.default().directory);
  return t(e, {
    get when() {
      return !s(a.health);
    },
    get fallback() {
      return t(l, {
        padded: !0,
        get children() {
          return t(c, {
            raised: !0,
            get children() {
              return t(f, {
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
          return d();
        },
        keyed: !0,
        get fallback() {
          return t(m, {});
        },
        children: e => t(p, {
          directory: e,
          get children() {
            return t(u, {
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
