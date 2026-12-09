import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { onCleanup, onMount } from "solid-js";
import { usePanel } from "../context/panel";
import { InteractivityProvider } from "../context/interactivity";
import { useTheme } from "../context/theme";
import { Slot } from "../plugin/render";
export function PanelHost(props) {
  const panels = usePanel();
  let node;
  onMount(() => props.onTarget(node));
  onCleanup(() => props.onTarget(undefined));
  const Content = () => {
    const theme = useTheme();
    // Side panels sit on a raised surface; fullscreen takes over the base background.
    const background = () => panels.presentation() === "panel" ? theme.background.raised.base : theme.background.base;
    return (() => {
      var _el$ = _$createElement("box");
      _$use(value => node = value, _el$);
      _$setProp(_el$, "id", "session-panel");
      _$setProp(_el$, "flexGrow", 1);
      _$setProp(_el$, "minWidth", 0);
      _$setProp(_el$, "minHeight", 0);
      _$setProp(_el$, "focusable", true);
      _$insert(_el$, _$createComponent(Slot, {
        path: "session.panel",
        get input() {
          return {
            name: props.panel.name,
            sessionID: props.panel.sessionID,
            get width() {
              return props.width;
            },
            get presentation() {
              return panels.presentation();
            },
            get focused() {
              return props.focused;
            },
            focus: props.onFocus,
            close: panels.close,
            toggleFullscreen: panels.toggleFullscreen
          };
        }
      }));
      _$effect(_p$ => {
        var _v$ = background(),
          _v$2 = props.onFocus;
        _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "backgroundColor", _v$, _p$.e));
        _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "onMouseDown", _v$2, _p$.t));
        return _p$;
      }, {
        e: undefined,
        t: undefined
      });
      return _el$;
    })();
  };
  return _$createComponent(InteractivityProvider, {
    get enabled() {
      return props.focused;
    },
    get children() {
      return _$createComponent(Content, {});
    }
  });
}