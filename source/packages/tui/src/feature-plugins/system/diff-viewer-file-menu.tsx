import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
/** @jsxImportSource @opentui/solid */

import { BoxRenderable, MouseButton } from "@opentui/core";
import { Portal, useTerminalDimensions } from "@opentui/solid";
import { createSignal, onCleanup } from "solid-js";
export function DiffFileMenu(props) {
  const dimensions = useTerminalDimensions();
  const theme = props.context.theme;
  const [hovered, setHovered] = createSignal(false);
  const label = () => props.reviewed ? "Mark incomplete" : "Mark complete";
  const width = () => Math.min(19, dimensions().width);
  const run = () => {
    props.onClose();
    props.onToggle();
  };
  onCleanup(props.context.keymap.mode.push("menu"));
  props.context.keymap.layer(() => ({
    mode: "menu",
    commands: [{
      bind: "escape,ctrl+c",
      title: "Close file menu",
      group: "Diff",
      run: props.onClose
    }, {
      bind: "return",
      title: label(),
      group: "Diff",
      run
    }]
  }));
  return _$createComponent(Portal, {
    ref: container => {
      if (!(container instanceof BoxRenderable)) return;
      // Portal's wrapper must also escape root flow, not follow the full-height app.
      container.position = "absolute";
      container.left = 0;
      container.top = 0;
      container.zIndex = 2600;
    },
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("box"),
        _el$3 = _$createElement("text");
      _$insertNode(_el$, _el$2);
      _$setProp(_el$, "id", "diff-file-menu-overlay");
      _$setProp(_el$, "position", "absolute");
      _$setProp(_el$, "left", 0);
      _$setProp(_el$, "top", 0);
      _$setProp(_el$, "zIndex", 2600);
      _$setProp(_el$, "onMouseDown", event => {
        props.onClose();
        event.preventDefault();
        event.stopPropagation();
      });
      _$insertNode(_el$2, _el$3);
      _$setProp(_el$2, "id", "diff-file-menu");
      _$setProp(_el$2, "position", "absolute");
      _$setProp(_el$2, "height", 1);
      _$setProp(_el$2, "paddingLeft", 1);
      _$setProp(_el$2, "paddingRight", 1);
      _$setProp(_el$2, "onMouseOver", () => setHovered(true));
      _$setProp(_el$2, "onMouseOut", () => setHovered(false));
      _$setProp(_el$2, "onMouseDown", event => {
        if (event.button === MouseButton.RIGHT) props.onClose();
        event.preventDefault();
        event.stopPropagation();
      });
      _$setProp(_el$2, "onMouseUp", event => {
        event.preventDefault();
        event.stopPropagation();
        if (event.button === MouseButton.LEFT) run();
      });
      _$setProp(_el$3, "selectable", false);
      _$setProp(_el$3, "wrapMode", "none");
      _$setProp(_el$3, "truncate", true);
      _$insert(_el$3, label);
      _$effect(_p$ => {
        var _v$ = dimensions().width,
          _v$2 = dimensions().height,
          _v$3 = Math.max(0, Math.min(props.state.x, dimensions().width - width())),
          _v$4 = Math.max(0, Math.min(props.state.y + 1, dimensions().height - 1)),
          _v$5 = width(),
          _v$6 = hovered() ? theme.background.action.primary.hovered : theme.background.raised.high,
          _v$7 = theme.text.base;
        _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "width", _v$, _p$.e));
        _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "height", _v$2, _p$.t));
        _v$3 !== _p$.a && (_p$.a = _$setProp(_el$2, "left", _v$3, _p$.a));
        _v$4 !== _p$.o && (_p$.o = _$setProp(_el$2, "top", _v$4, _p$.o));
        _v$5 !== _p$.i && (_p$.i = _$setProp(_el$2, "width", _v$5, _p$.i));
        _v$6 !== _p$.n && (_p$.n = _$setProp(_el$2, "backgroundColor", _v$6, _p$.n));
        _v$7 !== _p$.s && (_p$.s = _$setProp(_el$3, "fg", _v$7, _p$.s));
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