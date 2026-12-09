import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
/** @jsxImportSource @opentui/solid */
import { useTerminalDimensions } from "@opentui/solid";
import { createResource, createSignal, Match, onCleanup, Show, Switch } from "solid-js";
import { DialogImagePreview } from "../../component/dialog-image-preview";
import { useTheme } from "../../context/theme";
import { useDialog } from "../../ui/dialog";
export function isDiffImageFile(file) {
  return /\.(png|jpe?g|webp|gif)$/i.test(file);
}
export function DiffViewerImage(props) {
  const theme = useTheme();
  const dialog = useDialog();
  const dimensions = useTerminalDimensions();
  const height = () => Math.max(3, Math.min(8, Math.floor(dimensions().height / 4)));
  const [image] = createResource(() => {
    const controller = new AbortController();
    onCleanup(() => controller.abort());
    return {
      file: props.file,
      signal: controller.signal
    };
  }, input => props.load(input.file, input.signal));
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("text"),
      _el$3 = _$createElement("box");
    _$insertNode(_el$, _el$2);
    _$insertNode(_el$, _el$3);
    _$setProp(_el$, "width", "100%");
    _$setProp(_el$, "flexShrink", 0);
    _$setProp(_el$, "gap", 1);
    _$setProp(_el$, "paddingLeft", 1);
    _$setProp(_el$, "paddingRight", 1);
    _$setProp(_el$, "paddingBottom", 1);
    _$insert(_el$2, () => props.label ?? "Working tree preview");
    _$setProp(_el$3, "flexShrink", 0);
    _$setProp(_el$3, "gap", 1);
    _$insert(_el$3, _$createComponent(Switch, {
      get children() {
        return [_$createComponent(Match, {
          get when() {
            return image.error;
          },
          get children() {
            var _el$4 = _$createElement("text");
            _$insertNode(_el$4, _$createTextNode(`Could not load image`));
            _$effect(_$p => _$setProp(_el$4, "fg", theme.text.feedback.error.base, _$p));
            return _el$4;
          }
        }), _$createComponent(Match, {
          get when() {
            return image.loading;
          },
          get children() {
            var _el$6 = _$createElement("text");
            _$insertNode(_el$6, _$createTextNode(`Loading image…`));
            _$effect(_$p => _$setProp(_el$6, "fg", theme.text.muted, _$p));
            return _el$6;
          }
        }), _$createComponent(Match, {
          get when() {
            return _$memo(() => !!!image.error)() && image();
          },
          keyed: true,
          children: bytes => {
            const [failed, setFailed] = createSignal(false);
            const [size, setSize] = createSignal();
            const open = event => {
              if (event.button !== 0 || !size() || failed()) return;
              event.stopPropagation();
              dialog.replace(() => _$createComponent(DialogImagePreview, {
                get images() {
                  return [{
                    uri: `data:application/octet-stream;base64,${Buffer.from(bytes).toString("base64")}`,
                    mention: {
                      text: props.file
                    }
                  }];
                },
                initial: 0
              }));
            };
            return _$createComponent(Show, {
              get when() {
                return !failed();
              },
              get fallback() {
                return (() => {
                  var _el$0 = _$createElement("text");
                  _$insertNode(_el$0, _$createTextNode(`Could not decode image`));
                  _$effect(_$p => _$setProp(_el$0, "fg", theme.text.feedback.error.base, _$p));
                  return _el$0;
                })();
              },
              get children() {
                return [(() => {
                  var _el$8 = _$createElement("box"),
                    _el$9 = _$createElement("image");
                  _$insertNode(_el$8, _el$9);
                  _$setProp(_el$8, "width", "100%");
                  _$setProp(_el$8, "onMouseUp", open);
                  _$setProp(_el$9, "source", bytes);
                  _$setProp(_el$9, "fit", "fit");
                  _$setProp(_el$9, "protocol", "auto");
                  _$setProp(_el$9, "width", "100%");
                  _$setProp(_el$9, "height", "100%");
                  _$setProp(_el$9, "onLoad", loaded => setSize(`${loaded.width} x ${loaded.height}`));
                  _$setProp(_el$9, "onError", () => setFailed(true));
                  _$effect(_p$ => {
                    var _v$3 = height(),
                      _v$4 = `diff-image-${props.file}`;
                    _v$3 !== _p$.e && (_p$.e = _$setProp(_el$8, "height", _v$3, _p$.e));
                    _v$4 !== _p$.t && (_p$.t = _$setProp(_el$9, "id", _v$4, _p$.t));
                    return _p$;
                  }, {
                    e: undefined,
                    t: undefined
                  });
                  return _el$8;
                })(), _$createComponent(Show, {
                  get when() {
                    return size();
                  },
                  children: value => (() => {
                    var _el$10 = _$createElement("box"),
                      _el$11 = _$createElement("text"),
                      _el$12 = _$createElement("text");
                    _$insertNode(_el$10, _el$11);
                    _$insertNode(_el$10, _el$12);
                    _$setProp(_el$10, "flexDirection", "row");
                    _$setProp(_el$10, "justifyContent", "space-between");
                    _$insert(_el$11, value);
                    _$insertNode(_el$12, _$createTextNode(`Click to enlarge`));
                    _$setProp(_el$12, "onMouseUp", open);
                    _$effect(_p$ => {
                      var _v$5 = theme.text.muted,
                        _v$6 = theme.text.action.secondary.base;
                      _v$5 !== _p$.e && (_p$.e = _$setProp(_el$11, "fg", _v$5, _p$.e));
                      _v$6 !== _p$.t && (_p$.t = _$setProp(_el$12, "fg", _v$6, _p$.t));
                      return _p$;
                    }, {
                      e: undefined,
                      t: undefined
                    });
                    return _el$10;
                  })()
                })];
              }
            });
          }
        })];
      }
    }));
    _$effect(_p$ => {
      var _v$ = theme.text.muted,
        _v$2 = height() + 2;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "fg", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$3, "height", _v$2, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$;
  })();
}