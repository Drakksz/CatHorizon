import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { RGBA } from "@opentui/core";
import { useTheme } from "../context/theme";
import { Spinner } from "./spinner";
export function Reconnecting(props) {
  const theme = useTheme();
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box"),
      _el$3 = _$createElement("text");
    _$insertNode(_el$, _el$2);
    _$setProp(_el$, "position", "absolute");
    _$setProp(_el$, "zIndex", 10_000);
    _$setProp(_el$, "top", 0);
    _$setProp(_el$, "right", 0);
    _$setProp(_el$, "bottom", 0);
    _$setProp(_el$, "left", 0);
    _$setProp(_el$, "alignItems", "center");
    _$setProp(_el$, "justifyContent", "center");
    _$insertNode(_el$2, _el$3);
    _$setProp(_el$2, "width", 48);
    _$setProp(_el$2, "maxWidth", "90%");
    _$setProp(_el$2, "flexDirection", "column");
    _$setProp(_el$2, "paddingTop", 1);
    _$setProp(_el$2, "paddingBottom", 1);
    _$setProp(_el$2, "paddingLeft", 2);
    _$setProp(_el$2, "paddingRight", 2);
    _$setProp(_el$2, "gap", 1);
    _$insert(_el$2, _$createComponent(Spinner, {
      get color() {
        return theme.text.base;
      },
      get children() {
        return props.managed ? "Restarting service…" : "Connection lost…";
      }
    }), _el$3);
    _$insert(_el$3, () => props.managed ? "Your session will resume automatically." : "Reconnecting to the server automatically.");
    _$effect(_p$ => {
      var _v$ = RGBA.fromInts(0, 0, 0, 150),
        _v$2 = theme.background.raised.base,
        _v$3 = theme.text.muted;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "backgroundColor", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "backgroundColor", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$3, "fg", _v$3, _p$.a));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined
    });
    return _el$;
  })();
}