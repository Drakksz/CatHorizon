import { F as e, H as t, N as n, P as r, T as i, a, c as o, d as s, h as c, s as l, v as u, x as d, y as f } from "./solid-DqNkeKnl.js";
import { _ as p, a as m, c as h, p as g, u as _ } from "./web-9Hb5TzXy.js";
import { n as v, r as y } from "./current-BIhNefvl.js";
import { t as b } from "./store-Dd_eI9Ib.js";
import { n as x } from "./dialog-CVhNi0n7.js";
import { E as S, i as C } from "./language-BrHO2Rsk.js";
import { m as w } from "./health-B_M5r_k4.js";
import { t as T } from "./button-OngjAQ2b.js";
import { i as E, n as D, o as ee, r as te, t as ne } from "./dialog-Doyo_TVA.js";
import { t as re } from "./loader-D-4iAQbB.js";
import { C as O, w as k } from "./logo-_3Tz97HL.js";
var ie = 15e3,
  A = [];
function ae(e) {
  return j({
    issued: 0,
    key: e.key,
    cached: e.cached
  });
}
function oe(e, t) {
  if (e.status === `disposed`) return {
    state: e,
    effects: A
  };
  if (t.type === `disposed`) return {
    state: {
      status: `disposed`
    },
    effects: e.status === `loading` || e.status === `refreshing` ? [{
      type: `timer.stop`
    }] : A
  };
  if (t.type === `location.changed`) {
    if (t.key === e.key) return {
      state: e,
      effects: A
    };
    let n = j({
      issued: e.issued,
      key: t.key,
      cached: t.cached
    });
    return {
      state: n.state,
      effects: e.status === `loading` || e.status === `refreshing` ? [{
        type: `timer.stop`
      }, ...n.effects] : n.effects
    };
  }
  if (t.type === `retry`) return e.status === `failed` ? j({
    issued: e.issued,
    key: e.key,
    cached: void 0
  }) : {
    state: e,
    effects: A
  };
  if (t.type === `cache.synced`) return M(e, t);
  if (e.status !== `loading` && e.status !== `refreshing` || t.attempt !== e.attempt) return {
    state: e,
    effects: A
  };
  let n = [{
    type: `timer.stop`
  }];
  return t.type === `load.succeeded` ? t.outcome.kind === `signed-out` ? {
    state: {
      status: `signed-out`,
      issued: e.issued,
      key: e.key
    },
    effects: n
  } : {
    state: {
      status: `ready`,
      issued: e.issued,
      key: e.key,
      info: t.outcome.info
    },
    effects: n
  } : {
    state: {
      status: `failed`,
      issued: e.issued,
      key: e.key
    },
    effects: n
  };
}
function se(e) {
  return e.status === `refreshing` ? {
    status: `ready`,
    info: e.info,
    refreshing: !0
  } : e.status === `ready` ? {
    status: `ready`,
    info: e.info,
    refreshing: !1
  } : e.status === `signed-out` || e.status === `failed` ? {
    status: e.status
  } : {
    status: `loading`
  };
}
function j(e) {
  let t = e.issued + 1,
    n = [{
      type: `sync`,
      attempt: t,
      key: e.key
    }, {
      type: `timer.start`,
      attempt: t,
      timeoutMs: ie
    }];
  return e.cached ? {
    state: {
      status: `refreshing`,
      issued: t,
      attempt: t,
      key: e.key,
      info: e.cached
    },
    effects: n
  } : {
    state: {
      status: `loading`,
      issued: t,
      attempt: t,
      key: e.key
    },
    effects: n
  };
}
function M(e, t) {
  if (t.key !== e.key || t.limits === void 0) return {
    state: e,
    effects: A
  };
  let n = t.limits;
  return e.status === `ready` && n === null ? {
    state: {
      status: `signed-out`,
      issued: e.issued,
      key: e.key
    },
    effects: A
  } : n === null ? {
    state: e,
    effects: A
  } : (e.status === `refreshing` || e.status === `ready`) && n !== e.info ? {
    state: {
      ...e,
      info: n
    },
    effects: A
  } : e.status === `signed-out` ? {
    state: {
      status: `ready`,
      issued: e.issued,
      key: e.key,
      info: n
    },
    effects: A
  } : {
    state: e,
    effects: A
  };
}
var N = p(`<div class="flex flex-col items-center gap-3"><span class="text-[13px] leading-text-compact font-[440] tracking-[-0.04px] text-v2-text-text-muted">`),
  P = p(`<div class="flex min-h-[120px] items-center justify-center px-4 pb-4">`),
  F = p(`<span class="flex h-7 min-w-0 flex-1 items-center">`),
  I = p(`<div data-slot=usage-callout class="flex items-stretch gap-0.5 px-4"><div class="w-0.5 shrink-0 bg-v2-state-fg-danger"></div><div class="flex flex-1 flex-col gap-1.5 rounded-r-md bg-v2-state-bg-danger p-3"><p class="m-0 text-[13px] leading-text-base font-[440] tracking-[-0.04px] text-[var(--usage-reached)]">`),
  L = p(`<div class="flex items-start justify-between self-stretch"><div class="flex min-w-0 flex-1 flex-col gap-0.5"><p class="m-0 text-[13px] leading-text-compact font-[440] tracking-[-0.04px] text-v2-text-text-muted">`),
  R = p(`<div class="flex items-center gap-4 self-stretch px-4"><div class="flex min-w-0 flex-1 flex-col gap-1"><p class="m-0 text-[13px] leading-text-base font-[440] tracking-[-0.04px] text-v2-text-text-muted">`),
  z = p(`<div class="flex flex-col gap-4">`),
  B = p(`<div data-component=usage-dialog class="flex flex-col self-stretch">`),
  V = p(`<div class="flex flex-col gap-3"><div class="flex items-center gap-2 pr-5 pl-4"></div><div class="flex flex-col px-3">`),
  H = p(`<span class="flex h-4 items-center rounded-[2px] bg-v2-background-bg-layer-03 px-1 text-[11px] leading-text-tight font-[530] tracking-[0.05px] text-v2-text-text-muted">`),
  U = p(`<div class="flex flex-col self-stretch rounded-lg border-[0.5px] border-v2-border-border-base bg-v2-background-bg-base py-4">`),
  W = p(`<div class="flex flex-col gap-4 self-stretch px-4">`),
  G = p(`<div class="h-[0.5px] shrink-0 self-stretch bg-v2-border-border-base">`),
  ce = p(`<span>`),
  le = p(`<div class="flex items-center justify-between self-stretch">`),
  ue = p(`<div class="flex shrink-0 items-center gap-1.5"><svg width=3 height=3 viewBox="0 0 3 3"aria-hidden=true class="shrink-0 text-v2-icon-icon-muted"><circle cx=1.5 cy=1.5 r=0.5625 fill=currentColor>`),
  de = p(`<div class="flex h-2 items-center self-stretch overflow-hidden rounded-[2px] bg-v2-background-bg-layer-03"><div class=h-2>`);
function fe(a) {
  let d = v(),
    p = C(),
    m = e => JSON.stringify([e.directory, e.workspaceID ?? null]),
    g = ae({
      key: m(a.location),
      cached: t(() => d.location.usage.limits(a.location))
    }),
    [_, y] = i(g.state),
    b = f(() => se(_())),
    x = f(() => {
      let e = b();
      return e.status === `ready` ? e.info : void 0;
    }),
    S,
    w = e => {
      let n = t(_),
        r = oe(n, e);
      r.state !== n && y(r.state), r.effects.forEach(E);
    },
    E = e => {
      if (e.type === `timer.stop`) return clearTimeout(S);
      let n = e.attempt;
      if (e.type === `timer.start`) {
        S = setTimeout(() => w({
          type: `load.timed-out`,
          attempt: n
        }), e.timeoutMs);
        return;
      }
      let r = t(() => a.location);
      d.location.usage.invalidate(r), d.location.usage.sync(r).then(() => {
        let e = d.location.usage.limits(r);
        if (e === void 0) return w({
          type: `load.failed`,
          attempt: n
        });
        w({
          type: `load.succeeded`,
          attempt: n,
          outcome: e === null ? {
            kind: `signed-out`
          } : {
            kind: `limits`,
            info: e
          }
        });
      }).catch(() => w({
        type: `load.failed`,
        attempt: n
      }));
    };
  return e(() => g.effects.forEach(E)), u(n(() => a.location, e => w({
    type: `location.changed`,
    key: m(e),
    cached: d.location.usage.limits(e)
  }), {
    defer: !0
  })), u(n(() => d.location.usage.limits(a.location), e => w({
    type: `cache.synced`,
    key: m(t(() => a.location)),
    limits: e
  }), {
    defer: !0
  })), r(() => w({
    type: `disposed`
  })), c(o, {
    get when() {
      return x();
    },
    get fallback() {
      return c(K, {
        get children() {
          var e = P();
          return h(e, c(s, {
            get children() {
              return [c(l, {
                get when() {
                  return b().status === `loading`;
                },
                get children() {
                  return c(re, {});
                }
              }), c(l, {
                get when() {
                  return b().status === `failed`;
                },
                get children() {
                  var e = N(),
                    t = e.firstChild;
                  return h(t, () => p.t(`usage.error`)), h(e, c(T, {
                    variant: `neutral`,
                    onClick: () => w({
                      type: `retry`
                    }),
                    get children() {
                      return p.t(`usage.retry`);
                    }
                  }), null), e;
                }
              }), c(l, {
                get when() {
                  return b().status === `signed-out`;
                },
                get children() {
                  return c(J, {
                    gap: 8,
                    get children() {
                      return c(Y, {
                        get children() {
                          return [c(Z, {
                            class: `font-[530] text-v2-text-text-base`,
                            get children() {
                              return p.t(`usage.signedOut.title`);
                            }
                          }), c(Z, {
                            class: `text-v2-text-text-muted`,
                            get children() {
                              return p.t(`usage.signedOut.body`);
                            }
                          })];
                        }
                      });
                    }
                  });
                }
              })];
            }
          })), e;
        }
      });
    },
    children: e => c(pe, {
      get info() {
        return e();
      },
      get model() {
        return a.model;
      },
      get credits() {
        return a.credits;
      },
      get onSwitchModel() {
        return a.onSwitchModel;
      }
    })
  });
}
function pe(e) {
  let t = C(),
    n = S(),
    r = x(),
    i = k(),
    s = () => O(e.info, {
      model: e.model,
      credits: e.credits
    }),
    l = () => s().workspace ?? t.t(`usage.workspace.fallback`),
    u = e => new Intl.ListFormat(t.intl(), {
      style: `long`,
      type: `conjunction`
    }).format(e),
    d = e => {
      let n = Math.max(1, Math.floor((e - Date.now()) / 6e4));
      return n >= 1440 ? t.t(`usage.duration.days`, {
        days: Math.floor(n / 1440),
        hours: Math.floor(n % 1440 / 60)
      }) : n >= 60 ? t.t(`usage.duration.hours`, {
        hours: Math.floor(n / 60),
        minutes: n % 60
      }) : t.t(`usage.duration.minutes`, {
        minutes: n
      });
    },
    f = e => {
      if (e.kind === `all`) return t.t(`usage.budget.all`);
      if (e.kind === `each`) return t.t(`usage.budget.each`);
      if (e.kind === `vendors`) {
        let n = {
          vendors: u(e.vendors),
          price: e.price === void 0 ? `` : i.money(e.price, `auto`)
        };
        return e.price === void 0 ? t.t(e.each ? `usage.budget.vendorsEach` : `usage.budget.vendors`, n) : t.t(e.each ? `usage.budget.vendorsPriceEach` : `usage.budget.vendorsPrice`, n);
      }
      if (e.kind === `price`) return t.t(e.each ? `usage.budget.priceEach` : `usage.budget.price`, {
        price: i.money(e.price, `auto`)
      });
      let n = e.names.length > 2 ? t.plural(`usage.budget.modelsMore`, e.names.length - 2, {
        first: e.names[0],
        second: e.names[1]
      }) : u(e.names);
      return e.each ? t.t(`usage.budget.modelsEach`, {
        models: n
      }) : n;
    },
    p = e => {
      let n = {
          limit: i.money(e.limit, `auto`),
          workspace: l()
        },
        r = {
          you: e.perModel ? `usage.budget.youEach` : `usage.budget.you`,
          everyone: e.perModel ? `usage.budget.everyoneEach` : `usage.budget.everyone`,
          group: e.perModel ? `usage.budget.groupEach` : `usage.budget.group`
        };
      return [t.t(r[e.sharing], n), ...e.notes.map(t => m(t, e))].join(` · `);
    },
    m = (e, n) => e.kind === `runs-out-first` ? t.t(`usage.note.runsOutFirst`) : e.kind === `paused` ? t.t(`usage.note.paused`, {
      label: f(n.label)
    }) : e.kind === `includes-web-search` ? t.t(`usage.note.webSearch`) : e.kind === `paused-by` ? t.t(e.shared ? `usage.note.pausedByWorkspace` : `usage.note.pausedByBudget`) : t.t(`usage.note.currentModel`, {
      model: e.name
    }),
    g = () => {
      let e = s().footer;
      return e.kind === `credits-only` ? t.t(`usage.footer.creditsOnly`, {
        workspace: l()
      }) : t.t(e.kind === `budgets-reset` ? `usage.footer.budgetsReset` : `usage.footer.resets`, {
        time: i.time(e.resetsAt)
      });
    },
    v = e => {
      if (e.kind === `credits`) return {
        title: t.t(`usage.callout.credits.title`, {
          workspace: l()
        }),
        body: t.t(`usage.callout.credits.body`)
      };
      let n = {
        workspace: l(),
        time: i.time(e.resetsAt)
      };
      return e.kind === `workspace` ? {
        title: t.t(`usage.callout.workspace.title`),
        body: t.t(`usage.callout.workspace.body`, n)
      } : {
        title: t.t(`usage.callout.personal.title`),
        body: t.t(`usage.callout.personal.body`, n)
      };
    },
    y = e => {
      if (e.kind === `other-models`) return {
        title: t.t(`usage.action.otherModels.title`),
        body: e.vendors.length > 0 ? t.t(`usage.action.otherModels.vendors`, {
          vendors: u(e.vendors)
        }) : t.t(`usage.action.otherModels.body`)
      };
      let n = i.money(e.limit, `auto`);
      return {
        title: e.vendors.length > 0 ? t.t(`usage.action.each.titleVendors`, {
          vendors: u(e.vendors)
        }) : t.t(`usage.action.each.title`),
        body: e.suggestion ? t.t(`usage.action.each.suggestion`, {
          limit: n,
          model: e.suggestion.name,
          left: i.money(e.suggestion.left)
        }) : t.t(`usage.action.each.body`, {
          limit: n
        })
      };
    },
    b = () => {
      r.close(), e.onSwitchModel?.();
    };
  return c(K, {
    get footer() {
      return [(() => {
        var e = F();
        return h(e, c(Z, {
          class: `text-v2-text-text-faint`,
          get children() {
            return g();
          }
        })), e;
      })(), c(T, {
        variant: `ghost`,
        class: `text-v2-text-text-muted!`,
        onClick: () => n.openExternal(e.info.workspace.usageURL),
        get children() {
          return t.t(`usage.footer.details`);
        }
      })];
    },
    get children() {
      return [c(o, {
        get when() {
          return s().callout;
        },
        children: e => (() => {
          var t = I(),
            n = t.firstChild.nextSibling,
            r = n.firstChild;
          return h(n, c(Z, {
            class: `font-[530] text-[var(--usage-reached)]`,
            get children() {
              return v(e()).title;
            }
          }), r), h(r, () => v(e()).body), t;
        })()
      }), c(o, {
        get when() {
          return s().go;
        },
        children: e => c(q, {
          get label() {
            return t.t(`usage.section.go`);
          },
          get children() {
            return c(J, {
              get children() {
                return c(a, {
                  get each() {
                    return e();
                  },
                  children: (e, n) => [c(o, {
                    get when() {
                      return n() > 0;
                    },
                    get children() {
                      return c(X, {});
                    }
                  }), c(me, {
                    row: e,
                    get used() {
                      return t.t(`usage.go.used`, {
                        percent: Math.round(e.percent)
                      });
                    },
                    get children() {
                      return t.t(`usage.go.resetsIn`, {
                        duration: d(e.resetsAt)
                      });
                    }
                  })]
                });
              }
            });
          }
        })
      }), c(q, {
        get label() {
          return t.t(`usage.section.console`);
        },
        get badge() {
          return s().workspace;
        },
        get dimmed() {
          return s().dimmed;
        },
        get children() {
          return c(o, {
            get when() {
              return s().budgets.length > 0;
            },
            get fallback() {
              return c(J, {
                gap: 8,
                get children() {
                  return c(Y, {
                    get children() {
                      return [c(Z, {
                        class: `font-[530] text-v2-text-text-base`,
                        get children() {
                          return t.t(`usage.empty.title`);
                        }
                      }), c(Z, {
                        class: `text-v2-text-text-muted`,
                        get children() {
                          return t.t(`usage.empty.body`, {
                            workspace: l()
                          });
                        }
                      })];
                    }
                  });
                }
              });
            },
            get children() {
              return c(J, {
                get children() {
                  return [c(a, {
                    get each() {
                      return s().budgets;
                    },
                    children: (e, n) => [c(o, {
                      get when() {
                        return n() > 0;
                      },
                      get children() {
                        return c(X, {});
                      }
                    }), c(Y, {
                      get children() {
                        return [(() => {
                          var n = L(),
                            r = n.firstChild,
                            a = r.firstChild;
                          return h(r, c(Z, {
                            class: `font-[530] text-v2-text-text-base`,
                            get children() {
                              return f(e.label);
                            }
                          }), a), h(a, () => p(e)), h(n, c(Q, {
                            get status() {
                              return _(() => !!e.reached)() ? t.t(`usage.budget.reached`) : t.t(`usage.budget.left`, {
                                amount: i.money(e.left)
                              });
                            },
                            get reached() {
                              return e.reached;
                            },
                            get children() {
                              return _(() => !!e.reached)() ? t.t(`usage.budget.spentOf`, {
                                spent: i.money(e.spent),
                                limit: i.money(e.limit, `auto`)
                              }) : t.t(`usage.budget.of`, {
                                limit: i.money(e.limit, `auto`)
                              });
                            }
                          }), null), n;
                        })(), c($, {
                          get fill() {
                            return e.fill;
                          },
                          get reached() {
                            return e.reached;
                          }
                        })];
                      }
                    })]
                  }), c(o, {
                    get when() {
                      return s().action;
                    },
                    children: e => (() => {
                      var n = R(),
                        r = n.firstChild,
                        i = r.firstChild;
                      return h(r, c(Z, {
                        class: `font-[530] text-v2-text-text-base`,
                        get children() {
                          return y(e()).title;
                        }
                      }), i), h(i, () => y(e()).body), h(n, c(T, {
                        variant: `neutral`,
                        onClick: b,
                        get children() {
                          return t.t(`usage.action.switch`);
                        }
                      }), null), n;
                    })()
                  })];
                }
              });
            }
          });
        }
      })];
    }
  });
}
function K(e) {
  let t = C(),
    n = y(),
    [r, i] = b({
      running: !1,
      done: !1,
      failed: !1
    }),
    a = async () => {
      i({
        running: !0,
        done: !1,
        failed: !1
      });
      try {
        let e = n.conn;
        if (!(`http` in e) || !e.http?.url) return;
        let t = new URL(`/_larpcode/reset-limits?mode=fresh`, e.http.url),
          r = {
            "content-type": `application/json`
          };
        e.http.password && (r.authorization = `Basic ${w({
          password: e.http.password
        })}`);
        let a = await fetch(t, {
          method: `POST`,
          headers: r
        });
        if (!a.ok) {
          let e = `HTTP ${a.status}`;
          try {
            let t = await a.json();
            t?.error && (e = t.error);
          } catch {}
          throw Error(e);
        }
        i({
          running: !1,
          done: !0,
          failed: !1
        }), setTimeout(() => {
          typeof window < `u` && window.location.reload();
        }, 1500);
      } catch {
        i({
          running: !1,
          done: !1,
          failed: !0
        }), setTimeout(() => i({
          running: !1,
          done: !1,
          failed: !1
        }), 6e3);
      }
    },
    s = () => r.running ? `Resetting…` : r.done ? `Reset ✓` : r.failed ? `Reset failed, retry` : `Reset limits`;
  return c(ne, {
    fit: !0,
    containerClass: `w-[min(calc(100vw-32px),512px)]!`,
    get children() {
      var n = B();
      return h(n, c(E, {
        get children() {
          return c(ee, {
            get title() {
              return t.t(`usage.title`);
            }
          });
        }
      }), null), h(n, c(D, {
        get children() {
          var t = z();
          return h(t, () => e.children), t;
        }
      }), null), h(n, c(te, {
        get children() {
          return [c(o, {
            get when() {
              return e.footer;
            },
            get children() {
              return e.footer;
            }
          }), c(T, {
            variant: `ghost`,
            class: `text-v2-text-text-muted!`,
            onClick: a,
            get disabled() {
              return r.running;
            },
            title: `Zero local token/cost counters (does not affect openai Console budgets)`,
            get children() {
              return s();
            }
          })];
        }
      }), null), n;
    }
  });
}
function q(e) {
  return (() => {
    var t = V(),
      n = t.firstChild,
      r = n.nextSibling;
    return h(n, c(Z, {
      class: `text-v2-text-text-muted`,
      get children() {
        return e.label;
      }
    }), null), h(n, c(o, {
      get when() {
        return e.badge;
      },
      children: e => (() => {
        var t = H();
        return h(t, e), t;
      })()
    }), null), h(r, () => e.children), d(() => t.classList.toggle(`opacity-60`, !!e.dimmed)), t;
  })();
}
function J(e) {
  return (() => {
    var t = U();
    return h(t, () => e.children), d(n => {
      var r = e.gap === 8,
        i = e.gap !== 8;
      return r !== n.e && t.classList.toggle(`gap-2`, n.e = r), i !== n.t && t.classList.toggle(`gap-4`, n.t = i), n;
    }, {
      e: void 0,
      t: void 0
    }), t;
  })();
}
function Y(e) {
  return (() => {
    var t = W();
    return h(t, () => e.children), t;
  })();
}
function X() {
  return G();
}
function Z(e) {
  return (() => {
    var t = ce();
    return h(t, () => e.children), d(() => m(t, `min-w-0 truncate text-[13px] leading-text-compact font-[440] tracking-[-0.04px] ${e.class ?? ``}`)), t;
  })();
}
function me(e) {
  let t = C();
  return c(Y, {
    get children() {
      return [(() => {
        var n = le();
        return h(n, c(Z, {
          class: `font-[530] text-v2-text-text-base`,
          get children() {
            return t.t(`usage.go.${e.row.window}`);
          }
        }), null), h(n, c(Q, {
          get status() {
            return e.used;
          },
          get reached() {
            return e.row.limited;
          },
          get children() {
            return e.children;
          }
        }), null), n;
      })(), c($, {
        get fill() {
          return e.row.percent / 100;
        },
        get reached() {
          return e.row.limited;
        }
      })];
    }
  });
}
function Q(e) {
  return (() => {
    var t = ue(),
      n = t.firstChild;
    return h(t, c(Z, {
      get class() {
        return `font-[530] tabular-nums ${e.reached ? `text-[var(--usage-reached)]` : `text-v2-text-text-base`}`;
      },
      get children() {
        return e.status;
      }
    }), n), h(t, c(Z, {
      class: `text-v2-text-text-muted`,
      get children() {
        return e.children;
      }
    }), null), t;
  })();
}
function $(e) {
  return (() => {
    var t = de(),
      n = t.firstChild;
    return d(t => {
      var r = !e.reached,
        i = !!e.reached,
        a = `${Math.max(0, Math.min(1, e.fill)) * 100}%`;
      return r !== t.e && n.classList.toggle(`bg-v2-background-bg-inverse`, t.e = r), i !== t.t && n.classList.toggle(`bg-[var(--usage-reached)]`, t.t = i), a !== t.a && g(n, `width`, t.a = a), t;
    }, {
      e: void 0,
      t: void 0,
      a: void 0
    }), t;
  })();
}
export { fe as DialogUsage };
