import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { TextAttributes } from "@opentui/core";
import { todoMarker } from "../util/todo";
export function TodoItem(props) {
  const fg = () => {
    if (props.todo.status === "in_progress") return props.theme.text.feedback.warning.base;
    if (props.todo.status === "cancelled") return props.theme.text.faint;
    return props.theme.text.muted;
  };
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("text"),
      _el$3 = _$createTextNode(` `),
      _el$4 = _$createElement("text");
    _$insertNode(_el$, _el$2);
    _$insertNode(_el$, _el$4);
    _$setProp(_el$, "flexDirection", "row");
    _$setProp(_el$, "gap", 0);
    _$insertNode(_el$2, _el$3);
    _$setProp(_el$2, "flexShrink", 0);
    _$insert(_el$2, () => todoMarker(props.todo.status), _el$3);
    _$setProp(_el$4, "flexGrow", 1);
    _$setProp(_el$4, "wrapMode", "word");
    _$insert(_el$4, () => props.todo.content);
    _$effect(_p$ => {
      var _v$ = fg(),
        _v$2 = fg(),
        _v$3 = props.todo.status === "cancelled" ? TextAttributes.STRIKETHROUGH : undefined;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "fg", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$4, "fg", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$4, "attributes", _v$3, _p$.a));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined
    });
    return _el$;
  })();
}