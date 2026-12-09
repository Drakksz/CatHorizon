import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { useTheme } from "../context/theme";
import { DialogHeader, DialogLayout } from "../ui/dialog";
import { useData } from "../context/data";
import { For, Match, Switch, Show, createMemo } from "solid-js";
export function DialogStatus() {
  const data = useData();
  const theme = useTheme().surface("dialog");
  const mcp = createMemo(() => data.location.mcp.server.list() ?? []);
  const color = status => {
    if (status === "connected") return theme.text.feedback.success.base;
    if (status === "failed") return theme.text.feedback.error.base;
    if (status === "needs_auth") return theme.text.feedback.warning.base;
    return theme.text.muted;
  };
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        title: "Status"
      });
    },
    get children() {
      return _$createComponent(Show, {
        get when() {
          return mcp().length > 0;
        },
        get fallback() {
          return (() => {
            var _el$4 = _$createElement("text");
            _$insertNode(_el$4, _$createTextNode(`No MCP servers`));
            _$effect(_$p => _$setProp(_el$4, "fg", theme.text.base, _$p));
            return _el$4;
          })();
        },
        get children() {
          var _el$ = _$createElement("box"),
            _el$2 = _$createElement("text"),
            _el$3 = _$createTextNode(` MCP server`);
          _$insertNode(_el$, _el$2);
          _$insertNode(_el$2, _el$3);
          _$insert(_el$2, () => mcp().length, _el$3);
          _$insert(_el$2, () => mcp().length === 1 ? "" : "s", null);
          _$insert(_el$, _$createComponent(For, {
            get each() {
              return mcp();
            },
            children: item => (() => {
              var _el$6 = _$createElement("box"),
                _el$7 = _$createElement("text"),
                _el$9 = _$createElement("text"),
                _el$0 = _$createElement("b"),
                _el$1 = _$createTextNode(` `),
                _el$10 = _$createElement("span");
              _$insertNode(_el$6, _el$7);
              _$insertNode(_el$6, _el$9);
              _$setProp(_el$6, "flexDirection", "row");
              _$setProp(_el$6, "gap", 1);
              _$insertNode(_el$7, _$createTextNode(`•`));
              _$setProp(_el$7, "flexShrink", 0);
              _$insertNode(_el$9, _el$0);
              _$insertNode(_el$9, _el$1);
              _$insertNode(_el$9, _el$10);
              _$setProp(_el$9, "wrapMode", "word");
              _$insert(_el$0, () => item.name);
              _$insert(_el$10, _$createComponent(Switch, {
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
                      return _$memo(() => item.status.status === "failed")() && item.status;
                    },
                    children: val => val().error
                  }), _$createComponent(Match, {
                    get when() {
                      return item.status.status === "disabled";
                    },
                    children: "Disabled in configuration"
                  }), _$createComponent(Match, {
                    get when() {
                      return _$memo(() => item.status.status === "needs_auth")() && item.status;
                    },
                    children: val => `Needs authentication: ${val().error}`
                  })];
                }
              }));
              _$effect(_p$ => {
                var _v$ = {
                    fg: color(item.status.status)
                  },
                  _v$2 = theme.text.base,
                  _v$3 = {
                    fg: theme.text.muted
                  };
                _v$ !== _p$.e && (_p$.e = _$setProp(_el$7, "style", _v$, _p$.e));
                _v$2 !== _p$.t && (_p$.t = _$setProp(_el$9, "fg", _v$2, _p$.t));
                _v$3 !== _p$.a && (_p$.a = _$setProp(_el$10, "style", _v$3, _p$.a));
                return _p$;
              }, {
                e: undefined,
                t: undefined,
                a: undefined
              });
              return _el$6;
            })()
          }), null);
          _$effect(_$p => _$setProp(_el$2, "fg", theme.text.base, _$p));
          return _el$;
        }
      });
    }
  });
}