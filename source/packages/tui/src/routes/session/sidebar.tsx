import { effect as _$effect } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { useData } from "../../context/data";
import { createMemo, Show } from "solid-js";
import { useTheme } from "../../context/theme";
import { useConfig } from "../../config";
import { Slot } from "../../plugin/render";
import { withTimestampedFallback } from "@opencode/util/session-title-fallback";
import { TextAttributes } from "@opentui/core";
import "../../component/title-shimmer";
import { getScrollAcceleration } from "../../util/scroll";
import { SESSION_SIDEBAR_WIDTH } from "../../ui/layout";
export function Sidebar(props) {
  const data = useData();
  const theme = useTheme();
  const config = useConfig().data;
  const session = createMemo(() => data.session.get(props.sessionID));
  const scrollAcceleration = createMemo(() => getScrollAcceleration(config));
  return _$createComponent(Show, {
    get when() {
      return session();
    },
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("box"),
        _el$3 = _$createElement("title_shimmer"),
        _el$4 = _$createElement("scrollbox"),
        _el$5 = _$createElement("box"),
        _el$6 = _$createElement("box");
      _$insertNode(_el$, _el$2);
      _$insertNode(_el$, _el$4);
      _$insertNode(_el$, _el$6);
      _$setProp(_el$, "width", SESSION_SIDEBAR_WIDTH);
      _$setProp(_el$, "height", "100%");
      _$setProp(_el$, "paddingTop", 1);
      _$setProp(_el$, "paddingBottom", 1);
      _$setProp(_el$, "paddingLeft", 2);
      _$setProp(_el$, "paddingRight", 2);
      _$setProp(_el$, "position", "relative");
      _$insertNode(_el$2, _el$3);
      _$setProp(_el$2, "flexShrink", 0);
      _$setProp(_el$2, "paddingRight", 2);
      _$setProp(_el$2, "paddingBottom", 1);
      _$insert(_el$3, () => withTimestampedFallback(session()));
      _$insertNode(_el$4, _el$5);
      _$setProp(_el$4, "flexGrow", 1);
      _$setProp(_el$4, "minHeight", 0);
      _$setProp(_el$4, "horizontalScrollbarOptions", {
        visible: false
      });
      _$setProp(_el$5, "flexShrink", 0);
      _$setProp(_el$5, "gap", 1);
      _$setProp(_el$5, "paddingRight", 1);
      _$insert(_el$5, _$createComponent(Slot, {
        path: "sidebar.content",
        get input() {
          return {
            sessionID: props.sessionID
          };
        }
      }));
      _$setProp(_el$6, "flexShrink", 0);
      _$setProp(_el$6, "gap", 1);
      _$setProp(_el$6, "paddingTop", 1);
      _$insert(_el$6, _$createComponent(Slot, {
        path: "sidebar.footer",
        get input() {
          return {
            sessionID: props.sessionID
          };
        }
      }));
      _$effect(_p$ => {
        var _v$ = theme.background.raised.base,
          _v$2 = theme.text.base,
          _v$3 = {
            pending: data.session.title.pending(props.sessionID),
            title: withTimestampedFallback(session())
          },
          _v$4 = config.animations ?? true,
          _v$5 = theme.background.raised.base,
          _v$6 = data.session.title.pending(props.sessionID) && config.animations === false ? TextAttributes.DIM : TextAttributes.BOLD,
          _v$7 = scrollAcceleration(),
          _v$8 = {
            // Use the content's reserved right padding instead of changing its width when the bar toggles.
            position: "absolute",
            right: 0,
            top: 0,
            width: 1,
            height: "100%",
            trackOptions: {
              backgroundColor: theme.background.raised.base,
              foregroundColor: theme.scrollbar.base
            }
          };
        _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "backgroundColor", _v$, _p$.e));
        _v$2 !== _p$.t && (_p$.t = _$setProp(_el$3, "fg", _v$2, _p$.t));
        _v$3 !== _p$.a && (_p$.a = _$setProp(_el$3, "rename", _v$3, _p$.a));
        _v$4 !== _p$.o && (_p$.o = _$setProp(_el$3, "enabled", _v$4, _p$.o));
        _v$5 !== _p$.i && (_p$.i = _$setProp(_el$3, "backdrop", _v$5, _p$.i));
        _v$6 !== _p$.n && (_p$.n = _$setProp(_el$3, "attributes", _v$6, _p$.n));
        _v$7 !== _p$.s && (_p$.s = _$setProp(_el$4, "scrollAcceleration", _v$7, _p$.s));
        _v$8 !== _p$.h && (_p$.h = _$setProp(_el$4, "verticalScrollbarOptions", _v$8, _p$.h));
        return _p$;
      }, {
        e: undefined,
        t: undefined,
        a: undefined,
        o: undefined,
        i: undefined,
        n: undefined,
        s: undefined,
        h: undefined
      });
      return _el$;
    }
  });
}