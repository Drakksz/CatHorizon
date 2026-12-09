import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { createEffect, createMemo, createResource, createSignal, Match, onCleanup, Show, Switch } from "solid-js";
import { Keymap } from "../context/keymap";
import { useTheme } from "../context/theme";
import { DialogButtons, DialogHeader, DialogLayout, useDialog } from "../ui/dialog";
import { errorMessage } from "../util/error";
import { Spinner } from "./spinner";
export function DialogUpdate(props) {
  const dialog = useDialog();
  const theme = useTheme().surface("dialog");
  const [error, setError] = createSignal();
  const [active, setActive] = createSignal(0);
  const controller = new AbortController();
  onCleanup(() => controller.abort());
  dialog.setCentered(true);
  const [check] = createResource(() => props.check, check => check(controller.signal).catch(error => {
    if (!controller.signal.aborted) setError(errorMessage(error));
    return undefined;
  }));
  const state = createMemo(() => {
    const message = error();
    if (message) return {
      type: "check-failed",
      message
    };
    const current = props.state();
    if (current?.type === "installing") return current;
    if (check.loading) return {
      type: "checking"
    };
    const unavailable = check();
    if (unavailable) return {
      type: "unavailable",
      message: unavailable
    };
    return current ?? {
      type: "current"
    };
  });
  const buttons = createMemo(() => {
    const type = state().type;
    if (type === "installing") return [];
    const confirm = type === "available" ? {
      label: "Update",
      run: props.install
    } : type === "installed" ? {
      label: "Restart",
      run: props.restart
    } : undefined;
    return [{
      label: "Skip",
      run: () => {
        props.skip();
        dialog.clear();
      }
    }, ...(confirm ? [confirm] : [])];
  });
  createEffect(() => setActive(Math.max(0, buttons().length - 1)));
  const move = step => {
    const count = buttons().length;
    if (count) setActive(value => (value + step + count) % count);
  };
  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [{
      bind: "return",
      title: "Confirm update action",
      group: "Dialog",
      run: () => void buttons()[active()]?.run()
    }, {
      bind: "left",
      title: "Previous update action",
      group: "Dialog",
      run: () => move(-1)
    }, {
      bind: "shift+tab",
      title: "Previous update action",
      group: "Dialog",
      run: () => move(-1)
    }, {
      bind: "right",
      title: "Next update action",
      group: "Dialog",
      run: () => move(1)
    }, {
      bind: "tab",
      title: "Next update action",
      group: "Dialog",
      run: () => move(1)
    }]
  }));
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        get title() {
          return _$memo(() => state().type === "installing")() ? "Updating CatHorizon" : state().type === "available" || state().type === "failed" ? "Update available" : "Update";
        }
      });
    },
    get buttons() {
      return _$createComponent(Show, {
        get when() {
          return buttons().length > 0;
        },
        get children() {
          return _$createComponent(DialogButtons, {
            get buttons() {
              return buttons().map(button => ({
                label: button.label,
                run: () => void button.run()
              }));
            },
            get active() {
              return active();
            },
            onActive: setActive
          });
        }
      });
    },
    get children() {
      return _$createComponent(Show, {
        get when() {
          return state();
        },
        keyed: true,
        children: current => _$createComponent(Switch, {
          get children() {
            return [_$createComponent(Match, {
              get when() {
                return current.type === "checking";
              },
              get children() {
                return _$createComponent(Spinner, {
                  get shimmer() {
                    return theme.text.base;
                  },
                  children: "Checking for updates\u2026"
                });
              }
            }), _$createComponent(Match, {
              get when() {
                return current.type === "available";
              },
              get children() {
                var _el$ = _$createElement("text");
                _$insertNode(_el$, _$createTextNode(`An update is available. After installing, you'll be prompted to restart CatHorizon.`));
                _$effect(_$p => _$setProp(_el$, "fg", theme.text.muted, _$p));
                return _el$;
              }
            }), _$createComponent(Match, {
              get when() {
                return current.type === "installing";
              },
              get children() {
                return _$createComponent(Spinner, {
                  get shimmer() {
                    return theme.text.base;
                  },
                  get children() {
                    return _$memo(() => current.type === "installing")() ? `Installing CatHorizon ${current.version}…` : "";
                  }
                });
              }
            }), _$createComponent(Match, {
              get when() {
                return current.type === "installed";
              },
              get children() {
                var _el$3 = _$createElement("text");
                _$insertNode(_el$3, _$createTextNode(`Update successful! Restart closes CatHorizon, then run cathorizon to use the new version.`));
                _$setProp(_el$3, "wrapMode", "word");
                _$effect(_$p => _$setProp(_el$3, "fg", theme.text.muted, _$p));
                return _el$3;
              }
            }), _$createComponent(Match, {
              get when() {
                return current.type === "current";
              },
              get children() {
                var _el$5 = _$createElement("text");
                _$insertNode(_el$5, _$createTextNode(`CatHorizon is already up to date.`));
                _$effect(_$p => _$setProp(_el$5, "fg", theme.text.muted, _$p));
                return _el$5;
              }
            }), _$createComponent(Match, {
              get when() {
                return current.type === "unavailable";
              },
              get children() {
                var _el$7 = _$createElement("text");
                _$setProp(_el$7, "wrapMode", "word");
                _$insert(_el$7, (() => {
                  var _c$ = _$memo(() => current.type === "unavailable");
                  return () => _c$() ? current.message : "";
                })());
                _$effect(_$p => _$setProp(_el$7, "fg", theme.text.muted, _$p));
                return _el$7;
              }
            }), _$createComponent(Match, {
              get when() {
                return current.type === "failed" || current.type === "check-failed";
              },
              get children() {
                var _el$8 = _$createElement("text");
                _$insert(_el$8, (() => {
                  var _c$2 = _$memo(() => !!(current.type === "failed" || current.type === "check-failed"));
                  return () => _c$2() ? current.message : "";
                })());
                _$effect(_$p => _$setProp(_el$8, "fg", theme.text.feedback.error.base, _$p));
                return _el$8;
              }
            })];
          }
        })
      });
    }
  });
}
