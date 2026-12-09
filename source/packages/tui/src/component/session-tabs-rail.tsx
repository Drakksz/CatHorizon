import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createMemo, createSignal } from "solid-js";
import { Keymap } from "../context/keymap";
import { useTheme } from "../context/theme";
import { tint } from "../theme/color";
export function SessionTabsRailControls(props) {
  const theme = useTheme();
  const keymap = Keymap.use();
  const [hovered, setHovered] = createSignal(false);
  const hoverColor = createMemo(() => tint(theme.background.raised.base, theme.background.raised.high, theme.background.raised.high.a));
  let pressed = false;
  const search = () => props.tabs.search ? props.tabs.search() : keymap.dispatch("session.list");
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box"),
      _el$3 = _$createElement("text"),
      _el$5 = _$createElement("text");
    _$insertNode(_el$, _el$2);
    _$insertNode(_el$, _el$5);
    _$setProp(_el$, "height", 1);
    _$setProp(_el$, "position", "relative");
    _$setProp(_el$, "flexShrink", 0);
    _$insert(_el$, _$createComponent(SessionTabHalfRow, {
      top: -1,
      edge: "top",
      get width() {
        return props.width;
      },
      get color() {
        return _$memo(() => !!hovered())() ? hoverColor() : theme.background.raised.base;
      },
      get background() {
        return theme.background.raised.base;
      }
    }), _el$2);
    _$insertNode(_el$2, _el$3);
    _$setProp(_el$2, "height", 1);
    _$setProp(_el$2, "position", "relative");
    _$setProp(_el$2, "flexDirection", "row");
    _$setProp(_el$2, "justifyContent", "center");
    _$setProp(_el$2, "onMouseOver", () => setHovered(true));
    _$setProp(_el$2, "onMouseOut", () => setHovered(false));
    _$setProp(_el$2, "onMouseDown", event => {
      pressed = event.button === 0;
      event.stopPropagation();
    });
    _$setProp(_el$2, "onMouseUp", event => {
      event.stopPropagation();
      if (event.button !== 0 || !pressed) return;
      pressed = false;
      search();
    });
    _$setProp(_el$2, "onMouseDragEnd", () => pressed = false);
    _$insertNode(_el$3, _$createTextNode(`⌕`));
    _$setProp(_el$3, "width", 1);
    _$setProp(_el$3, "height", 1);
    _$setProp(_el$3, "selectable", false);
    _$setProp(_el$3, "wrapMode", "none");
    _$setProp(_el$5, "position", "absolute");
    _$setProp(_el$5, "top", 1);
    _$setProp(_el$5, "left", 0);
    _$setProp(_el$5, "height", 1);
    _$setProp(_el$5, "zIndex", 2);
    _$setProp(_el$5, "selectable", false);
    _$insert(_el$5, () => (hovered() ? "▀" : props.belowHighlighted ? "▄" : " ").repeat(props.width));
    _$effect(_p$ => {
      var _v$ = theme.background.raised.base,
        _v$2 = hovered() ? theme.background.raised.high : undefined,
        _v$3 = theme.text.action.secondary.base,
        _v$4 = props.width,
        _v$5 = hoverColor(),
        _v$6 = hovered() && props.belowHighlighted ? hoverColor() : theme.background.raised.base;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "backgroundColor", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "backgroundColor", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$3, "fg", _v$3, _p$.a));
      _v$4 !== _p$.o && (_p$.o = _$setProp(_el$5, "width", _v$4, _p$.o));
      _v$5 !== _p$.i && (_p$.i = _$setProp(_el$5, "fg", _v$5, _p$.i));
      _v$6 !== _p$.n && (_p$.n = _$setProp(_el$5, "bg", _v$6, _p$.n));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined
    });
    return _el$;
  })();
}
export function SessionTabHalfRow(props) {
  return (() => {
    var _el$6 = _$createElement("text");
    _$setProp(_el$6, "position", "absolute");
    _$setProp(_el$6, "left", 0);
    _$setProp(_el$6, "height", 1);
    _$setProp(_el$6, "zIndex", 1);
    _$setProp(_el$6, "selectable", false);
    _$setProp(_el$6, "wrapMode", "none");
    _$insert(_el$6, () => (props.edge === "top" ? "▄" : "▀").repeat(props.width));
    _$effect(_p$ => {
      var _v$7 = props.top,
        _v$8 = props.width,
        _v$9 = props.color,
        _v$0 = props.background;
      _v$7 !== _p$.e && (_p$.e = _$setProp(_el$6, "top", _v$7, _p$.e));
      _v$8 !== _p$.t && (_p$.t = _$setProp(_el$6, "width", _v$8, _p$.t));
      _v$9 !== _p$.a && (_p$.a = _$setProp(_el$6, "fg", _v$9, _p$.a));
      _v$0 !== _p$.o && (_p$.o = _$setProp(_el$6, "bg", _v$0, _p$.o));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined
    });
    return _el$6;
  })();
}