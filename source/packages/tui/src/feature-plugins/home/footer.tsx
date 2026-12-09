import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Plugin } from "@opencode/plugin/tui";
import { createMemo, Match, Show, Switch } from "solid-js";
import { useTerminalDimensions } from "@opentui/solid";
import { usePlugin } from "../../plugin/context";
import { Slot } from "../../plugin/render";
export function homeFooterVisibility(width) {
  return {
    mcpCommand: width >= 64,
    pluginCommand: width >= 80,
    version: width >= 64
  };
}
function Mcp(props) {
  const dimensions = useTerminalDimensions();
  const visibility = createMemo(() => homeFooterVisibility(dimensions().width));
  const list = createMemo(() => props.context.data.location.mcp.server.list(props.context.location) ?? []);
  const failed = createMemo(() => list().filter(item => item.status.status === "failed").length);
  const count = createMemo(() => list().filter(item => item.status.status === "connected").length);
  return _$createComponent(Show, {
    get when() {
      return list().length;
    },
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("text");
      _$insertNode(_el$, _el$2);
      _$setProp(_el$, "gap", 1);
      _$setProp(_el$, "flexDirection", "row");
      _$setProp(_el$, "flexShrink", 0);
      _$setProp(_el$, "onMouseUp", () => props.context.keymap.dispatch("mcp.list"));
      _$insert(_el$2, _$createComponent(Switch, {
        get children() {
          return [_$createComponent(Match, {
            get when() {
              return failed();
            },
            get children() {
              return [(() => {
                var _el$3 = _$createElement("span");
                _$insertNode(_el$3, _$createTextNode(`⊙ `));
                _$effect(_$p => _$setProp(_el$3, "style", {
                  fg: props.context.theme.text.feedback.error.base
                }, _$p));
                return _el$3;
              })(), _$memo(() => failed()), " MCP failed"];
            }
          }), _$createComponent(Match, {
            when: true,
            get children() {
              return [(() => {
                var _el$5 = _$createElement("span"),
                  _el$6 = _$createTextNode(`⊙ `);
                _$insertNode(_el$5, _el$6);
                _$effect(_$p => _$setProp(_el$5, "style", {
                  fg: count() > 0 ? props.context.theme.text.feedback.success.base : props.context.theme.text.muted
                }, _$p));
                return _el$5;
              })(), _$memo(() => count()), " MCP"];
            }
          })];
        }
      }));
      _$insert(_el$, _$createComponent(Show, {
        get when() {
          return visibility().mcpCommand;
        },
        get children() {
          var _el$8 = _$createElement("text");
          _$insertNode(_el$8, _$createTextNode(`/mcps`));
          _$effect(_$p => _$setProp(_el$8, "fg", props.context.theme.text.muted, _$p));
          return _el$8;
        }
      }), null);
      _$effect(_$p => _$setProp(_el$2, "fg", props.context.theme.text.base, _$p));
      return _el$;
    }
  });
}
function Plugins(props) {
  const dimensions = useTerminalDimensions();
  const visibility = createMemo(() => homeFooterVisibility(dimensions().width));
  const plugins = usePlugin();
  const failed = createMemo(() => plugins.list().filter(item => item.status === "failed").length + plugins.server().filter(item => item.state.status === "failed").length);
  return _$createComponent(Show, {
    get when() {
      return failed();
    },
    get children() {
      var _el$0 = _$createElement("box"),
        _el$1 = _$createElement("text"),
        _el$10 = _$createElement("span"),
        _el$12 = _$createTextNode(` plugin`),
        _el$13 = _$createTextNode(` failed`);
      _$insertNode(_el$0, _el$1);
      _$setProp(_el$0, "gap", 1);
      _$setProp(_el$0, "flexDirection", "row");
      _$setProp(_el$0, "flexShrink", 0);
      _$setProp(_el$0, "onMouseUp", () => props.context.keymap.dispatch("plugins.list"));
      _$insertNode(_el$1, _el$10);
      _$insertNode(_el$1, _el$12);
      _$insertNode(_el$1, _el$13);
      _$insertNode(_el$10, _$createTextNode(`⊙ `));
      _$insert(_el$1, failed, _el$12);
      _$insert(_el$1, () => failed() === 1 ? "" : "s", _el$13);
      _$insert(_el$0, _$createComponent(Show, {
        get when() {
          return visibility().pluginCommand;
        },
        get children() {
          var _el$14 = _$createElement("text");
          _$insertNode(_el$14, _$createTextNode(`/plugins`));
          _$effect(_$p => _$setProp(_el$14, "fg", props.context.theme.text.muted, _$p));
          return _el$14;
        }
      }), null);
      _$effect(_p$ => {
        var _v$ = props.context.theme.text.base,
          _v$2 = {
            fg: props.context.theme.text.feedback.error.base
          };
        _v$ !== _p$.e && (_p$.e = _$setProp(_el$1, "fg", _v$, _p$.e));
        _v$2 !== _p$.t && (_p$.t = _$setProp(_el$10, "style", _v$2, _p$.t));
        return _p$;
      }, {
        e: undefined,
        t: undefined
      });
      return _el$0;
    }
  });
}
function View(props) {
  const dimensions = useTerminalDimensions();
  const visibility = createMemo(() => homeFooterVisibility(dimensions().width));
  return _$createComponent(Show, {
    get when() {
      return _$memo(() => dimensions().height >= 14)() && dimensions().width >= 44;
    },
    get children() {
      var _el$16 = _$createElement("box"),
        _el$17 = _$createElement("box");
      _$insertNode(_el$16, _el$17);
      _$setProp(_el$16, "width", "100%");
      _$setProp(_el$16, "paddingLeft", 2);
      _$setProp(_el$16, "paddingRight", 2);
      _$setProp(_el$16, "flexDirection", "row");
      _$setProp(_el$16, "flexShrink", 0);
      _$setProp(_el$16, "gap", 2);
      _$insert(_el$16, _$createComponent(Mcp, {
        get context() {
          return props.context;
        }
      }), _el$17);
      _$insert(_el$16, _$createComponent(Plugins, {
        get context() {
          return props.context;
        }
      }), _el$17);
      _$insert(_el$16, _$createComponent(Slot, {
        path: "home.footer.status"
      }), _el$17);
      _$setProp(_el$17, "flexGrow", 1);
      _$insert(_el$16, _$createComponent(Show, {
        get when() {
          return visibility().version;
        },
        get children() {
          var _el$18 = _$createElement("box"),
            _el$19 = _$createElement("text");
          _$insertNode(_el$18, _el$19);
          _$setProp(_el$18, "flexShrink", 0);
          _$insert(_el$19, () => props.context.app.version);
          _$effect(_$p => _$setProp(_el$19, "fg", props.context.theme.text.muted, _$p));
          return _el$18;
        }
      }), null);
      _$effect(_p$ => {
        var _v$3 = dimensions().height < 16 ? 0 : 1,
          _v$4 = dimensions().height < 16 ? 0 : 1;
        _v$3 !== _p$.e && (_p$.e = _$setProp(_el$16, "paddingTop", _v$3, _p$.e));
        _v$4 !== _p$.t && (_p$.t = _$setProp(_el$16, "paddingBottom", _v$4, _p$.t));
        return _p$;
      }, {
        e: undefined,
        t: undefined
      });
      return _el$16;
    }
  });
}
export default Plugin.define({
  id: "opencode.home.footer",
  setup(context) {
    // Root takeover: an external plugin replacing home.footer wins (last-
    // enabled) and this builtin shows as suppressed, not silently gone.
    // Append keeps the path open to additive plugin claims; an external
    // replace still takes the boundary over.
    context.ui.slot({
      append: "home.footer",
      render: () => _$createComponent(View, {
        context: context
      })
    });
  }
});