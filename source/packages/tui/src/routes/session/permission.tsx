import { spread as _$spread } from "@opentui/solid";
import { mergeProps as _$mergeProps } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createStore } from "solid-js/store";
import { createMemo, For, Match, Show, Switch } from "solid-js";
import { Portal, useRenderer, useTerminalDimensions } from "@opentui/solid";
import { useTheme, useThemes } from "../../context/theme";
import { SplitBorder } from "../../ui/border";
import { useData } from "../../context/data";
import { filetype } from "../../util/filetype";
import { permissionAlwaysLines, permissionOptionLabel, permissionPresentation } from "../../util/permission";
import { getScrollAcceleration } from "../../util/scroll";
import { useConfig, useCursorStyle } from "../../config";
import { Keymap } from "../../context/keymap";
import { useInteractivity } from "../../context/interactivity";
import { usePathFormatter } from "../../context/path-format";
import { SimulationSemantics } from "../../simulation/semantics";
import { PatchDiff } from "../../component/patch-diff";
import { useToast } from "../../ui/toast";
function EditBody(props) {
  const theme = useTheme();
  const themes = useThemes();
  const syntax = themes.currentSyntax;
  const config = useConfig().data;
  const dimensions = useTerminalDimensions();
  const filepath = createMemo(() => props.file ?? "");
  const diff = createMemo(() => props.diff ?? "");
  const view = createMemo(() => {
    const diffView = config.diffs?.view;
    if (diffView === "unified") return "unified";
    if (diffView === "split") return "split";
    return dimensions().width > 120 ? "split" : "unified";
  });
  const ft = createMemo(() => filetype(filepath()));
  const scrollAcceleration = createMemo(() => getScrollAcceleration(config));
  return (() => {
    var _el$ = _$createElement("box");
    _$setProp(_el$, "flexDirection", "column");
    _$setProp(_el$, "gap", 1);
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return diff();
      },
      get children() {
        var _el$2 = _$createElement("scrollbox");
        _$setProp(_el$2, "height", "100%");
        _$insert(_el$2, _$createComponent(PatchDiff, {
          get diff() {
            return diff();
          },
          get hunkFg() {
            return theme.diff.text.hunkHeader;
          },
          get view() {
            return view();
          },
          get filetype() {
            return ft();
          },
          get syntaxStyle() {
            return syntax();
          },
          showLineNumbers: true,
          width: "100%",
          wrapMode: "word",
          get fg() {
            return theme.text.base;
          },
          get addedBg() {
            return theme.diff.background.added;
          },
          get removedBg() {
            return theme.diff.background.removed;
          },
          get contextBg() {
            return theme.diff.background.context;
          },
          get addedSignColor() {
            return theme.diff.highlight.added;
          },
          get removedSignColor() {
            return theme.diff.highlight.removed;
          },
          get lineNumberFg() {
            return theme.diff.lineNumber.text;
          },
          get lineNumberBg() {
            return theme.diff.background.context;
          },
          get addedLineNumberBg() {
            return theme.diff.lineNumber.background.added;
          },
          get removedLineNumberBg() {
            return theme.diff.lineNumber.background.removed;
          }
        }));
        _$effect(_p$ => {
          var _v$ = scrollAcceleration(),
            _v$2 = {
              trackOptions: {
                backgroundColor: theme.background.base,
                foregroundColor: theme.scrollbar.base
              }
            };
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "scrollAcceleration", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "verticalScrollbarOptions", _v$2, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$2;
      }
    }), null);
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return !diff();
      },
      get children() {
        return _$createComponent(Show, {
          get when() {
            return props.patch;
          },
          get fallback() {
            return (() => {
              var _el$3 = _$createElement("box"),
                _el$4 = _$createElement("text");
              _$insertNode(_el$3, _el$4);
              _$setProp(_el$3, "paddingLeft", 1);
              _$insertNode(_el$4, _$createTextNode(`No diff provided`));
              _$effect(_$p => _$setProp(_el$4, "fg", theme.text.muted, _$p));
              return _el$3;
            })();
          },
          children: patch => (() => {
            var _el$6 = _$createElement("scrollbox"),
              _el$7 = _$createElement("code");
            _$insertNode(_el$6, _el$7);
            _$setProp(_el$6, "height", "100%");
            _$setProp(_el$7, "filetype", "diff");
            _$setProp(_el$7, "drawUnstyledText", false);
            _$setProp(_el$7, "streaming", true);
            _$effect(_p$ => {
              var _v$3 = scrollAcceleration(),
                _v$4 = {
                  trackOptions: {
                    backgroundColor: theme.background.base,
                    foregroundColor: theme.scrollbar.base
                  }
                },
                _v$5 = syntax(),
                _v$6 = patch(),
                _v$7 = theme.text.muted;
              _v$3 !== _p$.e && (_p$.e = _$setProp(_el$6, "scrollAcceleration", _v$3, _p$.e));
              _v$4 !== _p$.t && (_p$.t = _$setProp(_el$6, "verticalScrollbarOptions", _v$4, _p$.t));
              _v$5 !== _p$.a && (_p$.a = _$setProp(_el$7, "syntaxStyle", _v$5, _p$.a));
              _v$6 !== _p$.o && (_p$.o = _$setProp(_el$7, "content", _v$6, _p$.o));
              _v$7 !== _p$.i && (_p$.i = _$setProp(_el$7, "fg", _v$7, _p$.i));
              return _p$;
            }, {
              e: undefined,
              t: undefined,
              a: undefined,
              o: undefined,
              i: undefined
            });
            return _el$6;
          })()
        });
      }
    }), null);
    return _el$;
  })();
}
export function PermissionPrompt(props) {
  const data = useData();
  const toast = useToast();
  const [store, setStore] = createStore({
    stage: "permission"
  });
  const pathFormatter = usePathFormatter();
  const session = createMemo(() => data.session.get(props.request.sessionID));
  const source = createMemo(() => {
    const tool = props.request.source;
    if (!tool) return {
      input: undefined,
      metadata: undefined
    };
    const message = data.session.message.get(props.request.sessionID, tool.messageID);
    if (message?.type !== "assistant") return {
      input: undefined,
      metadata: undefined
    };
    const part = message.content.find(part => part.type === "tool" && part.id === tool.id);
    if (part?.type === "tool" && part.state.status !== "streaming") {
      return {
        input: part.state.input,
        metadata: part.state.metadata
      };
    }
    return {
      input: undefined,
      metadata: undefined
    };
  });
  const theme = useTheme();
  function reply(value, message) {
    void data.session.permission.reply({
      sessionID: props.request.sessionID,
      requestID: props.request.id,
      decision: value,
      message
    }).catch(error => toast.error(error));
  }
  return _$createComponent(Switch, {
    get children() {
      return [_$createComponent(Match, {
        get when() {
          return store.stage === "reject";
        },
        get children() {
          return _$createComponent(RejectPrompt, {
            get action() {
              return props.request.action;
            },
            get instance() {
              return props.request.id;
            },
            onConfirm: message => {
              reply("reject", message || undefined);
            },
            onCancel: () => {
              setStore("stage", "permission");
            }
          });
        }
      }), _$createComponent(Match, {
        get when() {
          return store.stage === "permission";
        },
        get children() {
          return (() => {
            const current = permissionPresentation({
              action: props.request.action,
              resources: props.request.resources,
              metadata: props.request.metadata,
              input: source().input,
              toolMetadata: source().metadata
            }, pathFormatter.format);
            const presentationBody = () => props.request.action === "edit" ? _$createComponent(EditBody, {
              get file() {
                return current.file;
              },
              get diff() {
                return current.diff;
              },
              get patch() {
                return current.patch;
              }
            }) : props.request.action === "external_directory" ? _$createComponent(Show, {
              get when() {
                return current.lines.length > 0;
              },
              get children() {
                var _el$8 = _$createElement("box"),
                  _el$9 = _$createElement("text"),
                  _el$1 = _$createElement("box");
                _$insertNode(_el$8, _el$9);
                _$insertNode(_el$8, _el$1);
                _$setProp(_el$8, "paddingLeft", 1);
                _$setProp(_el$8, "gap", 1);
                _$insertNode(_el$9, _$createTextNode(`Patterns`));
                _$insert(_el$1, _$createComponent(For, {
                  get each() {
                    return current.lines;
                  },
                  children: line => (() => {
                    var _el$10 = _$createElement("text");
                    _$insert(_el$10, line);
                    _$effect(_$p => _$setProp(_el$10, "fg", theme.text.base, _$p));
                    return _el$10;
                  })()
                }));
                _$effect(_$p => _$setProp(_el$9, "fg", theme.text.muted, _$p));
                return _el$8;
              }
            }) : (() => {
              var _el$11 = _$createElement("box");
              _$setProp(_el$11, "paddingLeft", 1);
              _$insert(_el$11, _$createComponent(For, {
                get each() {
                  return current.lines;
                },
                children: line => (() => {
                  var _el$12 = _$createElement("text");
                  _$insert(_el$12, line);
                  _$effect(_$p => _$setProp(_el$12, "fg", props.request.action === "shell" || props.request.action === "subagent" || props.request.action === "task" ? theme.text.base : theme.text.muted, _$p));
                  return _el$12;
                })()
              }));
              return _el$11;
            })();
            const header = () => (() => {
              var _el$13 = _$createElement("box"),
                _el$14 = _$createElement("box"),
                _el$15 = _$createElement("text"),
                _el$17 = _$createElement("text");
              _$insertNode(_el$13, _el$14);
              _$setProp(_el$13, "flexDirection", "column");
              _$setProp(_el$13, "gap", 0);
              _$insertNode(_el$14, _el$15);
              _$insertNode(_el$14, _el$17);
              _$setProp(_el$14, "flexDirection", "row");
              _$setProp(_el$14, "gap", 1);
              _$setProp(_el$14, "flexShrink", 0);
              _$insertNode(_el$15, _$createTextNode(`△`));
              _$insertNode(_el$17, _$createTextNode(`Permission required`));
              _$insert(_el$13, _$createComponent(Show, {
                get when() {
                  return _$memo(() => props.request.action !== "shell")() && current.title;
                },
                get children() {
                  var _el$19 = _$createElement("box"),
                    _el$20 = _$createElement("text"),
                    _el$21 = _$createElement("text");
                  _$insertNode(_el$19, _el$20);
                  _$insertNode(_el$19, _el$21);
                  _$setProp(_el$19, "flexDirection", "row");
                  _$setProp(_el$19, "gap", 1);
                  _$setProp(_el$19, "paddingLeft", 2);
                  _$setProp(_el$19, "flexShrink", 0);
                  _$setProp(_el$20, "flexShrink", 0);
                  _$insert(_el$20, () => current.icon);
                  _$insert(_el$21, () => current.title);
                  _$effect(_p$ => {
                    var _v$8 = theme.text.muted,
                      _v$9 = theme.text.base;
                    _v$8 !== _p$.e && (_p$.e = _$setProp(_el$20, "fg", _v$8, _p$.e));
                    _v$9 !== _p$.t && (_p$.t = _$setProp(_el$21, "fg", _v$9, _p$.t));
                    return _p$;
                  }, {
                    e: undefined,
                    t: undefined
                  });
                  return _el$19;
                }
              }), null);
              _$effect(_p$ => {
                var _v$0 = theme.text.feedback.warning.base,
                  _v$1 = theme.text.base;
                _v$0 !== _p$.e && (_p$.e = _$setProp(_el$15, "fg", _v$0, _p$.e));
                _v$1 !== _p$.t && (_p$.t = _$setProp(_el$17, "fg", _v$1, _p$.t));
                return _p$;
              }, {
                e: undefined,
                t: undefined
              });
              return _el$13;
            })();
            const body = _$createComponent(SessionQuestion, {
              title: "Permission required",
              get semanticLabel() {
                return permissionSemanticLabel(props.request.action, current.title);
              },
              get instance() {
                return props.request.id;
              },
              get header() {
                return header();
              },
              body: option => _$createComponent(Show, {
                when: option === "always",
                get fallback() {
                  return presentationBody();
                },
                get children() {
                  var _el$22 = _$createElement("box");
                  _$setProp(_el$22, "paddingLeft", 1);
                  _$setProp(_el$22, "gap", 1);
                  _$insert(_el$22, _$createComponent(For, {
                    get each() {
                      return permissionAlwaysLines(props.request);
                    },
                    children: (line, index) => (() => {
                      var _el$23 = _$createElement("text");
                      _$insert(_el$23, line);
                      _$effect(_$p => _$setProp(_el$23, "fg", index() === 0 ? theme.text.muted : theme.text.base, _$p));
                      return _el$23;
                    })()
                  }));
                  return _el$22;
                }
              }),
              get options() {
                return _$memo(() => !!props.request.save?.length)() ? {
                  once: permissionOptionLabel("once"),
                  always: permissionOptionLabel("always"),
                  reject: permissionOptionLabel("reject")
                } : {
                  once: permissionOptionLabel("once"),
                  reject: permissionOptionLabel("reject")
                };
              },
              escapeKey: "reject",
              fullscreen: true,
              onSelect: option => {
                if (option === "always") {
                  reply("always");
                  return;
                }
                if (option === "reject") {
                  if (session()?.parentID) {
                    setStore("stage", "reject");
                    return;
                  }
                  reply("reject");
                  return;
                }
                reply("once");
              }
            });
            return body;
          })();
        }
      })];
    }
  });
}
export function permissionSemanticLabel(action, title) {
  return `Permission required: ${title ?? action}`;
}
function RejectPrompt(props) {
  let input;
  const enabled = useInteractivity();
  const theme = useTheme();
  const cursorStyle = useCursorStyle();
  const dimensions = useTerminalDimensions();
  const narrow = createMemo(() => dimensions().width < 80);
  Keymap.createLayer(() => ({
    mode: "base",
    commands: [{
      id: "app.exit",
      title: "Cancel permission rejection",
      group: "Permission",
      run(_input, event) {
        if (event?.ctrl && event.name === "c" && input.plainText) {
          input.setText("");
          return;
        }
        props.onCancel();
      }
    }, {
      bind: "escape",
      title: "Cancel permission rejection",
      group: "Permission",
      run: () => props.onCancel()
    }, {
      bind: "return",
      title: "Confirm permission rejection",
      group: "Permission",
      run: () => props.onConfirm(input.plainText)
    }]
  }));
  return (() => {
    var _el$24 = _$createElement("box"),
      _el$25 = _$createElement("box"),
      _el$26 = _$createElement("box"),
      _el$27 = _$createElement("text"),
      _el$29 = _$createElement("text"),
      _el$31 = _$createElement("box"),
      _el$32 = _$createElement("text"),
      _el$34 = _$createElement("box"),
      _el$35 = _$createElement("textarea"),
      _el$36 = _$createElement("box"),
      _el$37 = _$createElement("box"),
      _el$38 = _$createElement("text"),
      _el$39 = _$createTextNode(`enter `),
      _el$40 = _$createElement("span"),
      _el$42 = _$createElement("box"),
      _el$43 = _$createElement("text"),
      _el$44 = _$createTextNode(`esc `),
      _el$45 = _$createElement("span");
    _$insertNode(_el$24, _el$25);
    _$insertNode(_el$24, _el$34);
    var _ref$ = SimulationSemantics.bind(() => ({
      instance: props.instance,
      role: "dialog",
      label: `Reject permission: ${props.action}`
    }));
    typeof _ref$ === "function" && _$use(_ref$, _el$24);
    _$setProp(_el$24, "id", "session.permission.reject");
    _$setProp(_el$24, "border", ["left"]);
    _$insertNode(_el$25, _el$26);
    _$insertNode(_el$25, _el$31);
    _$setProp(_el$25, "gap", 1);
    _$setProp(_el$25, "paddingLeft", 1);
    _$setProp(_el$25, "paddingRight", 3);
    _$setProp(_el$25, "paddingTop", 1);
    _$setProp(_el$25, "paddingBottom", 1);
    _$insertNode(_el$26, _el$27);
    _$insertNode(_el$26, _el$29);
    _$setProp(_el$26, "flexDirection", "row");
    _$setProp(_el$26, "gap", 1);
    _$setProp(_el$26, "paddingLeft", 1);
    _$insertNode(_el$27, _$createTextNode(`△`));
    _$insertNode(_el$29, _$createTextNode(`Reject permission`));
    _$insertNode(_el$31, _el$32);
    _$setProp(_el$31, "paddingLeft", 1);
    _$insertNode(_el$32, _$createTextNode(`Tell CatHorizon what to do differently`));
    _$insertNode(_el$34, _el$35);
    _$insertNode(_el$34, _el$36);
    _$setProp(_el$34, "flexShrink", 0);
    _$setProp(_el$34, "paddingTop", 1);
    _$setProp(_el$34, "paddingLeft", 2);
    _$setProp(_el$34, "paddingRight", 3);
    _$setProp(_el$34, "paddingBottom", 1);
    _$setProp(_el$34, "gap", 1);
    _$use(val => {
      input = val;
      SimulationSemantics.bind(() => ({
        instance: props.instance,
        role: "textbox",
        label: "Rejection reason",
        focused: val.focused,
        disabled: false
      }))(val);
      val.traits = {
        status: "REJECT"
      };
    }, _el$35);
    _$setProp(_el$35, "id", "session.permission.reject.message");
    _$insertNode(_el$36, _el$37);
    _$insertNode(_el$36, _el$42);
    var _ref$2 = SimulationSemantics.bind(() => ({
      instance: props.instance,
      role: "group",
      label: "Rejection actions"
    }));
    typeof _ref$2 === "function" && _$use(_ref$2, _el$36);
    _$setProp(_el$36, "id", "session.permission.reject.actions");
    _$setProp(_el$36, "flexDirection", "row");
    _$setProp(_el$36, "gap", 2);
    _$setProp(_el$36, "flexShrink", 0);
    _$insertNode(_el$37, _el$38);
    var _ref$3 = SimulationSemantics.bind(() => ({
      instance: props.instance,
      role: "button",
      label: "Confirm rejection",
      disabled: false
    }));
    typeof _ref$3 === "function" && _$use(_ref$3, _el$37);
    _$setProp(_el$37, "id", "session.permission.reject.confirm");
    _$setProp(_el$37, "onMouseUp", () => props.onConfirm(input.plainText));
    _$insertNode(_el$38, _el$39);
    _$insertNode(_el$38, _el$40);
    _$insertNode(_el$40, _$createTextNode(`confirm`));
    _$insertNode(_el$42, _el$43);
    var _ref$4 = SimulationSemantics.bind(() => ({
      instance: props.instance,
      role: "button",
      label: "Cancel rejection",
      disabled: false
    }));
    typeof _ref$4 === "function" && _$use(_ref$4, _el$42);
    _$setProp(_el$42, "id", "session.permission.reject.cancel");
    _$insertNode(_el$43, _el$44);
    _$insertNode(_el$43, _el$45);
    _$insertNode(_el$45, _$createTextNode(`cancel`));
    _$effect(_p$ => {
      var _v$10 = theme.background.raised.base,
        _v$11 = theme.text.feedback.error.base,
        _v$12 = SplitBorder.customBorderChars,
        _v$13 = theme.text.feedback.error.base,
        _v$14 = theme.text.base,
        _v$15 = theme.text.muted,
        _v$16 = narrow() ? "column" : "row",
        _v$17 = theme.decrease(theme.background.raised.base),
        _v$18 = narrow() ? "flex-start" : "space-between",
        _v$19 = narrow() ? "flex-start" : "center",
        _v$20 = enabled(),
        _v$21 = theme.text.base,
        _v$22 = theme.text.base,
        _v$23 = theme.text.base,
        _v$24 = cursorStyle(),
        _v$25 = theme.text.base,
        _v$26 = {
          fg: theme.text.muted
        },
        _v$27 = props.onCancel,
        _v$28 = theme.text.base,
        _v$29 = {
          fg: theme.text.muted
        };
      _v$10 !== _p$.e && (_p$.e = _$setProp(_el$24, "backgroundColor", _v$10, _p$.e));
      _v$11 !== _p$.t && (_p$.t = _$setProp(_el$24, "borderColor", _v$11, _p$.t));
      _v$12 !== _p$.a && (_p$.a = _$setProp(_el$24, "customBorderChars", _v$12, _p$.a));
      _v$13 !== _p$.o && (_p$.o = _$setProp(_el$27, "fg", _v$13, _p$.o));
      _v$14 !== _p$.i && (_p$.i = _$setProp(_el$29, "fg", _v$14, _p$.i));
      _v$15 !== _p$.n && (_p$.n = _$setProp(_el$32, "fg", _v$15, _p$.n));
      _v$16 !== _p$.s && (_p$.s = _$setProp(_el$34, "flexDirection", _v$16, _p$.s));
      _v$17 !== _p$.h && (_p$.h = _$setProp(_el$34, "backgroundColor", _v$17, _p$.h));
      _v$18 !== _p$.r && (_p$.r = _$setProp(_el$34, "justifyContent", _v$18, _p$.r));
      _v$19 !== _p$.d && (_p$.d = _$setProp(_el$34, "alignItems", _v$19, _p$.d));
      _v$20 !== _p$.l && (_p$.l = _$setProp(_el$35, "focused", _v$20, _p$.l));
      _v$21 !== _p$.u && (_p$.u = _$setProp(_el$35, "textColor", _v$21, _p$.u));
      _v$22 !== _p$.c && (_p$.c = _$setProp(_el$35, "focusedTextColor", _v$22, _p$.c));
      _v$23 !== _p$.w && (_p$.w = _$setProp(_el$35, "cursorColor", _v$23, _p$.w));
      _v$24 !== _p$.m && (_p$.m = _$setProp(_el$35, "cursorStyle", _v$24, _p$.m));
      _v$25 !== _p$.f && (_p$.f = _$setProp(_el$38, "fg", _v$25, _p$.f));
      _v$26 !== _p$.y && (_p$.y = _$setProp(_el$40, "style", _v$26, _p$.y));
      _v$27 !== _p$.g && (_p$.g = _$setProp(_el$42, "onMouseUp", _v$27, _p$.g));
      _v$28 !== _p$.p && (_p$.p = _$setProp(_el$43, "fg", _v$28, _p$.p));
      _v$29 !== _p$.b && (_p$.b = _$setProp(_el$45, "style", _v$29, _p$.b));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined,
      s: undefined,
      h: undefined,
      r: undefined,
      d: undefined,
      l: undefined,
      u: undefined,
      c: undefined,
      w: undefined,
      m: undefined,
      f: undefined,
      y: undefined,
      g: undefined,
      p: undefined,
      b: undefined
    });
    return _el$24;
  })();
}
export function SessionQuestion(props) {
  const theme = useTheme();
  const dimensions = useTerminalDimensions();
  const keys = Object.keys(props.options);
  const [store, setStore] = createStore({
    selected: keys[0],
    expanded: false
  });
  const narrow = createMemo(() => dimensions().width < 80);
  const shortcuts = Keymap.useShortcuts();
  const id = () => props.id ?? "session.permission";
  const group = () => props.group ?? "Permission";
  const dismiss = () => {
    if (store.expanded) {
      setStore("expanded", false);
      return;
    }
    if (props.escapeKey) props.onSelect(props.escapeKey);
  };
  Keymap.createLayer(() => ({
    mode: "base",
    commands: [...(props.escapeKey ? [{
      id: "app.exit",
      title: "Reject permission",
      group: group(),
      bind: false,
      run: dismiss
    }] : []), ...(props.fullscreen ? [{
      id: "permission.prompt.fullscreen",
      title: "Toggle permission fullscreen",
      group: group(),
      bind: false,
      run: () => setStore("expanded", value => !value)
    }] : []), ...(keys.length > 1 ? [{
      bind: "left,h",
      title: "Previous option",
      group: group(),
      run: () => {
        const index = keys.indexOf(store.selected);
        setStore("selected", keys[(index - 1 + keys.length) % keys.length]);
      }
    }, {
      bind: "right,l",
      title: "Next option",
      group: group(),
      run: () => {
        const index = keys.indexOf(store.selected);
        setStore("selected", keys[(index + 1) % keys.length]);
      }
    }] : []), {
      bind: "return",
      title: "Select option",
      group: group(),
      run: () => props.onSelect(store.selected)
    }, ...(props.escapeKey ? [{
      bind: "escape",
      title: "Reject permission",
      group: group(),
      run: dismiss
    }] : [])],
    bindings: [...(props.escapeKey ? ["app.exit"] : []), ...(props.fullscreen ? ["permission.prompt.fullscreen"] : [])]
  }));
  const hint = createMemo(() => store.expanded ? "minimize" : "fullscreen");
  useRenderer();
  const content = () => (() => {
    var _el$47 = _$createElement("box"),
      _el$48 = _$createElement("box"),
      _el$50 = _$createElement("box"),
      _el$51 = _$createElement("box"),
      _el$52 = _$createElement("box"),
      _el$61 = _$createElement("text"),
      _el$62 = _$createTextNode(`enter `),
      _el$63 = _$createElement("span");
    _$insertNode(_el$47, _el$48);
    _$insertNode(_el$47, _el$50);
    var _ref$5 = SimulationSemantics.bind(() => ({
      instance: props.instance,
      role: "dialog",
      label: props.semanticLabel ?? props.title,
      expanded: store.expanded
    }));
    typeof _ref$5 === "function" && _$use(_ref$5, _el$47);
    _$setProp(_el$47, "border", ["left"]);
    _$spread(_el$47, _$mergeProps({
      get id() {
        return id();
      },
      get backgroundColor() {
        return theme.background.raised.base;
      },
      get borderColor() {
        return theme.background.action.primary.focused;
      },
      get customBorderChars() {
        return SplitBorder.customBorderChars;
      }
    }, () => store.expanded ? {
      top: dimensions().height * -1 + 1,
      bottom: 1,
      left: 2,
      right: 2,
      position: "absolute"
    } : {
      top: 0,
      maxHeight: 15,
      bottom: 0,
      left: 0,
      right: 0,
      position: "relative"
    }), true);
    _$setProp(_el$48, "gap", 1);
    _$setProp(_el$48, "paddingLeft", 1);
    _$setProp(_el$48, "paddingRight", 3);
    _$setProp(_el$48, "paddingTop", 1);
    _$setProp(_el$48, "paddingBottom", 1);
    _$setProp(_el$48, "flexGrow", 1);
    _$insert(_el$48, _$createComponent(Show, {
      get when() {
        return props.header;
      },
      get fallback() {
        return (() => {
          var _el$65 = _$createElement("box"),
            _el$66 = _$createElement("text"),
            _el$68 = _$createElement("text");
          _$insertNode(_el$65, _el$66);
          _$insertNode(_el$65, _el$68);
          _$setProp(_el$65, "flexDirection", "row");
          _$setProp(_el$65, "gap", 1);
          _$setProp(_el$65, "paddingLeft", 1);
          _$setProp(_el$65, "flexShrink", 0);
          _$insertNode(_el$66, _$createTextNode(`△`));
          _$insert(_el$68, () => props.title);
          _$effect(_p$ => {
            var _v$41 = theme.text.feedback.warning.base,
              _v$42 = theme.text.base;
            _v$41 !== _p$.e && (_p$.e = _$setProp(_el$66, "fg", _v$41, _p$.e));
            _v$42 !== _p$.t && (_p$.t = _$setProp(_el$68, "fg", _v$42, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$65;
        })();
      },
      get children() {
        var _el$49 = _$createElement("box");
        _$setProp(_el$49, "paddingLeft", 1);
        _$setProp(_el$49, "flexShrink", 0);
        _$insert(_el$49, () => props.header);
        return _el$49;
      }
    }), null);
    _$insert(_el$48, (() => {
      var _c$ = _$memo(() => typeof props.body === "function");
      return () => _c$() ? props.body(store.selected) : props.body;
    })(), null);
    _$insertNode(_el$50, _el$51);
    _$insertNode(_el$50, _el$52);
    _$setProp(_el$50, "flexShrink", 0);
    _$setProp(_el$50, "gap", 1);
    _$setProp(_el$50, "paddingTop", 1);
    _$setProp(_el$50, "paddingLeft", 2);
    _$setProp(_el$50, "paddingRight", 3);
    _$setProp(_el$50, "paddingBottom", 1);
    var _ref$6 = SimulationSemantics.bind(() => ({
      instance: props.instance,
      role: "listbox",
      label: props.choicesLabel ?? "Permission choices"
    }));
    typeof _ref$6 === "function" && _$use(_ref$6, _el$51);
    _$setProp(_el$51, "flexDirection", "row");
    _$setProp(_el$51, "gap", 1);
    _$setProp(_el$51, "flexShrink", 0);
    _$insert(_el$51, _$createComponent(For, {
      each: keys,
      children: option => (() => {
        var _el$69 = _$createElement("box"),
          _el$70 = _$createElement("text");
        _$insertNode(_el$69, _el$70);
        var _ref$7 = SimulationSemantics.bind(() => ({
          instance: props.instance,
          role: "option",
          label: props.options[option],
          focused: option === store.selected,
          selected: option === store.selected,
          disabled: false
        }));
        typeof _ref$7 === "function" && _$use(_ref$7, _el$69);
        _$setProp(_el$69, "paddingLeft", 1);
        _$setProp(_el$69, "paddingRight", 1);
        _$setProp(_el$69, "onMouseMove", () => setStore("selected", option));
        _$setProp(_el$69, "onMouseUp", () => {
          setStore("selected", option);
          props.onSelect(option);
        });
        _$insert(_el$70, () => props.options[option]);
        _$effect(_p$ => {
          var _v$43 = `${id()}.action.${String(option)}`,
            _v$44 = option === store.selected ? theme.background.action.primary.focused : theme.background.action.primary.base,
            _v$45 = option === store.selected ? theme.text.action.primary.focused : theme.text.action.primary.base;
          _v$43 !== _p$.e && (_p$.e = _$setProp(_el$69, "id", _v$43, _p$.e));
          _v$44 !== _p$.t && (_p$.t = _$setProp(_el$69, "backgroundColor", _v$44, _p$.t));
          _v$45 !== _p$.a && (_p$.a = _$setProp(_el$70, "fg", _v$45, _p$.a));
          return _p$;
        }, {
          e: undefined,
          t: undefined,
          a: undefined
        });
        return _el$69;
      })()
    }));
    _$insertNode(_el$52, _el$61);
    _$setProp(_el$52, "flexDirection", "row");
    _$setProp(_el$52, "gap", 2);
    _$setProp(_el$52, "flexShrink", 0);
    _$insert(_el$52, _$createComponent(Show, {
      get when() {
        return props.fullscreen;
      },
      get children() {
        var _el$53 = _$createElement("text"),
          _el$54 = _$createTextNode(` `),
          _el$55 = _$createElement("span");
        _$insertNode(_el$53, _el$54);
        _$insertNode(_el$53, _el$55);
        _$insert(_el$53, () => shortcuts.get("permission.prompt.fullscreen"), _el$54);
        _$insert(_el$55, hint);
        _$effect(_p$ => {
          var _v$30 = theme.text.base,
            _v$31 = {
              fg: theme.text.muted
            };
          _v$30 !== _p$.e && (_p$.e = _$setProp(_el$53, "fg", _v$30, _p$.e));
          _v$31 !== _p$.t && (_p$.t = _$setProp(_el$55, "style", _v$31, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$53;
      }
    }), _el$61);
    _$insert(_el$52, _$createComponent(Show, {
      get when() {
        return keys.length > 1;
      },
      get children() {
        var _el$56 = _$createElement("text"),
          _el$57 = _$createTextNode(`⇆ `),
          _el$59 = _$createElement("span");
        _$insertNode(_el$56, _el$57);
        _$insertNode(_el$56, _el$59);
        _$insertNode(_el$59, _$createTextNode(`select`));
        _$effect(_p$ => {
          var _v$32 = theme.text.base,
            _v$33 = {
              fg: theme.text.muted
            };
          _v$32 !== _p$.e && (_p$.e = _$setProp(_el$56, "fg", _v$32, _p$.e));
          _v$33 !== _p$.t && (_p$.t = _$setProp(_el$59, "style", _v$33, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$56;
      }
    }), _el$61);
    _$insertNode(_el$61, _el$62);
    _$insertNode(_el$61, _el$63);
    _$insertNode(_el$63, _$createTextNode(`confirm`));
    _$effect(_p$ => {
      var _v$34 = narrow() ? "column" : "row",
        _v$35 = theme.decrease(theme.background.raised.base),
        _v$36 = narrow() ? "flex-start" : "space-between",
        _v$37 = narrow() ? "flex-start" : "center",
        _v$38 = `${id()}.actions`,
        _v$39 = theme.text.base,
        _v$40 = {
          fg: theme.text.muted
        };
      _v$34 !== _p$.e && (_p$.e = _$setProp(_el$50, "flexDirection", _v$34, _p$.e));
      _v$35 !== _p$.t && (_p$.t = _$setProp(_el$50, "backgroundColor", _v$35, _p$.t));
      _v$36 !== _p$.a && (_p$.a = _$setProp(_el$50, "justifyContent", _v$36, _p$.a));
      _v$37 !== _p$.o && (_p$.o = _$setProp(_el$50, "alignItems", _v$37, _p$.o));
      _v$38 !== _p$.i && (_p$.i = _$setProp(_el$51, "id", _v$38, _p$.i));
      _v$39 !== _p$.n && (_p$.n = _$setProp(_el$61, "fg", _v$39, _p$.n));
      _v$40 !== _p$.s && (_p$.s = _$setProp(_el$63, "style", _v$40, _p$.s));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined,
      s: undefined
    });
    return _el$47;
  })();
  return _$createComponent(Show, {
    get when() {
      return !store.expanded;
    },
    get fallback() {
      return _$createComponent(Portal, {
        get children() {
          return content();
        }
      });
    },
    get children() {
      return content();
    }
  });
}
