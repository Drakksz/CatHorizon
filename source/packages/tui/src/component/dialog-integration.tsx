import { use as _$use } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { useTerminalDimensions } from "@opentui/solid";
import { openUrl } from "@opencode/util/open";
import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { createStore } from "solid-js/store";
import { useNewDesigns } from "../config";
import { useClipboard } from "../context/clipboard";
import { useData } from "../context/data";
import { useClient } from "../context/client";
import { Keymap } from "../context/keymap";
import { useLocation } from "../context/location";
import { useTheme } from "../context/theme";
import { DIALOG_INSET, DIALOG_LIST_INSET, DialogBleed, DialogFooter, DialogHeader, DialogLayout, useDialog } from "../ui/dialog";
import { DialogPrompt } from "../ui/dialog-prompt";
import { DialogSelect } from "../ui/dialog-select";
import { Link } from "../ui/link";
import { useToast } from "../ui/toast";
import { errorMessage } from "../util/error";
import { formInitialValues, formLabel, formRows, formSelected, formToggleMultiselect, formValidateValue } from "../util/form";
const INTEGRATION_PRIORITY = {
  opencode: 0,
  "opencode-go": 1,
  openai: 2,
  "github-copilot": 3,
  anthropic: 4,
  google: 5
};
const CANCELLED = Symbol("cancelled");
const CUSTOM = Symbol("custom");
const OPEN = Symbol("open");
const SUBMIT = Symbol("submit");
// Device-flow codes such as "R283-GOUEO"; when present they are copied instead of the URL.
const OAUTH_CODE = /[A-Z0-9]{4}-[A-Z0-9]{4,5}/;
export function integrationOptions(list) {
  return list.toSorted((a, b) => (INTEGRATION_PRIORITY[a.id] ?? 99) - (INTEGRATION_PRIORITY[b.id] ?? 99) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
export function connectMethods(integration) {
  return integration.methods.filter(method => method.type !== "env").toSorted((a, b) => Number(a.type === "key") - Number(b.type === "key"));
}
export function credentialConnections(integration) {
  return integration.connections.filter(connection => connection.type === "credential");
}

// A count keeps several long labels from squeezing the integration name off the row.
export function connectionSummary(integration) {
  const connections = integration.connections;
  if (connections.length > 1) return `${connections.length} connections`;
  const connection = connections[0];
  if (!connection) return "";
  return connection.type === "credential" ? connection.label : `$${connection.name}`;
}
export function DialogIntegration(props = {}) {
  const data = useData();
  const currentLocation = useLocation();
  const dialog = useDialog();
  const theme = useTheme().surface("dialog");
  const location = currentLocation.ref ?? data.location.default();
  // The MCP dialog signs its servers in through `integrationID`; the connect menu leaves them to it.
  const integrations = createMemo(() => integrationOptions(data.location.integration.list(location) ?? []).filter(integration => props.integrationID === undefined ? integration.metadata?.source !== "mcp" : integration.id === props.integrationID));
  createEffect(() => {
    if (!props.autoConnect) return;
    const integration = integrations()[0];
    if (!integration) return;
    const methods = connectMethods(integration);
    if (credentialConnections(integration).length) {
      manageConnections(integration, methods, location, dialog, props.onConnected);
      return;
    }
    selectMethod(integration, methods, location, dialog, props.onConnected);
  });
  const options = createMemo(() => {
    return integrations().map(integration => {
      const methods = connectMethods(integration);
      const credentials = credentialConnections(integration);
      let category = "Services";
      if (integration.id in INTEGRATION_PRIORITY) category = "Popular";
      const status = integration.connections[0]?.status;
      return {
        title: integration.name,
        value: integration.id,
        description: methods.length === 0 ? "Environment only" : undefined,
        footer: status ? "Sign in required →" : connectionSummary(integration) || undefined,
        footerColor: status ? theme.text.feedback.warning.base : undefined,
        category,
        disabled: methods.length === 0 && credentials.length === 0,
        gutter: integration.connections.length > 0 && !status ? () => (() => {
          var _el$ = _$createElement("text");
          _$insertNode(_el$, _$createTextNode(`✓`));
          _$effect(_$p => _$setProp(_el$, "fg", theme.text.feedback.success.base, _$p));
          return _el$;
        })() : undefined,
        onSelect: () => {
          if (credentials.length) return manageConnections(integration, methods, location, dialog, props.onConnected);
          return selectMethod(integration, methods, location, dialog, props.onConnected);
        }
      };
    });
  });
  return _$createComponent(DialogSelect, {
    title: "Connect an integration",
    get options() {
      return options();
    },
    get emptyView() {
      return (() => {
        var _el$3 = _$createElement("box"),
          _el$4 = _$createElement("text");
        _$insertNode(_el$3, _el$4);
        _$setProp(_el$3, "paddingLeft", DIALOG_LIST_INSET);
        _$setProp(_el$3, "paddingRight", DIALOG_LIST_INSET);
        _$insertNode(_el$4, _$createTextNode(`No integrations available`));
        _$effect(_$p => _$setProp(_el$4, "fg", theme.text.muted, _$p));
        return _el$3;
      })();
    },
    get noMatchView() {
      return (() => {
        var _el$6 = _$createElement("box"),
          _el$7 = _$createElement("text");
        _$insertNode(_el$6, _el$7);
        _$setProp(_el$6, "paddingLeft", DIALOG_LIST_INSET);
        _$setProp(_el$6, "paddingRight", DIALOG_LIST_INSET);
        _$insertNode(_el$7, _$createTextNode(`No integrations found`));
        _$effect(_$p => _$setProp(_el$7, "fg", theme.text.muted, _$p));
        return _el$6;
      })();
    }
  });
}
function manageConnections(integration, methods, location, dialog, onConnected) {
  dialog.replace(() => {
    const data = useData();
    const client = useClient();
    const toast = useToast();
    const theme = useTheme().surface("dialog");
    const shortcuts = Keymap.useShortcuts();
    const newDesigns = useNewDesigns();
    const [deleting, setDeleting] = createSignal();
    const [selected, setSelected] = createSignal(methods.length ? "add" : credentialConnections(integration)[0]?.id);
    const current = createMemo(() => data.location.integration.list(location)?.find(item => item.id === integration.id));
    return _$createComponent(DialogSelect, {
      get title() {
        return integration.name;
      },
      get current() {
        return credentialConnections(current() ?? integration)[0]?.id;
      },
      focusCurrent: false,
      preserveSelection: true,
      onMove: option => {
        setSelected(option.value);
        setDeleting(undefined);
      },
      get options() {
        return [...(methods.length ? [{
          title: "Add account",
          value: "add",
          onSelect: () => selectMethod(current() ?? integration, methods, location, dialog, onConnected)
        }] : []), ...credentialConnections(current() ?? integration).toSorted((a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id)).map(connection => {
          const confirming = deleting() === connection.id;
          return {
            title: confirming ? `Press ${shortcuts.get("dialog.integration.delete")} again to confirm` : connection.label,
            value: connection.id,
            footer: connection.status ? "Sign in required →" : undefined,
            footerColor: connection.status ? theme.text.feedback.warning.base : undefined,
            category: "Connected accounts",
            bg: confirming ? theme.background.action.destructive.focused : undefined,
            fg: confirming ? theme.text.action.destructive.focused : undefined,
            onSelect: () => {
              if (connection.status?.url) return void openUrl(connection.status.url).catch(toast.error);
              if (connection.status) return selectMethod(current() ?? integration, methods, location, dialog, onConnected);
              if (credentialConnections(current() ?? integration)[0]?.id === connection.id) return;
              void client.api.credential.activate({
                credentialID: connection.id
              }).catch(toast.error);
            }
          };
        })];
      },
      get actions() {
        return [{
          command: "dialog.integration.rename",
          title: "rename",
          hidden: selected() === "add",
          disabled: option => !option || option.value === "add",
          onTrigger: option => {
            dialog.replace(() => _$createComponent(DialogPrompt, {
              title: "Rename account",
              placeholder: "Account name",
              get value() {
                return credentialConnections(current() ?? integration).find(item => item.id === option.value)?.label;
              },
              onConfirm: value => {
                const label = value.trim();
                if (!label) return;
                void client.api.credential.update({
                  credentialID: option.value,
                  label
                }).then(() => manageConnections(integration, methods, location, dialog, onConnected)).catch(toast.error);
              }
            }));
          }
        }, {
          command: "dialog.integration.delete",
          title: newDesigns() ? "remove account" : "delete",
          hidden: selected() === "add",
          disabled: option => !option || option.value === "add",
          onTrigger: option => {
            if (deleting() !== option.value) return setDeleting(option.value);
            const final = credentialConnections(current() ?? integration).length === 1;
            void client.api.credential.remove({
              credentialID: option.value
            }).then(() => {
              setDeleting(undefined);
              if (!final) return;
              toast.show({
                variant: "success",
                message: `Disconnected ${integration.name}`
              });
              dialog.clear();
            }).catch(error => {
              setDeleting(undefined);
              toast.error(error);
            });
          }
        }];
      }
    });
  });
}
function selectMethod(integration, methods, location, dialog, onConnected) {
  if (methods.length === 1) return openMethod(integration, methods[0], location, dialog, onConnected);
  dialog.replace(() => {
    const newDesigns = useNewDesigns();
    return _$createComponent(DialogSelect, {
      get title() {
        return `Connect ${integration.name}`;
      },
      get renderFilter() {
        return !newDesigns();
      },
      get options() {
        return methods.map(method => ({
          title: method.type === "key" ? method.label ?? "API key" : method.label,
          value: method.type === "key" ? "key" : method.id,
          onSelect: () => openMethod(integration, method, location, dialog, onConnected)
        }));
      }
    });
  });
}
function openMethod(integration, method, location, dialog, onConnected) {
  if (method.type === "key") {
    void beginKey(integration, method, location, dialog, onConnected);
    return;
  }
  if (method.type === "command") {
    dialog.replace(() => _$createComponent(CommandStarting, {
      integration: integration,
      method: method,
      location: location,
      onConnected: onConnected
    }));
    return;
  }
  if (method.type === "external") {
    void beginExternal(integration, method, location, dialog, onConnected);
    return;
  }
  void beginOAuth(integration, method, location, dialog, onConnected);
}
async function beginExternal(integration, method, location, dialog, onConnected) {
  const answer = method.form ? await formAnswer(dialog, method.label, method.form) : undefined;
  if (answer === null) return;
  dialog.replace(() => _$createComponent(ExternalStarting, {
    integration: integration,
    method: method,
    location: location,
    answer: answer,
    onConnected: onConnected
  }));
}
function ExternalStarting(props) {
  const data = useData();
  const dialog = useDialog();
  const client = useClient();
  const toast = useToast();
  onMount(() => {
    void client.api.integration.connect.external({
      integrationID: props.integration.id,
      location: locationQuery(props.location),
      methodID: props.method.id,
      ...(props.answer ? {
        answer: props.answer
      } : {})
    }).then(() => connected(props.integration, props.location, data, dialog, toast, props.onConnected)).catch(cause => {
      toast.show({
        variant: "error",
        message: errorMessage(cause)
      });
      dialog.clear();
    });
  });
  return _$createComponent(OAuthView, {
    get title() {
      return props.method.label;
    },
    message: "Connecting\u2026"
  });
}
async function beginKey(integration, method, location, dialog, onConnected) {
  const answer = method.form ? await formAnswer(dialog, method.label ?? `Connect ${integration.name}`, method.form) : undefined;
  if (answer === null) return;
  dialog.replace(() => _$createComponent(KeyMethod, {
    integration: integration,
    method: method,
    location: location,
    answer: answer,
    onConnected: onConnected
  }));
}
function CommandStarting(props) {
  const dialog = useDialog();
  const client = useClient();
  const toast = useToast();
  let closed = false;
  let handedOff = false;
  onMount(() => {
    void client.api.integration.command.connect({
      integrationID: props.integration.id,
      methodID: props.method.id,
      location: locationQuery(props.location)
    }).then(result => {
      if (closed) {
        void client.api.integration.command.cancel({
          integrationID: props.integration.id,
          attemptID: result.data.attemptID,
          location: locationQuery(props.location)
        });
        return;
      }
      handedOff = true;
      dialog.replace(() => _$createComponent(CommandPending, {
        get integration() {
          return props.integration;
        },
        get title() {
          return props.method.label;
        },
        get attempt() {
          return result.data;
        },
        get location() {
          return props.location;
        },
        get onConnected() {
          return props.onConnected;
        }
      }));
    }).catch(cause => {
      if (closed) return;
      toast.show({
        variant: "error",
        message: errorMessage(cause)
      });
      dialog.clear();
    });
  });
  onCleanup(() => {
    if (!handedOff) closed = true;
  });
  return _$createComponent(CommandView, {
    get title() {
      return props.method.label;
    },
    output: "",
    message: "Starting command\u2026"
  });
}
function CommandPending(props) {
  const data = useData();
  const dialog = useDialog();
  const client = useClient();
  const toast = useToast();
  const [output, setOutput] = createSignal("");
  let timer;
  let settled = false;
  const poll = () => {
    void client.api.integration.command.status({
      integrationID: props.integration.id,
      attemptID: props.attempt.attemptID,
      location: locationQuery(props.location)
    }).then(result => {
      const status = result.data;
      if (status.status === "pending") {
        setOutput(status.message ?? "");
        timer = setTimeout(poll, 500);
        return;
      }
      settled = true;
      if (status.status === "complete") {
        void connected(props.integration, props.location, data, dialog, toast, props.onConnected);
        return;
      }
      toast.show({
        variant: "error",
        message: status.status === "failed" ? status.message : "Authentication expired"
      });
      dialog.clear();
    }).catch(cause => {
      settled = true;
      toast.show({
        variant: "error",
        message: errorMessage(cause)
      });
      dialog.clear();
    });
  };
  onMount(poll);
  onCleanup(() => {
    if (timer) clearTimeout(timer);
    if (settled) return;
    void client.api.integration.command.cancel({
      integrationID: props.integration.id,
      attemptID: props.attempt.attemptID,
      location: locationQuery(props.location)
    });
  });
  return _$createComponent(CommandView, {
    get title() {
      return props.title;
    },
    get output() {
      return output();
    },
    message: "Waiting for command to finish\u2026"
  });
}
function CommandView(props) {
  const dialog = useDialog();
  const theme = useTheme().surface("dialog");
  const overlayTheme = useTheme();
  onMount(() => dialog.setSize("large"));
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        get title() {
          return props.title;
        },
        closeLabel: "esc close"
      });
    },
    get children() {
      var _el$9 = _$createElement("box"),
        _el$10 = _$createElement("text");
      _$insertNode(_el$9, _el$10);
      _$setProp(_el$9, "gap", 1);
      _$insert(_el$9, _$createComponent(DialogBleed, {
        get children() {
          var _el$0 = _$createElement("box"),
            _el$1 = _$createElement("text");
          _$insertNode(_el$0, _el$1);
          _$setProp(_el$0, "paddingLeft", DIALOG_INSET);
          _$setProp(_el$0, "paddingRight", DIALOG_INSET);
          _$setProp(_el$0, "paddingTop", 1);
          _$setProp(_el$0, "paddingBottom", 1);
          _$insert(_el$1, () => props.output.trim());
          _$effect(_p$ => {
            var _v$ = overlayTheme.background.raised.high,
              _v$2 = overlayTheme.text.base;
            _v$ !== _p$.e && (_p$.e = _$setProp(_el$0, "backgroundColor", _v$, _p$.e));
            _v$2 !== _p$.t && (_p$.t = _$setProp(_el$1, "fg", _v$2, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$0;
        }
      }), _el$10);
      _$insert(_el$10, () => props.message);
      _$effect(_$p => _$setProp(_el$10, "fg", theme.text.muted, _$p));
      return _el$9;
    }
  });
}
function KeyMethod(props) {
  const data = useData();
  const dialog = useDialog();
  const client = useClient();
  const toast = useToast();
  const theme = useTheme().surface("dialog");
  const [error, setError] = createSignal();
  return _$createComponent(DialogPrompt, {
    get title() {
      return props.method.label ?? `Connect ${props.integration.name}`;
    },
    placeholder: "API key",
    onConfirm: key => {
      if (!key) return;
      void client.api.integration.connect.key({
        integrationID: props.integration.id,
        location: locationQuery(props.location),
        key,
        ...(props.answer ? {
          answer: props.answer
        } : {})
      }).then(() => connected(props.integration, props.location, data, dialog, toast, props.onConnected)).catch(cause => setError(errorMessage(cause)));
    },
    description: () => _$createComponent(Show, {
      get when() {
        return error();
      },
      children: value => (() => {
        var _el$11 = _$createElement("text");
        _$insert(_el$11, value);
        _$effect(_$p => _$setProp(_el$11, "fg", theme.text.feedback.error.base, _$p));
        return _el$11;
      })()
    })
  });
}
async function beginOAuth(integration, method, location, dialog, onConnected) {
  const answer = method.form ? await formAnswer(dialog, method.label, method.form) : undefined;
  if (answer === null) return;
  dialog.replace(() => _$createComponent(OAuthStarting, {
    integration: integration,
    method: method,
    location: location,
    answer: answer,
    onConnected: onConnected
  }));
}
function OAuthStarting(props) {
  const dialog = useDialog();
  const client = useClient();
  const toast = useToast();
  onMount(() => {
    void client.api.integration.oauth.connect({
      integrationID: props.integration.id,
      location: locationQuery(props.location),
      methodID: props.method.id,
      ...(props.answer ? {
        answer: props.answer
      } : {})
    }).then(result => {
      if (result.data.mode === "code") {
        dialog.replace(() => _$createComponent(OAuthCode, {
          get integration() {
            return props.integration;
          },
          get title() {
            return props.method.label;
          },
          get attempt() {
            return result.data;
          },
          get location() {
            return props.location;
          },
          get onConnected() {
            return props.onConnected;
          }
        }));
        return;
      }
      dialog.replace(() => _$createComponent(OAuthAuto, {
        get integration() {
          return props.integration;
        },
        get title() {
          return props.method.label;
        },
        get attempt() {
          return result.data;
        },
        get location() {
          return props.location;
        },
        get onConnected() {
          return props.onConnected;
        }
      }));
    }).catch(cause => {
      toast.show({
        variant: "error",
        message: errorMessage(cause)
      });
      dialog.clear();
    });
  });
  return _$createComponent(OAuthView, {
    get title() {
      return props.method.label;
    },
    message: "Starting authorization\u2026"
  });
}
function OAuthAuto(props) {
  const data = useData();
  const dialog = useDialog();
  const client = useClient();
  const toast = useToast();
  const clipboard = useClipboard();
  const newDesigns = useNewDesigns();
  const theme = useTheme().surface("dialog");
  let timer;
  let settled = false;
  const open = () => {
    openUrl(props.attempt.url).catch(() => toast.show({
      message: "Could not open the browser. Copy the URL and continue manually.",
      variant: "error"
    }));
  };
  const copy = () => {
    const value = props.attempt.instructions.match(OAUTH_CODE)?.[0] ?? props.attempt.url;
    clipboard.write(value).then(() => toast.show({
      message: "Copied to clipboard",
      variant: "info"
    })).catch(toast.error);
  };
  const [error, setError] = createSignal();
  const paste = value => {
    if (!value.trim()) return open();
    setError(undefined);
    void client.api.integration.oauth.complete({
      integrationID: props.integration.id,
      attemptID: props.attempt.attemptID,
      location: locationQuery(props.location),
      code: value
    }).catch(cause => setError(errorMessage(cause)));
  };
  Keymap.createLayer(() => ({
    mode: "modal",
    // The paste prompt owns typing and Enter.
    enabled: !props.attempt.paste,
    commands: [{
      bind: newDesigns() ? "return" : "o",
      title: "Open authorization URL",
      group: "Dialog",
      run: open
    }, {
      bind: "c",
      title: "Copy authorization details",
      group: "Dialog",
      run: copy
    }]
  }));
  const poll = () => {
    void client.api.integration.oauth.status({
      integrationID: props.integration.id,
      attemptID: props.attempt.attemptID,
      location: locationQuery(props.location)
    }).then(result => {
      const status = result.data;
      if (status.status === "pending") {
        timer = setTimeout(poll, 500);
        return;
      }
      settled = true;
      if (status.status === "complete") {
        void connected(props.integration, props.location, data, dialog, toast, props.onConnected);
        return;
      }
      toast.show({
        variant: "error",
        message: status.status === "failed" ? status.message : "Authorization expired"
      });
      dialog.clear();
    }).catch(cause => {
      settled = true;
      toast.show({
        variant: "error",
        message: errorMessage(cause)
      });
      dialog.clear();
    });
  };
  onMount(poll);
  onCleanup(() => {
    if (timer) clearTimeout(timer);
    if (settled) return;
    void client.api.integration.oauth.cancel({
      integrationID: props.integration.id,
      attemptID: props.attempt.attemptID,
      location: locationQuery(props.location)
    });
  });
  return _$createComponent(Show, {
    get when() {
      return props.attempt.paste;
    },
    get fallback() {
      return _$createComponent(OAuthView, {
        get title() {
          return props.title;
        },
        get url() {
          return props.attempt.url;
        },
        get instructions() {
          return props.attempt.instructions;
        },
        message: "Waiting for authorization\u2026",
        onCopy: copy,
        onOpen: open
      });
    },
    get children() {
      return _$createComponent(DialogPrompt, {
        get title() {
          return props.title;
        },
        placeholder: "Redirect URL",
        onConfirm: paste,
        actions: [{
          title: "copy link",
          command: "dialog.integration.copy",
          commandTitle: "Copy authorization link",
          onTrigger: copy
        }],
        description: () => (() => {
          var _el$12 = _$createElement("box"),
            _el$13 = _$createElement("text"),
            _el$14 = _$createElement("text");
          _$insertNode(_el$12, _el$13);
          _$insertNode(_el$12, _el$14);
          _$setProp(_el$12, "gap", 1);
          _$insert(_el$13, () => props.attempt.instructions);
          _$insert(_el$12, _$createComponent(Link, {
            get href() {
              return props.attempt.url;
            },
            get fg() {
              return theme.markdown.link;
            }
          }), _el$14);
          _$insertNode(_el$14, _$createTextNode(`Waiting for authorization… Press enter to open the link. If the browser can't reach this machine, paste the URL it was redirected to.`));
          _$insert(_el$12, _$createComponent(Show, {
            get when() {
              return error();
            },
            children: value => (() => {
              var _el$16 = _$createElement("text");
              _$insert(_el$16, value);
              _$effect(_$p => _$setProp(_el$16, "fg", theme.text.feedback.error.base, _$p));
              return _el$16;
            })()
          }), null);
          _$effect(_p$ => {
            var _v$3 = theme.text.muted,
              _v$4 = theme.text.muted;
            _v$3 !== _p$.e && (_p$.e = _$setProp(_el$13, "fg", _v$3, _p$.e));
            _v$4 !== _p$.t && (_p$.t = _$setProp(_el$14, "fg", _v$4, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$12;
        })()
      });
    }
  });
}
function OAuthCode(props) {
  const data = useData();
  const dialog = useDialog();
  const client = useClient();
  const toast = useToast();
  const theme = useTheme().surface("dialog");
  const [error, setError] = createSignal();
  let settled = false;
  onCleanup(() => {
    if (settled) return;
    void client.api.integration.oauth.cancel({
      integrationID: props.integration.id,
      attemptID: props.attempt.attemptID,
      location: locationQuery(props.location)
    });
  });
  return _$createComponent(DialogPrompt, {
    get title() {
      return props.title;
    },
    placeholder: "Authorization code",
    onConfirm: code => {
      if (!code) return;
      void client.api.integration.oauth.complete({
        integrationID: props.integration.id,
        attemptID: props.attempt.attemptID,
        location: locationQuery(props.location),
        code
      }).then(() => {
        settled = true;
        return connected(props.integration, props.location, data, dialog, toast, props.onConnected);
      }).catch(cause => setError(errorMessage(cause)));
    },
    description: () => (() => {
      var _el$17 = _$createElement("box"),
        _el$18 = _$createElement("text");
      _$insertNode(_el$17, _el$18);
      _$setProp(_el$17, "gap", 1);
      _$insert(_el$18, () => props.attempt.instructions);
      _$insert(_el$17, _$createComponent(Link, {
        get href() {
          return props.attempt.url;
        },
        get fg() {
          return theme.markdown.link;
        }
      }), null);
      _$insert(_el$17, _$createComponent(Show, {
        get when() {
          return error();
        },
        children: value => (() => {
          var _el$19 = _$createElement("text");
          _$insert(_el$19, value);
          _$effect(_$p => _$setProp(_el$19, "fg", theme.text.feedback.error.base, _$p));
          return _el$19;
        })()
      }), null);
      _$effect(_$p => _$setProp(_el$18, "fg", theme.text.muted, _$p));
      return _el$17;
    })()
  });
}
function OAuthView(props) {
  const theme = useTheme().surface("dialog");
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        get title() {
          return props.title;
        }
      });
    },
    get footer() {
      return {
        actions: {
          primary: [...(props.onCopy ? [{
            title: props.instructions?.match(OAUTH_CODE) ? "copy code" : "copy link",
            key: "c",
            onTrigger: props.onCopy
          }] : []), ...(props.onOpen ? [{
            title: "open link",
            key: "enter",
            onTrigger: props.onOpen
          }] : [])]
        }
      };
    },
    get legacyFooter() {
      return _$createComponent(DialogFooter, {
        get actions() {
          return {
            secondary: [...(props.onOpen ? [{
              title: "open",
              key: "o"
            }] : []), ...(props.onCopy ? [{
              title: "copy",
              key: "c"
            }] : [])]
          };
        }
      });
    },
    get children() {
      var _el$20 = _$createElement("box"),
        _el$21 = _$createElement("text");
      _$insertNode(_el$20, _el$21);
      _$setProp(_el$20, "gap", 1);
      _$insert(_el$20, _$createComponent(Show, {
        get when() {
          return props.url;
        },
        children: url => (() => {
          var _el$22 = _$createElement("box");
          _$setProp(_el$22, "gap", 1);
          _$insert(_el$22, _$createComponent(Link, {
            get href() {
              return url();
            },
            get fg() {
              return theme.markdown.link;
            }
          }), null);
          _$insert(_el$22, _$createComponent(Show, {
            get when() {
              return props.instructions;
            },
            children: instructions => (() => {
              var _el$23 = _$createElement("text");
              _$insert(_el$23, instructions);
              _$effect(_$p => _$setProp(_el$23, "fg", theme.text.muted, _$p));
              return _el$23;
            })()
          }), null);
          return _el$22;
        })()
      }), _el$21);
      _$insert(_el$21, () => props.message);
      _$effect(_$p => _$setProp(_el$21, "fg", theme.text.muted, _$p));
      return _el$20;
    }
  });
}
async function formAnswer(dialog, title, fields) {
  const answer = {};
  for (const field of fields) {
    if (!active(field, answer)) continue;
    const value = field.type !== "external" && field.hidden ? field.default : await fieldAnswer(dialog, title, field);
    if (value === CANCELLED) return null;
    if (value !== undefined) answer[field.key] = value;
  }
  return answer;
}
function active(field, answer) {
  if (field.type === "external" || !field.when) return true;
  return field.when.every(when => {
    const value = answer[when.key];
    if (value === undefined) return false;
    const hit = Array.isArray(value) ? value.includes(String(when.value)) : value === when.value;
    return when.op === "eq" ? hit : !hit;
  });
}
function fieldAnswer(dialog, title, field) {
  if (field.type === "external") return externalAnswer(dialog, title, field);
  if (field.type === "multiselect") return multiselectAnswer(dialog, title, field);
  if (field.type === "boolean" || field.type === "string" && field.options) {
    return selectAnswer(dialog, title, field);
  }
  return textAnswer(dialog, title, field);
}
async function selectAnswer(dialog, title, field) {
  if (field.type === "string" && field.custom) return new Promise(resolve => {
    dialog.replace(() => _$createComponent(StringChoiceField, {
      field: field,
      onSubmit: resolve
    }), () => resolve(CANCELLED));
  });
  const options = field.type === "boolean" ? field.default === false ? [{
    title: "No",
    value: false
  }, {
    title: "Yes",
    value: true
  }] : [{
    title: "Yes",
    value: true
  }, {
    title: "No",
    value: false
  }] : (field.options ?? []).map(option => ({
    title: option.label,
    value: option.value,
    description: option.description
  }));
  return new Promise(resolve => {
    dialog.replace(() => _$createComponent(DialogSelect, {
      get title() {
        return formLabel(field) || title;
      },
      get options() {
        return [...options, ...(!field.required ? [{
          title: "Skip",
          value: undefined
        }] : [])];
      },
      get current() {
        return _$memo(() => field.type === "string")() ? field.default : undefined;
      },
      onSelect: option => resolve(option.value)
    }), () => resolve(CANCELLED));
  });
}
function StringChoiceField(props) {
  const dialog = useDialog();
  const theme = useTheme().surface("dialog");
  const dimensions = useTerminalDimensions();
  const rows = formRows(props.field);
  const count = rows.length + (props.field.required ? 1 : 2);
  const [store, setStore] = createStore({
    selected: formSelected(props.field, props.field.default),
    editing: false,
    text: formInitialValues([props.field]).custom[props.field.key] ?? "",
    error: ""
  });
  const [textarea, setTextarea] = createSignal();
  let scroll;
  createEffect(() => {
    const row = scroll?.getChildren()[store.selected];
    if (row) scroll?.scrollChildIntoView(row.id);
  });
  const fg = index => store.selected === index ? theme.text.formfield.focused : theme.text.formfield.base;
  const submit = value => {
    const invalid = formValidateValue(props.field, value);
    if (invalid) return setStore("error", invalid);
    props.onSubmit(value);
  };
  const select = index => {
    setStore({
      selected: index,
      error: ""
    });
    if (index === rows.length) return setStore("editing", true);
    submit(index < rows.length ? String(rows[index].value) : undefined);
  };
  const back = () => setStore({
    editing: false,
    text: textarea()?.plainText ?? store.text,
    error: ""
  });
  Keymap.createLayer(() => ({
    mode: "modal",
    enabled: !store.editing,
    commands: [{
      id: "dialog.select.prev",
      title: "Previous answer",
      group: "Form",
      run: () => setStore("selected", (store.selected + count - 1) % count)
    }, {
      id: "dialog.select.next",
      title: "Next answer",
      group: "Form",
      run: () => setStore("selected", (store.selected + 1) % count)
    }, {
      id: "dialog.select.submit",
      title: "Select answer",
      group: "Form",
      run: () => select(store.selected)
    }]
  }));
  Keymap.createLayer(() => ({
    mode: "modal",
    priority: 1,
    target: textarea,
    enabled: store.editing,
    commands: [{
      id: "dialog.prompt.submit",
      title: "Submit answer",
      group: "Form",
      run: () => submit(textarea()?.plainText.trim() || undefined)
    }, {
      bind: "escape",
      title: "Back to answers",
      group: "Form",
      run: back
    }]
  }));
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        get title() {
          return formLabel(props.field);
        },
        onClose: () => store.editing ? back() : dialog.clear()
      });
    },
    get footer() {
      return {
        actions: {
          secondary: store.editing ? [{
            title: "submit",
            key: "enter",
            onTrigger: () => submit(textarea()?.plainText.trim() || undefined)
          }, {
            title: "back",
            key: "esc",
            onTrigger: back
          }] : [{
            title: "select",
            key: "↑/↓"
          }, {
            title: "confirm",
            key: "enter",
            onTrigger: () => select(store.selected)
          }, {
            title: "cancel",
            key: "esc",
            onTrigger: () => dialog.clear()
          }]
        }
      };
    },
    get children() {
      var _el$24 = _$createElement("box"),
        _el$25 = _$createElement("scrollbox"),
        _el$26 = _$createElement("box"),
        _el$27 = _$createElement("text"),
        _el$28 = _$createTextNode(`.`);
      _$insertNode(_el$24, _el$25);
      _$setProp(_el$24, "gap", 1);
      _$insert(_el$24, _$createComponent(Show, {
        get when() {
          return props.field.description;
        },
        children: description => (() => {
          var _el$32 = _$createElement("text");
          _$insert(_el$32, description);
          _$effect(_$p => _$setProp(_el$32, "fg", theme.text.muted, _$p));
          return _el$32;
        })()
      }), _el$25);
      _$insertNode(_el$25, _el$26);
      _$use(value => {
        scroll = value;
      }, _el$25);
      _$setProp(_el$25, "gap", 1);
      _$setProp(_el$25, "scrollbarOptions", {
        visible: false
      });
      _$insert(_el$25, _$createComponent(For, {
        each: rows,
        children: (row, index) => (() => {
          var _el$33 = _$createElement("box"),
            _el$34 = _$createElement("text"),
            _el$35 = _$createTextNode(`. `);
          _$insertNode(_el$33, _el$34);
          _$setProp(_el$33, "onMouseUp", () => select(index()));
          _$insertNode(_el$34, _el$35);
          _$insert(_el$34, () => index() + 1, _el$35);
          _$insert(_el$34, () => row.label, null);
          _$insert(_el$33, _$createComponent(Show, {
            get when() {
              return row.description;
            },
            children: description => (() => {
              var _el$36 = _$createElement("box"),
                _el$37 = _$createElement("text");
              _$insertNode(_el$36, _el$37);
              _$setProp(_el$36, "paddingLeft", 3);
              _$insert(_el$37, description);
              _$effect(_$p => _$setProp(_el$37, "fg", theme.text.muted, _$p));
              return _el$36;
            })()
          }), null);
          _$effect(_$p => _$setProp(_el$34, "fg", fg(index()), _$p));
          return _el$33;
        })()
      }), _el$26);
      _$insertNode(_el$26, _el$27);
      _$setProp(_el$26, "flexDirection", "row");
      _$setProp(_el$26, "gap", 1);
      _$setProp(_el$26, "onMouseUp", () => select(rows.length));
      _$insertNode(_el$27, _el$28);
      _$insert(_el$27, () => rows.length + 1, _el$28);
      _$insert(_el$26, _$createComponent(Show, {
        get when() {
          return store.editing;
        },
        get fallback() {
          return (() => {
            var _el$38 = _$createElement("text");
            _$insert(_el$38, () => store.text || "Type your own answer");
            _$effect(_$p => _$setProp(_el$38, "fg", fg(rows.length), _$p));
            return _el$38;
          })();
        },
        get children() {
          var _el$29 = _$createElement("textarea");
          _$use(value => {
            setTextarea(value);
            value.traits = {
              status: "ANSWER"
            };
            queueMicrotask(() => {
              if (value.isDestroyed) return;
              value.focus();
              value.gotoLineEnd();
            });
          }, _el$29);
          _$setProp(_el$29, "height", 1);
          _$setProp(_el$29, "flexGrow", 1);
          _$setProp(_el$29, "wrapMode", "none");
          _$setProp(_el$29, "onContentChange", () => {
            const text = textarea()?.plainText ?? "";
            setStore("text", text);
            if (store.error && !formValidateValue(props.field, text.trim() || undefined)) setStore("error", "");
          });
          _$effect(_p$ => {
            var _v$5 = store.text,
              _v$6 = props.field.placeholder ?? "Type your own answer",
              _v$7 = theme.text.muted,
              _v$8 = theme.text.formfield.focused,
              _v$9 = theme.text.formfield.focused,
              _v$0 = theme.text.formfield.focused;
            _v$5 !== _p$.e && (_p$.e = _$setProp(_el$29, "initialValue", _v$5, _p$.e));
            _v$6 !== _p$.t && (_p$.t = _$setProp(_el$29, "placeholder", _v$6, _p$.t));
            _v$7 !== _p$.a && (_p$.a = _$setProp(_el$29, "placeholderColor", _v$7, _p$.a));
            _v$8 !== _p$.o && (_p$.o = _$setProp(_el$29, "textColor", _v$8, _p$.o));
            _v$9 !== _p$.i && (_p$.i = _$setProp(_el$29, "focusedTextColor", _v$9, _p$.i));
            _v$0 !== _p$.n && (_p$.n = _$setProp(_el$29, "cursorColor", _v$0, _p$.n));
            return _p$;
          }, {
            e: undefined,
            t: undefined,
            a: undefined,
            o: undefined,
            i: undefined,
            n: undefined
          });
          return _el$29;
        }
      }), null);
      _$insert(_el$25, _$createComponent(Show, {
        get when() {
          return !props.field.required;
        },
        get children() {
          var _el$30 = _$createElement("text"),
            _el$31 = _$createTextNode(`. Skip`);
          _$insertNode(_el$30, _el$31);
          _$setProp(_el$30, "onMouseUp", () => select(rows.length + 1));
          _$insert(_el$30, () => rows.length + 2, _el$31);
          _$effect(_$p => _$setProp(_el$30, "fg", fg(rows.length + 1), _$p));
          return _el$30;
        }
      }), null);
      _$insert(_el$24, _$createComponent(Show, {
        get when() {
          return store.error;
        },
        children: error => (() => {
          var _el$39 = _$createElement("text");
          _$insert(_el$39, error);
          _$effect(_$p => _$setProp(_el$39, "fg", theme.text.feedback.error.base, _$p));
          return _el$39;
        })()
      }), null);
      _$effect(_p$ => {
        var _v$1 = Math.min(count + rows.filter(row => row.description).length, Math.max(3, Math.floor(dimensions().height / 2) - 6)),
          _v$10 = fg(rows.length);
        _v$1 !== _p$.e && (_p$.e = _$setProp(_el$25, "height", _v$1, _p$.e));
        _v$10 !== _p$.t && (_p$.t = _$setProp(_el$27, "fg", _v$10, _p$.t));
        return _p$;
      }, {
        e: undefined,
        t: undefined
      });
      return _el$24;
    }
  });
}
function textAnswer(dialog, title, field, initial = field.default === undefined ? undefined : String(field.default)) {
  return new Promise(resolve => {
    dialog.replace(() => {
      const theme = useTheme().surface("dialog");
      const [error, setError] = createSignal();
      return _$createComponent(DialogPrompt, {
        get title() {
          return formLabel(field) || title;
        },
        get placeholder() {
          return _$memo(() => field.type === "string")() ? field.placeholder : undefined;
        },
        value: initial,
        onConfirm: input => {
          const text = input.trim();
          const value = text === "" && !field.required ? undefined : field.type === "string" ? text : Number(text);
          const invalid = formValidateValue(field, value);
          if (invalid) {
            setError(invalid);
            return;
          }
          resolve(value);
        },
        description: () => (() => {
          var _el$40 = _$createElement("box");
          _$setProp(_el$40, "gap", 1);
          _$insert(_el$40, _$createComponent(Show, {
            get when() {
              return field.description;
            },
            children: description => (() => {
              var _el$41 = _$createElement("text");
              _$insert(_el$41, description);
              _$effect(_$p => _$setProp(_el$41, "fg", theme.text.muted, _$p));
              return _el$41;
            })()
          }), null);
          _$insert(_el$40, _$createComponent(Show, {
            get when() {
              return error();
            },
            children: value => (() => {
              var _el$42 = _$createElement("text");
              _$insert(_el$42, value);
              _$effect(_$p => _$setProp(_el$42, "fg", theme.text.feedback.error.base, _$p));
              return _el$42;
            })()
          }), null);
          return _el$40;
        })()
      });
    }, () => resolve(CANCELLED));
  });
}
async function multiselectAnswer(dialog, title, field) {
  const selected = field.default ? [...field.default] : [];
  while (true) {
    const invalid = formValidateValue(field, selected);
    const choice = await new Promise(resolve => {
      dialog.replace(() => _$createComponent(DialogSelect, {
        get title() {
          return formLabel(field) || title;
        },
        get options() {
          return [...field.options.map(option => ({
            title: `[${selected.includes(option.value) ? "x" : " "}] ${option.label}`,
            value: option.value,
            description: option.description,
            disabled: !selected.includes(option.value) && field.maxItems !== undefined && selected.length >= field.maxItems
          })), ...(field.custom ? [{
            title: "Type your own answer",
            value: CUSTOM
          }] : []), {
            title: "Continue",
            value: SUBMIT,
            description: invalid,
            disabled: invalid !== undefined
          }];
        },
        onSelect: option => resolve(option.value)
      }), () => resolve(CANCELLED));
    });
    if (choice === CANCELLED) return CANCELLED;
    if (choice === SUBMIT) return selected;
    if (choice === CUSTOM) {
      const value = await customAnswer(dialog, title, field);
      if (value === CANCELLED) return CANCELLED;
      if (value && !selected.includes(value)) selected.push(value);
      continue;
    }
    selected.splice(0, selected.length, ...formToggleMultiselect(selected, choice));
  }
}
function customAnswer(dialog, title, field) {
  return new Promise(resolve => {
    dialog.replace(() => _$createComponent(DialogPrompt, {
      get title() {
        return formLabel(field) || title;
      },
      placeholder: "Type your own answer",
      onConfirm: value => {
        if (value) resolve(value);
      }
    }), () => resolve(CANCELLED));
  });
}
async function externalAnswer(dialog, title, field) {
  let opened = false;
  while (true) {
    const choice = await new Promise(resolve => {
      dialog.replace(() => _$createComponent(DialogSelect, {
        get title() {
          return formLabel(field) || title;
        },
        get options() {
          return [{
            title: opened ? "Open link again" : "Open link",
            value: OPEN,
            description: field.url
          }, {
            title: "I finished",
            value: true,
            description: field.description,
            disabled: !opened
          }];
        },
        onSelect: option => resolve(option.value)
      }), () => resolve(CANCELLED));
    });
    if (choice === CANCELLED) return CANCELLED;
    if (choice === true) return true;
    const result = await new Promise(resolve => {
      dialog.replace(() => _$createComponent(OAuthView, {
        get title() {
          return formLabel(field) || title;
        },
        message: "Opening link\u2026"
      }), () => resolve(CANCELLED));
      void openUrl(field.url).then(() => resolve(true), () => resolve(false));
    });
    if (result === CANCELLED) return CANCELLED;
    opened ||= result;
  }
}
async function connected(integration, location, data, dialog, toast, onConnected) {
  data.location.integration.invalidate(location);
  data.location.model.invalidate(location);
  data.location.provider.invalidate(location);
  await Promise.all([data.location.integration.sync(location), data.location.model.sync(location), data.location.provider.sync(location)]);
  toast.show({
    variant: "success",
    message: `Connected ${integration.name}`
  });
  if (onConnected) {
    onConnected(providerID(data, location, integration.id));
    return;
  }
  dialog.clear();
}
function providerID(data, location, integrationID) {
  const models = data.location.model.list(location) ?? [];
  const matches = (data.location.provider.list(location) ?? []).filter(provider => provider.integrationID === integrationID || provider.id === integrationID);
  return matches.find(provider => models.some(model => model.providerID === provider.id && model.status !== "deprecated"))?.id ?? matches[0]?.id;
}
function locationQuery(location) {
  return {
    directory: location.directory
  };
}