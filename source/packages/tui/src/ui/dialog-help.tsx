import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Keymap } from "../context/keymap";
import { useTheme } from "../context/theme";
import { DialogHeader, DialogLayout, useDialog } from "./dialog";
export function DialogHelp() {
  const dialog = useDialog();
  const theme = useTheme().surface("dialog");
  const shortcuts = Keymap.useShortcuts();
  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [{
      bind: "return",
      title: "Close help",
      group: "Dialog",
      run: () => dialog.clear()
    }, {
      bind: "escape",
      title: "Close help",
      group: "Dialog",
      run: () => dialog.clear()
    }]
  }));
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        title: "Help",
        closeLabel: "esc/enter"
      });
    },
    footer: {
      actions: {
        primary: [{
          title: "ok",
          key: "enter",
          onTrigger: () => dialog.clear()
        }]
      }
    },
    get legacyFooter() {
      return (() => {
        var _el$4 = _$createElement("box"),
          _el$5 = _$createElement("box"),
          _el$6 = _$createElement("text");
        _$insertNode(_el$4, _el$5);
        _$setProp(_el$4, "flexDirection", "row");
        _$setProp(_el$4, "justifyContent", "flex-end");
        _$insertNode(_el$5, _el$6);
        _$setProp(_el$5, "paddingLeft", 3);
        _$setProp(_el$5, "paddingRight", 3);
        _$setProp(_el$5, "onMouseUp", () => dialog.clear());
        _$insertNode(_el$6, _$createTextNode(`ok`));
        _$effect(_p$ => {
          var _v$ = theme.background.action.primary.focused,
            _v$2 = theme.text.action.primary.focused;
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$5, "backgroundColor", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$6, "fg", _v$2, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$4;
      })();
    },
    get children() {
      var _el$ = _$createElement("text"),
        _el$2 = _$createTextNode(`Press `),
        _el$3 = _$createTextNode(` to see all available actions and commands in any context.`);
      _$insertNode(_el$, _el$2);
      _$insertNode(_el$, _el$3);
      _$insert(_el$, () => shortcuts.get("command.palette.show"), _el$3);
      _$effect(_$p => _$setProp(_el$, "fg", theme.text.muted, _$p));
      return _el$;
    }
  });
}