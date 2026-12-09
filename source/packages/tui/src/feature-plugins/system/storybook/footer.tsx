import { memo as _$memo } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { For, Show } from "solid-js";
export function StoryFooter(props) {
  const theme = props.context.theme;
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box"),
      _el$3 = _$createElement("text"),
      _el$9 = _$createElement("box"),
      _el$0 = _$createElement("box");
    _$insertNode(_el$, _el$2);
    _$insertNode(_el$, _el$9);
    _$insertNode(_el$, _el$0);
    _$setProp(_el$, "flexShrink", 0);
    _$setProp(_el$, "flexDirection", "column");
    _$insertNode(_el$2, _el$3);
    _$setProp(_el$2, "height", 1);
    _$setProp(_el$2, "paddingLeft", 1);
    _$setProp(_el$2, "paddingRight", 1);
    _$setProp(_el$2, "flexDirection", "row");
    _$insert(_el$3, () => props.title);
    _$insert(_el$2, _$createComponent(Show, {
      get when() {
        return props.details?.length;
      },
      get children() {
        var _el$4 = _$createElement("text"),
          _el$5 = _$createTextNode(` · `);
        _$insertNode(_el$4, _el$5);
        _$insert(_el$4, () => props.details?.join(" · "), null);
        _$effect(_$p => _$setProp(_el$4, "fg", theme.text.muted, _$p));
        return _el$4;
      }
    }), null);
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return props.status || props.message;
      },
      get children() {
        var _el$6 = _$createElement("box"),
          _el$7 = _$createElement("text"),
          _el$8 = _$createElement("span");
        _$insertNode(_el$6, _el$7);
        _$setProp(_el$6, "height", 1);
        _$setProp(_el$6, "paddingLeft", 1);
        _$setProp(_el$6, "paddingRight", 1);
        _$setProp(_el$6, "flexDirection", "row");
        _$insertNode(_el$7, _el$8);
        _$setProp(_el$7, "wrapMode", "none");
        _$insert(_el$7, () => props.status ?? "", _el$8);
        _$insert(_el$8, () => props.status && props.message ? " · " : "", null);
        _$insert(_el$8, () => props.message ?? "", null);
        _$effect(_p$ => {
          var _v$ = theme.text.base,
            _v$2 = {
              fg: theme.text.muted
            };
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$7, "fg", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$8, "style", _v$2, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$6;
      }
    }), _el$9);
    _$setProp(_el$9, "paddingLeft", 1);
    _$setProp(_el$9, "paddingRight", 1);
    _$setProp(_el$9, "flexDirection", "row");
    _$setProp(_el$9, "flexWrap", "wrap");
    _$setProp(_el$9, "columnGap", 1);
    _$insert(_el$9, _$createComponent(For, {
      get each() {
        return props.controls;
      },
      children: control => (() => {
        var _el$1 = _$createElement("text"),
          _el$10 = _$createTextNode(` `),
          _el$11 = _$createElement("span");
        _$insertNode(_el$1, _el$10);
        _$insertNode(_el$1, _el$11);
        _$setProp(_el$1, "wrapMode", "none");
        _$setProp(_el$1, "flexShrink", 0);
        _$insert(_el$1, () => control.shortcut, _el$10);
        _$insert(_el$11, () => control.label);
        _$effect(_p$ => {
          var _v$5 = theme.text.base,
            _v$6 = {
              fg: theme.text.muted
            };
          _v$5 !== _p$.e && (_p$.e = _$setProp(_el$1, "fg", _v$5, _p$.e));
          _v$6 !== _p$.t && (_p$.t = _$setProp(_el$11, "style", _v$6, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$1;
      })()
    }));
    _$setProp(_el$0, "height", 1);
    _$effect(_p$ => {
      var _v$3 = theme.background.raised.base,
        _v$4 = theme.text.base;
      _v$3 !== _p$.e && (_p$.e = _$setProp(_el$, "backgroundColor", _v$3, _p$.e));
      _v$4 !== _p$.t && (_p$.t = _$setProp(_el$3, "fg", _v$4, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$;
  })();
}