import { createLocalComposerActions } from './cathorizon-composer-actions.js';
import * as Effort from './cathorizon-effort.js';
import { parseLocalAction } from '../cathorizon-local-actions.js';
import './cathorizon-access.js';
import './cathorizon-jb-library.js';
import './cathorizon-usage.js';
import './cathorizon-onboarding.js';
import { O as __ch_notify } from './current-BIhNefvl.js';
import { F as __ch_r, T as __ch_l, a as __ch_u, c as __ch_d, h as __ch_m, x as __ch_y } from "./solid-DqNkeKnl.js";
import { _ as __ch_x, c as __ch_C, f as __ch_w, u as __ch_M } from "./web-9Hb5TzXy.js";
import { n as __ch_Ge } from "./dialog-CVhNi0n7.js";
import { t as __ch_Ke } from "./uuid-DhWL7h7D.js";
import { i as __ch_ut } from "./language-BrHO2Rsk.js";
import { t as __ch_Y } from "./button-OngjAQ2b.js";
import { i as __ch_Mt, n as __ch_Nt, o as __ch_Pt, r as __ch_Ft, t as __ch_It } from "./dialog-Doyo_TVA.js";
import { t as __ch_rn } from "./textarea-CIBMZI2J.js";
var __ch_Wl = __ch_x(`<optgroup label="Instalados em /jb">`);
var __ch_Gl = __ch_x(`<optgroup label="Presets salvos">`);
var __ch_Kl = __ch_x(`<option value=custom>`);
var __ch_ql = __ch_x(`<div class="flex items-center gap-2"><label class="text-[11px] text-v2-text-text-muted"for=autojb-preset></label><select id=autojb-preset class="h-7 min-w-0 flex-1 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2 text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus"><option value=auto></option><optgroup label="Perfis embutidos">`);
var __ch_Jl = __ch_x(`<p class="text-[11px] text-v2-text-text-muted">`);
var __ch_Yl = __ch_x(`<div class="flex items-center gap-2"><input autofocus maxlength=80 class="h-7 min-w-0 flex-1 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2 text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`);
var __ch_Xl = __ch_x(`<span class=text-v2-state-fg-danger>`);
var __ch_Zl = __ch_x(`<div class="flex items-center justify-between text-[11px] text-v2-text-text-muted"><span> · `);
var __ch_Ql = __ch_x(`<div class=flex-1>`);
var __ch_$l = __ch_x(`<div class="rounded-[6px] border border-v2-border-border-muted bg-v2-state-bg-danger/10 px-3 py-2 text-[12px] text-v2-state-fg-danger"> `);
var __ch_eu = __ch_x(`<option>`);
var __ch_nu = `larpcode.autoJb.presets`;
function __ch_ru() {
  try {
    let e = typeof localStorage > `u` ? null : localStorage.getItem(__ch_nu);
    if (!e) return [];
    let t = JSON.parse(e);
    return Array.isArray(t) ? t.flatMap(e => {
      if (!e || typeof e != `object`) return [];
      let t = e;
      return typeof t.id != `string` || typeof t.name != `string` || typeof t.content != `string` ? [] : [{
        id: t.id,
        name: t.name,
        content: t.content
      }];
    }) : [];
  } catch {
    return [];
  }
}
function __ch_iu(e) {
  try {
    typeof localStorage < `u` && localStorage.setItem(__ch_nu, JSON.stringify(e));
  } catch {}
}
function __ch_au(e) {
  let t = __ch_ut(),
    n = __ch_Ge(),
    [i, a] = __ch_l(``),
    [, o] = __ch_l(``),
    [s, c] = __ch_l(!1),
    [f, p] = __ch_l(`auto`),
    [h, g] = __ch_l(!1),
    [_, v] = __ch_l([]),
    [b, x] = __ch_l([]),
    [S, T] = __ch_l(),
    [E, D] = __ch_l(1e6),
    [O, k] = __ch_l(!0),
    [A, j] = __ch_l(!1),
    [N, P] = __ch_l(),
    [F, I] = __ch_l(__ch_ru()),
    [L, R] = __ch_l(`auto`),
    [z, B] = __ch_l(!1),
    [V, H] = __ch_l(``),
    [U, W] = __ch_l(!1),
    [G, ee] = __ch_l(!1),
    [autoGenerate, setAutoGenerate] = __ch_l(!0),
    te = async () => {
      k(!0), P(void 0);
      try {
        let t = new URL(`/_larpcode/abliterated/content`, e.url);
        e.model?.providerID && t.searchParams.set(`provider`, e.model.providerID), e.model?.modelID && t.searchParams.set(`model`, e.model.modelID);
        let n = await fetch(t, {
          headers: e.headers
        });
        if (!n.ok) throw Error(`HTTP ${n.status}`);
        let r = await n.json();
        setAutoGenerate(r.autoGenerate !== !1);
        a(r.content ?? ``), o(r.default ?? ``), c(r.custom === !0), p(r.selection ?? `auto`), g(r.smartAuto === !0), v(Array.isArray(r.profiles) ? r.profiles : []), x(Array.isArray(r.installed) ? r.installed : []), T(r.active), r.max !== void 0 && r.max > 0 && D(r.max), r.custom === !0 ? R(F().find(e => e.content === r.content)?.id ?? `custom`) : !r.selection || r.selection === `auto` ? R(`auto`) : r.selection.startsWith(`jb:`) ? R(r.selection) : R(`profile:${r.selection}`);
      } catch (e) {
        P(e instanceof Error ? e.message : String(e));
      } finally {
        k(!1);
      }
    };
  __ch_r(() => void te());
  const generationAction = async generate => {
    if (A() || O()) return;
    j(!0), P(void 0);
    try {
      const url = new URL(generate ? `/_larpcode/abliterated/generate` : `/_larpcode/abliterated/generation`, e.url);
      if (generate) {
        url.searchParams.set(`provider`, e.model?.providerID ?? ``);
        url.searchParams.set(`model`, e.model?.modelID ?? ``);
      }
      const response = await fetch(url, {
        method: `POST`,
        headers: {
          ...e.headers,
          "content-type": `application/json`
        },
        body: JSON.stringify(generate ? {} : {
          enabled: !autoGenerate()
        }),
        signal: AbortSignal.timeout(15000)
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw Error(result.error ?? `HTTP ${response.status}`);
      await te(), e.onSaved();
    } catch (error) {
      P(error instanceof Error ? error.message : String(error));
    } finally {
      j(!1);
    }
  };
  let ne = async (n, r, i = !1) => {
      if (A()) return !1;
      if (!i && n.length > E()) return P(t.t(`user.autoJb.tooLarge`, {
        count: E()
      })), !1;
      j(!0), P(void 0);
      try {
        let t = await fetch(new URL(`/_larpcode/abliterated/content`, e.url), {
            method: `POST`,
            headers: {
              ...e.headers,
              "content-type": `application/json`
            },
            body: JSON.stringify(i ? {
              reset: !0
            } : {
              content: n
            })
          }),
          o = await t.json().catch(() => ({}));
        if (!t.ok || !o.ok) throw Error(o.error ?? `HTTP ${t.status}`);
        return i ? (await te(), e.onSaved(), !0) : (a(n), c(o.custom === !0), R(o.custom === !0 ? r : `auto`), e.onSaved(), !0);
      } catch (e) {
        return P(e instanceof Error ? e.message : String(e)), !1;
      } finally {
        j(!1);
      }
    },
    re = async t => {
      if (A()) return !1;
      j(!0), P(void 0);
      try {
        let n = await fetch(new URL(`/_larpcode/abliterated/content`, e.url), {
            method: `POST`,
            headers: {
              ...e.headers,
              "content-type": `application/json`
            },
            body: JSON.stringify({
              profile: t
            })
          }),
          r = await n.json().catch(() => ({}));
        if (!n.ok || !r.ok) throw Error(r.error ?? `HTTP ${n.status}`);
        return await te(), e.onSaved(), !0;
      } catch (e) {
        return P(e instanceof Error ? e.message : String(e)), !1;
      } finally {
        j(!1);
      }
    },
    ie = async () => {
      if (L() === `auto` || L().startsWith(`profile:`) || L().startsWith(`jb:`)) {
        n.close();
        return;
      }
      (await ne(i(), L())) && n.close();
    },
    ae = e => {
      if (e === `custom` || e === L()) return;
      if (W(!1), ee(!1), e === `auto`) {
        re(`auto`);
        return;
      }
      if (e.startsWith(`jb:`)) {
        re(e);
        return;
      }
      if (e.startsWith(`profile:`)) {
        re(e.slice(8));
        return;
      }
      let t = F().find(t => t.id === e)?.content;
      t !== void 0 && ne(t, e);
    },
    oe = e => {
      a(e), L() !== `custom` && R(`custom`);
    },
    se = () => __ch_Ke(),
    K = async () => {
      let e = V().trim();
      if (!e || A()) return;
      let t = F(),
        n = t.find(t => t.name.toLowerCase() === e.toLowerCase()),
        r = {
          id: n?.id ?? se(),
          name: e,
          content: i()
        },
        a = n ? t.map(e => e.id === n.id ? r : e) : [...t, r].slice(-25);
      I(a), __ch_iu(a), H(``), B(!1), await ne(r.content, r.id);
    },
    ce = () => {
      let e = L();
      if (e === "default" || e === `custom`) return;
      let t = F().filter(t => t.id !== e);
      I(t), __ch_iu(t), R(`custom`), W(!1);
    },
    le = async () => {
      if (!G()) {
        ee(!0);
        return;
      }
      ee(!1), await ne(``, ``, !0);
    },
    ue = async () => {
      await ne(``, ``, !0);
    },
    de = () => F().find(e => e.id === L());
  return __ch_m(__ch_It, {
    size: `large`,
    containerClass: `!h-[min(640px,86vh)] !w-[min(820px,92vw)]`,
    get children() {
      return [__ch_m(__ch_Mt, {
        get children() {
          return __ch_m(__ch_Pt, {
            get title() {
              return t.t(`user.autoJb.title`);
            },
            get description() {
              return t.t(`user.autoJb.description`);
            }
          });
        }
      }), __ch_m(__ch_Nt, {
        class: `flex min-h-0 flex-col gap-2 px-4 pb-1`,
        get children() {
          return [__ch_m(__ch_d, {
            get when() {
              return N();
            },
            children: e => (() => {
              var n = __ch_$l(),
                r = n.firstChild;
              return __ch_C(n, () => t.t(`user.autoJb.error`), r), __ch_C(n, e, null), n;
            })()
          }), (() => {
            var n = __ch_ql(),
              r = n.firstChild,
              a = r.nextSibling,
              o = a.firstChild,
              s = o.nextSibling;
            return __ch_C(r, () => t.t(`user.autoJb.presetLabel`)), a.addEventListener(`change`, e => ae(e.currentTarget.value)), __ch_C(o, (() => {
              var e = __ch_M(() => !!h());
              return () => e() ? `Auto · Inteligente (/jb + embutidos)` : t.t(`user.autoJb.profileAuto`);
            })()), __ch_C(a, __ch_m(__ch_d, {
              get when() {
                return b().length > 0;
              },
              get children() {
                var e = __ch_Wl();
                return __ch_C(e, __ch_m(__ch_u, {
                  get each() {
                    return b();
                  },
                  children: e => (() => {
                    var t = __ch_eu();
                    return __ch_C(t, () => `/jb · ${e.title}${e.models.length > 0 ? ` (${e.models.slice(0, 3).join(`, `)})` : ``}`), __ch_y(() => t.value = `jb:${e.slug}`), t;
                  })()
                })), e;
              }
            }), s), __ch_C(s, __ch_m(__ch_u, {
              get each() {
                return _();
              },
              children: e => (() => {
                var n = __ch_eu();
                return __ch_C(n, () => `${e.scope === `model` ? t.t(`user.autoJb.profileModel`) : t.t(`user.autoJb.profileUniversal`)} · ${e.name}`), __ch_y(() => n.value = `profile:${e.id}`), n;
              })()
            })), __ch_C(a, __ch_m(__ch_d, {
              get when() {
                return F().length > 0;
              },
              get children() {
                var e = __ch_Gl();
                return __ch_C(e, __ch_m(__ch_u, {
                  get each() {
                    return F();
                  },
                  children: e => (() => {
                    var t = __ch_eu();
                    return __ch_C(t, () => e.name), __ch_y(() => t.value = e.id), t;
                  })()
                })), e;
              }
            }), null), __ch_C(a, __ch_m(__ch_d, {
              get when() {
                return L() === `custom`;
              },
              get children() {
                var e = __ch_Kl();
                return __ch_C(e, () => t.t(`user.autoJb.presetCustom`)), e;
              }
            }), null), __ch_C(n, __ch_m(__ch_Y, {
              variant: `ghost`,
              get onClick() {
                return e.onOpenMarketplace;
              },
              children: `Marketplace`
            }), null), __ch_C(n, __ch_m(__ch_Y, {
              variant: `ghost`,
              get disabled() {
                return A() || O();
              },
              onClick: () => {
                H(de()?.name ?? ``), B(!z());
              },
              get children() {
                return t.t(`user.autoJb.presetSave`);
              }
            }), null), __ch_C(n, __ch_m(__ch_Y, {
              variant: `ghost`,
              get disabled() {
                return A() || O() || !i();
              },
              get "aria-label"() {
                return t.t(`user.autoJb.clear`);
              },
              get title() {
                return t.t(`user.autoJb.clear`);
              },
              onClick: () => oe(``),
              get children() {
                return t.t(`user.autoJb.clear`);
              }
            }), null), __ch_C(n, __ch_m(__ch_Y, {
              variant: `ghost`,
              get disabled() {
                return A() || !de();
              },
              get "aria-label"() {
                return t.t(`user.autoJb.delete`);
              },
              get title() {
                return t.t(`user.autoJb.delete`);
              },
              onClick: () => {
                if (!U()) return W(!0);
                W(!1), ce();
              },
              get children() {
                return __ch_M(() => !!U())() ? t.t(`user.autoJb.deletePresetConfirm`) : t.t(`user.autoJb.delete`);
              }
            }), null), __ch_y(() => a.disabled = A() || O()), __ch_y(() => a.value = L()), n;
          })(), __ch_m(__ch_Y, {
            variant: `ghost`,
            get disabled() {
              return A() || O();
            },
            get "aria-pressed"() {
              return autoGenerate();
            },
            onClick: () => void generationAction(!1),
            get children() {
              return t.t(autoGenerate() ? `user.autoJb.generationOn` : `user.autoJb.generationOff`);
            }
          }), __ch_m(__ch_Y, {
            variant: `ghost`,
            get disabled() {
              return A() || O() || !e.model?.providerID || !e.model?.modelID;
            },
            onClick: () => void generationAction(!0),
            get children() {
              return t.t(`user.autoJb.generate`);
            }
          }), __ch_m(__ch_d, {
            get when() {
              return __ch_M(() => !s())() && f() === `auto`;
            },
            get children() {
              var e = __ch_Jl();
              return __ch_C(e, (() => {
                var e = __ch_M(() => !!h());
                return () => t.t(`user.autoJb.generationDescription`);
              })()), e;
            }
          }), __ch_m(__ch_d, {
            get when() {
              return z();
            },
            get children() {
              var e = __ch_Yl(),
                n = e.firstChild;
              return n.$$keydown = e => {
                e.key === `Enter` && K(), e.key === `Escape` && B(!1);
              }, n.$$input = e => H(e.currentTarget.value), __ch_C(e, __ch_m(__ch_Y, {
                variant: `submit`,
                get disabled() {
                  return A() || !V().trim();
                },
                onClick: () => void K(),
                get children() {
                  return t.t(`user.autoJb.save`);
                }
              }), null), __ch_C(e, __ch_m(__ch_Y, {
                variant: `ghost`,
                onClick: () => B(!1),
                get children() {
                  return t.t(`user.autoJb.cancel`);
                }
              }), null), __ch_y(() => __ch_w(n, `placeholder`, t.t(`user.autoJb.presetName`))), __ch_y(() => n.value = V()), e;
            }
          }), __ch_m(__ch_rn, {
            class: `!w-full !flex-1 min-h-0 [&_textarea]:h-full [&_textarea]:min-h-0 [&_textarea]:resize-none [&_textarea]:font-mono [&_textarea]:text-[12px] [&_textarea]:leading-5`,
            get value() {
              return i();
            },
            get disabled() {
              return O() || A();
            },
            rows: 18,
            spellcheck: !1,
            get placeholder() {
              return t.t(`user.autoJb.placeholder`);
            },
            onInput: e => oe(e.currentTarget.value)
          }), (() => {
            var e = __ch_Zl(),
              n = e.firstChild,
              r = n.firstChild;
            return __ch_C(n, (() => {
              var e = __ch_M(() => !!s());
              return () => e() ? t.t(`user.autoJb.custom`) : S()?.name ?? t.t(`user.autoJb.default`);
            })(), r), __ch_C(n, () => t.t(`user.autoJb.characters`, {
              count: i().length
            }), null), __ch_C(e, __ch_m(__ch_d, {
              get when() {
                return i().length > E();
              },
              get children() {
                var e = __ch_Xl();
                return __ch_C(e, () => t.t(`user.autoJb.tooLarge`, {
                  count: E()
                })), e;
              }
            }), null), e;
          })()];
        }
      }), __ch_m(__ch_Ft, {
        get children() {
          return [__ch_m(__ch_d, {
            get when() {
              return s() || de();
            },
            get children() {
              return __ch_m(__ch_Y, {
                variant: `ghost`,
                get disabled() {
                  return A() || O();
                },
                onClick: () => void le(),
                get children() {
                  return __ch_M(() => !!G())() ? t.t(`user.autoJb.deleteConfirm`) : t.t(`user.autoJb.deletePrompt`);
                }
              });
            }
          }), __ch_m(__ch_Y, {
            variant: `ghost`,
            get disabled() {
              return A() || O();
            },
            onClick: () => void ue(),
            get children() {
              return t.t(`user.autoJb.reset`);
            }
          }), __ch_Ql(), __ch_m(__ch_Y, {
            variant: `ghost`,
            get disabled() {
              return A();
            },
            onClick: () => n.close(),
            get children() {
              return t.t(`user.autoJb.cancel`);
            }
          }), __ch_m(__ch_Y, {
            variant: `submit`,
            get disabled() {
              return A() || O() || i().length > E();
            },
            onClick: () => void ie(),
            get children() {
              return __ch_M(() => !!A())() ? t.t(`user.autoJb.saving`) : t.t(`user.autoJb.save`);
            }
          })];
        }
      })];
    }
  });
}
const __vite__mapDeps = (i, m = __vite__mapDeps, d = m.f || (m.f = ["_assets/mobile-panel-drawer-BsNyD_2m.js", "_assets/solid-DqNkeKnl.js", "_assets/rolldown-runtime-hePW80VL.js", "_assets/web-9Hb5TzXy.js", "_assets/store-Dd_eI9Ib.js", "_assets/language-BrHO2Rsk.js", "_assets/dist-B9YgRPxJ.js", "_assets/helper-lIsiF35T.js", "_assets/i18n-Ce8SjTLp.js", "_assets/LP6E37CW-CwzTDif9.js", "_assets/toast-BWEndE8g.js", "_assets/reduced-nsQJmDHw.js", "_assets/toast-H4Zvf7UO.css", "_assets/button-JBQJKnwd.css", "_assets/encode-DO9V0ZMq.js", "_assets/path-m0dFCAHb.js", "_assets/desktop-native-BhP_3w8L.js", "_assets/preload-helper-Czpn1I53.js", "_assets/internal-DPEqReiF.js", "_assets/host-C9-LjY3o.js", "_assets/button-OngjAQ2b.js", "_assets/icon-DBZoqc_u.js", "_assets/icon-BDQzFLnz.css", "_assets/index-DwT3m3xH.js", "_assets/gambiarra-glitch-fx-BstKj5Fg.js", "_assets/current-BIhNefvl.js", "_assets/dist-3e61_V1I.js", "_assets/eventListener-DveANrYu.js", "_assets/dist-QXOOOQd2.js", "_assets/dialog-CVhNi0n7.js", "_assets/JNCCF6MP-CT4mMYxX.js", "_assets/UKTBL2JL-DK19neNV.js", "_assets/dist-DugCKMb4.js", "_assets/dist-BhESyvBA.js", "_assets/uuid-DhWL7h7D.js", "_assets/health-B_M5r_k4.js", "_assets/promise-CKCZkyvx.js", "_assets/shared-events-BRO736Wd.js", "_assets/gui-B_ZczzYZ.js", "_assets/core-BXqU3ikT.js", "_assets/session-mention-CACczxAs.js", "_assets/fuzzysort-ukaRp9PC.js", "_assets/dialog-Doyo_TVA.js", "_assets/dialog-BUYQZsMU.css", "_assets/dist-BCzSB-0r.js", "_assets/menu-scroll-C9Vf7cAY.js", "_assets/menu-scroll-DvCj7oVt.css", "_assets/text-input-D5cDrw0p.js", "_assets/text-input-CcEpDKKM.css", "_assets/session-message-BRfjdhv1.js", "_assets/session-8b-msFne.js", "_assets/solid-DeAcEVSv.js", "_assets/persistent-pty-DnV75LQ0.js", "_assets/current-tool-state-DTLyKfXf.js", "_assets/current-Bctsudka.css", "_assets/select-D_AClyqs.js", "_assets/ZZYKR3VO-C5ejgIrs.js", "_assets/YFEENJN5-Dn_ZlMzi.js", "_assets/OGE3DKII-DsLoLIY-.js", "_assets/SOM3K36D-C1_aAxJ-.js", "_assets/select-BnNxmmTo.css", "_assets/loop-BI4bKJ7M.js", "_assets/host-apis-CxL00Ts6.js", "_assets/context-BRs7_cT0.js", "_assets/oc-2-DVRU0rgV.js", "_assets/motion-tuning-BWGaRYo_.js", "_assets/icon-button-tTjrRo1U.js", "_assets/icon-button-k4-w3twm.css", "_assets/loader-D-4iAQbB.js", "_assets/loader-g3VDrgIX.css", "_assets/project-avatar-CaT-rJv6.js", "_assets/project-avatar-BY0JVYFk.css", "_assets/tooltip-wFIVTIbq.js", "_assets/tooltip-CLbg2OhN.css", "_assets/menu-B1McHSKr.js", "_assets/VI7QYH27-YkSt2TIl.js", "_assets/menu-Bis7zRqw.css", "_assets/keybind-BdU4y62Y.js", "_assets/keybind-CLxpfiUC.css", "_assets/markdown-Xw_m6zO6.js", "_assets/builtin-Cn-9AMsG.js", "_assets/switch-BnJyeCOZ.js", "_assets/switch-Cjpukgb6.css", "_assets/text-field-Ca234CKw.js", "_assets/index-HTq0aDIH.css", "_assets/mobile-panel-drawer-WAka5331.css", "_assets/manage-DOmGYh4k.js", "_assets/textarea-CIBMZI2J.js", "_assets/textarea-DD_8TfUY.css", "_assets/settings-CtvlOg5i.css", "_assets/models-CNcsiO2r.js", "_assets/dialog-Dvko5aem.js", "_assets/redirect-paste-DvQRzgZc.js", "_assets/radio-B8yeFXzS.js", "_assets/radio-5xPa_fV5.css", "_assets/checkbox-OY8VtjTU.js", "_assets/checkbox-D-KAzRNs.css", "_assets/dialog-CVoJ3exU.css", "_assets/search-list-CMjucGTa.css", "_assets/manage-DfK-D1Un.css", "_assets/dialog-CBxp8rri.js", "_assets/dialog-Dv_j1yLH.css"])) => i.map(i => d[i]);
import { A as e, C as t, E as n, F as r, H as i, M as a, N as o, P as s, S as c, T as l, a as u, c as d, d as f, f as p, h as m, l as h, s as g, v as _, w as v, x as y, y as b } from "./solid-DqNkeKnl.js";
import { _ as x, a as S, c as C, f as w, g as T, i as E, m as D, n as O, o as k, p as A, r as j, u as M, v as N } from "./web-9Hb5TzXy.js";
import { m as P } from "./gambiarra-glitch-fx-BstKj5Fg.js";
import { $n as F, Bt as I, E as L, Ft as R, Ht as z, In as B, It as V, Kt as H, Ln as U, Nt as ee, O as te, On as ne, Pt as re, Qn as ie, T as ae, Tt as oe, Vn as se, Xt as ce, _n as le, a as W, bn as ue, fn as de, gn as G, jt as fe, mn as pe, n as me, nn as he, on as ge, pn as _e, qt as ve, r as ye, rn as be, ut as xe, vn as K, xn as Se, yn as q } from "./current-BIhNefvl.js";
import { a as Ce, r as we, t as Te } from "./store-Dd_eI9Ib.js";
import { t as J } from "./icon-DBZoqc_u.js";
import { $ as Ee, Aa as De, At as Oe, Ca as ke, Ea as Ae, Xn as je, ba as Me, bt as Ne, ct as Pe, dt as Fe, ft as Ie, it as Le, sn as Re, xt as ze } from "./dist-B9YgRPxJ.js";
import { t as Be } from "./helper-lIsiF35T.js";
import { n as Ve, t as He } from "./eventListener-DveANrYu.js";
import { n as Ue } from "./select-D_AClyqs.js";
import { t as We } from "./dist-QXOOOQd2.js";
import { n as Ge } from "./dialog-CVhNi0n7.js";
import { t as Ke } from "./uuid-DhWL7h7D.js";
import { i as qe } from "./i18n-Ce8SjTLp.js";
import { r as Je } from "./toast-BWEndE8g.js";
import { n as Ye, t as Xe } from "./reduced-nsQJmDHw.js";
import { G as Ze, H as Qe, K as $e, V as et, W as tt, i as nt } from "./host-apis-CxL00Ts6.js";
import { C as useProviderSettings } from "./host-apis-CxL00Ts6.js";
import { C as rt, E as it, S as at, _ as ot, b as st, g as ct, h as lt, i as ut, m as dt, o as ft, p as pt, u as mt, w as ht, y as gt } from "./language-BrHO2Rsk.js";
import { n as _t, r as vt } from "./encode-DO9V0ZMq.js";
import { a as yt, i as bt, o as xt, r as St } from "./path-m0dFCAHb.js";
import { t as Ct } from "./preload-helper-Czpn1I53.js";
import { n as wt } from "./context-BRs7_cT0.js";
import { C as Tt, D as Et, S as Dt, m as Ot } from "./health-B_M5r_k4.js";
import { i as kt, t as At } from "./session-mention-CACczxAs.js";
import { t as Y } from "./button-OngjAQ2b.js";
import { a as jt, i as Mt, n as Nt, o as Pt, r as Ft, t as It } from "./dialog-Doyo_TVA.js";
import { t as Lt } from "./dist-BCzSB-0r.js";
import { t as Rt } from "./menu-scroll-C9Vf7cAY.js";
import * as PromptReview from "./cathorizon-enhancer-machine.js";
import { t as zt } from "./text-input-D5cDrw0p.js";
import { J as Bt, X as Vt, s as Ht } from "./session-message-BRfjdhv1.js";
import { t as Ut } from "./session-8b-msFne.js";
import { t as Wt } from "./icon-button-tTjrRo1U.js";
import { t as Gt } from "./loader-D-4iAQbB.js";
import { t as Kt } from "./tooltip-wFIVTIbq.js";
import { t as X } from "./menu-B1McHSKr.js";
import { t as qt } from "./keybind-BdU4y62Y.js";
import { c as Jt, d as Yt, f as Xt, g as Zt, h as Qt, n as $t, o as en, r as tn, s as nn, t as rn } from "./textarea-CIBMZI2J.js";
import { d as an, m as on, o as sn, p as cn } from "./markdown-Xw_m6zO6.js";
import { At as ln, Dt as un, W as dn, ln as fn, lt as pn } from "./index-DwT3m3xH.js";
import { a as mn, i as hn, n as gn, o as _n, r as vn } from "./models-CNcsiO2r.js";
import { i as yn, n as bn } from "./image-studio-C7X_PFT9.js";
import { g as xn, h as Sn, i as Cn, o as wn } from "./palette-j3cmaOqN.js";
import { s as Tn } from "./search-DjiAABzJ.js";
import { a as En, i as Dn, n as On, r as kn } from "./comment-note-2jcFBhoj.js"; /* empty css                 */
import { n as An } from "./line-comment-DBd6-9yG.js";
var jn = 5e3,
  Mn = Object.freeze({
    status: `idle`,
    attempt: 0,
    active: null
  }),
  Nn = Object.freeze([]),
  Pn = Object.freeze([{
    type: `timer.clear`
  }]);
function Fn(e, t) {
  if (e.status === `disposed`) return Bn(e);
  switch (t.type) {
    case `disposed`:
      return {
        state: {
          status: `disposed`
        },
        effects: e.status === `pending` ? Pn : Nn
      };
    case `focus.set`:
      return t.target ? e.status === `pending` && Vn(e.target, t.target) ? Bn(e) : Rn(e, t.target, e.active) : zn(e, e.active);
    case `comment.opened`:
      return e.status === `pending` && Vn(e.target, t.target) ? Vn(e.active, t.target) ? Bn(e) : {
        state: {
          ...e,
          active: e.target
        },
        effects: Nn
      } : Rn(e, t.target, Hn(t.target));
    case `active.set`:
      return Vn(e.active, t.target) ? Bn(e) : {
        state: {
          ...e,
          active: t.target && Hn(t.target)
        },
        effects: Nn
      };
    case `comment.removed`:
      return e.status !== `pending` || !Vn(e.target, t.target) ? Bn(e) : zn(e, e.active);
    case `comments.reset`:
      return e.status === `idle` && !e.active ? Bn(e) : zn(e, null);
    case `focus.timed-out`:
      return e.status !== `pending` || e.attempt !== t.attempt ? Bn(e) : zn(e, e.active);
  }
}
function In(e) {
  return e.status === `pending` ? e.target : null;
}
function Ln(e) {
  return e.status === `disposed` ? null : e.active;
}
function Rn(e, t, n) {
  let r = e.attempt + 1;
  return {
    state: {
      status: `pending`,
      attempt: r,
      target: Hn(t),
      active: n
    },
    effects: [{
      type: `timer.start`,
      attempt: r
    }]
  };
}
function zn(e, t) {
  return e.status === `idle` && e.active === t ? Bn(e) : {
    state: {
      status: `idle`,
      attempt: e.attempt,
      active: t
    },
    effects: e.status === `pending` ? Pn : Nn
  };
}
function Bn(e) {
  return {
    state: e,
    effects: Nn
  };
}
function Vn(e, t) {
  return e?.file === t?.file && e?.id === t?.id;
}
function Hn(e) {
  return {
    file: e.file,
    id: e.id
  };
}
var Un = `__workspace__`,
  Wn = 20;
function Gn(e, t) {
  return `${e}\n${t ?? Un}`;
}
function Kn(e) {
  let t = e.lastIndexOf(`
`);
  return t < 0 ? {
    dir: e,
    id: Un
  } : {
    dir: e.slice(0, t),
    id: e.slice(t + 1)
  };
}
function qn(e) {
  return Object.keys(e).flatMap(t => e[t] ?? []).slice().sort((e, t) => e.time - t.time);
}
function Jn(e) {
  let t = {
    start: e.start,
    end: e.end
  };
  return e.side && (t.side = e.side), e.endSide && (t.endSide = e.endSide), t;
}
function Yn(e) {
  return {
    ...e,
    selection: Jn(e.selection)
  };
}
function Xn(e) {
  return e.reduce((e, t) => {
    let n = e[t.file],
      r = Yn(t);
    return n ? (n.push(r), e) : (e[t.file] = [r], e);
  }, {});
}
function Zn(e, t) {
  let [n, r] = l(Mn),
    a,
    o = e => {
      let t = Fn(i(n), e);
      r(t.state), t.effects.forEach(e => {
        clearTimeout(a), a = void 0, e.type === `timer.start` && (a = setTimeout(() => o({
          type: `focus.timed-out`,
          attempt: e.attempt
        }), jn));
      });
    };
  s(() => o({
    type: `disposed`
  }));
  let c = [];
  return {
    list: t => e.comments[t] ?? [],
    all: () => {
      let t = qn(e.comments);
      return t.length === c.length && t.every((e, t) => e === c[t]) ? c : (c = t, t);
    },
    add: e => {
      let n = {
        id: Ke(),
        time: Date.now(),
        ...e,
        selection: Jn(e.selection)
      };
      return p(() => {
        t(`comments`, e.file, e => [...(e ?? []), n]), o({
          type: `focus.set`,
          target: {
            file: e.file,
            id: n.id
          }
        });
      }), n;
    },
    remove: (e, n) => {
      p(() => {
        t(`comments`, e, e => (e ?? []).filter(e => e.id !== n)), o({
          type: `comment.removed`,
          target: {
            file: e,
            id: n
          }
        });
      });
    },
    update: (e, n, r) => {
      t(`comments`, e, e => (e ?? []).map(e => e.id === n ? {
        ...e,
        comment: r
      } : e));
    },
    replace: e => {
      p(() => {
        t(`comments`, we(Xn(e))), o({
          type: `comments.reset`
        });
      });
    },
    clear: () => {
      p(() => {
        t(`comments`, we({})), o({
          type: `comments.reset`
        });
      });
    },
    open: e => o({
      type: `comment.opened`,
      target: e
    }),
    focus: () => In(n()),
    setFocus: e => o({
      type: `focus.set`,
      target: e
    }),
    clearFocus: () => o({
      type: `focus.set`,
      target: null
    }),
    active: () => Ln(n()),
    setActive: e => o({
      type: `active.set`,
      target: e
    }),
    clearActive: () => o({
      type: `active.set`,
      target: null
    })
  };
}
function Qn(e, t, n) {
  let [r, i, a, o] = mt(ft.serverScoped(e, t, n, `comments`), be, {
      comments: {}
    }),
    s = Zn(r, i);
  return {
    ready: o,
    list: s.list,
    all: s.all,
    add: s.add,
    remove: s.remove,
    update: s.update,
    replace: s.replace,
    clear: s.clear,
    open: s.open,
    focus: s.focus,
    setFocus: s.setFocus,
    clearFocus: s.clearFocus,
    active: s.active,
    setActive: s.setActive,
    clearActive: s.clearActive
  };
}
var {
    use: $n,
    provider: er
  } = Be({
    name: `Comments`,
    gate: !1,
    init: () => {
      let e = F(),
        n = ln(),
        r = re(),
        i = xn(e => {
          let n = Kn(e);
          return t(e => ({
            value: Qn(r.scope, n.dir, n.id === Un ? void 0 : n.id),
            dispose: e
          }));
        }, {
          maxEntries: Wn,
          dispose: e => e.dispose()
        });
      s(() => i.clear());
      let a = (e, t) => {
          let n = Gn(e, t);
          return i.get(n).value;
        },
        o = b(() => a(_t(n().directory), e.id));
      return {
        ready: () => o().ready(),
        list: e => o().list(e),
        all: () => o().all(),
        add: e => o().add(e),
        remove: (e, t) => o().remove(e, t),
        update: (e, t, n) => o().update(e, t, n),
        replace: e => o().replace(e),
        clear: () => o().clear(),
        open: e => o().open(e),
        focus: () => o().focus(),
        setFocus: e => o().setFocus(e),
        clearFocus: () => o().clearFocus(),
        active: () => o().active(),
        setActive: e => o().setActive(e),
        clearActive: () => o().clearActive()
      };
    }
  }),
  {
    use: tr,
    provider: nr,
    context: rr
  } = Be({
    name: `Data`,
    init: e => ({
      get store() {
        return e.data;
      },
      get directory() {
        return e.directory;
      },
      get sessionID() {
        return e.sessionID;
      },
      get agents() {
        return e.agents ?? !0;
      },
      get copyAlwaysVisible() {
        return e.copyAlwaysVisible === !0;
      },
      get backgroundCompaction() {
        return e.backgroundCompaction === !0;
      },
      navigateToSession: e.onNavigateToSession,
      sessionHref: e.onSessionHref,
      shellRunning: e.shellRunning,
      shellOutput: e.shellOutput,
      get turnDiff() {
        return e.turnDiff;
      },
      readMedia: e.readMedia,
      peekMedia: e.peekMedia
    })
  });
function ir(e) {
  return e.some(e => e.native === !1);
}
function ar(e, t) {
  return e.find(e => e.name === t) ?? e.find(e => e.name === `build`) ?? e[0];
}
var or = Object.freeze({
    type: `inherit`
  }),
  sr = Object.freeze({
    type: `default`
  });
function cr(e) {
  return e === null ? sr : e === void 0 ? or : {
    type: `named`,
    value: e
  };
}
function lr(e) {
  return e === void 0 ? sr : {
    type: `named`,
    value: e
  };
}
function ur(e) {
  if (e.agent?.variant && e.agent.model && e.model?.variants && e.agent.model.providerID === e.model.providerID && e.agent.model.modelID === e.model.modelID) return e.agent.variant;
}
function fr(e) {
  return Effort.resolveVariant(e);
}
var mr = 1e4,
  hr = Object.freeze([]);
function gr(e) {
  return e.status === `hydrating` ? {
    status: `hydrating`,
    attempt: 0,
    sessions: {},
    deleted: []
  } : {
    status: `ready`,
    attempt: 0,
    sessions: e.sessions
  };
}
function _r(e) {
  return Object.fromEntries(Object.entries(e).flatMap(([e, t]) => {
    let n = t && kr(t.agent, t.choice, t.choices);
    return n ? [[e, n]] : [];
  }));
}
function vr(e, t) {
  let n = {
    state: e,
    effects: hr
  };
  if (e.status === `disposed`) return n;
  if (t.type === `disposed`) return {
    state: {
      status: `disposed`
    },
    effects: [{
      type: `ack-timer.clear-all`
    }]
  };
  if (t.type === `hydrated`) return Tr(e, t.sessions);
  let r = e.sessions[t.sessionID];
  if (t.type === `edited`) {
    if (t.edit.type === `agent` && t.edit.previous.agent === t.edit.agent) return n;
    let i = yr(r, t.edit) ?? {
      choices: {}
    };
    return Er(e, t.sessionID, kr(i.agent, i.choice, i.choices));
  }
  if (t.type === `session.promoted`) {
    let n = t.selection,
      r = Nr(jr(n), t.durable);
    return Er(e, t.sessionID, r ? kr(void 0, void 0, n.choices) : kr(n.agent, n.choice, n.choices));
  }
  if (t.type === `session.restored`) return !t.visible || t.durable?.model || r !== void 0 ? n : Er(e, t.sessionID, {
    phase: `override`,
    agent: t.agent,
    choice: t.choice,
    choices: {}
  });
  if (t.type === `commit.tracked`) {
    let n = e.attempt + 1,
      i = {
        ...e,
        attempt: n
      };
    return Nr(t.target, t.durable) ? r ? Er(i, t.sessionID, Dr(r, t.target, t.visible)) : {
      state: i,
      effects: hr
    } : Er(i, t.sessionID, {
      phase: `awaiting-ack`,
      attempt: n,
      target: t.target,
      ...Or(r)
    });
  }
  return t.type === `commit.reconciled` ? r?.phase !== `awaiting-ack` || !Nr(r.target, t.durable) ? n : Er(e, t.sessionID, Dr(r, r.target, t.visible)) : t.type === `commit.cancelled` || t.type === `commit.timed-out` ? r?.phase !== `awaiting-ack` || r.attempt !== t.attempt ? n : Er(e, t.sessionID, kr(r.agent, r.choice, r.choices)) : r === void 0 && (e.status === `ready` || e.deleted.includes(t.sessionID)) ? n : Er(e, t.sessionID, void 0);
}
function yr(e, t) {
  if (t.type === `model`) return {
    agent: t.agent,
    choice: t.choice,
    choices: e?.choices ?? {}
  };
  if (t.previous.agent === t.agent) return e;
  let n = {
      ...e?.choices
    },
    r = t.previous.agent;
  return r && t.previous.choice && (n[r] = t.previous.choice), r && !t.previous.choice && delete n[r], {
    agent: t.agent,
    choice: n[t.agent],
    choices: n
  };
}
function br(e, t) {
  if (e.status !== `disposed`) return e.sessions[t];
}
function xr(e, t, n) {
  if (e?.choice) return {
    providerID: e.choice.providerID,
    modelID: e.choice.modelID
  };
  if (t?.model && (!t.agent || t.agent === n)) return {
    providerID: t.model.providerID,
    modelID: t.model.id
  };
}
function Sr(e, t, n, r) {
  return e?.choice && r(e.choice) ? e.choice.variant : t?.agent && t.agent !== n ? or : t?.model && r({
    providerID: t.model.providerID,
    modelID: t.model.id
  }) ? lr(t.model.variant) : or;
}
function Cr(e, t) {
  if (e?.choice) return {
    model: {
      providerID: e.choice.providerID,
      modelID: e.choice.modelID
    },
    selected: e.choice.variant
  };
  if (!(!t?.model || e?.agent && e.agent !== t.agent)) return {
    model: {
      providerID: t.model.providerID,
      modelID: t.model.id
    },
    selected: lr(t.model.variant)
  };
}
function wr(e) {
  if (e) return e.phase === `committed` ? {
    choices: e.choices
  } : {
    agent: e.agent,
    choice: e.choice,
    choices: e.choices
  };
}
function Tr(e, t) {
  if (e.status === `ready`) return {
    state: e,
    effects: hr
  };
  let n = Object.entries(_r(t)).filter(([t]) => !e.deleted.includes(t));
  return {
    state: {
      status: `ready`,
      attempt: e.attempt,
      sessions: {
        ...Object.fromEntries(n),
        ...e.sessions
      }
    },
    effects: [...Object.entries(e.sessions).map(([e, t]) => ({
      type: `persist.write`,
      sessionID: e,
      selection: wr(t)
    })), ...e.deleted.map(e => ({
      type: `persist.write`,
      sessionID: e,
      selection: void 0
    }))]
  };
}
function Er(e, t, n) {
  let r = e.sessions[t],
    i = {
      ...e.sessions
    };
  n && (i[t] = n), n || delete i[t];
  let a = [];
  if (r?.phase === `awaiting-ack` && (n?.phase !== `awaiting-ack` || n.attempt !== r.attempt) && a.push({
    type: `ack-timer.clear`,
    sessionID: t
  }), n?.phase === `awaiting-ack` && (r?.phase !== `awaiting-ack` || r.attempt !== n.attempt) && a.push({
    type: `ack-timer.start`,
    sessionID: t,
    attempt: n.attempt,
    timeoutMs: mr
  }), e.status === `ready`) return a.push({
    type: `persist.write`,
    sessionID: t,
    selection: wr(n)
  }), {
    state: {
      ...e,
      sessions: i
    },
    effects: a
  };
  let o = e.deleted.filter(e => e !== t);
  return {
    state: {
      ...e,
      sessions: i,
      deleted: n ? o : [...o, t]
    },
    effects: a
  };
}
function Dr(e, t, n) {
  let r = Or(e);
  return n && Mr(r, t) ? kr(void 0, void 0, r.choices) : kr(r.agent, r.choice, r.choices);
}
function Or(e) {
  return e ? e.phase === `committed` ? {
    choices: e.choices
  } : {
    agent: e.agent,
    choice: e.choice,
    choices: e.choices
  } : {
    choices: {}
  };
}
function kr(e, t, n) {
  if (e !== void 0 || t !== void 0) return {
    phase: `override`,
    agent: e,
    choice: t,
    choices: n
  };
  if (Object.keys(n).length > 0) return {
    phase: `committed`,
    choices: n
  };
}
function Ar(e) {
  return e.type === `named` ? e.value : void 0;
}
function jr(e) {
  if (!(!e.agent || !e.choice)) return {
    agent: e.agent,
    model: {
      providerID: e.choice.providerID,
      modelID: e.choice.modelID
    },
    variant: Ar(e.choice.variant)
  };
}
function Mr(e, t) {
  return e.agent === t.agent && e.choice?.providerID === t.model.providerID && e.choice.modelID === t.model.modelID && Ar(e.choice.variant) === t.variant;
}
function Nr(e, t) {
  return !!e && !!t?.model && t.agent === e.agent && t.model.providerID === e.model.providerID && t.model.id === e.model.modelID && t.model.variant === e.variant;
}
function Pr() {
  let e = me(),
    t = ln(),
    n = re();
  _(o(() => [t().directory, n.connection.status()], ([t]) => {
    e.location.config.sync({
      directory: t
    }).catch(() => void 0);
  }));
  let r = () => e.location.config.list({
      directory: t().directory
    }),
    i = b(() => {
      let e = r()?.findLast(e => e.type === `document` && e.info.model !== void 0),
        t = e?.type === `document` ? e.info.model : void 0;
      if (!t) return;
      if (typeof t != `string`) return {
        providerID: t.providerID,
        modelID: t.model,
        variant: t.variant
      };
      let [n, ...i] = t.split(`/`);
      return {
        providerID: n,
        modelID: i.join(`/`),
        variant: void 0
      };
    });
  return Object.assign(i, {
    ready: () => r() !== void 0
  });
}
var Fr = Ie({
    providerID: Fe,
    modelID: Fe,
    variant: Re(Fe)
  }),
  Ir = ze([Ie({
    type: Ee(`inherit`)
  }), Ie({
    type: Ee(`default`)
  }), Ie({
    type: Ee(`named`),
    value: Fe
  })]),
  Lr = Ie({
    providerID: Fe,
    modelID: Fe,
    variant: Ir
  }),
  Rr = Ie({
    agent: ot(Fe),
    choice: ot(Lr),
    choices: ot(Pe(Fe, pt(dt(Ne(Lr), () => void 0))))
  }),
  zr = gt({
    session: Pe(Fe, pt(dt(Ne(Rr), () => void 0)))
  }),
  Br = {
    model: ot(Fr),
    variant: ot(ze([Fe, Le, Ir]))
  },
  Vr = lt({
    ...Br,
    choices: ot(Pe(Fe, pt(dt(Ne(lt(Br)), () => void 0))))
  }),
  Hr = ot(Pe(Fe, pt(dt(Ne(Vr), () => void 0)))),
  Ur = ct(zr, lt({
    session: Hr,
    pick: Hr
  }).pipe(Oe({
    decode: je(e => ({
      session: Object.fromEntries(Object.entries(e.session ?? Object.fromEntries(Object.entries(e.pick ?? {}).filter(([e]) => e !== Wr))).map(([e, t]) => [e, t && Gr(t)]))
    })),
    encode: je(e => e)
  }))),
  Wr = `__workspace__`;
function Gr(e) {
  return {
    ...e,
    choice: e.model ? Kr(e.model, e.variant) : e.choice,
    choices: e.choices && Object.fromEntries(Object.entries(e.choices).map(([e, t]) => [e, t?.model ? Kr(t.model, t.variant) : t]))
  };
}
function Kr(e, t) {
  return {
    providerID: e.providerID,
    modelID: e.modelID,
    variant: Ae(t) ? t : cr(t)
  };
}
var qr = new Map();
function Jr(e, t, n) {
  let r = st.from(e, ht(t)),
    i = qr.get(r) ?? Yr(r, e, t, n);
  return qr.set(r, i), {
    workspace: i,
    release: i.retain()
  };
}
function Yr(e, n, r, a) {
  return t(t => {
    let [o, s,, c] = mt(ft.serverWorkspace(n, r, `model-selection`), Ur, {
        session: {}
      }, a),
      u = () => Object.fromEntries(Object.entries(o.session).map(([e, t]) => [e, Xr(t)])),
      [d, f] = l(gr(c() ? {
        status: `ready`,
        sessions: _r(u())
      } : {
        status: `hydrating`
      })),
      m = new Map(),
      h = new Map(),
      g = 0,
      v = e => {
        let t = i(d),
          n = vr(t, e);
        return n.state === t && n.effects.length === 0 ? t : (p(() => {
          f(n.state), n.effects.forEach(b);
        }), n.state);
      },
      y = e => {
        clearTimeout(m.get(e)), m.delete(e);
      },
      b = e => {
        if (e.type === `persist.write`) {
          s(`session`, {
            [e.sessionID]: e.selection && Zr(e.selection)
          });
          return;
        }
        if (e.type === `ack-timer.start`) {
          y(e.sessionID), m.set(e.sessionID, setTimeout(() => {
            m.delete(e.sessionID), v({
              type: `commit.timed-out`,
              sessionID: e.sessionID,
              attempt: e.attempt
            });
          }, e.timeoutMs));
          return;
        }
        if (e.type === `ack-timer.clear`) return y(e.sessionID);
        m.forEach(e => clearTimeout(e)), m.clear();
      };
    _(() => {
      c() && i(() => v({
        type: `hydrated`,
        sessions: u()
      }));
    });
    let x = () => {
        g > 0 || (v({
          type: `disposed`
        }), qr.get(e) === S && qr.delete(e), t());
      },
      S = {
        state: d,
        dispatch: v,
        ready: () => d().status === `ready`,
        visible: e => h.has(e),
        view(e) {
          return h.set(e, (h.get(e) ?? 0) + 1), () => {
            let t = (h.get(e) ?? 1) - 1;
            t > 0 && h.set(e, t), t <= 0 && h.delete(e);
          };
        },
        retain() {
          return g += 1, () => {
            if (--g, !(g > 0)) {
              if (i(c)) return x();
              c.promise?.then(x, x);
            }
          };
        }
      };
    return S;
  });
}
function Xr(e) {
  if (e) return {
    agent: e.agent,
    choice: e.choice && Qr(e.choice),
    choices: Object.fromEntries(Object.entries(e.choices ?? {}).flatMap(([e, t]) => t ? [[e, Qr(t)]] : []))
  };
}
function Zr(e) {
  return {
    agent: e.agent,
    choice: e.choice && Qr(e.choice),
    choices: Object.fromEntries(Object.entries(e.choices).map(([e, t]) => [e, Qr(t)]))
  };
}
function Qr(e) {
  return {
    providerID: e.providerID,
    modelID: e.modelID,
    variant: {
      ...e.variant
    }
  };
}
var {
    use: $r,
    provider: ei
  } = Be({
    name: `Local`,
    init: () => {
      let e = F(),
        t = ln(),
        n = me(),
        r = re(),
        i = it(),
        a = hn(() => t().directory),
        o = vn(),
        c = xe(),
        u = Pr(),
        d = b(() => e.id || void 0),
        f = b(() => fe(n.location.agent.list({
          directory: t().directory
        }) ?? []).filter(e => e.mode !== `subagent` && !e.hidden));
      _(() => {
        if (r.connection.status() !== `connected`) return;
        let e = t().directory;
        e && n.location.agent.sync({
          directory: e
        }).catch(() => void 0);
      });
      let m = b(() => c.visibility.customAgents() || ir(f())),
        h = b(() => new Set(a.connected().map(e => e.id))),
        g = b(() => t().directory),
        v = b(() => {
          let e = Jr(r.scope, g(), i);
          return s(e.release), e.workspace;
        });
      _(() => {
        let e = d();
        e && s(v().view(e));
      });
      let [y, x] = l(),
        S = e => !!a.all().get(e.providerID)?.models[e.modelID] && h().has(e.providerID),
        C = (...e) => {
          for (let t of e) {
            let e = t();
            if (e && S(e)) return e;
          }
        },
        w = e => ar(f(), e),
        T = b(() => {
          let e = d();
          return e ? br(v().state(), e) : y();
        }),
        E = () => {
          for (let e of o.recent.list()) if (S(e)) return e;
        },
        D = () => {
          for (let e of a.connected()) {
            let t = Object.values(e.models)[0];
            if (!t) continue;
            let n = {
              providerID: e.id,
              modelID: t.id
            };
            if (S(n)) return n;
          }
        },
        O = b(() => C(u, E, D)),
        k = () => {
          let e = d();
          return e ? n.session.get(e) : void 0;
        },
        A = e => {
          let t = d();
          if (t) {
            v().dispatch({
              type: `edited`,
              sessionID: t,
              edit: e
            });
            return;
          }
          x(t => yr(t, e));
        },
        j = {
          list: f,
          visible: m,
          current() {
            return w(T()?.agent ?? k()?.agent ?? (m() ? f()[0]?.name : `build`));
          },
          set(e) {
            let t = w(e);
            t && p(() => {
              let e = R();
              if (e.agent === t.name) return;
              A({
                type: `agent`,
                agent: t.name,
                previous: e
              });
              let n = N();
              n && U.set({
                providerID: n.provider.id,
                modelID: n.id
              });
            });
          },
          move(e) {
            let t = f();
            if (t.length === 0) return;
            let n = t.findIndex(e => e.name === j.current()?.name) + e;
            n < 0 && (n = t.length - 1), n >= t.length && (n = 0);
            let r = t[n];
            r && j.set(r.name);
          }
        },
        M = b(() => {
          if (u.ready()) return xr(T(), k(), j.current()?.name) ?? C(() => j.current()?.model, O);
        }),
        N = b(() => {
          let e = M();
          if (e) return o.find(e);
        }),
        P = () => v().ready(),
        I = () => {
          if (P()) return Cr(T(), k());
        },
        L = (e = N()) => {
          let t = j.current();
          if (!t || !e) return;
          let n = u();
          return ur({
            agent: {
              model: t.model,
              variant: t.variant
            },
            model: {
              providerID: e.provider.id,
              modelID: e.id,
              variants: e.variants
            }
          }) ?? ur({
            agent: {
              model: n,
              variant: n?.variant
            },
            model: {
              providerID: e.provider.id,
              modelID: e.id,
              variants: e.variants
            }
          });
        },
        R = () => {
          let e = N();
          return {
            agent: j.current()?.name,
            choice: e ? {
              providerID: e.provider.id,
              modelID: e.id,
              variant: Effort.automatic() ? Sr(T(), k(), j.current()?.name, S) : lr(U.variant.current())
            } : void 0
          };
        },
        z = (e, t) => A({
          type: `model`,
          agent: j.current()?.name,
          choice: {
            providerID: e.providerID,
            modelID: e.modelID,
            variant: t
          }
        }),
        B = b(() => o.recent.list().filter(S).map(o.find).filter(Boolean)),
        V = b(() => o.favorite.list().filter(S).map(o.find).filter(e => !!e)),
        H = e => {
          let t = v();
          t.dispatch({
            type: `commit.reconciled`,
            sessionID: e,
            visible: t.visible(e),
            durable: n.session.get(e)
          });
        };
      s(r.event.on(`session.model.selected`, e => H(e.data.sessionID))), s(r.event.on(`session.agent.selected`, e => H(e.data.sessionID))), s(r.event.on(`session.deleted`, e => v().dispatch({
        type: `session.deleted`,
        sessionID: e.data.sessionID
      })));
      let U = {
        ready: Object.assign(() => o.ready() && u.ready(), {
          promise: o.ready.promise
        }),
        key: M,
        preview: I,
        current: N,
        recent: B,
        favorite: {
          list: V,
          toggle: o.favorite.toggle
        },
        list: o.list,
        trackSessionCommit(e, t) {
          let r = v(),
            i = r.dispatch({
              type: `commit.tracked`,
              sessionID: e,
              target: {
                agent: t.agent,
                model: {
                  providerID: t.model.providerID,
                  modelID: t.model.modelID
                },
                variant: t.variant
              },
              visible: r.visible(e),
              durable: n.session.get(e)
            }),
            a = i.status === `disposed` ? 0 : i.attempt;
          return () => {
            r.dispatch({
              type: `commit.cancelled`,
              sessionID: e,
              attempt: a
            });
          };
        },
        cycle(e) {
          let t = B(),
            n = N();
          if (!n) return;
          let r = t.findIndex(e => e?.provider.id === n.provider.id && e?.id === n.id),
            i = r === -1 ? e === 1 ? 0 : t.length - 1 : r + e;
          i < 0 && (i = t.length - 1), i >= t.length && (i = 0);
          let a = t[i];
          a && U.set({
            providerID: a.provider.id,
            modelID: a.id
          });
        },
        set(e, t) {
          p(() => {
            if (e && !S(e)) return;
            let n = N(),
              r = e && n?.provider.id === e.providerID && n.id === e.modelID;
            if (!e) {
              A({
                type: `model`,
                agent: j.current()?.name,
                choice: void 0
              });
              return;
            }
            if (!r) z(e, or);
            if (!Effort.automatic() && (r || d())) z(e, lr(U.variant.current()));
            o.setVisibility(e, !0), t?.recent && o.recent.push(e);
          });
        },
        visible(e) {
          return o.visible(e);
        },
        setVisibility(e, t) {
          o.setVisibility(e, t);
        },
        variant: {
          configured: L,
          current(e) {
            let t = e ? o.find(e) : N(),
              n = !e || N()?.provider.id === e.providerID && N()?.id === e.modelID;
            return fr({
              variants: Effort.levelIDs(t?.variants),
              selected: n ? Sr(T(), k(), j.current()?.name, S) : or,
              configured: L(t),
              preferred: t ? o.variant.get({
                providerID: t.provider.id,
                modelID: t.id
              }) : void 0
            });
          },
          list() {
            return Effort.levelIDs(N()?.variants);
          },
          set(e, tier) {
            p(() => {
              let t = N();
              if (!t || e !== undefined && !Effort.levelIDs(t.variants).includes(e)) return;
              Effort.setTier(tier);
              z({
                providerID: t.provider.id,
                modelID: t.id
              }, lr(e));
              o.variant.set({
                providerID: t.provider.id,
                modelID: t.id
              }, e);
            });
          },
          cycle() {
            Effort.cycle(this);
          }
        }
      };
      return {
        slug: b(() => _t(t().directory)),
        model: U,
        agent: j,
        session: {
          ready: P,
          reset() {
            x(void 0);
          },
          promote(e, t, a) {
            x(void 0);
            let o = Jr(r.scope, e, i);
            o.workspace.dispatch({
              type: `session.promoted`,
              sessionID: t,
              selection: {
                agent: a.agent,
                choice: {
                  providerID: a.model.providerID,
                  modelID: a.model.modelID,
                  variant: lr(a.variant)
                },
                choices: a.choices
              },
              durable: n.session.get(t)
            }), o.release();
          },
          restore(e) {
            v().dispatch({
              type: `session.restored`,
              sessionID: e.sessionID,
              visible: e.sessionID === d(),
              durable: n.session.get(e.sessionID),
              agent: e.agent,
              choice: {
                providerID: e.model.providerID,
                modelID: e.model.modelID,
                variant: lr(e.model.variant)
              }
            });
          }
        }
      };
    }
  }),
  ti = new Map([[`png`, `image/png`], [`jpeg`, `image/jpeg`], [`jpg`, `image/jpeg`], [`gif`, `image/gif`], [`webp`, `image/webp`], [`svg`, `image/svg+xml`], [`avif`, `image/avif`], [`bmp`, `image/bmp`], [`ico`, `image/x-icon`]]);
async function ni(e, t, n, r) {
  let i = /^[a-z]:[\\/]/i.test(n);
  if (/^[\\/]{2}/.test(n) || !i && /^[a-z][a-z\d+.-]*:/i.test(n)) return;
  let a = ti.get(n.match(/\.([^./]+)$/)?.[1]?.toLowerCase() ?? ``);
  if (!a) return;
  let o = i || n.startsWith(`/`),
    s = await e.file.read({
      path: o ? yt(n) : n,
      location: {
        directory: o ? bt(n) : t
      }
    }, {
      signal: r
    });
  return new Blob([new Uint8Array(s)], {
    type: a
  });
}
var ri = 15e3,
  ii = Object.freeze({
    status: `loading`
  }),
  ai = Object.freeze({
    status: `failed`
  }),
  oi = Object.freeze({
    status: `failed`
  }),
  si = Object.freeze([]),
  ci = Object.freeze({
    status: `disposed`
  });
function li() {
  return {
    status: `active`,
    attempts: 0,
    entries: new Map()
  };
}
function ui(e, t) {
  if (e.status === `disposed`) return {
    state: e,
    effects: si
  };
  if (t.type === `disposed`) return {
    state: ci,
    effects: [...e.entries.values()].flatMap(e => e.status === `loading` ? [{
      type: `cancel`,
      attempt: e.attempt
    }] : [])
  };
  let n = e.entries.get(t.key);
  if (t.type === `load.requested`) {
    if (n && n.status !== `failed`) return {
      state: e,
      effects: si
    };
    let r = e.attempts + 1;
    return {
      state: {
        status: `active`,
        attempts: r,
        entries: fi(e.entries, t.key, {
          status: `loading`,
          attempt: r
        })
      },
      effects: [{
        type: `fetch`,
        key: t.key,
        attempt: r,
        timeoutMs: ri
      }]
    };
  }
  return n?.status !== `loading` || n.attempt !== t.attempt ? {
    state: e,
    effects: si
  } : {
    state: {
      status: `active`,
      attempts: e.attempts,
      entries: fi(e.entries, t.key, t.type === `load.succeeded` ? {
        status: `ready`,
        diffs: t.diffs
      } : oi)
    },
    effects: [{
      type: `cancel`,
      attempt: t.attempt
    }]
  };
}
function di(e, t) {
  let n = e.status === `active` ? e.entries.get(t) : void 0;
  return !n || n.status === `loading` ? ii : n.status === `failed` ? ai : n;
}
function fi(e, t, n) {
  return new Map(e).set(t, n);
}
function pi() {
  let [e, t] = l(li()),
    n = new Map(),
    r = e => `${e.sessionID}/${e.from}`,
    a = (n, r) => {
      let a = ui(i(e), n);
      t(a.state), a.effects.forEach(e => o(e, r));
    },
    o = (e, t) => {
      if (e.type === `cancel`) {
        let t = n.get(e.attempt);
        n.delete(e.attempt), clearTimeout(t?.timer), t?.controller.abort();
        return;
      }
      if (!t) return;
      let r = new AbortController(),
        i = e => {
          r.signal.aborted || a(e);
        };
      n.set(e.attempt, {
        controller: r,
        timer: setTimeout(() => i({
          type: `load.timed-out`,
          key: e.key,
          attempt: e.attempt
        }), e.timeoutMs)
      }), Promise.try(() => t(r.signal)).then(t => i({
        type: `load.succeeded`,
        key: e.key,
        attempt: e.attempt,
        diffs: t
      }), () => i({
        type: `load.failed`,
        key: e.key,
        attempt: e.attempt
      }));
    };
  return s(() => a({
    type: `disposed`
  })), {
    state: t => di(e(), r(t)),
    load: (e, t) => a({
      type: `load.requested`,
      key: r(e)
    }, t)
  };
}
function mi(e) {
  let t = ut(),
    n = it(),
    r = me(),
    i = () => {
      let t = e.target ? r.session.get(e.target.sessionID) : void 0;
      return t && !t.time.archived && t.title || void 0;
    },
    a = async (e, r) => {
      try {
        if (!(n.writeClipboardText ? await n.writeClipboardText(e).then(() => !0) : await an(e))) throw Error(r.description);
        te({
          variant: `success`,
          icon: `circle-check`,
          title: t.t(`common.copied`),
          description: e
        });
      } catch (e) {
        te({
          variant: `error`,
          title: r.title,
          description: e instanceof Error ? e.message : r.description
        });
      }
    };
  return m(X, {
    modal: !1,
    placement: `bottom-start`,
    gutter: 2,
    get open() {
      return !!e.target;
    },
    onOpenChange: t => {
      t || e.onClose();
    },
    get children() {
      return [m(O, {
        get children() {
          return m(X.Trigger, {
            as: `span`,
            "aria-hidden": `true`,
            disabled: !0,
            class: `pointer-events-none fixed size-px`,
            get style() {
              return {
                left: `${e.target?.x ?? 0}px`,
                top: `${e.target?.y ?? 0}px`
              };
            }
          });
        }
      }), m(X.Portal, {
        get children() {
          return m(X.Content, {
            onCloseAutoFocus: e => e.preventDefault(),
            get children() {
              return m(d, {
                get when() {
                  return e.target?.sessionID;
                },
                children: n => [m(d, {
                  get when() {
                    return n() !== e.currentSessionID;
                  },
                  get children() {
                    return m(X.Item, {
                      onSelect: () => e.onOpenSession(n()),
                      get children() {
                        return t.t(`session.reference.open`);
                      }
                    });
                  }
                }), m(X.Item, {
                  onSelect: () => void a(n(), {
                    title: t.t(`toast.session.copyID.failed.title`),
                    description: t.t(`toast.session.copyID.failed.description`)
                  }),
                  get children() {
                    return t.t(`command.session.copyID`);
                  }
                }), m(d, {
                  get when() {
                    return i();
                  },
                  children: e => m(X.Item, {
                    onSelect: () => void a(e(), {
                      title: t.t(`session.reference.copyTitle.failed`),
                      description: t.t(`common.requestFailed`)
                    }),
                    get children() {
                      return t.t(`session.reference.copyTitle`);
                    }
                  })
                })]
              });
            }
          });
        }
      })];
    }
  });
}
var hi = Object.freeze([]),
  gi = Object.freeze({
    status: `idle`,
    attempt: 0
  }),
  _i = Object.freeze({
    status: `disposed`
  });
function vi(e, t) {
  if (e.status === `disposed`) return {
    state: e,
    effects: hi
  };
  if (t.type === `disposed`) return {
    state: _i,
    effects: bi(e)
  };
  if (t.type === `origin.changed`) return e.status === `idle` || yi(e.origin, t.origin) ? {
    state: e,
    effects: hi
  } : {
    state: {
      status: `idle`,
      attempt: e.attempt
    },
    effects: bi(e)
  };
  if (t.type === `child.requested` || t.type === `referenced.requested`) {
    let n = t.type === `child.requested` ? `child` : `referenced`;
    if (n === `child` && t.origin.sessionID === t.targetSessionID || e.status === `resolving` && e.kind === n && e.targetSessionID === t.targetSessionID && yi(e.origin, t.origin)) return {
      state: e,
      effects: hi
    };
    let r = e.attempt + 1;
    return {
      state: {
        status: `resolving`,
        kind: n,
        attempt: r,
        origin: t.origin,
        targetSessionID: t.targetSessionID
      },
      effects: [...bi(e), n === `child` ? {
        type: `child.sync`,
        attempt: r,
        targetSessionID: t.targetSessionID
      } : {
        type: `referenced.lookup`,
        attempt: r,
        targetSessionID: t.targetSessionID
      }]
    };
  }
  if (e.status !== `resolving` || e.attempt !== t.attempt) return {
    state: e,
    effects: hi
  };
  let n = {
    status: `idle`,
    attempt: e.attempt
  };
  return t.type === `child.synced` ? e.kind === `child` ? {
    state: n,
    effects: [{
      type: `child.navigate`,
      origin: e.origin,
      targetSessionID: e.targetSessionID
    }]
  } : {
    state: e,
    effects: hi
  } : e.kind === `referenced` ? t.type === `referenced.resolved` ? {
    state: n,
    effects: [{
      type: `referenced.open`,
      server: e.origin.server,
      session: t.session
    }]
  } : t.type === `referenced.missing` ? {
    state: n,
    effects: [{
      type: `toast.not-found`
    }]
  } : {
    state: n,
    effects: [{
      type: `toast.request-failed`,
      cause: t.cause
    }]
  } : {
    state: e,
    effects: hi
  };
}
function yi(e, t) {
  return e.server === t.server && e.sessionID === t.sessionID;
}
function bi(e) {
  return e.status === `resolving` && e.kind === `referenced` ? [{
    type: `referenced.abort`,
    attempt: e.attempt
  }] : hi;
}
var xi = [],
  Si = Object.freeze({
    status: `settled`
  });
function Ci() {
  return {
    status: `active`,
    attempt: 0,
    entries: new Map()
  };
}
function wi(e, t) {
  if (e.status === `disposed`) return {
    state: e,
    effects: xi
  };
  if (t.type === `disposed`) return {
    state: {
      status: `disposed`
    },
    effects: [{
      type: `abort-all`
    }]
  };
  if (t.type === `server.changed`) return e.entries.size === 0 ? {
    state: e,
    effects: xi
  } : {
    state: {
      status: `active`,
      attempt: e.attempt,
      entries: new Map()
    },
    effects: [{
      type: `abort-all`
    }]
  };
  if (t.type === `requested`) {
    if (e.entries.has(t.sessionID)) return {
      state: e,
      effects: xi
    };
    let n = e.attempt + 1;
    return {
      state: {
        status: `active`,
        attempt: n,
        entries: new Map(e.entries).set(t.sessionID, {
          status: `pending`,
          attempt: n
        })
      },
      effects: [{
        type: `fetch`,
        sessionID: t.sessionID,
        attempt: n
      }]
    };
  }
  let n = e.entries.get(t.sessionID);
  if (n?.status !== `pending` || n.attempt !== t.attempt) return {
    state: e,
    effects: xi
  };
  let r = {
    status: `active`,
    attempt: e.attempt,
    entries: new Map(e.entries).set(t.sessionID, Si)
  };
  return t.type === `unavailable` || t.session.time.archived ? {
    state: r,
    effects: xi
  } : {
    state: r,
    effects: [{
      type: `remember`,
      session: t.session
    }]
  };
}
function Ti(e) {
  let t = ie(),
    n = F(),
    r = me(),
    a = re(),
    c = ve(),
    u = ut(),
    d = xe(),
    f = () => e.directory,
    p = b(() => {
      let e = f();
      return (t, n) => ni(a.api, e, t, n);
    }),
    h = t => se(e.server, t),
    g = () => ({
      server: e.server,
      sessionID: n.id
    }),
    [v, y] = l(gi),
    x = new Map(),
    S = e => {
      let t = i(v),
        n = vi(t, e);
      n.state !== t && y(n.state), n.effects.forEach(e => Promise.try(() => C(e)).catch(e => console.error(`[session.navigate]`, e)));
    };
  function C(e) {
    if (e.type === `child.sync`) {
      let t = () => S({
        type: `child.synced`,
        attempt: e.attempt
      });
      Promise.try(() => r.session.sync(e.targetSessionID)).then(t, t);
      return;
    }
    if (e.type === `child.navigate`) {
      let n = e.origin.sessionID ? c.sessionTab(e.origin.server, e.origin.sessionID) : void 0;
      n?.type === `session` && c.rememberSessionRoute(n, e.targetSessionID, e.origin.sessionID), t(se(e.origin.server, e.targetSessionID));
      return;
    }
    if (e.type === `referenced.lookup`) {
      let t = new AbortController();
      x.set(e.attempt, t), Promise.try(() => a.api.session.get({
        sessionID: e.targetSessionID
      }, {
        signal: t.signal
      })).finally(() => x.delete(e.attempt)).then(t => S(t.time.archived ? {
        type: `referenced.missing`,
        attempt: e.attempt
      } : {
        type: `referenced.resolved`,
        attempt: e.attempt,
        session: t
      }), t => S(L(t, e.targetSessionID) ? {
        type: `referenced.missing`,
        attempt: e.attempt
      } : {
        type: `referenced.failed`,
        attempt: e.attempt,
        cause: t
      }));
      return;
    }
    if (e.type === `referenced.abort`) {
      x.get(e.attempt)?.abort(), x.delete(e.attempt);
      return;
    }
    if (e.type === `referenced.open`) {
      r.session.remember(e.session), c.select(c.addSessionTab({
        server: e.server,
        sessionId: e.session.id
      }));
      return;
    }
    if (e.type === `toast.not-found`) return te({
      title: u.t(`session.error.notFound`)
    });
    te({
      title: ae(e.cause, u.t, u.t(`common.requestFailed`))
    });
  }
  _(o(g, e => S({
    type: `origin.changed`,
    origin: e
  }), {
    defer: !0
  })), s(() => S({
    type: `disposed`
  }));
  let w = e => S({
      type: `child.requested`,
      origin: i(g),
      targetSessionID: e
    }),
    T = e => S({
      type: `referenced.requested`,
      origin: i(g),
      targetSessionID: e
    }),
    E = Ci(),
    D = new Map(),
    O = e => {
      let t = wi(E, e);
      E = t.state, t.effects.forEach(e => Promise.try(() => k(e)).catch(e => console.error(`[session.reference]`, e)));
    };
  function k(e) {
    if (e.type === `abort-all`) {
      D.forEach(e => e.abort()), D.clear();
      return;
    }
    if (e.type === `remember`) return r.session.remember(e.session);
    let t = new AbortController();
    D.set(e.attempt, t), Promise.try(() => a.api.session.get({
      sessionID: e.sessionID
    }, {
      signal: t.signal
    })).finally(() => D.delete(e.attempt)).then(t => O({
      type: `resolved`,
      sessionID: e.sessionID,
      attempt: e.attempt,
      session: t
    }), () => O({
      type: `unavailable`,
      sessionID: e.sessionID,
      attempt: e.attempt
    }));
  }
  _(o(() => e.server, () => O({
    type: `server.changed`
  }), {
    defer: !0
  })), s(() => O({
    type: `disposed`
  }));
  let A = e => {
      if (e === n.id) return;
      let t = r.session.get(e);
      return t || i(() => O({
        type: `requested`,
        sessionID: e
      })), t && !t.time.archived ? t.title || u.t(`command.session.new`) : void 0;
    },
    [j, M] = l(),
    N = hn(f),
    P = oe(() => ({
      queryKey: [a.scope, `session-ui-config`, f()],
      enabled: a.connection.status() === `connected`,
      queryFn: () => a.api.config.get({
        location: {
          directory: f()
        }
      })
    }));
  s(a.event.on(`config.updated`, e => {
    e.location && e.location.directory !== f() || P.refetch();
  }));
  let I = () => P.data?.flatMap(e => e.type === `document` && e.info.experimental ? [e.info.experimental] : []).at(-1)?.background_compaction !== !1,
    R = pi(),
    B = b(() => {
      let t = n.id ? z(c.store, e.server, n.id) : void 0;
      return t ? i(() => c.state(t, `turnDiffs`, pi)) : R;
    }),
    V = b(() => {
      let e = B();
      return {
        state: e.state,
        load: t => e.load(t, e => a.api.session.diff(t, {
          signal: e
        }))
      };
    }),
    H = b(() => ({
      provider: N.ready() ? {
        all: N.all(),
        default: N.default(),
        connected: N.connected().map(e => e.id)
      } : void 0,
      session: r.session.list(),
      session_status: Object.fromEntries(r.session.list().map(e => [e.id, r.session.status(e.id) === `running` ? {
        type: `busy`
      } : {
        type: `idle`
      }])),
      session_diff: {}
    }));
  return m(ei, {
    get children() {
      return m(nr, {
        get data() {
          return H();
        },
        get directory() {
          return f();
        },
        get sessionID() {
          return n.id;
        },
        get agents() {
          return d.visibility.customAgents();
        },
        copyAlwaysVisible: !0,
        shellRunning: e => !!r.shell.get(e),
        shellOutput: e => a.api.shell.output(e),
        readMedia: (e, t, n) => a.media.load(e, t, n),
        peekMedia: (e, t) => a.media.peek(e, t),
        get turnDiff() {
          return V();
        },
        onNavigateToSession: w,
        onSessionHref: h,
        get backgroundCompaction() {
          return I();
        },
        get children() {
          return m(cn, {
            get readImage() {
              return p();
            },
            openSession: T,
            sessionTitle: A,
            sessionMenu: e => M({
              ...e
            }),
            get children() {
              return [m(fn, {
                get children() {
                  return e.children;
                }
              }), m(mi, {
                get target() {
                  return j();
                },
                get currentSessionID() {
                  return n.id;
                },
                onOpenSession: T,
                onClose: () => M(void 0)
              })];
            }
          });
        }
      });
    }
  });
}
function Ei(e) {
  let t = () => {
      e.setDraggingType(null);
    },
    n = () => {
      let t = e.capture(),
        n = e.editor();
      if (n) return {
        prompt: t,
        cursor: t.cursor() ?? Pi(n)
      };
    },
    i = {},
    a = (t = e.capture()) => t.scope ?? i,
    o = async (t, r = n(), i = !1) => {
      if (!r) return !1;
      let a = await Ni(t),
        o = e.destination();
      if (Oi.has(a) && t.size <= ki || Ai(a, o.input) && t.size <= ki) return c(t, a, r, i);
      let s = e.getPathForFile?.(t) || void 0;
      return o.local && s ? l(r, {
        filename: t.name,
        mime: a,
        path: s
      }) : (u(t, a, r, o), !0);
    },
    c = async (t, n, r, i) => {
      let a = e.store ? await e.store(t) : await V(t),
        o = e.getPathForFile?.(t) || void 0;
      if (r.prompt.current().some(e => e.type === `image` && e.blob.id === a.id && (o ? e.sourcePath === o : !e.sourcePath && (i || e.filename === t.name)))) return e.duplicate(), !0;
      let s = {
        type: `image`,
        id: Ke(),
        filename: t.name,
        sourcePath: o,
        mime: n,
        blob: a
      };
      return r.prompt.set([...r.prompt.current(), s], r.cursor), !0;
    },
    l = (t, n) => t.prompt.current().some(e => e.type === `path` && e.path === n.path) ? (e.duplicate(), !0) : (t.prompt.set([...t.prompt.current(), {
      type: `path`,
      id: Ke(),
      ...n
    }], t.prompt.cursor()), !0),
    u = async (t, n, r, i) => {
      let o = await G.track({
        id: Ke(),
        scope: a(r.prompt),
        filename: t.name,
        mime: n,
        size: t.size
      }, (e, n) => i.upload(t, e, n)).catch(t => {
        e.onUploadError(t);
      });
      o && l(r, {
        filename: t.name,
        mime: n,
        path: o
      });
    },
    d = (t, r = n(), i = !1) => t.reduce(async (e, t) => {
      let n = await e;
      return (await o(t, r, i)) || n;
    }, Promise.resolve(!1)).catch(t => (e.onError(t), !1)),
    f = async t => {
      let r = t.clipboardData;
      if (!r) return;
      let i = n();
      if (!i) return;
      t.preventDefault(), t.stopPropagation();
      let a = Array.from(r.items).flatMap(e => {
        if (e.kind !== `file`) return [];
        let t = e.getAsFile();
        return t ? [t] : [];
      });
      if (a.length > 0) {
        await d(a, i);
        return;
      }
      let o = r.getData(`text/plain`) ?? ``;
      if (e.readClipboardImage && !o) {
        let t = await e.readClipboardImage();
        if (t && (await d([t], i, !0))) return;
      }
      if (!o) return;
      let s = o.includes(`\r`) ? o.replace(/\r\n?/g, `
`) : o,
        c = () => e.addPart({
          type: `text`,
          content: s,
          start: 0,
          end: 0
        }) ? !0 : (e.focusEditor(), e.addPart({
          type: `text`,
          content: s,
          start: 0,
          end: 0
        }));
      if (s.includes(`
`) || Fi(s)) {
        c();
        return;
      }
      typeof document.execCommand == `function` && document.execCommand(`insertText`, !1, s) || c();
    },
    p = async n => {
      if (e.isDialogActive()) return;
      n.preventDefault(), t();
      let r = n.dataTransfer?.getData(`text/plain`);
      if (r?.startsWith(`file:`)) {
        let t = r.slice(5);
        e.focusEditor(), e.addPart({
          type: `file`,
          path: t,
          content: `@${t}`,
          start: 0,
          end: 0
        });
        return;
      }
      let i = n.dataTransfer?.files;
      i && (await d(Array.from(i)));
    };
  return r(() => {
    let n = e.onDragCancel?.(t);
    n && s(n), Ve(document, `dragover`, t => {
      e.isDialogActive() || (t.preventDefault(), e.setDraggingType(Di(t.dataTransfer)));
    }), Ve(document, `dragleave`, n => {
      !e.isDialogActive() && !n.relatedTarget && t();
    }), Ve(document, `keydown`, e => {
      e.key === `Escape` && t();
    }), Ve(document, `drop`, p);
  }), {
    addAttachments: d,
    handlePaste: f,
    handleDrop: p,
    pending: () => G.forScope(a()),
    cancel: e => G.cancel(e),
    pick(t, n) {
      if (!e.picker) {
        t();
        return;
      }
      e.picker({
        defaultPath: e.directory(),
        multiple: !0
      }, e => o(e)).then(n).catch(e.onError);
    }
  };
}
function Di(e) {
  return e?.types.includes(`Files`) ? `image` : e?.types.includes(`text/uri-list`) ? `@mention` : null;
}
var Oi = new Set([`image/png`, `image/jpeg`, `image/gif`, `image/webp`]),
  ki = 20971520;
function Ai(e, t) {
  return Oi.has(e) ? t.image : e === `application/pdf` && t.pdf;
}
var ji = new Map([[`gif`, `image/gif`], [`jpeg`, `image/jpeg`], [`jpg`, `image/jpeg`], [`png`, `image/png`], [`webp`, `image/webp`]]),
  Mi = new Set([`application/json`, `application/ld+json`, `application/toml`, `application/x-toml`, `application/x-yaml`, `application/xml`, `application/yaml`]);
async function Ni(e) {
  let t = e.type.split(`;`, 1)[0]?.trim().toLowerCase() ?? ``;
  if (Oi.has(t) || t === `application/pdf`) return t;
  let n = e.name.lastIndexOf(`.`),
    r = n === -1 ? `` : e.name.slice(n + 1).toLowerCase(),
    i = ji.get(r) ?? (r === `pdf` ? `application/pdf` : void 0);
  if ((!t || t === `application/octet-stream`) && i) return i;
  if (t.startsWith(`text/`) || Mi.has(t) || t.endsWith(`+json`) || t.endsWith(`+xml`)) return `text/plain`;
  let a = t || `application/octet-stream`,
    o = new Uint8Array(await e.slice(0, 4096).arrayBuffer());
  if (o.some(e => e === 0)) return a;
  let s = o.filter(e => e < 9 || e > 13 && e < 32).length;
  return o.length > 0 && s / o.length > .3 ? a : `text/plain`;
}
function Pi(e) {
  let t = window.getSelection();
  if (!t || t.rangeCount === 0) return 0;
  let n = t.getRangeAt(0);
  if (!e.contains(n.startContainer)) return 0;
  let r = n.cloneRange();
  return r.selectNodeContents(e), r.setEnd(n.startContainer, n.startOffset), r.toString().replace(/\u200B/g, ``).length;
}
function Fi(e) {
  return e.length >= 8e3 || e.split(`
`).length - 1 >= 120;
}
function Ii(e) {
  let t = () => typeof e == `function` ? e() : e,
    n = () => {
      let e = t()[0];
      return typeof e == `function` ? e() : e;
    },
    r = () => t()[1];
  return {
    get state() {
      return n();
    },
    setPrompt(e, t) {
      p(() => r()(t === void 0 ? {
        prompt: e
      } : {
        prompt: e,
        cursor: t
      }));
    },
    setCursor(e) {
      i(() => n().cursor) !== e && r()(`cursor`, e);
    },
    setMode(e) {
      i(() => (n().mode ?? `normal`) === e) || r()(`mode`, e);
    },
    setText(e) {
      p(() => r()(t => ({
        prompt: [{
          type: `text`,
          content: e,
          start: 0,
          end: e.length
        }, ...t.prompt.filter(q)],
        cursor: e.length
      })));
    },
    addText(e) {
      let t = n().cursor ?? ue(n().prompt);
      p(() => r()(n => ({
        prompt: Li(n.prompt, t, e),
        cursor: t + e.length
      })));
    },
    removeTextBefore(e) {
      let t = n().cursor ?? ue(n().prompt),
        i = Ri(n().prompt, t, e);
      i && p(() => r()({
        prompt: i,
        cursor: t - e.length
      }));
    },
    removeContext(e) {
      r()(`context`, `items`, t => t.filter(t => t.key !== e));
    },
    addMention(e, t) {
      let i = Bi(n().prompt),
        a = ue(i),
        o = t?.end ?? Math.min(n().cursor ?? a, a),
        s = i.find(e => e.type === `text` && o >= e.start && o <= e.end),
        c = s ? s.content.slice(0, o - s.start).lastIndexOf(`@`) : -1,
        l = t?.start ?? (s && c >= 0 ? s.start + c : o);
      r()(`prompt`, zi(i, l, o, e)), r()(`cursor`, l + e.content.length + 1);
    },
    removeAttachment(e) {
      r()(`prompt`, t => t.filter(t => !q(t) || t.id !== e));
    }
  };
}
function Li(e, t, n) {
  let r = 0,
    i = !1,
    a = e.flatMap(e => {
      if (q(e)) return [e];
      let a = r;
      if (r += e.content.length, i) return [e];
      if (e.type === `text` && t >= a && t <= r) {
        i = !0;
        let r = t - a;
        return [{
          ...e,
          content: e.content.slice(0, r) + n + e.content.slice(r)
        }];
      }
      return t > a ? [e] : (i = !0, [{
        type: `text`,
        content: n,
        start: 0,
        end: 0
      }, e]);
    });
  return i || a.push({
    type: `text`,
    content: n,
    start: 0,
    end: 0
  }), Bi(a);
}
function Ri(e, t, n) {
  let r = Bi(e),
    i = r.findIndex(e => e.type === `text` && t > e.start && t <= e.end),
    a = r[i];
  if (!a || q(a) || !a.content.slice(0, t - a.start).endsWith(n)) return;
  let o = t - a.start,
    s = {
      ...a,
      content: a.content.slice(0, o - n.length) + a.content.slice(o)
    };
  return Bi(r.map((e, t) => t === i ? s : e));
}
function zi(e, t, n, r) {
  let i = 0,
    a = !1,
    o = e.flatMap(e => {
      if (q(e)) return [e];
      let o = i;
      if (i += e.content.length, a) return [e];
      if (e.type === `text` && t >= o && n <= i) {
        a = !0;
        let i = e.content.slice(0, t - o),
          s = e.content.slice(n - o);
        return [...(i ? [{
          type: `text`,
          content: i,
          start: 0,
          end: 0
        }] : []), r, {
          type: `text`,
          content: ` ${s}`,
          start: 0,
          end: 0
        }];
      }
      return t !== n || t > o ? [e] : (a = !0, [r, {
        type: `text`,
        content: ` `,
        start: 0,
        end: 0
      }, e]);
    });
  return !a && t === n && o.push(r, {
    type: `text`,
    content: ` `,
    start: 0,
    end: 0
  }), Bi(o);
}
function Bi(e) {
  let t = 0;
  return e.map(e => {
    if (q(e)) return e;
    let n = {
      ...e,
      start: t,
      end: t + e.content.length
    };
    return t = n.end, n;
  });
}
var Vi = Object.freeze({
    type: `closed`
  }),
  Hi = Object.freeze([]),
  Ui = Object.freeze({
    type: `draft.setMode`,
    mode: `shell`
  }),
  Wi = Object.freeze({
    type: `draft.setMode`,
    mode: `normal`
  });
function Gi() {
  return {
    popover: Vi,
    drag: `idle`,
    focus: `external`
  };
}
function Ki(e) {
  return e.mode ?? `normal`;
}
function qi(e) {
  return e.popover.type !== `closed` && e.popover.type !== `browsing`;
}
function Ji(e) {
  return qi(e) ? e.popover.activeID : void 0;
}
function Yi(e) {
  return e.popover.type === `history` ? e.popover.height : void 0;
}
function Xi(e, t, n) {
  return t.type === `input.changed` ? Zi(e, t.value, t.persist !== !1, n) : t.type === `draft.edited` ? e.popover.type === `browsing` ? Z({
    ...e,
    popover: Vi
  }) : Q(e) : t.type === `commands.open` ? Qi(e, n) : t.type === `context.open` ? $i(e) : t.type === `history.open` ? ea(e, t) : t.type === `history.step` ? ta(e, t) : t.type === `history.reset` || t.type === `popover.close` ? e.popover.type === `closed` ? Q(e) : Z({
    ...e,
    popover: Vi
  }) : t.type === `popover.dismiss` ? e.popover.type === `history` ? Z({
    ...e,
    popover: Vi,
    focus: `external`
  }, [{
    type: `history.restore`,
    draft: e.popover.saved,
    focus: !1
  }]) : qi(e) ? Z({
    ...e,
    popover: Vi,
    focus: `external`
  }) : Q(e) : t.type === `popover.query` ? na(e, t.value) : t.type === `popover.results` ? ra(e, t.ids) : t.type === `popover.active` ? ia(e, t.id) : t.type === `popover.select` ? aa(e, t.item, n) : t.type === `key.down` ? oa(e, t, Ki(n)) : t.type === `mode.shell` ? sa(e, Ki(n)) : t.type === `mode.normal` ? ca(e, Ki(n)) : t.type === `mode.synced` ? e.popover.type === `closed` || t.mode === `normal` && qi(e) && e.popover.type !== `history` ? Q(e) : Z({
    ...e,
    popover: Vi
  }) : t.type === `drag.enter` ? e.drag === `active` ? Q(e) : Z({
    ...e,
    drag: `active`
  }) : t.type === `drag.leave` ? e.drag === `idle` ? Q(e) : Z({
    ...e,
    drag: `idle`
  }) : t.type === `focus.editor` ? e.focus === `editor` ? Q(e) : Z({
    ...e,
    focus: `editor`
  }) : t.type === `context.active` ? Z({
    ...e,
    activeContextID: e.activeContextID === t.id ? void 0 : t.id
  }) : e.focus === `external` ? Q(e) : Z({
    ...e,
    focus: `external`
  });
}
function Zi(e, t, n, r) {
  if (Ki(r) === `normal` && t === `!`) return Z({
    ...e,
    popover: Vi,
    focus: `editor`
  }, [Ui, {
    type: `draft.setText`,
    value: ``
  }]);
  let i = t.includes(`@`) ? t.slice(0, r.cursor ?? t.length).match(e.popover.type === `context` ? /(?:^|\s)@((?:[^\s@]+(?: [^\s@]+)* ?)?)$/ : /(?:^|\s)@([^\s@]*)$/) : null;
  if (i) {
    let r = i[1] ?? ``;
    return Z({
      ...e,
      popover: {
        type: `context`,
        query: r
      },
      focus: `editor`
    }, [...(n ? [{
      type: `draft.setText`,
      value: t
    }] : []), {
      type: `popover.filter`,
      popover: `context`,
      query: r
    }]);
  }
  let a = t.startsWith(`/`) ? t.match(/^\/(\S*)$/) : null;
  if (a) {
    let r = a[1] ?? ``;
    return Z({
      ...e,
      popover: {
        type: `command-inline`,
        query: r
      },
      focus: `editor`
    }, [...(n ? [{
      type: `draft.setText`,
      value: t
    }] : []), {
      type: `popover.filter`,
      popover: `command`,
      query: r
    }]);
  }
  let o = n ? [{
    type: `draft.setText`,
    value: t
  }] : Hi;
  return e.popover.type === `closed` && e.focus === `editor` ? Q(e, !1, o) : Z({
    ...e,
    popover: Vi,
    focus: `editor`
  }, o);
}
function Qi(e, t) {
  if (e.popover.type === `command-inline` || e.popover.type === `command-menu`) {
    let n = e.popover.type === `command-inline` && ua(t) === `/`;
    return Z({
      ...e,
      popover: Vi,
      focus: `editor`
    }, [...(n ? [{
      type: `draft.setText`,
      value: ``
    }] : []), {
      type: `focus.editor`
    }]);
  }
  return da(t) ? Z({
    ...e,
    popover: {
      type: `command-menu`,
      query: ``
    },
    focus: `command-search`
  }, [{
    type: `popover.filter`,
    popover: `command`,
    query: ``
  }, {
    type: `focus.command-search`
  }]) : Z({
    ...e,
    popover: {
      type: `command-inline`,
      query: ``
    },
    focus: `editor`
  }, [{
    type: `draft.addText`,
    value: `/`
  }, {
    type: `popover.filter`,
    popover: `command`,
    query: ``
  }, {
    type: `focus.editor`
  }]);
}
function $i(e) {
  return e.popover.type === `context` ? Z({
    ...e,
    popover: Vi,
    focus: `editor`
  }, [...(e.popover.query ? [] : [{
    type: `draft.removeTextBefore`,
    value: `@`
  }]), {
    type: `focus.editor`
  }]) : Z({
    ...e,
    popover: {
      type: `context`,
      query: ``
    },
    focus: `editor`
  }, [{
    type: `draft.addText`,
    value: `@`
  }, {
    type: `popover.filter`,
    popover: `context`,
    query: ``
  }, {
    type: `focus.editor`
  }]);
}
function ea(e, t) {
  return qi(e) ? Q(e) : Z({
    ...e,
    popover: {
      type: `history`,
      query: ``,
      activeID: t.id,
      saved: e.popover.type === `browsing` ? e.popover.saved : t.saved,
      height: t.height
    },
    focus: `history-search`
  }, [{
    type: `history.preview`,
    id: t.id
  }], !0);
}
function ta(e, t) {
  if (qi(e)) return Q(e);
  let n = e.popover.type === `browsing` ? e.popover : void 0;
  if (!la(t.direction, t.text, t.cursor, !!n)) return Q(e);
  if (t.direction === `up`) {
    let r = n ? n.index + 1 : 0,
      i = t.entries[r];
    return i ? Z({
      ...e,
      popover: {
        type: `browsing`,
        index: r,
        saved: n?.saved ?? t.capture()
      },
      focus: `editor`
    }, [{
      type: `history.apply`,
      entry: i,
      cursor: 0
    }], !0) : Q(e);
  }
  if (!n) return Q(e);
  if (n.index === 0) return Z({
    ...e,
    popover: Vi,
    focus: `editor`
  }, [{
    type: `history.restore`,
    draft: n.saved,
    focus: !0
  }], !0);
  let r = t.entries[n.index - 1];
  return r ? Z({
    ...e,
    popover: {
      ...n,
      index: n.index - 1
    },
    focus: `editor`
  }, [{
    type: `history.apply`,
    entry: r
  }], !0) : Q(e);
}
function na(e, t) {
  if (!qi(e)) return Q(e);
  if (e.popover.type === `history`) return Z({
    ...e,
    popover: {
      ...e.popover,
      query: t,
      activeID: void 0,
      chosen: void 0
    }
  });
  let n = e.popover.type === `context` ? `context` : `command`;
  return Z({
    ...e,
    popover: {
      ...e.popover,
      query: t,
      activeID: void 0,
      chosen: void 0
    }
  }, [{
    type: `popover.filter`,
    popover: n,
    query: t
  }]);
}
function ra(e, t) {
  if (!qi(e)) return Q(e);
  let n = !!e.popover.activeID && t.includes(e.popover.activeID) && (e.popover.chosen || e.popover.type === `history`),
    r = n ? e.popover.activeID : t[0];
  return r === e.popover.activeID ? Q(e) : Z({
    ...e,
    popover: {
      ...e.popover,
      activeID: r,
      chosen: n && e.popover.chosen
    }
  }, e.popover.type === `history` && r ? [{
    type: `history.preview`,
    id: r
  }] : Hi);
}
function ia(e, t) {
  return !qi(e) || e.popover.activeID === t && e.popover.chosen ? Q(e) : Z({
    ...e,
    popover: {
      ...e.popover,
      activeID: t,
      chosen: !0
    }
  }, e.popover.type === `history` ? [{
    type: `history.preview`,
    id: t
  }] : Hi);
}
function aa(e, t, n) {
  if (t.kind === `history`) return e.popover.type !== `history` || !t.history ? Q(e) : Z({
    ...e,
    popover: Vi,
    focus: `editor`
  }, [{
    type: `history.apply`,
    entry: t.history
  }], !0);
  let r = ua(n),
    i = [];
  return t.kind === `command` ? i.push({
    type: `draft.setText`,
    value: e.popover.type === `command-menu` ? r.trim() ? `${t.label} ${r.trim()}` : `${t.label} ` : fa(r, `/`, `${t.label} `)
  }) : i.push({
    type: `mention.add`,
    item: t,
    range: t.kind === `skill` && t.label.startsWith(`/`) ? {
      start: 0,
      end: e.popover.type === `command-menu` ? 0 : r.length
    } : void 0
  }), i.push({
    type: `focus.editor`
  }), Z({
    ...e,
    popover: Vi,
    focus: `editor`
  }, i);
}
function oa(e, t, n) {
  if (e.popover.type === `history` && (t.key === `Escape` || t.ctrl && t.key.toLowerCase() === `g`)) return Z({
    ...e,
    popover: Vi,
    focus: `editor`
  }, [{
    type: `history.restore`,
    draft: e.popover.saved,
    focus: !0
  }], !0);
  if (!qi(e)) return n === `shell` && (t.key === `Escape` || t.key === `Backspace` && t.empty) ? Z(e.popover.type === `closed` ? e : {
    ...e,
    popover: Vi
  }, [Wi], !0) : Q(e);
  if (t.ctrl && t.key.toLowerCase() === `g` || t.key === `Backspace` && e.popover.type === `command-menu` && !e.popover.query || t.key === `Escape` || e.popover.type === `history` && t.key === `Tab`) return Z({
    ...e,
    popover: Vi,
    focus: `editor`
  }, [{
    type: `focus.editor`
  }], !0);
  if (t.key === `Tab` || t.key === `Enter` && !t.composing) return e.popover.activeID ? Q(e, !0, [{
    type: `suggestion.select`,
    id: e.popover.activeID
  }]) : Q(e, !0);
  let r = t.key === `ArrowDown` || t.ctrl && t.key === `n` ? 1 : t.key === `ArrowUp` || t.ctrl && t.key === `p` ? -1 : 0;
  if (!r || t.ids.length === 0) return Q(e);
  let i = e.popover.activeID ? t.ids.indexOf(e.popover.activeID) : -1,
    a = i < 0 ? r === 1 ? 0 : t.ids.length - 1 : (i + r + t.ids.length) % t.ids.length,
    o = e.popover.type === `history` && i >= 0 ? Math.max(0, Math.min(t.ids.length - 1, i + r)) : a;
  return Z({
    ...e,
    popover: {
      ...e.popover,
      activeID: t.ids[o],
      chosen: !0
    }
  }, e.popover.type === `history` ? [{
    type: `history.preview`,
    id: t.ids[o]
  }] : Hi, !0);
}
function sa(e, t) {
  return t === `shell` && e.popover.type === `closed` ? Q(e) : Z({
    ...e,
    popover: Vi
  }, [...(e.popover.type === `history` ? [{
    type: `history.restore`,
    draft: e.popover.saved,
    focus: !1
  }] : []), ...(t === `shell` ? [] : [Ui])]);
}
function ca(e, t) {
  return t === `normal` ? Q(e) : Z(e.popover.type === `browsing` ? {
    ...e,
    popover: Vi
  } : e, [Wi]);
}
function la(e, t, n, r) {
  let i = Math.max(0, Math.min(n, t.length));
  return r ? i === 0 || i === t.length : e === `up` ? i === 0 && t.length === 0 : i === t.length;
}
function ua(e) {
  return e.prompt.map(e => e.type === `text` ? e.content : ``).join(``);
}
function da(e) {
  return !!ua(e).trim() || e.context.items.length > 0 || e.prompt.some(e => e.type === `file` || q(e));
}
function fa(e, t, n) {
  let r = t === `/` ? e.indexOf(t) : e.lastIndexOf(t);
  return r < 0 ? n : e.slice(0, r) + n;
}
function Z(e, t = Hi, n = !1) {
  return {
    state: e,
    commands: t,
    handled: n
  };
}
function Q(e, t = !1, n = Hi) {
  return {
    state: e,
    commands: n,
    handled: t
  };
}
var pa = 0,
  ma = 0;
function ha(e, t) {
  pa = 0, ma = 0;
  for (let n = e.firstChild; n; n = n.nextSibling) if (!va(n, t) || n.nextSibling && n instanceof HTMLElement && (n.tagName === `DIV` || n.tagName === `P`) && !ya(`
`, t)) return !1;
  for (; pa < t.length; pa++, ma = 0) {
    let e = t[pa];
    if (!q(e) && e.content.length > ma) return !1;
  }
  return !0;
}
function ga(e) {
  for (let t = e.firstChild; t; t = t.nextSibling) {
    if (t instanceof Text) {
      for (let e = 0; e < t.length; e++) {
        let n = t.data.charCodeAt(e);
        if (n !== 10 && n !== 8203) return !1;
      }
      continue;
    }
    if (t instanceof HTMLElement && (t.dataset.mention || t.tagName !== `BR` && !ga(t))) return !1;
  }
  return !0;
}
function _a(e) {
  for (let t = 0; t < e.length; t++) {
    let n = e[t];
    if (!q(n) && (n.type !== `text` || n.content.length > 0)) return !1;
  }
  return !0;
}
function va(e, t) {
  if (e instanceof Text) return ya(e.data, t);
  if (!(e instanceof HTMLElement)) return !0;
  if (e.dataset.mention) return ba(e, t);
  if (e.tagName === `BR`) return ya(`
`, t);
  for (let n = e.firstChild; n; n = n.nextSibling) if (!va(n, t)) return !1;
  return !0;
}
function ya(e, t) {
  let n = 0;
  for (; n < e.length;) {
    let r = Sa(t);
    if (r?.type !== `text`) return !1;
    let i = Math.min(e.length - n, r.content.length - ma);
    if (!(n === 0 && i === e.length ? r.content.startsWith(e, ma) : xa(e, n, r.content, ma, i))) return !1;
    n += i, ma += i;
  }
  return !0;
}
function ba(e, t) {
  let n = Sa(t);
  if (!n || n.type === `text` || q(n) || ma !== 0) return !1;
  let r = n.type === `file` && n.mime === `application/x-directory` ? `reference` : n.type,
    i = e.firstChild instanceof Text && !e.firstChild.nextSibling ? e.firstChild.data : null;
  return e.dataset.mention !== r || (i ?? e.textContent) !== n.content || n.type === `session` && e.title !== n.id || n.type === `agent` && e.dataset.name !== n.name || n.type === `skill` && (e.dataset.id !== n.id || e.dataset.name !== n.name) || n.type === `file` && (e.dataset.path !== n.path || e.dataset.mime !== (n.mime || void 0) || e.dataset.filename !== (n.filename || void 0)) ? !1 : (pa++, !0);
}
function xa(e, t, n, r, i) {
  for (let a = 0; a < i; a++) if (e.charCodeAt(t + a) !== n.charCodeAt(r + a)) return !1;
  return !0;
}
function Sa(e) {
  for (; pa < e.length; pa++, ma = 0) {
    let t = e[pa];
    if (!q(t) && (t.type !== `text` || t.content.length > ma)) return t;
  }
}
function Ca(e) {
  return e instanceof Element && e.tagName === `BR` ? 1 : wa(e);
}
function wa(e) {
  if (e instanceof Text) return Ea(e.data, e.length);
  let t = 0;
  for (let n = e.firstChild; n; n = n.nextSibling) t += wa(n);
  return t;
}
function Ta(e) {
  let t = window.getSelection(),
    n = t?.anchorNode;
  if (!t?.isCollapsed || !n || !e.contains(n)) return;
  let r = t.anchorOffset,
    i = 0,
    a = 0;
  for (let t = e.firstChild; t; t = t.nextSibling) {
    if (n === e && a === r) return i;
    if (t === n && t instanceof Text) return i + Ea(t.data, r);
    if (t.contains(n)) return r === 0 ? i : i + Ca(t);
    i += Ca(t), a++;
  }
  return i;
}
function Ea(e, t) {
  let n = 0;
  for (let r = 0; r < t; r++) e.charCodeAt(r) !== 8203 && n++;
  return n;
}
function Da(e, t) {
  let n = t,
    r = e.firstChild;
  for (; r;) {
    let e = Ca(r),
      t = r.nodeType === Node.TEXT_NODE,
      i = r instanceof HTMLElement && !!r.dataset.mention,
      a = r instanceof Element && r.tagName === `BR`;
    if (t && n <= e) {
      let e = document.createRange(),
        t = window.getSelection();
      e.setStart(r, n), e.collapse(!0), t?.removeAllRanges(), t?.addRange(e);
      return;
    }
    if ((i || a) && n <= e) {
      let e = document.createRange(),
        t = window.getSelection();
      if (n === 0 && e.setStartBefore(r), n > 0 && i && e.setStartAfter(r), n > 0 && a) {
        let t = r.nextSibling;
        t && t.nodeType === Node.TEXT_NODE && e.setStart(t, 0), (!t || t.nodeType !== Node.TEXT_NODE) && e.setStartAfter(r);
      }
      e.collapse(!0), t?.removeAllRanges(), t?.addRange(e);
      return;
    }
    n -= e, r = r.nextSibling;
  }
  let i = document.createRange(),
    a = window.getSelection(),
    o = e.lastChild;
  if (o && o.nodeType === Node.TEXT_NODE) {
    let e = o.textContent ? o.textContent.length : 0;
    i.setStart(o, e);
  }
  (!o || o.nodeType !== Node.TEXT_NODE) && i.selectNodeContents(e), i.collapse(!1), a?.removeAllRanges(), a?.addRange(i);
}
var Oa = 1e4,
  ka = Object.freeze({
    status: `closed`,
    issued: 0
  }),
  Aa = Object.freeze({
    status: `disposed`
  }),
  ja = Object.freeze({
    status: `idle`
  }),
  Ma = Object.freeze({
    status: `disabled`
  }),
  Na = Object.freeze([]),
  Pa = Object.freeze([]);
function Fa(e, t) {
  if (e.status === `disposed`) return Wa(e);
  if (t.type === `disposed`) return {
    state: Aa,
    effects: e.status === `active` ? Ua(e) : Na
  };
  if (t.type === `context.changed`) return Ba(e, t.query, t.hasSessions);
  if (e.status === `closed`) return Wa(e);
  if (t.type === `context.closed`) return {
    state: {
      status: `closed`,
      issued: e.issued
    },
    effects: Ua(e)
  };
  if (t.type === `session.settled` || t.type === `session.timed-out`) return e.sessions.status !== `loading` || e.sessions.attempt !== t.attempt ? Wa(e) : {
    state: {
      ...e,
      sessions: {
        status: `settled`,
        word: e.sessions.word
      }
    },
    effects: [{
      type: `session.abort`,
      attempt: t.attempt
    }]
  };
  let n = e.files;
  return t.type === `file.debounce.fired` ? n.status !== `debouncing` || n.attempt !== t.attempt ? Wa(e) : {
    state: {
      ...e,
      files: {
        ...n,
        status: `loading`
      }
    },
    effects: [{
      type: `file.search`,
      attempt: t.attempt,
      query: e.query,
      timeoutMs: Oa
    }]
  } : n.status !== `loading` || n.attempt !== t.attempt ? Wa(e) : {
    state: {
      ...e,
      files: {
        status: `settled`,
        settledQuery: e.query,
        items: t.type === `file.resolved` ? t.items : Pa
      }
    },
    effects: [{
      type: `file.abort`,
      attempt: t.attempt
    }]
  };
}
function Ia(e) {
  return e.status === `active` && e.files.status !== `idle` ? e.files.items : Pa;
}
function La(e, t) {
  return e.status !== `active` || e.files.status === `idle` || e.files.settledQuery !== t;
}
function Ra(e, t, n) {
  return !n || e.status === `disposed` ? !1 : e.status === `closed` ? !0 : e.sessions.status === `disabled` ? !1 : e.sessions.word !== za(t) || e.sessions.status === `loading`;
}
function za(e) {
  return e.toLowerCase().split(` `)[0] ?? ``;
}
function Ba(e, t, n) {
  let r = e.status === `active` ? e : void 0;
  if (r?.query === t && r.sessions.status !== `disabled` === n) return Wa(e);
  let i = [],
    a = {
      value: e.issued
    },
    o = r?.query === t ? r.files : Va(r?.files ?? ja, t, a, i),
    s = r?.sessions ?? Ma,
    c = za(t),
    l = n && s.status !== `disabled` && s.word === c;
  !l && s.status === `loading` && i.push({
    type: `session.abort`,
    attempt: s.attempt
  });
  let u = l ? s : n ? Ha(c, a, i) : Ma;
  return {
    state: {
      status: `active`,
      issued: a.value,
      query: t,
      files: o,
      sessions: u
    },
    effects: i
  };
}
function Va(e, t, n, r) {
  if ((e.status === `debouncing` || e.status === `loading`) && r.push({
    type: `file.abort`,
    attempt: e.attempt
  }), !t.trim() || /\s/.test(t)) return ja;
  let i = ++n.value;
  return r.push({
    type: `file.debounce`,
    attempt: i,
    delayMs: 150
  }), e.status === `idle` ? {
    status: `debouncing`,
    attempt: i,
    settledQuery: void 0,
    items: Pa
  } : {
    status: `debouncing`,
    attempt: i,
    settledQuery: e.settledQuery,
    items: e.items
  };
}
function Ha(e, t, n) {
  let r = ++t.value;
  return n.push({
    type: `session.search`,
    attempt: r,
    word: e,
    timeoutMs: Oa
  }), {
    status: `loading`,
    attempt: r,
    word: e
  };
}
function Ua(e) {
  let t = e.files.status === `debouncing` || e.files.status === `loading` ? [{
    type: `file.abort`,
    attempt: e.files.attempt
  }] : Na;
  return e.sessions.status === `loading` ? [...t, {
    type: `session.abort`,
    attempt: e.sessions.attempt
  }] : t;
}
function Wa(e) {
  return {
    state: e,
    effects: Na
  };
}
var Ga = Object.freeze({
    type: `context.closed`
  }),
  Ka = Object.freeze({
    type: `draft.edited`
  }),
  qa = Object.freeze({
    type: `history.reset`
  }),
  Ja = Object.freeze([]);
function Ya(e) {
  let t,
    n,
    r,
    a,
    c = () => {
      r !== void 0 && (cancelAnimationFrame(r), r = void 0, a = void 0);
    },
    u = () => {
      let e = a;
      e !== void 0 && (c(), t && (t.focus(), Da(t, e)));
    };
  s(c);
  let d = Ii(e.store),
    f = e.quoteComment ?? _e(),
    [p, m] = l(Gi()),
    h = b(() => p().popover),
    g = b(() => p().drag),
    v = b(() => p().focus),
    y = b(() => p().activeContextID),
    x = {
      get popover() {
        return h();
      },
      get drag() {
        return g();
      },
      get focus() {
        return v();
      },
      get activeContextID() {
        return y();
      }
    },
    S = () => Ki(d.state);
  _(o(S, e => H({
    type: `mode.synced`,
    mode: e
  }), {
    defer: !0
  })), _(o(() => d.state, () => H(qa), {
    defer: !0
  }));
  function C(e) {
    return q(e) ? !1 : e.type === `file` || e.type === `agent` ? (d.addMention(e), !0) : (d.addText(e.content), !0);
  }
  let w = e.attachments ? Ei({
      ...e.attachments,
      capture: () => ({
        scope: Ce(d.state),
        current: () => d.state.prompt,
        cursor: () => d.state.cursor,
        set: (e, t) => {
          d.setPrompt(e, t), H(Ka);
        }
      }),
      editor: () => t,
      focusEditor: () => t?.focus(),
      addPart: C,
      setDraggingType: e => H({
        type: e ? `drag.enter` : `drag.leave`
      })
    }) : void 0,
    T = () => {
      if (!w) {
        e.view.add?.onAttach();
        return;
      }
      w.pick(() => n?.click(), () => ee());
    },
    [E, D] = l(ka),
    O = new Map(),
    k = e => {
      let t = i(E),
        n = Fa(t, e);
      n.state !== t && D(n.state), n.effects.forEach(A);
    },
    A = t => {
      let n = t.attempt;
      if (t.type === `file.debounce`) {
        O.set(n, {
          timer: setTimeout(() => k({
            type: `file.debounce.fired`,
            attempt: n
          }), t.delayMs)
        });
        return;
      }
      if (clearTimeout(O.get(n)?.timer), t.type === `file.abort` || t.type === `session.abort`) {
        let e = O.get(n)?.controller;
        O.delete(n), e && kt(e);
        return;
      }
      let r = new AbortController();
      if (t.type === `file.search`) {
        O.set(n, {
          controller: r,
          timer: setTimeout(() => k({
            type: `file.timed-out`,
            attempt: n
          }), t.timeoutMs)
        }), Promise.try(() => e.searchContextFiles(t.query, r.signal)).then(e => k({
          type: `file.resolved`,
          attempt: n,
          items: e
        }), () => k({
          type: `file.failed`,
          attempt: n
        }));
        return;
      }
      O.set(n, {
        controller: r,
        timer: setTimeout(() => k({
          type: `session.timed-out`,
          attempt: n
        }), t.timeoutMs)
      });
      let i = () => k({
        type: `session.settled`,
        attempt: n
      });
      Promise.try(() => e.requestSessionSearch?.(t.word, r.signal)).then(i, i);
    };
  _(() => {
    if (x.popover.type !== `context`) return i(() => k(Ga));
    let t = x.popover.query;
    i(() => k({
      type: `context.changed`,
      query: t,
      hasSessions: !!e.requestSessionSearch
    }));
  }), s(() => k({
    type: `disposed`
  }));
  let j = b(() => x.popover.type === `context`),
    M = b(() => Ia(E())),
    N = Zt({
      items: t => {
        if (!j()) return [];
        let n = e.searchSessions?.(t) ?? [];
        if (/\s/.test(t)) return n;
        let r = e.context().filter(e => e.kind !== `file`),
          i = e.context().filter(e => e.kind === `file` && e.recent),
          a = new Set(i.map(e => e.id));
        return [...r, ...n, ...i, ...M().filter(e => !a.has(e.id))];
      },
      key: e => e.id,
      filterKeys: [`label`],
      skipFilter: e => e.kind === `session` || e.kind === `file` && !e.recent,
      groupBy: e => e.kind === `session` ? `session` : e.kind === `reference` ? `reference` : e.kind === `skill` ? `skill` : e.kind === `agent` ? `agent` : e.kind === `resource` ? `resource` : e.recent ? `recent` : `file`,
      sortGroupsBy: (e, t) => {
        let n = [`skill`, `agent`, `session`, `reference`, `resource`, `recent`, `file`];
        return n.indexOf(e.category) - n.indexOf(t.category);
      }
    }),
    P = Zt({
      items: () => e.commands(),
      key: e => e.id,
      filterKeys: [`trigger`, `title`]
    }),
    F = () => x.popover.type === `context` ? N : P,
    L = b(() => (e.history?.entries(S()) ?? []).map((e, t) => ({
      id: `history:${t}`,
      kind: `history`,
      label: e.prompt.map(e => `content` in e ? e.content : ``).join(``),
      description: e.prompt.flatMap(e => q(e) ? [e.filename] : []).join(`, `),
      history: e
    }))),
    R = e => x.popover.type === `context` && e.kind === `file` && !e.recent && La(E(), x.popover.query),
    z = () => B().flatMap(e => R(e) ? [] : [e.id]),
    B = () => {
      if (x.popover.type !== `history`) return F().flat();
      let e = x.popover.query.trim().toLowerCase();
      return L().filter(t => `${t.label} ${t.description}`.toLowerCase().includes(e));
    },
    V = n => {
      if (n.type === `history.preview`) {
        let e = L().find(e => e.id === n.id);
        e?.history && te(e.history, {
          focus: !1
        });
        return;
      }
      if (n.type === `history.apply`) {
        te(n.entry, {
          cursor: n.cursor
        });
        return;
      }
      if (n.type === `history.restore`) {
        te(n.draft.entry, {
          cursor: n.draft.cursor,
          focus: n.focus
        });
        return;
      }
      if (n.type === `draft.setMode`) {
        d.setMode(n.mode), n.mode === `shell` && e.view.shell?.onOpen(), n.mode === `normal` && e.view.shell?.onClose();
        return;
      }
      if (n.type === `draft.setText`) {
        d.setText(n.value);
        return;
      }
      if (n.type === `draft.addText`) {
        d.addText(n.value);
        return;
      }
      if (n.type === `draft.removeTextBefore`) {
        d.removeTextBefore(n.value);
        return;
      }
      if (n.type === `mention.add`) {
        n.item.mention && d.addMention(n.item.mention, n.range);
        return;
      }
      if (n.type === `popover.filter`) {
        (n.popover === `command` ? P : N).onInput(n.query);
        return;
      }
      if (n.type === `suggestion.select`) {
        let e = B().find(e => e.id === n.id);
        e && H({
          type: `popover.select`,
          item: e
        });
        return;
      }
      n.type === `focus.editor` && requestAnimationFrame(() => t?.focus());
    };
  function H(t) {
    return i(() => {
      if (t.type === `popover.active` && !z().includes(t.id)) return !1;
      t.type === `popover.close` && c();
      let n = p(),
        r = Xi(n, t, d.state),
        i = t.type === `popover.select` ? e.onSuggestionSelect?.(t.item) : void 0;
      return t.type === `popover.select` && (i || r.commands.forEach(V), i && t.item.kind === `command` && n.popover.type !== `command-menu` && d.setPrompt(d.state.prompt.filter(q), 0)), r.state !== n && m(r.state), t.type !== `popover.select` && r.commands.forEach(V), i?.(), r.handled;
    });
  }
  let U = (t, n) => {
    if (t.isComposing || t.keyCode === 229 && (t.key === `Escape` || t.key === `Enter` || t.key === `Tab`)) return !0;
    if (u(), S() === `normal` && (t.metaKey || t.ctrlKey) && !t.altKey && !t.shiftKey && t.key.toLowerCase() === `u`) return t.preventDefault(), T(), !0;
    let r = t.ctrlKey && !t.metaKey && !t.altKey && !t.shiftKey,
      i = qi(p()),
      a = (i || t.key === `Escape` || t.key === `Backspace` || r && t.key.toLowerCase() === `g`) && H({
        type: `key.down`,
        key: t.key,
        ctrl: r,
        composing: t.isComposing,
        ids: i ? z() : Ja,
        empty: t.key === `Backspace` && d.state.prompt.every(e => !(`content` in e) || e.content.length === 0)
      });
    if (a && t.preventDefault(), a && t.key !== `Enter` && t.key !== `Tab` && qi(p())) {
      let e = Ji(p()) ?? ``;
      requestAnimationFrame(() => document.querySelector(`[data-suggestion-id="${CSS.escape(e)}"]`)?.scrollIntoView({
        block: `nearest`
      }));
    }
    return a ? !0 : qi(p()) && (t.key === `PageUp` || t.key === `PageDown`) && !t.shiftKey && !t.altKey && !t.ctrlKey && !t.metaKey ? (t.preventDefault(), !0) : t.key === `Escape` && e.view.submit.queue?.editing() ? (t.preventDefault(), e.view.submit.queue.cancelEdit(), !0) : (e.view.submit.working?.() || e.view.submit.held?.()) && (t.ctrlKey && !t.metaKey && !t.altKey && !t.shiftKey && t.key.toLowerCase() === `g` || t.key === `Escape`) ? (t.preventDefault(), e.view.submit.onStop(), !0) : !t.altKey && !t.ctrlKey && !t.metaKey && (t.key === `ArrowUp` || t.key === `ArrowDown`) && (t.shiftKey ? t.key === `ArrowUp` && ie(n) : ae(t.key === `ArrowUp` ? `up` : `down`)) ? (t.preventDefault(), !0) : t.defaultPrevented;
  };
  _(() => {
    if (!qi(x)) return;
    let e = z();
    (x.popover.activeID ? x.popover.chosen && e.includes(x.popover.activeID) : e.length === 0) || H({
      type: `popover.results`,
      ids: e
    });
  }), _(() => {
    x.popover.type !== `context` || !/\s/.test(x.popover.query) || Ra(E(), x.popover.query, !!e.requestSessionSearch) || N.grouped.state === `ready` && N.flat().length === 0 && H({
      type: `popover.close`
    });
  });
  let ee = (e = d.state.cursor ?? ue(d.state.prompt)) => {
      c(), a = e, r = requestAnimationFrame(u);
    },
    te = (t, n) => {
      e.history?.restore?.(t.metadata);
      let r = n?.cursor ?? ue(t.prompt);
      d.setPrompt(K(t.prompt), r), n?.focus !== !1 && ee(r);
    },
    ne = () => ({
      entry: {
        prompt: K(d.state.prompt),
        metadata: e.history?.capture?.()
      },
      cursor: d.state.cursor
    }),
    re = e => {
      let t = window.getSelection();
      return !!t?.isCollapsed && e.contains(t.anchorNode);
    },
    ie = e => qi(p()) || !t || !L().length || !re(t) || d.state.prompt.some(e => `content` in e && e.content.length > 0) ? !1 : H({
      type: `history.open`,
      id: L()[0].id,
      saved: ne(),
      height: e
    }),
    ae = n => {
      if (qi(p()) || !e.history || !t || !re(t)) return !1;
      let r = d.state.prompt.map(e => `content` in e ? e.content : ``).join(``);
      return H({
        type: `history.step`,
        direction: n,
        text: r,
        cursor: Ta(t) ?? r.length,
        entries: e.history.entries(S()),
        capture: ne
      });
    };
  return {
    state: x,
    mode: S,
    view: e.view,
    suggestions: B,
    dispatch: H,
    onKeyDown: U,
    value() {
      return d.state.prompt.map(e => `content` in e ? e.content : ``).join(``);
    },
    parts() {
      return d.state.prompt;
    },
    contextItem(e) {
      return d.state.context.items.find(t => t.key === e);
    },
    comments() {
      return d.state.context.items.filter(he);
    },
    files() {
      return d.state.context.items.flatMap(e => e.type === `file` && !e.comment?.trim() ? [e] : []);
    },
    attachments() {
      return d.state.prompt.filter(q);
    },
    uploads() {
      return w?.pending() ?? [];
    },
    cancelUpload(e) {
      w?.cancel(e);
    },
    toggleContext(t) {
      H({
        type: `context.active`,
        id: t
      }), e.openContext?.(t);
    },
    quoteComment: f,
    focusQuotePrompt: () => ee(),
    commentQuote(t, n) {
      let r = d.state.context.items.find(e => e.key === t);
      r?.type === `quote` && e.onQuoteComment?.(r, n);
    },
    async searchPaths(t) {
      return (await e.searchContextFiles(t)).flatMap(e => e.path ? [e.path] : []);
    },
    removeContext(t) {
      let n = d.state.context.items.find(e => e.key === t);
      n && e.onContextRemove?.(n), d.removeContext(t), f.retain(d.state.context.items.map(e => e.key)), H(Ka), x.activeContextID === t && H({
        type: `context.active`,
        id: t
      });
    },
    openAttachment(t, n) {
      e.openAttachment?.(t, n);
    },
    previewAttachment(t) {
      return t.mime.startsWith(`image/`) ? t.type === `image` ? I(t.blob) : e.readImage?.(t.path) ?? Promise.resolve(void 0) : Promise.resolve(void 0);
    },
    removeAttachment(e) {
      d.removeAttachment(e), H(Ka);
    },
    canSubmit() {
      if (e.view.submit.available?.() === !1 || e.view.submit.canSubmit?.() === !1 || e.view.draftOnly || w?.pending().length) return !1;
      let t = d.state;
      return Ki(t) === `shell` ? t.prompt.some(e => `content` in e && !!e.content.trim()) : t.prompt.some(q) || t.context.items.some(he) ? !0 : t.prompt.some(e => `content` in e && !!e.content.trim());
    },
    setEditor(n) {
      t = n, e.onEditor?.(n);
    },
    restoreFocus: ee,
    onInput(t, n, r) {
      c(), n && d.setPrompt(n, r), !e.view.draftOnly && H({
        type: `input.changed`,
        value: t,
        persist: !n
      });
    },
    onCursor(e) {
      d.setCursor(e);
    },
    openCommands() {
      H({
        type: `commands.open`
      });
    },
    openContext() {
      H({
        type: `context.open`
      });
    },
    openShell() {
      H({
        type: `mode.shell`
      });
    },
    submit(t) {
      e.view.submit.available?.() !== !1 && (e.view.draftOnly || w?.pending().length || (e.view.submit.onSubmit(t), H({
        type: `popover.close`
      })));
    },
    stop() {
      e.view.submit.onStop();
    },
    addHistory(t, n) {
      e.history?.add(t, n);
    },
    resetHistory() {
      H(qa);
    },
    onPaste(t) {
      let n = t.clipboardData,
        r = n?.getData(`text/plain`);
      if (w && Xa(n, !!e.attachments?.readClipboardImage)) {
        w.handlePaste(t);
        return;
      }
      if (!r) return;
      t.preventDefault();
      let i = r.replace(/\r\n?/g, `
`),
        a = i.includes(`
`),
        o = a ? i.replaceAll(`&`, `&amp;`).replaceAll(`<`, `&lt;`).replaceAll(`>`, `&gt;`) : i;
      if (ke(document.execCommand) && document.execCommand(a ? `insertHTML` : `insertText`, !1, o)) return;
      let s = t.currentTarget,
        c = window.getSelection();
      if (!(s instanceof HTMLElement) || !c?.rangeCount || !s.contains(c.anchorNode)) return;
      let l = c.getRangeAt(0);
      l.deleteContents();
      let u = document.createTextNode(i);
      l.insertNode(u), l.setStartAfter(u), l.collapse(!0), c.removeAllRanges(), c.addRange(l), s.dispatchEvent(new InputEvent(`input`, {
        bubbles: !0,
        inputType: `insertFromPaste`,
        data: i
      }));
    },
    onDragEnter(e) {
      e.preventDefault();
    },
    onDragOver(e) {
      e.preventDefault();
    },
    clearDrag() {
      H({
        type: `drag.leave`
      });
    },
    onDrop(e) {
      if (e.preventDefault(), H({
        type: `drag.leave`
      }), w) {
        e.stopPropagation(), w.handleDrop(e);
        return;
      }
    },
    attach: T,
    setFileInput(e) {
      n = e;
    },
    addAttachments(e) {
      w && (w.addAttachments(e), ee());
    },
    setQuery(e) {
      H({
        type: `popover.query`,
        value: e
      });
    }
  };
}
function Xa(e, t) {
  return Array.from(e?.items ?? []).some(e => e.kind === `file`) ? !0 : !Array.from(e?.types ?? []).some(e => e.startsWith(`text/`)) && t;
}
function Za(e, t) {
  if (e.toLowerCase() === t.toLowerCase()) return 0;
  let n = t.toLowerCase().split(` `),
    r = e.toLowerCase().split(/\s+/).filter(Boolean),
    i = r.findIndex((e, t) => n.every((e, n) => r[t + n]?.startsWith(e)));
  if (!(i < 0)) return i === 0 ? 1 : 2;
}
var Qa = 100,
  $a = 200;
function eo(e) {
  let t = {
    start: e.start,
    end: e.end
  };
  return e.side && (t.side = e.side), e.endSide && (t.endSide = e.endSide), t;
}
function to(e) {
  return e.map(e => ({
    ...e,
    selection: eo(e.selection)
  }));
}
function no(e, t, n = []) {
  let r = t.map(e => `content` in e ? e.content : ``).join(``).trim(),
    i = t.some(q),
    a = n.some(e => !!e.comment.trim());
  if (!r && !i && !a) return e;
  let o = {
      prompt: K(t),
      comments: to(n)
    },
    s = e[0];
  return s && ao(s, o) ? e : [o, ...e].filter((e, t) => t < Qa || !e.prompt.some(q)).slice(0, $a);
}
function ro(e, t, n = []) {
  let r = {
      prompt: t,
      comments: n
    },
    i = e.filter(e => !ao(e, r));
  return i.length === e.length ? e : i;
}
function io(e, t) {
  return e.path === t.path && e.comment === t.comment && e.origin === t.origin && e.preview === t.preview && e.selection.start === t.selection.start && e.selection.end === t.selection.end && e.selection.side === t.selection.side && e.selection.endSide === t.selection.endSide;
}
function ao(e, t) {
  if (e.prompt.length !== t.prompt.length) return !1;
  for (let n = 0; n < e.prompt.length; n++) {
    let r = e.prompt[n],
      i = t.prompt[n];
    if (r.type !== i.type || r.type === `text` && r.content !== (i.type === `text` ? i.content : ``) || r.type === `session` && (i.type !== `session` || r.id !== i.id)) return !1;
    if (r.type === `file`) {
      if (r.path !== (i.type === `file` ? i.path : ``)) return !1;
      let e = r.selection,
        t = i.type === `file` ? i.selection : void 0;
      if (!(!e && !t || e && t && e.startLine === t.startLine && e.startChar === t.startChar && e.endLine === t.endLine && e.endChar === t.endChar)) return !1;
    }
    if (r.type === `agent` && r.name !== (i.type === `agent` ? i.name : ``) || r.type === `skill` && (i.type !== `skill` || r.id !== i.id || r.name !== i.name) || q(r) && r.id !== (q(i) ? i.id : ``)) return !1;
  }
  if (e.comments.length !== t.comments.length) return !1;
  for (let n = 0; n < e.comments.length; n++) {
    let r = e.comments[n],
      i = t.comments[n];
    if (!r || !i || !io(r, i)) return !1;
  }
  return !0;
}
function oo(e, t, n, r) {
  return {
    entries: t => t === `shell` ? n.entries : e.entries,
    add(i, a, o) {
      let s = a === `shell` ? n : e,
        c = a === `shell` ? r : t,
        l = no(s.entries, i, o);
      l !== s.entries && c(`entries`, l);
    },
    remove(i, a, o) {
      let s = a === `shell` ? n : e,
        c = a === `shell` ? r : t,
        l = ro(s.entries, i, o);
      l !== s.entries && c(`entries`, l);
    }
  };
}
function so() {
  let [e, t, n] = mt(ft.prompt(ft.global(`prompt-history`)), ge, {
      entries: []
    }),
    [r, i, a] = mt(ft.prompt(ft.global(`prompt-history-shell`)), ge, {
      entries: []
    }),
    o = oo(e, t, r, i);
  return {
    ...o,
    add(e, t, r) {
      let i = t === `shell` ? a : n;
      if (!(i instanceof Promise)) return o.add(e, t, r);
      let s = K(e),
        c = to(r);
      i.then(() => o.add(s, t, c));
    },
    remove(e, t, r) {
      let i = t === `shell` ? a : n;
      if (!(i instanceof Promise)) return o.remove(e, t, r);
      let s = K(e),
        c = to(r);
      i.then(() => o.remove(s, t, c));
    }
  };
}
var co = (e, t) => t.startsWith(`/`) || /^[A-Za-z]:[\\/]/.test(t) || /^[A-Za-z]:$/.test(t) || t.startsWith(`\\\\`) || t.startsWith(`//`) ? t : `${e.replace(/[\\/]+$/, ``)}/${t}`,
  lo = e => e ? `?start=${e.startLine}&end=${e.endLine}` : ``,
  uo = /(^|[\s([{"'])@(\S+)/g,
  fo = e => Array.from(e.matchAll(uo)).flatMap(e => {
    let t = (e[2] ?? ``).replace(/[.,!?;:)}\]"']+$/, ``);
    return !t || At(`@${t}`) ? [] : [t];
  });
function po(e) {
  return e.flatMap(e => e.comment ? fo(e.comment) : []);
}
var mo = e => e.type === `file`,
  ho = e => e.type === `agent`,
  go = e => e.type === `skill`,
  _o = e => e.type === `path`;
function vo(e, t) {
  let n = {
    type: `note`,
    origin: e.origin,
    label: e.label,
    icon: e.icon,
    subject: e.subject,
    comment: t
  };
  return e.title !== void 0 && (n.title = e.title), e.subtitle !== void 0 && (n.subtitle = e.subtitle), e.href && (n.href = e.href), e.live && (n.live = {
    ...e.live
  }), n;
}
function yo(e) {
  let t = {
      type: `quote`,
      text: e.text
    },
    n = e.comment?.trim();
  return n && (t.comment = n), e.source && (t.source = {
    ...e.source
  }), t;
}
function bo(e) {
  let t = Se(e.prompt),
    n = e.prompt.some(e => e.type === `session`) ? t.map(e => `content` in e ? e.content : ``).join(``) : e.text,
    r = t.filter(go).map(e => ({
      id: e.id,
      name: e.name,
      mention: {
        start: e.start,
        end: e.end,
        text: e.content
      }
    })),
    i = t.filter(mo).map(t => {
      let n = co(e.sessionDirectory, t.path);
      return {
        uri: t.url ?? `file://${St(n)}${lo(t.selection)}`,
        mime: t.mime ?? `text/plain`,
        name: t.filename ?? yt(t.path),
        description: t.description,
        mention: {
          start: t.start,
          end: t.end,
          text: t.content
        }
      };
    }),
    a = t.filter(ho).map(e => ({
      name: e.name,
      mention: {
        start: e.start,
        end: e.end,
        text: e.content
      }
    })),
    o = new Set(i.map(e => e.uri)),
    s = [],
    c = t => fo(t).flatMap(t => {
      if (e.existingMentions && !e.existingMentions.has(t)) return [];
      let n = `file://${St(co(e.sessionDirectory, t))}`;
      return o.has(n) ? [] : (o.add(n), [{
        uri: n,
        mime: `text/plain`,
        name: yt(t)
      }]);
    }),
    l = e.context.flatMap(t => {
      if (t.type === `note`) {
        let e = t.comment.trim();
        return s.push(vo(t, e)), c(e);
      }
      if (t.type === `quote`) {
        let e = yo(t);
        return s.push(e), e.comment ? c(e.comment) : [];
      }
      let n = co(e.sessionDirectory, t.path),
        r = `file://${St(n)}${lo(t.selection)}`,
        i = t.comment?.trim();
      if (!i && o.has(r)) return [];
      o.add(r);
      let a = {
        uri: r,
        mime: `text/plain`,
        name: t.name ?? yt(t.path),
        description: t.description
      };
      return i ? (s.push({
        path: t.path,
        selection: t.selection,
        comment: i,
        preview: t.preview,
        origin: t.commentOrigin
      }), [a, ...c(i)]) : [a];
    }),
    u = e.images.map(e => ({
      uri: e.dataUrl,
      mime: e.mime,
      name: e.sourcePath ?? e.filename
    })),
    d = e.prompt.filter(_o).map(e => ({
      name: e.filename,
      mime: e.mime,
      path: e.path
    }));
  return {
    text: [...(n.trim() ? [n] : []), ...d.map(On), ...s.map(e => e.type === `note` ? Dn(e) : e.type === `quote` ? En(e) : kn(e))].join(`
`),
    displayText: n,
    files: [...i, ...l, ...u],
    agents: a,
    skills: r,
    comments: s,
    attachments: d
  };
}
function xo(e) {
  if (!e.startsWith(`/`)) return;
  let t = e.search(/\s/);
  return {
    name: e.slice(1, t === -1 ? void 0 : t),
    input: t === -1 ? `` : e.slice(t).trim()
  };
}
function So(e, t) {
  let n = xo(t);
  if (!n) return;
  let r = e.find(e => e.type === `builtin` && e.arguments && e.trigger === n.name);
  if (r) return {
    id: r.id,
    input: n.input
  };
}
function Co(e) {
  let t = bo({
      prompt: e.prompt,
      context: [...e.context],
      images: e.prompt.flatMap(e => e.type === `image` ? [{
        type: e.type,
        id: e.id,
        filename: e.filename,
        sourcePath: e.sourcePath,
        mime: e.mime,
        dataUrl: e.blob.id
      }] : []),
      text: e.prompt.map(e => `content` in e ? e.content : ``).join(``),
      sessionDirectory: ``
    }),
    n = JSON.stringify([e.mode, e.delivery, e.selection.agent, e.selection.model.providerID, e.selection.model.modelID, e.selection.variant ?? null, t]);
  return `${n.length}:${vt(n)}`;
}
function wo(e, t, n) {
  return e && e.fingerprint === Co(t) ? e.id : n;
}
function To() {
  return {
    type: `idle`,
    attempt: 0
  };
}
function Eo(e, t) {
  if (t.type === `submit`) return ko(e, t.snapshot, t.done);
  if (t.type === `quote`) return No(e, t.snapshot, t.done);
  if (t.type === `stop`) return e.type === `held` ? Mo(e, []) : {
    state: e,
    effects: [{
      type: `interrupt`
    }]
  };
  if (t.type === `unmounted`) return e.type === `held` ? Mo(e, []) : Ro(e);
  if (t.type === `hold.changed`) return Io(e, `held`, t.attempt) && !e.shown ? Lo(e, !1, []) : Ro(e);
  if (t.type === `hold.cleared`) return !Io(e, `held`, t.attempt) || !e.shown ? Ro(e) : {
    state: {
      ...e,
      shown: {
        ...e.shown,
        cleared: t.cleared
      }
    },
    effects: []
  };
  if (t.type === `hold.loaded`) return Io(e, `held`, t.attempt) ? e.shown ? t.selection ? Ao(e.attempt, {
    ...e.snapshot,
    selection: t.selection,
    commands: t.commands,
    loading: !1
  }, t.selection, e.done, e.shown.cleared) : Mo(e, [{
    type: `notify.missing-selection`
  }]) : {
    state: {
      type: `idle`,
      attempt: e.attempt
    },
    effects: [{
      type: `submit.retry`,
      alternate: e.snapshot.alternate,
      first: e.snapshot.first,
      reviewedText: e.snapshot.reviewed ? e.snapshot.text : undefined,
      done: e.done
    }]
  } : Ro(e);
  if (t.type === `run.settled`) return Io(e, `running`, t.attempt) ? Lo(e, t.sent, []) : Ro(e);
  if (t.type === `session.started`) {
    if (!Io(e, `preparing`, t.attempt)) return Ro(e);
    let n = {
      ...e.value,
      images: t.images
    };
    return {
      state: {
        ...e,
        type: `handing-off`,
        value: n,
        session: t.session
      },
      effects: [...(e.cleared ? [] : [{
        type: `history.record`,
        prompt: n.prompt,
        mode: n.mode
      }]), {
        type: `handoff`,
        attempt: e.attempt,
        session: t.session,
        value: n,
        sendFirst: e.kind.type === `prompt`,
        ready: t.ready,
        complete: t.complete
      }]
    };
  }
  return t.type === `session.retargeted` ? !Io(e, `preparing`, t.attempt) && !Io(e, `handing-off`, t.attempt) ? Ro(e) : {
    state: {
      ...e,
      draft: {
        ...e.draft,
        target: t.target,
        preserveDraft: t.preserveDraft
      }
    },
    effects: [{
      type: `draft.retarget`,
      target: t.target,
      context: e.draft.context,
      sources: e.draft.sources
    }]
  } : t.type === `submit.aborted` ? !Io(e, `preparing`, t.attempt) && !Io(e, `handing-off`, t.attempt) ? Ro(e) : Lo(e, !1, []) : Io(e, `handing-off`, t.attempt) ? Lo(e, !0, [{
    type: `composer.clear`,
    draft: e.draft,
    value: e.value,
    kind: e.kind,
    comments: e.comments,
    session: e.session,
    prompt: t.prompt,
    cleared: e.cleared
  }]) : Ro(e);
}
function Do(e) {
  return {
    held: e.type === `held`,
    busy: e.type === `held` || e.type === `preparing` || e.type === `handing-off`,
    canSubmit: e.type === `idle`
  };
}
function Oo(e, t) {
  if (Io(e, `preparing`, t) || Io(e, `handing-off`, t)) return e.draft.target;
}
function ko(e, t, n) {
  if (e.type !== `idle`) return {
    state: e,
    effects: [{
      type: `done`,
      done: n,
      sent: !1
    }]
  };
  let r = e.attempt + 1;
  if (t.mode === `normal` && t.clientCommand) return {
    state: {
      type: `running`,
      attempt: r,
      done: n
    },
    effects: [{
      type: `command.run`,
      attempt: r,
      prompt: t.draft.prompt,
      run: t.clientCommand
    }]
  };
  if (Po(t)) return {
    state: e,
    effects: [{
      type: `done`,
      done: n,
      sent: !1
    }]
  };
  if (!t.selection) {
    if (t.loading) {
      let e = t.session && jo(t) ? t.session : void 0;
      return {
        state: {
          type: `held`,
          attempt: r,
          snapshot: t,
          shown: e && {
            session: e,
            cleared: void 0
          },
          done: n
        },
        effects: e ? [{
          type: `hold.show`,
          attempt: r,
          session: e,
          snapshot: t
        }] : []
      };
    }
    return {
      state: e,
      effects: [{
        type: `notify.missing-selection`
      }, {
        type: `done`,
        done: n,
        sent: !1
      }]
    };
  }
  return t.mode === `shell` && t.delivery === `queue` ? {
    state: e,
    effects: [{
      type: `notify.unqueueable`
    }, {
      type: `done`,
      done: n,
      sent: !1
    }]
  } : Ao(r, t, t.selection, n, void 0);
}
function Ao(e, t, n, r, i) {
  let a = t.mode === `normal` ? Fo(t.commands, t.text) : void 0,
    o = t.mode === `shell` ? {
      type: `shell`
    } : a ? {
      type: `command`,
      command: a
    } : {
      type: `prompt`
    },
    s = {
      mode: t.mode,
      prompt: t.draft.prompt,
      context: t.draft.context,
      text: t.text,
      reviewed: t.reviewed,
      images: t.draft.prompt.filter(e => e.type === `image`),
      selection: n,
      delivery: t.delivery,
      first: t.first
    },
    c = {
      ...s,
      id: o.type === `prompt` ? wo(t.retry, s, t.id) : t.id
    };
  return {
    state: {
      type: `preparing`,
      attempt: e,
      draft: t.draft,
      value: c,
      kind: o,
      comments: t.comments,
      cleared: i,
      done: r
    },
    effects: [{
      type: `session.start`,
      attempt: e,
      target: t.draft.target,
      value: c
    }]
  };
}
function jo(e) {
  return e.mode === `normal` && e.delivery === `steer` && !xo(e.text);
}
function Mo(e, t) {
  return e.shown ? Lo(e, !1, [...t, {
    type: `hold.cancel`,
    session: e.shown.session,
    snapshot: e.snapshot,
    cleared: e.shown.cleared
  }]) : Lo(e, !1, t);
}
function No(e, t, n) {
  if (e.type !== `idle` || !t.quote) return {
    state: e,
    effects: [{
      type: `done`,
      done: n,
      sent: !1
    }]
  };
  if (!t.selection) return {
    state: e,
    effects: [{
      type: `notify.missing-selection`
    }, {
      type: `done`,
      done: n,
      sent: !1
    }]
  };
  let r = e.attempt + 1;
  return {
    state: {
      type: `running`,
      attempt: r,
      done: n
    },
    effects: [{
      type: `quote.send`,
      attempt: r,
      key: t.key,
      quote: t.quote,
      comment: t.comment,
      session: t.session,
      value: {
        id: t.id,
        mode: `normal`,
        prompt: [],
        context: [{
          ...t.quote,
          comment: t.comment,
          source: t.quote.source ? {
            ...t.quote.source
          } : void 0
        }],
        text: ``,
        images: [],
        selection: t.selection,
        delivery: t.delivery
      }
    }]
  };
}
function Po(e) {
  return e.text.trim() ? !1 : e.mode === `shell` || !e.draft.prompt.some(q) && !e.draft.context.some(he);
}
function Fo(e, t) {
  let n = xo(t);
  if (!(!n || !e?.some(e => e.name === n.name))) return {
    command: n.name,
    arguments: n.input
  };
}
function Io(e, t, n) {
  return e.type === t && e.attempt === n;
}
function Lo(e, t, n) {
  return {
    state: {
      type: `idle`,
      attempt: e.attempt
    },
    effects: [...n, {
      type: `done`,
      done: e.done,
      sent: t
    }]
  };
}
function Ro(e) {
  return {
    state: e,
    effects: []
  };
}
var zo = Object.freeze({
    type: `server`
  }),
  Bo = Object.freeze([]);
function Vo(e, t) {
  return t.type === `dispatched` ? t.working ? e.type === `server` ? {
    state: e,
    effects: Bo
  } : {
    state: {
      type: `optimistic`,
      latest: t.id
    },
    effects: Bo
  } : {
    state: {
      type: `optimistic`,
      latest: t.id
    },
    effects: [{
      type: `status.set`,
      status: `running`
    }]
  } : e.type === `server` ? {
    state: e,
    effects: Bo
  } : t.type === `admitted` ? {
    state: zo,
    effects: Bo
  } : t.id === e.latest ? {
    state: zo,
    effects: [{
      type: `status.set`,
      status: `idle`
    }]
  } : {
    state: e,
    effects: Bo
  };
}
var Ho = new Map(),
  Uo = new Map();
function Wo(e) {
  let [t, n] = l(To()),
    r = e => {
      let r = Eo(t(), e);
      n(r.state), r.effects.forEach(a);
    },
    a = n => {
      if (n.type === `done`) return n.done(n.sent);
      if (n.type === `notify.missing-selection`) return e.notify.missingSelection();
      if (n.type === `notify.unqueueable`) return e.notify.unqueueable();
      if (n.type === `interrupt`) {
        e.adapter.kind === `active-session` && e.adapter.interrupt();
        return;
      }
      if (n.type === `submit.retry`) return r({
        type: `submit`,
        snapshot: Go(e, n.alternate, n.first, n.reviewedText),
        done: n.done
      });
      if (n.type === `hold.show`) return e.adapter.beforeSubmit?.(), n.session.handoff.hold({
        message: es({
          id: n.snapshot.id,
          prompt: n.snapshot.draft.prompt,
          context: n.snapshot.draft.context,
          images: n.snapshot.draft.prompt.filter(e => e.type === `image`)
        })
      }), e.addToHistory(n.snapshot.draft.prompt, n.snapshot.mode), e.resetHistory(), r({
        type: `hold.cleared`,
        attempt: n.attempt,
        cleared: Yo(e, n.snapshot.draft, `prompt`).cleared
      });
      if (n.type === `hold.cancel`) {
        if (n.session.handoff.clear(n.snapshot.id), !n.cleared) return;
        as(e, {
          draft: n.snapshot.draft,
          mode: n.snapshot.mode,
          comments: n.snapshot.comments
        }, Xo(n.snapshot.draft, n.cleared));
        return;
      }
      if (n.type === `command.run`) {
        e.adapter.beforeSubmit?.(), Ko(e, n.prompt, n.run).then(() => r({
          type: `run.settled`,
          attempt: n.attempt,
          sent: !0
        }), t => {
          e.notify.failed(`command`, t), r({
            type: `run.settled`,
            attempt: n.attempt,
            sent: !1
          });
        });
        return;
      }
      if (n.type === `quote.send`) {
        e.adapter.beforeSubmit?.();
        let t = e.adapter.state;
        ns(e, n.session, n.value).settled(() => (t.context.updateComment(n.quote.commentID, {
          comment: n.comment
        }), !0)).then(i => {
          i && (t.context.remove(n.key), t.quoteComment.key() === n.key && t.quoteComment.set(), e.adapter.submitted()), r({
            type: `run.settled`,
            attempt: n.attempt,
            sent: i
          });
        });
        return;
      }
      if (n.type === `session.start`) {
        e.adapter.beforeSubmit?.(), qo(e, n.value, {
          target: () => Oo(t(), n.attempt) ?? n.target,
          retarget: (e, t) => r({
            type: `session.retargeted`,
            attempt: n.attempt,
            target: e,
            preserveDraft: t?.preserveDraft ?? !1
          })
        }).then(e => r(e ? {
          type: `session.started`,
          attempt: n.attempt,
          images: e.images,
          session: e.session,
          ready: e.cleanupReady,
          complete: e.complete
        } : {
          type: `submit.aborted`,
          attempt: n.attempt
        }), e => {
          throw r({
            type: `submit.aborted`,
            attempt: n.attempt
          }), e;
        });
        return;
      }
      if (n.type === `draft.retarget`) {
        n.context.forEach(e => n.target.context.add(e)), n.sources.forEach(e => n.target.quoteSource.add(e.key, e.source));
        return;
      }
      if (n.type === `history.record`) {
        e.addToHistory(n.prompt, n.mode), e.resetHistory();
        return;
      }
      if (n.type === `handoff`) {
        let t = n.sendFirst ? ns(e, n.session, n.value) : void 0;
        n.ready.then(() => n.complete?.()).then(() => r({
          type: `handoff.ready`,
          attempt: n.attempt,
          prompt: t
        }), e => {
          throw r({
            type: `submit.aborted`,
            attempt: n.attempt
          }), e;
        });
        return;
      }
      Jo(e, n);
    };
  return _(() => {
    let n = t();
    if (n.type === `held`) {
      if (!n.shown && JSON.stringify(e.adapter.state.current()) !== n.snapshot.serialized) return i(() => r({
        type: `hold.changed`,
        attempt: n.attempt
      }));
      e.adapter.controls().model.loading || i(() => r({
        type: `hold.loaded`,
        attempt: n.attempt,
        selection: ts(e),
        commands: e.commands()
      }));
    }
  }), s(() => r({
    type: `unmounted`
  })), {
    state: t,
    submit(t, n) {
      return t.preventDefault(), new Promise(t => r({
        type: `submit`,
        snapshot: Go(e, n?.alternate ?? !1, n?.first, n?.reviewedText),
        done: () => t()
      }));
    },
    submitQuote(t, n) {
      let i = e.adapter;
      if (i.kind !== `active-session`) return Promise.resolve(!1);
      let a = i.state.context.items().find(e => e.key === t);
      return new Promise(o => r({
        type: `quote`,
        snapshot: {
          key: t,
          quote: a?.type === `quote` ? a : void 0,
          comment: n,
          selection: ts(e),
          delivery: e.delivery?.(!0) ?? `steer`,
          id: Ht.create(),
          session: i.session()
        },
        done: o
      }));
    },
    stop() {
      return r({
        type: `stop`
      }), Promise.resolve();
    }
  };
}
function Go(e, t, n = !1, reviewedText) {
  let r = e.adapter.state,
    i = K(r.current()),
    a = $o(i),
    o = e.mode(),
    s = n && o === `normal` && e.adapter.kind === `active-session` && e.adapter.working(),
    c = r.context.items().map(e => e.type === `note` ? {
      ...e,
      live: e.live ? {
        ...e.live
      } : void 0
    } : e.type === `quote` ? {
      ...e,
      source: e.source ? {
        ...e.source
      } : void 0
    } : {
      ...e,
      selection: e.selection ? {
        ...e.selection
      } : void 0
    });
  return {
    draft: {
      initial: r,
      target: r,
      preserveDraft: !1,
      prompt: i,
      context: c,
      sources: c.flatMap(e => {
        let t = r.quoteSource.state.sources[e.key];
        return t ? [{
          key: e.key,
          source: t
        }] : [];
      })
    },
    serialized: JSON.stringify(r.current()),
    text: a,
    reviewed: o === `normal` && reviewedText === a,
    mode: o,
    alternate: t,
    delivery: s ? `queue` : e.delivery?.(t) ?? `steer`,
    first: s,
    selection: ts(e),
    loading: e.adapter.controls().model.loading,
    retry: r.retry.current(),
    id: Ht.create(),
    commands: e.commands(),
    clientCommand: o === `normal` ? e.clientCommand?.(a) : void 0,
    comments: e.comments.capture(),
    session: e.adapter.kind === `active-session` ? e.adapter.session() : void 0
  };
}
async function Ko(e, t, n) {
  let r = ts(e);
  e.adapter.kind === `active-session` && r && (e.delivery?.(!1) ?? `steer`) === `steer` && (await cs(e.adapter.session(), r, e.adapter.controls().model.selection.trackSessionCommit)), Zo(e, t), await n();
}
async function qo(e, t, n) {
  let r = await Promise.all(t.images.map(async e => ({
    ...e,
    blob: {
      ...e.blob,
      url: (await I(e.blob).catch(() => void 0)) ?? e.blob.url
    }
  })));
  if (e.adapter.kind === `active-session`) return {
    images: r,
    session: e.adapter.session(),
    cleanupReady: Promise.resolve(),
    complete: void 0
  };
  let i = await e.adapter.start(t.selection, n, es({
    ...t,
    images: r
  }));
  return i && {
    ...i,
    images: r
  };
}
function Jo(e, t) {
  let n = t.cleared,
    r = n ? void 0 : Yo(e, t.draft, t.kind.type),
    i = () => {
      let i = r ?? (n && Xo(t.draft, n));
      return !!i && is(e, t, i);
    };
  if (t.prompt) return void t.prompt.settled(i);
  if (t.kind.type === `shell`) return void os(t.session, t.value).catch(n => fs(e, t.session, `shell`, n, i));
  t.kind.type === `command` && ss(t.session, t.value, t.kind.command, e.adapter.controls().model.selection.trackSessionCommit).catch(n => fs(e, t.session, `command`, n, i, t.value.id));
}
function Yo(e, t, n) {
  let r = t.target;
  e.adapter.submitted(), n === `prompt` && (t.context.forEach(e => r.context.remove(e.key)), e.comments.clear()), t.initial !== r && t.initial.reset();
  let i = t.initial !== r && t.preserveDraft && r.current().some(e => q(e) || e.content.length > 0) ? K(r.current()) : void 0;
  i || r.reset();
  let a = r.current();
  return r.retry.clear(), r.mode.set(`normal`), e.closePopover(), window.matchMedia(`(max-width: 767px)`).matches && e.editor()?.blur(), {
    cleared: a,
    following: i,
    edited: !!i
  };
}
function Xo(e, t) {
  let n = e.target.current(),
    r = n !== t;
  return {
    cleared: n,
    following: r && n.some(e => q(e) || e.content.length > 0) ? K(n) : void 0,
    edited: r
  };
}
function Zo(e, t) {
  e.adapter.state.set([{
    type: `text`,
    content: ``,
    start: 0,
    end: 0
  }, ...t.filter(q)], 0), e.adapter.state.mode.set(`normal`), e.closePopover();
}
function Qo(e) {
  let t = {
    ...e.model
  };
  return e.variant && (t.variant = e.variant), t;
}
function $o(e) {
  return e.map(e => `content` in e ? e.content : ``).join(``);
}
function es(e) {
  let t = $o(Se(e.prompt));
  return {
    id: e.id,
    type: `user`,
    text: t,
    files: e.images.map(e => ({
      data: ``,
      mime: e.mime,
      source: {
        type: `uri`,
        uri: e.blob.url
      },
      name: e.sourcePath ?? e.filename
    })),
    metadata: {
      displayText: t,
      attachments: e.prompt.flatMap(e => e.type === `path` ? [{
        name: e.filename,
        mime: e.mime,
        path: e.path
      }] : []),
      comments: e.context.flatMap(e => {
        if (e.type === `quote`) return [yo(e)];
        if (e.type === `note`) return [vo(e, e.comment.trim())];
        let t = e.comment?.trim();
        return t ? [{
          path: e.path,
          comment: t,
          selection: e.selection && {
            ...e.selection
          },
          preview: e.preview,
          origin: e.commentOrigin
        }] : [];
      }),
      ...(e.selection && {
        agent: e.selection.agent,
        model: Qo(e.selection)
      })
    },
    time: {
      created: Date.now()
    }
  };
}
function ts(e) {
  let t = e.adapter.controls(),
    n = t.model.selection.current(),
    r = t.agents.current;
  if (!(!n || !r)) return {
    agent: r,
    model: {
      modelID: n.id,
      providerID: n.provider.id
    },
    variant: t.model.selection.variant.current()
  };
}
function ns(e, t, n) {
  n.delivery === `steer` && t.handoff.set({
    message: es(n),
    selection: {
      agent: n.selection.agent,
      model: {
        id: n.selection.model.modelID,
        providerID: n.selection.model.providerID,
        variant: n.selection.variant
      }
    }
  });
  let r = e.adapter.working(),
    i = n.delivery === `steer` && r ? t.background?.() : void 0;
  rs(t, {
    type: `dispatched`,
    id: n.id,
    working: r
  });
  let a = ls(t, n, e.adapter.controls().model.selection.trackSessionCommit).then(() => ({
    ok: !0
  }), e => ({
    ok: !1,
    error: e
  }));
  return a.then(e => {
    let r = e.ok || t.admitted(n.id);
    if (rs(t, r ? {
      type: `admitted`
    } : {
      type: `failed`,
      id: n.id
    }), n.delivery === `steer`) {
      if (r) return t.handoff.settle(n.id);
      t.handoff.clear(n.id);
    }
  }), {
    settled: r => a.then(a => a.ok || fs(e, t, `prompt`, a.error, r, n.id) ? (n.first && e.queueFirst?.(n.id), i?.move(), !0) : !1)
  };
}
function rs(e, t) {
  let n = Vo(Uo.get(e.id) ?? zo, t);
  n.state.type === `server` && Uo.delete(e.id), n.state.type === `optimistic` && Uo.set(e.id, n.state), n.effects.forEach(t => e.data.session.setStatus(e.id, t.status));
}
function is(e, t, n) {
  let r = t.value;
  return as(e, {
    ...t,
    mode: r.mode
  }, n) ? (t.kind.type === `prompt` && !n.following && t.draft.target.retry.set({
    id: r.id,
    fingerprint: Co(r)
  }), !0) : !1;
}
function as(e, t, n) {
  let r = t.draft.target,
    i = n.following;
  if (r.current() !== n.cleared) return !1;
  let a = n.edited ? e.comments.capture() : [],
    o = i ? le(t.draft.prompt, i) : t.draft.prompt;
  e.removeFromHistory(t.draft.prompt, t.mode, t.comments), r.set(o, ue(o)), r.mode.set(t.mode);
  let s = new Set(t.draft.context.map(e => e.key));
  return r.context.replace([...t.draft.context.map(e => e.type === `quote` ? {
    type: `quote`,
    text: e.text,
    comment: e.comment,
    source: e.source ? {
      ...e.source
    } : void 0,
    commentID: e.commentID
  } : e.type === `note` ? {
    type: `note`,
    origin: e.origin,
    label: e.label,
    title: e.title,
    subtitle: e.subtitle,
    icon: e.icon,
    subject: e.subject,
    href: e.href,
    live: e.live,
    comment: e.comment,
    commentID: e.commentID
  } : {
    type: `file`,
    path: e.path,
    selection: e.selection,
    comment: e.comment,
    commentID: e.commentID,
    commentOrigin: e.commentOrigin,
    preview: e.preview,
    name: e.name,
    description: e.description
  }), ...r.context.items().filter(e => (n.edited || !he(e)) && !s.has(e.key))]), t.draft.sources.forEach(e => r.quoteSource.add(e.key, e.source)), r !== e.adapter.state || (e.comments.restore([...t.comments, ...a.filter(e => !t.comments.some(t => t.id === e.id))]), e.closePopover(), requestAnimationFrame(() => {
    let n = e.editor();
    n && (n.focus(), Da(n, ue(t.draft.prompt)), e.queueScroll());
  }), !0);
}
async function os(e, t) {
  await e.api.shell({
    sessionID: e.id,
    id: t.id,
    command: t.text
  });
}
async function ss(e, t, n, r) {
  let i = await us(e, t);
  t.delivery === `steer` && (await cs(e, t.selection, r)), await e.api.command({
    sessionID: e.id,
    name: n.command,
    text: n.arguments,
    files: i.files.map(e => ({
      uri: e.uri,
      name: e.name,
      description: e.description,
      mention: e.mention
    })),
    agents: i.agents,
    skills: i.skills,
    delivery: t.delivery
  }), e.data.session.acceptSend(e.id);
}
async function cs(e, t, n, r) {
  let i = n?.(e.id, t);
  try {
    let n = e.current();
    n?.agent !== t.agent && (await e.api.switchAgent({
      sessionID: e.id,
      agent: t.agent
    })), await r?.();
    let i = `${t.model.providerID}/${t.model.modelID}/${t.variant ?? ``}`,
      a = n?.model && `${n.model.providerID}/${n.model.id}/${n.model.variant ?? ``}`;
    if (n?.agent === t.agent && !n.revert && a === i && (Ho.get(e.id) ?? i) === i) return;
    await e.api.switchModel({
      sessionID: e.id,
      model: {
        id: t.model.modelID,
        providerID: t.model.providerID,
        variant: t.variant
      }
    }), Ho.set(e.id, i);
  } catch (e) {
    throw i?.(), e;
  }
}
async function ls(e, t, n) {
  let r = await us(e, t),
    i = async () => {
      e.current()?.revert && (await e.api.revert.commit({
        sessionID: e.id
      }));
    },
    a = () => t.delivery === `steer` ? cs(e, t.selection, n, i) : i(),
    o = !!e.current()?.revert;
  o && (await a());
  let s,
    c = {
      id: t.id,
      sessionID: e.id,
      delivery: t.delivery,
      text: r.text,
      files: r.files.map(e => ({
        uri: e.uri,
        name: e.name,
        description: e.description,
        mention: e.mention
      })),
      agents: r.agents,
      skills: r.skills,
      metadata: {
        displayText: r.displayText,
        ...(t.reviewed && { promptEnhancerReviewed: true }),
        comments: r.comments,
        attachments: r.attachments,
        agent: t.selection.agent,
        model: Qo(t.selection)
      },
      prepare: o ? void 0 : () => s ??= a()
    };
  // A lost acknowledgement is not permission to replay a confirmed prompt.
  // Let the existing admission check restore the draft for an explicit retry.
  await e.data.session.prompt(c).catch(error => {
    if (t.reviewed) throw error;
    return e.data.session.prompt(c);
  });
  e.data.session.acceptSend(e.id);
}
async function us(e, t) {
  let n = await Promise.all(t.images.map(async e => ({
      ...e,
      dataUrl: await R(e.blob, e.mime)
    }))),
    r = po(t.context);
  return bo({
    prompt: t.prompt,
    context: t.context,
    images: n,
    text: t.text,
    sessionDirectory: e.directory,
    existingMentions: r.length > 0 ? await ds(e, r) : void 0
  });
}
async function ds(e, t) {
  let n = new Set();
  return await Promise.all([...new Set(t)].map(async t => {
    let r = t.replace(/[\\/]+$/, ``),
      i = /[\\/]/.test(r) ? bt(r) : void 0;
    (await e.file.list({
      path: i,
      location: {
        directory: e.directory
      }
    }).then(e => e.data.some(e => yt(e.path) === yt(r))).catch(() => !1)) && n.add(t);
  })), n;
}
function fs(e, t, n, r, i, a) {
  return a && t.admitted(a) ? !0 : (i(), e.notify.failed(n, r), !1);
}
function ps(e) {
  let t = ye(),
    n = re(),
    r = ln();
  return () => ({
    input: e().model.selection.current()?.capabilities.input ?? {
      image: !1,
      pdf: !1
    },
    local: t.isLocal,
    upload: async (e, t, i) => {
      let a = await n.api.server.info({
          signal: i
        }),
        o = new URL(`/api/experimental/fs/write`, n.http.url);
      return o.searchParams.set(`location[directory]`, r().directory), o.searchParams.set(`path`, `${a.paths.tmp}/uploads/${Ke()}/${e.name}`), ms(o, e, n.http.password, t, i);
    }
  });
}
function ms(e, t, n, r, i) {
  return new Promise((a, o) => {
    if (i.aborted) return o(new DOMException(`Upload aborted`, `AbortError`));
    let s = new XMLHttpRequest();
    s.open(`POST`, e), s.responseType = `json`, s.setRequestHeader(`content-type`, `application/octet-stream`), n && s.setRequestHeader(`authorization`, `Basic ${Ot({
      password: n
    })}`), s.upload.addEventListener(`progress`, e => r(e.loaded)), s.addEventListener(`load`, () => {
      if (s.status !== 200) return o(Error(`Upload failed with status ${s.status}`));
      a(s.response.data.path);
    }), s.addEventListener(`error`, () => o(Error(`Upload failed`))), s.addEventListener(`abort`, () => o(new DOMException(`Upload aborted`, `AbortError`))), i.addEventListener(`abort`, () => s.abort(), {
      once: !0
    }), s.send(t);
  });
}
var hs = {
  shell: `prompt.toast.shellSendFailed.title`,
  command: `prompt.toast.commandSendFailed.title`,
  prompt: `prompt.toast.promptSendFailed.title`
};
function gs(e, t) {
  let n = ln(),
    r = me(),
    i = ye(),
    a = () => i.conn.type !== `plugin` || !i.conn.managed || i.ctx.sdk.connection.status() === `connected`,
    c = Sn(),
    u = ne().links,
    d = nt(),
    f = $n(),
    p = Ge(),
    h = $e(),
    g = ut(),
    v = it(),
    y = re(),
    x = ve(),
    S = e.state;
  const localActions = createLocalComposerActions(S, __ch_notify, t?.queue);
  _(o(() => S.context.items(), e => S.quoteSource.retain(e.map(e => e.key))));
  let C,
    w = new Map(),
    T = new AbortController();
  s(() => {
    kt(T), w.forEach(e => void e.then(e => e && URL.revokeObjectURL(e)));
  });
  let E = () => S.mode.current(),
    D = so(),
    O = b(() => {
      let e = d.files.opened(),
        t = d.files.active();
      return t ? [t, ...e.filter(e => e !== t)] : e;
    }),
    k = b(() => S.current().filter(q)),
    A = b(() => E() === `shell` ? 0 : S.context.items().filter(he).length),
    j = b(() => S.current().map(e => `content` in e ? e.content : ``).join(``).trim().length === 0 && k().length === 0 && A() === 0),
    M = b(() => e.working() && j()),
    N = () => E() === `shell` ? g.t(`prompt.placeholder.shell`, {
      example: `git status`
    }) : e.working() || (t?.queue?.count() ?? 0) > 0 ? g.t(`ui.promptInput.placeholder.followUp`, {
      slash: `/`,
      at: `@`
    }) : g.t(`ui.promptInput.placeholder.normal`, {
      slash: `/`,
      at: `@`
    }),
    P = () => {
      let e = new Map(f.all().map(e => [`${e.file}\n${e.id}`, e]));
      return S.context.items().flatMap(t => {
        let n = t.comment?.trim();
        if (!n || t.type !== `file`) return [];
        let r = (t.commentID ? e.get(`${t.path}\n${t.commentID}`)?.selection : void 0) ?? (t.selection ? {
          start: t.selection.startLine,
          end: t.selection.endLine
        } : void 0);
        return r ? [{
          id: t.commentID ?? t.key,
          path: t.path,
          selection: {
            ...r
          },
          comment: n,
          time: t.commentID ? e.get(`${t.path}\n${t.commentID}`)?.time ?? Date.now() : Date.now(),
          origin: t.commentOrigin,
          preview: t.preview
        }] : [];
      });
    },
    F = e => {
      f.replace(e.map(e => ({
        id: e.id,
        file: e.path,
        selection: {
          ...e.selection
        },
        comment: e.comment,
        time: e.time
      }))), S.context.replaceComments([...S.context.items().filter(e => e.type !== `file`), ...e.map(e => ({
        type: `file`,
        path: e.path,
        selection: de(e.selection),
        comment: e.comment,
        commentID: e.id,
        commentOrigin: e.origin,
        preview: e.preview
      }))]);
    },
    I = e => e.source.type === `git` ? e.source.repository : e.source.path,
    L = b(() => (r.location.reference.list({
      directory: n().directory
    }) ?? []).filter(e => !e.hidden).map(e => ({
      id: `reference:${e.name}`,
      kind: `reference`,
      label: `@${e.name}`,
      path: e.path,
      description: e.description ?? I(e),
      mention: {
        type: `file`,
        path: e.path,
        content: `@${e.name}`,
        start: 0,
        end: 0,
        mime: `application/x-directory`,
        filename: e.name
      }
    }))),
    R = b(() => r.location.skill.list({
      directory: n().directory
    }) ?? []),
    z = wn({
      server: i.key,
      known: Cn(() => i.ctx),
      apply: i.ctx.data.session.apply,
      projects: i.ctx.projects.list,
      load: async (e, t) => {
        let n = await y.api.session.list({
          parentID: null,
          search: e,
          archived: !1,
          limit: 50
        }, {
          signal: t
        });
        return n.data.forEach(r.session.remember), n;
      },
      get: async (e, t) => {
        let n = await y.api.session.get({
          sessionID: e
        }, {
          signal: t
        });
        return r.session.remember(n), n;
      },
      untitled: () => g.t(`command.session.new`),
      category: () => g.t(`command.category.session`),
      recentCategory: () => g.t(`palette.group.recentSessions`),
      recentLimit: 1 / 0
    }),
    B = b(() => [...L(), ...R().map(e => ({
      id: `skill:${e.id}`,
      kind: `skill`,
      label: `@${e.id}`,
      description: e.description,
      mention: {
        type: `skill`,
        id: Bt.make(e.id),
        name: Vt.make(e.name),
        content: `@${e.id}`,
        start: 0,
        end: 0
      }
    })), ...e.controls().agents.available.filter(e => !e.hidden && e.mode !== `primary`).map(e => ({
      id: `agent:${e.name}`,
      kind: `agent`,
      label: `@${e.name}`,
      mention: {
        type: `agent`,
        name: e.name,
        content: `@${e.name}`,
        start: 0,
        end: 0
      }
    })), ...O().map(e => ({
      id: `file:${e}`,
      kind: `file`,
      label: e,
      path: e,
      recent: !0,
      mention: {
        type: `file`,
        path: e,
        content: `@${e}`,
        start: 0,
        end: 0
      }
    }))]),
    V = b(() => [...(r.location.command.list({
      directory: n().directory
    }) ?? []).map(e => ({
      id: `custom.${e.name}`,
      trigger: e.name,
      title: e.name,
      description: e.description,
      type: `custom`
    })), ...h.options.filter(e => !e.disabled && !e.id.startsWith(`suggested.`) && e.slash).map(e => ({
      id: e.id,
      trigger: e.slash,
      title: e.title,
      description: e.description,
      arguments: e.slashArguments,
      type: `builtin`
    }))]),
    H = b(() => [...V().map(e => ({
      id: e.id,
      kind: `command`,
      label: `/${e.trigger}`,
      trigger: e.trigger,
      title: e.title,
      description: e.description,
      keybind: h.keybindParts(e.id)
    }))]);
  let W = Wo({
      adapter: e,
      mode: E,
      commands: () => r.location.command.list({
        directory: n().directory
      }),
      editor: () => C,
      queueScroll: () => requestAnimationFrame(() => C?.scrollIntoView({
        block: `nearest`
      })),
      addToHistory: (e, t) => G.addHistory(e, t),
      removeFromHistory: (e, t, n) => D.remove(e, t, t === `shell` ? [] : n),
      resetHistory: () => G.resetHistory(),
      closePopover: () => G.dispatch({
        type: `popover.close`
      }),
      delivery: e => {
        let n = t?.queue;
        return n ? (e ? n.alternate() : n.delivery()) ?? `steer` : `steer`;
      },
      queueFirst: e => t?.queue?.first(e),
      notify: {
        missingSelection: () => te({
          title: g.t(`prompt.toast.modelAgentRequired.title`),
          description: g.t(`prompt.toast.modelAgentRequired.description`)
        }),
        unqueueable: () => te({
          title: g.t(`prompt.toast.unqueueable.title`)
        }),
        failed: (e, t) => te({
          title: g.t(hs[e]),
          description: e === `command` ? ae(t, g.t, g.t(`common.requestFailed`)) : _s(g, t)
        })
      },
      comments: {
        capture: P,
        clear: f.clear,
        restore: F
      },
      clientCommand: e => {
        let t = So(V(), e);
        if (t) return async () => {
          await h.trigger(t.id, `slash`, t.input);
        };
      }
    }),
    ue = b(() => Do(W.state())),
    G = Ya({
      store: S.store,
      history: {
        entries: e => D.entries(e).map(e => ({
          prompt: e.prompt,
          metadata: e.comments
        })),
        add: (e, t) => D.add(e, t, t === `shell` ? [] : P()),
        capture: P,
        restore: e => F(e)
      },
      commands: H,
      context: B,
      requestSessionSearch: (e, t) => z.search(e, t).then(() => void 0),
      searchSessions: t => {
        let r = n().current?.project.id,
          a = new Set(x.store.flatMap(e => e.type === `session` && e.server === i.key ? [e.sessionId] : []));
        return z.items(``).flatMap(i => {
          if (e.kind === `active-session` && i.sessionID === e.session().id) return [];
          let o = i.sessionID && At(i.sessionID);
          if (!o) return [];
          let s = !r || i.project?.id === r || i.directory === n().directory;
          if (!t && !s) return [];
          let c = t ? Za(i.title, t) : 0;
          return c === void 0 ? [] : [{
            suggestion: {
              id: `session:${o.id}`,
              kind: `session`,
              label: i.title,
              description: i.description,
              mention: {
                type: `session`,
                id: Ut.make(o.id),
                content: `@${i.title}`,
                start: 0,
                end: 0
              }
            },
            local: s,
            rank: c,
            open: a.has(o.id),
            updated: i.updated ?? 0
          }];
        }).toSorted((e, t) => Number(t.local) - Number(e.local) || e.rank - t.rank || Number(t.open) - Number(e.open) || t.updated - e.updated).slice(0, 5).map(e => e.suggestion);
      },
      searchContextFiles: async (e, t) => (await c.searchFilesAndDirectories(e, {
        signal: t
      })).map(e => ({
        id: `file:${e}`,
        kind: `file`,
        label: e,
        path: e,
        mention: {
          type: `file`,
          path: e,
          content: `@${e}`,
          start: 0,
          end: 0
        }
      })),
      onQuoteComment: (e, t) => S.context.updateComment(e.commentID, {
        comment: t
      }),
      quoteComment: S.quoteComment,
      onContextRemove(e) {
        e.type === `file` && e.commentID && f.remove(e.path, e.commentID);
      },
      openAttachment(e, t) {
        G.previewAttachment(e).then(n => {
          n && p.show(() => m(sn, {
            src: n,
            alt: e.filename,
            origin: t
          }));
        });
      },
      readImage(e) {
        let t = w.get(e);
        if (t) return t;
        let r = ni(y.api, n().directory, e, T.signal).then(e => e && URL.createObjectURL(e)).catch(() => void 0);
        return w.set(e, r), r.then(t => t || w.delete(e)), r;
      },
      openContext(e) {
        let t = G.contextItem(e);
        if (t?.type === `note`) {
          let e = t.live?.href ?? t.href;
          e && u.open({
            href: e,
            origin: t.origin,
            session: d.current()
          });
          return;
        }
        t?.type === `file` && vs(t, u, d.current(), f);
      },
      onEditor(t) {
        C = t, e.kind === `active-session` && e.setEditor(C);
      },
      onSuggestionSelect(e) {
        if (e.kind !== `command`) return;
        let t = V().find(t => t.id === e.id);
        if (!(!t || t.type === `custom`) && !t.arguments) return () => h.trigger(t.id, `slash`);
      },
      attachments: {
        picker: v.openAttachmentPickerDialog,
        directory: () => n().directory,
        destination: ps(e.controls),
        isDialogActive: () => !!p.active,
        duplicate: () => te({
          title: g.t(`prompt.toast.attachmentDuplicate.title`)
        }),
        onUploadError: e => te({
          variant: `error`,
          title: g.t(`prompt.toast.uploadFailed.title`),
          description: _s(g, e)
        }),
        onError: e => te({
          variant: `error`,
          title: g.t(`common.requestFailed`),
          description: e instanceof Error ? e.message : String(e)
        }),
        readClipboardImage: v.readClipboardImage,
        getPathForFile: v.getPathForFile,
        onDragCancel: v.onDragCancel,
        store: v.draftStore?.putBlob
      },
      view: {
        placeholder: N,
        get agent() {
          let t = e.controls().agents;
          return t.visible && t.options.length > 0 ? {
            options: () => e.controls().agents.options.map(e => ({
              id: e,
              label: e
            })),
            current: () => e.controls().agents.current,
            onSelect: t => e.controls().agents.select(t),
            keybind: () => h.keybindParts(`agent.cycle`)
          } : void 0;
        },
        variant: Effort.createControl(() => e.controls().model, g, () => h.keybindParts(`model.variant.cycle`), effortHints),
        submit: {
          available: () => a() || localActions.matches(),
          stopping: M,
          held: () => ue().held,
          busy: () => ue().busy,
          canSubmit: () => ue().canSubmit || localActions.matches(),
          working: e.working,
          queue: t?.queue,
          quote: e.kind === `active-session` ? {
            available: () => a() && !e.controls().model.loading && ue().canSubmit && !t?.queue?.undoing(),
            delivery: () => e.working() ? t?.queue?.alternate() ?? `steer` : void 0,
            onSubmit: W.submitQuote
          } : void 0,
          onSubmit: n => {
            if (localActions.submit()) return;
            if (!a()) return;
            let r = t?.queue;
            if (!r?.undoing()) {
              if (r?.editing()) {
                r.confirmEdit(n?.alternate ? `steer` : `queue`, n?.reviewedText);
                return;
              }
              if (n?.alternate && E() === `normal` && j()) {
                e.working() && ue().canSubmit && S.context.items().length === 0 && r?.steerFirst();
                return;
              }
              W.submit(new Event(`submit`), n);
            }
          },
          onStop: () => void W.stop()
        }
      }
    });
  return Object.defineProperties(G, {
    model: { get: () => e.controls().model },
    enhancerConnection: { get: () => i.conn },
    usageContext: {
      get: () => {
        const session = e.kind === `active-session` ? e.session() : null;
        return { sessionID: session?.id ?? null, location: { directory: session?.directory ?? n().directory } };
      }
    }
  }), h.register(`composer-editor`, () => [{
    id: `file.attach`,
    title: g.t(`prompt.action.attachFile`),
    category: g.t(`command.category.file`),
    keybind: `mod+u`,
    editable: !0,
    disabled: E() !== `normal`,
    onSelect: () => G.attach()
  }, {
    id: `prompt.mode.toggle`,
    title: g.t(`command.prompt.mode.toggle`),
    category: g.t(`command.category.session`),
    keybind: `mod+shift+x`,
    onSelect: () => void G.dispatch({
      type: E() === `normal` ? `mode.shell` : `mode.normal`
    })
  }, {
    id: `prompt.mode.shell`,
    title: g.t(`command.prompt.mode.shell`),
    category: g.t(`command.category.session`),
    disabled: E() === `shell`,
    onSelect: () => void G.dispatch({
      type: `mode.shell`
    })
  }, {
    id: `prompt.mode.normal`,
    title: g.t(`command.prompt.mode.normal`),
    category: g.t(`command.category.session`),
    disabled: E() === `normal`,
    onSelect: () => void G.dispatch({
      type: `mode.normal`
    })
  }]), G;
}
function _s(e, t) {
  return Me(t, `message`) && De(t.message) ? t.message : Me(t, `data`) && Me(t.data, `message`) && De(t.data.message) && t.data.message ? t.data.message : e.t(`common.requestFailed`);
}
function vs(e, t, n, r) {
  e.commentID && (t.open({
    href: e.path,
    origin: e.commentOrigin,
    exact: !0,
    background: !0,
    session: n
  }), r.open({
    file: e.path,
    id: e.commentID
  }));
}
var ys = x(`<div class="flex min-w-0 items-center gap-4"><span class="shrink-0 text-v2-text-text-muted"></span><span class="ml-auto min-w-0 truncate text-right text-v2-text-text-base">`),
  bs = x(`<div class="flex w-[180px] flex-col gap-2">`),
  xs = x(`<div class="flex flex-col gap-1 py-1"><div class=text-13-medium></div><div class="text-12-regular text-text-invert-base"></div><div class="text-12-regular text-text-invert-base">`),
  Ss = x(`<div class="text-12-regular text-text-invert-base">`);
function Cs(e) {
  return (() => {
    var t = ys(),
      n = t.firstChild,
      r = n.nextSibling;
    return C(n, () => e.name), C(r, () => e.value), t;
  })();
}
var ws = e => {
    let t = ut(),
      n = e => {
        let n = `${e.id} ${e.name}`.toLowerCase();
        return /claude|anthropic/.test(n) ? t.t(`model.provider.anthropic`) : /gpt|o[1-4]|codex|openai/.test(n) ? t.t(`model.provider.openai`) : /gemini|palm|bard|google/.test(n) ? t.t(`model.provider.google`) : /grok|xai/.test(n) ? t.t(`model.provider.xai`) : /llama|meta/.test(n) ? t.t(`model.provider.meta`) : e.provider.name;
      },
      r = e => e === `text` ? t.t(`model.input.text`) : e === `image` ? t.t(`model.input.image`) : e === `audio` ? t.t(`model.input.audio`) : e === `video` ? t.t(`model.input.video`) : e === `pdf` ? t.t(`model.input.pdf`) : e,
      i = () => {
        let r = [];
        e.latest && r.push(t.t(`model.tag.latest`)), e.free && r.push(t.t(`model.tag.free`));
        let i = r.length ? ` (${r.join(`, `)})` : ``;
        return `${n(e.model)} ${e.model.name}${i}`;
      },
      a = () => {
        let n = [];
        e.latest && n.push(t.t(`model.tag.latest`)), e.free && n.push(t.t(`model.tag.free`));
        let r = n.length ? ` (${n.join(`, `)})` : ``;
        return `${e.model.name}${r}`;
      },
      o = () => {
        if (e.model.capabilities) {
          let t = e.model.capabilities.input,
            n = [`text`, `image`, `audio`, `video`, `pdf`].filter(e => t[e]).map(e => r(e));
          return n.length ? n.join(`, `) : void 0;
        }
        let t = e.model.modalities?.input;
        if (!t) return;
        let n = t.map(e => r(e));
        return n.length ? n.join(`, `) : void 0;
      },
      s = () => e.model.capabilities ? e.model.capabilities.reasoning ? t.t(`model.tooltip.reasoning.allowed`) : t.t(`model.tooltip.reasoning.none`) : e.model.reasoning ? t.t(`model.tooltip.reasoning.allowed`) : t.t(`model.tooltip.reasoning.none`),
      c = () => t.t(`model.tooltip.context`, {
        limit: e.model.limit.context.toLocaleString()
      }),
      l = () => e.model.limit.context.toLocaleString(t.intl());
    return e.v2 ? (() => {
      var n = bs();
      return C(n, m(Cs, {
        get name() {
          return t.t(`model.tooltip.model`);
        },
        get value() {
          return a();
        }
      }), null), C(n, m(Cs, {
        get name() {
          return t.t(`model.tooltip.provider`);
        },
        get value() {
          return e.model.provider.name;
        }
      }), null), C(n, m(d, {
        get when() {
          return o();
        },
        children: e => m(Cs, {
          get name() {
            return t.t(`model.tooltip.inputs`);
          },
          get value() {
            return e();
          }
        })
      }), null), C(n, m(Cs, {
        get name() {
          return t.t(`model.tooltip.reasoning`);
        },
        get value() {
          return s();
        }
      }), null), C(n, m(Cs, {
        get name() {
          return t.t(`model.tooltip.context.label`);
        },
        get value() {
          return l();
        }
      }), null), n;
    })() : (() => {
      var e = xs(),
        n = e.firstChild,
        r = n.nextSibling,
        a = r.nextSibling;
      return C(n, i), C(e, m(d, {
        get when() {
          return o();
        },
        children: e => (() => {
          var n = Ss();
          return C(n, () => t.t(`model.tooltip.allows`, {
            inputs: e()
          })), n;
        })()
      }), r), C(r, s), C(a, c), e;
    })();
  },
  Ts = x(`<div class="px-3 py-2 text-[12px] font-[440] leading-5 text-v2-text-text-muted"><bdi class=block>`),
  Es = x(`<div class="flex h-6 min-w-0 items-center gap-1.5 px-2"><dt class="min-w-0 flex-1 truncate font-[530] text-v2-text-text-faint"></dt><dd class="flex shrink-0">`),
  Ds = x(`<div class="w-[188px] max-w-[calc(100vw-24px)] font-[440] text-v2-text-text-muted"><div class="border-b-[0.5px] border-v2-border-border-base py-0.5"><div class="flex h-6 min-w-0 items-center gap-1.5 px-2"><bdi class="min-w-0 truncate font-[530]"></bdi></div></div><div class="flex flex-col gap-1.5 py-1"><dl><div class="flex h-6 min-w-0 items-center gap-2 px-2"><dt class="min-w-0 flex-1 truncate font-[530] text-v2-text-text-faint"></dt><dd class="min-w-0 truncate text-end"><bdi></bdi></dd></div><div class="flex h-6 min-w-0 items-center gap-2 px-2"><dt class="min-w-0 flex-1 truncate font-[530] text-v2-text-text-faint"></dt><dd class=shrink-0></dd></div></dl><div class="mx-2 border-t-[0.5px] border-v2-border-border-base"></div><dl>`),
  Os = x(`<div class="mx-2 border-t-[0.5px] border-v2-border-border-base">`),
  ks = x(`<dl><div class="flex h-6 min-w-0 items-center gap-2 px-2"><dt class="min-w-0 flex-1 truncate font-[530] text-v2-text-text-faint"></dt><dd class="shrink-0 tabular-nums"></dd></div><div class="flex h-6 min-w-0 items-center gap-2 px-2"><dt class="min-w-0 flex-1 truncate font-[530] text-v2-text-text-faint"></dt><dd class="min-w-0 truncate text-end">`),
  As = x(`<div class="flex h-6 min-w-0 items-center gap-1.5 px-2"><dt class="min-w-0 flex-1 truncate font-[530] text-v2-text-text-faint"></dt><dd class=shrink-0>`),
  js = x(`<div>`),
  Ms = [`text`, `image`, `pdf`, `audio`, `video`],
  Ns = {
    text: `outline-text`,
    image: `outline-photo`,
    pdf: `file-document`,
    audio: `outline-audio`,
    video: `outline-video`
  };
function Ps(e) {
  let t = ut(),
    n = () => Ms.filter(t => e.model.capabilities.input[t]),
    r = () => Ms.filter(t => e.model.capabilities.input[t] || e.model.capabilities.output[t]),
    i = e => t.t(`model.details.input.${e}`),
    a = () => new Intl.ListFormat(t.intl(), {
      style: `short`,
      type: `unit`
    }).format([...n().map(i), ...(e.model.capabilities.toolcall ? [t.t(`model.details.tools`)] : [])]);
  return m(d, {
    get when() {
      return e.compact;
    },
    get fallback() {
      return (() => {
        var n = Ds(),
          a = n.firstChild,
          o = a.firstChild,
          s = o.firstChild,
          c = a.nextSibling,
          l = c.firstChild,
          f = l.firstChild,
          p = f.firstChild,
          h = p.nextSibling.firstChild,
          g = f.nextSibling.firstChild,
          _ = g.nextSibling,
          v = l.nextSibling,
          b = v.nextSibling;
        return C(o, m(en, {
          get provider() {
            return e.model.provider;
          },
          class: `!size-3.5 shrink-0`
        }), s), C(s, () => e.model.name), C(p, () => t.t(`model.tooltip.provider`)), C(h, () => e.provider), C(g, () => t.t(`model.tooltip.context.label`)), C(_, () => e.model.limit.context.toLocaleString(t.intl())), C(c, m(d, {
          get when() {
            return e.usage;
          },
          children: e => [Os(), (() => {
            var n = ks(),
              r = n.firstChild,
              i = r.firstChild,
              a = i.nextSibling,
              o = r.nextSibling.firstChild,
              s = o.nextSibling;
            return C(i, () => t.t(`model.details.left`)), C(a, (() => {
              var t = M(() => !!e().reached);
              return () => t() ? e().label : e().left;
            })()), C(o, () => t.t(`model.details.resets`)), C(s, () => e().resets), y(() => a.classList.toggle(`text-v2-state-fg-danger`, !!e().reached)), n;
          })()]
        }), v), C(b, m(u, {
          get each() {
            return r();
          },
          children: n => (() => {
            var r = As(),
              a = r.firstChild,
              o = a.nextSibling;
            return C(r, m(J, {
              get name() {
                return Ns[n];
              },
              size: `small`,
              class: `shrink-0 text-v2-icon-icon-muted`
            }), a), C(a, () => i(n)), C(o, (() => {
              var r = M(() => !!(e.model.capabilities.input[n] && e.model.capabilities.output[n]));
              return () => r() ? t.t(`model.details.inputOutput`) : M(() => !!e.model.capabilities.input[n])() ? t.t(`model.details.input`) : t.t(`model.details.output`);
            })()), r;
          })()
        }), null), C(b, m(d, {
          get when() {
            return e.model.capabilities.reasoning;
          },
          get children() {
            var e = Es(),
              n = e.firstChild,
              r = n.nextSibling;
            return C(e, m(J, {
              name: `outline-brain`,
              size: `small`,
              class: `shrink-0 text-v2-icon-icon-muted`
            }), n), C(n, () => t.t(`model.tooltip.reasoning`)), C(r, m(J, {
              name: `check`,
              class: `text-v2-icon-icon-muted`,
              get "aria-label"() {
                return t.t(`model.details.supported`);
              },
              "aria-hidden": !1
            })), e;
          }
        }), null), C(b, m(d, {
          get when() {
            return e.model.capabilities.toolcall;
          },
          get children() {
            var e = Es(),
              n = e.firstChild,
              r = n.nextSibling;
            return C(e, m(J, {
              name: `outline-console`,
              size: `small`,
              class: `shrink-0 text-v2-icon-icon-muted`
            }), n), C(n, () => t.t(`model.details.tools`)), C(r, m(J, {
              name: `check`,
              class: `text-v2-icon-icon-muted`,
              get "aria-label"() {
                return t.t(`model.details.supported`);
              },
              "aria-hidden": !1
            })), e;
          }
        }), null), n;
      })();
    },
    get children() {
      var n = Ts(),
        r = n.firstChild;
      return C(r, () => t.t(`model.details.summary`, {
        provider: e.provider,
        context: new Intl.NumberFormat(t.intl(), {
          notation: `compact`,
          maximumFractionDigits: 0,
          roundingMode: `trunc`
        }).format(e.model.limit.context)
      })), C(n, m(d, {
        get when() {
          return a();
        },
        children: e => (() => {
          var t = js();
          return C(t, e), t;
        })()
      }), null), C(n, m(d, {
        get when() {
          return e.usage;
        },
        children: e => (() => {
          var n = js();
          return C(n, () => t.t(`model.details.usage`, {
            label: e().label,
            time: e().resets
          })), y(() => n.classList.toggle(`text-v2-state-fg-danger`, !!e().reached)), n;
        })()
      }), null), y(t => E(n, {
        "border-t border-v2-border-border-muted": !e.standalone
      }, t)), n;
    }
  });
}
function Fs() {
  let e = ut();
  return {
    money: (t, n = `always`) => new Intl.NumberFormat(e.intl(), {
      style: `currency`,
      currency: `USD`,
      minimumFractionDigits: n === `auto` && Number.isInteger(t) ? 0 : 2,
      maximumFractionDigits: 2
    }).format(t),
    time: t => e.t(`usage.time`, {
      date: new Intl.DateTimeFormat(e.intl(), {
        month: `short`,
        day: `numeric`
      }).format(t),
      time: new Intl.DateTimeFormat(e.intl(), {
        timeStyle: `short`
      }).format(t),
      zone: new Intl.DateTimeFormat(e.intl(), {
        timeZoneName: `shortOffset`
      }).formatToParts(t).find(e => e.type === `timeZoneName`)?.value ?? ``
    }),
    shortTime: t => new Intl.DateTimeFormat(e.intl(), {
      month: `short`,
      day: `numeric`,
      hour: `numeric`,
      minute: `2-digit`
    }).format(t)
  };
}
function Is(e, t = {}) {
  let n = e.budgets.map(e => ({
      budget: e,
      ...Rs(e, t.model)
    })).toSorted((e, t) => e.left - t.left),
    r = n.find(e => e.reached && e.budget.coverage === `all`),
    i = t.credits ? {
      kind: `credits`
    } : r && {
      kind: r.budget.shared ? `workspace` : `personal`,
      resetsAt: r.budget.resetsAt
    },
    a = n.some(e => e.reached),
    o = n.find(e => e.reached && e.budget.coverage === `models`),
    s = Math.min(...e.budgets.map(e => e.resetsAt)),
    c = e.go;
  return {
    workspace: e.workspace.name,
    callout: i,
    go: c && [`rolling`, `weekly`, `monthly`].map(e => ({
      window: e,
      ...c[e]
    })),
    budgets: n.map((e, t) => ({
      id: e.budget.id,
      label: zs(e.budget),
      limit: e.budget.limit,
      perModel: e.budget.per === `model`,
      sharing: e.budget.scope === `each` ? `you` : e.budget.shared ? `everyone` : `group`,
      notes: [...(t === 0 && !i && !a && n.length > 1 ? [{
        kind: `runs-out-first`
      }] : []), ...(e.reached && e.budget.coverage === `all` ? [{
        kind: `includes-web-search`
      }] : []), ...(e.reached && e.budget.coverage === `models` && e.budget.per === `set` ? [{
        kind: `paused`
      }] : []), ...(!e.reached && r ? [{
        kind: `paused-by`,
        shared: r.budget.shared
      }] : []), ...(e.current ? [{
        kind: `current-model`,
        name: e.current.name
      }] : [])],
      reached: e.reached,
      spent: e.spent,
      left: e.left,
      fill: e.budget.limit > 0 ? Math.min(1, e.spent / e.budget.limit) : 1
    })),
    dimmed: i !== void 0,
    action: i || !o ? void 0 : Bs(o.budget),
    footer: e.budgets.length === 0 ? {
      kind: `credits-only`
    } : {
      kind: t.credits ? `budgets-reset` : `resets`,
      resetsAt: s
    }
  };
}
function Ls(e, t) {
  let n = t.provider.integrationID === `opencode` && t.provider.id !== `opencode-go`,
    r = e.budgets.flatMap(e => {
      if (e.coverage === `all`) return n ? [{
        budget: e,
        spent: e.spent
      }] : [];
      let r = e.models.find(e => e.providerID === t.provider.id && e.modelID === t.id);
      return r ? [{
        budget: e,
        spent: e.per === `model` ? r.spent ?? 0 : e.spent
      }] : [];
    });
  if (r.length !== 0) return {
    left: Math.min(...r.map(e => Math.max(0, e.budget.limit - e.spent))),
    reached: r.some(e => e.spent >= e.budget.limit),
    resetsAt: Math.min(...r.map(e => e.budget.resetsAt))
  };
}
function Rs(e, t) {
  let n = e.per === `model` && t ? e.models.find(e => e.providerID === t.providerID && e.modelID === t.modelID) : void 0,
    r = n?.spent ?? e.spent;
  return {
    current: n && t,
    spent: r,
    reached: r >= e.limit,
    left: Math.max(0, e.limit - r)
  };
}
function zs(e) {
  let t = e.per === `model`;
  return e.coverage === `all` ? {
    kind: `all`
  } : e.vendors.length > 0 ? {
    kind: `vendors`,
    vendors: e.vendors,
    each: t,
    ...(e.inputPriceAtLeast === void 0 ? {} : {
      price: e.inputPriceAtLeast
    })
  } : e.inputPriceAtLeast === void 0 ? e.picked ? {
    kind: `models`,
    names: e.models.map(e => e.name),
    each: t
  } : {
    kind: `each`
  } : {
    kind: `price`,
    price: e.inputPriceAtLeast,
    each: t
  };
}
function Bs(e) {
  if (e.per !== `model`) return {
    kind: `other-models`,
    vendors: e.vendors
  };
  let t = e.models.map(t => ({
    name: t.name,
    left: Math.max(0, e.limit - (t.spent ?? 0))
  })).filter(e => e.left > 0).toSorted((e, t) => t.left - e.left)[0];
  return {
    kind: `other-models-each`,
    vendors: e.vendors,
    limit: e.limit,
    ...(t ? {
      suggestion: t
    } : {})
  };
}
var Vs = x(`<span>`);
function Hs(e = {}) {
  let t = me(),
    n = ln(),
    i = ut(),
    a = Fs(),
    o = b(() => t.location.usage.limits(n().ref));
  return r(() => {
    let r = setTimeout(() => {
      let r = n().ref;
      e.refresh && t.location.usage.invalidate(r), t.location.usage.sync(r).catch(() => void 0);
    }, 120);
    s(() => clearTimeout(r));
  }), e => {
    let t = o();
    if (!t) return;
    let n = gn(e) ? void 0 : Ls(t, e);
    if (n) return {
      label: n.reached ? i.t(`usage.budget.reached`) : i.t(`usage.budget.left`, {
        amount: a.money(n.left)
      }),
      reached: n.reached,
      left: a.money(n.left),
      resets: a.shortTime(n.resetsAt)
    };
  };
}
function Us(e) {
  return (() => {
    var t = Vs();
    return C(t, () => e.usage.label), y(() => S(t, `shrink-0 tabular-nums ${e.usage.reached ? `text-v2-state-fg-danger` : `text-v2-text-text-faint`}`)), t;
  })();
}
var Ws = [],
  Gs = [{
    type: `cancel`
  }];
function Ks() {
  return {
    status: `closed`,
    attempt: 0,
    input: `keyboard`,
    warm: !1
  };
}
function qs(e, t) {
  if (e.status === `disposed`) return Qs(e);
  let n = $s(e) ? Gs : Ws,
    r = $s(e) ? e.attempt + 1 : e.attempt;
  switch (t.type) {
    case `disposed`:
      return {
        state: {
          status: `disposed`
        },
        effects: n
      };
    case `keyboard`:
      return e.status === `closed` && e.input === `keyboard` && !e.warm ? Qs(e) : {
        state: {
          status: `closed`,
          attempt: r,
          input: `keyboard`,
          warm: !1
        },
        effects: n
      };
    case `wheel`:
      return e.status !== `closed` || e.input !== `keyboard` ? Qs(e) : Qs({
        ...e,
        input: `pointer`
      });
    case `row.moved`:
      return Js(e, t);
    case `row.left`:
      return e.status === `opening` ? {
        state: {
          status: `closed`,
          attempt: r,
          input: `pointer`,
          warm: !1
        },
        effects: n
      } : e.status !== `open` && e.status !== `aiming` || t.into === `row` ? Qs(e) : t.into === `flyout` || oc(t.point, e.apex, t.flyout) ? Xs(e) : Zs(e);
    case `pointer.outside`:
      return e.status !== `open` && e.status !== `aiming` || oc(t.point, e.apex, t.flyout) ? Qs(e) : Zs(e);
    case `flyout.entered`:
      return Xs(e);
    case `dismissed`:
      return e.status === `closed` && !e.warm ? Qs(e) : {
        state: {
          status: `closed`,
          attempt: r,
          input: e.status === `closed` ? e.input : `pointer`,
          warm: !1
        },
        effects: n
      };
    case `scrolled`:
      return e.status === `closed` && e.input === `keyboard` ? Qs(e) : t.target ? e.status === `open` && e.id === t.target.id ? {
        state: e,
        effects: [{
          type: `place`,
          attempt: e.attempt,
          id: e.id
        }]
      } : Ys(e, t.target.id, t.target.point) : qs(e, {
        type: `dismissed`
      });
    case `placed`:
      return e.status !== `open` || e.attempt !== t.attempt ? Qs(e) : t.position ? e.position?.left === t.position.left && e.position.top === t.position.top ? Qs(e) : Qs({
        ...e,
        position: t.position
      }) : {
        state: {
          status: `closed`,
          attempt: r,
          input: `pointer`,
          warm: !1
        },
        effects: Ws
      };
    case `open.due`:
      return e.status !== `opening` || e.attempt !== t.attempt ? Qs(e) : {
        state: {
          status: `open`,
          attempt: e.attempt,
          id: e.id,
          position: void 0,
          apex: e.apex
        },
        effects: [{
          type: `place`,
          attempt: e.attempt,
          id: e.id
        }]
      };
    case `aim.due`:
      {
        if (e.status !== `aiming` || e.attempt !== t.attempt) return Qs(e);
        let n = t.point ?? e.apex,
          r = e.attempt + 1;
        return {
          state: {
            status: `open`,
            attempt: r,
            id: e.target,
            position: e.position,
            apex: {
              x: n.x,
              y: n.y
            }
          },
          effects: [{
            type: `activate`,
            id: e.target
          }, {
            type: `place`,
            attempt: r,
            id: e.target
          }]
        };
      }
    case `warm.expired`:
      return e.status !== `closed` || !e.warm || e.attempt !== t.attempt ? Qs(e) : Qs({
        ...e,
        warm: !1
      });
  }
}
function Js(e, t) {
  if ((e.status === `open` || e.status === `aiming`) && t.id !== e.id && oc(t.point, e.apex, t.flyout)) {
    if (e.status === `aiming` && e.target === t.id) return {
      state: e,
      effects: [{
        type: `schedule`,
        kind: `aim`,
        attempt: e.attempt,
        delayMs: 300
      }]
    };
    let n = e.attempt + 1;
    return {
      state: {
        status: `aiming`,
        attempt: n,
        id: e.id,
        position: e.position,
        apex: e.apex,
        target: t.id
      },
      effects: [{
        type: `schedule`,
        kind: `aim`,
        attempt: n,
        delayMs: 300
      }]
    };
  }
  if ((e.status === `open` || e.status === `opening`) && e.id === t.id && t.activeId === t.id) return e.apex.x = t.point.x, e.apex.y = t.point.y, Qs(e);
  if (e.status === `aiming` && e.id === t.id) return {
    state: {
      status: `open`,
      attempt: e.attempt + 1,
      id: e.id,
      position: e.position,
      apex: {
        x: t.point.x,
        y: t.point.y
      }
    },
    effects: t.activeId === t.id ? Gs : [...Gs, {
      type: `activate`,
      id: t.id
    }]
  };
  if (ec(e)) return Ys(e, t.id, t.point);
  let n = e.attempt + 1;
  return {
    state: {
      status: `opening`,
      attempt: n,
      id: t.id,
      apex: {
        x: t.point.x,
        y: t.point.y
      }
    },
    effects: [...($s(e) ? Gs : Ws), {
      type: `activate`,
      id: t.id
    }, {
      type: `schedule`,
      kind: `open`,
      attempt: n,
      delayMs: 100
    }]
  };
}
function Ys(e, t, n) {
  let r = e.attempt + 1;
  return {
    state: {
      status: `open`,
      attempt: r,
      id: t,
      position: e.status === `open` || e.status === `aiming` ? e.position : void 0,
      apex: {
        x: n.x,
        y: n.y
      }
    },
    effects: [...($s(e) ? Gs : Ws), {
      type: `activate`,
      id: t
    }, {
      type: `place`,
      attempt: r,
      id: t
    }]
  };
}
function Xs(e) {
  return e.status === `aiming` ? {
    state: {
      status: `open`,
      attempt: e.attempt + 1,
      id: e.id,
      position: e.position,
      apex: {
        x: e.apex.x,
        y: e.apex.y
      }
    },
    effects: Gs
  } : Qs(e);
}
function Zs(e) {
  let t = e.attempt + 1;
  return {
    state: {
      status: `closed`,
      attempt: t,
      input: `pointer`,
      warm: !0
    },
    effects: [{
      type: `schedule`,
      kind: `warm`,
      attempt: t,
      delayMs: 300
    }]
  };
}
function Qs(e) {
  return {
    state: e,
    effects: Ws
  };
}
function $s(e) {
  return e.status === `opening` || e.status === `aiming` || e.status === `closed` && e.warm;
}
function ec(e) {
  return e.status === `open` || e.status === `aiming` || e.status === `closed` && e.warm;
}
function tc(e) {
  if (e.status === `open` || e.status === `aiming`) return e.position ? e.id : void 0;
}
function nc(e) {
  return e.status !== `disposed` && (e.status !== `closed` || e.input === `pointer`);
}
function rc(e) {
  if (e.status === `open` || e.status === `aiming`) return e.position;
}
function ic(e, t, n) {
  let r = e => !t || e >= t.left && e + 160 <= t.right,
    i = n ? e.left - 6 - 160 : e.right + 6,
    a = n ? e.right + 6 : e.left - 6 - 160,
    o = t ? Math.max(t.left, Math.min(i, t.right - 160)) : i;
  return {
    left: r(i) ? i : r(a) ? a : o,
    top: e.top - 2
  };
}
function ac(e, t) {
  return t.x === e.left && t.y === e.top ? e : {
    left: e.left * 2 - t.x,
    top: e.top * 2 - t.y
  };
}
function oc(e, t, n) {
  if (!n) return !1;
  let r = n.left > t.x ? n.left : n.right,
    i = sc(e, t.x, t.y, r, n.top),
    a = sc(e, r, n.top, r, n.bottom),
    o = sc(e, r, n.bottom, t.x, t.y);
  return !((i < 0 || a < 0 || o < 0) && (i > 0 || a > 0 || o > 0));
}
function sc(e, t, n, r, i) {
  return (e.x - r) * (n - i) - (t - r) * (e.y - i);
}
var cc = [];
function lc() {
  return {
    status: `unloaded`
  };
}
function uc(e, t) {
  if (e.status === `disposed`) return {
    state: e,
    effects: cc
  };
  switch (t.type) {
    case `disposed`:
      return {
        state: {
          status: `disposed`
        },
        effects: e.status === `closing` ? [{
          type: `cancel-close-timeout`
        }] : cc
      };
    case `opened`:
      return e.status === `open` ? {
        state: e,
        effects: cc
      } : e.status === `unloaded` ? {
        state: {
          status: `open`,
          attempt: 1
        },
        effects: cc
      } : {
        state: {
          status: `open`,
          attempt: e.attempt + 1
        },
        effects: e.status === `closing` ? [{
          type: `cancel-close-timeout`
        }] : cc
      };
    case `dismissed`:
    case `action.selected`:
      {
        if (e.status !== `open`) return {
          state: e,
          effects: cc
        };
        let n = e.attempt + 1;
        return {
          state: {
            status: `closing`,
            attempt: n,
            action: t.type === `action.selected` ? t.action : void 0
          },
          effects: [{
            type: `schedule-close-timeout`,
            attempt: n,
            delayMs: 600
          }]
        };
      }
    case `hidden`:
      return e.status === `closing` ? dc(e, [{
        type: `cancel-close-timeout`
      }]) : {
        state: e,
        effects: cc
      };
    case `close.timed-out`:
      return e.status !== `closing` || e.attempt !== t.attempt ? {
        state: e,
        effects: cc
      } : dc(e, cc);
  }
}
function dc(e, t) {
  return {
    state: {
      status: `closed`,
      attempt: e.attempt,
      restoreTrigger: e.action === void 0
    },
    effects: e.action ? [...t, {
      type: `run-action`,
      action: e.action
    }] : t
  };
}
function fc(e) {
  return e.status !== `unloaded`;
}
function pc(e) {
  return e.status === `open`;
}
function mc(e) {
  return e.status === `closing` ? e.action === void 0 : e.status !== `closed` || e.restoreTrigger;
}
var hc = e => e.toLowerCase().replace(/[^\p{Letter}\p{Number}]+/gu, ` `).trim().replace(/\s+/g, ` `),
  gc = e => hc(e).replaceAll(` `, ``),
  _c = (e, t) => {
    let n = hc(e);
    if (!n) return !0;
    let r = gc(e);
    return t.some(e => hc(e).includes(n) || gc(e).includes(r));
  },
  vc = x(`<span class="min-w-0 truncate">`),
  yc = x(`<button type=button data-component=settings-row class="-mx-4 w-[calc(100%+32px)] px-4 text-start first:rounded-t-lg last:rounded-b-lg hover:bg-v2-overlay-simple-overlay-hover focus-visible:bg-v2-overlay-simple-overlay-hover focus-visible:outline-none"><div data-slot=settings-row-copy><div data-slot=settings-row-title class="flex items-center gap-2"></div></div><div data-slot=settings-row-control class=size-4>`),
  bc = x(`<div class="flex min-h-0 flex-1 flex-col"><div data-slot=model-selector-search class="shrink-0 pt-px pb-3"></div><div class="relative min-h-0"><div class="settings-panel settings-models pt-1 pb-4">`),
  xc = x(`<div class=settings-models-status>`),
  Sc = x(`<div class="min-w-0 shrink-0">`),
  Cc = x(`<div class="flex min-h-10 items-center gap-2 border-t border-v2-border-border-muted px-3 py-2 text-[13px] leading-5 text-v2-text-text-base"><span class="min-w-0 flex-1 truncate">`),
  wc = x(`<div tabindex=-1 data-slot=model-selector-drawer class="flex min-h-0 flex-col gap-2 outline-none"><div class="flex min-h-0 flex-col"></div><div data-slot=model-selector-actions class="flex flex-col gap-2">`),
  Tc = x(`<div class="h-px bg-v2-border-border-muted">`),
  Ec = x(`<div class="flex min-h-10 items-center gap-2 px-3 py-2 text-[13px] leading-5 text-v2-text-text-base"><span class="min-w-0 flex-1 truncate">`),
  Dc = x(`<span class="min-w-0 shrink-[999] truncate text-v2-text-text-faint">`),
  Oc = x(`<span data-slot=model-dialog-variant><span class="truncate capitalize">`),
  kc = x(`<button type=button><span data-slot=model-dialog-check></span><span data-slot=model-dialog-name><span class="min-w-0 truncate">`),
  Ac = x(`<div class=sr-only>`),
  jc = x(`<div class=contents>`),
  Mc = x(`<span data-slot=model-dialog-header-label class="flex min-w-0 items-center gap-1.5"><span class="min-w-0 truncate">`),
  Nc = x(`<div data-slot=menu-v2-separator role=separator>`),
  Pc = x(`<div data-component=menu-v2-item role=menuitem><span data-slot=menu-v2-item-content>`),
  Fc = x(`<div data-component=menu-v2-content data-slot=model-dialog-flyout>`),
  Ic = x(`<div data-component=menu-v2-item role=menuitemradio><span data-slot=menu-v2-item-content class=capitalize></span><span data-slot=menu-v2-item-indicator>`),
  Lc = e(async () => {
    let {
      MobilePanelDrawer: e
    } = await Ct(async () => {
      let {
        MobilePanelDrawer: e
      } = await import(`./mobile-panel-drawer-BsNyD_2m.js`);
      return {
        MobilePanelDrawer: e
      };
    }, __vite__mapDeps([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85]));
    return {
      default: e
    };
  }),
  Rc = Ze(`mod+f`),
  $ = e => `${e.provider.id}:${e.id}`,
  zc = (e, t) => {
    let n = mn.indexOf(e.category),
      r = mn.indexOf(t.category),
      i = n >= 0,
      a = r >= 0;
    return i && !a ? -1 : !i && a ? 1 : i && a ? n - r : e.items[0].provider.name.localeCompare(t.items[0].provider.name);
  },
  Bc = e => {
    let t = ut(),
      n = Hs({
        refresh: !0
      }),
      r = Uc({
        model: e.model,
        provider: () => e.provider,
        onSelect: e.onSelect
      }),
      [i, a] = Te({
        search: ``,
        active: ``,
        collapsed: {}
      }),
      s = b(() => r.models(i.search)),
      c = b(() => r.groups(s())),
      l = b(() => Jt(r.all())),
      f = e => i.search.length > 0 || !i.collapsed[e],
      p = b(() => new Set(l()?.providers.map(e => e.id) ?? [])),
      h = () => {
        let e = c(),
          t = e.findIndex(e => p().has(e.category));
        return e.flatMap((n, r) => p().has(n.category) ? r !== t || !f(`console:opencode`) ? [] : e.filter(e => p().has(e.category) && f(e.category)).flatMap(e => e.items) : f(n.category) ? n.items : []);
      },
      g,
      v = e => {
        a(`search`, e);
        let t = h()[0];
        a(`active`, t ? $(t) : ``);
      };
    _(o(() => e.open, e => {
      e && (v(``), g?.scrollTo(0, 0));
    }));
    let x = e => {
        let t = h().map($);
        if (t.length === 0) return;
        let n = t.indexOf(i.active);
        a(`active`, t[((n === -1 ? e > 0 ? -1 : 0 : n) + e + t.length) % t.length]), queueMicrotask(() => {
          g?.querySelector(`[data-option-key="${CSS.escape(i.active)}"]`)?.scrollIntoView({
            block: `nearest`
          });
        });
      },
      S = () => {
        let e = h().find(e => $(e) === i.active);
        e && r.select(e);
      };
    function T(e) {
      return m($t, {
        variant: `catalog`,
        get children() {
          return m(u, {
            get each() {
              return e.items;
            },
            children: o => (() => {
              var s = yc(),
                c = s.firstChild,
                l = c.firstChild,
                u = c.nextSibling;
              return s.$$click = () => r.select(o), s.addEventListener(`mouseleave`, () => a(`active`, ``)), s.addEventListener(`mouseenter`, () => a(`active`, $(o))), C(l, m(Kt, {
                get inactive() {
                  return e.mobile;
                },
                placement: `right-start`,
                gutter: 12,
                openDelay: 0,
                get value() {
                  return m(ws, {
                    model: o,
                    get latest() {
                      return o.latest;
                    },
                    get free() {
                      return gn(o);
                    },
                    v2: !0
                  });
                },
                get children() {
                  var e = vc();
                  return C(e, () => o.name), e;
                }
              }), null), C(l, m(d, {
                get when() {
                  return gn(o);
                },
                get children() {
                  return m(Qt, {
                    class: `shrink-0`,
                    get children() {
                      return t.t(`model.tag.free`);
                    }
                  });
                }
              }), null), C(l, m(d, {
                get when() {
                  return o.latest;
                },
                get children() {
                  return m(Qt, {
                    class: `shrink-0`,
                    get children() {
                      return t.t(`model.tag.latest`);
                    }
                  });
                }
              }), null), C(l, m(d, {
                get when() {
                  return n(o);
                },
                children: e => m(Us, {
                  get usage() {
                    return e();
                  }
                })
              }), null), C(u, m(d, {
                get when() {
                  return r.current() === $(o);
                },
                get children() {
                  return m(J, {
                    name: `check`,
                    size: `small`,
                    class: `shrink-0 text-v2-icon-icon-base`
                  });
                }
              })), y(e => {
                var t = $(o),
                  n = r.current() === $(o),
                  a = i.active === $(o);
                return t !== e.e && w(s, `data-option-key`, e.e = t), n !== e.t && w(s, `aria-pressed`, e.t = n), a !== e.a && s.classList.toggle(`bg-v2-overlay-simple-overlay-hover`, e.a = a), e;
              }, {
                e: void 0,
                t: void 0,
                a: void 0
              }), s;
            })()
          });
        }
      });
    }
    return (() => {
      var n = bc(),
        r = n.firstChild,
        o = r.nextSibling,
        u = o.firstChild;
      return C(r, m(zt, {
        type: `search`,
        appearance: `base`,
        class: `!w-full self-stretch`,
        get placeholder() {
          return t.t(`dialog.model.search.placeholder`);
        },
        get value() {
          return i.search;
        },
        get autofocus() {
          return !e.mobile;
        },
        spellcheck: !1,
        autocorrect: `off`,
        autocomplete: `off`,
        autocapitalize: `off`,
        onInput: e => v(e.currentTarget.value),
        onKeyDown: e => {
          if (!(e.altKey || e.metaKey)) {
            if (e.key === `ArrowDown`) {
              e.preventDefault(), x(1);
              return;
            }
            if (e.key === `ArrowUp`) {
              e.preventDefault(), x(-1);
              return;
            }
            e.key === `Enter` && !e.isComposing && (e.preventDefault(), S());
          }
        },
        get "aria-label"() {
          return t.t(`dialog.model.search.placeholder`);
        },
        get showClearButton() {
          return !!i.search;
        },
        clearIcon: `circle-xmark`,
        get clearLabel() {
          return t.t(`common.clear`);
        },
        onClearClick: () => v(``)
      })), N(e => g = e, u), C(u, m(d, {
        get when() {
          return s().length > 0;
        },
        get fallback() {
          return (() => {
            var e = xc();
            return C(e, () => t.t(`dialog.model.empty`)), e;
          })();
        },
        get children() {
          return m(nn, {
            get groups() {
              return c();
            },
            get managed() {
              return l();
            },
            expanded: f,
            get disabled() {
              return i.search.length > 0;
            },
            onExpandedChange: (e, t) => a(`collapsed`, e, !t),
            rows: t => m(T, {
              items: t,
              get mobile() {
                return e.mobile;
              }
            })
          });
        }
      })), y(t => {
        var n = !e.mobile,
          i = !e.mobile,
          a = {
            "h-full px-4": !e.mobile,
            "max-h-[min(360px,40dvh)]": e.mobile
          };
        return n !== t.e && r.classList.toggle(`px-4`, t.e = n), i !== t.t && o.classList.toggle(`flex-1`, t.t = i), t.a = E(u, a, t.a), t;
      }, {
        e: void 0,
        t: void 0,
        a: void 0
      }), n;
    })();
  };
function Vc(e) {
  let t = Ge(),
    n = ln(),
    r = Jc(Uc({
      model: e.model,
      provider: () => e.provider,
      onSelect: () => e.onClose?.()
    }).current);
  return m(Hc, {
    get trigger() {
      return e.trigger;
    },
    onManage: async () => {
      let {
        DialogManageModels: e
      } = await Ct(async () => {
        let {
          DialogManageModels: e
        } = await import(`./manage-DOmGYh4k.js`);
        return {
          DialogManageModels: e
        };
      }, __vite__mapDeps([86, 1, 2, 3, 4, 21, 22, 29, 27, 26, 30, 31, 32, 33, 34, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 35, 36, 37, 20, 42, 43, 47, 48, 87, 41, 66, 67, 74, 58, 59, 75, 76, 88, 89, 81, 56, 57, 82, 90, 25, 28, 38, 39, 18, 40, 19, 44, 45, 46, 49, 50, 51, 52, 53, 54, 91, 68, 69, 83, 72, 73, 23, 24, 55, 60, 61, 62, 63, 64, 65, 70, 71, 77, 78, 79, 80, 84, 92, 93, 94, 95, 96, 97, 98, 99]));
      t.show(() => m(e, {}));
    },
    get model() {
      return e.model;
    },
    get provider() {
      return e.provider;
    },
    onConnect: async () => {
      let {
        DialogConnectProvider: r
      } = await Ct(async () => {
        let {
          DialogConnectProvider: e
        } = await import(`./dialog-Dvko5aem.js`).then(e => e.n);
        return {
          DialogConnectProvider: e
        };
      }, __vite__mapDeps([91, 2, 1, 3, 25, 4, 21, 22, 6, 7, 26, 27, 28, 29, 30, 31, 32, 33, 34, 8, 9, 10, 11, 12, 13, 5, 14, 15, 16, 17, 35, 36, 37, 38, 39, 18, 40, 19, 41, 20, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 66, 67, 68, 69, 83, 56, 57, 72, 58, 73, 74, 59, 75, 76, 87, 88, 89, 23, 24, 55, 60, 61, 62, 63, 64, 65, 70, 71, 77, 78, 79, 80, 81, 82, 84, 90, 92, 93, 94, 95, 96, 97, 98]));
      t.show(() => m(r, {
        get directory() {
          return n().directory;
        },
        get selection() {
          return e.model;
        }
      }));
    },
    get chatgptPlan() {
      return r();
    },
    onClose: () => e.onClose?.()
  });
}
function Hc(e) {
  let t = ut(),
    [n, r] = l(lc()),
    a,
    o = t => {
      let s = uc(i(n), t);
      r(s.state), s.effects.forEach(t => {
        if (t.type === `schedule-close-timeout`) {
          clearTimeout(a), a = setTimeout(() => o({
            type: `close.timed-out`,
            attempt: t.attempt
          }), t.delayMs);
          return;
        }
        if (t.type === `cancel-close-timeout`) return clearTimeout(a);
        if (t.action === `manage`) return e.onManage();
        if (t.action === `connect`) return e.onConnect?.();
        queueMicrotask(e.onClose);
      });
    };
  s(() => {
    clearTimeout(a), o({
      type: `disposed`
    });
  });
  let c, u;
  return [(() => {
    var t = Sc(),
      r = c;
    return typeof r == `function` ? N(r, t) : c = t, C(t, () => e.trigger({
      "aria-haspopup": `dialog`,
      get "aria-expanded"() {
        return pc(n());
      },
      onClick: () => o({
        type: `opened`
      })
    })), t;
  })(), m(d, {
    get when() {
      return fc(n());
    },
    get children() {
      return m(h, {
        get children() {
          return m(Lc, {
            hideHeader: !0,
            get title() {
              return t.t(`dialog.model.select.title`);
            },
            get open() {
              return pc(n());
            },
            onOpenChange: e => o({
              type: e ? `opened` : `dismissed`
            }),
            initialFocus: () => u,
            returnFocus: () => c?.querySelector(`button`) ?? void 0,
            onFinalFocus: e => {
              mc(n()) || e.preventDefault();
            },
            onContentPresentChange: e => {
              e || o({
                type: `hidden`
              });
            },
            get children() {
              var r = wc(),
                i = r.firstChild,
                a = i.nextSibling,
                s = u;
              return typeof s == `function` ? N(s, r) : u = r, C(i, m(Bc, {
                mobile: !0,
                get open() {
                  return pc(n());
                },
                get model() {
                  return e.model;
                },
                get provider() {
                  return e.provider;
                },
                onSelect: () => o({
                  type: `action.selected`,
                  action: `select`
                })
              })), C(a, m(Y, {
                variant: `ghost`,
                class: `w-full !h-10 !justify-start`,
                icon: `outline-sliders`,
                onClick: () => o({
                  type: `action.selected`,
                  action: `manage`
                }),
                get children() {
                  return t.t(`dialog.model.manage`);
                }
              }), null), C(a, m(d, {
                get when() {
                  return e.onConnect;
                },
                get children() {
                  return m(Y, {
                    variant: `ghost`,
                    class: `w-full !h-10 !justify-start`,
                    icon: `plus`,
                    onClick: () => o({
                      type: `action.selected`,
                      action: `connect`
                    }),
                    get children() {
                      return t.t(`command.provider.connect`);
                    }
                  });
                }
              }), null), C(a, m(d, {
                get when() {
                  return e.chatgptPlan;
                },
                get children() {
                  var e = Cc(),
                    n = e.firstChild;
                  return C(e, m(en, {
                    provider: {
                      id: `openai`,
                      name: `OpenAI`
                    },
                    class: `shrink-0`
                  }), n), C(n, () => t.t(`dialog.model.chatgptPlan`)), C(e, m(tn, {
                    href: `https://chatgpt.com/settings/usage`,
                    class: `flex shrink-0 items-center gap-1 rounded-sm text-v2-text-text-muted no-underline hover:text-v2-text-text-base focus-visible:outline focus-visible:outline-2`,
                    get children() {
                      return [M(() => t.t(`dialog.model.chatgptManageUsage`)), m(J, {
                        name: `arrow-up-right`,
                        size: `small`
                      })];
                    }
                  }), null), e;
                }
              }), null), r;
            }
          });
        }
      });
    }
  })];
}
function Uc(e) {
  let t = e.model ?? $r().model,
    n = b(() => t.list().filter(e => t.visible({
      modelID: e.id,
      providerID: e.provider.id
    })).filter(t => !e.provider() || t.provider.id === e.provider()));
  return {
    all: () => t.list().filter(t => !e.provider() || t.provider.id === e.provider()),
    models: e => {
      let t = e.trim();
      return [...(t ? n().filter(e => _c(t, [e.name, e.id, e.provider.name])) : n())].sort((e, t) => e.name.localeCompare(t.name));
    },
    groups: e => {
      let t = new Map();
      for (let n of e) {
        let e = t.get(n.provider.id);
        e ? e.push(n) : t.set(n.provider.id, [n]);
      }
      return Array.from(t, ([e, t]) => ({
        category: e,
        items: t
      })).sort(zc);
    },
    current: () => {
      let e = t.current();
      return e ? $(e) : void 0;
    },
    select: (n, r) => {
      t.set({
        modelID: n.id,
        providerID: n.provider.id
      }, {
        recent: !0
      }), r !== void 0 && t.variant.set(r ?? void 0), e.onSelect();
    },
    variant: e => t.variant.current({
      providerID: e.provider.id,
      modelID: e.id
    }),
    favorites: () => t.favorite.list().filter(t => !e.provider() || t.provider.id === e.provider()),
    recent: () => t.recent().flatMap(t => t && (!e.provider() || t.provider.id === e.provider()) ? [t] : []),
    toggleFavorite: e => t.favorite.toggle({
      providerID: e.provider.id,
      modelID: e.id
    })
  };
}
function Wc(e) {
  let t = b(() => Jt(e())),
    n = b(() => new Set(t()?.providers.map(e => e.id))),
    r = e => e.canonical ?? e.id.replace(/^console-/, ``),
    i = b(() => new Set(e().filter(e => !n().has(e.provider.id)).map(e => r(e.provider))));
  return {
    name: e => {
      let r = t();
      return r && n().has(e.id) ? Xt(r, e.name) : e.name;
    },
    workspace: e => {
      let a = t();
      if (!(!a || !n().has(e.id) || !i().has(r(e)))) return a.workspace;
    }
  };
}
function Gc(e) {
  let t = new Set(e.favorites.map($)),
    n = e.recent.filter(e => !t.has($(e))),
    r = new Set([...t, ...n.map($)]);
  return [...(e.favorites.length > 0 ? [{
    category: `favorite`,
    title: e.titles.favorite,
    items: e.favorites
  }] : []), ...(n.length > 0 ? [{
    category: `recent`,
    title: e.titles.recent,
    items: n
  }] : []), ...e.groups.flatMap(e => {
    let t = e.items.filter(e => !r.has($(e)));
    return t.length > 0 ? [{
      ...e,
      items: t
    }] : [];
  })];
}
var Kc = e => Math.max(0, Math.min(1, e)),
  qc = e => Math.round(e * 1e3) / 1e3;
function Jc(e) {
  let t = me(),
    n = ln();
  return () => {
    if (!e()?.startsWith(`openai:`)) return !1;
    let r = t.location.integration.list(n().ref)?.find(e => e.id === `openai`)?.connections[0];
    return r?.type === `credential` && r.method === `oauth`;
  };
}
function Yc() {
  let e = ut();
  return [Tc(), (() => {
    var t = Ec(),
      n = t.firstChild;
    return C(t, m(en, {
      provider: {
        id: `openai`,
        name: `OpenAI`
      },
      class: `shrink-0`
    }), n), C(n, () => e.t(`dialog.model.chatgptPlan`)), C(t, m(tn, {
      href: `https://chatgpt.com/settings/usage`,
      class: `flex shrink-0 items-center gap-1 rounded-sm text-v2-text-text-muted no-underline hover:text-v2-text-text-base focus-visible:outline focus-visible:outline-2`,
      get children() {
        return [M(() => e.t(`dialog.model.chatgptManageUsage`)), m(J, {
          name: `arrow-up-right`,
          size: `small`
        })];
      }
    }), null), t;
  })()];
}
function Xc(e) {
  const providerSettings = useProviderSettings();
  let t = Ge(),
    n = ut(),
    r = Uc({
      model: e.model,
      provider: () => e.provider,
      onSelect: () => t.close()
    }),
    c = Wc(r.all),
    f = Jc(r.current),
    p = Hs({
      refresh: !0
    }),
    [h, g] = Te({
      search: ``,
      navigated: !1
    }),
    [v, x] = l(Ks()),
    [S, T] = Te({}),
    E,
    O,
    k,
    j,
    P,
    F = b(() => {
      let e = r.groups(r.models(h.search));
      return h.search.trim() ? e : Gc({
        groups: e,
        favorites: r.favorites(),
        recent: r.recent(),
        titles: {
          favorite: n.t(`dialog.model.favorites`),
          recent: n.t(`dialog.model.recent`)
        }
      });
    }),
    I = b(() => F().flatMap(e => e.items.map(t => ({
      id: $(t),
      item: t,
      group: e
    })))),
    L = b(() => new Map(I().map(e => [e.id, e.item]))),
    R = b(() => new Set(r.favorites().map($))),
    z = e => L().get(e),
    V = b(() => tc(v())),
    H = () => {
      let e = V();
      return e ? z(e) : void 0;
    },
    ee = e => Effort.levelIDs(e.variants),
    te = e => R().has($(e)),
    ne = e => $(e) in S ? S[$(e)] ?? void 0 : r.variant(e),
    re = (e, t) => r.select(e, t === void 0 ? S[$(e)] : t),
    ie = e => {
      g({
        search: e,
        navigated: !1
      }), W({
        type: `keyboard`
      });
    },
    ae = async () => {
      let {
        DialogManageModels: e
      } = await Ct(async () => {
        let {
          DialogManageModels: e
        } = await import(`./manage-DOmGYh4k.js`);
        return {
          DialogManageModels: e
        };
      }, __vite__mapDeps([86, 1, 2, 3, 4, 21, 22, 29, 27, 26, 30, 31, 32, 33, 34, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 35, 36, 37, 20, 42, 43, 47, 48, 87, 41, 66, 67, 74, 58, 59, 75, 76, 88, 89, 81, 56, 57, 82, 90, 25, 28, 38, 39, 18, 40, 19, 44, 45, 46, 49, 50, 51, 52, 53, 54, 91, 68, 69, 83, 72, 73, 23, 24, 55, 60, 61, 62, 63, 64, 65, 70, 71, 77, 78, 79, 80, 84, 92, 93, 94, 95, 96, 97, 98, 99]));
      t.show(() => m(e, {}));
    },
    oe = ln(),
    se = async () => {
      let {
        DialogConnectProvider: n
      } = await Ct(async () => {
        let {
          DialogConnectProvider: e
        } = await import(`./dialog-Dvko5aem.js`).then(e => e.n);
        return {
          DialogConnectProvider: e
        };
      }, __vite__mapDeps([91, 2, 1, 3, 25, 4, 21, 22, 6, 7, 26, 27, 28, 29, 30, 31, 32, 33, 34, 8, 9, 10, 11, 12, 13, 5, 14, 15, 16, 17, 35, 36, 37, 38, 39, 18, 40, 19, 41, 20, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 66, 67, 68, 69, 83, 56, 57, 72, 58, 73, 74, 59, 75, 76, 87, 88, 89, 23, 24, 55, 60, 61, 62, 63, 64, 65, 70, 71, 77, 78, 79, 80, 81, 82, 84, 90, 92, 93, 94, 95, 96, 97, 98]));
      t.show(() => m(n, {
        get directory() {
          return oe().directory;
        },
        get selection() {
          return e.model;
        }
      }));
    },
    ce = () => O?.isConnected ? O.getBoundingClientRect() : void 0,
    le = e => {
      let t = k?.querySelector(`[data-slot="search-list-row"][data-option-key="${CSS.escape(e)}"]`);
      if (t?.closest(`[data-slot="dialog-container"]`)) return ic(t.getBoundingClientRect(), t.closest(`[data-dialog-layer]`)?.getBoundingClientRect(), n.direction() === `rtl`);
    },
    W = e => {
      let t = qs(i(v), e);
      x(t.state), t.effects.forEach(ue);
    },
    ue = e => {
      if (e.type === `activate`) return E?.setActive(e.id);
      if (e.type === `cancel`) return clearTimeout(j);
      if (e.type === `schedule`) {
        clearTimeout(j), j = setTimeout(() => {
          if (e.kind === `open`) return W({
            type: `open.due`,
            attempt: e.attempt
          });
          if (e.kind === `aim`) return W({
            type: `aim.due`,
            attempt: e.attempt,
            point: P
          });
          W({
            type: `warm.expired`,
            attempt: e.attempt
          });
        }, e.delayMs);
        return;
      }
      let t = le(e.id);
      W({
        type: `placed`,
        attempt: e.attempt,
        position: t
      });
      let n = t ? ce() : void 0;
      if (!t || !n) return;
      let r = ac(t, {
        x: n.left,
        y: n.top
      });
      r !== t && W({
        type: `placed`,
        attempt: e.attempt,
        position: r
      });
    },
    de = 0,
    G;
  s(() => {
    clearTimeout(j), de && cancelAnimationFrame(de), W({
      type: `disposed`
    });
  }), He(document, `pointermove`, e => {
    P = {
      x: e.clientX,
      y: e.clientY
    };
  });
  let fe = () => {
      if (!nc(i(v))) return;
      let e = P,
        t = e ? document.elementFromPoint(e.x, e.y)?.closest(`[data-slot="search-list-row"]`) : void 0,
        n = t?.dataset.optionKey;
      W({
        type: `scrolled`,
        target: e && t && n && k?.contains(t) ? {
          id: n,
          point: e
        } : void 0
      });
    },
    pe = () => {
      let e = k?.querySelector(`[data-slot="search-list-scroll"]`);
      if (!e) return;
      let t = e.getBoundingClientRect().top,
        n = [...e.querySelectorAll(`[data-slot="search-list-header"]`)],
        r = n.map(e => e.getBoundingClientRect().top - t),
        i = r.findLastIndex(e => e < .5),
        a = e => e?.querySelector(`[data-slot="model-dialog-header-label"]`) ?? void 0,
        o = n.map((e, t) => {
          let i = a(e),
            o = r[t + 1],
            s = a(n[t + 1]);
          return !i || o === void 0 || !s ? {
            label: i,
            opacity: 1
          } : {
            label: i,
            opacity: Kc((o + s.offsetTop - i.offsetTop - i.offsetHeight) / 16)
          };
        }),
        s = n[i],
        c = s?.nextElementSibling,
        l = s && c ? s.offsetHeight + 4 - (c.getBoundingClientRect().top - t) : 0;
      o.forEach(e => e.label?.style.setProperty(`opacity`, String(qc(e.opacity)))), n.forEach((e, t) => e.toggleAttribute(`data-stuck`, t === i)), s?.style.setProperty(`--model-dialog-header-fade`, String(qc(Kc(l / 16))));
    };
  _(o(I, () => {
    let e = requestAnimationFrame(pe);
    s(() => cancelAnimationFrame(e));
  })), _(() => {
    V() && !H() && W({
      type: `dismissed`
    });
  }), _(() => {
    V() && He(document, `pointermove`, e => {
      let t = e.target;
      t instanceof Element && t.closest(`[data-slot="search-list-row"]`) || t instanceof Node && O?.contains(t) || W({
        type: `pointer.outside`,
        point: {
          x: e.clientX,
          y: e.clientY
        },
        flyout: ce()
      });
    });
  });
  let me = () => k?.querySelector(`[data-slot="text-input-v2-input"]`) ?? void 0,
    he = e => e instanceof Element && !!k?.contains(e.closest(`[data-slot="text-input-v2-trailing"]`)),
    ge = e => e instanceof Node && (!!k?.closest(`[data-slot="dialog-container"]`)?.contains(e) || !!O?.contains(e));
  He(document, `mousedown`, e => {
    ge(e.target) && e.target !== me() && e.preventDefault();
  }, {
    capture: !0
  }), He(document, `focusin`, e => {
    ge(e.target) && e.target !== me() && !he(e.target) && me()?.focus({
      preventScroll: !0
    });
  }), He(window, `resize`, () => W({
    type: `dismissed`
  }));
  let _e = (e, t) => {
      if (tt(Rc, e)) {
        if (!t) return;
        e.preventDefault(), r.toggleFavorite(t.item), E?.setActive(t.id), W({
          type: `keyboard`
        });
        return;
      }
      if (e.key === `ArrowDown` || e.key === `ArrowUp` || e.key === `Home` || e.key === `End`) {
        g(`navigated`, !0), W({
          type: `keyboard`
        });
        return;
      }
      if (!(e.metaKey || e.altKey || e.ctrlKey) && (e.key === `ArrowLeft` || e.key === `ArrowRight`) && (!h.search || h.navigated)) {
        let r = t?.item;
        if (!r || ee(r).length === 0) return;
        e.preventDefault();
        let i = [void 0, ...ee(r)],
          a = e.key === `ArrowRight` == (n.direction() === `rtl`) ? -1 : 1,
          o = i.indexOf(ne(r));
        T($(r), i[(o + a + i.length) % i.length] ?? null), W({
          type: `keyboard`
        });
      }
    },
    ve = e => {
      let t = () => e.model.item,
        i = () => r.current() === $(t()),
        o = () => e.attrs[`data-active`] !== void 0;
      return (() => {
        var r = kc(),
          s = r.firstChild,
          l = s.nextSibling,
          u = l.firstChild;
        return D(r, a(() => e.attrs, {
          get "data-option-key"() {
            return e.model.id;
          },
          get "aria-current"() {
            return i() ? `true` : void 0;
          },
          onMouseMove: t => {
            if (t.movementX === 0 && t.movementY === 0) return;
            let n = O?.isConnected === !0;
            !n && G === e.model.id && E?.active()?.id === e.model.id || (G = e.model.id, W({
              type: `row.moved`,
              id: e.model.id,
              activeId: E?.active()?.id,
              point: {
                x: t.clientX,
                y: t.clientY
              },
              flyout: n ? ce() : void 0
            }));
          },
          onMouseLeave: t => {
            G === e.model.id && (G = void 0);
            let n = t.relatedTarget,
              r = n instanceof Element && n.closest(`[data-slot="search-list-row"]`) ? `row` : n instanceof Node && O?.contains(n) ? `flyout` : `outside`;
            W({
              type: `row.left`,
              into: r,
              point: {
                x: t.clientX,
                y: t.clientY
              },
              flyout: O?.isConnected ? ce() : void 0
            });
          }
        }), !1, !0), C(s, m(d, {
          get when() {
            return i();
          },
          get children() {
            return m(J, {
              name: `check`,
              size: `small`
            });
          }
        })), C(u, m(B, {
          get text() {
            return t().name;
          }
        })), C(l, m(d, {
          get when() {
            return e.model.group.title;
          },
          get children() {
            return [(() => {
              var e = Dc();
              return C(e, () => c.name(t().provider)), e;
            })(), m(d, {
              get when() {
                return c.workspace(t().provider);
              },
              children: e => m(Qt, {
                class: `shrink-0`,
                get children() {
                  return e();
                }
              })
            })];
          }
        }), null), C(l, m(d, {
          get when() {
            return gn(t());
          },
          get children() {
            return m(Qt, {
              class: `shrink-0`,
              get children() {
                return n.t(`model.tag.free`);
              }
            });
          }
        }), null), C(l, m(d, {
          get when() {
            return t().latest;
          },
          get children() {
            return m(Qt, {
              class: `shrink-0`,
              get children() {
                return n.t(`model.tag.latest`);
              }
            });
          }
        }), null), C(r, m(d, {
          get when() {
            return p(t());
          },
          children: e => m(Us, {
            get usage() {
              return e();
            }
          })
        }), null), C(r, m(d, {
          get when() {
            return o();
          },
          get children() {
            var e = Oc(),
              r = e.firstChild;
            return C(r, () => ne(t()) ?? n.t(`common.default`)), C(e, m(J, {
              name: `chevron-right`,
              size: `small`
            }), null), e;
          }
        }), null), r;
      })();
    };
  return m(It, {
    class: `command-palette model-dialog`,
    size: `large`,
    get children() {
      return [(() => {
        var e = Ac();
        return C(e, m(jt, {
          get children() {
            return n.t(`dialog.model.select.title`);
          }
        })), e;
      })(), m(Nt, {
        class: `command-palette-body`,
        get children() {
          return [(() => {
            var e = jc();
            return N(e => {
              k = e, He(e, `scroll`, () => {
                de ||= requestAnimationFrame(() => {
                  de = 0, fe(), pe();
                });
              }, {
                capture: !0,
                passive: !0
              }), He(e, `wheel`, () => W({
                type: `wheel`
              }), {
                passive: !0
              });
            }, e), C(e, m(U, {
              ref: e => E = e,
              get query() {
                return h.search;
              },
              onQuery: ie,
              get placeholder() {
                return n.t(`dialog.model.search.placeholder`);
              },
              get trailing() {
                return [m(Y, {
                  size: `small`, variant: `ghost-muted`,
                  "data-cathorizon-provider-keys-shortcut": `composer`,
                  onClick: () => { t.close(); providerSettings.open(`providers`); },
                  children: `Alterar chave`
                }), m(Kt, {
                  placement: `top`,
                  gutter: 4,
                  get value() {
                    return n.t(`command.provider.connect`);
                  },
                  ignoreSafeArea: !1,
                  get children() {
                    return m(Wt, {
                      variant: `ghost-muted`,
                      get icon() {
                        return m(J, {
                          name: `plus`,
                          size: `small`
                        });
                      },
                      get "aria-label"() {
                        return n.t(`command.provider.connect`);
                      },
                      onClick: se
                    });
                  }
                }), m(Kt, {
                  placement: `top`,
                  gutter: 4,
                  get value() {
                    return n.t(`dialog.model.manage`);
                  },
                  ignoreSafeArea: !1,
                  get children() {
                    return m(Wt, {
                      variant: `ghost-muted`,
                      get icon() {
                        return m(J, {
                          name: `outline-sliders`,
                          size: `small`
                        });
                      },
                      get "aria-label"() {
                        return n.t(`dialog.model.manage`);
                      },
                      onClick: ae
                    });
                  }
                })];
              },
              get items() {
                return I();
              },
              key: e => e.id,
              section: e => e.group.category,
              header: e => (() => {
                var t = Mc(),
                  n = t.firstChild;
                return C(n, () => e.group.title ?? c.name(e.item.provider)), C(t, m(d, {
                  get when() {
                    return M(() => !e.group.title)() && c.workspace(e.item.provider);
                  },
                  children: e => m(Qt, {
                    class: `shrink-0`,
                    get children() {
                      return e();
                    }
                  })
                }), null), t;
              })(),
              get empty() {
                return n.t(`dialog.model.empty`);
              },
              onSelect: e => re(e.item),
              onKeyDown: _e,
              children: (e, t) => m(ve, {
                get model() {
                  return e();
                },
                attrs: t
              })
            })), e;
          })(), m(d, {
            get when() {
              return f();
            },
            get children() {
              return m(Yc, {});
            }
          })];
        }
      }), m(d, {
        get when() {
          return H();
        },
        children: e => (() => {
          var t = Fc();
          return t.addEventListener(`mouseenter`, () => W({
            type: `flyout.entered`
          })), N(e => O = e, t), C(t, m(Rt, {
            get children() {
              return [m(u, {
                get each() {
                  return [void 0, ...ee(e())];
                },
                children: t => (() => {
                  var r = Ic(),
                    i = r.firstChild,
                    a = i.nextSibling;
                  return r.$$click = () => re(e(), t ?? null), r.addEventListener(`mouseleave`, e => e.currentTarget.removeAttribute(`data-highlighted`)), r.addEventListener(`mouseenter`, e => e.currentTarget.setAttribute(`data-highlighted`, ``)), C(i, () => t ?? n.t(`common.default`)), C(a, m(J, {
                    name: `check`,
                    size: `small`
                  })), y(n => {
                    var i = ne(e()) === t,
                      o = ne(e()) === t ? `` : void 0,
                      s = ne(e()) === t ? `` : void 0;
                    return i !== n.e && w(r, `aria-checked`, n.e = i), o !== n.t && w(r, `data-checked`, n.t = o), s !== n.a && w(a, `data-checked`, n.a = s), n;
                  }, {
                    e: void 0,
                    t: void 0,
                    a: void 0
                  }), r;
                })()
              }), Nc(), (() => {
                var t = Pc(),
                  i = t.firstChild;
                return t.$$click = () => {
                  r.toggleFavorite(e()), W({
                    type: `dismissed`
                  });
                }, t.addEventListener(`mouseleave`, e => e.currentTarget.removeAttribute(`data-highlighted`)), t.addEventListener(`mouseenter`, e => e.currentTarget.setAttribute(`data-highlighted`, ``)), C(i, (() => {
                  var t = M(() => !!te(e()));
                  return () => t() ? n.t(`dialog.model.unfavorite`) : n.t(`dialog.model.favorite`);
                })()), C(t, m(qt, {
                  get keys() {
                    return Qe(`mod+f`, n.t);
                  },
                  variant: `neutral`,
                  class: `shrink-0`
                }), null), t;
              })(), Nc(), m(Ps, {
                get model() {
                  return e();
                },
                get provider() {
                  return M(() => !!c.workspace(e().provider))() ? e().provider.name : c.name(e().provider);
                },
                compact: !0,
                standalone: !0,
                get usage() {
                  return p(e());
                }
              })];
            }
          })), y(e => {
            var n = `${rc(v())?.left ?? 0}px`,
              r = `${rc(v())?.top ?? 0}px`;
            return n !== e.e && A(t, `left`, e.e = n), r !== e.t && A(t, `top`, e.t = r), e;
          }, {
            e: void 0,
            t: void 0
          }), t;
        })()
      })];
    }
  });
}
k([`click`]);
var Zc = () => {
    let e = F(),
      t = ln(),
      n = re(),
      r = b(() => n.scope),
      i = b(() => _t(t().directory)),
      a = b(() => rt.from(r(), at.fromRoute(i())));
    return {
      params: e,
      sessionKey: b(() => rt.from(r(), at.fromRoute(i(), e.id))),
      workspaceKey: a
    };
  },
  Qc = () => {
    let e = ce(),
      t = ve(),
      {
        params: n,
        sessionKey: r,
        workspaceKey: i
      } = Zc(),
      a = re(),
      o = b(() => {
        if (n.id) return t.sessionTab(Tt.key(a.server), n.id);
      }),
      s = {
        sideOpened: () => t.region(o(), `side`),
        setSideOpened: e => t.setRegion(o(), `side`, e),
        bottomOpened: () => t.region(o(), `bottom`, !0),
        setBottomOpened: e => t.setRegion(o(), `bottom`, e),
        sessionWidth: () => t.regionSize(o(), `sessionWidth`),
        setSessionWidth: e => t.setRegionSize(o(), `sessionWidth`, e),
        bottomHeight: () => t.regionSize(o(), `bottomHeight`),
        setBottomHeight: e => t.setRegionSize(o(), `bottomHeight`, e),
        splitRatio: () => t.regionSize(o(), `splitRatio`),
        setSplitRatio: e => t.setRegionSize(o(), `splitRatio`, e)
      };
    return {
      params: n,
      sessionKey: r,
      workspaceKey: i,
      tabKey: b(() => {
        let e = o();
        return e && H(e);
      }),
      tabs: b(() => e.tabs(r)),
      view: b(() => e.view(r, s))
    };
  };
function $c() {
  return {
    status: `idle`,
    issued: 0
  };
}
function el(e, t) {
  if (t.type === `reload.requested`) {
    if (e.status === `reloading`) return {
      state: e,
      effects: []
    };
    let t = e.issued + 1;
    return {
      state: {
        status: `reloading`,
        attempt: t
      },
      effects: [{
        type: `toast.pending.show`
      }, {
        type: `reload.run`,
        attempt: t
      }]
    };
  }
  return e.status !== `reloading` || e.attempt !== t.attempt ? {
    state: e,
    effects: []
  } : {
    state: {
      status: `idle`,
      issued: e.attempt
    },
    effects: [{
      type: `toast.pending.dismiss`
    }, t.type === `reload.succeeded` ? {
      type: `toast.succeeded`
    } : {
      type: `toast.failed`,
      cause: t.cause
    }]
  };
}
var tl = e => t => ({
    ...t,
    category: e
  }),
  nl = (e = {}) => {
    let t = $e(),
      n = Ge(),
      r = ut(),
      i = $r(),
      a = ln(),
      {
        params: o
      } = Qc(),
      s = me(),
      c = re(),
      l = e.model ?? i.model,
      u = tl(r.t(`command.category.model`)),
      d = tl(r.t(`command.category.agent`)),
      f = tl(r.t(`command.category.provider`)),
      p = tl(r.t(`command.category.view`)),
      h = tl(r.t(`command.category.server`)),
      g = async () => {
        let {
          DialogConnectProvider: e
        } = await Ct(async () => {
          let {
            DialogConnectProvider: e
          } = await import(`./dialog-Dvko5aem.js`).then(e => e.n);
          return {
            DialogConnectProvider: e
          };
        }, __vite__mapDeps([91, 2, 1, 3, 25, 4, 21, 22, 6, 7, 26, 27, 28, 29, 30, 31, 32, 33, 34, 8, 9, 10, 11, 12, 13, 5, 14, 15, 16, 17, 35, 36, 37, 38, 39, 18, 40, 19, 41, 20, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 66, 67, 68, 69, 83, 56, 57, 72, 58, 73, 74, 59, 75, 76, 87, 88, 89, 23, 24, 55, 60, 61, 62, 63, 64, 65, 70, 71, 77, 78, 79, 80, 81, 82, 84, 90, 92, 93, 94, 95, 96, 97, 98]));
        n.show(() => m(e, {
          get directory() {
            return a().directory;
          },
          selection: l
        }));
      },
      _ = $c(),
      v,
      y = e => {
        let t = el(_, e);
        _ = t.state, t.effects.forEach(e => {
          if (e.type === `reload.run`) return void c.api.location.reload().then(() => y({
            type: `reload.succeeded`,
            attempt: e.attempt
          }), t => y({
            type: `reload.failed`,
            attempt: e.attempt,
            cause: t
          }));
          if (e.type === `toast.pending.show`) return void (v = te({
            variant: `loading`,
            title: r.t(`command.config.reload.pending`),
            persistent: !0
          }));
          if (e.type === `toast.pending.dismiss`) {
            v !== void 0 && Je.dismiss(v), v = void 0;
            return;
          }
          if (e.type === `toast.succeeded`) return void te({
            variant: `success`,
            title: r.t(`command.config.reload.done`)
          });
          te({
            variant: `error`,
            title: r.t(`command.config.reload.failed`),
            description: ae(e.cause, r.t)
          });
        });
      },
      b = () => {
        n.show(() => m(Xc, {
          model: l
        }));
      },
      x = async () => {
        let {
            DialogUsage: e
          } = await Ct(async () => {
            let {
              DialogUsage: e
            } = await import(`./dialog-CBxp8rri.js`);
            return {
              DialogUsage: e
            };
          }, __vite__mapDeps([100, 1, 2, 3, 25, 4, 21, 22, 6, 7, 26, 27, 28, 29, 30, 31, 32, 33, 34, 8, 9, 10, 11, 12, 13, 5, 14, 15, 16, 17, 35, 36, 37, 38, 39, 18, 40, 19, 41, 20, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 68, 69, 101])),
          t = l.current(),
          r = o.id ? s.session.message.list(o.id)?.findLast(e => e.type === `assistant`) : void 0;
        n.show(() => m(e, {
          get location() {
            return a().ref;
          },
          get model() {
            return t && {
              providerID: t.provider.id,
              modelID: t.id,
              name: t.name
            };
          },
          get credits() {
            return M(() => r?.type === `assistant`)() && r.error?.status === 402;
          },
          onSwitchModel: b
        }));
      };
    t.register(`composer`, () => [u({
      id: `model.choose`,
      title: r.t(`command.model.choose`),
      description: r.t(`command.model.choose.description`),
      keybind: `mod+'`,
      slash: `model`,
      onSelect: b
    }), u({
      id: `model.variant.cycle`,
      title: r.t(`command.model.variant.cycle`),
      description: r.t(`command.model.variant.cycle.description`),
      keybind: `shift+mod+d`,
      onSelect: () => l.variant.cycle()
    }), p({
      id: `usage.view`,
      title: r.t(`command.usage.view`),
      description: r.t(`command.usage.view.description`),
      onSelect: () => void x()
    }), f({
      id: `provider.connect`,
      title: r.t(`command.provider.connect`),
      description: r.t(`command.provider.connect.description`),
      slash: `connect`,
      onSelect: g
    }), h({
      id: `config.reload`,
      title: r.t(`command.config.reload`),
      description: r.t(`command.config.reload.description`),
      slash: `reload`,
      onSelect: () => y({
        type: `reload.requested`
      })
    }), d({
      id: `agent.cycle`,
      title: r.t(`command.agent.cycle`),
      description: r.t(`command.agent.cycle.description`),
      keybind: `mod+.`,
      slash: `agent`,
      disabled: !i.agent.visible(),
      onSelect: () => i.agent.move(1)
    }), d({
      id: `agent.cycle.reverse`,
      title: r.t(`command.agent.cycle.reverse`),
      description: r.t(`command.agent.cycle.reverse.description`),
      keybind: `shift+mod+.`,
      disabled: !i.agent.visible(),
      onSelect: () => i.agent.move(-1)
    })]);
  };
function rl(e, t) {
  return JSON.stringify([e, t]);
}
function il(e, t, n) {
  let r = t.get(e);
  if (!r) return e;
  if (sl(r)) return;
  let i = [...t.values()],
    a = Yt(i),
    o = r.integrationID === `opencode` && a ? Xt(a, r.name) : r.name;
  if (r.integrationID !== `opencode` || !r.canonical) return o;
  let s = n && new Set(n);
  return i.some(e => !sl(e) && e.integrationID !== `opencode` && (!s || s.has(e.id)) && (e.integrationID ?? e.id) === r.canonical) ? `CatHorizon / ${o}` : o;
}
function al(e, t) {
  let n = t && new Set(t),
    r = [...e.values()].filter(e => !n || n.has(e.id)).flatMap(n => {
      let r = il(n.id, e, t);
      return Object.values(n.models).map(e => {
        let t = e.name.replace(`(latest)`, ``).trim();
        return {
          key: rl(n.id, e.id),
          providerID: n.id,
          modelID: e.id,
          provider: r,
          model: t,
          text: r ? `${r} / ${t}` : t
        };
      });
    }),
    i = Map.groupBy(r, e => e.text);
  return new Map(r.map(e => {
    let t = i.get(e.text) ?? [],
      n = t.some(t => t.providerID !== e.providerID) ? e.providerID : e.provider,
      r = t.filter(t => t.providerID === e.providerID).map(e => e.modelID),
      a = r.length > 1 ? e.modelID.slice(ol(r)).replace(/^[-_./:]+/, ``) : ``;
    return [e.key, {
      provider: n,
      model: a ? `${e.model} (${a})` : e.model
    }];
  }));
}
function ol(e) {
  let t = e[0] ?? ``,
    n = e => !!e && /[-_./:]/.test(e),
    r = t => t === 0 || e.every(e => t === e.length || n(e[t]) || n(e[t - 1])),
    i = t.split(``).findIndex((t, n) => e.some(e => e[n] !== t)),
    a = i === -1 ? t.length : i;
  return Array.from({
    length: a + 1
  }, (e, t) => a - t).find(r) ?? 0;
}
function sl(e) {
  return e.id === `opencode` && (!e.integrationID || e.integrationID === `opencode`);
}
function cl(e = {}) {
  let t = $r(),
    n = ln(),
    r = me(),
    i = hn(() => n().directory),
    a = W().models,
    o = b(() => al(i.all(), i.connected().map(e => e.id))),
    s = () => !(e.model ?? t.model).ready() || r.location.agent.list({
      directory: n().directory
    }) === void 0 || !i.ready(),
    c = b(() => {
      if (!s()) return;
      let n = (e.model ?? t.model).preview?.();
      if (!n) return;
      let o = (i.ready() ? [{
        all: i.all(),
        connected: i.connected().map(e => e.id)
      }] : [void 0, ...r.session.list().map(e => e.location)].map(e => {
        let t = r.location.provider.list(e),
          n = r.location.model.list(e);
        if (!t || !n) return;
        let i = ee(t, n);
        return {
          all: i.all,
          connected: i.connected
        };
      })).map(e => e && {
        ...e,
        model: e.all.get(n.model.providerID)?.models[n.model.modelID]
      }).find(e => !!e?.model);
      if (!o?.model) return;
      let c = Effort.levelIDs(o.model.variants);
      return {
        provider: il(n.model.providerID, o.all, o.connected),
        model: o.model.name.replace(`(latest)`, ``).trim(),
        label: al(o.all, o.connected).get(rl(n.model.providerID, n.model.modelID)),
        variants: c,
        variant: fr({
          variants: c,
          selected: n.selected,
          configured: void 0,
          preferred: a.store.variant?.[`${n.model.providerID}/${n.model.modelID}`]
        }) ?? `default`
      };
    });
  return b(() => {
    let a = e.model ?? t.model,
      l = a.key();
    return {
      agents: {
        available: fe(r.location.agent.list({
          directory: n().directory
        }) ?? []),
        options: t.agent.list().map(e => e.name),
        current: t.agent.current()?.name ?? ``,
        visible: t.agent.visible(),
        select: t.agent.set
      },
      model: {
        selection: a,
        providerName: l && il(l.providerID, i.all(), i.connected().map(e => e.id)),
        label: l && o().get(rl(l.providerID, l.modelID)),
        paid: i.paid().length > 0,
        loading: s(),
        preview: c()
      }
    };
  });
}
function ll(e) {
  let t = ln(),
    n = vn(),
    r = $r(),
    i = un(),
    a = Pr(),
    [s, c] = Te({});
  _(o(() => e.agent()?.name, (e, t) => {
    !e || !t || e === t || p(() => {
      let n = i.model.current();
      c(t, n ? {
        providerID: n.providerID,
        modelID: n.modelID
      } : void 0), i.model.set(s[e] ? {
        ...s[e]
      } : void 0);
    });
  }));
  let l = hn(() => t().directory),
    u = b(() => new Set(l.connected().map(e => e.id))),
    d = e => !!l.all().get(e.providerID)?.models[e.modelID] && u().has(e.providerID),
    f = () => n.recent.list().find(d),
    m = () => l.connected().flatMap(e => {
      let t = Object.values(e.models)[0]?.id;
      return t ? [{
        providerID: e.id,
        modelID: t
      }] : [];
    })[0],
    h = () => {
      if (a.ready()) return [i.model.current(), e.agent()?.model, a(), f(), m()].find(e => !!e && d(e));
    },
    g = () => {
      let e = h();
      return e ? n.find(e) : void 0;
    },
    v = b(() => n.recent.list().map(n.find).filter(e => !!e)),
    y = b(() => n.favorite.list().map(n.find).filter(e => !!e)),
    x = {
      trackSessionCommit: r.model.trackSessionCommit,
      remembered: () => Object.fromEntries(Object.entries(s).flatMap(([e, t]) => t ? [[e, {
        providerID: t.providerID,
        modelID: t.modelID,
        variant: or
      }]] : [])),
      ready: Object.assign(() => n.ready() && a.ready(), {
        promise: n.ready.promise
      }),
      key: h,
      current: g,
      recent: v,
      favorite: {
        list: y,
        toggle: n.favorite.toggle
      },
      list: n.list,
      cycle(e) {
        let t = v(),
          n = g();
        if (!n) return;
        let r = t.findIndex(e => e.provider.id === n.provider.id && e.id === n.id),
          i = t[r === -1 ? e === 1 ? 0 : t.length - 1 : (r + e + t.length) % t.length];
        i && x.set({
          providerID: i.provider.id,
          modelID: i.id
        });
      },
      set(e, t) {
        p(() => {
          if (e && !d(e)) return;
          let r = g(),
            a = e && r?.provider.id === e.providerID && r.id === e.modelID;
          i.model.set(e ? {
            ...e,
            variant: !a ? void 0 : Effort.automatic() ? i.model.current()?.variant : x.variant.current() ?? null
          } : void 0), e && (n.setVisibility(e, !0), t?.recent && n.recent.push(e));
        });
      },
      visible: n.visible,
      setVisibility: n.setVisibility,
      variant: {
        configured(t = g()) {
          let n = e.agent();
          if (!n || !t) return;
          let r = a();
          return ur({
            agent: {
              model: n.model,
              variant: n.variant
            },
            model: {
              providerID: t.provider.id,
              modelID: t.id,
              variants: t.variants
            }
          }) ?? ur({
            agent: {
              model: r,
              variant: r?.variant
            },
            model: {
              providerID: t.provider.id,
              modelID: t.id,
              variants: t.variants
            }
          });
        },
        current(e) {
          let t = e ? n.find(e) : g(),
            r = !e || g()?.provider.id === e.providerID && g()?.id === e.modelID,
            a = i.model.current();
          return fr({
            variants: Effort.levelIDs(t?.variants),
            selected: r && a && d(a) ? cr(a.variant) : or,
            configured: this.configured(t),
            preferred: t ? n.variant.get({
              providerID: t.provider.id,
              modelID: t.id
            }) : void 0
          });
        },
        list() {
          return Effort.levelIDs(g()?.variants);
        },
        set(e, tier) {
          p(() => {
            let t = g();
            if (!t || e !== undefined && !Effort.levelIDs(t.variants).includes(e)) return;
            Effort.setTier(tier);
            i.model.set({
              providerID: t.provider.id,
              modelID: t.id,
              variant: e ?? null
            });
            n.variant.set({
              providerID: t.provider.id,
              modelID: t.id
            }, e);
          });
        },
        cycle() {
          Effort.cycle(this);
        }
      }
    };
  return x;
}
async function ul(e) {
  let t = e.project ?? (await e.api.location.get({
      location: {
        directory: e.directory
      }
    })).project,
    n = await e.api.worktree.create({
      projectID: t.id,
      from: t.canonical,
      branch: e.branch
    });
  return await e.data.location.syncInfo({
    directory: n.directory
  }), n.directory;
}
var dl = Object.freeze({
    kind: `none`
  }),
  fl = Object.freeze({
    type: `show`
  }),
  pl = Object.freeze({
    type: `hide`,
    exit: dl
  }),
  ml = Object.freeze({
    type: `transition.ended`
  }),
  hl = Object.freeze({
    type: `element.changed`
  }),
  gl = Object.freeze({
    type: `reduced`
  }),
  _l = Object.freeze({
    type: `disposed`
  }),
  vl = Object.freeze({
    status: `disposed`
  });
function yl(e) {
  return e ? {
    status: `present`,
    attempt: 0,
    started: `none`
  } : {
    status: `hidden`,
    attempt: 0
  };
}
function bl(e, t) {
  return e.status === `disposed` ? e : t.type === `disposed` ? vl : t.type === `show` ? e.status === `present` ? e : {
    status: `present`,
    attempt: e.attempt,
    started: `none`
  } : e.status === `hidden` ? e : t.type === `hide` ? xl(e, t.exit) : e.status === `present` ? t.type === `animation.started` ? kl(t.current, t.name) && e.started !== t.current ? {
    status: `present`,
    attempt: e.attempt,
    started: t.current
  } : e : t.type === `element.changed` ? e.started === `none` ? e : {
    status: `present`,
    attempt: e.attempt,
    started: `none`
  } : e : t.type === `animation.ended` ? e.kind !== `animation` || !kl(e.names, t.name) || kl(e.ignore, t.name) ? e : Sl(e) : t.type === `transition.ended` ? e.kind === `transition` ? Sl(e) : e : t.type === `timeout` ? t.attempt === e.attempt ? {
    status: `hidden`,
    attempt: e.attempt
  } : e : t.type === `element.changed` || t.type === `reduced` ? {
    status: `hidden`,
    attempt: e.attempt
  } : e;
}
function xl(e, t) {
  return t.kind === `none` ? {
    status: `hidden`,
    attempt: e.attempt
  } : e.status === `hiding` ? e : {
    status: `hiding`,
    attempt: e.attempt + 1,
    kind: t.kind,
    names: t.kind === `animation` ? t.names : `none`,
    ignore: e.started,
    timeoutMs: t.timeoutMs,
    pending: t.count
  };
}
function Sl(e) {
  return e.pending <= 1 ? {
    status: `hidden`,
    attempt: e.attempt
  } : (e.pending--, e);
}
function Cl(e) {
  return e.status === `disposed` ? `hidden` : e.status;
}
function wl(e) {
  return e.value === void 0 ? {
    status: `hidden`,
    attempt: 0,
    identity: e.identity,
    value: void 0,
    animate: !1
  } : {
    status: `shown`,
    attempt: 0,
    identity: e.identity,
    value: e.value,
    animate: !1,
    shownAt: e.now
  };
}
function Tl(e, t) {
  if (t.type === `linger.elapsed`) return e.status !== `lingering` || t.attempt !== e.attempt ? e : {
    status: `hidden`,
    attempt: e.attempt,
    identity: e.identity,
    value: e.value,
    animate: !0
  };
  if (t.hasIdentity && e.identity !== t.identity) {
    let n = e.attempt + 1;
    return t.value === void 0 ? {
      status: `hidden`,
      attempt: n,
      identity: t.identity,
      value: void 0,
      animate: !1
    } : {
      status: `shown`,
      attempt: n,
      identity: t.identity,
      value: t.value,
      animate: !1,
      shownAt: t.now
    };
  }
  if (e.status === `hidden`) return t.value === void 0 ? e : {
    status: `shown`,
    attempt: e.attempt,
    identity: e.identity,
    value: t.value,
    animate: !0,
    shownAt: t.now
  };
  if (t.value !== void 0) return e.status === `shown` && Object.is(e.value, t.value) ? e : {
    status: `shown`,
    attempt: e.attempt,
    identity: e.identity,
    value: t.value,
    animate: e.animate,
    shownAt: e.shownAt
  };
  if (e.status === `lingering`) return e;
  let n = t.minimumDuration - (t.now - e.shownAt);
  return n > 0 ? {
    status: `lingering`,
    attempt: e.attempt + 1,
    identity: e.identity,
    value: e.value,
    animate: e.animate,
    shownAt: e.shownAt,
    delayMs: n
  } : {
    status: `hidden`,
    attempt: e.attempt,
    identity: e.identity,
    value: e.value,
    animate: !0
  };
}
function El(e) {
  return e.status === `shown` || e.status === `lingering`;
}
function Dl(e) {
  return e.animate;
}
function Ol(e) {
  return e.value;
}
function kl(e, t) {
  if (!t || t === `none` || !e || e === `none`) return !1;
  let n = 0;
  for (; n <= e.length;) {
    let r = e.indexOf(`,`, n),
      i = r === -1 ? e.length : r,
      a = n,
      o = i;
    for (; a < o && e.charCodeAt(a) <= 32;) a++;
    for (; o > a && e.charCodeAt(o - 1) <= 32;) o--;
    if (o - a === t.length && e.startsWith(t, a)) return !0;
    if (r === -1) return !1;
    n = r + 1;
  }
  return !1;
}
function Al(e, t) {
  return e.split(`,`).map(e => e.trim()).filter(e => e && e !== `none` && !kl(t, e)).length;
}
function jl(e, t) {
  let n = t.split(`,`).map(Ml);
  return Math.max(0, ...e.split(`,`).map((e, t) => Ml(e) + n[t % n.length]));
}
function Ml(e) {
  let t = e.trim(),
    n = Number.parseFloat(t);
  return Number.isFinite(n) ? t.endsWith(`ms`) ? n : n * 1e3 : 0;
}
function Nl(e) {
  let t = yl(i(e.show)),
    [n, r] = l(Cl(t)),
    a = null,
    o,
    c = {
      type: `animation.started`,
      name: ``,
      current: ``
    },
    u = {
      type: `animation.ended`,
      name: ``
    },
    d = e => {
      let n = t,
        i = bl(n, e);
      if (i !== n) {
        if (t = i, n.status === `hiding` && (clearTimeout(o), o = void 0), i.status === `hiding`) {
          let e = i.attempt;
          o = setTimeout(() => d({
            type: `timeout`,
            attempt: e
          }), i.timeoutMs);
        }
        i.status !== `disposed` && r(Cl(i));
      }
    },
    f = e => {
      let n = a;
      !n || e.target !== n || t.status !== `present` || (c.name = e.animationName, c.current = getComputedStyle(n).animationName || `none`, d(c));
    },
    p = e => {
      e.target === a && (u.name = e.animationName, d(u));
    },
    m = e => {
      e.target === a && d(ml);
    },
    h = e => {
      e.removeEventListener(`animationstart`, f), e.removeEventListener(`animationend`, p), e.removeEventListener(`animationcancel`, p), e.removeEventListener(`transitionend`, m), e.removeEventListener(`transitioncancel`, m);
    };
  return _(() => {
    let t = e.element();
    if (t === a) return;
    let n = a;
    n && h(n), a = t, t?.addEventListener(`animationstart`, f), t?.addEventListener(`animationend`, p), t?.addEventListener(`animationcancel`, p), t?.addEventListener(`transitionend`, m), t?.addEventListener(`transitioncancel`, m), n && i(() => d(hl));
  }), _(() => {
    let n = e.show(),
      r = e.instant?.() ?? !1;
    i(() => {
      if (n) return d(fl);
      if (r || Ye()) return d(pl);
      t.status === `present` && d({
        type: `hide`,
        exit: Pl(a, t.started)
      });
    });
  }), s(Xe(() => {
    Ye() && d(gl);
  })), s(() => {
    a && h(a), a = null, d(_l);
  }), {
    present: () => n() !== `hidden`,
    state: n
  };
}
function Pl(e, t) {
  if (!e?.isConnected) return dl;
  let n = getComputedStyle(e);
  if (n.display === `none`) return dl;
  let r = n.animationName || `none`,
    i = Al(r, t);
  if (i > 0) return {
    kind: `animation`,
    names: r,
    count: i,
    timeoutMs: Fl(jl(n.animationDuration, n.animationDelay))
  };
  let a = jl(n.transitionDuration, n.transitionDelay);
  if (a <= 0 || !n.transitionProperty || n.transitionProperty === `none`) return dl;
  let o = `getAnimations` in e ? e.getAnimations().filter(e => `transitionProperty` in e).length : 1;
  return o === 0 ? dl : {
    kind: `transition`,
    count: o,
    timeoutMs: Fl(a)
  };
}
function Fl(e) {
  return (e > 0 ? e : 250) + 50;
}
var Il = x(`<span class="gb-jb-label whitespace-nowrap text-[12px]">Auto JB`),
  Ll = x(`<span class="gb-jb-track relative flex h-3.5 w-6 shrink-0 items-center rounded-full border border-current/30 transition-all duration-200"aria-hidden=true><span class="gb-jb-knob absolute h-2.5 w-2.5 rounded-full bg-current transition-transform duration-200">`),
  Rl = x(`<span class="shrink-0 text-[11px] font-semibold text-[#ff2a3e]">✓`),
  zl = x(`<span class="flex min-w-0 flex-1 flex-col gap-0.5"><span class="flex items-center justify-between gap-2 text-[12px] font-medium"><span class=truncate>Auto </span></span><span class="text-[11px] leading-snug opacity-60">`),
  Bl = x(`<span>`),
  Vl = x(`<span> (/jb)`),
  Hl = x(`<div class=gb-seg-pill>`),
  Ul = x(`<span class="truncate font-mono text-[10px] leading-snug opacity-60">`),
  Wl = x(`<span class="flex min-w-0 flex-1 flex-col gap-0.5"><span class="flex items-center justify-between gap-2 text-[12px] font-medium"><span class=truncate>`),
  Gl = x(`<span class="flex min-w-0 flex-1 flex-col gap-0.5"><span class="flex items-center justify-between gap-2 text-[12px] font-medium"><span class=truncate></span></span><span class="text-[11px] leading-snug opacity-60">`),
  Kl = x(`<optgroup label="Instalados em /jb">`),
  ql = x(`<optgroup label="Presets salvos">`),
  Jl = x(`<option value=custom>`),
  Yl = x(`<div class="flex items-center gap-2"><label class="text-[11px] text-v2-text-text-muted"for=autojb-preset></label><select id=autojb-preset class="h-7 min-w-0 flex-1 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2 text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus"><option value=auto></option><optgroup label="Perfis embutidos">`),
  Xl = x(`<p class="text-[11px] text-v2-text-text-muted">`),
  Zl = x(`<div class="flex items-center gap-2"><input autofocus maxlength=80 class="h-7 min-w-0 flex-1 rounded-[6px] border border-v2-border-border-muted bg-v2-background-bg-base px-2 text-[12px] text-v2-text-text-base outline-none focus:border-v2-border-border-focus">`),
  Ql = x(`<span class=text-v2-state-fg-danger>`),
  $l = x(`<div class="flex items-center justify-between text-[11px] text-v2-text-text-muted"><span> · `),
  eu = x(`<div class=flex-1>`),
  tu = x(`<div class="rounded-[6px] border border-v2-border-border-muted bg-v2-state-bg-danger/10 px-3 py-2 text-[12px] text-v2-state-fg-danger"> `),
  nu = x(`<option>`);
function ru(e) {
  let t = Et(),
    n = ut(),
    i = Ge(),
    a = ie(),
    [o, c] = l(!1),
    [f, p] = l(!1),
    [h, g] = l(!1),
    [v, x] = l(`auto`),
    [S, w] = l(!1),
    [T, E] = l([]),
    [D, O] = l([]),
    [k, A] = l(),
    [j, N] = l(!1),
    F = b(() => {
      let e = t.list.find(e => `http` in e && e.http?.url);
      return e && `http` in e ? e : void 0;
    }),
    I = (e = F()) => {
      if (!e?.http) return;
      let t = {};
      return e.http.password && (t.authorization = `Basic ${Ot({
        password: e.http.password
      })}`), t;
    },
    L = (t, n) => {
      let r = new URL(t, n);
      return e.model?.providerID && r.searchParams.set(`provider`, e.model.providerID), e.model?.modelID && r.searchParams.set(`model`, e.model.modelID), r;
    },
    R = async () => {
      let e = F();
      if (e?.http?.url) try {
        let t = await fetch(L(`/_larpcode/abliterated`, e.http.url), {
          headers: I(e)
        });
        if (!t.ok) return;
        let n = await t.json(),
          r = n.enabled === !0;
        c(r), P(r), N(n.custom === !0), x(n.selection ?? `auto`), w(n.smartAuto === !0), E(Array.isArray(n.profiles) ? n.profiles : []), O(Array.isArray(n.installed) ? n.installed : []), A(n.active), p(!0);
      } catch {}
    };
  _(() => {
    e.model?.providerID, e.model?.modelID, F() && R();
  }), r(() => {
    let e = () => void R();
    window.addEventListener(`gambiarracode:jb-updated`, e), s(() => window.removeEventListener(`gambiarracode:jb-updated`, e));
  });
  let z = async () => {
      let e = F();
      if (!e?.http?.url || h()) return;
      let t = !o();
      g(!0);
      try {
        let n = await fetch(new URL(`/_larpcode/abliterated?enabled=${+!!t}`, e.http.url), {
          method: `POST`,
          headers: I(e)
        });
        if (!n.ok) return;
        let r = await n.json();
        if (r.ok) {
          let e = r.enabled === !0;
          c(e), P(e);
        }
        p(!0);
      } finally {
        g(!1);
      }
    },
    B = async e => {
      let t = F();
      if (!(!t?.http?.url || h())) {
        g(!0);
        try {
          await fetch(new URL(`/_larpcode/abliterated/content`, t.http.url), {
            method: `POST`,
            headers: {
              ...I(t),
              "content-type": `application/json`
            },
            body: JSON.stringify({
              profile: e
            })
          }), o() || (await fetch(new URL(`/_larpcode/abliterated?enabled=1`, t.http.url), {
            method: `POST`,
            headers: I(t)
          })), await R(), window.dispatchEvent(new CustomEvent(`gambiarracode:jb-updated`));
        } finally {
          g(!1);
        }
      }
    },
    V = () => {
      let t = F();
      t?.http?.url && i.show(() => m(su, {
        get url() {
          return t.http.url;
        },
        get headers() {
          return I(t);
        },
        get model() {
          return e.model;
        },
        onSaved: () => {
          R(), window.dispatchEvent(new CustomEvent(`gambiarracode:jb-updated`));
        },
        onOpenMarketplace: () => {
          i.close(), a(`/settings?tab=marketplace`);
        }
      }));
    },
    H = b(() => {
      if (j()) return `Custom`;
      if (v() === `auto`) {
        let e = k();
        return e ? `Auto · ${e.name}` : S() ? `Auto (Smart)` : `Auto`;
      }
      if (v().startsWith(`jb:`)) {
        let e = v().slice(3);
        return D().find(t => t.slug === e)?.title ?? e;
      }
      return T().find(e => e.id === v())?.name ?? v();
    });
  return (() => {
    var e = Hl();
    return C(e, m(Y, {
      "data-slot": `larpcode-abliterated-toggle`,
      get "data-jb-active"() {
        return o() ? `true` : `false`;
      },
      type: `button`,
      variant: `ghost-muted`,
      size: `normal`,
      class: `gb-jb-toggle gap-1 px-1.5`,
      style: {
        height: `28px`
      },
      get "aria-pressed"() {
        return o();
      },
      "aria-label": `Toggle Auto JB`,
      get title() {
        return M(() => !!o())() ? `Auto JB ativo (${H()})` : `Auto JB desativado (${H()}) — clique para ativar`;
      },
      get disabled() {
        return !f() || h();
      },
      onClick: z,
      get children() {
        return [Il(), (() => {
          var e = Ll(),
            t = e.firstChild;
          return y(e => {
            var n = !!o(),
              r = !o();
            return n !== e.e && t.classList.toggle(`translate-x-2.5`, e.e = n), r !== e.t && t.classList.toggle(`translate-x-0.5`, e.t = r), e;
          }, {
            e: void 0,
            t: void 0
          }), e;
        })()];
      }
    }), null), C(e, m(X, {
      placement: `top-end`,
      gutter: 8,
      get children() {
        return [m(X.Trigger, {
          as: Y,
          type: `button`,
          variant: `ghost-muted`,
          size: `normal`,
          class: `px-0`,
          "data-slot": `autojb-profile-trigger`,
          style: {
            height: `28px`,
            width: `20px`
          },
          get disabled() {
            return !f() || h();
          },
          get "aria-label"() {
            return `Selecionar perfil Auto JB (${H()})`;
          },
          get title() {
            return `Perfil Auto JB: ${H()} — clique para trocar ou editar`;
          },
          get children() {
            return m(J, {
              name: `chevron-down`,
              size: `small`,
              class: `shrink-0 opacity-70`
            });
          }
        }), m(X.Portal, {
          get children() {
            return m(X.Content, {
              class: `gb-rich-menu min-w-[270px] max-w-[340px]`,
              style: {
                "max-height": `min(420px, var(--kb-popper-content-available-height, calc(100dvh - 16px)))`,
                overflow: `hidden`
              },
              get children() {
                const items = () => [m(X.Group, {
                  get children() {
                    return [m(X.GroupLabel, {
                      class: `px-2.5 py-1 text-[11px] opacity-65`,
                      get children() {
                        return [M(() => S() ? `Auto JB · Smart /jb` : `Auto JB · Perfis`), ` — `, M(() => H())];
                      }
                    }), m(X.Item, {
                      class: `gb-rich-menu-item`,
                      onSelect: () => void B(`auto`),
                      get children() {
                        var e = zl(),
                          t = e.firstChild,
                          n = t.firstChild;
                        n.firstChild;
                        var r = t.nextSibling;
                        return C(n, (() => {
                          var e = M(() => !!(k() && v() === `auto`));
                          return () => e() ? `(${k().name})` : ``;
                        })(), null), C(t, m(d, {
                          get when() {
                            return M(() => v() === `auto`)() && !j();
                          },
                          get children() {
                            return Rl();
                          }
                        }), null), C(r, () => S() ? `Seleciona automaticamente o JB compatível em /jb para o modelo atual.` : `Usa o perfil embutido compatível com o modelo selecionado.`), e;
                      }
                    })];
                  }
                }), m(d, {
                  get when() {
                    return D().length > 0;
                  },
                  get children() {
                    return [m(X.Separator, {
                      class: `my-1`
                    }), m(X.Group, {
                      get children() {
                        return [m(X.GroupLabel, {
                          class: `px-2.5 py-1 text-[11px] opacity-65`,
                          get children() {
                            return `${n.t(`gb.market.tab.installed`)} (${D().length})`;
                          }
                        }), m(u, {
                          get each() {
                            return D();
                          },
                          children: e => m(X.Item, {
                            class: `gb-rich-menu-item`,
                            onSelect: () => void B(`jb:${e.slug}`),
                            get children() {
                              var t = Wl(),
                                n = t.firstChild,
                                r = n.firstChild;
                              return C(r, () => e.title), C(n, m(d, {
                                get when() {
                                  return M(() => v() === `jb:${e.slug}`)() && !j();
                                },
                                get children() {
                                  return Rl();
                                }
                              }), null), C(t, m(d, {
                                get when() {
                                  return e.models.length > 0;
                                },
                                get children() {
                                  var t = Ul();
                                  return C(t, () => e.models.join(`, `)), t;
                                }
                              }), null), t;
                            }
                          })
                        })];
                      }
                    })];
                  }
                }), m(X.Separator, {
                  class: `my-1`
                }), m(X.Group, {
                  get children() {
                    return [m(X.GroupLabel, {
                      class: `px-2.5 py-1 text-[11px] opacity-65`,
                      children: `Perfis embutidos`
                    }), m(u, {
                      get each() {
                        return T();
                      },
                      children: e => m(X.Item, {
                        class: `gb-rich-menu-item`,
                        onSelect: () => void B(e.id),
                        get children() {
                          var t = Gl(),
                            n = t.firstChild,
                            r = n.firstChild,
                            i = n.nextSibling;
                          return C(r, () => e.name), C(n, m(d, {
                            get when() {
                              return M(() => v() === e.id)() && !j();
                            },
                            get children() {
                              return Rl();
                            }
                          }), null), C(i, () => e.description), t;
                        }
                      })
                    })];
                  }
                }), m(X.Separator, {
                  class: `my-1`
                }), m(X.Item, {
                  class: `gb-rich-menu-action`,
                  onSelect: V,
                  get children() {
                    return [m(J, {
                      name: `edit`,
                      size: `small`,
                      class: `shrink-0`
                    }), (() => {
                      var e = Bl();
                      return C(e, () => n.t(`user.autoJb.edit`)), e;
                    })()];
                  }
                }), m(X.Item, {
                  class: `gb-rich-menu-action`,
                  onSelect: () => {
                    const trigger = document.querySelector('[data-slot="autojb-profile-trigger"]');
                    const open = () => window.__CATHORIZON_JB_LIBRARY__?.open(trigger);
                    if (typeof requestAnimationFrame === `function`) requestAnimationFrame(open);
                    else setTimeout(open, 0);
                  },
                  get children() {
                    return `Perfis JB`;
                  }
                }), m(X.Item, {
                  class: `gb-rich-menu-action`,
                  onSelect: () => a(`/settings?tab=marketplace`),
                  get children() {
                    return [m(J, {
                      name: `grid-plus`,
                      size: `small`,
                      class: `shrink-0`
                    }), (() => {
                      var e = Vl(),
                        t = e.firstChild;
                      return C(e, () => n.t(`settings.tab.marketplace`), t), e;
                    })()];
                  }
                })];
                return m(Rt, {
                  get children() {
                    return items();
                  }
                });
              }
            });
          }
        })];
      }
    }), null), e;
  })();
}
var iu = `larpcode.autoJb.presets`;
function au() {
  try {
    let e = typeof localStorage > `u` ? null : localStorage.getItem(iu);
    if (!e) return [];
    let t = JSON.parse(e);
    return Array.isArray(t) ? t.flatMap(e => {
      if (!e || typeof e != `object`) return [];
      let t = e;
      return typeof t.id != `string` || typeof t.name != `string` || typeof t.content != `string` ? [] : [{
        id: t.id,
        name: t.name,
        content: t.content
      }];
    }) : [];
  } catch {
    return [];
  }
}
function ou(e) {
  try {
    typeof localStorage < `u` && localStorage.setItem(iu, JSON.stringify(e));
  } catch {}
}
function su(e) {
  return __ch_au(e);
}
k([`input`, `keydown`]);
var cu = x(`<svg viewBox="0 0 24 24"width=13 height=13 fill=none stroke=currentColor stroke-width=2 stroke-linecap=round stroke-linejoin=round aria-hidden=true><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"></path><path d="M19 3v4M21 5h-4">`),
  lu = x(`<span class="gb-pe-label whitespace-nowrap text-[12px]">Enhancer`),
  uu = x(`<span class="gb-pe-track relative flex h-3.5 w-6 shrink-0 items-center rounded-full border border-current/30 transition-all duration-200"aria-hidden=true><span class="gb-pe-knob absolute h-2.5 w-2.5 rounded-full bg-current transition-transform duration-200">`),
  du = x(`<svg viewBox="0 0 24 24"width=13 height=13 fill=none stroke=currentColor stroke-width=2 stroke-linecap=round stroke-linejoin=round aria-hidden=true class="shrink-0 text-[#facc15]"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z">`),
  fu = x(`<span class=flex-1>`),
  pu = x(`<span class="font-mono text-[10px] opacity-55">Ctrl+Shift+E`),
  mu = x(`<span>`),
  hu = x(`<div class=gb-seg-pill>`),
  gu = x(`<span class="shrink-0 text-[11px] font-semibold text-[#facc15]">✓`),
  _u = x(`<span class="flex min-w-0 flex-1 flex-col gap-0.5"><span class="flex items-center justify-between gap-2 text-[12px] font-medium"><span class=truncate></span></span><span class="text-[11px] leading-snug opacity-60">`),
  vu = x(`<div class=flex-1>`),
  yu = [{
    id: `auto`,
    name: `Auto (Inteligente)`,
    shortName: `Auto`,
    description: `Clarifica o pedido no seu idioma, sem acrescentar requisitos.`
  }, {
    id: `architect`,
    name: `Arquiteto / Build Pro`,
    shortName: `Build Pro`,
    description: `Organiza objetivos, componentes e restrições do projeto.`
  }, {
    id: `surgical`,
    name: `Cirúrgico / Debug`,
    shortName: `Debug`,
    description: `Separa os sintomas do comportamento esperado, sem presumir a causa.`
  }, {
    id: `ultra`,
    name: `Ultra / God Mode`,
    shortName: `Ultra`,
    description: `Estrutura o pedido em XML com as seções relevantes.`
  }];
// A new composer can mount while the previous connection is still hydrating.
// Scope the settings, including custom rules, to its actual server.
function enhancerPreferences(server) {
  const [enabled, setEnabled] = l(false);
  const [mode, setMode] = l(`auto`);
  const [modes, setModes] = l(yu);
  const [rules, setRules] = l(``);
  const [ready, setReady] = l(false);
  const [saving, setSaving] = l(false);
  const selected = b(() => modes().find(item => item.id === mode()) ?? yu[0]);
  let load, pending;
  function refresh() {
    const active = server();
    if (!active || load) return pending;
    const request = load = new AbortController();
    setSaving(true);
    pending = fetch(new URL(`/_larpcode/prompt-enhancer`, active.http.url), {
      cache: `no-store`, headers: Iu(active), signal: AbortSignal.any([request.signal, AbortSignal.timeout(6000)])
    }).then(async response => {
      const result = response.ok && await response.json();
      if (request !== load) return;
      if (result?.ok !== true || typeof result.enabled !== `boolean`) throw new Error();
      setEnabled(result.enabled);
      setMode(result.mode || `auto`);
      setModes(Array.isArray(result.modes) && result.modes.length ? result.modes : yu);
      setRules(typeof result.customInstructions === `string` ? result.customInstructions : ``);
      setReady(true);
    }).catch(() => {
      if (request === load) setReady(false);
    }).finally(() => {
      if (request === load) { load = undefined; setSaving(false); }
    });
    return pending;
  }
  _(() => {
    server();
    setReady(false);
    setEnabled(false);
    setRules(``);
    setModes(yu);
    setMode(`auto`);
    setSaving(false);
    refresh();
    s(() => { load?.abort(); load = pending = undefined; });
  });
  return { enabled, setEnabled, mode, setMode, modes, rules, setRules, ready, saving, setSaving, selected, refresh };
}
const autoSendKey = `cathorizon:enhancer:auto-send`;
const [autoSend, setAutoSend] = l((() => {
  try { return localStorage.getItem(autoSendKey) === `true`; } catch { return false; }
})());
function toggleAutoSend() {
  const next = !autoSend();
  try { localStorage.setItem(autoSendKey, String(next)); }
  catch { te({ title: `Não foi possível salvar a preferência de envio.` }); return; }
  setAutoSend(next);
}
function enhancerNotice(title) {
  te({ title });
}
function Iu(e) {
  if (!e?.http) return {};
  let t = {};
  return e.http.password && (t.authorization = `Basic ${Ot({
    password: e.http.password
  })}`), t;
}
async function Lu(e, t, n) {
  if (!e?.http?.url) return null;
  let r = await fetch(new URL(`/_larpcode/prompt-enhancer/enhance`, e.http.url), {
    method: `POST`,
    headers: {
      ...Iu(e),
      "content-type": `application/json`
    },
    body: JSON.stringify({
      text: t.text,
      mode: t.mode,
      directory: t.directory,
      sessionID: t.sessionID,
      attachmentNames: t.attachmentNames,
      force: t.force ?? !1
    }),
    signal: n
  });
  if (!r.ok) throw Object.assign(new Error(`Enhancer HTTP ${r.status}`), { status: r.status });
  return r.json();
}
async function markReviewed(server, text, sessionID, signal) {
  const response = await fetch(new URL(`/_larpcode/prompt-enhancer/enhance`, server.http.url), {
    method: `POST`,
    headers: { ...Iu(server), 'content-type': `application/json` },
    body: JSON.stringify({ text, sessionID, markOnly: true }),
    signal
  });
  return response.ok && (await response.json()).marked === true;
}
function zu(e) {
  const n = Ge(), k = e.server, A = Iu, O = () => e.busy;
  const { enabled: i, setEnabled: a, ready: o, saving: f, setSaving: p, mode: v, setMode: x,
    modes: S, rules: E, setRules: D, selected: L, refresh: j } = e.preferences;
  let N = async () => {
      let e = k();
      if (!e?.http?.url || f()) return;
      if (!o()) return j();
      let t = !i();
      p(!0);
      try {
        let n = await fetch(new URL(`/_larpcode/prompt-enhancer`, e.http.url), {
          method: `POST`,
          signal: AbortSignal.timeout(6000),
          headers: { ...A(e), 'content-type': `application/json` },
          body: JSON.stringify({ enabled: t })
        });
        if (!n.ok) throw new Error();
        let r = await n.json();
        if (!r.ok || r.enabled !== t) throw new Error();
        if (k() === e) a(r.enabled);
      } catch {
        enhancerNotice(`Não foi possível alterar o Enhancer. Tente novamente.`);
      } finally {
        if (k() === e) p(!1);
      }
    },
    P = async e => {
      let t = k();
      if (!(!t?.http?.url || f())) {
        p(!0);
        try {
          const response = await fetch(new URL(`/_larpcode/prompt-enhancer`, t.http.url), {
            method: `POST`,
            signal: AbortSignal.timeout(6000),
            headers: {
              ...A(t),
              "content-type": `application/json`
            },
            body: JSON.stringify({
              mode: e
            })
          });
          if (!response.ok || (await response.json()).mode !== e) throw new Error();
          if (k() === t) x(e);
        } catch {
          enhancerNotice(`Não foi possível salvar o modo. Tente novamente.`);
        } finally {
          if (k() === t) p(!1);
        }
      }
    },
    F = () => {
      if (!e.disabled && !f()) e.improve?.();
    };
  let I = () => {
      let e = k();
      if (!e?.http?.url) return;
      let t = e.http.url,
        r = A(e);
      n.show(() => m(Bu, {
        get initialValue() {
          return E();
        },
        onSave: async e => {
          if (k()?.http.url !== t || e.length > 16000) throw new Error();
          const response = await fetch(new URL(`/_larpcode/prompt-enhancer`, t), {
            method: `POST`,
            signal: AbortSignal.timeout(6000),
            headers: {
              ...r,
              "content-type": `application/json`
            },
            body: JSON.stringify({
              customInstructions: e
            })
          });
          if (!response.ok || (await response.json()).customInstructions !== e) throw new Error();
          if (k()?.http.url === t) D(e);
        }
      }));
    };
  return (() => {
    var t = hu();
    return C(t, m(Y, {
      "data-slot": `gambiarra-prompt-enhancer-toggle`,
      get "data-pe-active"() {
        return i() ? `true` : `false`;
      },
      type: `button`,
      variant: `ghost-muted`,
      size: `normal`,
      class: `gb-pe-toggle gap-1 px-1.5`,
      style: {
        height: `28px`
      },
      get "aria-pressed"() {
        return i();
      },
      get "aria-label"() {
        return o() ? `Prompt Enhancer` : `Recarregar configurações do Enhancer`;
      },
      get title() {
        if (!o()) return `Recarregar configurações do Enhancer`;
        return i() ? `${L().name} · ${autoSend() ? `Envio automático` : `Revisar antes de enviar`}` : `Ativar Prompt Enhancer (${L().name})`;
      },
      get disabled() {
        return e.disabled || f();
      },
      onClick: N,
      get children() {
        return [(() => {
          var e = cu();
          return y(() => w(e, `class`, O() ? `shrink-0 animate-spin` : `shrink-0`)), e;
        })(), lu(), (() => {
          var e = uu(),
            t = e.firstChild;
          return y(e => {
            var n = !!i(),
              r = !i();
            return n !== e.e && t.classList.toggle(`translate-x-2.5`, e.e = n), r !== e.t && t.classList.toggle(`translate-x-0.5`, e.t = r), e;
          }, {
            e: void 0,
            t: void 0
          }), e;
        })()];
      }
    }), null), C(t, m(X, {
      placement: `top-end`,
      gutter: 8,
      get children() {
        return [m(X.Trigger, {
          as: Y,
          type: `button`,
          variant: `ghost-muted`,
          size: `normal`,
          class: `px-0`,
          style: {
            height: `28px`,
            width: `28px`
          },
          get disabled() {
            return !o() || f() || e.disabled;
          },
          get "aria-label"() {
            return `Modo do Prompt Enhancer (${L().name})`;
          },
          get title() {
            return `Modo do Prompt Enhancer: ${L().name} — clique para trocar ou melhorar rascunho`;
          },
          get children() {
            return m(J, {
              name: `chevron-down`,
              size: `small`,
              class: `shrink-0 opacity-70`
            });
          }
        }), m(X.Portal, {
          get children() {
            return m(X.Content, {
              class: `gb-rich-menu ch-enhancer-menu`,
              get children() {
                const items = () => [m(X.Group, {
                  get children() {
                    return [m(X.GroupLabel, {
                      class: `px-2.5 py-1 text-[11px] opacity-65`,
                      get children() {
                        return [`Modo do Prompt Enhancer — `, M(() => L().shortName)];
                      }
                    }), m(u, {
                      get each() {
                        return S();
                      },
                      children: e => m(X.Item, {
                        class: `gb-rich-menu-item`,
                        onSelect: () => void P(e.id),
                        get children() {
                          var t = _u(),
                            n = t.firstChild,
                            r = n.firstChild,
                            i = n.nextSibling;
                          return C(r, () => e.name), C(n, m(d, {
                            get when() {
                              return v() === e.id;
                            },
                            get children() {
                              return gu();
                            }
                          }), null), C(i, () => e.description), t;
                        }
                      })
                    })];
                  }
                }), m(X.Separator, {
                  class: `my-1`
                }), m(d, {
                  get when() {
                    return !!e.improve;
                  },
                  get children() {
                    return m(X.Item, {
                      class: `gb-rich-menu-action`,
                      get disabled() {
                        return e.disabled || !e.getText?.().trim();
                      },
                      onSelect: () => void F(),
                      get children() {
                        return [du(), (() => {
                          var e = fu();
                          return C(e, `Melhorar rascunho agora`), e;
                        })(), pu()];
                      }
                    });
                  }
                }), m(X.Item, {
                  class: `gb-rich-menu-action ch-enhancer-send`,
                  onSelect: toggleAutoSend,
                  get children() {
                    return [m(J, { get name() { return autoSend() ? `check` : `eye`; }, size: `small` }), M(() => autoSend() ? `Envio automático: ligado` : `Envio automático: desligado`)];
                  }
                }), m(X.Item, {
                  class: `gb-rich-menu-action`,
                  onSelect: I,
                  get children() {
                    return [m(J, {
                      name: `edit`,
                      size: `small`,
                      class: `shrink-0`
                    }), (() => {
                      var e = mu();
                      return C(e, () => E().trim() ? `Editar regras personalizadas…` : `Adicionar regras personalizadas…`), e;
                    })()];
                  }
                })];
                return m(Rt, {
                  viewportClass: `ch-enhancer-options`,
                  get children() { return items(); }
                });
              }
            });
          }
        })];
      }
    }), null), t;
  })();
}
const rulesSaveError = x(`<p class=ch-enhancer-rules-error role=alert>As regras não foram salvas. Tente novamente.</p>`);
function Bu(e) {
  let t = Ge(),
    [n, r] = l(e.initialValue),
    [i, a] = l(!1),
    [failed, setFailed] = l(false),
    o = async () => {
      if (i()) return;
      setFailed(false);
      a(!0);
      try {
        await e.onSave(n()), t.close();
      } catch {
        setFailed(true);
      } finally {
        a(!1);
      }
    };
  return m(It, {
    size: `large`,
    class: `ch-enhancer-rules max-w-[640px]`,
    get children() {
      return [m(Mt, {
        get children() {
          return m(Pt, {
            title: `Prompt Enhancer · Regras personalizadas`,
            description: `Defina preferências de linguagem e formato. O pedido atual tem prioridade sobre essas regras.`
          });
        }
      }), m(Nt, {
        class: `flex flex-col gap-3`,
        get children() {
          return [m(rn, {
            class: `!w-full [&_textarea]:font-mono [&_textarea]:text-[12px]`,
            rows: 10,
            maxLength: 16000,
            "aria-label": `Regras personalizadas do Enhancer`,
            get disabled() { return i(); },
            get value() {
              return n();
            },
            placeholder: `Ex.: Organize pedidos novos por objetivo. Nas continuações, destaque apenas o que mudou.`,
            onInput: e => r(e.currentTarget.value)
          }), M(() => failed() && rulesSaveError())];
        }
      }), m(Ft, {
        get children() {
          return [m(Y, {
            variant: `ghost`,
            get disabled() {
              return i() || !n();
            },
            onClick: () => r(``),
            children: `Limpar`
          }), vu(), m(Y, {
            variant: `ghost`,
            get disabled() {
              return i();
            },
            onClick: () => t.close(),
            children: `Cancelar`
          }), m(Y, {
            variant: `submit`,
            get disabled() {
              return i();
            },
            onClick: () => void o(),
            get children() {
              return i() ? `Salvando…` : `Salvar`;
            }
          })];
        }
      })];
    }
  });
}
var Vu = x(`<svg><g><rect class=gb-brain-sheen x=-14 y=3 width=14 height=26 rx=4></svg>`, !1, !0, !1),
  Hu = x(`<svg viewBox="0 0 36 32"fill=none aria-hidden=true><defs><linearGradient x1=18 y1=5 x2=18 y2=27 gradientUnits=userSpaceOnUse><stop offset=0% stop-color=currentColor stop-opacity=1></stop><stop offset=68% stop-color=currentColor stop-opacity=0.95></stop><stop offset=100% stop-color=currentColor stop-opacity=0.8></stop></linearGradient><linearGradient x1=0% y1=0% x2=100% y2=20%><stop offset=0% stop-color=#ffffff stop-opacity=0></stop><stop offset=46% stop-color=#ffffff stop-opacity=0.55></stop><stop offset=54% stop-color=#ffffff stop-opacity=0.72></stop><stop offset=100% stop-color=#ffffff stop-opacity=0></stop></linearGradient><mask maskUnits=userSpaceOnUse x=0 y=0 width=36 height=32><rect x=0 y=0 width=36 height=32 fill=#ffffff></rect><g stroke=#000000 stroke-width=1.38 stroke-linecap=round stroke-linejoin=round fill=none><path d="M14.9 9.4C13.2 9.7 12.2 11.0 12.6 12.5"></path><path d="M9.0 14.5C11.0 14.4 12.7 15.3 13.6 16.9C14.1 17.7 15.0 18.1 16.2 18.0"></path><path d="M14.8 22.1C13.1 22.3 11.7 21.5 11.1 20.1"></path><path d="M21.1 9.4C22.8 9.7 23.8 11.0 23.4 12.5"></path><path d="M27.0 14.5C25.0 14.4 23.3 15.3 22.4 16.9C21.9 17.7 21.0 18.1 19.8 18.0"></path><path d="M21.2 22.1C22.9 22.3 24.3 21.5 24.9 20.1"></path></g></mask><clipPath><path d="M16.9 7.6C16.4 5.9 14.3 5.2 12.6 6.0C11.1 6.7 10.3 8.1 10.4 9.5C8.5 10.0 7.3 11.7 7.6 13.7C6.5 15.0 6.5 17.3 7.8 18.7C7.4 20.8 8.7 22.8 10.8 23.4C11.6 25.3 13.9 26.2 15.8 25.3C16.5 24.9 16.9 24.2 16.9 23.2Z"></path><path d="M19.1 7.6C19.6 5.9 21.7 5.2 23.4 6.0C24.9 6.7 25.7 8.1 25.6 9.5C27.5 10.0 28.7 11.7 28.4 13.7C29.5 15.0 29.5 17.3 28.2 18.7C28.6 20.8 27.3 22.8 25.2 23.4C24.4 25.3 22.1 26.2 20.2 25.3C19.5 24.9 19.1 24.2 19.1 23.2Z"></path></clipPath></defs><g class=gb-brain-glints><path class="gb-brain-glint gb-brain-glint-a"d="M31.4 3.4L32.0 5.3L33.9 5.9L32.0 6.5L31.4 8.4L30.8 6.5L28.9 5.9L30.8 5.3Z"fill=currentColor></path><path class="gb-brain-glint gb-brain-glint-b"d="M4.6 22.4L5.05 23.8L6.45 24.25L5.05 24.7L4.6 26.1L4.15 24.7L2.75 24.25L4.15 23.8Z"fill=currentColor></path><circle class="gb-brain-glint gb-brain-glint-c"cx=5.2 cy=7.2 r=0.85 fill=currentColor></circle><circle class="gb-brain-glint gb-brain-glint-d"cx=31.5 cy=24.5 r=0.7 fill=currentColor></circle></g><g class=gb-brain-body><path d="M16.9 7.6C16.4 5.9 14.3 5.2 12.6 6.0C11.1 6.7 10.3 8.1 10.4 9.5C8.5 10.0 7.3 11.7 7.6 13.7C6.5 15.0 6.5 17.3 7.8 18.7C7.4 20.8 8.7 22.8 10.8 23.4C11.6 25.3 13.9 26.2 15.8 25.3C16.5 24.9 16.9 24.2 16.9 23.2Z"></path><path d="M19.1 7.6C19.6 5.9 21.7 5.2 23.4 6.0C24.9 6.7 25.7 8.1 25.6 9.5C27.5 10.0 28.7 11.7 28.4 13.7C29.5 15.0 29.5 17.3 28.2 18.7C28.6 20.8 27.3 22.8 25.2 23.4C24.4 25.3 22.1 26.2 20.2 25.3C19.5 24.9 19.1 24.2 19.1 23.2Z"></path></g><g class=gb-brain-synapse fill=currentColor><circle cx=18 cy=13.2 r=0.72></circle><circle cx=18 cy=18.8 r=0.72>`),
  Uu = x(`<canvas class=gb-effort-capsule-canvas aria-hidden=true>`),
  Gu = x(`<div class=gb-effort-popover role=dialog><div class=gb-effort-pop-head><div class=gb-effort-title-group><span class=gb-effort-pop-kicker></span><span class=gb-effort-pop-value></span></div><button type=button class=gb-effort-info-btn><svg viewBox="0 0 16 16" fill=none class=size-3.5 stroke=currentColor stroke-width=1.35 aria-hidden=true><circle cx=8 cy=8 r=6.25></circle><path d="M8 7.2v3.6" stroke-linecap=round></path><circle cx=8 cy=5.1 r=0.7 fill=currentColor stroke=none></circle></svg></button></div><div class=gb-effort-capsule role=slider tabindex=0 aria-valuemin=0><div class=gb-effort-capsule-inner><div class=gb-effort-capsule-notches aria-hidden=true></div></div><div class=gb-effort-brain-thumb></div></div></div>`),
  Ku = x(`<div class=gb-effort-wrap><button type=button class=gb-effort-pill aria-haspopup=dialog><span class=gb-effort-bars aria-hidden=true></span><span class=gb-effort-label>`),
  qu = x(`<span class=gb-effort-bar-seg>`),
  effortHints = {
    adjust: `Clique para ajustar ou use a roda do mouse.`,
    'help.fast': `Máxima velocidade: resposta direta, concisa e menor latência.`,
    'help.low': `Raciocínio leve e objetivo para tarefas rápidas do dia a dia.`,
    'help.default': `Recomendado: equilíbrio padrão do modelo sem sobrecarga.`,
    'help.high': `Análise profunda de arquitetura, edge cases e validação rigorosa.`,
    'help.ultra_max': `Usa o maior nível de esforço disponível neste modelo. Pode levar mais tempo.`
  };
function $u(e, t) {
  let n = Math.imul(e, 374761393) + Math.imul(t, 668265263) ^ 1540483477;
  return n = Math.imul(n ^ n >>> 13, 1274126177), ((n ^ n >>> 16) >>> 0) / 4294967296;
}
function ed(e) {
  let t = n(),
    r = `gb-brain-grad-${t}`,
    i = `gb-brain-mask-${t}`,
    a = `gb-brain-sheen-${t}`,
    o = `gb-brain-clip-${t}`;
  return (() => {
    var t = Hu(),
      n = t.firstChild,
      s = n.firstChild,
      c = s.nextSibling,
      l = c.nextSibling,
      u = l.nextSibling;
    u.firstChild.nextSibling;
    var f = n.nextSibling,
      p = f.nextSibling,
      h = p.firstChild,
      g = h.nextSibling,
      _ = p.nextSibling;
    return w(s, `id`, r), w(c, `id`, a), w(l, `id`, i), w(u, `id`, o), w(p, `mask`, `url(#${i})`), w(h, `fill`, `url(#${r})`), w(g, `fill`, `url(#${r})`), C(p, m(d, {
      get when() {
        return e.overdrive;
      },
      get children() {
        var e = Vu(),
          t = e.firstChild;
        return w(e, `clip-path`, `url(#${o})`), w(t, `fill`, `url(#${a})`), e;
      }
    }), null), y(n => {
      var r = e.class,
        i = e.overdrive ? `true` : `false`,
        a = e.overdrive ? `1` : `0`,
        o = e.overdrive ? `0.78` : `0.32`;
      return r !== n.e && w(t, `class`, n.e = r), i !== n.t && w(t, `data-overdrive`, n.t = i), a !== n.a && w(f, `opacity`, n.a = a), o !== n.o && w(_, `opacity`, n.o = o), n;
    }, {
      e: void 0,
      t: void 0,
      a: void 0,
      o: void 0
    }), t;
  })();
}
function td(e) {
  let t;
  return r(() => {
    let n = t;
    if (!n) return;
    let r = n.getContext(`2d`);
    if (!r) return;
    let i = 0,
      a = 0,
      o = 0,
      c = 0,
      l = 0,
      u = e.ratio(),
      d = +(document.documentElement.getAttribute(`data-gb-jb`) === `on`),
      f = () => {
        let e = n.getBoundingClientRect();
        a = Math.max(0, e.width), o = Math.max(0, e.height);
        if (a <= 0 || o <= 0) return;
        let t = Math.min(window.devicePixelRatio || 1, 2);
        n.width = Math.max(1, Math.floor(a * t)), n.height = Math.max(1, Math.floor(o * t)), r.setTransform(t, 0, 0, t, 0, 0);
      },
      p = new ResizeObserver(() => { f(); refreshMotion(); });
    p.observe(n), f();
    let blurred = !document.hasFocus(), onScreen = true;
    const reducedMotion = window.matchMedia(`(prefers-reduced-motion: reduce)`);
    const canAnimate = () => !document.hidden && !blurred && onScreen && a > 0 && o > 0
      && !reducedMotion.matches && document.documentElement.getAttribute(`data-motion`) !== `reduce`
      && document.documentElement.getAttribute(`data-gb-lite`) !== `on`;
    let m = 5.5,
      h = (t, still = false) => {
        i = 0;
        if ((!still && !canAnimate()) || a <= 0 || o <= 0) {
          c = t;
          return;
        }
        let n = c ? Math.min(.05, Math.max(0, (t - c) * .001)) : .016;
        c = t;
        let s = e.ratio(),
          f = e.dragging() ? 28 : 13;
        u += (s - u) * (1 - Math.exp(-f * n));
        let p = +(document.documentElement.getAttribute(`data-gb-jb`) === `on`);
        d += (p - d) * (1 - Math.exp(-9 * n));
        let g = Math.max(0, Math.min(1, (u - .72) / .28)),
          _ = 1 + u * 1.4 + g * 1.6;
        l += n * _, r.clearRect(0, 0, a, o);
        let v = 20 + u * (a - 40),
          y = Math.round(255 - d * 225),
          b = Math.round(255 - d * 203);
        r.globalAlpha = 1;
        let x = (.48 - g * .18) * (.35 + u * .65),
          S = r.createLinearGradient(0, 0, v + 18, 0);
        S.addColorStop(0, `rgba(255,${y},${b},0.03)`), S.addColorStop(.55, `rgba(255,${y},${b},${(x * .42).toFixed(3)})`), S.addColorStop(.92, `rgba(255,${y},${b},${x.toFixed(3)})`), S.addColorStop(1, `rgba(255,${y},${b},0)`), r.fillStyle = S, r.fillRect(0, 0, Math.min(a, v + 18), o);
        let C = l * (10 + g * 14),
          w = Math.floor(C / m),
          T = C - w * m,
          E = Math.ceil(a / m) + 1,
          D = Math.max(1, Math.floor((o - 6) / m)),
          O = (o - D * m) * .5 + m * .5;
        r.fillStyle = `rgb(255,${y},${b})`;
        for (let e = 0; e < D; e++) {
          let t = O + e * m,
            n = 1 - Math.abs((t - o * .5) / (o * .5)) * .35;
          for (let i = -1; i <= E; i++) {
            let a = i * m + T;
            if (a < 2 || a > v + 10) continue;
            let o = Math.max(0, v - a),
              s = Math.max(44, v * (.65 + g * .45)),
              c = Math.max(0, 1 - o / s);
            if (c <= .01) continue;
            let d = i - w,
              f = $u(d, e),
              p = .84 - u * .42 - g * .32;
            if (f < p) continue;
            let h = (f - p) / Math.max(.05, 1 - p),
              _ = .5 + .5 * Math.sin(l * (2.6 + f * 4.2) + f * 6.28318),
              y = .5 + .5 * Math.sin(d * .45 - l * 2.8 + e * .7),
              b = (.14 + u * .25 + g * .45) * (.35 + _ * .65) * (.55 + y * .45) * (.35 + h * .65) * c ** (.75 - g * .35) * n;
            if (b < .03) continue;
            let x = 2.1 + g * 1.15 + _ * .85;
            r.globalAlpha = b > .94 ? .94 : b, r.fillRect(a - x * .5, t - x * .5, x, x);
          }
        }
        r.globalAlpha = 1;
        if (!still && canAnimate()) i = requestAnimationFrame(h);
      };
    const refreshMotion = () => {
      if (canAnimate()) {
        if (!i) { c = 0; i = requestAnimationFrame(h); }
      } else {
        if (i) cancelAnimationFrame(i);
        i = 0, c = 0;
        if (!document.hidden && onScreen && a > 0 && o > 0) h(performance.now(), true);
      }
    };
    const onBlur = () => { blurred = true; refreshMotion(); };
    const onFocus = () => { blurred = false; refreshMotion(); };
    const motionObserver = new MutationObserver(refreshMotion);
    motionObserver.observe(document.documentElement, { attributes: true, attributeFilter: [`data-motion`, `data-gb-lite`] });
    const visibilityObserver = new IntersectionObserver(entries => {
      onScreen = entries.some(entry => entry.target === n && entry.isIntersecting);
      refreshMotion();
    });
    visibilityObserver.observe(n);
    window.addEventListener(`blur`, onBlur);
    window.addEventListener(`focus`, onFocus);
    document.addEventListener(`visibilitychange`, refreshMotion);
    reducedMotion.addEventListener(`change`, refreshMotion);
    y(() => {
      const ratio = e.ratio();
      if (!canAnimate()) u = ratio;
      refreshMotion();
    }), s(() => {
      cancelAnimationFrame(i), p.disconnect(), motionObserver.disconnect(), visibilityObserver.disconnect();
      window.removeEventListener(`blur`, onBlur);
      window.removeEventListener(`focus`, onFocus);
      document.removeEventListener(`visibilitychange`, refreshMotion);
      reducedMotion.removeEventListener(`change`, refreshMotion);
    });
  }), (() => {
    var e = Uu(),
      n = t;
    return typeof n == `function` ? N(n, e) : t = e, e;
  })();
}
function nd(e) {
  return Effort.picker(e, { wrap: Ku, popover: Gu, marker: qu, MenuScroll: Rt, Brain: ed, Canvas: td });
}
k([`click`, `pointerdown`, `pointermove`, `pointerup`]);
var rd = x(`<div data-component=attachment-card><span data-slot=attachment-card-title></span><span data-slot=attachment-card-subtitle>`);
function id(e) {
  return (() => {
    var t = rd(),
      n = t.firstChild,
      r = n.nextSibling;
    return t.$$keydown = t => {
      !e.clickable || t.key !== `Enter` && t.key !== ` ` || (t.preventDefault(), e.onClick?.());
    }, t.$$click = () => e.onClick?.(), N(t => e.titleRef?.(t), n), C(n, () => e.title), C(r, () => e.children), y(n => {
      var r = e.active ? `true` : void 0,
        i = e.clickable ? `true` : void 0,
        a = e.wide ? `true` : void 0,
        o = e.surface,
        s = e.clickable ? `button` : void 0,
        c = e.clickable ? 0 : void 0,
        l = e.hover;
      return r !== n.e && w(t, `data-active`, n.e = r), i !== n.t && w(t, `data-clickable`, n.t = i), a !== n.a && w(t, `data-wide`, n.a = a), o !== n.o && w(t, `data-surface`, n.o = o), s !== n.i && w(t, `role`, n.i = s), c !== n.n && w(t, `tabindex`, n.n = c), l !== n.s && w(t, `title`, n.s = l), n;
    }, {
      e: void 0,
      t: void 0,
      a: void 0,
      o: void 0,
      i: void 0,
      n: void 0,
      s: void 0
    }), t;
  })();
}
k([`click`, `keydown`]);
var ad = x(`<span>`),
  od = x(`<span data-slot=attachment-card-label dir=ltr>`),
  sd = x(`<span data-slot=comment-card-quote><span data-slot=attachment-card-label dir=auto>`),
  cd = x(`<span data-slot=comment-card-action><span data-slot=attachment-card-label>`);
function ld(e) {
  return e.type === `note` ? {
    type: `note`,
    label: e.label,
    icon: e.icon,
    title: e.title,
    subtitle: e.subtitle
  } : e.type === `quote` ? {
    type: `quote`,
    text: e.text,
    source: e.source
  } : {
    type: `file`,
    path: e.path,
    selection: e.selection
  };
}
var ud = 200,
  dd = 600;
function fd(e) {
  let t = e.text.length > dd ? `${e.text.slice(0, dd)}…` : e.text;
  return e.comment ? `${e.comment}\n\n${t}` : t;
}
function pd(e) {
  let t = qe(),
    n,
    [i, a] = l(!1),
    o = () => e.target.type === `quote` ? e.target.text.slice(0, ud) : void 0,
    c = () => e.target.type === `quote` ? e.target.source : void 0,
    u = () => e.target.type === `note` ? e.target : void 0,
    p = () => u()?.subtitle?.trim() || u()?.label,
    h = () => {
      let t = u();
      return t ? e.comment.trim() ? e.comment : t.title?.trim() || t.label : e.comment || (o() ?? ``);
    },
    _ = () => !e.tooltip || !i() && !(u() && !e.comment.trim()) && !(e.target.type === `quote` && e.comment);
  return r(() => {
    let e = n;
    if (!e) return;
    let t = () => a(e.scrollWidth > e.clientWidth),
      r = () => requestAnimationFrame(t),
      i = new ResizeObserver(t);
    i.observe(e), r(), document.fonts?.ready.then(r), s(() => i.disconnect());
  }), m(Kt, {
    placement: `top`,
    openDelay: 1e3,
    get value() {
      return e.title ?? (u() && !e.comment.trim() ? `${h()}\n${p()}` : h());
    },
    get disabled() {
      return _();
    },
    get class() {
      return e.wide ? `w-full` : void 0;
    },
    contentStyle: {
      "max-width": `320px`,
      "white-space": `pre-wrap`
    },
    get children() {
      return m(id, {
        get title() {
          return h();
        },
        get active() {
          return e.active;
        },
        get clickable() {
          return !!e.onClick;
        },
        get wide() {
          return e.wide;
        },
        surface: `base`,
        titleRef: e => {
          n = e;
        },
        get onClick() {
          return e.onClick;
        },
        get children() {
          return m(f, {
            get children() {
              return [m(g, {
                get when() {
                  return M(() => e.target.type === `file`)() ? e.target : void 0;
                },
                children: e => [m(dn, {
                  get node() {
                    return {
                      path: e().path,
                      type: `file`
                    };
                  }
                }), (() => {
                  var t = ad();
                  return C(t, () => xt(e().path, 14), null), C(t, m(d, {
                    get when() {
                      return e().selection;
                    },
                    children: e => e().startLine === e().endLine ? `:${e().startLine}` : `:${e().startLine}-${e().endLine}`
                  }), null), t;
                })()]
              }), m(g, {
                get when() {
                  return M(() => e.target.type === `note`)() ? e.target : void 0;
                },
                children: e => [m(J, {
                  get name() {
                    return e().icon;
                  }
                }), (() => {
                  var e = od();
                  return C(e, p), e;
                })()]
              }), m(g, {
                get when() {
                  return o();
                },
                children: n => [(() => {
                  var r = sd(),
                    i = r.firstChild;
                  return C(r, m(J, {
                    get name() {
                      return c()?.icon ?? `outline-quote`;
                    }
                  }), i), C(i, (() => {
                    var r = M(() => !!e.comment);
                    return () => r() ? n() : c()?.label ?? t.t(`ui.commentCard.quote`);
                  })()), r;
                })(), m(d, {
                  get when() {
                    return e.onClick;
                  },
                  get children() {
                    var n = cd(),
                      r = n.firstChild;
                    return C(n, m(J, {
                      name: `comment`
                    }), r), C(r, (() => {
                      var n = M(() => !!e.comment);
                      return () => n() ? t.t(`ui.commentCard.editComment`) : t.t(`ui.commentCard.addComment`);
                    })()), y(() => w(n, `data-commented`, e.comment ? `` : void 0)), n;
                  }
                })]
              })];
            }
          });
        }
      });
    }
  });
}
function md(e) {
  return e.width && e.height && e.loaded ? {
    "aspect-ratio": `${e.width} / ${e.height}`
  } : e.width && e.height ? {
    "aspect-ratio": `${e.width} / ${e.height}`,
    "min-width": `${Math.min(e.width, 96)}px`,
    "min-height": `${Math.min(e.height, 96)}px`
  } : e.loaded ? void 0 : {
    "min-width": `96px`,
    "min-height": `96px`
  };
}
function hd(e) {
  if (e.mention) return !1;
  let t = e.source;
  return !t || t.type === `inline` || t.uri.startsWith(`data:`) || t.uri.startsWith(`blob:`);
}
var gd = new Map(Object.entries({
  Assembly: [`asm`, `s`],
  Astro: [`astro`],
  "Batch File": [`bat`, `cmd`],
  C: [`c`, `h`],
  "C#": [`cs`],
  "C++": [`cpp`, `cc`, `cxx`, `hpp`, `hh`, `hxx`],
  Clojure: [`clj`, `cljs`, `cljc`, `edn`],
  CSS: [`css`],
  CUDA: [`cu`, `cuh`],
  Dart: [`dart`],
  Diff: [`diff`, `patch`],
  Elixir: [`ex`, `exs`],
  Elm: [`elm`],
  Erlang: [`erl`, `hrl`],
  "F#": [`fs`, `fsi`, `fsx`],
  Fortran: [`f`, `f77`, `f90`, `f95`, `f03`, `f08`, `for`],
  GDScript: [`gd`],
  Gleam: [`gleam`],
  GLSL: [`glsl`, `vert`, `frag`, `geom`, `comp`],
  Go: [`go`],
  GraphQL: [`graphql`, `gql`],
  Groovy: [`groovy`, `gradle`],
  Haskell: [`hs`],
  HCL: [`hcl`],
  HLSL: [`hlsl`],
  HTML: [`html`, `htm`],
  Java: [`java`],
  JavaScript: [`js`, `cjs`, `mjs`],
  JSON: [`json`],
  "JSON Lines": [`jsonl`],
  "JSON with Comments": [`jsonc`],
  JSON5: [`json5`],
  JSX: [`jsx`],
  Julia: [`jl`],
  Kotlin: [`kt`, `kts`],
  LaTeX: [`tex`, `latex`],
  Less: [`less`],
  Lua: [`lua`],
  Markdown: [`md`, `markdown`],
  MDX: [`mdx`],
  Nim: [`nim`],
  Nix: [`nix`],
  OCaml: [`ml`, `mli`],
  Perl: [`pl`, `pm`],
  PHP: [`php`],
  PowerShell: [`ps1`, `psm1`],
  "Protocol Buffer": [`proto`],
  Python: [`py`, `pyi`],
  R: [`r`],
  Ruby: [`rb`],
  Rust: [`rs`],
  Sass: [`sass`],
  Scala: [`scala`, `sbt`],
  SCSS: [`scss`],
  Shell: [`sh`, `bash`, `zsh`],
  Solidity: [`sol`],
  SQL: [`sql`],
  Svelte: [`svelte`],
  SVG: [`svg`],
  Swift: [`swift`],
  Terraform: [`tf`, `tfvars`],
  TOML: [`toml`],
  TSX: [`tsx`],
  TypeScript: [`ts`, `cts`, `mts`],
  Vue: [`vue`],
  WebAssembly: [`wat`, `wasm`],
  WGSL: [`wgsl`],
  XML: [`xml`],
  YAML: [`yaml`, `yml`],
  Zig: [`zig`]
}).flatMap(([e, t]) => t.map(t => [t, e])));
function _d(e, t, n) {
  if (t === `application/pdf`) return `PDF`;
  let r = yt(e),
    i = r.lastIndexOf(`.`),
    a = i <= 0 ? `` : r.slice(i + 1).toLowerCase();
  return a ? gd.get(a) ?? a.toUpperCase() : n;
}
var vd = Object.freeze({
    status: `synced`
  }),
  yd = Object.freeze({
    status: `local-blank`
  }),
  bd = vd,
  xd = Object.freeze({
    type: `input.parsed`,
    blank: !1
  }),
  Sd = Object.freeze({
    type: `input.parsed`,
    blank: !0
  }),
  Cd = Object.freeze({
    type: `store.changed`,
    matches: !0,
    blank: !1
  }),
  wd = Object.freeze({
    type: `store.changed`,
    matches: !1,
    blank: !0
  }),
  Td = Object.freeze({
    type: `store.changed`,
    matches: !1,
    blank: !1
  }),
  Ed = Object.freeze({
    state: vd,
    render: !1
  }),
  Dd = Object.freeze({
    state: yd,
    render: !1
  }),
  Od = Object.freeze({
    state: vd,
    render: !0
  });
function kd(e, t) {
  return e ? Cd : t ? wd : Td;
}
function Ad(e, t) {
  return t.type === `input.parsed` ? t.blank ? Dd : Ed : t.matches || e.status === `local-blank` && t.blank ? Ed : Od;
}
var jd = x(`<p role=alert class="rounded-b-[8px] bg-v2-background-bg-layer-01 px-3 pb-3 text-[12px] leading-[var(--line-height-compact)] text-v2-text-text-base">`),
  Md = x(`<div data-component=composer-quote-comment data-prevent-autofocus class="fixed z-50">`),
  Nd = x(`<span dir=auto>`),
  Pd = /(Mac|iPod|iPhone|iPad)/.test(navigator.platform),
  Fd = {
    queue: `session.quote.queue`,
    steer: `session.quote.steer`,
    send: `session.quote.send`
  },
  Id = 8,
  Ld = 320;
function Rd(e) {
  let t = ut(),
    [n, r] = Te({
      rect: zd(e.anchor),
      viewport: window.innerWidth,
      viewportHeight: window.innerHeight,
      revision: 0,
      height: 0,
      openingHeight: 0
    }),
    i = () => Math.min(Ld, n.viewport - 16),
    a = b(() => {
      if (n.revision, n.openingHeight) return e.source?.({
        width: i(),
        height: n.openingHeight
      });
    }),
    o,
    c,
    l = () => {
      c === void 0 && (c = requestAnimationFrame(() => {
        c = void 0, r({
          rect: zd(e.anchor),
          viewport: window.innerWidth,
          viewportHeight: window.innerHeight,
          revision: n.revision + 1
        });
      }));
    };
  s(() => {
    c !== void 0 && cancelAnimationFrame(c);
  }), Ve(window, `resize`, l), Ve(document, `scroll`, l, {
    capture: !0,
    passive: !0
  }), Lt(() => e.anchor.parentElement, l), Ve(document, `pointerdown`, t => {
    let n = t.target;
    n instanceof Node && (o?.contains(n) || e.anchor.contains(n)) || e.view.canDismissOutside && e.onClose();
  });
  let u = () => Math.min(Math.max(a()?.left ?? n.rect.left, Id), n.viewport - i() - Id),
    f = b(() => {
      let e = n.rect.top - n.openingHeight - Id,
        t = a()?.top ?? (e >= Id ? e : n.rect.bottom + Id);
      return Math.min(n.viewportHeight - Id, Math.max(Id + n.openingHeight, t + n.openingHeight));
    }),
    p = () => Math.max(0, f() - Id),
    h = () => Math.max(Id, f() - n.height),
    g = b(() => {
      let n = e.send;
      if (n) return {
        label: t.t(Fd[n.delivery ?? `send`]),
        keys: [Pd ? `⌘` : t.t(`common.key.ctrl`), `⏎`],
        disabled: !n.available,
        onSubmit: n.onSubmit
      };
    });
  return m(O, {
    get children() {
      var a = Md();
      return N(e => {
        o = e, Lt(e, () => {
          r({
            height: e.offsetHeight,
            openingHeight: n.openingHeight || e.offsetHeight
          });
        });
      }, a), C(a, m(Rt, {
        class: `rounded-[8px] shadow-[var(--v2-elevation-floating)]`,
        get style() {
          return {
            "max-height": `${p()}px`
          };
        },
        get children() {
          return [m(An, {
            variant: `compact`,
            get style() {
              return {
                "--line-comment-preview-lines": e.source ? 2 : 4
              };
            },
            get value() {
              return e.view.draft;
            },
            get onInput() {
              return e.onInput;
            },
            onCancel: () => e.onClose(!0),
            get onSubmit() {
              return e.onSubmit;
            },
            get submitting() {
              return e.view.sending;
            },
            get alternateSubmit() {
              return g();
            },
            get placeholder() {
              return t.t(`session.quote.optionalCommentPlaceholder`);
            },
            get submitLabel() {
              return t.t(e.comment.trim() ? `common.save` : e.view.draft.trim() ? `session.quote.addComment` : `session.quote.done`);
            },
            allowEmpty: !0,
            get mention() {
              return {
                items: e.mention
              };
            },
            get selection() {
              return (() => {
                var t = Nd();
                return C(t, () => e.text), t;
              })();
            }
          }), m(d, {
            get when() {
              return e.view.failed;
            },
            get children() {
              var e = jd();
              return C(e, () => t.t(`session.quote.sendFailed`)), e;
            }
          })];
        }
      })), y(e => {
        var t = `${h()}px`,
          r = `${u()}px`,
          o = `${i()}px`,
          s = `${p()}px`,
          c = `${p()}px`,
          l = n.height === 0 ? 0 : void 0;
        return t !== e.e && A(a, `top`, e.e = t), r !== e.t && A(a, `left`, e.t = r), o !== e.a && A(a, `width`, e.a = o), s !== e.o && A(a, `max-height`, e.o = s), c !== e.i && A(a, `--line-comment-max-height`, e.i = c), l !== e.n && A(a, `opacity`, e.n = l), e;
      }, {
        e: void 0,
        t: void 0,
        a: void 0,
        o: void 0,
        i: void 0,
        n: void 0
      }), a;
    }
  });
}
function zd(e) {
  let t = e.getBoundingClientRect();
  return {
    top: t.top,
    bottom: t.bottom,
    left: t.left
  };
}
const comparePromptButton = x(`<button type=button class=gb-pe-banner-btn aria-haspopup=dialog>Comparar`);
const retryPromptButton = x(`<button type=button class=gb-pe-banner-btn title="Refazer o rascunho original com IA remota, sem envio automático">Tentar IA novamente`);
const comparePromptPane = x(`<section class=ch-enhancer-pane><h3></h3><pre dir=auto tabindex=0 data-scrollable></pre></section>`);
function PromptComparison(props) {
  const dialog = Ge();
  function pane(label, text) {
    const section = comparePromptPane();
    const heading = section.firstElementChild;
    const content = section.lastElementChild;
    heading.textContent = label;
    content.setAttribute(`aria-label`, label);
    content.textContent = text;
    return section;
  }
  return m(It, {
    size: `large`, class: `ch-enhancer-comparison`,
    get children() {
      return [m(Mt, {
        get children() {
          return m(Pt, { title: `Comparar versões`, description: props.detail });
        }
      }), m(Nt, {
        class: `ch-enhancer-panes`,
        get children() {
          return [pane(`Original`, props.original), pane(`Versão atual`, props.current)];
        }
      }), m(Ft, {
        get children() {
          return [m(Y, {
            type: `button`, variant: `ghost`, children: `Restaurar original`,
            onClick: () => { dialog.close(); props.restore(); }
          }), m(Y, {
            type: `button`, variant: `submit`, children: `Voltar ao editor`, onClick: () => dialog.close()
          })];
        }
      })];
    }
  });
}
var Bd = x(`<button type=button class=gb-pe-banner-btn title="Recuperar o rascunho anterior">Restaurar original`),
  Vd = x(`<button type=button class="gb-pe-banner-btn gb-pe-banner-btn-primary" title="Enviar esta versão (Enter)">Enviar`),
  Hd = x(`<button type=button class=gb-pe-banner-btn title="Interromper o envio automático (Esc)">Pausar`),
  Ud = x(`<div class=gb-pe-banner role=status aria-live=polite><div class=gb-pe-beam aria-hidden=true></div><div class=gb-pe-banner-left><svg viewBox="0 0 24 24"width=13 height=13 fill=none stroke=currentColor stroke-width=2 stroke-linecap=round stroke-linejoin=round aria-hidden=true><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"></path><path d="M19 3v4M21 5h-4"></path></svg><span class=gb-pe-banner-title></span><span class=gb-pe-banner-mode></span></div><div class=gb-pe-banner-actions>`),
  Wd = x(`<div class="pointer-events-none absolute inset-x-0 top-0 ps-4 pe-[var(--composer-scroll-end)] pt-4 text-[13px] font-[440] leading-5 text-v2-text-text-faint"style=text-align:start>`),
  Gd = x(`<div class="flex shrink-0 items-center">`),
  Kd = x(`<span class="hidden sm:block">`),
  qd = x(`<div data-slot=composer-actions class="flex shrink-0 items-center gap-1.5">`),
  usageComposerButton = x(`<button type=button data-component=button-v2 data-variant=ghost-muted data-size=normal data-slot=composer-usage class="ch-usage-composer-button gap-1 px-1.5" aria-label="Uso da sessão" aria-haspopup=dialog style=height:28px>`),
  Jd = x(`<div><input type=file multiple class=hidden><form data-component=composer class="group/composer relative w-full overflow-clip rounded-xl bg-v2-background-bg-base"><div data-slot=composer-content class=min-h-0><div data-component=composer-scroll data-scrollable class="relative overflow-y-auto"><div data-component=composer-editor role=textbox aria-multiline=true autocomplete=off class="relative z-10 block w-full whitespace-pre-wrap bg-transparent ps-4 pe-[var(--composer-scroll-end)] pt-4 pb-2 text-[13px] font-[440] leading-5 text-v2-text-text-base focus:outline-none [&amp;_[data-mention=file]]:text-syntax-property [&amp;_[data-mention=agent]]:text-syntax-type [&amp;_[data-mention=reference]]:text-v2-text-text-muted"style=text-align:start></div></div></div><div class="flex h-11 shrink-0 items-center px-2"><div data-slot=composer-controls class="h-full min-w-0 flex-1 overflow-x-auto overscroll-x-contain no-scrollbar"><div class="flex h-full w-max min-w-full items-center gap-0.5">`),
  Yd = x(`<button type=button class=gb-pe-banner-btn title="Enviar sua mensagem original sem aguardar">Enviar direto`),
  Xd = x(`<button type=button class="gb-pe-banner-btn gb-pe-banner-btn-muted"title="Cancelar e voltar ao rascunho (Esc)">Cancelar`),
  Zd = x(`<div data-component=composer-attachments data-slot=composer-attachments class=relative><div data-slot=composer-attachments-scroll class="flex flex-nowrap gap-2 overflow-x-auto no-scrollbar px-2 pt-2 pb-1"></div><div data-slot=composer-attachments-fade-left class="pointer-events-none absolute inset-y-0 start-0 z-10 w-6 bg-[linear-gradient(to_right,var(--v2-background-bg-base),transparent)] rtl:bg-[linear-gradient(to_left,var(--v2-background-bg-base),transparent)]"></div><div data-slot=composer-attachments-fade-right class="pointer-events-none absolute inset-y-0 end-0 z-10 w-6 bg-[linear-gradient(to_left,var(--v2-background-bg-base),transparent)] rtl:bg-[linear-gradient(to_right,var(--v2-background-bg-base),transparent)]">`),
  Qd = x(`<div class="relative group shrink-0"><button type=button class="absolute -top-1 -end-1 size-4 rounded-full bg-v2-icon-icon-muted outline-solid outline-1 outline-v2-icon-icon-contrast flex items-center justify-center hover-reveal group-hover:opacity-100">`),
  $d = x(`<span>`),
  ef = x(`<div class="relative group shrink-0"data-slot=composer-context-file><button type=button class="absolute -top-1 -end-1 size-4 rounded-full bg-v2-icon-icon-muted outline-solid outline-1 outline-v2-icon-icon-contrast flex items-center justify-center hover-reveal group-hover:opacity-100">`),
  tf = x(`<div class="absolute inset-0 rounded-[6px] shadow-[inset_0_0_0_0.5px_var(--v2-border-border-base)] pointer-events-none">`),
  nf = x(`<div class="w-[58px] h-[46px]">`),
  rf = x(`<img class="w-[58px] h-[46px] rounded-[6px] object-cover">`),
  af = x(`<span class="inline-flex items-center gap-1">`),
  of = x(`<div class="relative group shrink-0"data-slot=composer-upload><button type=button class="absolute -top-1 -end-1 size-4 rounded-full bg-v2-icon-icon-muted outline-solid outline-1 outline-v2-icon-icon-contrast flex items-center justify-center hover-reveal group-hover:opacity-100">`),
  sf = x(`<span class="truncate capitalize leading-5">`),
  cf = x(`<span class="-ms-0.5 -me-1 flex shrink-0">`),
  lf = x(`<div class="flex flex-col overflow-hidden rounded-lg border border-v2-border-border-base bg-v2-background-bg-layer-02 divide-y divide-v2-border-border-base">`),
  uf = x(`<div role=listbox class="flex flex-col">`),
  df = x(`<div data-component=composer-suggestions class="absolute inset-x-0 -top-2 z-40 flex -translate-y-full scroll-pb-[18px] flex-col rounded-xl bg-v2-background-bg-base p-1.5 shadow-[var(--v2-elevation-raised)] no-scrollbar">`),
  ff = x(`<div class="flex h-7 shrink-0 items-center px-2 py-1"><input autocomplete=off class="w-full bg-transparent text-[13px] leading-5 text-v2-text-text-base outline-none placeholder:text-v2-text-text-faint"role=combobox aria-expanded=true aria-autocomplete=list>`),
  pf = x(`<div class="px-2 py-1 text-v2-text-text-muted">`),
  mf = x(`<button type=button role=option tabindex=-1 class=palette-menu-row data-size=compact><bdi class="palette-menu-title flex-1 text-start">`),
  hf = x(`<div class="shrink-0 px-2 py-1"><input class="w-full bg-transparent text-[13px] leading-5 text-v2-text-text-base outline-none placeholder:text-v2-text-text-faint">`),
  gf = x(`<span class="min-w-0 truncate text-v2-text-text-muted">`),
  _f = x(`<span class="shrink-0 text-v2-text-text-muted">`),
  vf = x(`<button type=button class="flex h-7 w-full shrink-0 items-center gap-2 rounded-md px-2 py-1 text-start"><div class="flex min-w-0 flex-1 items-center gap-2"><bdi dir=auto class="shrink-0 text-v2-text-text-base">`),
  yf = x(`<div class="flex flex-col gap-1"><div class="flex items-center justify-between gap-4"><span></span></div><div class="flex items-center justify-between gap-4"><span>`),
  bf = x(`<div data-slot=composer-touch-bar class="flex shrink-0 items-center gap-1 bg-v2-background-bg-base"><div class=flex-1>`),
  xf = x(`<span class="font-mono text-[17px] leading-5">`),
  Sf = e(async () => {
    let {
      MobilePanelDrawer: e
    } = await Ct(async () => {
      let {
        MobilePanelDrawer: e
      } = await import(`./mobile-panel-drawer-BsNyD_2m.js`);
      return {
        MobilePanelDrawer: e
      };
    }, __vite__mapDeps([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85]));
    return {
      default: e
    };
  }),
  Cf = 320,
  wf = 28,
  Tf = 18,
  Ef = 6,
  Df = 28,
  Of = 80;
// Keep structured mentions and offsets when replacing the text of a draft. If a
// reference disappeared, the proposed rewrite cannot safely replace the draft.
function enhancedParts(text, parts) {
  const result = [];
  let start = 0;
  function append(end) {
    if (end > start) result.push({ type: `text`, content: text.slice(start, end), start, end });
  }
  for (const part of parts) {
    if (part.type === `text` || q(part)) continue;
    const index = part.content && text.indexOf(part.content, start);
    if (typeof index !== `number` || index < 0) return;
    append(index);
    start = index + part.content.length;
    result.push({ ...part, start: index, end: start });
  }
  append(text.length);
  return result;
}
function kf(e) {
  let t = qe(),
    i = on(),
    dialogs = Ge(),
    a = (() => {
      try {
        return Et();
      } catch {
        return;
      }
    })(),
    o = (() => {
      try {
        return me();
      } catch {
        return;
      }
    })(),
    c = e.controller.state,
    u = e.controller.view,
    f = n(),
    p,
    h,
    g,
    v,
    x,
    D,
    [review, setReview] = l(PromptReview.idle),
    dispatchReview = event => setReview(state => PromptReview.transition(state, event)),
    k = () => review().phase,
    F = () => review().detail ?? ``,
    processing = () => k() === `loading` || k() === `reformulating` || k() === `sending`,
    sendTimer,
    usageButton,
    usageController,
    usageAnchor,
    usageModule,
    ee = b(() => {
      const connection = e.controller.enhancerConnection ?? a?.list.find(item => a.current(item));
      const http = connection && Tt.http(connection);
      return http?.url ? { http } : undefined;
    }),
    preferences = enhancerPreferences(ee),
    comparisonID = `prompt-comparison-${f}`,
    te = () => {
      try {
        return o?.location.default().directory;
      } catch {
        return;
      }
    },
    ne = () => {
      try {
        return /\/session\/(ses_[^/?#]+)/.exec(window.location.pathname)?.[1];
      } catch {
        return;
      }
    },
    usageContext = () => {
      const canonical = e.controller.usageContext;
      let t = canonical?.location;
      if (!t) try { t = typeof e.location === `function` ? e.location() : e.location ?? o?.location?.default?.(); } catch {}
      let n = canonical ? canonical.sessionID : e.sessionID ?? e.session?.id ?? e.controller.sessionID ?? e.controller.state?.sessionID ?? e.controller.state?.session?.id;
      return {
        ...(n !== void 0 ? { sessionID: typeof n === `string` && /^ses_[A-Za-z0-9_-]+$/.test(n) ? n : null } : {}),
        location: t ?? null,
        model: e.activeModel ?? null
      };
    },
    syncUsage = () => {
      if (!usageButton) return;
      let t = usageContext(),
        n = window.__CATHORIZON_USAGE__;
      if (!n?.mount) return;
      if (t.sessionID) usageButton.dataset.sessionId = t.sessionID;
      else delete usageButton.dataset.sessionId;
      if (!usageController || usageAnchor !== usageButton || usageModule !== n) {
        usageAnchor = usageButton;
        usageModule = n;
        usageController = n.mount(usageButton, t);
      } else if (typeof usageController?.update === `function`) usageController.update(t);
      else if (typeof usageController?.setContext === `function`) usageController.setContext(t);
      else if (typeof n.setContext === `function`) n.setContext(t);
      else if (typeof usageController?.setSession === `function` && t.sessionID) usageController.setSession(t.sessionID);
    },
    draftScope = () => {
      const context = usageContext();
      return JSON.stringify([context.sessionID ?? null, context.location?.directory, ee()?.http.url, u.submit.queue?.editing()]);
    },
    editing = () => PromptReview.isReview(review()),
    canSend = () => !e.disabled && !e.readOnly && e.controller.canSubmit(),
    pause = () => {
      clearInterval(sendTimer);
      dispatchReview({ type: `pause` });
    },
    reset = (type = `reset`) => {
      clearInterval(sendTimer);
      review().attempt?.abort();
      dispatchReview({ type });
      if (dialogs.active?.id === comparisonID) dialogs.close(comparisonID);
    },
    // Invalidate the attempt on the first edit, even if undo later restores
    // the same text. Input may also arrive from a paste, IME or transcription.
    draftEdited = () => {
      if (processing()) reset();
      else if (k() === `countdown`) pause();
    },
    replaceDraft = (text, parts) => {
      e.controller.onInput(text, [...parts, ...e.controller.attachments()], text.length);
      if (v) v.scrollTop = 0;
    },
    restore = () => {
      const previous = review().previous;
      if (previous) {
        clearInterval(sendTimer);
        const attempt = review().attempt;
        attempt?.abort();
        dispatchReview({ type: `failed`, attempt });
        e.controller.restoreFocus();
        return;
      }
      const original = review().draft;
      if (editing() && original?.scope === draftScope()) replaceDraft(original.text, original.parts);
      reset();
      e.controller.restoreFocus();
    },
    compare = () => {
      const draft = review().draft;
      if (!editing() || draft?.scope !== draftScope()) return;
      pause();
      const current = e.controller.value();
      const detail = F();
      dialogs.show(() => m(PromptComparison, {
        original: draft.text, current, detail,
        restore: () => {
          if (draft === review().draft && current === e.controller.value()) restore();
        }
      }), () => {
        if (g?.isConnected && !dialogs.active && draft.scope === draftScope()) e.controller.restoreFocus();
      }, comparisonID);
    },
    sendReviewed = async (options = review().draft?.delivery) => {
      const previous = review();
      if (!previous.draft || previous.phase === `sending` || previous.draft.scope !== draftScope() || !canSend()) return;
      pause();
      previous.attempt?.abort();
      const attempt = new AbortController();
      const text = e.controller.value();
      dispatchReview({ type: `send`, attempt });
      if (review().attempt !== attempt) return;
      try {
        const signal = AbortSignal.any([attempt.signal, AbortSignal.timeout(5000)]);
        const sessionID = usageContext().sessionID;
        if (preferences.enabled() && sessionID && !await markReviewed(ee(), text, sessionID, signal)) throw new Error();
        if (review().attempt !== attempt) return;
        if (previous.draft.scope !== draftScope() || text !== e.controller.value() || !canSend()) throw new Error();
        e.controller.submit({ ...options, reviewedText: text });
        dispatchReview({ type: `sent`, attempt });
      } catch {
        if (review().attempt !== attempt) return;
        dispatchReview({ type: `failed`, attempt });
        enhancerNotice(`Envio interrompido. Seu rascunho foi mantido.`);
      }
    },
    improve = async (manual, options, retry = false) => {
      if ((retry ? !editing() || !review().retryable : k() !== `idle`) || e.readOnly || e.disabled) return;
      const previous = retry ? review() : undefined;
      if (retry) pause();
      const server = ee();
      const current = e.controller.value();
      const text = previous?.draft.text ?? current;
      const skip = K() !== `normal` || !text.trim() || text.trimStart().startsWith(`/`) ||
        parseLocalAction(text) || /(?:^|\s)#(?:raw|noenhance|skip)\b/i.test(text);
      if (skip) {
        if (manual) enhancerNotice(`Use o Enhancer em um rascunho de texto.`);
        else e.controller.submit(options);
        return;
      }
      if (!server) return enhancerNotice(`Não foi possível carregar o Enhancer. Tente novamente ou use #raw para enviar sem revisão.`);
      if (!manual && !canSend()) return;
      if (preferences.ready() && preferences.saving()) return enhancerNotice(`Aguarde enquanto o Enhancer salva suas preferências.`);
      previous?.attempt?.abort();
      const attempt = new AbortController();
      const original = previous?.draft ?? { text, parts: e.controller.parts().filter(part => !q(part)).map(part => ({ ...part })),
        scope: draftScope(), controller: e.controller, server, delivery: options };
      dispatchReview({ type: retry ? `retry` : `start`, attempt, draft: original });
      try {
        // Each mounted composer may have an old copy. Never infer OFF from an
        // unloaded or stale toggle, or send a draft to the Enhancer after OFF.
        if (!manual || retry || !preferences.ready()) {
          const wasEnabled = preferences.ready() && preferences.enabled();
          await preferences.refresh();
          if (review().attempt !== attempt) return;
          if (!g?.isConnected || current !== e.controller.value() || original.scope !== draftScope() || e.disabled || e.readOnly) return reset();
          if (!preferences.ready()) {
            if (retry) dispatchReview({ type: `failed`, attempt });
            else reset();
            enhancerNotice(`Não foi possível carregar o Enhancer. Tente novamente ou use #raw para enviar sem revisão.`);
            return;
          }
          if ((!manual || retry) && !preferences.enabled()) {
            if (retry) {
              dispatchReview({ type: `failed`, attempt });
              return enhancerNotice(`O Enhancer está desligado. Ative-o para tentar a IA novamente.`);
            }
            reset();
            if (wasEnabled) return enhancerNotice(`O Enhancer foi desligado. Confirme o envio do original.`);
            if (canSend()) e.controller.submit(options);
            return;
          }
        }
        const mode = preferences.selected();
        dispatchReview({ type: `loaded`, attempt, mode: mode.shortName });
        const context = usageContext();
        const names = e.controller.attachments().map(item => item.filename || item.mime).filter(Boolean);
        const result = await Lu(server, {
          text, mode: mode.id, force: retry ? false : manual,
          directory: context.location?.directory ?? te(),
          sessionID: context.sessionID ?? (e.controller.usageContext ? undefined : ne()),
          attachmentNames: names.length ? names : undefined
        }, AbortSignal.any([attempt.signal, AbortSignal.timeout(22000)]));
        if (review().attempt !== attempt) return;
        if (!g?.isConnected || current !== e.controller.value() || original.scope !== draftScope() || K() !== `normal` || e.disabled || e.readOnly) return reset();
        if ((!manual || retry) && result?.errorCode === `enhancer_disabled`) {
          if (retry) dispatchReview({ type: `failed`, attempt });
          else reset();
          void preferences.refresh();
          return enhancerNotice(retry ? `O Enhancer está desligado. Ative-o para tentar a IA novamente.` : `O Enhancer foi desligado. Confirme o envio do original.`);
        }
        const next = typeof result?.enhanced === `string` ? result.enhanced : ``;
        if (result?.ok !== true || !next.trim() || (result.original !== undefined && result.original !== text)) throw new Error();
        const changed = !result.skipped && next.trim() !== text.trim();
        const local = result.engine === `local-compiler`;
        if (retry && (local || !changed || result.engine === `bypass`)) {
          dispatchReview({ type: `failed`, attempt });
          return enhancerNotice(local ? `A IA remota não retornou uma nova versão. Sua revisão foi mantida.` :
            `A IA remota não alterou o rascunho. Sua revisão foi mantida.`);
        }
        // Only intentional bypasses are eligible for direct delivery. A failed
        // rewrite or an echo is not confirmation, even with auto-send enabled.
        const bypass = result.engine === `bypass` && result.skipped === true && next === text &&
          [`literal_prompt`, `trivial_greeting_or_ack`, `ultra_short_reply`, `too_long`, `already_structured`, `missing_context`].includes(result.skipReason);
        if (bypass) {
          reset();
          if (manual) enhancerNotice(`O texto original foi mantido.`);
          else if (canSend()) e.controller.submit({ ...options, reviewedText: text });
          return;
        }
        if (changed) {
          const parts = enhancedParts(next, original.parts);
          if (!parts || next.trimStart().startsWith(`/`) || parseLocalAction(next)) throw new Error();
          replaceDraft(next, parts);
        }
        const turn = result.turn === `followup` ? `Continuação` : result.turn === `initial` ? `Pedido inicial` : ``;
        const status = [408, 502, 504].includes(result.fallbackStatus) ? ` (HTTP ${result.fallbackStatus})` : ``;
        const reason = local && (result.fallbackReason === `timeout` ? `IA remota: tempo esgotado` :
          result.fallbackReason === `upstream_error` ? `IA remota indisponível${status}` :
          result.fallbackReason === `upstream_timeout` ? `IA remota: tempo esgotado no provedor${status}` :
          result.fallbackReason === `unavailable` ? `IA remota indisponível` : result.fallbackReason === `unchanged` && changed ? `IA remota sem alteração` : ``);
        const detail = [!changed && `Sem alteração`, turn, mode.shortName, local && `Revisão local sem IA`, reason].filter(Boolean).join(` · `);
        const retryable = local && [`unavailable`, `timeout`, `upstream_error`, `upstream_timeout`].includes(result.fallbackReason);
        const automatic = changed && !manual && autoSend() && !document.hidden && document.hasFocus() && !dialogs.active;
        dispatchReview({ type: `proposal`, attempt, detail, automatic, retryable });
        if (document.activeElement === document.body && document.hasFocus() && !dialogs.active) g?.focus({ preventScroll: true });
        if (automatic) sendTimer = setInterval(() => {
          if (review().attempt !== attempt || k() !== `countdown`) return;
          if (e.controller.value() !== next || !canSend() || document.hidden || !document.hasFocus() || dialogs.active || !autoSend()) return pause();
          if (review().seconds > 1) dispatchReview({ type: `tick`, attempt });
          else void sendReviewed();
        }, 1000);
      } catch (error) {
        if (review().attempt !== attempt) return;
        dispatchReview({ type: `failed`, attempt });
        if (error?.status === 502) return enhancerNotice(`Enhancer indisponível (HTTP 502)`);
        if (error?.status === 504 || error?.status === 408) return enhancerNotice(`Tempo esgotado no provedor (HTTP ${error.status})`);
        if (error?.name === `TimeoutError`) return enhancerNotice(`Tempo esgotado no Enhancer`);
        enhancerNotice(retry ? `Não foi possível tentar a IA novamente. Sua revisão foi mantida.` :
          `Não foi possível melhorar o texto. O original foi mantido.`);
      }
    },
    le = options => {
      if (editing()) {
        if (parseLocalAction(e.controller.value()) || K() !== `normal`) {
          reset();
          return e.controller.submit(options);
        }
        return sendReviewed(options);
      }
      return improve(false, options);
    };
  _(() => {
    const draft = review().draft;
    if (draft && (draft.controller !== e.controller || draft.server !== ee() || draft.scope !== draftScope() || K() !== `normal`)) reset();
  });
  r(() => {
    const shortcut = event => {
      if (event.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
      if (!p?.contains(event.target) && !(event.target === document.body && k() !== `idle`)) return;
      if (event.key === `Escape` && (k() === `loading` || k() === `reformulating` || k() === `countdown`)) {
        event.preventDefault();
        event.stopPropagation();
        if (editing()) pause();
        else restore();
      } else if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === `e`) {
        event.preventDefault();
        if (!event.repeat && e.controller.value().trim()) void improve(true);
      }
    };
    window.addEventListener(`keydown`, shortcut, true);
    window.addEventListener(`blur`, pause);
    document.addEventListener(`visibilitychange`, pause);
    s(() => {
      window.removeEventListener(`keydown`, shortcut, true);
      window.removeEventListener(`blur`, pause);
      document.removeEventListener(`visibilitychange`, pause);
      reset(`dispose`);
    });
  });
  let [W, de] = Te({
      start: !1,
      end: !1
    }),
    G = b(() => Yi(c)),
    fe = We(`(hover: none) and (pointer: coarse)`),
    [pe, he] = l();
  r(() => he(document.querySelector(`[data-slot="composer-touch-bar-mount"]`) ?? void 0)), _(() => {
    let t = G() !== void 0;
    t && e.controller.parts();
    let n = requestAnimationFrame(() => {
      t && h && g && (h.scrollTop += g.getBoundingClientRect().top - h.getBoundingClientRect().top), ye();
    });
    s(() => cancelAnimationFrame(n));
  });
  let ge = () => {
      let e = Math.abs(x.scrollLeft);
      de({
        start: e > 1,
        end: x.scrollWidth - x.clientWidth - e > 1
      });
    },
    [_e, ve] = l(0),
    ye = () => {
      let e = G() === void 0 ? v : h;
      e && ve(Math.min(16, Math.max(0, e.scrollHeight - e.clientHeight - e.scrollTop)));
    };
  r(() => {
    let e = new ResizeObserver(ge);
    e.observe(x), e.observe(D), ge();
    let onWheel = e => {
      if (x.scrollWidth <= x.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault(), x.scrollLeft += e.deltaY;
    };
    x.addEventListener(`wheel`, onWheel, {
      passive: !1
    });
    let t = new ResizeObserver(ye);
    g && t.observe(g), s(() => {
      e.disconnect(), t.disconnect(), x.removeEventListener(`wheel`, onWheel);
    });
  });
  let be = bd,
    xe = () => {
      let t = g && Ta(g);
      t !== void 0 && e.controller.onCursor(t);
    },
    K = b(() => e.controller.mode()),
    Se = b(() => ({
      opacity: +(K() === `normal`),
      "pointer-events": K() === `normal` ? `auto` : `none`,
      transition: `opacity 200ms ease`
    }));
    _(() => {
      let t = e.controller.parts();
    if (!g) return;
    let n = ha(g, t),
      r = !n && _a(t) && ga(g),
      i = Ad(be, kd(n, r));
      be = i.state, i.render && jf(g, t);
    });
  _(() => syncUsage());
  s(() => usageModule?.unmount?.(usageButton));
  let Ce = () => {
    if (c.popover.type === `history` || c.popover.type === `command-menu`) return {
      value: c.popover.query,
      label: t.t(c.popover.type === `history` ? `ui.promptInput.history` : `ui.promptInput.commands`),
      placeholder: c.popover.type === `history` ? t.t(`ui.promptInput.history.search`) : `/`,
      onValueChange: e.controller.setQuery,
      onKeyDown: e.controller.onKeyDown
    };
  };
  return (() => {
    var n = Jd(),
      r = n.firstChild,
      a = r.nextSibling,
      o = a.firstChild,
      s = o.firstChild,
      l = s.firstChild,
      _ = o.nextSibling,
      b = _.firstChild,
      P = b.firstChild;
    r.addEventListener(`change`, t => {
      let n = t.currentTarget.files;
      n && e.controller.addAttachments(Array.from(n)), t.currentTarget.value = ``;
    });
    var I = e.controller.setFileInput;
    typeof I == `function` ? N(I, r) : e.controller.setFileInput = r, C(n, m(d, {
      get when() {
        return M(() => !u.draftOnly)() && qi(c);
      },
      get children() {
        return m(Rf, {
          id: f,
          get emptyLabel() {
            return t.t(`ui.promptInput.noMatchingItems`);
          },
          get items() {
            return e.controller.suggestions();
          },
          get boundary() {
            return e.suggestionBoundary;
          },
          get activeID() {
            return Ji(c);
          },
          get search() {
            return Ce();
          },
          get history() {
            return M(() => c.popover.type === `history`)() ? K() : void 0;
          },
          onClose: t => e.controller.dispatch({
            type: g?.contains(t) ? `popover.close` : `popover.dismiss`
          }),
          onActiveChange: t => e.controller.dispatch({
            type: `popover.active`,
            id: t.id
          }),
          onSelect: t => e.controller.dispatch({
            type: `popover.select`,
            item: t
          })
        });
      }
    }), a), j(a, `drop`, e.controller.onDrop), j(a, `dragover`, e.controller.onDragOver), j(a, `dragenter`, e.controller.onDragEnter), a.addEventListener(`submit`, t => {
      t.preventDefault(), e.disabled || le();
    });
    var L = p;
    typeof L == `function` ? N(L, a) : p = a, C(a, m(d, {
      get when() {
        return !!review().draft;
      },
      get children() {
        var e = Ud(),
          t = e.firstChild.nextSibling,
          n = t.firstChild,
          r = n.nextSibling,
          i = r.nextSibling,
          a = t.nextSibling;
        return C(r, () => {
          if (k() === `loading`) return `Carregando preferências…`;
          if (k() === `reformulating`) return `Melhorando o prompt…`;
          if (k() === `sending`) return `Enviando…`;
          if (k() === `countdown`) return `Envio automático em ${review().seconds} s`;
          return `Revise antes de enviar`;
        }), C(i, F), C(a, m(d, {
          get when() {
            return editing();
          },
          get fallback() {
            if (k() === `sending`) return null;
            return [(() => {
              var e = Yd();
              return e.$$click = () => sendReviewed(), y(() => e.disabled = !canSend()), e;
            })(), (() => {
              var e = Xd();
              return e.$$click = restore, e;
            })()];
          },
          get children() {
            return [(() => {
              const button = comparePromptButton();
              button.$$click = compare;
              return button;
            })(), m(d, {
              get when() { return review().retryable; },
              get children() {
                const button = retryPromptButton();
                button.$$click = () => void improve(true, review().draft?.delivery, true);
                return button;
              }
            }), (() => {
              var e = Bd();
              return e.$$click = restore, e;
            })(), m(d, {
              get when() { return k() === `countdown`; },
              get children() {
                const button = Hd();
                button.$$click = pause;
                return button;
              }
            }), (() => {
              var e = Vd();
              return e.$$click = () => sendReviewed(), y(() => e.disabled = !canSend()), e;
            })()];
          }
        })), y(t => {
          var r = k(),
            i = k() === `reformulating` ? `gb-pe-banner-icon animate-spin` : `gb-pe-banner-icon`;
          return r !== t.e && w(e, `data-phase`, t.e = r), i !== t.t && w(n, `class`, t.t = i), t;
        }, {
          e: void 0,
          t: void 0
        }), e;
      }
    }), o), o.addEventListener(`scroll`, ye);
    var R = h;
    typeof R == `function` ? N(R, o) : h = o, C(o, m(d, {
      get when() {
        return K() === `normal`;
      },
      get children() {
        return m(Nf, {
          get attachments() {
            return e.controller.attachments();
          },
          get uploads() {
            return e.controller.uploads();
          },
          get comments() {
            return e.controller.comments();
          },
          get files() {
            return e.controller.files();
          },
          get activeCommentID() {
            return c.activeContextID;
          },
          get removeLabel() {
            return t.t(`ui.promptInput.removeAttachment`);
          },
          get onAttachmentClick() {
            return e.controller.openAttachment;
          },
          get preview() {
            return e.controller.previewAttachment;
          },
          onAttachmentRemove: t => e.controller.removeAttachment(t.id),
          onUploadCancel: t => e.controller.cancelUpload(t.id),
          onCommentClick: t => e.controller.toggleContext(t.key),
          onCommentRemove: t => e.controller.removeContext(t.key),
          onFileRemove: t => e.controller.removeContext(t.key),
          get quoteComment() {
            return e.controller.quoteComment;
          },
          get onQuoteFocus() {
            return e.controller.focusQuotePrompt;
          },
          onQuoteComment: (t, n) => e.controller.commentQuote(t.key, n),
          get quoteSubmit() {
            return u.submit.quote;
          },
          get searchPaths() {
            return e.controller.searchPaths;
          }
        });
      }
    }), s);
    var z = v;
    typeof z == `function` ? N(z, s) : v = s, s.addEventListener(`scroll`, ye), l.addEventListener(`focus`, () => e.controller.dispatch({
      type: `focus.editor`
    })), l.addEventListener(`compositionstart`, draftEdited), l.addEventListener(`paste`, t => {
      draftEdited();
      e.controller.onPaste(t), requestAnimationFrame(() => {
        let e = window.getSelection();
        if (!g || !v || !e?.isCollapsed || !e.rangeCount || !g.contains(e.anchorNode)) return;
        let t = e.getRangeAt(0).getBoundingClientRect();
        if (!t.height) return;
        let n = v.getBoundingClientRect();
        t.bottom > n.bottom - 16 && (v.scrollTop += t.bottom - n.bottom + 16), t.top < n.top + 16 && (v.scrollTop += t.top - n.top - 16);
      });
    }), l.$$pointerup = xe, l.$$keyup = xe, l.$$beforeinput = e => {
      draftEdited();
      e.inputType === `insertParagraph` && (e.preventDefault(), document.execCommand(`insertLineBreak`));
    }, l.$$keydown = t => {
      if (fe() && t.key === `Enter` && !t.metaKey && !t.ctrlKey) return;
      let n = !qi(c) && t.shiftKey && t.key === `ArrowUp` ? p?.getBoundingClientRect().height : void 0;
      if (!u.draftOnly && e.controller.onKeyDown(t, n)) return;
      let r = t.metaKey || t.ctrlKey;
      if (r && t.key === `ArrowUp` && !t.shiftKey && !t.altKey) {
        u.submit.queue?.editFirst() && t.preventDefault();
        return;
      }
      if (t.key === `Enter` && !t.shiftKey && !t.isComposing && t.keyCode !== 229) {
        if (t.preventDefault(), t.repeat) return;
        le(!fe() && t.altKey && !r ? {
          first: !0
        } : r && !fe() ? {
          alternate: !0
        } : void 0);
      }
    }, l.$$input = t => {
      let n = Mf(t.currentTarget),
        r = Ta(t.currentTarget) ?? ue(n),
        i = e.controller.parts();
      be = Ad(be, t.currentTarget.firstChild && _a(n) ? Sd : xd).state;
      let a = n.length === 1 ? n[0].content : n.map(e => e.content).join(``);
      draftEdited();
      if (editing() && !a.trim()) reset();
      e.controller.onInput(a, i.some(q) ? [...n, ...i.filter(q)] : n, r);
    }, l.$$contextmenu = e => {
      let t = (e.target instanceof Element ? e.target : void 0)?.closest(`[data-mention="session"]`),
        n = t ? Af.get(t) : void 0,
        r = i?.sessionMenu;
      n?.type !== `session` || !r || (e.preventDefault(), r({
        sessionID: n.id,
        x: e.clientX,
        y: e.clientY
      }));
    }, N(t => {
      g = t, e.controller.setEditor(t);
    }, l), C(s, m(d, {
      get when() {
        return !e.controller.value();
      },
      get children() {
        var e = Wd();
        return C(e, () => u.placeholder?.() ?? (K() === `shell` ? t.t(`ui.promptInput.placeholder.shell`) : t.t(`ui.promptInput.placeholder.normal`, {
          slash: `/`,
          at: `@`
        }))), y(t => {
          var n = K() === `normal` ? `auto` : `ltr`,
            r = {
              "font-mono! tracking-[-0.04px]": K() === `shell`
            },
            i = K() === `normal` ? `plaintext` : void 0;
          return n !== t.e && w(e, `dir`, t.e = n), t.t = E(e, r, t.t), i !== t.a && A(e, `unicode-bidi`, t.a = i), t;
        }, {
          e: void 0,
          t: void 0,
          a: void 0
        }), e;
      }
    }), null), C(_, m(d, {
      get when() {
        return !fe();
      },
      get children() {
        var n = Gd();
        return C(n, m(Pf, {
          get disabled() {
            return u.draftOnly || K() === `shell`;
          },
          get title() {
            return t.t(`ui.promptInput.add`);
          },
          get keybind() {
            return e.attachKeybind ?? [`Mod`, `U`];
          },
          get attachLabel() {
            return t.t(`ui.promptInput.attachments`);
          },
          get attachShortcut() {
            return e.attachShortcut ?? `Mod+U`;
          },
          get commandsLabel() {
            return t.t(`ui.promptInput.commands`);
          },
          get contextLabel() {
            return t.t(`ui.promptInput.context`);
          },
          get shellLabel() {
            return t.t(`ui.promptInput.shell`);
          },
          get onAttach() {
            return e.controller.attach;
          },
          get onCommands() {
            return e.controller.openCommands;
          },
          get onContext() {
            return e.controller.openContext;
          },
          get onShell() {
            return e.controller.openShell;
          }
        })), y(e => {
          var t = K() === `shell`,
            r = K() === `shell` || void 0,
            i = Se();
          return t !== e.e && w(n, `aria-hidden`, e.e = t), r !== e.t && (n.inert = e.t = r), e.a = T(n, i, e.a), e;
        }, {
          e: void 0,
          t: void 0,
          a: void 0
        }), n;
      }
    }), b), b.$$focusin = () => document.activeElement?.scrollIntoView({
      block: `nearest`,
      inline: `nearest`
    }), b.addEventListener(`scroll`, ge);
    var B = x;
    typeof B == `function` ? N(B, b) : x = b;
    var V = D;
    return typeof V == `function` ? N(V, P) : D = P, C(P, m(d, {
      get when() {
        return u.agent;
      },
      keyed: !0,
      children: e => m(If, {
        fitMenuToOptions: !0,
        get title() {
          return t.t(`ui.promptInput.chooseAgent`);
        },
        keybind: [`Mod`, `.`],
        control: e
      })
    }), null), C(P, m(d, {
      get when() {
        return e.modelControlsVisible ?? !0;
      },
      get children() {
        return [M(() => e.modelControl), m(d, {
          get when() {
            return u.variant;
          },
          keyed: !0,
          children: e => m(d, {
            get when() {
              return e.options().length > 0;
            },
            get children() {
              return m(nd, {
                get title() {
                  return t.t(`ui.promptInput.chooseVariant`);
                },
                control: e
              });
            }
          })
        })];
      }
    }), null), C(P, m(ru, {
      get model() {
        return e.activeModel;
      }
    }), null), C(P, m(zu, {
      preferences,
      server: ee,
      get disabled() {
        return e.disabled || e.readOnly || k() !== `idle`;
      },
      get busy() { return k() === `reformulating`; },
      getText: () => e.controller.value(),
      improve: () => improve(true)
    }), null), C(P, m(Y, {
      type: `button`,
      variant: `ghost-muted`,
      size: `normal`,
      class: `ch-access-composer-button gap-1 px-1.5`,
      "data-slot": `composer-access`,
      style: {
        height: `28px`
      },
      "aria-label": `Acesso`,
      title: `Acesso e permissões`,
      onClick: () => window.__CATHORIZON_ACCESS__?.open(),
      children: `Acesso`
    }), null), C(P, (() => {
      const button = usageComposerButton();
      usageButton = button;
      syncUsage();
      return button;
    })(), null), C(_, m(d, {
      get when() {
        return !fe();
      },
      get children() {
        var n = qd();
        return C(n, m(bn, {
          get baseText() {
            return e.controller.value();
          },
          get disabled() {
            return e.disabled;
          },
          onTranscript: e => {
            g && (g.textContent = e, g.dispatchEvent(new InputEvent(`input`, {
              bubbles: !0,
              inputType: `insertText`,
              data: e
            })), v && (v.scrollTop = v.scrollHeight));
          }
        }), null), C(n, m(d, {
          get when() {
            return K() === `normal`;
          },
          get children() {
            return m(Bf, {
              onSubmit: le,
              get disabled() { return processing() || !canSend(); },
              get controller() {
                return e.controller;
              },
              get keybind() {
                return e.alternateKeybind ?? [`Mod`, `Enter`];
              },
              get firstKeybind() {
                return e.queueFirstKeybind ?? [`Alt`, `Enter`];
              },
              get firstLabel() {
                return e.queueFirstLabel;
              }
            });
          }
        }), null), C(n, m(d, {
          get when() {
            return K() === `shell`;
          },
          get children() {
            return m(Y, {
              "data-action": `composer-exit-shell`,
              type: `button`,
              variant: `ghost-faint`,
              size: `small`,
              class: `me-3 gap-1.5 px-1.5`,
              onClick: () => {
                e.controller.dispatch({
                  type: `mode.normal`
                }), e.controller.restoreFocus();
              },
              get children() {
                return [M(() => t.t(`ui.promptInput.exitShell`)), (() => {
                  var t = Kd();
                  return C(t, m(qt, {
                    get keys() {
                      return e.exitShellKeybind ?? [`ESC`];
                    },
                    variant: `neutral`
                  })), t;
                })()];
              }
            });
          }
        }), null), C(n, m(Vf, {
          get mode() {
            return K();
          },
          get stopping() {
            return u.submit.stopping();
          },
          get busy() {
            return (u.submit.busy?.() ?? !1) || processing();
          },
          get disabled() {
            return !canSend() || processing();
          },
          get sendLabel() {
            return t.t(`ui.promptInput.send`);
          },
          get stopLabel() {
            return t.t(`ui.promptInput.stop`);
          },
          onSubmit: () => le(),
          get onStop() {
            return e.controller.stop;
          }
        }), null), n;
      }
    }), null), C(n, m(d, {
      get when() {
        return fe();
      },
      get children() {
        return m(d, {
          get when() {
            return pe();
          },
          get fallback() {
            return m(Hf, {
              get busy() { return processing(); },
              get controller() {
                return e.controller;
              },
              onSubmit: le
            });
          },
          children: t => m(O, {
            get mount() {
              return t();
            },
            get children() {
              return m(Hf, {
                get busy() { return processing(); },
                get controller() {
                  return e.controller;
                },
                docked: !0,
                onSubmit: le
              });
            }
          })
        });
      }
    }), null), y(r => {
      var i = `relative size-full flex flex-col gap-0 ${e.class ?? ``}`,
        u = e.borderUnderlay ? `true` : void 0,
        d = k() === `idle` ? void 0 : k(),
        p = G() === void 0 ? void 0 : `${G()}px`,
        m = {
          "shadow-[var(--v2-elevation-raised)]": !e.borderUnderlay,
          "flex flex-col": G() !== void 0
        },
        h = G() === void 0 ? void 0 : ``,
        g = {
          "flex-1 overflow-y-auto no-scrollbar": G() !== void 0
        },
        v = `${_e()}px`,
        y = G() === void 0,
        x = t.t(`ui.promptInput.label`),
        C = c.popover.type === `history` ? f : void 0,
        D = K() === `normal` ? `auto` : `ltr`,
        O = !e.disabled && !e.readOnly,
        j = K() === `normal` ? `sentences` : `off`,
        M = K() === `normal` ? `on` : `off`,
        N = fe() ? `enter` : void 0,
        P = K() === `normal`,
        F = {
          "font-mono! tracking-[-0.04px]": K() === `shell`,
          "opacity-50": e.disabled,
          "gb-pe-editor-scanning": k() === `reformulating`
        },
        I = K() === `normal` ? `plaintext` : void 0,
        L = !!(fe() && K() === `shell`),
        R = W.start,
        z = W.end,
        B = {
          "ms-0.5 me-1.5": !fe()
        },
        V = K() === `shell`,
        H = K() === `shell` || void 0,
        U = Se();
      return i !== r.e && S(n, r.e = i), u !== r.t && w(a, `data-dock-border-underlay`, r.t = u), d !== r.a && w(a, `data-pe-stage`, r.a = d), p !== r.o && A(a, `height`, r.o = p), r.i = E(a, m, r.i), h !== r.n && w(o, `data-history-preview`, r.n = h), r.s = E(o, g, r.s), v !== r.h && A(o, `--composer-fade-bottom`, r.h = v), y !== r.r && s.classList.toggle(`max-h-[180px]`, r.r = y), x !== r.d && w(l, `aria-label`, r.d = x), C !== r.l && w(l, `aria-controls`, r.l = C), D !== r.u && w(l, `dir`, r.u = D), O !== r.c && w(l, `contenteditable`, r.c = O), j !== r.w && w(l, `autocapitalize`, r.w = j), M !== r.m && w(l, `autocorrect`, r.m = M), N !== r.f && w(l, `enterkeyhint`, r.f = N), P !== r.y && w(l, `spellcheck`, r.y = P), r.g = E(l, F, r.g), I !== r.p && A(l, `unicode-bidi`, r.p = I), L !== r.b && _.classList.toggle(`hidden`, r.b = L), R !== r.T && w(b, `data-overflow-start`, r.T = R), z !== r.A && w(b, `data-overflow-end`, r.A = z), r.O = E(b, B, r.O), V !== r.I && w(b, `aria-hidden`, r.I = V), H !== r.S && (b.inert = r.S = H), r.W = T(b, U, r.W), r;
    }, {
      e: void 0,
      t: void 0,
      a: void 0,
      o: void 0,
      i: void 0,
      n: void 0,
      s: void 0,
      h: void 0,
      r: void 0,
      d: void 0,
      l: void 0,
      u: void 0,
      c: void 0,
      w: void 0,
      m: void 0,
      f: void 0,
      y: void 0,
      g: void 0,
      p: void 0,
      b: void 0,
      T: void 0,
      A: void 0,
      O: void 0,
      I: void 0,
      S: void 0,
      W: void 0
    }), n;
  })();
}
var Af = new WeakMap();
function jf(e, t) {
  let n = document.activeElement === e;
  if (e.replaceChildren(...t.flatMap(e => {
    if (q(e)) return [];
    if (e.type === `text`) return [document.createTextNode(e.content)];
    let t = document.createElement(`span`);
    return Af.set(t, e), t.textContent = e.content, t.contentEditable = `false`, t.dir = `auto`, t.style.unicodeBidi = `isolate`, t.dataset.mention = e.type === `file` && e.mime === `application/x-directory` ? `reference` : e.type, e.type === `session` && (t.title = e.id), e.type === `agent` && (t.dataset.name = e.name), e.type === `skill` && (t.dataset.id = e.id, t.dataset.name = e.name), e.type === `file` && (t.dataset.path = e.path, e.mime && (t.dataset.mime = e.mime), e.filename && (t.dataset.filename = e.filename)), [t];
  })), !n || t.every(e => q(e) || e.type === `text` && !e.content)) return;
  let r = window.getSelection(),
    i = document.createRange();
  i.selectNodeContents(e), i.collapse(!1), r?.removeAllRanges(), r?.addRange(i);
}
function Mf(e) {
  let t = [],
    n = ``,
    r = 0,
    i = () => {
      n &&= (t.push({
        type: `text`,
        content: n,
        start: r,
        end: r + n.length
      }), r += n.length, ``);
    },
    a = e => {
      i();
      let n = e.textContent ?? ``,
        a = Af.get(e);
      if (a?.type === `session`) {
        t.push({
          ...a,
          content: n,
          start: r,
          end: r + n.length
        }), r += n.length;
        return;
      }
      if (e.dataset.mention === `agent`) {
        let i = {
          type: `agent`,
          name: e.dataset.name ?? n.slice(1),
          content: n,
          start: r,
          end: r + n.length
        };
        t.push(a?.type === `agent` ? {
          ...a,
          ...i
        } : i), r += n.length;
        return;
      }
      if (e.dataset.mention === `skill`) {
        let i = {
          type: `skill`,
          id: Bt.make(e.dataset.id ?? n.slice(1)),
          name: Vt.make(e.dataset.name ?? n.slice(1)),
          content: n,
          start: r,
          end: r + n.length
        };
        t.push(a?.type === `skill` ? {
          ...a,
          ...i
        } : i), r += n.length;
        return;
      }
      let o = {
          type: `file`,
          path: e.dataset.path ?? n.slice(1),
          content: n,
          start: r,
          end: r + n.length
        },
        s = a?.type === `file` ? {
          ...a,
          ...o
        } : o;
      e.dataset.mime && (s.mime = e.dataset.mime), e.dataset.filename && (s.filename = e.dataset.filename), t.push(s), r += n.length;
    },
    o = e => {
      if (e.nodeType === Node.TEXT_NODE) {
        n += e.textContent ?? ``;
        return;
      }
      if (e instanceof HTMLElement) {
        if (e.dataset.mention) {
          a(e);
          return;
        }
        if (e.tagName === `BR`) {
          n += `
`;
          return;
        }
        Array.from(e.childNodes).forEach(o);
      }
    };
  return Array.from(e.childNodes).forEach((e, t, r) => {
    o(e), e instanceof HTMLElement && [`DIV`, `P`].includes(e.tagName) && t < r.length - 1 && (n += `
`);
  }), i(), t.every(e => e.type === `text`) && t.every(e => e.content.replace(/[\n\u200B]/g, ``) === ``) ? [{
    type: `text`,
    content: ``,
    start: 0,
    end: 0
  }] : t.length > 0 ? t : [{
    type: `text`,
    content: ``,
    start: 0,
    end: 0
  }];
}
function Nf(e) {
  let t = qe(),
    n = e => e.size === 0 ? 100 : Math.floor(e.loaded / e.size * 100),
    [r, i] = Te({}),
    a = e => e.type === `quote` ? fd(e) : void 0,
    o = t => t.type === `quote` && e.quoteComment.key() !== t.key,
    l = t => t.key === e.activeCommentID || t.key === e.quoteComment.key(),
    f = b(() => e.comments?.find(t => t.type === `quote` && t.key === e.quoteComment.key()));
  return m(d, {
    get when() {
      return e.attachments.length > 0 || (e.uploads?.length ?? 0) > 0 || (e.comments?.length ?? 0) > 0 || (e.files?.length ?? 0) > 0;
    },
    get children() {
      var p = Zd(),
        h = p.firstChild;
      return h.nextSibling.nextSibling, C(h, m(u, {
        get each() {
          return e.comments ?? [];
        },
        children: t => (() => {
          var n = Qd(),
            r = n.firstChild;
          return N(e => {
            i(t.key, e), s(() => i(t.key, void 0));
          }, n), C(n, m(Kt, {
            get value() {
              return t.comment;
            },
            placement: `top`,
            openDelay: 800,
            get disabled() {
              return t.type === `quote` || t.type === `note` && !t.comment.trim();
            },
            contentClass: `max-w-[300px] break-words`,
            get children() {
              return m(pd, {
                get comment() {
                  return t.comment ?? ``;
                },
                get target() {
                  return ld(t);
                },
                get title() {
                  return a(t);
                },
                get tooltip() {
                  return o(t) || t.type === `note` && !t.comment.trim();
                },
                get active() {
                  return l(t);
                },
                onClick: () => {
                  if (t.type !== `quote`) return e.onCommentClick?.(t);
                  e.quoteComment.set(e.quoteComment.key() === t.key ? void 0 : t.key);
                }
              });
            }
          }), r), r.$$click = () => e.onCommentRemove?.(t), C(r, m(J, {
            name: `outline-xmark`,
            class: `text-v2-icon-icon-contrast`
          })), y(() => w(r, `aria-label`, e.removeLabel)), n;
        })()
      }), null), C(h, m(u, {
        get each() {
          return e.files ?? [];
        },
        children: n => (() => {
          var r = ef(),
            i = r.firstChild;
          return C(r, m(Kt, {
            get value() {
              return n.path;
            },
            placement: `top`,
            contentClass: `break-all`,
            get children() {
              return m(id, {
                get title() {
                  return n.name ?? yt(n.path);
                },
                surface: `base`,
                get children() {
                  return [m(dn, {
                    get node() {
                      return {
                        path: n.path,
                        type: `file`
                      };
                    }
                  }), (() => {
                    var e = $d();
                    return C(e, () => _d(n.name ?? n.path, `text/plain`, t.t(`ui.common.file`)), null), C(e, m(d, {
                      get when() {
                        return n.selection;
                      },
                      children: e => e().startLine === e().endLine ? `:${e().startLine}` : `:${e().startLine}-${e().endLine}`
                    }), null), e;
                  })()];
                }
              });
            }
          }), i), i.$$click = () => e.onFileRemove?.(n), C(i, m(J, {
            name: `outline-xmark`,
            class: `text-v2-icon-icon-contrast`
          })), y(() => w(i, `aria-label`, e.removeLabel)), r;
        })()
      }), null), C(h, m(u, {
        get each() {
          return e.attachments;
        },
        children: n => {
          let r = n.mime.startsWith(`image/`),
            [i] = c(() => r && n, e.preview),
            a = () => i.state === `ready` ? i() : void 0,
            o = () => i.state === `errored` || i.state === `ready` && !i();
          return (() => {
            var i = Qd(),
              s = i.firstChild;
            return C(i, m(Kt, {
              get value() {
                return M(() => n.type === `path`)() ? n.path : n.filename;
              },
              placement: `top`,
              contentClass: `break-all`,
              get children() {
                return m(d, {
                  get when() {
                    return r && !o();
                  },
                  get fallback() {
                    return m(id, {
                      get title() {
                        return n.filename;
                      },
                      get children() {
                        return _d(n.filename, n.mime, t.t(`ui.common.file`));
                      }
                    });
                  },
                  get children() {
                    return [m(d, {
                      get when() {
                        return a();
                      },
                      get fallback() {
                        return nf();
                      },
                      children: t => (() => {
                        var r = rf();
                        return r.$$click = t => e.onAttachmentClick?.(n, t.currentTarget), y(e => {
                          var i = t(),
                            a = n.filename;
                          return i !== e.e && w(r, `src`, e.e = i), a !== e.t && w(r, `alt`, e.t = a), e;
                        }, {
                          e: void 0,
                          t: void 0
                        }), r;
                      })()
                    }), tf()];
                  }
                });
              }
            }), s), s.$$click = () => e.onAttachmentRemove(n), C(s, m(J, {
              name: `outline-xmark`,
              class: `text-v2-icon-icon-contrast`
            })), y(() => w(s, `aria-label`, e.removeLabel)), i;
          })();
        }
      }), null), C(h, m(u, {
        get each() {
          return e.uploads ?? [];
        },
        children: r => (() => {
          var i = of(),
            a = i.firstChild;
          return C(i, m(Kt, {
            get value() {
              return r.filename;
            },
            placement: `top`,
            contentClass: `break-all`,
            get children() {
              return m(id, {
                get title() {
                  return r.filename;
                },
                get children() {
                  var e = af();
                  return C(e, m(pn, {
                    get percentage() {
                      return n(r);
                    }
                  }), null), C(e, () => t.t(`ui.promptInput.uploading`, {
                    percent: n(r)
                  }), null), e;
                }
              });
            }
          }), a), a.$$click = () => e.onUploadCancel?.(r), C(a, m(J, {
            name: `outline-xmark`,
            class: `text-v2-icon-icon-contrast`
          })), y(() => w(a, `aria-label`, t.t(`ui.promptInput.cancelUpload`))), i;
        })()
      }), null), C(p, m(d, {
        get when() {
          return f();
        },
        keyed: !0,
        children: t => m(d, {
          get when() {
            return r[t.key];
          },
          children: n => m(Rd, {
            get anchor() {
              return n();
            },
            get source() {
              return e.quoteComment.anchor();
            },
            get text() {
              return t.text;
            },
            get comment() {
              return t.comment ?? ``;
            },
            get view() {
              return pe(e.quoteComment.state(), t.key, t.comment ?? ``);
            },
            mention: t => e.searchPaths?.(t) ?? Promise.resolve([]),
            get onInput() {
              return e.quoteComment.setDraft;
            },
            get send() {
              return M(() => !!e.quoteSubmit)() && {
                available: e.quoteSubmit.available(),
                delivery: e.quoteSubmit.delivery(),
                onSubmit: t => e.quoteComment.send(t, e.quoteSubmit.onSubmit)
              };
            },
            onSubmit: n => {
              e.onQuoteComment?.(t, n), e.quoteComment.set(), e.onQuoteFocus?.();
            },
            onClose: t => {
              e.quoteComment.set(), t && e.onQuoteFocus?.();
            }
          })
        })
      }), null), p;
    }
  });
}
function Pf(e) {
  let t = Ff();
  return m(Kt, {
    placement: `top`,
    get value() {
      return [M(() => e.title), m(qt, {
        get keys() {
          return e.keybind ?? [];
        },
        variant: `neutral`
      })];
    },
    get children() {
      return m(X, {
        gutter: 6,
        modal: !1,
        placement: `top-start`,
        get children() {
          return [m(X.Trigger, a(() => t.trigger, {
            as: Wt,
            "data-action": `composer-attach`,
            type: `button`,
            get icon() {
              return m(J, {
                name: `plus`
              });
            },
            variant: `ghost-muted`,
            size: `large`,
            get disabled() {
              return e.disabled;
            },
            get "aria-label"() {
              return e.title;
            }
          })), m(X.Portal, {
            get children() {
              return m(X.Content, {
                get onCloseAutoFocus() {
                  return t.onCloseAutoFocus;
                },
                class: `[&_[data-slot=menu-v2-item-shortcut]]:w-5 [&_[data-slot=menu-v2-item-shortcut]]:justify-center`,
                style: {
                  "min-width": `180px`
                },
                get children() {
                  return [m(X.Item, {
                    get onSelect() {
                      return e.onAttach;
                    },
                    get shortcut() {
                      return e.attachShortcut;
                    },
                    get children() {
                      return e.attachLabel;
                    }
                  }), m(X.Separator, {}), m(X.Item, {
                    get onSelect() {
                      return e.onCommands;
                    },
                    shortcut: `/`,
                    get children() {
                      return e.commandsLabel;
                    }
                  }), m(X.Item, {
                    get onSelect() {
                      return e.onContext;
                    },
                    shortcut: `@`,
                    get children() {
                      return e.contextLabel;
                    }
                  }), m(X.Item, {
                    get onSelect() {
                      return e.onShell;
                    },
                    shortcut: `!`,
                    get children() {
                      return e.shellLabel;
                    }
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
function Ff() {
  let e;
  return {
    trigger: {
      onPointerDown: t => {
        e = t.currentTarget;
      },
      onKeyDown: t => {
        t.key !== `Escape` && (e = void 0);
      }
    },
    onCloseAutoFocus: t => {
      if (!e) return;
      t.preventDefault();
      let n = document.activeElement;
      n && n !== document.body && !n.closest(`[role="menu"]`) || e.focus({
        preventScroll: !0,
        focusVisible: !1
      });
    }
  };
}
function If(e) {
  let t = () => e.control.current(),
    n = () => e.control.options().find(e => e.id === t())?.providerID;
  return m(Lf, {
    get mobileDrawer() {
      return e.mobileDrawer;
    },
    get fitMenuToOptions() {
      return e.fitMenuToOptions;
    },
    get title() {
      return e.title;
    },
    get class() {
      return e.class;
    },
    get keybind() {
      return e.control.keybind?.() ?? e.keybind;
    },
    get options() {
      return e.control.options();
    },
    get current() {
      return t();
    },
    get currentIcon() {
      return m(d, {
        get when() {
          return M(() => !!e.model)() && n();
        },
        children: e => m(en, {
          get provider() {
            return {
              id: e(),
              name: e()
            };
          },
          class: `shrink-0 opacity-60`
        })
      });
    },
    get onSelect() {
      return e.control.onSelect;
    }
  });
}
function Lf(e) {
  let t = We(`(max-width: 767px)`),
    [n, r] = Te({
      open: !1,
      loaded: !1
    }),
    i = Ff(),
    o,
    s = t => {
      r(`open`, t), t && r(`loaded`, !0), e.onOpenChange?.(t);
    };
  _(() => {
    !t() && n.open && s(!1);
  });
  let c = () => [M(() => e.currentIcon), (() => {
    var t = sf();
    return C(t, () => e.options.find(t => t.id === e.current)?.label ?? e.current), t;
  })(), (() => {
    var e = cf();
    return C(e, m(J, {
      name: `chevron-down`
    })), e;
  })()];
  return m(Kt, {
    get inactive() {
      return M(() => !!e.mobileDrawer)() && t();
    },
    placement: `top`,
    get value() {
      return [M(() => e.title), m(qt, {
        get keys() {
          return e.keybind ?? [];
        },
        variant: `neutral`
      })];
    },
    get children() {
      return m(d, {
        get when() {
          return M(() => !!e.mobileDrawer)() && t();
        },
        get fallback() {
          return m(X, {
            gutter: 6,
            modal: !1,
            placement: `top-start`,
            get onOpenChange() {
              return e.onOpenChange;
            },
            get children() {
              return [m(X.Trigger, a(() => i.trigger, {
                as: Y,
                variant: `ghost-muted`,
                size: `normal`,
                get class() {
                  return `max-w-[220px] justify-start ![font-weight:440] ${e.class ?? ``}`;
                },
                get "aria-label"() {
                  return e.title;
                },
                get children() {
                  return c();
                }
              })), m(X.Portal, {
                get children() {
                  return m(X.Content, {
                    get onCloseAutoFocus() {
                      return i.onCloseAutoFocus;
                    },
                    get class() {
                      return e.fitMenuToOptions ? `!min-w-0` : void 0;
                    },
                    get children() {
                      return m(X.RadioGroup, {
                        get value() {
                          return e.current;
                        },
                        get onChange() {
                          return e.onSelect;
                        },
                        get children() {
                          return m(u, {
                            get each() {
                              return e.options;
                            },
                            children: t => m(X.RadioItem, {
                              get value() {
                                return t.id;
                              },
                              get class() {
                                return e.fitMenuToOptions ? `capitalize !gap-6` : `capitalize`;
                              },
                              closeOnSelect: !0,
                              get children() {
                                return t.label;
                              }
                            })
                          });
                        }
                      });
                    }
                  });
                }
              })];
            }
          });
        },
        get children() {
          return [m(Y, {
            ref: e => {
              o = e;
            },
            variant: `ghost-muted`,
            size: `normal`,
            get class() {
              return `max-w-[220px] justify-start ![font-weight:440] ${e.class ?? ``}`;
            },
            get "aria-label"() {
              return e.title;
            },
            "aria-haspopup": `dialog`,
            get "aria-expanded"() {
              return n.open;
            },
            onClick: () => s(!0),
            get children() {
              return c();
            }
          }), m(d, {
            get when() {
              return n.loaded;
            },
            get children() {
              return m(h, {
                get children() {
                  return m(Sf, {
                    hideHeader: !0,
                    get title() {
                      return e.title;
                    },
                    get open() {
                      return n.open;
                    },
                    onOpenChange: s,
                    returnFocus: () => o,
                    get children() {
                      var t = lf();
                      return C(t, m(u, {
                        get each() {
                          return e.options;
                        },
                        children: t => m(Y, {
                          variant: `ghost`,
                          class: `w-full !h-10 !justify-start !rounded-none !px-3 !font-[440] capitalize focus-visible:!outline-offset-[-2px]`,
                          get "aria-pressed"() {
                            return e.current === t.id;
                          },
                          get "data-state"() {
                            return e.current === t.id ? `pressed` : void 0;
                          },
                          onClick: () => {
                            e.onSelect(t.id), s(!1);
                          },
                          get children() {
                            return [M(() => t.label), m(d, {
                              get when() {
                                return e.current === t.id;
                              },
                              get children() {
                                return m(J, {
                                  name: `check`,
                                  class: `ms-auto`
                                });
                              }
                            })];
                          }
                        })
                      })), t;
                    }
                  });
                }
              });
            }
          })];
        }
      });
    }
  });
}
function Rf(e) {
  let t = qe(),
    r = e.id ?? n(),
    i = v(() => e.activeID),
    a,
    [o, c] = Te({
      maxHeight: Cf
    }),
    l = t => c(`maxHeight`, zf(t, e.search !== void 0 || !!e.history, !!e.history));
  _(() => {
    if (!e.history || !e.activeID) return;
    let t = requestAnimationFrame(() => a?.querySelector(`[data-active]`)?.scrollIntoView({
      block: `nearest`
    }));
    s(() => cancelAnimationFrame(t));
  }), _(() => {
    if (!e.history) return;
    let t = t => {
      !(t.target instanceof Node) || a?.contains(t.target) || e.onClose?.(t.target);
    };
    document.addEventListener(`pointerdown`, t), document.addEventListener(`focusin`, t), s(() => {
      document.removeEventListener(`pointerdown`, t), document.removeEventListener(`focusin`, t);
    });
  });
  let f = () => {
    let t = e.boundary?.();
    return t?.isConnected ? t : void 0;
  };
  return _(() => l(f()?.clientHeight ?? Cf * 2)), Lt(f, e => l(e.height)), (() => {
    var n = df();
    n.$$mousedown = e => e.preventDefault();
    var s = a;
    return typeof s == `function` ? N(s, n) : a = n, C(n, m(d, {
      get when() {
        return e.history;
      },
      get children() {
        return [m(d, {
          get when() {
            return e.search;
          },
          children: t => (() => {
            var n = ff(),
              i = n.firstChild;
            return i.$$mousedown = e => e.stopPropagation(), i.$$keydown = e => t().onKeyDown(e), i.$$input = e => t().onValueChange(e.currentTarget.value), N(e => requestAnimationFrame(() => e.isConnected && e.focus()), i), w(i, `spellcheck`, !1), w(i, `aria-controls`, r), y(n => {
              var a = t().label,
                o = t().placeholder,
                s = e.activeID ? `${r}-${e.activeID}` : void 0;
              return a !== n.e && w(i, `aria-label`, n.e = a), o !== n.t && w(i, `placeholder`, n.t = o), s !== n.a && w(i, `aria-activedescendant`, n.a = s), n;
            }, {
              e: void 0,
              t: void 0,
              a: void 0
            }), y(() => i.value = t().value), n;
          })()
        }), m(Rt, {
          class: `min-h-0 flex-1`,
          get children() {
            var n = uf();
            return w(n, `id`, r), C(n, m(d, {
              get when() {
                return e.items.length;
              },
              get fallback() {
                return (() => {
                  var t = pf();
                  return C(t, () => e.emptyLabel), t;
                })();
              },
              get children() {
                return m(u, {
                  get each() {
                    return e.items;
                  },
                  children: n => (() => {
                    var i = mf(),
                      a = i.firstChild;
                    return i.$$click = () => e.onSelect(n), i.$$pointermove = t => {
                      (t.movementX || t.movementY) && e.onActiveChange(n);
                    }, C(a, () => n.label || n.description || t.t(`ui.promptInput.history.contextOnly`)), C(i, m(d, {
                      get when() {
                        return n.description;
                      },
                      get children() {
                        return m(J, {
                          name: `file-document`,
                          size: `small`,
                          class: `shrink-0 text-v2-icon-icon-muted`
                        });
                      }
                    }), null), y(t => {
                      var o = `${r}-${n.id}`,
                        s = e.activeID === n.id,
                        c = n.id,
                        l = e.activeID === n.id ? `` : void 0,
                        u = e.history === `shell` ? `ltr` : `auto`,
                        d = e.history === `shell` ? `var(--font-family-mono)` : void 0,
                        f = e.history === `shell` ? 440 : `var(--font-weight-regular)`;
                      return o !== t.e && w(i, `id`, t.e = o), s !== t.t && w(i, `aria-selected`, t.t = s), c !== t.a && w(i, `data-suggestion-id`, t.a = c), l !== t.o && w(i, `data-active`, t.o = l), u !== t.i && w(a, `dir`, t.i = u), d !== t.n && A(a, `font-family`, t.n = d), f !== t.s && A(a, `font-weight`, t.s = f), t;
                    }, {
                      e: void 0,
                      t: void 0,
                      a: void 0,
                      o: void 0,
                      i: void 0,
                      n: void 0,
                      s: void 0
                    }), i;
                  })()
                });
              }
            })), y(() => w(n, `aria-label`, t.t(`ui.promptInput.history`))), n;
          }
        })];
      }
    }), null), C(n, m(d, {
      get when() {
        return !e.history;
      },
      get children() {
        return [m(d, {
          get when() {
            return e.search;
          },
          children: e => (() => {
            var t = hf(),
              n = t.firstChild;
            return n.$$mousedown = e => e.stopPropagation(), n.$$keydown = t => e().onKeyDown(t), n.$$input = t => e().onValueChange(t.currentTarget.value), N(e => requestAnimationFrame(() => e.focus()), n), y(t => {
              var r = e().label,
                i = e().placeholder;
              return r !== t.e && w(n, `aria-label`, t.e = r), i !== t.t && w(n, `placeholder`, t.t = i), t;
            }, {
              e: void 0,
              t: void 0
            }), y(() => n.value = e().value), t;
          })()
        }), m(d, {
          get when() {
            return e.items.length > 0;
          },
          get fallback() {
            return (() => {
              var t = pf();
              return C(t, () => e.emptyLabel), t;
            })();
          },
          get children() {
            return m(Ue, {
              get each() {
                return e.items;
              },
              by: `id`,
              children: t => (() => {
                var n = vf(),
                  r = n.firstChild,
                  a = r.firstChild;
                return n.$$click = () => e.onSelect(t()), n.$$pointermove = n => {
                  (n.movementX || n.movementY) && e.onActiveChange(t());
                }, C(r, m(Uf, {
                  get item() {
                    return t();
                  }
                }), a), C(a, () => t().label), C(r, m(d, {
                  get when() {
                    return t().description;
                  },
                  get children() {
                    var e = gf();
                    return C(e, () => t().description), e;
                  }
                }), null), C(n, m(d, {
                  get when() {
                    return t().keybind?.length;
                  },
                  get children() {
                    var e = _f();
                    return C(e, () => t().keybind?.join(`+`)), e;
                  }
                }), null), y(e => {
                  var r = t().id,
                    a = i(t().id) ? `` : void 0,
                    o = !!i(t().id);
                  return r !== e.e && w(n, `data-suggestion-id`, e.e = r), a !== e.t && w(n, `data-active`, e.t = a), o !== e.a && n.classList.toggle(`bg-v2-overlay-simple-overlay-hover`, e.a = o), e;
                }, {
                  e: void 0,
                  t: void 0,
                  a: void 0
                }), n;
              })()
            });
          }
        })];
      }
    }), null), y(t => {
      var r = !e.history,
        i = !!e.history,
        a = `${o.maxHeight}px`;
      return r !== t.e && n.classList.toggle(`overflow-auto`, t.e = r), i !== t.t && n.classList.toggle(`overflow-hidden`, t.t = i), a !== t.a && A(n, `max-height`, t.a = a), t;
    }, {
      e: void 0,
      t: void 0,
      a: void 0
    }), n;
  })();
}
function zf(e, t, n = !1) {
  let r = Math.min(Of, e / 4),
    i = Math.min(Cf, e - r),
    a = Ef * (n ? 2 : 1) + (t ? Df : 0),
    o = wf,
    s = n ? 0 : Tf;
  return i < a + o + s ? i : a + Math.floor((i - a - s) / o) * o + s;
}
function Bf(e) {
  let t = qe(),
    n = e.controller.view,
    r = b(() => {
      let t = n.submit.queue;
      if (!(!t || !e.controller.canSubmit())) return t.editing() ? `steer` : t.alternate();
    });
  return m(d, {
    get when() {
      return r();
    },
    keyed: !0,
    children: r => m(Kt, {
      placement: `top`,
      get inactive() {
        return r !== `steer` && !n.submit.queue?.count();
      },
      get value() {
        return m(d, {
          get when() {
            return M(() => !!(n.submit.queue?.count() && !n.submit.queue?.editing()))() && e.firstLabel;
          },
          get fallback() {
            return t.t(`ui.promptInput.steerHint`);
          },
          get children() {
            var n = yf(),
              i = n.firstChild,
              a = i.firstChild,
              o = i.nextSibling,
              s = o.firstChild;
            return C(a, () => r === `steer` ? t.t(`ui.promptInput.steer`) : t.t(`ui.promptInput.queue`)), C(i, m(qt, {
              get keys() {
                return e.keybind;
              },
              variant: `neutral`
            }), null), C(s, () => e.firstLabel), C(o, m(qt, {
              get keys() {
                return e.firstKeybind;
              },
              variant: `neutral`
            }), null), n;
          }
        });
      },
      get children() {
        return m(Y, {
          "data-action": `composer-alternate-delivery`,
          type: `button`,
          variant: `ghost-faint`,
          size: `small`,
          class: `me-3 gap-1.5 px-1.5 ![font-weight:530]`,
          get disabled() { return e.disabled; },
          onClick: () => e.onSubmit({ alternate: true }),
          get children() {
            return [M(() => r === `steer` ? t.t(`ui.promptInput.steer`) : t.t(`ui.promptInput.queue`)), (() => {
              var t = Kd();
              return C(t, m(qt, {
                get keys() {
                  return e.keybind;
                },
                variant: `neutral`
              })), t;
            })()];
          }
        });
      }
    })
  });
}
function Vf(e) {
  return m(Kt, {
    placement: `top`,
    get inactive() {
      return M(() => !e.stopping)() && e.disabled;
    },
    get value() {
      return M(() => !!e.stopping)() ? e.stopLabel : e.sendLabel;
    },
    get children() {
      return m(Wt, {
        "data-action": `composer-submit`,
        type: `button`,
        get disabled() {
          return M(() => !e.stopping)() && e.disabled;
        },
        get tabIndex() {
          return e.mode === `normal` ? void 0 : -1;
        },
        get icon() {
          return M(() => !!(e.busy && !e.stopping))() ? m(Gt, {
            class: `size-4`
          }) : m(J, {
            get name() {
              return M(() => !!e.stopping)() ? `stop` : e.mode === `shell` ? `arrow-undo-down` : `arrow-up`;
            }
          });
        },
        get "aria-busy"() {
          return M(() => !!e.busy)() && !e.stopping;
        },
        variant: `submit`,
        class: `size-7 rounded-md p-[6px]`,
        get "aria-label"() {
          return M(() => !!e.stopping)() ? e.stopLabel : e.sendLabel;
        },
        onClick: t => {
          if (t.preventDefault(), t.stopPropagation(), e.stopping) {
            e.onStop();
            return;
          }
          e.onSubmit();
        }
      });
    }
  });
}
function Hf(e) {
  let t = qe(),
    n = e.controller.view,
    i = e => e.preventDefault();
  r(() => {
    if (!e.docked) return;
    let t = document.documentElement;
    t.style.setProperty(`--shell-safe-area-bottom`, `0px`), s(() => t.style.removeProperty(`--shell-safe-area-bottom`));
  });
  let a = b(() => {
      let t = n.submit.queue;
      if (!(e.controller.mode() !== `normal` || !t || !e.controller.canSubmit())) return t.editing() ? `steer` : t.alternate();
    }),
    o = () => {
      let r = n.submit.queue;
      return e.controller.mode() !== `normal` || !r ? t.t(`ui.promptInput.send`) : r.editing() ? t.t(`ui.promptInput.queue`) : r.alternate() ? r.delivery() === `queue` ? t.t(`ui.promptInput.queue`) : t.t(`ui.promptInput.steer`) : t.t(`ui.promptInput.send`);
    },
    c = () => (e.busy || n.submit.busy?.()) && !n.submit.stopping();
  return (() => {
    var r = bf(),
      s = r.firstChild;
    return C(r, m(d, {
      get when() {
        return e.controller.mode() === `normal`;
      },
      get fallback() {
        return m(Y, {
          "data-action": `composer-exit-shell`,
          variant: `ghost-muted`,
          class: `h-11 rounded-lg px-3 text-[15px] leading-5`,
          onMouseDown: i,
          onClick: () => {
            e.controller.dispatch({
              type: `mode.normal`
            }), e.controller.restoreFocus();
          },
          get children() {
            return t.t(`ui.promptInput.exitShell`);
          }
        });
      },
      get children() {
        return [m(Wt, {
          "data-action": `composer-attach-file`,
          variant: `ghost-muted`,
          class: `size-11 rounded-lg`,
          get icon() {
            return m(J, {
              name: `plus`
            });
          },
          get "aria-label"() {
            return t.t(`ui.promptInput.add`);
          },
          get disabled() {
            return n.draftOnly;
          },
          onMouseDown: i,
          get onClick() {
            return e.controller.attach;
          }
        }), m(u, {
          each: [{
            action: `composer-commands`,
            glyph: `/`,
            label: `ui.promptInput.commands`,
            run: `openCommands`
          }, {
            action: `composer-context`,
            glyph: `@`,
            label: `ui.promptInput.context`,
            run: `openContext`
          }, {
            action: `composer-shell`,
            glyph: `!`,
            label: `ui.promptInput.shell`,
            run: `openShell`
          }],
          children: r => m(Wt, {
            get "data-action"() {
              return r.action;
            },
            variant: `ghost-muted`,
            class: `size-11 rounded-lg`,
            get icon() {
              return (() => {
                var e = xf();
                return C(e, () => r.glyph), e;
              })();
            },
            get "aria-label"() {
              return t.t(r.label);
            },
            get disabled() {
              return n.draftOnly;
            },
            onMouseDown: i,
            onClick: () => e.controller[r.run]()
          })
        })];
      }
    }), s), C(r, m(bn, {
      get baseText() {
        return e.controller.value();
      },
      get disabled() {
        return n.draftOnly;
      },
      onTranscript: e => {
        let t = document.querySelector(`[data-component="composer-editor"]`);
        t && (t.textContent = e, t.dispatchEvent(new InputEvent(`input`, {
          bubbles: !0,
          inputType: `insertText`,
          data: e
        })));
      }
    }), null), C(r, m(d, {
      get when() {
        return !n.submit.stopping();
      },
      get fallback() {
        return m(Y, {
          "data-action": `composer-submit`,
          variant: `neutral`,
          class: `h-11 gap-2 rounded-xl px-4 text-[15px] leading-5`,
          onMouseDown: i,
          get onClick() {
            return e.controller.stop;
          },
          get children() {
            return [m(J, {
              name: `stop`,
              size: `small`
            }), M(() => t.t(`ui.promptInput.stop`))];
          }
        });
      },
      get children() {
        return [m(d, {
          get when() {
            return a();
          },
          keyed: !0,
          children: n => m(Y, {
            "data-action": `composer-alternate-delivery`,
            variant: `neutral`,
            class: `h-11 rounded-xl px-4 text-[15px] leading-5`,
            get disabled() { return e.busy; },
            onMouseDown: i,
            onClick: () => e.onSubmit ? e.onSubmit({
              alternate: !0
            }) : e.controller.submit({
              alternate: !0
            }),
            get children() {
              return n === `steer` ? t.t(`ui.promptInput.steer`) : t.t(`ui.promptInput.queue`);
            }
          })
        }), m(Y, {
          "data-action": `composer-submit`,
          variant: `submit`,
          class: `h-11 gap-1.5 rounded-xl px-4 text-[15px] leading-5`,
          get disabled() {
            return e.busy || !e.controller.canSubmit();
          },
          get "aria-busy"() {
            return c();
          },
          onMouseDown: i,
          onClick: () => e.onSubmit ? e.onSubmit() : e.controller.submit(),
          get children() {
            return [M(() => o()), m(d, {
              get when() {
                return c();
              },
              get fallback() {
                return m(J, {
                  get name() {
                    return e.controller.mode() === `shell` ? `arrow-undo-down` : `arrow-up`;
                  }
                });
              },
              get children() {
                return m(Gt, {
                  class: `size-4`
                });
              }
            })];
          }
        })];
      }
    }), null), y(t => E(r, {
      "mt-2 h-14 rounded-xl border border-v2-border-border-base px-1.5": !e.docked,
      "box-content h-14 border-t border-v2-border-border-base px-2 pb-[var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px))]": !!e.docked
    }, t)), r;
  })();
}
function Uf(e) {
  return e.item.kind === `session` ? m(J, {
    name: `speech-bubble`,
    size: `small`,
    class: `shrink-0`
  }) : e.item.kind === `agent` ? m(J, {
    name: `brain`,
    size: `small`,
    class: `shrink-0 text-icon-info-active`
  }) : e.item.kind === `skill` ? m(J, {
    name: `post-skill`,
    size: `small`,
    class: `shrink-0`
  }) : e.item.kind === `command` ? null : m(dn, {
    get node() {
      return {
        path: e.item.path ?? e.item.label,
        type: e.item.kind === `reference` ? `directory` : `file`
      };
    },
    class: `size-4 shrink-0`
  });
}
k([`click`, `contextmenu`, `input`, `keydown`, `beforeinput`, `keyup`, `pointerup`, `focusin`, `mousedown`, `pointermove`]);
var Wf = x(`<div class="flex min-h-0 flex-col"><div data-section=free-models class="flex w-full flex-col items-start pb-3"><div class="flex h-8 w-full flex-none select-none flex-row items-center px-3 pb-2"><div class="flex h-5 items-center text-[13px] font-[440] leading-5 tracking-[-0.04px] text-v2-text-text-muted [font-family:var(--v2-font-family-sans)] [font-variant-numeric:tabular-nums] [font-variation-settings:'slnt'_0]"></div></div></div><div class="flex w-full flex-col"><div class="flex w-full flex-col items-start rounded-lg border-[0.5px] border-v2-border-border-muted bg-v2-background-bg-layer-02 p-2.5 pt-2"><div class="flex h-8 w-full select-none items-center px-0.5 pb-2"><div class="flex h-5 items-center text-[13px] font-[440] leading-5 tracking-[-0.04px] text-v2-text-text-muted [font-family:var(--v2-font-family-sans)] [font-variant-numeric:tabular-nums] [font-variation-settings:'slnt'_0]"></div></div><div class="grid w-full grid-cols-1 gap-y-1.5 gap-x-2 sm:grid-cols-2"><button type=button class="col-span-full flex h-8 w-full scroll-my-3.5 items-center justify-start rounded-md px-3 text-left text-[13px] font-[440] leading-5 tracking-[-0.04px] text-v2-text-text-muted [font-family:var(--v2-font-family-sans)] [font-variation-settings:'slnt'_0] hover:bg-v2-overlay-simple-overlay-hover focus:bg-v2-overlay-simple-overlay-hover focus:outline-none">`),
  Gf = x(`<button type=button class="flex w-full scroll-my-3.5 flex-row items-center gap-1.5 rounded-md px-3 py-2 text-left text-[13px] font-[530] leading-5 tracking-[-0.04px] text-v2-text-text-base [font-family:var(--v2-font-family-sans)] [font-variation-settings:'slnt'_0] hover:bg-v2-overlay-simple-overlay-hover focus:bg-v2-overlay-simple-overlay-hover focus:outline-none"><span class="min-w-0 truncate">`),
  Kf = x(`<span class="truncate font-[440] text-v2-text-text-muted">`),
  qf = x(`<button type=button class="flex min-h-11 w-full scroll-my-3.5 flex-row items-start gap-2 rounded-md bg-v2-background-bg-base px-3 py-2.5 text-left text-[13px] font-[530] leading-5 tracking-[-0.04px] text-v2-text-text-base [font-family:var(--v2-font-family-sans)] [font-variation-settings:'slnt'_0] hover:bg-v2-background-bg-layer-01 focus:bg-v2-background-bg-layer-01 focus:outline-none"><span class="flex min-w-0 flex-col"><span class=truncate>`),
  Jf = [`opencode-go`, `opencode`, `openai`, `anthropic`, `google`, `github-copilot`],
  Yf = e => e.replace(/\s+(?:\(free\)|free)$/i, ``),
  Xf = e => {
    let t = $r(),
      n = e.model ?? t.model,
      i = Ge(),
      a = wt(),
      o = () => Dt(t.slug()),
      c = _n(o),
      l = ut(),
      f = e => `${e.provider.id}:${e.id}`,
      p = b(() => {
        let e = n.current();
        return e ? `${e.provider.id}:${e.id}` : void 0;
      }),
      h = e => e.id === `opencode` ? l.t(`provider.connect.opencode.name`) : e.name,
      g = b(() => n.list().filter(gn)),
      _ = e => {
        Ct(() => import(`./dialog-Dvko5aem.js`).then(e => e.n).then(t => {
          let r = t.useProviderConnectController();
          r.select(e), i.show(() => m(t.DialogConnectProvider, {
            controller: r,
            get directory() {
              return o();
            },
            selection: n
          }));
        }), __vite__mapDeps([91, 2, 1, 3, 25, 4, 21, 22, 6, 7, 26, 27, 28, 29, 30, 31, 32, 33, 34, 8, 9, 10, 11, 12, 13, 5, 14, 15, 16, 17, 35, 36, 37, 38, 39, 18, 40, 19, 41, 20, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 66, 67, 68, 69, 83, 56, 57, 72, 58, 73, 74, 59, 75, 76, 87, 88, 89, 23, 24, 55, 60, 61, 62, 63, 64, 65, 70, 71, 77, 78, 79, 80, 81, 82, 84, 90, 92, 93, 94, 95, 96, 97, 98]));
      },
      v = e => {
        n.set({
          modelID: e.id,
          providerID: e.provider.id
        }, {
          recent: !0
        }), i.close();
      },
      x;
    return r(() => {
      let e = e => {
        if (e.key !== `ArrowDown` && e.key !== `ArrowUp` || !x) return;
        let t = Array.from(x.querySelectorAll(`button`));
        if (t.length === 0) return;
        let n = t.findIndex(e => e === document.activeElement);
        t[((n < 0 ? e.key === `ArrowDown` ? 0 : t.length - 1 : n + (e.key === `ArrowDown` ? 1 : -1)) + t.length) % t.length]?.focus(), e.preventDefault();
      };
      document.addEventListener(`keydown`, e), s(() => document.removeEventListener(`keydown`, e));
    }), m(It, {
      fit: !0,
      containerClass: `!h-auto max-h-[calc(100vh_-_16px)] !w-[min(calc(100vw_-_16px),640px)]`,
      class: `[font-family:var(--v2-font-family-sans)] [&_[data-slot=dialog-header]]:!px-5 [&_[data-slot=dialog-header-title]]:!text-[15px] [&_[data-slot=dialog-header-title]]:!tracking-[-0.13px]`,
      get children() {
        return [m(Mt, {
          get closeLabel() {
            return l.t(`common.close`);
          },
          get children() {
            return m(jt, {
              get children() {
                return l.t(`dialog.model.select.title`);
              }
            });
          }
        }), m(Nt, {
          class: `max-h-[calc(100vh_-_68px)] min-h-0 flex-none gap-0`,
          get children() {
            return m(Rt, {
              viewportClass: `px-2 pb-2`,
              get children() {
                var e = Wf(),
                  t = e.firstChild,
                  n = t.firstChild.firstChild,
                  r = t.nextSibling.firstChild.firstChild,
                  i = r.firstChild,
                  o = r.nextSibling,
                  s = o.firstChild,
                  b = x;
                return typeof b == `function` ? N(b, e) : x = e, C(n, () => l.t(`dialog.model.unpaid.freeModels.title`)), C(t, m(u, {
                  get each() {
                    return g();
                  },
                  children: e => m(Kt, {
                    class: `w-full`,
                    placement: `right-start`,
                    gutter: 6,
                    openDelay: 0,
                    contentStyle: {
                      "font-family": `var(--v2-font-family-sans)`
                    },
                    get value() {
                      return m(ws, {
                        get model() {
                          return {
                            ...e,
                            name: Yf(e.name)
                          };
                        },
                        get latest() {
                          return e.latest;
                        },
                        get free() {
                          return gn(e);
                        },
                        v2: !0
                      });
                    },
                    get children() {
                      var t = Gf(),
                        n = t.firstChild;
                      return t.$$click = () => v(e), C(n, () => Yf(e.name)), C(t, m(Qt, {
                        class: `shrink-0`,
                        get children() {
                          return l.t(`model.tag.free`);
                        }
                      }), null), C(t, m(d, {
                        get when() {
                          return e.latest;
                        },
                        get children() {
                          return m(Qt, {
                            class: `shrink-0`,
                            get children() {
                              return l.t(`model.tag.latest`);
                            }
                          });
                        }
                      }), null), C(t, m(d, {
                        get when() {
                          return p() === f(e);
                        },
                        get children() {
                          return m(J, {
                            name: `check`,
                            class: `ml-auto size-4 shrink-0 text-v2-icon-icon-base`
                          });
                        }
                      }), null), t;
                    }
                  })
                }), null), C(i, () => l.t(`dialog.model.unpaid.addMore.title`)), C(o, m(u, {
                  get each() {
                    return c.list().filter(e => Jf.includes(e.id)).sort((e, t) => Jf.indexOf(e.id) - Jf.indexOf(t.id));
                  },
                  children: e => (() => {
                    var t = qf(),
                      n = t.firstChild,
                      r = n.firstChild;
                    return t.$$click = () => _(e.id), C(t, m(en, {
                      get provider() {
                        return {
                          id: e.id,
                          name: h(e)
                        };
                      },
                      class: `mt-0.5 shrink-0 text-v2-icon-icon-base`
                    }), n), C(r, () => h(e)), C(n, m(d, {
                      get when() {
                        return e.id === `opencode` || e.id === `opencode-go`;
                      },
                      get children() {
                        var t = Kf();
                        return C(t, () => l.t(e.id === `opencode` ? `dialog.provider.opencode.tagline` : `dialog.provider.opencodeGo.tagline`)), t;
                      }
                    }), null), y(n => {
                      var r = e.id,
                        i = {
                          "border-[0.5px] border-transparent shadow-[var(--v2-elevation-raised)]": a.mode() !== `dark`,
                          "border-[0.5px] border-v2-border-border-strong": a.mode() === `dark`
                        };
                      return r !== n.e && w(t, `data-provider-id`, n.e = r), n.t = E(t, i, n.t), n;
                    }, {
                      e: void 0,
                      t: void 0
                    }), t;
                  })()
                }), s), s.$$click = () => _(), C(s, () => l.t(`dialog.model.unpaid.viewMoreProviders`)), e;
              }
            });
          }
        })];
      }
    });
  };
k([`click`]);
var Zf = 1e4;
function Qf() {
  return {
    status: `idle`,
    attempt: 0
  };
}
function $f(e, t) {
  if (e.status === `disposed`) return {
    state: e,
    effects: []
  };
  if (t.type === `disposed`) return {
    state: {
      status: `disposed`
    },
    effects: e.status === `deferred` ? [{
      type: `timer.clear`
    }] : []
  };
  if (t.type === `clicked`) {
    if (!t.loading && !t.mobile) return tp(e, [{
      type: `open`,
      detail: t.detail
    }]);
    if (t.mobile || t.dialogOpen) return tp(e, []);
    let n = e.attempt + 1;
    return {
      state: {
        status: `deferred`,
        attempt: n,
        detail: t.detail
      },
      effects: [{
        type: `timer.start`,
        attempt: n,
        delayMs: Zf
      }]
    };
  }
  return e.status === `idle` ? {
    state: e,
    effects: []
  } : t.type === `loaded` ? tp(e, t.mobile || t.dialogOpen ? [] : [{
    type: `open`,
    detail: e.detail
  }]) : t.type === `cancelled` ? tp(e, []) : t.attempt === e.attempt ? {
    state: {
      status: `idle`,
      attempt: e.attempt
    },
    effects: []
  } : {
    state: e,
    effects: []
  };
}
function ep(e) {
  return e.status === `deferred`;
}
function tp(e, t) {
  return e.status === `idle` ? {
    state: e,
    effects: t
  } : {
    state: {
      status: `idle`,
      attempt: e.attempt
    },
    effects: [{
      type: `timer.clear`
    }, ...t]
  };
}
var np = x(`<div data-cathorizon-pet-host class="relative flex flex-col gap-3">`),
  rp = x(`<span class="flex min-w-0 whitespace-nowrap leading-4"><bdi class="min-w-0 truncate">`),
  ip = x(`<span class="-ml-0.5 -mr-1 flex shrink-0">`),
  ap = x(`<bdi class="min-w-0 shrink-[2] truncate text-v2-text-text-faint">`),
  op = x(`<span class=sr-only> / `);
function sp(e) {
  let t = Ge(),
    n = $e(),
    r = ut(),
    i = () => {
      let t = e.model.model.preview;
      if (t) return t.model;
      let n = e.model.model.selection,
        i = n.current();
      if (i) return i.name;
      let a = n.key();
      return a ? r.t(`dialog.model.unavailable`, {
        model: a.modelID
      }) : r.t(`dialog.model.select.title`);
    },
    a = () => {
      let t = e.model.model.preview;
      return (t ? t.label : e.model.model.label) || {
        provider: t ? t.provider : e.model.model.providerName,
        model: i()
      };
    },
    [o, c] = l(!1),
    u,
    d = () => {
      c(!0), u && clearTimeout(u), u = setTimeout(() => c(!1), 1150);
    };
  return s(() => {
    u && clearTimeout(u);
  }), (() => {
    var i = np();
    return i.$$keydown = e => {
      !e.ctrlKey && !e.metaKey && !e.altKey && (e.key.length === 1 || e.key === `Backspace` || e.key === `Delete`) && d();
    }, i.$$input = d, C(i, m(yn, {
      get typing() {
        return o();
      },
      get working() {
        let t = e.model.submit?.working;
        return typeof t == `function` ? !!t() : !!t;
      }
    }), null), C(i, m(kf, {
      get controller() {
        return e.model;
      },
      get borderUnderlay() {
        return e.borderUnderlay;
      },
      get readOnly() {
        return e.readOnly;
      },
      get class() {
        return e.class;
      },
      get modelControlsVisible() {
        return !e.model.model.loading || !!e.model.model.preview;
      },
      get activeModel() {
        let t = e.model.model.selection.current();
        if (t) return {
          providerID: t.providerID,
          modelID: t.id
        };
        let n = e.model.model.selection.key();
        return n ? {
          providerID: n.providerID,
          modelID: n.modelID
        } : void 0;
      },
      get attachKeybind() {
        return n.keybindParts(`file.attach`);
      },
      get attachShortcut() {
        return n.keybind(`file.attach`);
      },
      get alternateKeybind() {
        return [et(`mod`, r.t), `↵`];
      },
      get queueFirstKeybind() {
        return [et(`alt`, r.t), `↵`];
      },
      get queueFirstLabel() {
        return r.t(`session.queue.first`);
      },
      get exitShellKeybind() {
        return [et(`esc`, r.t)];
      },
      get suggestionBoundary() {
        return e.suggestionBoundary;
      },
      get modelControl() {
        return m(cp, {
          get loading() {
            return e.model.model.loading;
          },
          get preview() {
            return !!e.model.model.preview;
          },
          get paid() {
            return e.model.model.paid;
          },
          get title() {
            return r.t(`command.model.choose`);
          },
          get keybind() {
            return n.keybindParts(`model.choose`);
          },
          get model() {
            return e.model.model.selection;
          },
          get label() {
            return a();
          },
          get onClose() {
            return e.model.restoreFocus;
          },
          onUnpaidClick: () => t.show(() => m(Xf, {
            get model() {
              return e.model.model.selection;
            }
          }))
        });
      }
    }), null), i;
  })();
}
function cp(e) {
  let t = b(t => t ?? (e.loading && !e.preview)),
    n = We(`(max-width: 767px)`),
    r = Ge(),
    o = t => {
      if (!e.paid) return e.onUnpaidClick();
      r.show(() => m(Xc, {
        get model() {
          return e.model;
        }
      }), t === 0 ? void 0 : e.onClose);
    },
    [c, u] = l(Qf()),
    f = b(() => ep(c())),
    p,
    h,
    g = e => {
      let t = $f(c(), e);
      u(t.state), t.effects.forEach(e => {
        if (e.type === `open`) return o(e.detail);
        clearTimeout(p), e.type === `timer.start` && (p = setTimeout(() => g({
          type: `timed-out`,
          attempt: e.attempt
        }), e.delayMs));
      });
    };
  _(() => {
    e.loading || i(() => g({
      type: `loaded`,
      mobile: n(),
      dialogOpen: !!r.active
    }));
  }), _(() => {
    (n() || r.active) && i(() => g({
      type: `cancelled`
    }));
  }), _(() => {
    if (!f()) return;
    let e = () => g({
      type: `cancelled`
    });
    Ve(document, `pointerdown`, t => {
      t.target instanceof Node && h?.contains(t.target) || e();
    }, {
      capture: !0
    }), Ve(document, `keydown`, e, {
      capture: !0
    }), Ve(window, `blur`, e);
  }), s(() => g({
    type: `disposed`
  }));
  let v = () => [(() => {
    var t = rp(),
      n = t.firstChild;
    return C(t, m(d, {
      get when() {
        return e.label.provider;
      },
      children: e => [(() => {
        var t = ap();
        return C(t, e), t;
      })(), m(Tn, {}), op()]
    }), n), C(n, () => e.label.model), t;
  })(), (() => {
    var e = ip();
    return C(e, m(J, {
      name: `chevron-down`
    })), e;
  })()];
  return m(d, {
    get when() {
      return !e.loading || e.preview;
    },
    get children() {
      return m(Kt, {
        get inactive() {
          return n();
        },
        placement: `top`,
        get value() {
          return [M(() => e.title), m(qt, {
            get keys() {
              return e.keybind;
            },
            variant: `neutral`
          })];
        },
        get children() {
          return m(d, {
            get when() {
              return M(() => !!n())() && !e.loading;
            },
            get fallback() {
              return m(Y, {
                ref(e) {
                  var t = h;
                  typeof t == `function` ? t(e) : h = e;
                },
                "data-action": `composer-model`,
                "data-control-type": `dialog`,
                variant: `ghost-muted`,
                size: `normal`,
                class: `min-w-[74px] shrink max-w-[210px] justify-start px-1.5 ![font-weight:440]`,
                get classList() {
                  return {
                    "animate-in fade-in": t()
                  };
                },
                style: {
                  height: `28px`
                },
                get "aria-busy"() {
                  return f() || void 0;
                },
                onMouseDown: e => e.preventDefault(),
                onClick: t => g({
                  type: `clicked`,
                  detail: t.detail,
                  loading: e.loading,
                  mobile: n(),
                  dialogOpen: !!r.active
                }),
                get children() {
                  return v();
                }
              });
            },
            get children() {
              return m(Vc, {
                get model() {
                  return e.model;
                },
                trigger: e => m(Y, a(e, {
                  variant: `ghost-muted`,
                  size: `normal`,
                  style: {
                    height: `28px`
                  },
                  class: `min-w-0 max-w-[60cqw] justify-start ![font-weight:440]`,
                  get classList() {
                    return {
                      "animate-in fade-in": t()
                    };
                  },
                  "data-action": `composer-model`,
                  "data-control-type": `drawer`,
                  get children() {
                    return v();
                  }
                })),
                get onClose() {
                  return e.onClose;
                }
              });
            }
          });
        }
      });
    }
  });
}
k([`input`, `keydown`]);
function lp(e, t, n, r = 0) {
  let a = n !== void 0,
    [o, c] = l(-1),
    u,
    d = b(t => Tl(Tl(t, {
      type: `sync`,
      value: e(),
      identity: n?.(),
      hasIdentity: a,
      minimumDuration: r,
      now: Date.now()
    }), {
      type: `linger.elapsed`,
      attempt: o()
    }), wl({
      value: i(e),
      identity: i(() => n?.()),
      now: Date.now()
    }));
  return _(() => {
    let e = d();
    if (clearTimeout(u), e.status !== `lingering`) return;
    let t = e.attempt;
    u = setTimeout(() => c(t), Math.ceil(e.delayMs));
  }), s(() => clearTimeout(u)), {
    ...Nl({
      show: () => El(d()),
      element: t,
      instant: () => !Dl(d())
    }),
    show: () => El(d()),
    animate: () => Dl(d()),
    value: () => Ol(d())
  };
}
var up = x(`<div data-slot=session-dropzone-blur class="pointer-events-none absolute inset-0 z-[79] rounded-[inherit] opacity-0 transition-[opacity,backdrop-filter] duration-200 ease-[cubic-bezier(0.215,0.61,0.355,1)] data-[visible=true]:opacity-100 data-[visible=true]:backdrop-blur-[1.5px] data-[visible=true]:will-change-[opacity,backdrop-filter] motion-reduce:transition-none"style="-webkit-mask-image:linear-gradient(to right, transparent 0%, black 25%, black 75%, transparent 100%), linear-gradient(to bottom, transparent 0%, black 28%, black 72%, transparent 100%);-webkit-mask-composite:source-in;mask-image:linear-gradient(to right, transparent 0%, black 25%, black 75%, transparent 100%), linear-gradient(to bottom, transparent 0%, black 28%, black 72%, transparent 100%);mask-composite:intersect">`),
  dp = x(`<div data-component=session-dropzone class="pointer-events-none absolute inset-0 z-[80] grid place-items-center overflow-hidden rounded-[inherit] bg-[color-mix(in_srgb,var(--v2-text-text-base)_var(--session-dropzone-wash),transparent)] opacity-100 transition-opacity duration-200 ease-[cubic-bezier(0.215,0.61,0.355,1)] data-[visible=false]:opacity-0 motion-reduce:transition-none"><div class="absolute inset-0 bg-v2-background-bg-base/25"></div><div class="absolute inset-y-0 left-1/2 w-full -translate-x-1/2 md:max-w-session"style="-webkit-mask-image:linear-gradient(to right, transparent 0%, black 12%, black 88%, transparent 100%);mask-image:linear-gradient(to right, transparent 0%, black 12%, black 88%, transparent 100%)"><div data-slot=session-dropzone-stripes class="absolute inset-0 opacity-60"style="background:repeating-linear-gradient(135deg, transparent 0px, transparent 12px, color-mix(in srgb, var(--v2-text-text-base) var(--session-dropzone-stripe), transparent) 12px, color-mix(in srgb, var(--v2-text-text-base) var(--session-dropzone-stripe), transparent) 24px);-webkit-mask-image:radial-gradient(ellipse 59% 40% at center, black 0%, rgba(0,0,0,0.72) 58%, transparent 100%);mask-image:radial-gradient(ellipse 59% 40% at center, black 0%, rgba(0,0,0,0.72) 58%, transparent 100%)"></div></div><div data-slot=session-dropzone-content class="relative flex translate-y-0 flex-col items-center gap-5 opacity-100 transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.215,0.61,0.355,1)] data-[visible=false]:translate-y-1 data-[visible=false]:opacity-0 motion-reduce:transition-none"><div data-slot=session-dropzone-upload class="flex size-10 items-center justify-center rounded-full bg-[var(--session-dropzone-card)] text-v2-icon-icon-muted shadow-[var(--v2-elevation-floating)]"aria-hidden=true></div><div class="text-[15px] font-[530] leading-6 text-v2-text-text-base">`);
function fp(e) {
  let t = ut(),
    [n, r] = Te({}),
    i = b(() => !e.input?.image && !e.input?.pdf ? t.t(`ui.promptInput.dropFiles`) : e.input.pdf ? e.input.image ? t.t(`ui.promptInput.dropFiles.imagePdf`) : t.t(`ui.promptInput.dropFiles.pdf`) : t.t(`ui.promptInput.dropFiles.image`)),
    a = lp(() => e.active ? i() : void 0, () => n.dropzone ?? null, e.identity);
  return [(() => {
    var t = up();
    return y(() => w(t, `data-visible`, e.active)), t;
  })(), m(d, {
    get when() {
      return a.present();
    },
    get children() {
      var t = dp(),
        n = t.firstChild.nextSibling;
      n.firstChild;
      var i = n.nextSibling,
        o = i.firstChild,
        s = o.nextSibling;
      return N(e => r(`dropzone`, e), t), C(o, m(J, {
        name: `arrow-up`,
        size: `normal`,
        class: `text-v2-icon-icon-muted`
      })), C(s, () => a.value()), y(n => {
        var r = e.active,
          a = e.active;
        return r !== n.e && w(t, `data-visible`, n.e = r), a !== n.t && w(i, `data-visible`, n.t = a), n;
      }, {
        e: void 0,
        t: void 0
      }), t;
    }
  })];
}
var pp = x(`<svg data-component=logo-mark viewBox="0 0 20 20"fill=none xmlns=http://www.w3.org/2000/svg><polygon points="10,2 18,10 10,18 2,10"fill=var(--icon-weak-base)></polygon><circle cx=10 cy=10 r=4 fill=var(--icon-strong-base)>`),
  mp = x(`<svg xmlns=http://www.w3.org/2000/svg viewBox="0 0 260 42"fill=none><text x=130 y=30 text-anchor=middle fill=var(--icon-strong-base) font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"font-size=24 font-weight=700 letter-spacing=1.5>CatHorizon`),
  hp = e => (() => {
    var t = pp();
    return y(n => E(t, {
      [e.class ?? ``]: !!e.class
    }, n)), t;
  })(),
  gp = e => (() => {
    var t = mp();
    return y(n => E(t, {
      [e.class ?? ``]: !!e.class
    }, n)), t;
  })();
export { Ii as A, Is as C, Ya as D, bo as E, tr as F, er as I, $n as L, $r as M, rr as N, Ta as O, nr as P, Qc as S, gs as T, ll as _, sp as a, il as b, md as c, ld as d, fd as f, cl as g, ul as h, lp as i, Ti as j, Da as k, _d as l, Nl as m, hp as n, kf as o, id as p, fp as r, hd as s, gp as t, pd as u, rl as v, Fs as w, nl as x, al as y };
