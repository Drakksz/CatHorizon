import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createSignal, Show } from "solid-js";
import { useNewDesigns } from "../config";
import { useClipboard } from "../context/clipboard";
import { Keymap } from "../context/keymap";
import { useTheme } from "../context/theme";
import { DialogHeader, DialogLayout, useDialog } from "./dialog";
import { useToast } from "./toast";
export function DialogExportResult(props) {
  const dialog = useDialog();
  const theme = useTheme().surface("dialog");
  const clipboard = useClipboard();
  const toast = useToast();
  const newDesigns = useNewDesigns();
  const [copied, setCopied] = createSignal(false);
  const close = () => {
    props.onClose?.();
    dialog.clear();
  };
  const copy = () => {
    void clipboard.write(props.path).then(() => setCopied(true)).catch(toast.error);
  };
  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [{
      bind: "return",
      title: "Close export result",
      group: "Dialog",
      run: close
    }]
  }));
  Keymap.createLayer(() => ({
    mode: "modal",
    enabled: newDesigns(),
    commands: [{
      bind: "c",
      title: "Copy export path",
      group: "Dialog",
      run: copy
    }]
  }));
  return _$createComponent(DialogLayout, {
    footerGap: 2,
    get header() {
      return _$createComponent(DialogHeader, {
        title: "Session exported",
        onClose: close
      });
    },
    get footer() {
      return {
        actions: {
          primary: [copied() ? {
            title: "copied",
            key: "✓",
            color: theme.text.feedback.success.base,
            onTrigger: copy
          } : {
            title: "copy path",
            key: "c",
            onTrigger: copy
          }]
        }
      };
    },
    get legacyFooter() {
      return (() => {
        var _el$4 = _$createElement("box"),
          _el$5 = _$createElement("box"),
          _el$6 = _$createElement("text");
        _$insertNode(_el$4, _el$5);
        _$setProp(_el$4, "flexDirection", "row");
        _$setProp(_el$4, "justifyContent", "flex-end");
        _$setProp(_el$4, "gap", 1);
        _$insertNode(_el$5, _el$6);
        _$setProp(_el$5, "paddingLeft", 3);
        _$setProp(_el$5, "paddingRight", 3);
        _$setProp(_el$5, "onMouseUp", close);
        _$insertNode(_el$6, _$createTextNode(`Close`));
        _$effect(_p$ => {
          var _v$3 = theme.background.action.primary.focused,
            _v$4 = theme.text.action.primary.focused;
          _v$3 !== _p$.e && (_p$.e = _$setProp(_el$5, "backgroundColor", _v$3, _p$.e));
          _v$4 !== _p$.t && (_p$.t = _$setProp(_el$6, "fg", _v$4, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$4;
      })();
    },
    get children() {
      return _$createComponent(Show, {
        get when() {
          return newDesigns();
        },
        get fallback() {
          return (() => {
            var _el$8 = _$createElement("text");
            _$insert(_el$8, () => props.path);
            _$effect(_$p => _$setProp(_el$8, "fg", theme.text.base, _$p));
            return _el$8;
          })();
        },
        get children() {
          var _el$ = _$createElement("text"),
            _el$2 = _$createTextNode(`Saved to `),
            _el$3 = _$createElement("span");
          _$insertNode(_el$, _el$2);
          _$insertNode(_el$, _el$3);
          _$insert(_el$3, () => props.path);
          _$effect(_p$ => {
            var _v$ = theme.text.base,
              _v$2 = {
                fg: theme.text.muted,
                underline: true
              };
            _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "fg", _v$, _p$.e));
            _v$2 !== _p$.t && (_p$.t = _$setProp(_el$3, "style", _v$2, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$;
        }
      });
    }
  });
}
DialogExportResult.show = (dialog, path) => new Promise(resolve => {
  dialog.replace(() => _$createComponent(DialogExportResult, {
    path: path,
    onClose: resolve
  }), resolve);
});