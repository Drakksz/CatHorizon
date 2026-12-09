import { createTextNode as _$createTextNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { Plugin } from "@opencode/plugin/tui";
import { createMemo, createSignal, Match, Show, Switch } from "solid-js";
import { contextUsage, formatContextUsage } from "../../util/session";
import { useTerminalDimensions } from "@opentui/solid";
import { TextAttributes } from "@opentui/core";
import { useInteractivity } from "../../context/interactivity";
import { stringWidth } from "../../util/string-width";
import { createGoal, GoalStatus } from "./goal";
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD"
});
export function PromptFooter(props) {
  const dimensions = useTerminalDimensions();
  const [liveHovered, setLiveHovered] = createSignal(false);
  const subagents = createMemo(() => {
    if (!props.sessionID) return 0;
    const count = props.context.data.session.family(props.sessionID).filter(id => id !== props.sessionID && props.context.data.session.status(id) === "running").length;
    return count ? `${count} subagent${count === 1 ? "" : "s"}` : undefined;
  });
  const shells = createMemo(() => {
    if (!props.sessionID) return 0;
    const count = props.context.data.shell.list(props.context.location).filter(shell => shell.metadata.sessionID === props.sessionID).length;
    return count ? `${count} shell${count === 1 ? "" : "s"}` : undefined;
  });
  const status = createMemo(() => {
    if (!props.sessionID) return [];
    const session = props.context.data.session.get(props.sessionID);
    if (!session) return [];
    const usage = contextUsage(props.context.data.session.message.list(props.sessionID), props.context.data.location.model.list(session.location), session.revert?.messageID);
    const cost = props.context.data.session.cost(props.sessionID);
    return [usage ? formatContextUsage(usage.tokens, usage.percent) : undefined, cost > 0 ? money.format(cost) : undefined].filter(item => Boolean(item));
  });
  const live = createMemo(() => Boolean(subagents() || shells()));
  const goal = createGoal(props.context, () => props.sessionID);
  // Prompt hints read as disabled while the session does not own input, e.g. while a side panel is focused.
  const interactive = useInteractivity();
  const shortcut = id => props.context.keymap.shortcuts(id)[0];
  const layout = createMemo(() => {
    const command = shortcut("command.palette.show");
    if (status().length === 0) return {
      usage: false,
      shortcuts: dimensions().width >= 44
    };
    return promptFooterLayout({
      width: Math.max(0, dimensions().width - 8),
      usage: status(),
      shortcuts: command ? [`${command} commands`] : []
    });
  });
  return _$createComponent(Switch, {
    get children() {
      return [_$createComponent(Match, {
        get when() {
          return props.mode === "normal";
        },
        get children() {
          return [_$createComponent(Switch, {
            get children() {
              return [_$createComponent(Match, {
                get when() {
                  return goal() || live() || status().length > 0;
                },
                get children() {
                  var _el$ = _$createElement("box");
                  _$setProp(_el$, "flexDirection", "row");
                  _$setProp(_el$, "minWidth", 0);
                  _$insert(_el$, _$createComponent(Show, {
                    get when() {
                      return live();
                    },
                    get children() {
                      var _el$2 = _$createElement("box"),
                        _el$3 = _$createElement("text");
                      _$insertNode(_el$2, _el$3);
                      _$setProp(_el$2, "flexShrink", 0);
                      _$setProp(_el$2, "onMouseOver", () => setLiveHovered(true));
                      _$setProp(_el$2, "onMouseOut", () => setLiveHovered(false));
                      _$setProp(_el$2, "onMouseUp", () => props.context.keymap.dispatch("session.child.first", subagents() ? "subagents" : "shell"));
                      _$setProp(_el$3, "wrapMode", "none");
                      _$insert(_el$3, _$createComponent(Show, {
                        get when() {
                          return shortcut("session.child.first");
                        },
                        children: value => (() => {
                          var _el$17 = _$createElement("span"),
                            _el$18 = _$createTextNode(` `);
                          _$insertNode(_el$17, _el$18);
                          _$insert(_el$17, value, _el$18);
                          _$effect(_$p => _$setProp(_el$17, "style", {
                            fg: props.context.theme.text.base
                          }, _$p));
                          return _el$17;
                        })()
                      }), null);
                      _$insert(_el$3, _$createComponent(Show, {
                        get when() {
                          return subagents();
                        },
                        children: value => _$memo(value)
                      }), null);
                      _$insert(_el$3, _$createComponent(Show, {
                        get when() {
                          return _$memo(() => !!subagents())() && shells();
                        },
                        children: " \xB7 "
                      }), null);
                      _$insert(_el$3, _$createComponent(Show, {
                        get when() {
                          return shells();
                        },
                        children: value => _$memo(value)
                      }), null);
                      _$effect(_$p => _$setProp(_el$3, "fg", liveHovered() ? props.context.theme.text.base : props.context.theme.text.muted, _$p));
                      return _el$2;
                    }
                  }), null);
                  _$insert(_el$, _$createComponent(Show, {
                    get when() {
                      return _$memo(() => !!props.sessionID)() && goal();
                    },
                    get children() {
                      return [_$createComponent(Show, {
                        get when() {
                          return live();
                        },
                        get children() {
                          var _el$4 = _$createElement("text");
                          _$insertNode(_el$4, _$createTextNode(` · `));
                          _$setProp(_el$4, "wrapMode", "none");
                          _$setProp(_el$4, "flexShrink", 0);
                          _$effect(_$p => _$setProp(_el$4, "fg", props.context.theme.text.muted, _$p));
                          return _el$4;
                        }
                      }), _$createComponent(GoalStatus, {
                        get context() {
                          return props.context;
                        },
                        get sessionID() {
                          return props.sessionID ?? "";
                        },
                        goal: goal
                      })];
                    }
                  }), null);
                  _$insert(_el$, _$createComponent(Show, {
                    get when() {
                      return _$memo(() => !!(props.showDetails && layout().usage))() && status().length > 0;
                    },
                    get children() {
                      var _el$6 = _$createElement("text");
                      _$setProp(_el$6, "wrapMode", "none");
                      _$setProp(_el$6, "flexShrink", 0);
                      _$insert(_el$6, _$createComponent(Show, {
                        get when() {
                          return live() || goal();
                        },
                        children: " \xB7 "
                      }), null);
                      _$insert(_el$6, () => status().join(" · "), null);
                      _$effect(_$p => _$setProp(_el$6, "fg", props.context.theme.text.muted, _$p));
                      return _el$6;
                    }
                  }), null);
                  _$effect(_$p => _$setProp(_el$, "flexShrink", props.showDetails && layout().usage ? 0 : 1, _$p));
                  return _el$;
                }
              }), _$createComponent(Match, {
                get when() {
                  return _$memo(() => !!props.showDetails)() && layout().shortcuts;
                },
                get children() {
                  var _el$7 = _$createElement("text"),
                    _el$8 = _$createTextNode(` `),
                    _el$9 = _$createElement("span");
                  _$insertNode(_el$7, _el$8);
                  _$insertNode(_el$7, _el$9);
                  _$setProp(_el$7, "flexShrink", 0);
                  _$insert(_el$7, () => shortcut("agent.cycle"), _el$8);
                  _$insertNode(_el$9, _$createTextNode(`agents`));
                  _$effect(_p$ => {
                    var _v$ = interactive() ? props.context.theme.text.base : props.context.theme.text.action.primary.disabled,
                      _v$2 = interactive() ? 0 : TextAttributes.DIM,
                      _v$3 = interactive() ? {
                        fg: props.context.theme.text.muted
                      } : {};
                    _v$ !== _p$.e && (_p$.e = _$setProp(_el$7, "fg", _v$, _p$.e));
                    _v$2 !== _p$.t && (_p$.t = _$setProp(_el$7, "attributes", _v$2, _p$.t));
                    _v$3 !== _p$.a && (_p$.a = _$setProp(_el$9, "style", _v$3, _p$.a));
                    return _p$;
                  }, {
                    e: undefined,
                    t: undefined,
                    a: undefined
                  });
                  return _el$7;
                }
              })];
            }
          }), _$createComponent(Show, {
            get when() {
              return _$memo(() => !!props.showDetails)() && layout().shortcuts;
            },
            get children() {
              var _el$1 = _$createElement("text"),
                _el$10 = _$createTextNode(` `),
                _el$11 = _$createElement("span");
              _$insertNode(_el$1, _el$10);
              _$insertNode(_el$1, _el$11);
              _$setProp(_el$1, "wrapMode", "none");
              _$setProp(_el$1, "flexShrink", 0);
              _$insert(_el$1, () => shortcut("command.palette.show"), _el$10);
              _$insertNode(_el$11, _$createTextNode(`commands`));
              _$effect(_p$ => {
                var _v$4 = interactive() ? props.context.theme.text.base : props.context.theme.text.action.primary.disabled,
                  _v$5 = interactive() ? 0 : TextAttributes.DIM,
                  _v$6 = interactive() ? {
                    fg: props.context.theme.text.muted
                  } : {};
                _v$4 !== _p$.e && (_p$.e = _$setProp(_el$1, "fg", _v$4, _p$.e));
                _v$5 !== _p$.t && (_p$.t = _$setProp(_el$1, "attributes", _v$5, _p$.t));
                _v$6 !== _p$.a && (_p$.a = _$setProp(_el$11, "style", _v$6, _p$.a));
                return _p$;
              }, {
                e: undefined,
                t: undefined,
                a: undefined
              });
              return _el$1;
            }
          })];
        }
      }), _$createComponent(Match, {
        get when() {
          return props.mode === "shell";
        },
        get children() {
          var _el$13 = _$createElement("text"),
            _el$14 = _$createTextNode(`esc `),
            _el$16 = _$createElement("span");
          _$insertNode(_el$13, _el$14);
          _$insertNode(_el$13, _el$16);
          _$setProp(_el$13, "flexShrink", 0);
          _$insert(_el$16, () => dimensions().width < 44 ? "shell" : "exit shell mode");
          _$effect(_p$ => {
            var _v$7 = props.context.theme.text.base,
              _v$8 = {
                fg: props.context.theme.text.muted
              };
            _v$7 !== _p$.e && (_p$.e = _$setProp(_el$13, "fg", _v$7, _p$.e));
            _v$8 !== _p$.t && (_p$.t = _$setProp(_el$16, "style", _v$8, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$13;
        }
      })];
    }
  });
}
export default Plugin.define({
  id: "opencode.prompt.footer",
  setup(context) {
    context.ui.slot({
      append: "prompt.footer",
      render: props => _$createComponent(PromptFooter, {
        context: context,
        get sessionID() {
          return props.sessionID;
        },
        get mode() {
          return props.mode;
        },
        get showDetails() {
          return props.showDetails;
        }
      })
    });
  }
});
function promptFooterLayout(input) {
  const usage = input.usage.join(" · ");
  const shortcuts = input.shortcuts.join(" · ");
  const available = Math.max(0, input.width - Math.min(28, Math.floor(input.width / 2)));
  if (usage && shortcuts && stringWidth(`${usage} · ${shortcuts}`) <= available) {
    return {
      usage: true,
      shortcuts: true
    };
  }
  if (usage && stringWidth(usage) <= available) return {
    usage: true,
    shortcuts: false
  };
  if (!usage && shortcuts && stringWidth(shortcuts) <= available) return {
    usage: false,
    shortcuts: true
  };
  return {
    usage: false,
    shortcuts: false
  };
}