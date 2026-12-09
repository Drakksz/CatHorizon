import { memo as _$memo } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { spread as _$spread } from "@opentui/solid";
import { mergeProps as _$mergeProps } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createEffect, createMemo, For, onCleanup, Show } from "solid-js";
import { createStore } from "solid-js/store";
import { TextAttributes } from "@opentui/core";
import { useTheme } from "../../../context/theme";
import { SplitBorder } from "../../../ui/border";
import { Keymap } from "../../../context/keymap";
import { SubagentsTab } from "./subagents-tab";
import { ShellTab } from "./shell-tab";
import { TerminalsTab } from "./terminals-tab";
import { ComposerContext } from "./context";
export function Composer(props) {
  const theme = useTheme();
  const [store, setStore] = createStore({
    tabs: {},
    active: ""
  });
  const tabList = createMemo(() => Object.values(store.tabs));
  const activeTab = createMemo(() => tabList().find(t => t.id === store.active));
  const footerHints = createMemo(() => activeTab()?.hints?.() ?? []);

  // Set active tab when opened
  createEffect(() => {
    if (!props.open) return;
    const tabs = tabList();
    if (tabs.length === 0) return;
    const match = props.defaultTab && tabs.find(t => t.id === props.defaultTab);
    setStore("active", match ? match.id : tabs[0].id);
  });
  function close() {
    props.onClose?.();
  }
  const ctx = {
    register(tab) {
      setStore("tabs", tab.id, tab);
      if (!store.active) setStore("active", tab.id);
      return () => setStore("tabs", tab.id, undefined);
    },
    active(id) {
      return props.open && store.active === id;
    },
    close
  };
  const keymap = Keymap.use();
  createEffect(() => {
    if (!props.open) return;
    const popMode = keymap.mode.push("composer");
    onCleanup(popMode);
  });
  const switchTab = dir => {
    const tabs = tabList();
    if (tabs.length <= 1) return;
    const idx = tabs.findIndex(t => t.id === store.active);
    setStore("active", tabs[(idx + dir + tabs.length) % tabs.length].id);
  };
  Keymap.createLayer(() => ({
    mode: "composer",
    enabled: () => props.open,
    priority: 1,
    commands: [{
      bind: "left",
      title: "Previous tab",
      group: "Composer",
      run: () => switchTab(-1)
    }, {
      bind: "right",
      title: "Next tab",
      group: "Composer",
      run: () => switchTab(1)
    }, {
      bind: "escape",
      title: "Close composer",
      group: "Composer",
      run: close
    }, {
      bind: "ctrl+c",
      title: "Close composer",
      group: "Composer",
      run: close
    }]
  }));
  return _$createComponent(ComposerContext.Provider, {
    value: ctx,
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("box"),
        _el$3 = _$createElement("box"),
        _el$4 = _$createElement("box"),
        _el$6 = _$createElement("text"),
        _el$8 = _$createElement("box");
      _$insertNode(_el$, _el$2);
      _$setProp(_el$, "flexShrink", 0);
      _$insertNode(_el$2, _el$3);
      _$spread(_el$2, _$mergeProps(SplitBorder, {
        "border": ["left"],
        get borderColor() {
          return theme.border.base;
        },
        get backgroundColor() {
          return theme.background.raised.base;
        },
        "paddingLeft": 1,
        "paddingRight": 2,
        "paddingTop": 1,
        "paddingBottom": 1
      }), true);
      _$insertNode(_el$3, _el$4);
      _$insertNode(_el$3, _el$8);
      _$setProp(_el$3, "gap", 1);
      _$insertNode(_el$4, _el$6);
      _$setProp(_el$4, "flexDirection", "row");
      _$setProp(_el$4, "justifyContent", "space-between");
      _$setProp(_el$4, "paddingLeft", 1);
      _$insert(_el$4, _$createComponent(Show, {
        get when() {
          return tabList().length > 1;
        },
        get fallback() {
          return (() => {
            var _el$14 = _$createElement("text");
            _$insert(_el$14, () => tabList()[0]?.label ?? "");
            _$effect(_p$ => {
              var _v$5 = theme.text.base,
                _v$6 = TextAttributes.BOLD;
              _v$5 !== _p$.e && (_p$.e = _$setProp(_el$14, "fg", _v$5, _p$.e));
              _v$6 !== _p$.t && (_p$.t = _$setProp(_el$14, "attributes", _v$6, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$14;
          })();
        },
        get children() {
          var _el$5 = _$createElement("box");
          _$setProp(_el$5, "flexDirection", "row");
          _$setProp(_el$5, "gap", 2);
          _$insert(_el$5, _$createComponent(For, {
            get each() {
              return tabList();
            },
            children: t => {
              const isActive = createMemo(() => store.active === t.id);
              return (() => {
                var _el$15 = _$createElement("text");
                _$setProp(_el$15, "onMouseUp", () => setStore("active", t.id));
                _$insert(_el$15, () => t.label);
                _$effect(_p$ => {
                  var _v$7 = isActive() ? theme.text.base : theme.text.muted,
                    _v$8 = isActive() ? TextAttributes.BOLD : undefined;
                  _v$7 !== _p$.e && (_p$.e = _$setProp(_el$15, "fg", _v$7, _p$.e));
                  _v$8 !== _p$.t && (_p$.t = _$setProp(_el$15, "attributes", _v$8, _p$.t));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined
                });
                return _el$15;
              })();
            }
          }));
          return _el$5;
        }
      }), _el$6);
      _$insertNode(_el$6, _$createTextNode(`esc`));
      _$setProp(_el$6, "onMouseUp", close);
      _$insert(_el$3, _$createComponent(SubagentsTab, {
        get sessionID() {
          return props.sessionID;
        }
      }), _el$8);
      _$insert(_el$3, _$createComponent(ShellTab, {
        get sessionID() {
          return props.sessionID;
        }
      }), _el$8);
      _$insert(_el$3, _$createComponent(Show, {
        get when() {
          return props.terminals;
        },
        get children() {
          return _$createComponent(TerminalsTab, {
            get sessionID() {
              return props.sessionID;
            },
            get visibleTerminalID() {
              return props.visibleTerminalID;
            }
          });
        }
      }), _el$8);
      _$setProp(_el$8, "flexDirection", "row");
      _$setProp(_el$8, "gap", 2);
      _$setProp(_el$8, "paddingLeft", 1);
      _$setProp(_el$8, "flexShrink", 0);
      _$insert(_el$8, _$createComponent(For, {
        get each() {
          return footerHints();
        },
        children: hint => (() => {
          var _el$16 = _$createElement("text"),
            _el$17 = _$createElement("span"),
            _el$18 = _$createElement("b"),
            _el$19 = _$createTextNode(` `),
            _el$20 = _$createElement("span");
          _$insertNode(_el$16, _el$17);
          _$insertNode(_el$16, _el$20);
          _$insertNode(_el$17, _el$18);
          _$insertNode(_el$17, _el$19);
          _$insert(_el$18, () => hint.label);
          _$insert(_el$20, () => hint.shortcut);
          _$effect(_p$ => {
            var _v$9 = {
                fg: theme.text.base
              },
              _v$0 = {
                fg: theme.text.muted
              };
            _v$9 !== _p$.e && (_p$.e = _$setProp(_el$17, "style", _v$9, _p$.e));
            _v$0 !== _p$.t && (_p$.t = _$setProp(_el$20, "style", _v$0, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$16;
        })()
      }), null);
      _$insert(_el$8, _$createComponent(Show, {
        get when() {
          return tabList().length > 1;
        },
        get children() {
          var _el$9 = _$createElement("text"),
            _el$0 = _$createElement("span"),
            _el$1 = _$createElement("b"),
            _el$11 = _$createTextNode(` `),
            _el$12 = _$createElement("span");
          _$insertNode(_el$9, _el$0);
          _$insertNode(_el$9, _el$12);
          _$insertNode(_el$0, _el$1);
          _$insertNode(_el$0, _el$11);
          _$insertNode(_el$1, _$createTextNode(`tabs`));
          _$insertNode(_el$12, _$createTextNode(`←/→`));
          _$effect(_p$ => {
            var _v$ = {
                fg: theme.text.base
              },
              _v$2 = {
                fg: theme.text.muted
              };
            _v$ !== _p$.e && (_p$.e = _$setProp(_el$0, "style", _v$, _p$.e));
            _v$2 !== _p$.t && (_p$.t = _$setProp(_el$12, "style", _v$2, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$9;
        }
      }), null);
      _$effect(_p$ => {
        var _v$3 = props.open,
          _v$4 = theme.text.muted;
        _v$3 !== _p$.e && (_p$.e = _$setProp(_el$, "visible", _v$3, _p$.e));
        _v$4 !== _p$.t && (_p$.t = _$setProp(_el$6, "fg", _v$4, _p$.t));
        return _p$;
      }, {
        e: undefined,
        t: undefined
      });
      return _el$;
    }
  });
}