import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { useTerminalDimensions } from "@opentui/solid";
import { createMemo, createSignal } from "solid-js";
import { Keymap } from "../context/keymap";
import { useTheme } from "../context/theme";
import { DialogHeader, DialogLayout, useDialog } from "../ui/dialog";
import { createMediaSource } from "./media-source";
export function DialogImagePreview(props) {
  const dialog = useDialog();
  const dimensions = useTerminalDimensions();
  const theme = useTheme().surface("dialog");
  const [index, setIndex] = createSignal(Math.max(0, Math.min(props.images.length - 1, props.initial)));
  const current = createMemo(() => props.images[index()]);
  const media = createMediaSource(() => current().uri);
  const imageHeight = createMemo(() => Math.max(3, dimensions().height - 8));
  dialog.setSize("xlarge");
  dialog.setCentered(true);
  function move(direction) {
    if (props.images.length < 2) return;
    setIndex(value => (value + direction + props.images.length) % props.images.length);
  }
  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [{
      bind: "left",
      title: "Previous image",
      group: "Dialog",
      run: () => move(-1)
    }, {
      bind: "right",
      title: "Next image",
      group: "Dialog",
      run: () => move(1)
    }]
  }));
  return _$createComponent(DialogLayout, {
    id: "prompt-image-viewer",
    get header() {
      return _$createComponent(DialogHeader, {
        get title() {
          return `Image ${index() + 1} of ${props.images.length}`;
        }
      });
    },
    get footer() {
      return {
        actions: {
          primary: props.images.length > 1 ? [{
            title: "previous",
            key: "←",
            onTrigger: () => move(-1)
          }, {
            title: "next",
            key: "→",
            onTrigger: () => move(1)
          }] : []
        },
        get children() {
          return (() => {
            var _el$2 = _$createElement("text");
            _$setProp(_el$2, "wrapMode", "none");
            _$setProp(_el$2, "truncate", true);
            _$insert(_el$2, (() => {
              var _c$ = _$memo(() => !!media.failed());
              return () => _c$() ? "No preview" : current().mention?.text ?? `Image ${index() + 1}`;
            })());
            _$effect(_$p => _$setProp(_el$2, "fg", media.failed() ? theme.text.feedback.error.base : theme.text.muted, _$p));
            return _el$2;
          })();
        }
      };
    },
    get legacyFooter() {
      return (() => {
        var _el$3 = _$createElement("box"),
          _el$4 = _$createElement("text"),
          _el$5 = _$createElement("text"),
          _el$6 = _$createElement("text");
        _$insertNode(_el$3, _el$4);
        _$insertNode(_el$3, _el$5);
        _$insertNode(_el$3, _el$6);
        _$setProp(_el$3, "flexDirection", "row");
        _$setProp(_el$3, "justifyContent", "space-between");
        _$setProp(_el$4, "onMouseUp", () => move(-1));
        _$insert(_el$4, () => props.images.length > 1 ? "← previous" : "");
        _$setProp(_el$5, "wrapMode", "none");
        _$setProp(_el$5, "truncate", true);
        _$insert(_el$5, (() => {
          var _c$2 = _$memo(() => !!media.failed());
          return () => _c$2() ? "No preview" : current().mention?.text ?? `Image ${index() + 1}`;
        })());
        _$setProp(_el$6, "onMouseUp", () => move(1));
        _$insert(_el$6, () => props.images.length > 1 ? "next →" : "");
        _$effect(_p$ => {
          var _v$4 = theme.text.muted,
            _v$5 = media.failed() ? theme.text.feedback.error.base : theme.text.muted,
            _v$6 = theme.text.muted;
          _v$4 !== _p$.e && (_p$.e = _$setProp(_el$4, "fg", _v$4, _p$.e));
          _v$5 !== _p$.t && (_p$.t = _$setProp(_el$5, "fg", _v$5, _p$.t));
          _v$6 !== _p$.a && (_p$.a = _$setProp(_el$6, "fg", _v$6, _p$.a));
          return _p$;
        }, {
          e: undefined,
          t: undefined,
          a: undefined
        });
        return _el$3;
      })();
    },
    get children() {
      var _el$ = _$createElement("image");
      _$setProp(_el$, "id", "prompt-image-viewer-image");
      _$setProp(_el$, "fit", "fit");
      _$setProp(_el$, "protocol", "auto");
      _$setProp(_el$, "width", "100%");
      _$effect(_p$ => {
        var _v$ = media.source(),
          _v$2 = imageHeight(),
          _v$3 = media.onError;
        _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "source", _v$, _p$.e));
        _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "height", _v$2, _p$.t));
        _v$3 !== _p$.a && (_p$.a = _$setProp(_el$, "onError", _v$3, _p$.a));
        return _p$;
      }, {
        e: undefined,
        t: undefined,
        a: undefined
      });
      return _el$;
    }
  });
}