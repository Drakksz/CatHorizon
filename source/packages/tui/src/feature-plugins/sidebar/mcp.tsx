import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Plugin } from "@opencode/plugin/tui";
import { createMemo, For, Match, Show, Switch } from "solid-js";
import { DialogMcp } from "../../component/dialog-mcp";
export function SidebarMcp(props) {
  const [view, updateView] = props.context.storage.store("view", {
    initial: {
      open: true
    }
  });
  const theme = props.context.theme;
  const session = createMemo(() => props.context.data.session.get(props.sessionID));
  const list = createMemo(() => props.context.data.location.mcp.server.list(session()?.location) ?? []);
  const on = createMemo(() => list().filter(item => item.status.status === "connected").length);
  const bad = createMemo(() => list().filter(item => item.status.status === "failed" || item.status.status === "needs_auth").length);
  const dot = status => {
    if (status === "connected") return theme.text.feedback.success.base;
    if (status === "failed") return theme.text.feedback.error.base;
    if (status === "disabled") return theme.text.muted;
    if (status === "needs_auth") return theme.text.feedback.warning.base;
    return theme.text.muted;
  };
  return _$createComponent(Show, {
    get when() {
      return list().length > 0;
    },
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("box"),
        _el$4 = _$createElement("text"),
        _el$5 = _$createElement("b");
      _$insertNode(_el$, _el$2);
      _$insertNode(_el$2, _el$4);
      _$setProp(_el$2, "flexDirection", "row");
      _$setProp(_el$2, "gap", 1);
      _$setProp(_el$2, "onMouseDown", () => {
        if (list().length <= 2) return;
        void updateView(draft => {
          draft.open = !draft.open;
        }).catch(error => console.error("Failed to persist MCP sidebar state", error));
      });
      _$insert(_el$2, _$createComponent(Show, {
        get when() {
          return list().length > 2;
        },
        get children() {
          var _el$3 = _$createElement("text");
          _$insert(_el$3, () => view.open ? "▼" : "▶");
          _$effect(_$p => _$setProp(_el$3, "fg", theme.text.base, _$p));
          return _el$3;
        }
      }), _el$4);
      _$insertNode(_el$4, _el$5);
      _$insertNode(_el$5, _$createTextNode(`MCP`));
      _$insert(_el$4, _$createComponent(Show, {
        get when() {
          return !view.open;
        },
        get children() {
          var _el$7 = _$createElement("span"),
            _el$8 = _$createTextNode(` (`),
            _el$0 = _$createTextNode(` active`),
            _el$1 = _$createTextNode(`)`);
          _$insertNode(_el$7, _el$8);
          _$insertNode(_el$7, _el$0);
          _$insertNode(_el$7, _el$1);
          _$insert(_el$7, on, _el$0);
          _$insert(_el$7, (() => {
            var _c$ = _$memo(() => bad() > 0);
            return () => _c$() ? `, ${bad()} error${bad() > 1 ? "s" : ""}` : "";
          })(), _el$1);
          _$effect(_$p => _$setProp(_el$7, "style", {
            fg: theme.text.muted
          }, _$p));
          return _el$7;
        }
      }), null);
      _$insert(_el$, _$createComponent(Show, {
        get when() {
          return list().length <= 2 || view.open;
        },
        get children() {
          return _$createComponent(For, {
            get each() {
              return list();
            },
            children: item => (() => {
              var _el$10 = _$createElement("box"),
                _el$11 = _$createElement("text"),
                _el$13 = _$createElement("text"),
                _el$14 = _$createElement("b"),
                _el$15 = _$createElement("text");
              _$insertNode(_el$10, _el$11);
              _$insertNode(_el$10, _el$13);
              _$insertNode(_el$10, _el$15);
              _$setProp(_el$10, "flexDirection", "row");
              _$setProp(_el$10, "gap", 1);
              _$setProp(_el$10, "minWidth", 0);
              _$setProp(_el$10, "onMouseUp", () => props.context.ui.dialog.show(() => _$createComponent(DialogMcp, {
                get initialServer() {
                  return item.name;
                },
                get details() {
                  return item.status.status === "failed";
                }
              })));
              _$insertNode(_el$11, _$createTextNode(`•`));
              _$setProp(_el$11, "flexShrink", 0);
              _$insertNode(_el$13, _el$14);
              _$setProp(_el$13, "wrapMode", "none");
              _$setProp(_el$13, "truncate", true);
              _$setProp(_el$13, "flexGrow", 1);
              _$setProp(_el$13, "flexShrink", 1);
              _$setProp(_el$13, "minWidth", 0);
              _$insert(_el$14, () => item.name);
              _$setProp(_el$15, "wrapMode", "none");
              _$setProp(_el$15, "flexShrink", 0);
              _$insert(_el$15, _$createComponent(Switch, {
                get fallback() {
                  return item.status.status;
                },
                get children() {
                  return [_$createComponent(Match, {
                    get when() {
                      return item.status.status === "connected";
                    },
                    children: "Connected"
                  }), _$createComponent(Match, {
                    get when() {
                      return item.status.status === "pending";
                    },
                    children: "Connecting"
                  }), _$createComponent(Match, {
                    get when() {
                      return item.status.status === "failed";
                    },
                    children: "Error"
                  }), _$createComponent(Match, {
                    get when() {
                      return item.status.status === "disabled";
                    },
                    children: "Disabled"
                  }), _$createComponent(Match, {
                    get when() {
                      return item.status.status === "needs_auth";
                    },
                    children: "Sign in"
                  })];
                }
              }));
              _$effect(_p$ => {
                var _v$ = {
                    fg: dot(item.status.status)
                  },
                  _v$2 = theme.text.base,
                  _v$3 = item.status.status === "failed" ? theme.text.feedback.error.base : theme.text.muted;
                _v$ !== _p$.e && (_p$.e = _$setProp(_el$11, "style", _v$, _p$.e));
                _v$2 !== _p$.t && (_p$.t = _$setProp(_el$13, "fg", _v$2, _p$.t));
                _v$3 !== _p$.a && (_p$.a = _$setProp(_el$15, "fg", _v$3, _p$.a));
                return _p$;
              }, {
                e: undefined,
                t: undefined,
                a: undefined
              });
              return _el$10;
            })()
          });
        }
      }), null);
      _$effect(_$p => _$setProp(_el$4, "fg", theme.text.base, _$p));
      return _el$;
    }
  });
}
export default Plugin.define({
  id: "opencode.sidebar.mcp",
  setup(context) {
    context.ui.slot({
      append: "sidebar.content",
      render: props => _$createComponent(SidebarMcp, {
        context: context,
        get sessionID() {
          return props.sessionID;
        }
      })
    });
  }
});