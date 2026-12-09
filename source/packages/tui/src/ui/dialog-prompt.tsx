import { createTextNode as _$createTextNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Keymap } from "../context/keymap";
import { useTheme } from "../context/theme";
import { DialogFooter, DialogHeader, DialogLayout, useDialog } from "./dialog";
import { Show, createEffect, createSignal, onMount } from "solid-js";
import { Spinner } from "../component/spinner";
import { useCursorStyle } from "../config";
import { useRenderer } from "@opentui/solid";
export function DialogPrompt(props) {
  const dialog = useDialog();
  const renderer = useRenderer();
  const theme = useTheme().surface("dialog");
  const cursorStyle = useCursorStyle();
  const [textareaTarget, setTextareaTarget] = createSignal();
  let textarea;
  function confirm() {
    if (props.busy) return;
    props.onConfirm?.(textarea.plainText);
  }
  const handle = {
    setValue(value) {
      textarea.setText(value);
      textarea.gotoLineEnd();
    }
  };
  const extraActions = () => (props.actions ?? []).map(action => ({
    title: action.title,
    command: action.command,
    disabled: props.busy,
    onTrigger: () => action.onTrigger(handle)
  }));
  Keymap.createLayer(() => ({
    mode: "modal",
    target: textareaTarget,
    enabled: textareaTarget() !== undefined && !props.busy,
    // Dialog form semantics must win over the global managed textarea input layer.
    priority: 1,
    commands: [{
      id: "dialog.prompt.submit",
      title: "Submit dialog prompt",
      group: "Dialog",
      run: confirm
    }, ...(props.actions ?? []).map(action => ({
      id: action.command,
      title: action.commandTitle ?? action.title,
      group: "Dialog",
      run: () => action.onTrigger(handle)
    }))]
  }));
  Keymap.createLayer(() => ({
    mode: "modal",
    enabled: props.onCancel !== undefined,
    priority: 1,
    commands: [{
      bind: "escape",
      title: "Back",
      group: "Dialog",
      run: () => {
        if (renderer.getSelection()) {
          renderer.clearSelection();
          return;
        }
        if (!props.busy) props.onCancel?.();
      }
    }]
  }));
  onMount(() => {
    dialog.setSize(props.size ?? "medium");
    setTimeout(() => {
      if (!textarea || textarea.isDestroyed) return;
      if (props.busy) return;
      textarea.focus();
    }, 1);
    textarea.gotoLineEnd();
  });
  createEffect(() => {
    if (!textarea || textarea.isDestroyed) return;
    const traits = props.busy ? {
      suspend: true,
      status: "BUSY"
    } : {};
    textarea.traits = traits;
    if (props.busy) {
      textarea.blur();
      return;
    }
    textarea.focus();
  });
  return _$createComponent(DialogLayout, {
    footerGap: 2,
    get header() {
      return _$createComponent(DialogHeader, {
        get title() {
          return props.title;
        },
        get description() {
          return props.subtitle;
        },
        onClose: () => {
          if (!props.busy) (props.onCancel ?? dialog.clear)();
        }
      });
    },
    get footer() {
      return {
        actions: {
          primary: [...extraActions(), {
            title: "submit",
            command: "dialog.prompt.submit",
            disabled: props.busy,
            onTrigger: confirm
          }]
        }
      };
    },
    get legacyFooter() {
      return _$createComponent(Show, {
        get when() {
          return !props.busy;
        },
        get fallback() {
          return (() => {
            var _el$3 = _$createElement("text");
            _$insertNode(_el$3, _$createTextNode(`processing…`));
            _$effect(_$p => _$setProp(_el$3, "fg", theme.text.muted, _$p));
            return _el$3;
          })();
        },
        get children() {
          return _$createComponent(DialogFooter, {
            get actions() {
              return {
                secondary: [{
                  title: "submit",
                  command: "dialog.prompt.submit",
                  onTrigger: confirm
                }, ...extraActions()]
              };
            }
          });
        }
      });
    },
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("textarea");
      _$insertNode(_el$, _el$2);
      _$setProp(_el$, "gap", 1);
      _$insert(_el$, () => props.description?.(), _el$2);
      _$use(val => {
        textarea = val;
        setTextareaTarget(val);
      }, _el$2);
      _$setProp(_el$2, "height", 1);
      _$setProp(_el$2, "wrapMode", "none");
      _$insert(_el$, _$createComponent(Show, {
        get when() {
          return props.busy;
        },
        get children() {
          return _$createComponent(Spinner, {
            get color() {
              return theme.text.muted;
            },
            get children() {
              return props.busyText ?? "Working…";
            }
          });
        }
      }), null);
      _$effect(_p$ => {
        var _v$ = props.value,
          _v$2 = props.placeholder ?? "Enter text",
          _v$3 = theme.text.muted,
          _v$4 = props.busy ? theme.text.formfield.disabled : theme.text.formfield.base,
          _v$5 = props.busy ? theme.text.formfield.disabled : theme.text.formfield.base,
          _v$6 = props.busy ? theme.background.formfield.disabled : theme.text.base,
          _v$7 = cursorStyle();
        _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "initialValue", _v$, _p$.e));
        _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "placeholder", _v$2, _p$.t));
        _v$3 !== _p$.a && (_p$.a = _$setProp(_el$2, "placeholderColor", _v$3, _p$.a));
        _v$4 !== _p$.o && (_p$.o = _$setProp(_el$2, "textColor", _v$4, _p$.o));
        _v$5 !== _p$.i && (_p$.i = _$setProp(_el$2, "focusedTextColor", _v$5, _p$.i));
        _v$6 !== _p$.n && (_p$.n = _$setProp(_el$2, "cursorColor", _v$6, _p$.n));
        _v$7 !== _p$.s && (_p$.s = _$setProp(_el$2, "cursorStyle", _v$7, _p$.s));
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
      return _el$;
    }
  });
}