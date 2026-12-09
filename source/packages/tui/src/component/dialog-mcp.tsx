import { memo as _$memo } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createEffect, createMemo, createSignal, Show } from "solid-js";
import { useData } from "../context/data";
import { useClient } from "../context/client";
import { pipe, sortBy } from "remeda";
import { DialogSelect } from "../ui/dialog-select";
import { useDialog } from "../ui/dialog";
import { useTheme } from "../context/theme";
import { TextAttributes } from "@opentui/core";
import { useToast } from "../ui/toast";
import { DialogErrorDetails } from "./dialog-error-details";
import { DialogIntegration } from "./dialog-integration";
import { useLocation } from "../context/location";
function statusError(status) {
  if (status.status === "failed" || status.status === "needs_auth") return status.error;
  return undefined;
}
function Status(props) {
  if (props.loading || props.status.status === "pending") {
    return "Connecting \u2026";
  }
  if (props.status.status === "connected") {
    return (() => {
      var _el$ = _$createElement("span");
      _$insertNode(_el$, _$createTextNode(`Connected ✓`));
      _$effect(_$p => _$setProp(_el$, "style", {
        attributes: TextAttributes.BOLD
      }, _$p));
      return _el$;
    })();
  }
  if (props.status.status === "failed") {
    return "Failed !";
  }
  if (props.status.status === "needs_auth") {
    return "Sign in required \u2192";
  }
  return "Disabled \u25CB";
}
export function DialogMcp(props = {}) {
  const data = useData();
  const dialog = useDialog();
  const client = useClient();
  const location = useLocation();
  const toast = useToast();
  const theme = useTheme().surface("dialog");
  const current = () => location.ref ?? data.location.default();
  const servers = createMemo(() => pipe(data.location.mcp.server.list(current()) ?? [], sortBy(server => server.name)));
  const initial = props.initialServer ? servers().find(server => server.name === props.initialServer) : undefined;
  const [focused, setFocused] = createSignal(props.initialServer);
  const [detail, setDetail] = createSignal(props.details && initial?.status.status === "failed" ? initial : undefined);
  const [loading, setLoading] = createSignal(new Set());
  const statusColor = status => {
    if (status.status === "connected") return theme.text.feedback.success.base;
    if (status.status === "failed") return theme.text.feedback.error.base;
    if (status.status === "needs_auth") return theme.text.feedback.warning.base;
    return theme.text.muted;
  };
  createEffect(() => {
    if (focused()) return;
    const first = servers()[0];
    if (first) setFocused(first.name);
  });
  const options = createMemo(() => {
    const loadingMcp = loading();
    return servers().map(server => {
      const pending = loadingMcp.has(server.name) || server.status.status === "pending";
      return {
        value: server.name,
        title: server.name,
        footer: _$createComponent(Status, {
          get status() {
            return server.status;
          },
          loading: pending
        }),
        footerColor: pending ? theme.text.muted : statusColor(server.status)
      };
    });
  });
  const focusedServer = createMemo(() => servers().find(server => server.name === focused()));
  const toggleTitle = createMemo(() => {
    const status = focusedServer()?.status.status;
    if (status === "connected") return "disconnect";
    if (status === "failed") return "retry";
    if (status === "needs_auth") return "sign in";
    return "connect";
  });
  const focusedError = createMemo(() => {
    const server = focusedServer();
    // Enter starts sign-in for auth-gated integrations instead of showing the auth reason
    if (server?.status.status === "needs_auth" && server.integrationID) return undefined;
    return server ? statusError(server.status) : undefined;
  });
  const select = name => {
    const server = servers().find(entry => entry.name === name);
    if (!server) return;
    if (server.status.status === "needs_auth" && server.integrationID) {
      dialog.replace(() => _$createComponent(DialogIntegration, {
        get integrationID() {
          return server.integrationID;
        },
        autoConnect: true,
        onConnected: () => dialog.replace(() => _$createComponent(DialogMcp, {
          get initialServer() {
            return server.name;
          }
        }))
      }));
      return;
    }
    if (!statusError(server.status)) return;
    setDetail(server);
  };

  // Auth-gated servers enter the integration flow; other inactive states retry the connection.
  // The mcp.status.changed event refreshes the list, so no manual sync is needed.
  const toggle = name => {
    if (loading().has(name)) return;
    const server = servers().find(entry => entry.name === name);
    if (!server || server.status.status === "pending") return;
    if (server.status.status === "needs_auth" && server.integrationID) {
      select(name);
      return;
    }
    setLoading(prev => new Set(prev).add(name));
    const target = current();
    const input = {
      server: name,
      location: {
        directory: target.directory
      }
    };
    const call = server.status.status === "connected" ? client.api.experimental.mcp.disconnect(input) : client.api.experimental.mcp.connect(input);
    void call.catch(toast.error).finally(() => setLoading(prev => {
      const next = new Set(prev);
      next.delete(name);
      return next;
    }));
  };
  return (() => {
    var _el$3 = _$createElement("box");
    _$insert(_el$3, _$createComponent(Show, {
      get when() {
        return detail();
      },
      get fallback() {
        return _$createComponent(DialogSelect, {
          title: "MCP servers",
          searchInTitle: true,
          titlePlaceholder: "Search MCP servers",
          get options() {
            return options();
          },
          preserveSelection: true,
          get focusTarget() {
            return props.initialServer;
          },
          onMove: option => setFocused(option.value),
          onSelect: option => select(option.value),
          get actions() {
            return [{
              title: toggleTitle(),
              command: "dialog.mcp.toggle",
              onTrigger: option => {
                setFocused(option.value);
                toggle(option.value);
              }
            }];
          },
          get footerHints() {
            return focusedError() ? [{
              title: "view error",
              label: "enter",
              group: "primary"
            }] : [];
          }
        });
      },
      children: server => _$createComponent(DialogErrorDetails, {
        get title() {
          return `MCP server: ${server().name}`;
        },
        get error() {
          return statusError(server().status) ?? "Unknown MCP connection error";
        },
        get context() {
          return `Status: ${server().status.status}\nConfiguration: mcp.servers.${server().name}${server().integrationID ? `\nIntegration: ${server().integrationID}` : ""}`;
        },
        onBack: () => {
          setDetail(undefined);
          dialog.setSize("medium");
        }
      })
    }));
    return _el$3;
  })();
}