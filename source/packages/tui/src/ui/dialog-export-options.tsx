import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { Keymap } from "../context/keymap";
import { useNewDesigns } from "../config";
import { useTheme } from "../context/theme";
import { DialogHeader, DialogLayout } from "./dialog";
import { DialogSelect, DialogSelectChoice } from "./dialog-select";
import { createStore } from "solid-js/store";
import { createMemo, createSignal, For, Show } from "solid-js";
export function DialogExportOptions(props) {
  const newDesigns = useNewDesigns();
  return _$createComponent(Show, {
    get when() {
      return newDesigns();
    },
    get fallback() {
      return _$createComponent(LegacyDialogExportOptions, props);
    },
    get children() {
      return _$createComponent(DialogExportOptionsList, props);
    }
  });
}
/** Export options as a list of values, under the "new-designs" experiment: ↑/↓ moves, ←/→ or space changes. */
function DialogExportOptionsList(props) {
  const [store, setStore] = createStore({
    format: "markdown",
    thinking: props.defaultThinking,
    tools: true,
    sanitize: false
  });
  const [selected, setSelected] = createSignal("format");
  const confirm = action => props.onConfirm?.({
    action,
    format: store.format,
    thinking: store.thinking,
    tools: store.tools,
    sanitize: store.sanitize
  });
  const change = row => {
    if (row === "format") return setStore("format", store.format === "markdown" ? "json" : "markdown");
    setStore(row, !store[row]);
  };
  const include = value => value ? "include" : "exclude";
  const options = createMemo(() => [{
    title: "Format",
    value: "format",
    onSelect: () => change("format"),
    footerOverhang: 2,
    footer: _$createComponent(DialogSelectChoice, {
      get value() {
        return store.format;
      },
      get active() {
        return selected() === "format";
      }
    })
  }, ...(store.format === "markdown" ? [{
    title: "Thinking",
    value: "thinking",
    onSelect: () => change("thinking"),
    category: "Options",
    footerOverhang: 2,
    footer: _$createComponent(DialogSelectChoice, {
      get value() {
        return include(store.thinking);
      },
      get active() {
        return selected() === "thinking";
      }
    })
  }, {
    title: "Tools",
    value: "tools",
    onSelect: () => change("tools"),
    category: "Options",
    footerOverhang: 2,
    footer: _$createComponent(DialogSelectChoice, {
      get value() {
        return include(store.tools);
      },
      get active() {
        return selected() === "tools";
      }
    })
  }] : [{
    title: "Sanitize",
    value: "sanitize",
    onSelect: () => change("sanitize"),
    category: "Options",
    footerOverhang: 2,
    footer: _$createComponent(DialogSelectChoice, {
      get value() {
        return store.sanitize ? "on" : "off";
      },
      get active() {
        return selected() === "sanitize";
      }
    })
  }])]);
  return _$createComponent(DialogSelect, {
    title: "Export session",
    renderFilter: false,
    footerGap: 2,
    get options() {
      return options();
    },
    onMove: option => setSelected(option.value),
    actions: [{
      command: "dialog.export.copy",
      title: "copy",
      bind: "c",
      selection: "none",
      group: "primary",
      onTrigger: () => confirm("copy")
    }],
    footerHints: [{
      title: "save to file",
      label: "enter",
      group: "primary"
    }],
    bindings: [{
      bind: "left",
      title: "Previous value",
      group: "Dialog",
      run: () => change(selected())
    }, {
      bind: "right",
      title: "Next value",
      group: "Dialog",
      run: () => change(selected())
    }, {
      bind: "space",
      title: "Change export option",
      group: "Dialog",
      run: () => change(selected())
    }, {
      bind: "return",
      title: "Save to file",
      group: "Dialog",
      run: () => confirm("export")
    }]
  });
}
function LegacyDialogExportOptions(props) {
  const theme = useTheme().surface("dialog");
  // Same field styling as the question form: only the focused row is highlighted, and the
  // mark alone shows what's checked.
  const markColor = (active, checked) => active ? theme.text.formfield.focused : checked ? theme.text.formfield.selected : theme.text.muted;
  const labelColor = active => active ? theme.text.formfield.focused : theme.text.formfield.base;
  const [store, setStore] = createStore({
    format: "markdown",
    thinking: props.defaultThinking,
    tools: true,
    sanitize: false,
    active: "markdown"
  });
  const confirm = action => props.onConfirm?.({
    action,
    format: store.format,
    thinking: store.thinking,
    tools: store.tools,
    sanitize: store.sanitize
  });
  const activate = () => {
    if (store.active === "markdown" || store.active === "json") {
      setStore("format", store.active);
      return;
    }
    if (store.active === "thinking") setStore("thinking", !store.thinking);
    if (store.active === "tools") setStore("tools", !store.tools);
    if (store.active === "sanitize") setStore("sanitize", !store.sanitize);
    if (store.active === "copy" || store.active === "export") confirm(store.active);
  };
  const move = offset => {
    const options = store.format === "markdown" ? ["markdown", "json", "thinking", "tools"] : ["markdown", "json", "sanitize"];
    const order = [...options, "copy", "export"];
    setStore("active", order[(order.indexOf(store.active) + offset + order.length) % order.length]);
  };
  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [{
      bind: "tab",
      title: "Next export option",
      group: "Dialog",
      run: () => move(1)
    }, {
      bind: "shift+tab",
      title: "Previous export option",
      group: "Dialog",
      run: () => move(-1)
    }, {
      bind: "return",
      title: "Select export option",
      group: "Dialog",
      run: activate
    }]
  }));
  const selectFormat = format => {
    setStore("format", format);
    setStore("active", format);
  };
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        title: "Export session"
      });
    },
    get legacyFooter() {
      return (() => {
        var _el$16 = _$createElement("box"),
          _el$17 = _$createElement("box"),
          _el$18 = _$createElement("text"),
          _el$20 = _$createElement("box"),
          _el$21 = _$createElement("text");
        _$insertNode(_el$16, _el$17);
        _$insertNode(_el$16, _el$20);
        _$setProp(_el$16, "flexDirection", "row");
        _$setProp(_el$16, "justifyContent", "flex-end");
        _$setProp(_el$16, "gap", 1);
        _$insertNode(_el$17, _el$18);
        _$setProp(_el$17, "paddingLeft", 4);
        _$setProp(_el$17, "paddingRight", 4);
        _$setProp(_el$17, "onMouseUp", () => confirm("copy"));
        _$insertNode(_el$18, _$createTextNode(`Copy`));
        _$insertNode(_el$20, _el$21);
        _$setProp(_el$20, "paddingLeft", 4);
        _$setProp(_el$20, "paddingRight", 4);
        _$setProp(_el$20, "onMouseUp", () => confirm("export"));
        _$insertNode(_el$21, _$createTextNode(`Export`));
        _$effect(_p$ => {
          var _v$7 = store.active === "copy" ? theme.background.action.primary.focused : theme.background.action.primary.base,
            _v$8 = store.active === "copy" ? theme.text.action.primary.focused : theme.text.action.primary.base,
            _v$9 = store.active === "export" ? theme.background.action.primary.focused : theme.background.action.primary.base,
            _v$0 = store.active === "export" ? theme.text.action.primary.focused : theme.text.action.primary.base;
          _v$7 !== _p$.e && (_p$.e = _$setProp(_el$17, "backgroundColor", _v$7, _p$.e));
          _v$8 !== _p$.t && (_p$.t = _$setProp(_el$18, "fg", _v$8, _p$.t));
          _v$9 !== _p$.a && (_p$.a = _$setProp(_el$20, "backgroundColor", _v$9, _p$.a));
          _v$0 !== _p$.o && (_p$.o = _$setProp(_el$21, "fg", _v$0, _p$.o));
          return _p$;
        }, {
          e: undefined,
          t: undefined,
          a: undefined,
          o: undefined
        });
        return _el$16;
      })();
    },
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("box"),
        _el$3 = _$createElement("text"),
        _el$5 = _$createElement("box");
      _$insertNode(_el$, _el$2);
      _$setProp(_el$, "gap", 1);
      _$insertNode(_el$2, _el$3);
      _$insertNode(_el$2, _el$5);
      _$setProp(_el$2, "flexDirection", "row");
      _$setProp(_el$2, "gap", 1);
      _$insertNode(_el$3, _$createTextNode(`Export as:`));
      _$setProp(_el$5, "flexDirection", "row");
      _$setProp(_el$5, "gap", 1);
      _$insert(_el$5, _$createComponent(For, {
        each: ["markdown", "json"],
        children: format => (() => {
          var _el$23 = _$createElement("box"),
            _el$24 = _$createElement("text"),
            _el$25 = _$createElement("text");
          _$insertNode(_el$23, _el$24);
          _$insertNode(_el$23, _el$25);
          _$setProp(_el$23, "flexDirection", "row");
          _$setProp(_el$23, "gap", 1);
          _$setProp(_el$23, "paddingLeft", 1);
          _$setProp(_el$23, "paddingRight", 1);
          _$setProp(_el$23, "onMouseUp", () => selectFormat(format));
          _$insert(_el$24, () => store.format === format ? "◉" : "○");
          _$insert(_el$25, format === "markdown" ? "Markdown" : "JSON");
          _$effect(_p$ => {
            var _v$1 = markColor(store.active === format, store.format === format),
              _v$10 = labelColor(store.active === format);
            _v$1 !== _p$.e && (_p$.e = _$setProp(_el$24, "fg", _v$1, _p$.e));
            _v$10 !== _p$.t && (_p$.t = _$setProp(_el$25, "fg", _v$10, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$23;
        })()
      }));
      _$insert(_el$, _$createComponent(Show, {
        get when() {
          return store.format === "markdown";
        },
        get children() {
          return [(() => {
            var _el$6 = _$createElement("box"),
              _el$7 = _$createElement("text"),
              _el$8 = _$createElement("text");
            _$insertNode(_el$6, _el$7);
            _$insertNode(_el$6, _el$8);
            _$setProp(_el$6, "flexDirection", "row");
            _$setProp(_el$6, "gap", 1);
            _$setProp(_el$6, "onMouseUp", () => {
              setStore("active", "thinking");
              setStore("thinking", !store.thinking);
            });
            _$insert(_el$7, () => store.thinking ? "[x]" : "[ ]");
            _$insertNode(_el$8, _$createTextNode(`Include thinking`));
            _$effect(_p$ => {
              var _v$ = markColor(store.active === "thinking", store.thinking),
                _v$2 = labelColor(store.active === "thinking");
              _v$ !== _p$.e && (_p$.e = _$setProp(_el$7, "fg", _v$, _p$.e));
              _v$2 !== _p$.t && (_p$.t = _$setProp(_el$8, "fg", _v$2, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$6;
          })(), (() => {
            var _el$0 = _$createElement("box"),
              _el$1 = _$createElement("text"),
              _el$10 = _$createElement("text");
            _$insertNode(_el$0, _el$1);
            _$insertNode(_el$0, _el$10);
            _$setProp(_el$0, "flexDirection", "row");
            _$setProp(_el$0, "gap", 1);
            _$setProp(_el$0, "onMouseUp", () => {
              setStore("active", "tools");
              setStore("tools", !store.tools);
            });
            _$insert(_el$1, () => store.tools ? "[x]" : "[ ]");
            _$insertNode(_el$10, _$createTextNode(`Include tools`));
            _$effect(_p$ => {
              var _v$3 = markColor(store.active === "tools", store.tools),
                _v$4 = labelColor(store.active === "tools");
              _v$3 !== _p$.e && (_p$.e = _$setProp(_el$1, "fg", _v$3, _p$.e));
              _v$4 !== _p$.t && (_p$.t = _$setProp(_el$10, "fg", _v$4, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$0;
          })()];
        }
      }), null);
      _$insert(_el$, _$createComponent(Show, {
        get when() {
          return store.format === "json";
        },
        get children() {
          var _el$12 = _$createElement("box"),
            _el$13 = _$createElement("text"),
            _el$14 = _$createElement("text");
          _$insertNode(_el$12, _el$13);
          _$insertNode(_el$12, _el$14);
          _$setProp(_el$12, "flexDirection", "row");
          _$setProp(_el$12, "gap", 1);
          _$setProp(_el$12, "onMouseUp", () => {
            setStore("active", "sanitize");
            setStore("sanitize", !store.sanitize);
          });
          _$insert(_el$13, () => store.sanitize ? "[x]" : "[ ]");
          _$insertNode(_el$14, _$createTextNode(`Sanitize sensitive data`));
          _$effect(_p$ => {
            var _v$5 = markColor(store.active === "sanitize", store.sanitize),
              _v$6 = labelColor(store.active === "sanitize");
            _v$5 !== _p$.e && (_p$.e = _$setProp(_el$13, "fg", _v$5, _p$.e));
            _v$6 !== _p$.t && (_p$.t = _$setProp(_el$14, "fg", _v$6, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$12;
        }
      }), null);
      _$effect(_$p => _$setProp(_el$3, "fg", theme.text.base, _$p));
      return _el$;
    }
  });
}
DialogExportOptions.show = (dialog, defaultThinking) => {
  return new Promise(resolve => {
    dialog.replace(() => _$createComponent(DialogExportOptions, {
      defaultThinking: defaultThinking,
      onConfirm: options => resolve(options),
      onCancel: () => resolve(null)
    }), () => resolve(null));
  });
};