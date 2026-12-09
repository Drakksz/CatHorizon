import { memo as _$memo } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { CliRenderEvents, TextAttributes } from "@opentui/core";
import { TimeToFirstDraw, useRenderer, useTerminalDimensions } from "@opentui/solid";
import { open } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { createMemo, createResource, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { useClient } from "../context/client";
import { useConfig } from "../config";
import { useData } from "../context/data";
import { useLocation } from "../context/location";
import { useRoute } from "../context/route";
import { Keymap } from "../context/keymap";
import { useTheme, useThemes } from "../context/theme";
import { DevTools } from "../devtools";
import { useDialog } from "../ui/dialog";
import { DialogExperiments } from "./dialog-experiments";
import { usePlugin } from "../plugin/context";
import { errorMessage } from "../util/error";
const graphWidth = 23;
const sampleIntervalMilliseconds = 2_000;
const sampleRetentionMilliseconds = 30_000;
const statusWindowMilliseconds = 6_000;
export function DevToolsBar() {
  const client = useClient();
  const config = useConfig();
  const dialog = useDialog();
  const data = useData();
  const location = useLocation();
  const route = useRoute();
  const plugins = usePlugin();
  const themes = useThemes();
  const keymap = Keymap.use();
  const renderer = useRenderer();
  const dimensions = useTerminalDimensions();
  const {
    current: theme,
    mode,
    supports,
    setMode
  } = themes;
  const elevatedTheme = useTheme();
  const [panel, setPanel] = createSignal();
  const [dumping, setDumping] = createSignal(false);
  const [dumpPath, setDumpPath] = createSignal();
  const [dumpError, setDumpError] = createSignal();
  const [frontendSamples, setFrontendSamples] = createSignal([]);
  const [debugOverlay, setDebugOverlay] = createSignal(renderer.debugOverlay.enabled);
  let focus;
  const connected = createMemo(() => client.connection.status() === "connected");
  const serverIndicator = createMemo(() => connectionIndicator(client.connection.status(), client.connection.attempt()));
  const themePerformance = createMemo(() => DevTools.data().find(group => group.id === "theme-performance")?.entries ?? []);
  const groups = createMemo(() => DevTools.data().filter(group => group.id !== "theme-performance"));
  const [server] = createResource(connected, async () => {
    const info = await client.api.server.info();
    return {
      health: info,
      address: info.urls[0] ? new URL(info.urls[0]).host : "Unknown"
    };
  });
  const close = () => {
    setPanel();
    setTimeout(() => {
      if (panel() || !focus || focus.isDestroyed) return;
      focus.focus();
      focus = null;
    }, 1);
  };
  const toggle = next => {
    if (panel() === next) return close();
    if (!panel()) {
      focus = renderer.currentFocusedRenderable;
      focus?.blur();
    }
    setPanel(next);
  };
  const nextMode = () => mode() === "dark" ? "light" : "dark";
  const canSwitchMode = () => supports(nextMode());
  const runtime = createMemo(() => runtimeStatus(frontendSamples()));
  const timing = () => config.data.debug?.timing ?? false;
  const turnTokens = () => config.data.debug?.turn_tokens ?? false;
  const verboseTurnTokens = () => turnTokens() === "verbose";
  const offEscape = keymap.intercept("key", ({
    event
  }) => {
    if (!panel() || keymap.mode.current() !== "base") return;
    if (event.name !== "escape" && !(event.ctrl && event.name === "c")) return;
    if (renderer.getSelection()?.getSelectedText()) {
      if ((config.data.terminal?.copy ?? (process.platform === "win32" ? "manual" : "select")) !== "select") return;
      renderer.clearSelection();
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    close();
  }, {
    priority: 10
  });
  onCleanup(offEscape);
  const onDebugOverlayToggle = enabled => setDebugOverlay(enabled);
  renderer.on(CliRenderEvents.DEBUG_OVERLAY_TOGGLE, onDebugOverlayToggle);
  onCleanup(() => renderer.off(CliRenderEvents.DEBUG_OVERLAY_TOGGLE, onDebugOverlayToggle));
  onMount(() => {
    const eventLoop = monitorEventLoopDelay({
      resolution: 20
    });
    let frontendCPU = process.cpuUsage();
    let frontendTime = performance.now();
    let frontendReady = false;
    eventLoop.enable();
    const sample = () => {
      const now = performance.now();
      const cpu = process.cpuUsage(frontendCPU);
      frontendCPU = process.cpuUsage();
      setFrontendSamples(samples => [...samples, {
        cpu: frontendReady ? cpuPercent(cpu.user + cpu.system, now - frontendTime) : 0,
        memory: process.memoryUsage().rss,
        delay: eventLoop.percentile(99) / 1_000_000,
        time: now
      }].filter(sample => sample.time >= now - sampleRetentionMilliseconds));
      eventLoop.reset();
      frontendReady = true;
      frontendTime = now;
    };
    sample();
    const timer = setInterval(sample, sampleIntervalMilliseconds);
    onCleanup(() => {
      clearInterval(timer);
      eventLoop.disable();
    });
  });
  async function dump() {
    setDumping(true);
    setDumpPath();
    setDumpError();
    const routeData = route.data;
    const sessionID = routeData.type === "session" ? routeData.sessionID : undefined;
    const info = sessionID ? data.session.get(sessionID) : undefined;
    const sessionLocation = info?.location ?? (location.current ? {
      directory: location.current.directory
    } : undefined);
    const details = server();
    const backend = {
      connected: connected(),
      version: details?.health.version,
      pid: details?.health.pid,
      error: client.connection.error()
    };
    const events = await (sessionID ? (async () => {
      const events = [];
      for await (const event of client.api.experimental.session.log({
        sessionID,
        follow: false
      })) {
        if (event.type !== "log.synced") events.push(event);
      }
      // Durable events stay in aggregate order even when their wall-clock timestamps differ.
      client.connection.internal.history().forEach(event => {
        const index = events.findIndex(item => item.created > event.created);
        if (index === -1) {
          events.push(event);
          return;
        }
        events.splice(index, 0, event);
      });
      return events.slice(-100);
    })().catch(() => client.connection.internal.history()) : Promise.resolve([]));
    const file = path.join(tmpdir(), `opencode-debug-${crypto.randomUUID()}.json`);
    const output = JSON.stringify({
      backend,
      session: sessionID ? {
        ...info,
        id: sessionID,
        projectID: info?.projectID ?? location.current?.project.id,
        location: sessionLocation,
        status: data.session.status(sessionID),
        pending: data.session.pending.list(sessionID),
        inboxIDs: data.session.input.list(sessionID),
        permissions: data.session.permission.list(sessionID) ?? [],
        forms: data.session.form.list(sessionID) ?? []
      } : undefined,
      events,
      mcp: {
        servers: sessionLocation ? data.location.mcp.server.list(sessionLocation) ?? [] : data.location.mcp.server.list() ?? [],
        resources: sessionLocation ? data.location.mcp.resource.list(sessionLocation) ?? [] : data.location.mcp.resource.list() ?? []
      },
      plugins: {
        ready: plugins.ready(),
        list: plugins.list().map(plugin => ({
          name: "id" in plugin ? plugin.id : plugin.target,
          ...plugin
        }))
      },
      theme: {
        name: themes.selected,
        mode: themes.mode()
      }
    }, null, 2) + "\n";
    await open(file, "wx", 0o600).then(handle => handle.writeFile(output).finally(() => handle.close())).then(() => setDumpPath(file), error => setDumpError(errorMessage(error)));
    setDumping(false);
  }
  return (() => {
    var _el$ = _$createElement("box"),
      _el$20 = _$createElement("box");
    _$insertNode(_el$, _el$20);
    _$setProp(_el$, "height", 1);
    _$setProp(_el$, "flexShrink", 0);
    _$setProp(_el$, "flexDirection", "row");
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return panel();
      },
      get children() {
        var _el$2 = _$createElement("box");
        _$setProp(_el$2, "position", "absolute");
        _$setProp(_el$2, "zIndex", 2400);
        _$setProp(_el$2, "left", 0);
        _$setProp(_el$2, "bottom", 1);
        _$setProp(_el$2, "backgroundColor", "transparent");
        _$setProp(_el$2, "onMouseUp", close);
        _$effect(_p$ => {
          var _v$ = dimensions().width,
            _v$2 = Math.max(0, dimensions().height - 1);
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "width", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "height", _v$2, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$2;
      }
    }), _el$20);
    _$insert(_el$, _$createComponent(BarItem, {
      get active() {
        return panel() === "server";
      },
      onClick: () => toggle("server"),
      get children() {
        return [(() => {
          var _el$3 = _$createElement("text");
          _$insert(_el$3, () => serverIndicator().icon);
          _$effect(_$p => _$setProp(_el$3, "fg", panel() === "server" ? theme.text.action.primary.focused : serverIndicator().state === "connected" ? theme.text.feedback.success.base : serverIndicator().state === "disconnected" ? theme.text.feedback.error.base : theme.text.base, _$p));
          return _el$3;
        })(), (() => {
          var _el$4 = _$createElement("text"),
            _el$5 = _$createTextNode(` Server`);
          _$insertNode(_el$4, _el$5);
          _$effect(_$p => _$setProp(_el$4, "fg", panel() === "server" ? theme.text.action.primary.focused : serverIndicator().state === "disconnected" ? theme.text.feedback.error.base : theme.text.muted, _$p));
          return _el$4;
        })(), _$createComponent(Show, {
          get when() {
            return panel() === "server";
          },
          get children() {
            return _$createComponent(PanelBox, {
              get children() {
                return [_$createComponent(PanelTitle, {
                  children: "Server"
                }), _$createComponent(Row, {
                  label: "Status",
                  get value() {
                    return _$memo(() => !!connected())() ? "Connected" : client.connection.status();
                  }
                }), _$createComponent(Show, {
                  get when() {
                    return client.connection.attempt() > 0;
                  },
                  get children() {
                    return _$createComponent(Row, {
                      label: "Reconnect",
                      get value() {
                        return String(client.connection.attempt());
                      }
                    });
                  }
                }), _$createComponent(Show, {
                  get when() {
                    return client.connection.error();
                  },
                  children: error => _$createComponent(Row, {
                    label: "Last error",
                    get value() {
                      return error();
                    }
                  })
                }), _$createComponent(Show, {
                  get when() {
                    return server();
                  },
                  children: value => [_$createComponent(Row, {
                    label: "Version",
                    get value() {
                      return value().health.version;
                    }
                  }), _$createComponent(Row, {
                    label: "PID",
                    get value() {
                      return String(value().health.pid);
                    }
                  }), _$createComponent(Row, {
                    label: "Address",
                    get value() {
                      return value().address;
                    }
                  })]
                }), _$createComponent(Show, {
                  get when() {
                    return server.error;
                  },
                  get children() {
                    var _el$7 = _$createElement("text");
                    _$insertNode(_el$7, _$createTextNode(`Server details unavailable`));
                    _$effect(_$p => _$setProp(_el$7, "fg", elevatedTheme.text.feedback.error.base, _$p));
                    return _el$7;
                  }
                })];
              }
            });
          }
        })];
      }
    }), _el$20);
    _$insert(_el$, _$createComponent(BarItem, {
      get active() {
        return panel() === "ui";
      },
      onClick: () => toggle("ui"),
      get children() {
        return [(() => {
          var _el$9 = _$createElement("text");
          _$insert(_el$9, () => statusIcon(runtime()));
          _$effect(_$p => _$setProp(_el$9, "fg", panel() === "ui" ? theme.text.action.primary.focused : runtime() === "high" ? theme.text.feedback.error.base : theme.text.muted, _$p));
          return _el$9;
        })(), (() => {
          var _el$0 = _$createElement("text"),
            _el$1 = _$createTextNode(` UI`);
          _$insertNode(_el$0, _el$1);
          _$effect(_$p => _$setProp(_el$0, "fg", panel() === "ui" ? theme.text.action.primary.focused : runtime() === "high" ? theme.text.feedback.error.base : theme.text.muted, _$p));
          return _el$0;
        })(), _$createComponent(Show, {
          get when() {
            return panel() === "ui";
          },
          get children() {
            return _$createComponent(PanelBox, {
              get children() {
                return [_$createComponent(PanelTitle, {
                  children: "UI"
                }), _$createComponent(Row, {
                  label: "Status",
                  get value() {
                    return runtime();
                  }
                }), _$createComponent(ProcessStat, {
                  label: "Loop",
                  get values() {
                    return frontendSamples().map(sample => sample.delay);
                  },
                  unit: " ms",
                  decimals: 1
                }), _$createComponent(ProcessStat, {
                  label: "CPU",
                  get values() {
                    return frontendSamples().map(sample => sample.cpu);
                  },
                  unit: "%"
                }), _$createComponent(ProcessStat, {
                  label: "Memory",
                  get values() {
                    return frontendSamples().map(sample => sample.memory / 1024 / 1024);
                  },
                  unit: " MB",
                  decimals: 0
                }), _$createComponent(Action, {
                  onClick: () => renderer.toggleDebugOverlay(),
                  hoverBackground: true,
                  get children() {
                    return [_$memo(() => debugOverlay() ? "[x]" : "[ ]"), " Debug overlay"];
                  }
                })];
              }
            });
          }
        })];
      }
    }), _el$20);
    _$insert(_el$, _$createComponent(BarItem, {
      get active() {
        return panel() === "theme";
      },
      onClick: () => toggle("theme"),
      get children() {
        return [(() => {
          var _el$11 = _$createElement("text");
          _$insertNode(_el$11, _$createTextNode(`Theme`));
          _$effect(_$p => _$setProp(_el$11, "fg", panel() === "theme" ? theme.text.action.primary.focused : theme.text.muted, _$p));
          return _el$11;
        })(), _$createComponent(Show, {
          get when() {
            return panel() === "theme";
          },
          get children() {
            return _$createComponent(PanelBox, {
              get children() {
                return [_$createComponent(PanelTitle, {
                  children: "Theme"
                }), _$createComponent(Row, {
                  label: "Name",
                  get value() {
                    return themes.selected;
                  }
                }), _$createComponent(Row, {
                  label: "Mode",
                  get value() {
                    return mode();
                  }
                }), _$createComponent(For, {
                  get each() {
                    return themePerformance();
                  },
                  children: entry => _$createComponent(Row, {
                    get label() {
                      return entry.key;
                    },
                    get value() {
                      return String(entry.value);
                    }
                  })
                }), _$createComponent(Show, {
                  get when() {
                    return canSwitchMode();
                  },
                  get children() {
                    return _$createComponent(Action, {
                      onClick: () => setMode(nextMode()),
                      hoverBackground: true,
                      get children() {
                        return ["Switch to ", _$memo(() => nextMode())];
                      }
                    });
                  }
                })];
              }
            });
          }
        })];
      }
    }), _el$20);
    _$insert(_el$, _$createComponent(BarItem, {
      get active() {
        return panel() === "tools";
      },
      onClick: () => toggle("tools"),
      get children() {
        return [(() => {
          var _el$13 = _$createElement("text");
          _$insertNode(_el$13, _$createTextNode(`Tools`));
          _$effect(_$p => _$setProp(_el$13, "fg", panel() === "tools" ? theme.text.action.primary.focused : theme.text.muted, _$p));
          return _el$13;
        })(), _$createComponent(Show, {
          get when() {
            return panel() === "tools";
          },
          get children() {
            return _$createComponent(PanelBox, {
              get children() {
                return [_$createComponent(PanelTitle, {
                  children: "Tools"
                }), _$createComponent(Action, {
                  onClick: () => void dump(),
                  get disabled() {
                    return dumping();
                  },
                  hoverBackground: true,
                  get children() {
                    return dumping() ? "Writing debug snapshot…" : "Write debug snapshot";
                  }
                }), _$createComponent(Show, {
                  get when() {
                    return dumpPath();
                  },
                  children: file => (() => {
                    var _el$21 = _$createElement("text");
                    _$setProp(_el$21, "wrapMode", "word");
                    _$insert(_el$21, file);
                    _$effect(_$p => _$setProp(_el$21, "fg", elevatedTheme.text.muted, _$p));
                    return _el$21;
                  })()
                }), _$createComponent(Show, {
                  get when() {
                    return dumpError();
                  },
                  children: error => (() => {
                    var _el$22 = _$createElement("text");
                    _$setProp(_el$22, "wrapMode", "word");
                    _$insert(_el$22, error);
                    _$effect(_$p => _$setProp(_el$22, "fg", elevatedTheme.text.feedback.error.base, _$p));
                    return _el$22;
                  })()
                }), (() => {
                  var _el$15 = _$createElement("box"),
                    _el$16 = _$createElement("text");
                  _$insertNode(_el$15, _el$16);
                  _$setProp(_el$15, "marginTop", 1);
                  _$insertNode(_el$16, _$createTextNode(`Render`));
                  _$insert(_el$15, _$createComponent(Action, {
                    onClick: () => void config.update(draft => {
                      draft.debug = {
                        ...draft.debug,
                        timing: !timing()
                      };
                    }),
                    hoverBackground: true,
                    get children() {
                      return [_$memo(() => timing() ? "[x]" : "[ ]"), " Time to first draw"];
                    }
                  }), null);
                  _$insert(_el$15, _$createComponent(Action, {
                    onClick: () => void config.update(draft => {
                      draft.debug = {
                        ...draft.debug,
                        turn_tokens: !turnTokens()
                      };
                    }),
                    hoverBackground: true,
                    get children() {
                      return [_$memo(() => turnTokens() ? "[x]" : "[ ]"), " Turn token usage"];
                    }
                  }), null);
                  _$insert(_el$15, _$createComponent(Show, {
                    get when() {
                      return Boolean(turnTokens());
                    },
                    get children() {
                      return _$createComponent(Action, {
                        onClick: () => void config.update(draft => {
                          draft.debug = {
                            ...draft.debug,
                            turn_tokens: verboseTurnTokens() ? true : "verbose"
                          };
                        }),
                        hoverBackground: true,
                        get children() {
                          return [_$memo(() => verboseTurnTokens() ? "[x]" : "[ ]"), " Turn token usage (verbose)"];
                        }
                      });
                    }
                  }), null);
                  _$effect(_p$ => {
                    var _v$3 = elevatedTheme.text.base,
                      _v$4 = TextAttributes.BOLD;
                    _v$3 !== _p$.e && (_p$.e = _$setProp(_el$16, "fg", _v$3, _p$.e));
                    _v$4 !== _p$.t && (_p$.t = _$setProp(_el$16, "attributes", _v$4, _p$.t));
                    return _p$;
                  }, {
                    e: undefined,
                    t: undefined
                  });
                  return _el$15;
                })(), _$createComponent(For, {
                  get each() {
                    return groups();
                  },
                  children: group => (() => {
                    var _el$23 = _$createElement("box"),
                      _el$24 = _$createElement("text");
                    _$insertNode(_el$23, _el$24);
                    _$setProp(_el$23, "marginTop", 1);
                    _$insert(_el$24, () => group.title);
                    _$insert(_el$23, _$createComponent(For, {
                      get each() {
                        return group.entries;
                      },
                      children: entry => _$createComponent(Row, {
                        get label() {
                          return entry.key;
                        },
                        get value() {
                          return String(entry.value);
                        }
                      })
                    }), null);
                    _$effect(_p$ => {
                      var _v$5 = elevatedTheme.text.base,
                        _v$6 = TextAttributes.BOLD;
                      _v$5 !== _p$.e && (_p$.e = _$setProp(_el$24, "fg", _v$5, _p$.e));
                      _v$6 !== _p$.t && (_p$.t = _$setProp(_el$24, "attributes", _v$6, _p$.t));
                      return _p$;
                    }, {
                      e: undefined,
                      t: undefined
                    });
                    return _el$23;
                  })()
                })];
              }
            });
          }
        })];
      }
    }), _el$20);
    _$insert(_el$, _$createComponent(BarItem, {
      active: false,
      onClick: () => {
        close();
        dialog.replace(() => _$createComponent(DialogExperiments, {}));
      },
      get children() {
        var _el$18 = _$createElement("text");
        _$insertNode(_el$18, _$createTextNode(`Experiments`));
        _$effect(_$p => _$setProp(_el$18, "fg", theme.text.muted, _$p));
        return _el$18;
      }
    }), _el$20);
    _$setProp(_el$20, "flexGrow", 1);
    _$setProp(_el$20, "minWidth", 0);
    _$insert(_el$20, _$createComponent(TimeToFirstDraw, {
      get visible() {
        return timing();
      },
      width: "100%",
      get fg() {
        return theme.text.muted;
      },
      label: "Time to first draw"
    }));
    _$effect(_$p => _$setProp(_el$, "backgroundColor", theme.decrease(theme.background.base), _$p));
    return _el$;
  })();
}
function BarItem(props) {
  const theme = useTheme();
  const renderer = useRenderer();
  const [hovered, setHovered] = createSignal(false);
  return (() => {
    var _el$25 = _$createElement("box"),
      _el$26 = _$createElement("box");
    _$insertNode(_el$25, _el$26);
    _$setProp(_el$25, "position", "relative");
    _$setProp(_el$25, "height", 1);
    _$setProp(_el$25, "flexDirection", "row");
    _$setProp(_el$25, "paddingLeft", 1);
    _$setProp(_el$25, "paddingRight", 1);
    _$setProp(_el$25, "onMouseOver", () => setHovered(true));
    _$setProp(_el$25, "onMouseOut", () => setHovered(false));
    _$setProp(_el$25, "onMouseUp", () => {
      if (renderer.getSelection()?.getSelectedText()) return;
      props.onClick();
    });
    _$setProp(_el$26, "flexDirection", "row");
    _$insert(_el$26, () => props.children);
    _$effect(_p$ => {
      var _v$7 = props.active ? 2500 : undefined,
        _v$8 = props.active ? theme.background.action.primary.focused : hovered() ? theme.background.action.primary.hovered : undefined;
      _v$7 !== _p$.e && (_p$.e = _$setProp(_el$25, "zIndex", _v$7, _p$.e));
      _v$8 !== _p$.t && (_p$.t = _$setProp(_el$25, "backgroundColor", _v$8, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$25;
  })();
}
function PanelBox(props) {
  const theme = useTheme();
  const renderer = useRenderer();
  return (() => {
    var _el$27 = _$createElement("box");
    _$setProp(_el$27, "position", "absolute");
    _$setProp(_el$27, "zIndex", 2600);
    _$setProp(_el$27, "bottom", 1);
    _$setProp(_el$27, "left", -1);
    _$setProp(_el$27, "width", 42);
    _$setProp(_el$27, "paddingLeft", 2);
    _$setProp(_el$27, "paddingRight", 2);
    _$setProp(_el$27, "paddingTop", 1);
    _$setProp(_el$27, "paddingBottom", 1);
    _$setProp(_el$27, "flexDirection", "column");
    _$setProp(_el$27, "onMouseUp", event => {
      if (renderer.getSelection()?.getSelectedText()) return;
      event.stopPropagation();
    });
    _$insert(_el$27, () => props.children);
    _$effect(_$p => _$setProp(_el$27, "backgroundColor", theme.background.raised.base, _$p));
    return _el$27;
  })();
}
function PanelTitle(props) {
  const theme = useTheme();
  return (() => {
    var _el$28 = _$createElement("text");
    _$setProp(_el$28, "marginBottom", 1);
    _$insert(_el$28, () => props.children);
    _$effect(_p$ => {
      var _v$9 = theme.text.base,
        _v$0 = TextAttributes.BOLD;
      _v$9 !== _p$.e && (_p$.e = _$setProp(_el$28, "fg", _v$9, _p$.e));
      _v$0 !== _p$.t && (_p$.t = _$setProp(_el$28, "attributes", _v$0, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$28;
  })();
}
function Row(props) {
  const theme = useTheme();
  return (() => {
    var _el$29 = _$createElement("box"),
      _el$30 = _$createElement("text"),
      _el$31 = _$createElement("box"),
      _el$32 = _$createElement("text");
    _$insertNode(_el$29, _el$30);
    _$insertNode(_el$29, _el$31);
    _$insertNode(_el$29, _el$32);
    _$setProp(_el$29, "flexDirection", "row");
    _$insert(_el$30, () => props.label);
    _$setProp(_el$31, "flexGrow", 1);
    _$insert(_el$32, () => props.value);
    _$effect(_p$ => {
      var _v$1 = theme.text.muted,
        _v$10 = theme.text.base;
      _v$1 !== _p$.e && (_p$.e = _$setProp(_el$30, "fg", _v$1, _p$.e));
      _v$10 !== _p$.t && (_p$.t = _$setProp(_el$32, "fg", _v$10, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$29;
  })();
}
function Action(props) {
  const theme = useTheme();
  const [hovered, setHovered] = createSignal(false);
  return (() => {
    var _el$33 = _$createElement("box"),
      _el$34 = _$createElement("text");
    _$insertNode(_el$33, _el$34);
    _$setProp(_el$33, "onMouseOver", () => setHovered(true));
    _$setProp(_el$33, "onMouseOut", () => setHovered(false));
    _$setProp(_el$33, "onMouseUp", event => {
      event.stopPropagation();
      if (!props.disabled) props.onClick();
    });
    _$insert(_el$34, () => props.children);
    _$effect(_p$ => {
      var _v$11 = props.hoverBackground && hovered() && !props.disabled ? theme.background.raised.high : undefined,
        _v$12 = props.disabled ? theme.text.muted : theme.text.action.primary.base;
      _v$11 !== _p$.e && (_p$.e = _$setProp(_el$33, "backgroundColor", _v$11, _p$.e));
      _v$12 !== _p$.t && (_p$.t = _$setProp(_el$34, "fg", _v$12, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$33;
  })();
}
function cpuPercent(microseconds, milliseconds) {
  if (milliseconds <= 0) return 0;
  return Math.max(0, microseconds / (milliseconds * 10));
}
function ProcessStat(props) {
  const theme = useTheme();
  const value = () => {
    const value = props.values.at(-1);
    if (value === undefined) return "--";
    return `${value.toFixed(props.decimals ?? 1)}${props.unit}`;
  };
  return (() => {
    var _el$35 = _$createElement("box"),
      _el$36 = _$createElement("box"),
      _el$37 = _$createElement("text"),
      _el$38 = _$createElement("box"),
      _el$39 = _$createElement("text"),
      _el$40 = _$createElement("box"),
      _el$41 = _$createElement("text");
    _$insertNode(_el$35, _el$36);
    _$insertNode(_el$35, _el$38);
    _$insertNode(_el$35, _el$40);
    _$setProp(_el$35, "flexDirection", "row");
    _$insertNode(_el$36, _el$37);
    _$setProp(_el$36, "width", 7);
    _$insert(_el$37, () => props.label);
    _$insertNode(_el$38, _el$39);
    _$setProp(_el$38, "flexGrow", 1);
    _$insert(_el$39, () => brailleGraph(props.values));
    _$insertNode(_el$40, _el$41);
    _$setProp(_el$40, "width", 8);
    _$setProp(_el$40, "alignItems", "flex-end");
    _$insert(_el$41, value);
    _$effect(_p$ => {
      var _v$13 = theme.text.muted,
        _v$14 = props.values.length ? theme.text.base : theme.text.muted,
        _v$15 = props.values.length ? theme.text.base : theme.text.muted;
      _v$13 !== _p$.e && (_p$.e = _$setProp(_el$37, "fg", _v$13, _p$.e));
      _v$14 !== _p$.t && (_p$.t = _$setProp(_el$39, "fg", _v$14, _p$.t));
      _v$15 !== _p$.a && (_p$.a = _$setProp(_el$41, "fg", _v$15, _p$.a));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined
    });
    return _el$35;
  })();
}
export function runtimeStatus(samples) {
  const latest = samples.at(-1)?.time;
  if (latest === undefined) return "normal";
  const delay = Math.max(0, ...samples.filter(sample => sample.time > latest - statusWindowMilliseconds).map(sample => sample.delay));
  if (delay >= 100) return "high";
  if (delay >= 20) return "medium";
  return "normal";
}
export function statusIcon(status) {
  if (status === "high") return "●";
  if (status === "medium") return "⦿";
  return "○";
}
export function connectionIndicator(status, attempt) {
  if (status === "connected") return {
    state: "connected",
    icon: "✓"
  };
  if (status === "reconnecting" && attempt >= 3) return {
    state: "disconnected",
    icon: "×"
  };
  return {
    state: "reconnecting",
    icon: "↻"
  };
}
export function brailleGraph(values, width = graphWidth) {
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  const points = [...Array(width * 2 - values.length).fill(values.at(0)), ...values].slice(-width * 2);
  const dots = [[6, 2, 1, 0], [7, 5, 4, 3]];
  return Array.from({
    length: width
  }, (_, index) => {
    const bits = [points[index * 2], points[index * 2 + 1]].reduce((result, value, column) => {
      if (value === undefined) return result;
      const height = 1 + Math.round((range === 0 ? 0 : (value - min) / range) * 3);
      return dots[column].slice(0, height).reduce((bits, dot) => bits | 1 << dot, result);
    }, 0);
    return String.fromCodePoint(0x2800 + bits);
  }).join("");
}