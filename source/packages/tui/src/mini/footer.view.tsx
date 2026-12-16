import { insertNode as _$insertNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
// Footer layout
//
// Renders the footer region as a compact vertical stack:
//   1. Single-line composer or active footer body
//   2. Optional autocomplete/menu panels below the composer
//   3. A statusline-style footer row carrying state, hints, and model info
//
// All state comes from the parent RunFooter through SolidJS signals.
// The view itself is stateless except for derived memos.
/** @jsxImportSource @opentui/solid */
import { useRenderer, useTerminalDimensions } from "@opentui/solid";
import { RGBA, TextBuffer, TextBufferView } from "@opentui/core";
import { For, Match, Show, Switch, createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import { OneCellSpinner } from "../component/one-cell-spinner";
import { WORK_SPINNERS, SEED_LAUNCH, SEED_MONO } from "../ui/one-cell-motion";
import { entrySplashLayout, splashArt } from "./splash";
import { RUN_SUBAGENT_PANEL_ROWS, RunAgentSelectBody, RunCommandMenuBody, RunModelSelectBody, RunQueuedPromptSelectBody, RunSettingsBody, RunSubagentSelectBody, RunVariantSelectBody } from "./footer.command";
import { FOOTER_MENU_ROWS, RunFooterMenu } from "./footer.menu";
import { RunFooterSubagentBody } from "./footer.subagent";
import { RunPromptBody, createPromptState } from "./footer.prompt";
import { promptAppend } from "./prompt.shared";
import { RunPermissionBody } from "./footer.permission";
import { RunFormBody } from "./footer.form";
import { createFormBodyState } from "./form.shared";
import { footerStatuslinePolicy } from "./footer.width";
import { Keymap } from "../context/keymap";
import { modelInfo } from "./variant.shared";
import { monoShortcut } from "./mono";
import { stringWidth } from "../util/string-width";
import { formatContextUsage } from "../util/session";
import { errorMessage } from "../util/error";
import { createSingleFlight } from "../util/single-flight";
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD"
});
const EMPTY_BORDER = {
  topLeft: "",
  bottomLeft: "",
  vertical: "",
  topRight: "",
  bottomRight: "",
  horizontal: " ",
  bottomT: "",
  topT: "",
  cross: "",
  leftT: "",
  rightT: ""
};
export function RunFooterView(props) {
  const renderer = useRenderer();
  const term = useTerminalDimensions();
  const width = createMemo(() => term().width);
  const startupArt = createMemo(() => props.startup?.() ? splashArt(term().width, props.mono, renderer.terminalHeight) : []);
  const startup = createMemo(() => {
    const value = props.startup?.();
    return value ? entrySplashLayout({
      ...value,
      width: width(),
      mono: props.mono
    }) : undefined;
  });
  const active = createMemo(() => props.view?.() ?? {
    type: "prompt"
  });
  const subagent = createMemo(() => {
    return props.subagent?.() ?? {
      tabs: [],
      details: {},
      permissions: [],
      forms: []
    };
  });
  const [route, setRoute] = createSignal({
    type: "composer"
  });
  const [subagentMenuRows, setSubagentMenuRows] = createSignal(RUN_SUBAGENT_PANEL_ROWS);
  const queuedPrompts = createMemo(() => props.queuedPrompts?.() ?? []);
  const queue = createMemo(() => queuedPrompts().filter(item => item.delivery === "queue"));
  const prompt = createMemo(() => active().type === "prompt" && route().type === "composer");
  const selectingSubagent = createMemo(() => active().type === "prompt" && route().type === "subagent-menu");
  const selectingQueued = createMemo(() => active().type === "prompt" && route().type === "queued-menu");
  const inspecting = createMemo(() => active().type === "prompt" && route().type === "subagent");
  const commanding = createMemo(() => active().type === "prompt" && route().type === "command");
  const agenting = createMemo(() => active().type === "prompt" && route().type === "agent");
  const modeling = createMemo(() => active().type === "prompt" && route().type === "model");
  const varianting = createMemo(() => active().type === "prompt" && route().type === "variant");
  const setting = createMemo(() => active().type === "prompt" && route().type === "settings");
  const panel = createMemo(() => active().type === "permission" || active().type === "form" || selectingQueued() || selectingSubagent() || commanding() || agenting() || modeling() || varianting() || setting());
  const selected = createMemo(() => {
    const current = route();
    return current.type === "subagent" ? current.sessionID : undefined;
  });
  const tabs = createMemo(() => subagent().tabs);
  const activeTabs = createMemo(() => tabs().filter(item => item.status === "running"));
  const selectedTab = createMemo(() => tabs().find(item => item.sessionID === selected()));
  const selectedIndex = createMemo(() => {
    const sessionID = selected();
    if (!sessionID) {
      return 0;
    }
    return tabs().findIndex(item => item.sessionID === sessionID) + 1;
  });
  const model = createMemo(() => {
    const current = props.currentModel();
    return current ? modelInfo(props.providers(), current) : undefined;
  });
  const detail = createMemo(() => {
    const current = route();
    return current.type === "subagent" ? subagent().details[current.sessionID] : undefined;
  });
  const shortcuts = Keymap.useShortcuts();
  const shortcut = id => monoShortcut(shortcuts.get(id) ?? "", props.mono);
  const command = () => shortcut("command.palette.show");
  const subagentShortcut = () => shortcut("session.child.first");
  const queuedShortcut = () => shortcut("session.queued_prompts");
  const subagentInterruptShortcut = () => shortcut("composer.subagent.interrupt");
  const interrupt = () => shortcut("session.interrupt");
  const variantCycle = () => monoShortcut(shortcuts.all("variant.cycle") ?? "", props.mono);
  const clearShortcut = () => shortcut("prompt.clear");
  const busy = createMemo(() => props.state().phase === "running");
  const started = createMemo(() => busy() ? performance.now() : undefined);
  const statusWidth = createMemo(() => Math.max(1, width() - (busy() ? 2 : 0)));
  const armed = createMemo(() => props.state().interrupt > 0);
  const exiting = createMemo(() => props.state().exit > 0);
  const usage = createMemo(() => props.state().usage);
  const contextUsage = createMemo(() => {
    const current = usage();
    return current && current.tokens > 0 ? formatContextUsage(current.tokens, current.percent) : "";
  });
  const cost = createMemo(() => usage()?.cost ? money.format(usage().cost) : "");
  const takeover = createMemo(() => exiting() || busy() && armed() || !!props.state().notice.trim());
  const footerDetails = createMemo(() => props.miniSettings().footer === "show" && !takeover());
  const interruptLabel = createMemo(() => {
    if (!interrupt()) {
      return;
    }
    return interrupt() === "escape" ? "esc" : interrupt();
  });
  const runTheme = createMemo(() => props.theme());
  const theme = createMemo(() => runTheme().footer);
  const agentColor = createMemo(() => {
    const colors = theme().categorical;
    const agents = props.agents().filter(agent => !agent.hidden);
    const index = agents.findIndex(agent => agent.id === props.currentAgentID());
    const color = agents[index]?.color;
    if (!props.mono && color) return RGBA.fromHex(color);
    return colors[Math.max(0, index) % colors.length];
  });
  const block = createMemo(() => runTheme().block);
  const footerStatus = createMemo(() => {
    const current = model()?.model ?? props.state().model.trim();
    const variant = props.currentVariant();
    const details = [busy() ? "running" : "idle", `agent ${props.currentAgent()}`];
    if (current) details.push(variant ? `${current} ${variant}` : current);
    if (contextUsage()) details.push(contextUsage());
    if (cost()) details.push(cost());
    if (queuedPrompts().length > 0) details.push(`${queuedPrompts().length} pending`);
    if (activeTabs().length > 0) details.push(`${activeTabs().length} subagent${activeTabs().length === 1 ? "" : "s"}`);
    return details.join(props.mono ? " - " : " · ");
  });
  const permission = createMemo(() => {
    const view = active();
    return view.type === "permission" ? view : undefined;
  });
  const form = createMemo(() => {
    const view = active();
    return view.type === "form" ? view : undefined;
  });
  const formStates = new Map();
  const settledForms = new Set();
  let formsAbsent = true;
  createEffect(() => {
    const view = active();
    if (view.type === "form") {
      formsAbsent = false;
      return;
    }
    if (view.type === "permission") return;
    formsAbsent = true;
    formStates.clear();
    settledForms.clear();
  });
  const promptView = createMemo(() => {
    if (active().type !== "prompt") {
      return active().type;
    }
    const current = route();
    return current.type === "composer" ? "prompt" : current.type;
  });
  const openRoute = next => {
    setRoute(next);
    props.onSubagentSelect?.(undefined);
  };
  const openCommand = () => {
    openRoute({
      type: "command"
    });
  };
  const openModel = () => {
    openRoute({
      type: "model"
    });
  };
  const openAgent = () => {
    openRoute({
      type: "agent"
    });
  };
  const openVariant = () => {
    openRoute({
      type: "variant"
    });
  };
  const openSettings = () => {
    openRoute({
      type: "settings"
    });
  };
  const openSubagentMenu = () => {
    if (tabs().length === 0) {
      return;
    }
    openRoute({
      type: "subagent-menu"
    });
  };
  const openQueuedMenu = () => {
    if (queuedPrompts().length === 0) return;
    openRoute({
      type: "queued-menu"
    });
  };
  const closePanel = () => {
    setRoute({
      type: "composer"
    });
  };
  const runQueuedAction = createSingleFlight();
  const queuedPromptAction = async (action, inboxID, failureLabel) => {
    const run = props.onQueuedPromptAction;
    if (!run) return false;
    const result = await runQueuedAction(inboxID, async () => {
      const error = await run(action, inboxID).then(() => undefined, error => error);
      if (!error) return true;
      props.onStatus(`failed to ${failureLabel ?? (action === "cancel" ? "delete" : action)} pending prompt: ${errorMessage(error)}`);
      return false;
    });
    return result ?? false;
  };
  const openTab = sessionID => {
    setRoute({
      type: "subagent",
      sessionID
    });
    props.onSubagentSelect?.(sessionID);
  };
  const closeTab = () => {
    openRoute({
      type: "composer"
    });
  };
  const cycleTab = dir => {
    if (tabs().length === 0) {
      return;
    }
    const routeState = route();
    const current = routeState.type === "subagent" ? tabs().findIndex(item => item.sessionID === routeState.sessionID) : -1;
    const index = current === -1 ? 0 : (current + dir + tabs().length) % tabs().length;
    const next = tabs()[index];
    if (!next) {
      return;
    }
    openTab(next.sessionID);
  };
  const [promptRows, setPromptRows] = createSignal(1);
  const composer = createPromptState({
    directory: props.directory,
    findFiles: props.findFiles,
    agents: props.agents,
    references: props.references,
    commands: props.commands,
    state: props.state,
    view: promptView,
    prompt,
    width,
    statusRows: () => menu() ? 0 : statusRows(),
    theme,
    mono: () => props.mono,
    imagePreview: props.tuiConfig.prompt?.image_preview,
    clipboard: props.clipboard,
    history: props.history,
    queuedPrompts: queue,
    onQueuedPromptSteer: inboxID => queuedPromptAction("steer", inboxID),
    onSubmit: props.onSubmit,
    onCycle: props.onCycle,
    onInterrupt: props.onInterrupt,
    onEditorOpen: props.onEditorOpen,
    onInputClear: props.onInputClear,
    onExitRequest: props.onExitRequest,
    onExit: props.onExit,
    onSettings: openSettings,
    onRows: setPromptRows,
    onStatus: props.onStatus
  });
  const shell = createMemo(() => prompt() && composer.shell());
  const menu = createMemo(() => prompt() && composer.visible());
  const stateStatus = createMemo(() => props.state().status.trim());
  const notice = createMemo(() => props.state().notice.trim());
  const statusText = createMemo(() => {
    if (exiting() || busy() && armed()) {
      const key = exiting() ? clearShortcut() : interruptLabel();
      const action = exiting() ? "exit" : "stop";
      if (!key) return exiting() ? "Exit pending" : "Stop pending";
      const phrases = [`Press ${key} again to ${exiting() ? "exit" : "interrupt"}`, `${key} again to ${exiting() ? "exit" : "interrupt"}`, `${key} again: ${action}`, `${key} ${action}`];
      return phrases.find(text => stringWidth(text) <= statusWidth()) ?? phrases[phrases.length - 1];
    }
    if (notice()) return notice();
    if (!footerDetails()) return shell() ? "Shell" : "";
    if (busy()) {
      if (stateStatus() === "reconnecting") return "reconnecting";
      return interruptLabel() ? `${interruptLabel()} stop` : "Running";
    }
    return stateStatus() || (shell() ? "Shell" : "");
  });
  const agentStatus = createMemo(() => {
    if (!footerDetails() || !prompt() || shell()) return undefined;
    return props.currentAgent();
  });
  const modelStatus = createMemo(() => {
    const current = model()?.model ?? props.state().model.trim();
    if (!footerDetails() || !prompt() || shell() || !current) return;
    return {
      model: current,
      provider: model()?.provider,
      variant: props.currentVariant()
    };
  });
  const statusColor = createMemo(() => {
    if (exiting()) {
      return theme().error;
    }
    if (armed()) {
      return theme().warning;
    }
    if (busy() || notice().length > 0 || stateStatus().length > 0) {
      return theme().text;
    }
    return theme().muted;
  });
  const contextHintCandidates = createMemo(() => {
    if (!footerDetails() || !prompt() || shell()) {
      return [];
    }
    const items = [];
    if (queuedPrompts().length > 0 && queuedShortcut()) {
      items.push({
        id: "queued",
        key: queuedShortcut(),
        label: `${queuedPrompts().length} pending`
      });
    }
    if (activeTabs().length > 0 && subagentShortcut()) {
      items.push({
        id: "subagents",
        key: subagentShortcut(),
        label: `${activeTabs().length} sub`,
        expanded: `${activeTabs().length} subagent${activeTabs().length === 1 ? "" : "s"}`
      });
    }
    return items;
  });
  const commandHint = createMemo(() => {
    if (!prompt() || takeover() || shell()) return;
    if (command()) {
      return {
        key: command(),
        label: "menu"
      };
    }
  });
  const statuslineLayout = createMemo(() => {
    const info = modelStatus();
    return footerStatuslinePolicy({
      width: width(),
      mono: props.mono,
      status: {
        text: statusText(),
        expanded: footerDetails() && busy() && interruptLabel() ? `${interruptLabel()} interrupt` : undefined
      },
      escape: shell() && !takeover() ? {
        key: "esc",
        label: "normal"
      } : undefined,
      work: contextHintCandidates(),
      model: info ? {
        name: info.model,
        variant: info.variant
      } : undefined,
      agent: agentStatus(),
      context: footerDetails() && contextUsage() ? {
        compact: usage()?.percent === undefined ? contextUsage() : `${usage().percent}% ctx`,
        full: contextUsage()
      } : undefined,
      cost: footerDetails() ? cost() : undefined,
      provider: info?.provider,
      menu: commandHint(),
      spinner: busy() ? props.mono ? "*" : "\u25aa" : undefined
    });
  });
  const statusSections = createMemo(() => statuslineLayout().groups.filter(group => group.id !== "spinner"));
  const statusColors = createMemo(() => ({
    text: theme().text,
    muted: theme().muted,
    agent: agentColor(),
    status: statusColor()
  }));
  const statusRows = createMemo(() => {
    const text = statusSections().map(group => group.parts.map(part => part.text).join("")).join(props.mono ? " - " : " \u00b7 ");
    if (stringWidth(text) <= statusWidth() && !text.includes("\n")) return 1;
    // Measure outside the clipped footer so wrapped required controls can grow it.
    const buffer = TextBuffer.create(renderer.widthMethod, renderer.nativeScene);
    const view = TextBufferView.create(buffer);
    buffer.setText(text);
    view.setWrapMode("word");
    view.setWrapWidth(statusWidth());
    const rows = Math.max(1, view.getVirtualLineCount());
    view.destroy();
    buffer.destroy();
    return rows;
  });
  createEffect(() => {
    props.onRows(promptRows() + (!panel() && !menu() && !inspecting() ? statusRows() : 0) - 1);
  });
  createEffect(() => {
    props.onRequestExit?.(composer.requestExit);
  });
  onCleanup(() => {
    props.onRequestExit?.(undefined);
  });
  const clearScreen = () => {
    if (renderer.isDestroyed) return;
    if (renderer.screenMode !== "split-footer") return;
    if (renderer.externalOutputMode !== "capture-stdout") return;
    if (renderer.currentControlState === "explicit_suspended") return;
    // Home, erase the visible display, keep terminal scrollback, then repaint the footer.
    renderer.resetSplitFooterForReplay({
      clearSavedLines: false
    });
  };
  Keymap.createLayer(() => ({
    commands: [{
      id: "app.clear",
      title: "Clear screen",
      group: "System",
      run: clearScreen
    }]
  }));
  Keymap.createLayer(() => ({
    enabled: active().type === "prompt" && route().type === "composer" && !composer.visible(),
    commands: [{
      id: "command.palette.show",
      title: "Open command palette",
      group: "Prompt",
      run: openCommand
    }, {
      id: "variant.cycle",
      title: "Cycle model variant",
      group: "Model",
      run: props.onCycle
    }]
  }));
  Keymap.createLayer(() => ({
    enabled: active().type === "prompt" && route().type === "composer" && tabs().length > 0,
    commands: [{
      id: "session.child.first",
      title: "View subagents",
      group: "Session",
      run: openSubagentMenu
    }]
  }));
  Keymap.createLayer(() => ({
    enabled: active().type === "prompt" && route().type === "composer" && queuedPrompts().length > 0,
    commands: [{
      id: "session.queued_prompts",
      title: "View pending prompts",
      group: "Prompt",
      run: openQueuedMenu
    }]
  }));
  Keymap.createLayer(() => ({
    enabled: active().type === "prompt" && route().type === "subagent" && selectedTab()?.status === "running" && !!props.onSubagentInterrupt,
    priority: 1,
    commands: [{
      id: "composer.subagent.interrupt",
      title: "Interrupt subagent",
      group: "Session",
      run: () => {
        const current = selectedTab();
        if (current?.status !== "running") {
          return;
        }
        props.onSubagentInterrupt?.(current.sessionID);
      }
    }]
  }));
  createEffect(() => {
    const current = route();
    if (current.type !== "subagent") {
      return;
    }
    if (tabs().some(item => item.sessionID === current.sessionID)) {
      return;
    }
    closeTab();
  });
  createEffect(() => {
    if (route().type !== "subagent-menu") {
      return;
    }
    if (tabs().length > 0) {
      return;
    }
    closePanel();
  });
  createEffect(() => {
    if (route().type !== "queued-menu" || queuedPrompts().length > 0) return;
    closePanel();
  });
  createEffect(() => {
    if (active().type === "prompt") {
      return;
    }
    const current = route();
    if (current.type !== "command" && current.type !== "agent" && current.type !== "model" && current.type !== "variant" && current.type !== "settings" && current.type !== "queued-menu" && current.type !== "subagent-menu") {
      return;
    }
    closePanel();
  });
  createEffect(() => {
    props.onLayout({
      route: route(),
      subagentRows: subagentMenuRows()
    });
  });
  return (() => {
    var _el$ = _$createElement("box");
    _$setProp(_el$, "width", "100%");
    _$setProp(_el$, "height", "100%");
    _$setProp(_el$, "border", false);
    _$setProp(_el$, "backgroundColor", "transparent");
    _$setProp(_el$, "flexDirection", "column");
    _$setProp(_el$, "gap", 0);
    _$setProp(_el$, "padding", 0);
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return startupArt().length > 0;
      },
      get children() {
        const art = _$createElement("text");
        _$setProp(art, "wrapMode", "none");
        _$setProp(art, "flexShrink", 0);
        _$setProp(art, "selectable", false);
        _$effect(() => _$setProp(art, "fg", runTheme().splash.right));
        _$insert(art, () => startupArt().join("\n"));
        return art;
      }
    }), null);
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return startup();
      },
      children: layout => (() => {
        var _el$4 = _$createElement("box"),
          _el$5 = _$createElement("text"),
          _el$6 = _$createElement("span");
        _$insertNode(_el$4, _el$5);
        _$setProp(_el$4, "id", "mini-startup");
        _$setProp(_el$4, "justifyContent", "center");
        _$setProp(_el$4, "height", 1);
        _$setProp(_el$4, "flexShrink", 0);
        _$setProp(_el$4, "flexDirection", "row");
        _$insert(_el$4, _$createComponent(Show, {
          get when() {
            return layout().label.startsWith("\u25aa");
          },
          get children() {
            return _$createComponent(OneCellSpinner, {
              animation: SEED_LAUNCH,
              get color() {
                return runTheme().splash.right;
              },
              get animations() {
                return props.tuiConfig.animations;
              }
            });
          }
        }), _el$5);
        _$insertNode(_el$5, _el$6);
        _$setProp(_el$5, "wrapMode", "none");
        _$insert(_el$5, (() => {
          var _c$ = _$memo(() => !!layout().label.startsWith("\u25aa"));
          return () => _c$() ? layout().label.slice(1) : layout().label;
        })(), _el$6);
        _$insert(_el$6, () => layout().metadata);
        _$effect(_p$ => {
          var _v$3 = runTheme().splash.right,
            _v$4 = {
              fg: runTheme().splash.left
            };
          _v$3 !== _p$.e && (_p$.e = _$setProp(_el$5, "fg", _v$3, _p$.e));
          _v$4 !== _p$.t && (_p$.t = _$setProp(_el$6, "style", _v$4, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$4;
      })()
    }), null);
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return panel() || inspecting();
      },
      get children() {
        var _el$2 = _$createElement("box");
        _$setProp(_el$2, "width", "100%");
        _$setProp(_el$2, "height", 1);
        _$setProp(_el$2, "flexShrink", 0);
        _$setProp(_el$2, "backgroundColor", "transparent");
        return _el$2;
      }
    }), null);
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return inspecting();
      },
      get fallback() {
        return (() => {
          var _el$7 = _$createElement("box");
          _$setProp(_el$7, "width", "100%");
          _$setProp(_el$7, "flexDirection", "column");
          _$setProp(_el$7, "gap", 0);
          _$insert(_el$7, _$createComponent(For, {
            get each() {
              return [promptView()];
            },
            children: () => (() => {
              var _el$1 = _$createElement("box"),
                _el$10 = _$createElement("box"),
                _el$11 = _$createElement("box");
              _$insertNode(_el$1, _el$10);
              _$setProp(_el$1, "width", "100%");
              _$setProp(_el$1, "flexShrink", 0);
              _$insertNode(_el$10, _el$11);
              _$setProp(_el$10, "width", "100%");
              _$setProp(_el$10, "flexGrow", 1);
              _$setProp(_el$10, "paddingLeft", 0);
              _$setProp(_el$10, "paddingRight", 0);
              _$setProp(_el$10, "paddingTop", 0);
              _$setProp(_el$10, "flexDirection", "column");
              _$setProp(_el$10, "gap", 0);
              _$setProp(_el$11, "width", "100%");
              _$setProp(_el$11, "flexGrow", 1);
              _$setProp(_el$11, "flexShrink", 1);
              _$setProp(_el$11, "flexDirection", "column");
              _$insert(_el$11, _$createComponent(Switch, {
                get children() {
                  return [_$createComponent(Match, {
                    get when() {
                      return _$memo(() => active().type === "prompt")() && route().type === "composer";
                    },
                    get children() {
                      return _$createComponent(RunPromptBody, {
                        theme: theme,
                        get cursorStyle() {
                          return props.tuiConfig.cursor;
                        },
                        background: () => runTheme().background,
                        rail: () => shell() ? theme().formfieldFocusedText : agentColor(),
                        get mono() {
                          return props.mono;
                        },
                        get placeholder() {
                          return composer.placeholder;
                        },
                        get onSubmit() {
                          return composer.onSubmit;
                        },
                        get onKeyDown() {
                          return composer.onKeyDown;
                        },
                        get onPaste() {
                          return composer.onPaste;
                        },
                        get images() {
                          return composer.images;
                        },
                        get layout() {
                          return composer.layout;
                        },
                        get onContentChange() {
                          return composer.onContentChange;
                        },
                        get onSizeChange() {
                          return composer.onSizeChange;
                        },
                        get bind() {
                          return composer.bind;
                        }
                      });
                    }
                  }), _$createComponent(Match, {
                    get when() {
                      return selectingSubagent();
                    },
                    get children() {
                      return _$createComponent(RunSubagentSelectBody, {
                        theme: theme,
                        tabs: tabs,
                        current: selected,
                        onClose: closePanel,
                        onSelect: openTab,
                        onRows: setSubagentMenuRows,
                        get mono() {
                          return props.mono;
                        }
                      });
                    }
                  }), _$createComponent(Match, {
                    get when() {
                      return selectingQueued();
                    },
                    get children() {
                      return _$createComponent(RunQueuedPromptSelectBody, {
                        theme: theme,
                        prompts: queuedPrompts,
                        onClose: closePanel,
                        onSelect: async item => {
                          if (await queuedPromptAction(item.delivery === "queue" ? "steer" : "queue", item.messageID)) closePanel();
                        },
                        onUndo: async item => {
                          const current = composer.current();
                          if (current.mode === "shell" && current.text) {
                            props.onStatus("leave shell mode before undoing a queued prompt");
                            return;
                          }
                          if (!(await queuedPromptAction("cancel", item.messageID, "undo"))) return;
                          closePanel();
                          composer.replacePrompt(promptAppend(composer.current(), item.prompt, renderer.widthMethod));
                        },
                        onDelete: item => {
                          void queuedPromptAction("cancel", item.messageID);
                        },
                        onRows: setSubagentMenuRows,
                        get mono() {
                          return props.mono;
                        }
                      });
                    }
                  }), _$createComponent(Match, {
                    get when() {
                      return commanding();
                    },
                    get children() {
                      return _$createComponent(RunCommandMenuBody, {
                        theme: theme,
                        get commands() {
                          return props.commands;
                        },
                        subagents: tabs,
                        queued: queuedPrompts,
                        get variants() {
                          return props.variants;
                        },
                        get variantCycle() {
                          return variantCycle();
                        },
                        onClose: closePanel,
                        onAgent: openAgent,
                        onModel: openModel,
                        onEditor: () => {
                          closePanel();
                          void composer.openEditor();
                        },
                        onSubagent: openSubagentMenu,
                        onQueued: openQueuedMenu,
                        onVariant: openVariant,
                        onSettings: openSettings,
                        onVariantCycle: () => {
                          props.onCycle();
                          closePanel();
                        },
                        onStatus: () => {
                          props.onStatus(footerStatus());
                          closePanel();
                        },
                        onCommand: name => {
                          composer.submitText(`/${name}`);
                          closePanel();
                        },
                        onNew: () => {
                          composer.submitText("/new");
                          closePanel();
                        },
                        onClear: () => {
                          closePanel();
                          clearScreen();
                        },
                        get onExit() {
                          return props.onExit;
                        },
                        get clearShortcut() {
                          return shortcut("app.clear");
                        },
                        get mono() {
                          return props.mono;
                        }
                      });
                    }
                  }), _$createComponent(Match, {
                    get when() {
                      return agenting();
                    },
                    get children() {
                      return _$createComponent(RunAgentSelectBody, {
                        theme: theme,
                        get agents() {
                          return props.agents;
                        },
                        get current() {
                          return props.currentAgentID;
                        },
                        onClose: closePanel,
                        onSelect: agent => {
                          props.onAgentSelect(agent);
                          closePanel();
                        },
                        get mono() {
                          return props.mono;
                        }
                      });
                    }
                  }), _$createComponent(Match, {
                    get when() {
                      return modeling();
                    },
                    get children() {
                      return _$createComponent(RunModelSelectBody, {
                        theme: theme,
                        get providers() {
                          return props.providers;
                        },
                        get current() {
                          return props.currentModel;
                        },
                        onClose: closePanel,
                        onSelect: model => {
                          props.onModelSelect(model);
                          closePanel();
                        },
                        get mono() {
                          return props.mono;
                        }
                      });
                    }
                  }), _$createComponent(Match, {
                    get when() {
                      return varianting();
                    },
                    get children() {
                      return _$createComponent(RunVariantSelectBody, {
                        theme: theme,
                        get variants() {
                          return props.variants;
                        },
                        get current() {
                          return props.currentVariant;
                        },
                        onClose: closePanel,
                        onSelect: variant => {
                          props.onVariantSelect(variant);
                          closePanel();
                        },
                        get mono() {
                          return props.mono;
                        }
                      });
                    }
                  }), _$createComponent(Match, {
                    get when() {
                      return setting();
                    },
                    get children() {
                      return _$createComponent(RunSettingsBody, {
                        theme: theme,
                        get settings() {
                          return props.miniSettings;
                        },
                        onClose: closePanel,
                        get onChange() {
                          return props.onMiniSettingChange;
                        },
                        get mono() {
                          return props.mono;
                        },
                        get animations() {
                          return props.tuiConfig.animations;
                        }
                      });
                    }
                  }), _$createComponent(Match, {
                    get when() {
                      return active().type === "permission";
                    },
                    get children() {
                      return _$createComponent(RunPermissionBody, {
                        get request() {
                          return permission().request;
                        },
                        get directory() {
                          return props.directory;
                        },
                        get theme() {
                          return theme();
                        },
                        get block() {
                          return block();
                        },
                        get onReply() {
                          return props.onPermissionReply;
                        },
                        get mono() {
                          return props.mono;
                        }
                      });
                    }
                  }), _$createComponent(Match, {
                    get when() {
                      return active().type === "form";
                    },
                    get children() {
                      return _$createComponent(For, {
                        get each() {
                          return _$memo(() => !!form())() ? [form()] : [];
                        },
                        children: value => _$createComponent(RunFormBody, {
                          get request() {
                            return value.request;
                          },
                          get theme() {
                            return theme();
                          },
                          get state() {
                            return formStates.get(value.request.id) ?? createFormBodyState(value.request);
                          },
                          onState: state => {
                            if (!formsAbsent && !settledForms.has(state.formID)) formStates.set(state.formID, state);
                          },
                          onReply: async input => {
                            await props.onFormReply(input);
                            settledForms.add(input.formID);
                            formStates.delete(input.formID);
                          },
                          onCancel: async input => {
                            await props.onFormCancel(input);
                            settledForms.add(input.formID);
                            formStates.delete(input.formID);
                          },
                          get mono() {
                            return props.mono;
                          }
                        })
                      });
                    }
                  })];
                }
              }));
              _$effect(_p$ => {
                var _v$8 = panel() || prompt() ? false : ["left"],
                  _v$9 = panel() || prompt() ? undefined : theme().border,
                  _v$0 = panel() || prompt() ? undefined : {
                    ...EMPTY_BORDER,
                    vertical: props.mono ? "|" : "█"
                  },
                  _v$1 = panel() || prompt() ? "transparent" : theme().surface;
                _v$8 !== _p$.e && (_p$.e = _$setProp(_el$1, "border", _v$8, _p$.e));
                _v$9 !== _p$.t && (_p$.t = _$setProp(_el$1, "borderColor", _v$9, _p$.t));
                _v$0 !== _p$.a && (_p$.a = _$setProp(_el$1, "customBorderChars", _v$0, _p$.a));
                _v$1 !== _p$.o && (_p$.o = _$setProp(_el$10, "backgroundColor", _v$1, _p$.o));
                return _p$;
              }, {
                e: undefined,
                t: undefined,
                a: undefined,
                o: undefined
              });
              return _el$1;
            })()
          }), null);
          _$insert(_el$7, _$createComponent(Show, {
            get when() {
              return _$memo(() => !!!panel())() && menu();
            },
            get children() {
              return _$createComponent(RunFooterMenu, {
                theme: theme,
                get items() {
                  return composer.options;
                },
                get selected() {
                  return composer.selected;
                },
                get offset() {
                  return composer.offset;
                },
                get rows() {
                  return composer.rows;
                },
                limit: FOOTER_MENU_ROWS,
                border: false,
                paddingLeft: 2,
                paddingRight: 2,
                get mono() {
                  return props.mono;
                }
              });
            }
          }), null);
          _$insert(_el$7, _$createComponent(Show, {
            get when() {
              return _$memo(() => !!!panel())() && !menu();
            },
            get children() {
              var _el$8 = _$createElement("box");
              _$setProp(_el$8, "id", "mini-statusline");
              _$setProp(_el$8, "width", "100%");
              _$setProp(_el$8, "flexDirection", "row");
              _$setProp(_el$8, "gap", 1);
              _$setProp(_el$8, "flexShrink", 0);
              _$setProp(_el$8, "backgroundColor", "transparent");
              _$insert(_el$8, _$createComponent(Show, {
                get when() {
                  return busy();
                },
                get children() {
                  var _el$9 = _$createElement("box");
                  _$setProp(_el$9, "id", "mini-work-spinner");
                  _$setProp(_el$9, "width", 1);
                  _$setProp(_el$9, "flexShrink", 0);
                  _$insert(_el$9, _$createComponent(OneCellSpinner, {
                    get animation() {
                      return _$memo(() => !!props.mono)() ? SEED_MONO : WORK_SPINNERS[props.miniSettings().work_spinner];
                    },
                    get color() {
                      return agentColor();
                    },
                    get animations() {
                      return props.tuiConfig.animations;
                    },
                    get glow() {
                      return !props.mono;
                    },
                    get still() {
                      return props.mono ? "*" : undefined;
                    },
                    get age() {
                      return performance.now() - (started() ?? performance.now());
                    }
                  }));
                  return _el$9;
                }
              }), null);
              _$insert(_el$8, _$createComponent(Show, {
                get when() {
                  return statusSections().length > 0;
                },
                get children() {
                  var _el$0 = _$createElement("text");
                  _$setProp(_el$0, "wrapMode", "word");
                  _$setProp(_el$0, "flexShrink", 0);
                  _$insert(_el$0, _$createComponent(For, {
                    get each() {
                      return statusSections();
                    },
                    children: (section, index) => [_$createComponent(Show, {
                      get when() {
                        return index() > 0;
                      },
                      get children() {
                        var _el$12 = _$createElement("span");
                        _$insert(_el$12, () => props.mono ? " - " : " · ");
                        _$effect(_$p => _$setProp(_el$12, "style", {
                          fg: theme().muted
                        }, _$p));
                        return _el$12;
                      }
                    }), _$createComponent(For, {
                      get each() {
                        return section.parts;
                      },
                      children: part => (() => {
                        var _el$13 = _$createElement("span");
                        _$insert(_el$13, () => part.text);
                        _$effect(_$p => _$setProp(_el$13, "style", {
                          fg: statusColors()[part.tone]
                        }, _$p));
                        return _el$13;
                      })()
                    })]
                  }));
                  _$effect(_p$ => {
                    var _v$5 = statusColor(),
                      _v$6 = statusWidth(),
                      _v$7 = statusRows();
                    _v$5 !== _p$.e && (_p$.e = _$setProp(_el$0, "fg", _v$5, _p$.e));
                    _v$6 !== _p$.t && (_p$.t = _$setProp(_el$0, "width", _v$6, _p$.t));
                    _v$7 !== _p$.a && (_p$.a = _$setProp(_el$0, "height", _v$7, _p$.a));
                    return _p$;
                  }, {
                    e: undefined,
                    t: undefined,
                    a: undefined
                  });
                  return _el$0;
                }
              }), null);
              return _el$8;
            }
          }), null);
          return _el$7;
        })();
      },
      get children() {
        var _el$3 = _$createElement("box");
        _$setProp(_el$3, "width", "100%");
        _$setProp(_el$3, "flexGrow", 1);
        _$setProp(_el$3, "flexShrink", 1);
        _$setProp(_el$3, "border", ["left"]);
        _$insert(_el$3, _$createComponent(RunFooterSubagentBody, {
          active: inspecting,
          theme: runTheme,
          tab: selectedTab,
          index: selectedIndex,
          total: () => tabs().length,
          detail: detail,
          onCycle: cycleTab,
          onClose: closeTab,
          interrupt: () => subagentInterruptShortcut() || undefined,
          shellOutput: () => props.miniSettings().shell_output === "show",
          get mono() {
            return props.mono;
          }
        }));
        _$effect(_p$ => {
          var _v$ = theme().border,
            _v$2 = {
              ...EMPTY_BORDER,
              vertical: props.mono ? "|" : "┃"
            };
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$3, "borderColor", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$3, "customBorderChars", _v$2, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$3;
      }
    }), null);
    return _el$;
  })();
}
