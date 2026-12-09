import { insertNode as _$insertNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { CliRenderEvents, RGBA, MouseEvent } from "@opentui/core";
import { useRenderer, useTerminalDimensions } from "@opentui/solid";
import { batch, createEffect, createMemo, createResource, createSignal, on, onCleanup, Show } from "solid-js";
import { useConfig } from "../config";
import { useData } from "../context/data";
import { Keymap } from "../context/keymap";
import { InteractivityProvider } from "../context/interactivity";
import { useSessionTerminals } from "../context/session-terminals";
import { usePromptRef } from "../context/prompt";
import { usePanel } from "../context/panel";
import { useStorage } from "../context/storage";
import { useDialog } from "../ui/dialog";
import { Session } from "../routes/session";
import { Sidebar } from "../routes/session/sidebar";
import { clampSessionPaneWidth, SESSION_SIDEBAR_WIDTH } from "../ui/layout";
import { createPaneResize } from "../ui/pane-resize";
import { PaneResizeHandle } from "../ui/pane-resize-handle";
import { useToast } from "../ui/toast";
import { TerminalPane } from "./terminal-pane";
import { PanelHost } from "./panel-host";
export function SessionFrame(props) {
  const sessions = useSessionTerminals();
  const prompt = usePromptRef();
  const config = useConfig();
  const data = useData();
  const toast = useToast();
  const terminalError = () => toast.show({
    variant: "error",
    message: "Unable to load terminal"
  });
  const renderer = useRenderer();
  const dimensions = useTerminalDimensions();
  const panels = usePanel();
  const dialog = useDialog();
  const availableWidth = () => Math.max(0, dimensions().width - props.verticalTabsWidth);
  const defaultPaneWidth = () => Math.max(1, Math.floor(panels.width() / 2));
  const [layout, updateLayout] = useStorage().store("layout", {
    initial: {}
  });
  const paneResize = createPaneResize({
    value: () => layout.paneWidth ?? layout.terminalWidth ?? defaultPaneWidth(),
    defaultValue: defaultPaneWidth,
    clamp: width => clampSessionPaneWidth(width, panels.width()),
    fromMouse: event => dimensions().width - event.x - 1,
    contains: (event, width) => event.x >= dimensions().width - width - 1 && event.x <= dimensions().width - width,
    onCommit: width => {
      void updateLayout(draft => {
        draft.paneWidth = width;
      }).catch(error => console.error("Failed to persist TUI layout", error));
    }
  });
  let resizeRelease = false;
  const finishPaneResize = event => {
    if (paneResize.resizing()) {
      // A captured drag-end can be followed by mouse-up on the focus overlay.
      resizeRelease = true;
      queueMicrotask(() => {
        resizeRelease = false;
      });
    }
    paneResize.onMouseUp(event);
  };
  const [sidebarOpen, setSidebarOpen] = createSignal(false);
  const [sessionWidth, setSessionWidth] = createSignal();
  const [activePane, setActivePane] = createSignal("session");
  const [restoreTerminalFocus, setRestoreTerminalFocus] = createSignal(false);
  let focusTerminal;
  let showTerminals;
  let sessionScroll;
  let sessionNode;
  let rightNode;
  let panelNode;
  createResource(() => sessions.available() ? props.sessionID : undefined, sessionID => sessions.refresh(sessionID).catch(() => undefined));
  const session = () => sessions.get(props.sessionID);
  const selectedTerminal = () => {
    if (!sessions.available()) return;
    const value = session();
    return value.terminals.find(terminal => terminal.id === value.selectedTerminalID);
  };
  const activePanel = createMemo(() => {
    const current = panels.current();
    if (current?.sessionID === props.sessionID) return current;
  });
  const fullscreen = () => activePanel() !== undefined && panels.presentation() === "fullscreen";
  createEffect(on([activePanel, () => selectedTerminal()?.id], ([panel, terminal], previous) => {
    if (panel && panel !== previous?.[0]) {
      setSidebarOpen(false);
      if (terminal) void sessions.selectTerminal(props.sessionID, null).catch(toast.error);
      return;
    }
    if (terminal && terminal !== previous?.[1]) {
      setSidebarOpen(false);
      if (panel) panels.close();
    }
  }));
  const wide = createMemo(() => dimensions().width - props.verticalTabsWidth > 120);
  const sidebarVisible = createMemo(() => {
    if (data.session.get(props.sessionID)?.parentID) return false;
    if (sidebarOpen()) return true;
    return (config.data.session?.sidebar ?? "auto") === "auto" && wide();
  });
  const rightPane = createMemo(() => {
    if (activePanel()) return "panel";
    if (sidebarOpen() && sidebarVisible()) return "sidebar";
    if (selectedTerminal()) return "terminal";
    if (sidebarVisible()) return "sidebar";
  });
  const toggleSidebar = () => {
    batch(() => {
      const visible = rightPane() === "sidebar";
      void config.update(draft => {
        draft.session = {
          ...draft.session,
          sidebar: visible ? "hide" : "auto"
        };
      }).catch(toast.error);
      setSidebarOpen(!visible);
      if (!visible && activePanel()) panels.close();
      if (!visible && selectedTerminal()) void sessions.selectTerminal(props.sessionID, null).catch(toast.error);
    });
  };
  const focusSession = () => {
    if (fullscreen()) return;
    // Permission prompts replace the input, so returning focus must not depend on it.
    if (activePane() === "right") renderer.currentFocusedRenderable?.blur();
    setActivePane("session");
    prompt.current?.focus();
  };
  const focusRightPane = () => {
    setActivePane("right");
    if (activePanel()) {
      panelNode?.focus();
      return;
    }
    focusTerminal?.();
  };
  const onFocused = () => {
    const current = renderer.currentFocusedRenderable;
    if (rightPane() !== "sidebar" && within(current, rightNode)) setActivePane("right");
    if (!fullscreen() && within(current, sessionNode)) setActivePane("session");
  };
  renderer.on(CliRenderEvents.FOCUSED_RENDERABLE, onFocused);
  onCleanup(() => renderer.off(CliRenderEvents.FOCUSED_RENDERABLE, onFocused));
  createEffect(() => {
    if (fullscreen()) focusRightPane();
  });
  createEffect(() => {
    if (rightPane() !== "terminal" && rightPane() !== "panel") setActivePane("session");
  });
  createEffect(() => {
    if (!restoreTerminalFocus() || selectedTerminal()) return;
    setRestoreTerminalFocus(false);
    focusSession();
  });
  Keymap.createLayer(() => ({
    mode: "global",
    enabled: () => (rightPane() === "terminal" || activePanel() !== undefined) && dialog.stack.length === 0,
    commands: [{
      id: "pane.focus.left",
      title: "Focus session pane",
      enabled: () => !fullscreen(),
      run: focusSession
    }, {
      id: "pane.focus.right",
      title: "Focus right pane",
      run: focusRightPane
    }]
  }));

  // Pane management stays reachable from either input scope.
  Keymap.createLayer(() => ({
    mode: "global",
    commands: [{
      id: "session.sidebar.toggle",
      title: rightPane() === "sidebar" ? "Hide sidebar" : "Show sidebar",
      group: "Session",
      palette: true,
      run: () => {
        toggleSidebar();
        dialog.clear();
      }
    }, ...(sessions.available() ? [{
      id: "terminal.toggle",
      title: rightPane() === "terminal" ? "Hide terminal pane" : "Show terminal pane",
      group: "Session",
      palette: true,
      run: () => {
        dialog.clear();
        if (rightPane() === "terminal") {
          focusSession();
          void sessions.selectTerminal(props.sessionID, null).catch(toast.error);
          return;
        }
        void sessions.refresh(props.sessionID).then(async () => {
          const terminal = sessions.get(props.sessionID).terminals.at(-1);
          if (terminal) return sessions.selectTerminal(props.sessionID, terminal.id);
          await sessions.newTerminal(props.sessionID);
        }).catch(terminalError);
      }
    }, {
      id: "terminal.select",
      title: "Select terminal",
      group: "Session",
      palette: true,
      run: () => {
        dialog.clear();
        if (fullscreen()) panels.close();
        focusSession();
        showTerminals?.();
        void sessions.refresh(props.sessionID).catch(terminalError);
      }
    }, {
      id: "terminal.close",
      title: "Close terminal pane",
      group: "Session",
      palette: true,
      enabled: rightPane() === "terminal",
      run: () => {
        dialog.clear();
        focusSession();
        void sessions.selectTerminal(props.sessionID, null).catch(toast.error);
      }
    }, {
      id: "session.terminal",
      title: "New terminal",
      group: "Session",
      palette: true,
      slash: {
        name: "terminal"
      },
      run: async () => {
        dialog.clear();
        await sessions.newTerminal(props.sessionID).catch(terminalError);
      }
    }] : [])]
  }));
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box");
    _$insertNode(_el$, _el$2);
    _$setProp(_el$, "flexGrow", 1);
    _$setProp(_el$, "minWidth", 0);
    _$setProp(_el$, "minHeight", 0);
    _$setProp(_el$, "flexDirection", "row");
    _$setProp(_el$, "position", "relative");
    _$setProp(_el$, "onMouseDragEnd", finishPaneResize);
    _$setProp(_el$, "onMouseUp", finishPaneResize);
    _$use(value => sessionNode = value, _el$2);
    _$setProp(_el$2, "id", "session-pane");
    _$setProp(_el$2, "flexGrow", 1);
    _$setProp(_el$2, "flexBasis", 0);
    _$setProp(_el$2, "minWidth", 0);
    _$setProp(_el$2, "minHeight", 0);
    _$setProp(_el$2, "height", "100%");
    _$setProp(_el$2, "onSizeChange", function () {
      setSessionWidth(this.width);
    });
    _$insert(_el$2, _$createComponent(InteractivityProvider, {
      get enabled() {
        return _$memo(() => activePane() === "session")() && !fullscreen();
      },
      get children() {
        return _$createComponent(Session, {
          scrollRef: value => sessionScroll = value,
          get verticalTabsWidth() {
            return props.verticalTabsWidth;
          },
          get promptMuted() {
            return activePane() !== "session";
          },
          get sidebarVisible() {
            return rightPane() === "sidebar";
          },
          onToggleSidebar: toggleSidebar,
          get terminals() {
            return sessions.available();
          },
          get visibleTerminalID() {
            return _$memo(() => rightPane() === "terminal")() ? selectedTerminal()?.id : undefined;
          },
          onTerminalPicker: show => showTerminals = show,
          get width() {
            return sessionWidth();
          }
        });
      }
    }), null);
    _$insert(_el$2, _$createComponent(Show, {
      get when() {
        return activePane() === "right";
      },
      get children() {
        var _el$3 = _$createElement("box");
        _$setProp(_el$3, "position", "absolute");
        _$setProp(_el$3, "left", 0);
        _$setProp(_el$3, "top", 0);
        _$setProp(_el$3, "width", "100%");
        _$setProp(_el$3, "height", "100%");
        _$setProp(_el$3, "zIndex", 1);
        _$setProp(_el$3, "onMouseScroll", event => {
          if (!sessionScroll || sessionScroll.isDestroyed) return;
          const viewport = sessionScroll.viewport;
          if (event.x < viewport.x || event.x >= viewport.x + viewport.width) return;
          if (event.y < viewport.y || event.y >= viewport.y + viewport.height) return;
          // Keep the focus-only click guard, but let the transcript handle its own wheel events.
          event.stopPropagation();
          sessionScroll.processMouseEvent(new MouseEvent(sessionScroll, event));
        });
        _$setProp(_el$3, "onMouseUp", () => {
          if (paneResize.resizing() || resizeRelease) return;
          focusSession();
        });
        return _el$3;
      }
    }), null);
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return rightPane() === "terminal" || rightPane() === "panel" || rightPane() === "sidebar" && wide();
      },
      get children() {
        var _el$4 = _$createElement("box");
        _$use(value => rightNode = value, _el$4);
        _$setProp(_el$4, "flexShrink", 0);
        _$setProp(_el$4, "minWidth", 0);
        _$setProp(_el$4, "minHeight", 0);
        _$insert(_el$4, _$createComponent(Show, {
          get when() {
            return rightPane() === "sidebar";
          },
          get fallback() {
            return _$createComponent(Show, {
              keyed: true,
              get when() {
                return activePanel();
              },
              get fallback() {
                return _$createComponent(Show, {
                  keyed: true,
                  get when() {
                    return selectedTerminal()?.id;
                  },
                  children: ptyID => _$createComponent(TerminalPane, {
                    ptyID: ptyID,
                    get resizing() {
                      return paneResize.resizing();
                    },
                    get autoFocus() {
                      return restoreTerminalFocus() || sessions.shouldFocus(ptyID);
                    },
                    onAutoFocus: () => {
                      sessions.clearFocus(ptyID);
                      setRestoreTerminalFocus(false);
                    },
                    onFocusRequest: value => focusTerminal = value,
                    onDisconnect: () => setRestoreTerminalFocus(true)
                  })
                });
              },
              children: item => _$createComponent(PanelHost, {
                panel: item,
                get width() {
                  return _$memo(() => !!fullscreen())() ? availableWidth() : paneResize.size();
                },
                get focused() {
                  return activePane() === "right";
                },
                onFocus: focusRightPane,
                onTarget: node => {
                  panelNode = node;
                  if (node) {
                    focusRightPane();
                    return;
                  }
                  setActivePane("session");
                }
              })
            });
          },
          get children() {
            return _$createComponent(Sidebar, {
              get sessionID() {
                return props.sessionID;
              }
            });
          }
        }));
        _$effect(_$p => _$setProp(_el$4, "width", fullscreen() ? availableWidth() : rightPane() === "sidebar" ? SESSION_SIDEBAR_WIDTH : paneResize.size(), _$p));
        return _el$4;
      }
    }), null);
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!(!fullscreen() && (rightPane() === "terminal" || rightPane() === "panel")))() && availableWidth() >= 3;
      },
      get children() {
        return _$createComponent(PaneResizeHandle, {
          resize: paneResize,
          get left() {
            return availableWidth() - paneResize.size() - 1;
          },
          highlight: "right"
        });
      }
    }), null);
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return _$memo(() => rightPane() === "sidebar")() && !wide();
      },
      get children() {
        var _el$5 = _$createElement("box");
        _$setProp(_el$5, "position", "absolute");
        _$setProp(_el$5, "top", 0);
        _$setProp(_el$5, "left", 0);
        _$setProp(_el$5, "right", 0);
        _$setProp(_el$5, "bottom", 0);
        _$setProp(_el$5, "alignItems", "flex-end");
        _$insert(_el$5, _$createComponent(Sidebar, {
          get sessionID() {
            return props.sessionID;
          }
        }));
        _$effect(_$p => _$setProp(_el$5, "backgroundColor", RGBA.fromInts(0, 0, 0, 70), _$p));
        return _el$5;
      }
    }), null);
    _$effect(_p$ => {
      var _v$ = paneResize.onMouseDrag,
        _v$2 = fullscreen() ? "absolute" : "relative",
        _v$3 = !fullscreen(),
        _v$4 = fullscreen() ? Math.max(0, panels.width() - paneResize.size()) : undefined;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "onMouseDrag", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "position", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$2, "visible", _v$3, _p$.a));
      _v$4 !== _p$.o && (_p$.o = _$setProp(_el$2, "width", _v$4, _p$.o));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined
    });
    return _el$;
  })();
}
function within(node, root) {
  if (!root) return false;
  for (let current = node; current; current = current.parent) {
    if (current === root) return true;
  }
  return false;
}