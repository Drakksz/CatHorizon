import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { useTheme } from "../context/theme";
export function PaneResizeHandle(props) {
  const theme = useTheme();
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box");
    _$insertNode(_el$, _el$2);
    _$setProp(_el$, "position", "absolute");
    _$setProp(_el$, "top", 0);
    _$setProp(_el$, "zIndex", 10);
    _$setProp(_el$, "width", 2);
    _$setProp(_el$, "height", "100%");
    _$setProp(_el$2, "width", 1);
    _$setProp(_el$2, "height", "100%");
    _$effect(_p$ => {
      var _v$ = props.left,
        _v$2 = props.resize.onMouseOver,
        _v$3 = props.resize.onMouseOut,
        _v$4 = props.resize.onMouseDown,
        _v$5 = props.highlight === "right" ? 1 : 0,
        _v$6 = props.resize.hovered() || props.resize.resizing() ? theme.background.raised.high : undefined;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "left", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "onMouseOver", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$, "onMouseOut", _v$3, _p$.a));
      _v$4 !== _p$.o && (_p$.o = _$setProp(_el$, "onMouseDown", _v$4, _p$.o));
      _v$5 !== _p$.i && (_p$.i = _$setProp(_el$2, "marginLeft", _v$5, _p$.i));
      _v$6 !== _p$.n && (_p$.n = _$setProp(_el$2, "backgroundColor", _v$6, _p$.n));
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