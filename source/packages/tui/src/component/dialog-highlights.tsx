import { createTextNode as _$createTextNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { TextAttributes } from "@opentui/core";
import { useTerminalDimensions } from "@opentui/solid";
import { createMemo, For } from "solid-js";
import { useConfig } from "../config";
import { Keymap } from "../context/keymap";
import { useTheme } from "../context/theme";
import { DIALOG_INSET, DialogBleed, DialogFooter, DialogHeader, DialogLayout, useDialog } from "../ui/dialog";
import { getScrollAcceleration } from "../util/scroll";
export function DialogHighlights(props) {
  const dialog = useDialog();
  const theme = useTheme().surface("dialog");
  const overlay = useTheme();
  const config = useConfig().data;
  const dimensions = useTerminalDimensions();
  const maxHeight = createMemo(() => Math.max(6, Math.floor(dimensions().height * 0.6) - 2));
  let scroll;
  dialog.setCentered(true);
  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [{
      bind: "return",
      title: "Close highlights",
      group: "Dialog",
      run: () => dialog.clear()
    }, ...["up", "k"].map(bind => ({
      bind,
      title: "Scroll up",
      group: "Dialog",
      run: () => scroll?.scrollBy(-1)
    })), ...["down", "j"].map(bind => ({
      bind,
      title: "Scroll down",
      group: "Dialog",
      run: () => scroll?.scrollBy(1)
    })), {
      bind: "pageup",
      title: "Previous page",
      group: "Dialog",
      run: () => scroll?.scrollBy(-maxHeight())
    }, {
      bind: "pagedown",
      title: "Next page",
      group: "Dialog",
      run: () => scroll?.scrollBy(maxHeight())
    }, {
      bind: "home",
      title: "Scroll to top",
      group: "Dialog",
      run: () => scroll?.scrollTo(0)
    }, {
      bind: "end",
      title: "Scroll to bottom",
      group: "Dialog",
      run: () => scroll?.scrollTo(Infinity)
    }]
  }));
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        get title() {
          return `What's new in ${props.version}`;
        }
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
        _$setProp(_el$4, "justifyContent", "space-between");
        _$setProp(_el$4, "alignItems", "center");
        _$insert(_el$4, _$createComponent(DialogFooter, {
          actions: {
            secondary: [{
              title: "scroll",
              key: "↑/↓"
            }]
          }
        }), _el$5);
        _$insertNode(_el$5, _el$6);
        _$setProp(_el$5, "paddingLeft", 3);
        _$setProp(_el$5, "paddingRight", 3);
        _$setProp(_el$5, "onMouseUp", () => dialog.clear());
        _$insertNode(_el$6, _$createTextNode(`ok`));
        _$effect(_p$ => {
          var _v$5 = theme.background.action.primary.focused,
            _v$6 = theme.text.action.primary.focused;
          _v$5 !== _p$.e && (_p$.e = _$setProp(_el$5, "backgroundColor", _v$5, _p$.e));
          _v$6 !== _p$.t && (_p$.t = _$setProp(_el$6, "fg", _v$6, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$4;
      })();
    },
    get children() {
      return _$createComponent(DialogBleed, {
        get children() {
          var _el$ = _$createElement("box"),
            _el$2 = _$createElement("scrollbox"),
            _el$3 = _$createElement("box");
          _$insertNode(_el$, _el$2);
          _$setProp(_el$, "paddingTop", 1);
          _$setProp(_el$, "paddingBottom", 1);
          _$insertNode(_el$2, _el$3);
          _$use(element => scroll = element, _el$2);
          _$setProp(_el$2, "contentOptions", {
            minHeight: 0
          });
          _$setProp(_el$2, "scrollbarOptions", {
            visible: false
          });
          _$setProp(_el$3, "gap", 1);
          _$setProp(_el$3, "paddingLeft", DIALOG_INSET);
          _$setProp(_el$3, "paddingRight", DIALOG_INSET);
          _$insert(_el$3, _$createComponent(For, {
            get each() {
              return props.items;
            },
            children: item => (() => {
              var _el$8 = _$createElement("box"),
                _el$9 = _$createElement("text"),
                _el$0 = _$createElement("text");
              _$insertNode(_el$8, _el$9);
              _$insertNode(_el$8, _el$0);
              _$insert(_el$9, () => item.title);
              _$setProp(_el$0, "wrapMode", "word");
              _$insert(_el$0, _$createComponent(For, {
                get each() {
                  return item.body.split("`");
                },
                children: (part, index) => index() % 2 === 1 ? (() => {
                  var _el$1 = _$createElement("span");
                  _$insert(_el$1, part);
                  _$effect(_$p => _$setProp(_el$1, "style", {
                    fg: overlay.text.base
                  }, _$p));
                  return _el$1;
                })() : part
              }));
              _$effect(_p$ => {
                var _v$7 = TextAttributes.BOLD,
                  _v$8 = overlay.text.base,
                  _v$9 = overlay.text.muted;
                _v$7 !== _p$.e && (_p$.e = _$setProp(_el$9, "attributes", _v$7, _p$.e));
                _v$8 !== _p$.t && (_p$.t = _$setProp(_el$9, "fg", _v$8, _p$.t));
                _v$9 !== _p$.a && (_p$.a = _$setProp(_el$0, "fg", _v$9, _p$.a));
                return _p$;
              }, {
                e: undefined,
                t: undefined,
                a: undefined
              });
              return _el$8;
            })()
          }));
          _$effect(_p$ => {
            var _v$ = overlay.background.raised.high,
              _v$2 = maxHeight(),
              _v$3 = overlay.background.raised.high,
              _v$4 = getScrollAcceleration(config);
            _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "backgroundColor", _v$, _p$.e));
            _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "maxHeight", _v$2, _p$.t));
            _v$3 !== _p$.a && (_p$.a = _$setProp(_el$2, "backgroundColor", _v$3, _p$.a));
            _v$4 !== _p$.o && (_p$.o = _$setProp(_el$2, "scrollAcceleration", _v$4, _p$.o));
            return _p$;
          }, {
            e: undefined,
            t: undefined,
            a: undefined,
            o: undefined
          });
          return _el$;
        }
      });
    }
  });
}