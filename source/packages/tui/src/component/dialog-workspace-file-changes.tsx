import { mergeProps as _$mergeProps } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { useKeyboard, useTerminalDimensions } from "@opentui/solid";
import { createMemo, For } from "solid-js";
import { createStore } from "solid-js/store";
import { FilePath } from "../ui/file-path";
import { useTheme } from "../context/theme";
import { useConfig, useNewDesigns } from "../config";
import { DIALOG_INSET, DialogBleed, dialogWidth, DialogHeader, DialogLayout, useDialog } from "../ui/dialog";
import { getScrollAcceleration } from "../util/scroll";
const options = ["no", "yes"];
export function statusLabel(status) {
  if (status === "added") return "A";
  if (status === "deleted") return "D";
  return "M";
}
function changeCountWidth(file) {
  // The "plus 2" is for spaces
  return `${file.additions ? `+${file.additions}` : ""}${file.deletions ? ` -${file.deletions}` : ""}`.length + 2;
}
export function DialogWorkspaceFileChanges(props) {
  const dialog = useDialog();
  const theme = useTheme().surface("dialog");
  const overlayTheme = useTheme();
  const config = useConfig().data;
  const dimensions = useTerminalDimensions();
  const scrollAcceleration = createMemo(() => getScrollAcceleration(config));
  const newDesigns = useNewDesigns();
  const [store, setStore] = createStore({
    active: "yes"
  });
  const height = createMemo(() => Math.min(props.files.length, 8));
  const fileNameWidth = createMemo(() => Math.max(2, Math.min(dialogWidth("medium"), dimensions().width - 2) - DIALOG_INSET * 2 - 2 - Math.max(7, ...props.files.map(changeCountWidth))));
  function choose(choice) {
    props.onSelect(choice);
    dialog.clear();
  }
  const confirmAction = () => props.confirm ?? {
    title: "confirm",
    key: "enter"
  };
  useKeyboard(evt => {
    // Escape needs no handling here: the dialog closes on escape, which resolves as a cancel.
    if (newDesigns()) {
      if (evt.name !== (confirmAction().key === "enter" ? "return" : confirmAction().key)) return;
      evt.preventDefault();
      evt.stopPropagation();
      choose("yes");
      return;
    }
    if (evt.name === "return") {
      evt.preventDefault();
      evt.stopPropagation();
      choose(store.active);
      return;
    }
    if (evt.name === "left") {
      evt.preventDefault();
      evt.stopPropagation();
      const index = options.indexOf(store.active);
      setStore("active", options[Math.max(index - 1, 0)]);
      return;
    }
    if (evt.name === "right") {
      evt.preventDefault();
      evt.stopPropagation();
      const index = options.indexOf(store.active);
      setStore("active", options[Math.min(index + 1, options.length - 1)]);
    }
  });
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        get title() {
          return props.title ?? "File Changes Found";
        }
      });
    },
    get footer() {
      return {
        actions: {
          primary: [{
            title: "cancel",
            key: "esc",
            onTrigger: () => choose("no")
          }, {
            title: confirmAction().title,
            key: confirmAction().key,
            onTrigger: () => choose("yes")
          }]
        }
      };
    },
    get legacyFooter() {
      return (() => {
        var _el$4 = _$createElement("box");
        _$setProp(_el$4, "flexDirection", "row");
        _$setProp(_el$4, "justifyContent", "flex-end");
        _$insert(_el$4, _$createComponent(For, {
          each: options,
          children: item => (() => {
            var _el$5 = _$createElement("box"),
              _el$6 = _$createElement("text");
            _$insertNode(_el$5, _el$6);
            _$setProp(_el$5, "paddingLeft", 2);
            _$setProp(_el$5, "paddingRight", 2);
            _$setProp(_el$5, "onMouseUp", () => {
              setStore("active", item);
              props.onSelect(item);
              dialog.clear();
            });
            _$insert(_el$6, item);
            _$effect(_p$ => {
              var _v$4 = item === store.active ? theme.background.action.primary.focused : undefined,
                _v$5 = item === store.active ? theme.text.action.primary.focused : theme.text.muted;
              _v$4 !== _p$.e && (_p$.e = _$setProp(_el$5, "backgroundColor", _v$4, _p$.e));
              _v$5 !== _p$.t && (_p$.t = _$setProp(_el$6, "fg", _v$5, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$5;
          })()
        }));
        return _el$4;
      })();
    },
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("text");
      _$insertNode(_el$, _el$2);
      _$setProp(_el$, "gap", 1);
      _$setProp(_el$2, "wrapMode", "word");
      _$insert(_el$2, () => props.message ?? "Do you want to move these changes with the session?");
      _$insert(_el$, _$createComponent(DialogBleed, {
        get children() {
          var _el$3 = _$createElement("scrollbox");
          _$setProp(_el$3, "scrollbarOptions", {
            visible: false
          });
          _$insert(_el$3, _$createComponent(For, {
            get each() {
              return props.files;
            },
            children: item => (() => {
              var _el$7 = _$createElement("box"),
                _el$8 = _$createElement("box"),
                _el$9 = _$createElement("box"),
                _el$0 = _$createElement("text"),
                _el$1 = _$createElement("box"),
                _el$10 = _$createElement("text"),
                _el$11 = _$createTextNode(` `);
              _$insertNode(_el$7, _el$8);
              _$insertNode(_el$7, _el$1);
              _$setProp(_el$7, "flexDirection", "row");
              _$setProp(_el$7, "justifyContent", "space-between");
              _$setProp(_el$7, "paddingLeft", DIALOG_INSET);
              _$setProp(_el$7, "paddingRight", DIALOG_INSET);
              _$insertNode(_el$8, _el$9);
              _$setProp(_el$8, "flexDirection", "row");
              _$setProp(_el$8, "minWidth", 0);
              _$setProp(_el$8, "flexShrink", 1);
              _$insertNode(_el$9, _el$0);
              _$setProp(_el$9, "width", 2);
              _$setProp(_el$9, "flexShrink", 0);
              _$insert(_el$0, () => statusLabel(item.status));
              _$insert(_el$8, _$createComponent(FilePath, {
                get value() {
                  return item.file;
                },
                get maxWidth() {
                  return fileNameWidth();
                },
                get fg() {
                  return overlayTheme.text.muted;
                }
              }), null);
              _$insertNode(_el$1, _el$10);
              _$setProp(_el$1, "flexDirection", "row");
              _$setProp(_el$1, "gap", 1);
              _$setProp(_el$1, "minWidth", 7);
              _$setProp(_el$1, "flexShrink", 0);
              _$setProp(_el$1, "justifyContent", "flex-end");
              _$insertNode(_el$10, _el$11);
              _$insert(_el$10, (() => {
                var _c$ = _$memo(() => !!item.additions);
                return () => _c$() ? (() => {
                  var _el$12 = _$createElement("span"),
                    _el$13 = _$createTextNode(`+`);
                  _$insertNode(_el$12, _el$13);
                  _$insert(_el$12, () => item.additions, null);
                  _$effect(_$p => _$setProp(_el$12, "style", {
                    fg: overlayTheme.diff.text.added
                  }, _$p));
                  return _el$12;
                })() : null;
              })(), null);
              _$insert(_el$10, (() => {
                var _c$2 = _$memo(() => !!item.deletions);
                return () => _c$2() ? (() => {
                  var _el$14 = _$createElement("span"),
                    _el$15 = _$createTextNode(` -`);
                  _$insertNode(_el$14, _el$15);
                  _$insert(_el$14, () => item.deletions, null);
                  _$effect(_$p => _$setProp(_el$14, "style", {
                    fg: overlayTheme.diff.text.removed
                  }, _$p));
                  return _el$14;
                })() : null;
              })(), null);
              _$effect(_$p => _$setProp(_el$0, "fg", overlayTheme.text.muted, _$p));
              return _el$7;
            })()
          }));
          _$effect(_p$ => {
            var _v$ = height(),
              _v$2 = overlayTheme.background.raised.high,
              _v$3 = scrollAcceleration();
            _v$ !== _p$.e && (_p$.e = _$setProp(_el$3, "height", _v$, _p$.e));
            _v$2 !== _p$.t && (_p$.t = _$setProp(_el$3, "backgroundColor", _v$2, _p$.t));
            _v$3 !== _p$.a && (_p$.a = _$setProp(_el$3, "scrollAcceleration", _v$3, _p$.a));
            return _p$;
          }, {
            e: undefined,
            t: undefined,
            a: undefined
          });
          return _el$3;
        }
      }), null);
      _$effect(_$p => _$setProp(_el$2, "fg", theme.text.muted, _$p));
      return _el$;
    }
  });
}
DialogWorkspaceFileChanges.show = (dialog, files, options) => {
  return new Promise(resolve => {
    dialog.replace(() => _$createComponent(DialogWorkspaceFileChanges, _$mergeProps({
      files: files,
      onSelect: resolve
    }, options)), () => resolve(undefined));
  });
};