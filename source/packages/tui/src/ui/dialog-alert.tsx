import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Keymap } from "../context/keymap";
import { useTheme } from "../context/theme";
import { DialogHeader, DialogLayout, useDialog } from "./dialog";
export function DialogAlert(props) {
  const dialog = useDialog();
  const theme = useTheme().surface("dialog");
  const confirm = () => {
    props.onConfirm?.();
    dialog.clear();
  };
  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [{
      bind: "return",
      title: "Confirm alert",
      group: "Dialog",
      run: confirm
    }]
  }));
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        get title() {
          return props.title;
        }
      });
    },
    footer: {
      actions: {
        primary: [{
          title: "ok",
          key: "enter",
          onTrigger: confirm
        }]
      }
    },
    get legacyFooter() {
      return (() => {
        var _el$2 = _$createElement("box"),
          _el$3 = _$createElement("box"),
          _el$4 = _$createElement("text");
        _$insertNode(_el$2, _el$3);
        _$setProp(_el$2, "flexDirection", "row");
        _$setProp(_el$2, "justifyContent", "flex-end");
        _$insertNode(_el$3, _el$4);
        _$setProp(_el$3, "paddingLeft", 3);
        _$setProp(_el$3, "paddingRight", 3);
        _$setProp(_el$3, "onMouseUp", confirm);
        _$insertNode(_el$4, _$createTextNode(`ok`));
        _$effect(_p$ => {
          var _v$ = theme.background.action.primary.focused,
            _v$2 = theme.text.action.primary.focused;
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$3, "backgroundColor", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$4, "fg", _v$2, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$2;
      })();
    },
    get children() {
      var _el$ = _$createElement("text");
      _$insert(_el$, () => props.message);
      _$effect(_$p => _$setProp(_el$, "fg", theme.text.muted, _$p));
      return _el$;
    }
  });
}