import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { createMemo, createSignal, For } from "solid-js";
import { Keymap } from "../context/keymap";
import { useTheme } from "../context/theme";
import { DialogHeader, DialogLayout, useDialog } from "../ui/dialog";
import { useRoute } from "../context/route";
import { useLocal } from "../context/local";
import { useClipboard } from "../context/clipboard";
import { useToast } from "../ui/toast";
import { describeOS, describeTerminal } from "../util/system";
import { useTuiApp } from "../context/runtime";
import { useNewDesigns } from "../config";
export function DialogDebug() {
  const theme = useTheme();
  const dialog = useDialog();
  const route = useRoute();
  const local = useLocal();
  const clipboard = useClipboard();
  const toast = useToast();
  const app = useTuiApp();
  const newDesigns = useNewDesigns();
  const [copied, setCopied] = createSignal(false);
  dialog.setSize("large");
  const entries = createMemo(() => {
    const model = local.model.current();
    return [{
      label: "Version",
      value: `${app.version} (${app.channel})`
    }, {
      label: "Date",
      value: new Date().toISOString()
    }, {
      label: "OS",
      value: describeOS()
    }, {
      label: "Terminal",
      value: describeTerminal()
    }, {
      label: "Session ID",
      value: route.data.type === "session" ? route.data.sessionID : "n/a"
    }, {
      label: "Model",
      value: model ? `${model.providerID}/${model.modelID}` : "n/a"
    }];
  });
  const copy = () => {
    const text = entries().map(entry => `${entry.label}: ${entry.value}`).join("\n");
    void clipboard.write(text).then(() => {
      setCopied(true);
      toast.show({
        message: "Debug info copied to clipboard",
        variant: "info"
      });
    }).catch(toast.error);
  };
  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [{
      bind: newDesigns() ? "c" : "return",
      title: "Copy debug info",
      group: "Dialog",
      run: copy
    }]
  }));
  const copyAction = () => ({
    title: copied() ? "✓ copied" : "copy",
    key: newDesigns() ? "c" : "enter",
    color: copied() ? theme.text.feedback.success.base : undefined,
    onTrigger: copy
  });
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        title: "Debug",
        description: "Share this when reporting an issue"
      });
    },
    get footer() {
      return {
        actions: {
          primary: [copyAction()]
        },
        get children() {
          if (newDesigns()) return undefined;
          return (() => {
            var _el$ = _$createElement("text");
            _$insertNode(_el$, _$createTextNode(`Share this when reporting an issue.`));
            _$effect(_$p => _$setProp(_el$, "fg", theme.text.muted, _$p));
            return _el$;
          })();
        }
      };
    },
    get children() {
      return _$createComponent(For, {
        get each() {
          return entries();
        },
        children: entry => (() => {
          var _el$3 = _$createElement("box"),
            _el$4 = _$createElement("text"),
            _el$5 = _$createElement("text");
          _$insertNode(_el$3, _el$4);
          _$insertNode(_el$3, _el$5);
          _$setProp(_el$3, "flexDirection", "row");
          _$setProp(_el$3, "gap", 1);
          _$setProp(_el$4, "flexShrink", 0);
          _$insert(_el$4, () => entry.label.padEnd(10));
          _$setProp(_el$5, "wrapMode", "word");
          _$insert(_el$5, () => entry.value);
          _$effect(_p$ => {
            var _v$ = theme.text.muted,
              _v$2 = theme.text.base;
            _v$ !== _p$.e && (_p$.e = _$setProp(_el$4, "fg", _v$, _p$.e));
            _v$2 !== _p$.t && (_p$.t = _$setProp(_el$5, "fg", _v$2, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$3;
        })()
      });
    }
  });
}