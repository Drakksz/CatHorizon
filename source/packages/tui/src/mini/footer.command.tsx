import { createComponent as _$createComponent } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
/** @jsxImportSource @opentui/solid */
import { TextAttributes } from "@opentui/core";
import { useKeyboard, useRenderer, useTerminalDimensions } from "@opentui/solid";
import fuzzysort from "fuzzysort";
import { createEffect, createMemo, createSignal } from "solid-js";
import { Keymap } from "../context/keymap";
import { Config } from "../config";
import { OneCellSpinner } from "../component/one-cell-spinner";
import { SEED_MONO, WORK_SPINNERS } from "../ui/one-cell-motion";
import { FOOTER_COMPACT_WIDTH, RunFooterMenu, createFooterMenuState, footerMenuText } from "./footer.menu";
import { stringWidth } from "../util/string-width";
import { monoShortcut } from "./mono";
import { matchMiniVerbosity, verbosityChange, verbosityLabel } from "./verbosity";
const PANEL_PAD = 2;
const panelPad = mono => mono ? 1 : PANEL_PAD;
const PANEL_LIST_ROWS = 10;
const PANEL_FRAME_ROWS = 6;
export const RUN_COMMAND_PANEL_ROWS = PANEL_LIST_ROWS + PANEL_FRAME_ROWS;
const SUBAGENT_LIST_ROWS = 12;
export const RUN_SUBAGENT_PANEL_ROWS = SUBAGENT_LIST_ROWS + PANEL_FRAME_ROWS;
export function footerPanelLayout(height, limit = PANEL_LIST_ROWS) {
  const available = Math.max(3, height - 1);
  const compact = available < limit + PANEL_FRAME_ROWS;
  const frame = compact ? 2 : PANEL_FRAME_ROWS;
  return {
    compact,
    frame,
    limit: Math.max(1, Math.min(limit, available - frame))
  };
}
const HALF_BLOCK_BORDER = {
  topLeft: "",
  bottomLeft: "",
  vertical: "",
  topRight: "",
  bottomRight: "",
  horizontal: "▀",
  bottomT: "",
  topT: "",
  cross: "",
  leftT: "",
  rightT: ""
};
function countLabel(count, total, query) {
  if (!query.trim()) {
    return `${total}`;
  }
  return `${count}/${total}`;
}
function subagentStatusLabel(status) {
  if (status === "completed") {
    return "done";
  }
  if (status === "cancelled") {
    return "cancelled";
  }
  if (status === "error") {
    return "error";
  }
  return "running";
}
function match(query, entries) {
  const text = query.trim();
  if (!text) {
    return entries;
  }
  return fuzzysort.go(text, entries, {
    keys: ["display", "category", "description", "keywords"]
  }).map(item => item.obj);
}
function createSearchablePanelController(input) {
  const renderer = useRenderer();
  const term = useTerminalDimensions();
  const layout = createMemo(() => {
    term();
    // The panel mounts before the footer expands, so its initial render height is stale.
    return footerPanelLayout(renderer.terminalHeight, input.limit);
  });
  let field;
  const [query, setQuery] = createSignal("");
  const items = createMemo(() => match(query(), input.entries()));
  const menu = createFooterMenuState({
    count: () => items().length,
    limit: () => layout().limit
  });
  const selected = () => items()[menu.selected()];
  createEffect(() => {
    query();
    menu.reset();
  });
  createEffect(() => {
    if (!input.isCurrent || query().trim()) {
      return;
    }
    const index = items().findIndex(input.isCurrent);
    if (index !== -1) {
      menu.reveal(index);
    }
  });
  createEffect(() => {
    input.onRows?.(menu.rows() + layout().frame);
  });
  useKeyboard(event => {
    if (event.defaultPrevented) {
      return;
    }
    if (input.onKey?.(event, selected())) {
      return;
    }
    const name = event.name.toLowerCase();
    if (input.closeOnFirstUp && name === "up" && menu.selected() === 0) {
      event.preventDefault();
      input.onClose();
      return;
    }
    const ctrl = event.ctrl && !event.meta && !event.shift && !event.super;
    if (name === "escape" || ctrl && name === "c") {
      event.preventDefault();
      input.onClose();
      return;
    }
    if (name === "up" || ctrl && name === "p") {
      event.preventDefault();
      menu.move(-1);
      return;
    }
    if (name === "down" || ctrl && name === "n") {
      event.preventDefault();
      menu.move(1);
      return;
    }
    if (name === "pageup") {
      event.preventDefault();
      menu.reveal(menu.selected() - Math.max(1, menu.limit() - 1));
      return;
    }
    if (name === "pagedown") {
      event.preventDefault();
      menu.reveal(menu.selected() + Math.max(1, menu.limit() - 1));
      return;
    }
    if (name === "home") {
      event.preventDefault();
      menu.reveal(0);
      return;
    }
    if (name === "end") {
      event.preventDefault();
      menu.reveal(Number.POSITIVE_INFINITY);
      return;
    }
    if (name === "return") {
      event.preventDefault();
      const item = selected();
      if (item) {
        input.onSelect(item);
      }
      return;
    }
    if (ctrl && name === "u") {
      event.preventDefault();
      setQuery("");
      field?.setText("");
    }
  });
  return {
    query,
    setQuery,
    items,
    menu,
    layout,
    inputRef(input) {
      field = input;
    }
  };
}
function PanelShell(props) {
  const term = useTerminalDimensions();
  const pad = () => term().width < FOOTER_COMPACT_WIDTH ? 1 : panelPad(props.mono);
  const header = createMemo(() => {
    const width = Math.max(0, term().width - pad() * 2 - 4);
    const title = footerMenuText(props.title, width, props.mono);
    const count = countLabel(props.count, props.total, props.query);
    const showCount = props.countVisible !== false && stringWidth(props.title) + stringWidth(count) + 1 <= width;
    const hint = props.hint && stringWidth(props.title) + (showCount ? stringWidth(count) + 1 : 0) + stringWidth(props.hint) + 3 <= width;
    return {
      title,
      count: showCount ? count : undefined,
      hint: hint ? props.hint : undefined
    };
  });
  const background = () => props.background === false ? "transparent" : props.theme().shade;
  const content = [(() => {
    var _el$ = _$createElement("box");
    _$setProp(_el$, "flexShrink", 0);
    _$effect(_p$ => {
      var _v$ = props.layout.compact ? 0 : 1,
        _v$2 = background();
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "height", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "backgroundColor", _v$2, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$;
  })(), (() => {
    var _el$2 = _$createElement("box"),
      _el$3 = _$createElement("text"),
      _el$4 = _$createElement("box"),
      _el$5 = _$createElement("text"),
      _el$6 = _$createTextNode(`esc`);
    _$insertNode(_el$2, _el$3);
    _$insertNode(_el$2, _el$4);
    _$insertNode(_el$2, _el$5);
    _$setProp(_el$2, "width", "100%");
    _$setProp(_el$2, "height", 1);
    _$setProp(_el$2, "flexDirection", "row");
    _$setProp(_el$2, "gap", 0);
    _$setProp(_el$2, "flexShrink", 0);
    _$setProp(_el$3, "wrapMode", "none");
    _$setProp(_el$3, "flexShrink", 0);
    _$insert(_el$3, () => header().title);
    _$insert(_el$2, (() => {
      var _c$ = _$memo(() => !!header().count);
      return () => _c$() ? (() => {
        var _el$10 = _$createElement("text");
        _$setProp(_el$10, "wrapMode", "none");
        _$setProp(_el$10, "flexShrink", 0);
        _$insert(_el$10, () => " " + header().count);
        _$effect(_$p => _$setProp(_el$10, "fg", props.theme().muted, _$p));
        return _el$10;
      })() : null;
    })(), _el$4);
    _$setProp(_el$4, "minWidth", 1);
    _$setProp(_el$4, "flexGrow", 1);
    _$setProp(_el$4, "flexShrink", 1);
    _$setProp(_el$4, "backgroundColor", "transparent");
    _$insertNode(_el$5, _el$6);
    _$setProp(_el$5, "wrapMode", "none");
    _$setProp(_el$5, "flexShrink", 0);
    _$insert(_el$5, (() => {
      var _c$2 = _$memo(() => !!header().hint);
      return () => _c$2() ? `${header().hint} ${props.mono ? "-" : "·"} ` : "";
    })(), _el$6);
    _$effect(_p$ => {
      var _v$3 = pad(),
        _v$4 = pad(),
        _v$5 = background(),
        _v$6 = props.theme().text,
        _v$7 = TextAttributes.BOLD,
        _v$8 = props.theme().muted;
      _v$3 !== _p$.e && (_p$.e = _$setProp(_el$2, "paddingLeft", _v$3, _p$.e));
      _v$4 !== _p$.t && (_p$.t = _$setProp(_el$2, "paddingRight", _v$4, _p$.t));
      _v$5 !== _p$.a && (_p$.a = _$setProp(_el$2, "backgroundColor", _v$5, _p$.a));
      _v$6 !== _p$.o && (_p$.o = _$setProp(_el$3, "fg", _v$6, _p$.o));
      _v$7 !== _p$.i && (_p$.i = _$setProp(_el$3, "attributes", _v$7, _p$.i));
      _v$8 !== _p$.n && (_p$.n = _$setProp(_el$5, "fg", _v$8, _p$.n));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined
    });
    return _el$2;
  })(), (() => {
    var _el$7 = _$createElement("box");
    _$setProp(_el$7, "flexShrink", 0);
    _$effect(_p$ => {
      var _v$9 = props.layout.compact ? 0 : 1,
        _v$0 = background();
      _v$9 !== _p$.e && (_p$.e = _$setProp(_el$7, "height", _v$9, _p$.e));
      _v$0 !== _p$.t && (_p$.t = _$setProp(_el$7, "backgroundColor", _v$0, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$7;
  })(), (() => {
    var _el$8 = _$createElement("box"),
      _el$9 = _$createElement("input");
    _$insertNode(_el$8, _el$9);
    _$setProp(_el$8, "width", "100%");
    _$setProp(_el$8, "height", 1);
    _$setProp(_el$8, "flexShrink", 0);
    _$use(input => {
      props.inputRef(input);
      input.traits = {
        status: "FILTER"
      };
      queueMicrotask(() => {
        if (!input.isDestroyed) {
          input.focus();
        }
      });
    }, _el$9);
    _$setProp(_el$9, "width", "100%");
    _$effect(_p$ => {
      var _v$1 = pad(),
        _v$10 = pad(),
        _v$11 = background(),
        _v$12 = props.background === false ? "transparent" : props.theme().formfieldFocusedBg,
        _v$13 = props.background === false ? props.theme().formfieldText : props.theme().formfieldFocusedText,
        _v$14 = props.placeholder,
        _v$15 = props.theme().muted,
        _v$16 = props.background === false ? props.theme().formfieldText : props.theme().formfieldFocusedText,
        _v$17 = props.onQuery;
      _v$1 !== _p$.e && (_p$.e = _$setProp(_el$8, "paddingLeft", _v$1, _p$.e));
      _v$10 !== _p$.t && (_p$.t = _$setProp(_el$8, "paddingRight", _v$10, _p$.t));
      _v$11 !== _p$.a && (_p$.a = _$setProp(_el$8, "backgroundColor", _v$11, _p$.a));
      _v$12 !== _p$.o && (_p$.o = _$setProp(_el$9, "focusedBackgroundColor", _v$12, _p$.o));
      _v$13 !== _p$.i && (_p$.i = _$setProp(_el$9, "focusedTextColor", _v$13, _p$.i));
      _v$14 !== _p$.n && (_p$.n = _$setProp(_el$9, "placeholder", _v$14, _p$.n));
      _v$15 !== _p$.s && (_p$.s = _$setProp(_el$9, "placeholderColor", _v$15, _p$.s));
      _v$16 !== _p$.h && (_p$.h = _$setProp(_el$9, "cursorColor", _v$16, _p$.h));
      _v$17 !== _p$.r && (_p$.r = _$setProp(_el$9, "onInput", _v$17, _p$.r));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined,
      s: undefined,
      h: undefined,
      r: undefined
    });
    return _el$8;
  })(), (() => {
    var _el$0 = _$createElement("box");
    _$setProp(_el$0, "flexShrink", 0);
    _$effect(_p$ => {
      var _v$18 = props.layout.compact ? 0 : 1,
        _v$19 = background();
      _v$18 !== _p$.e && (_p$.e = _$setProp(_el$0, "height", _v$18, _p$.e));
      _v$19 !== _p$.t && (_p$.t = _$setProp(_el$0, "backgroundColor", _v$19, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$0;
  })(), (() => {
    var _el$1 = _$createElement("box");
    _$setProp(_el$1, "width", "100%");
    _$setProp(_el$1, "flexDirection", "column");
    _$setProp(_el$1, "flexShrink", 0);
    _$insert(_el$1, () => props.children);
    _$effect(_$p => _$setProp(_el$1, "backgroundColor", background(), _$p));
    return _el$1;
  })()];
  return (() => {
    var _el$11 = _$createElement("box"),
      _el$12 = _$createElement("box"),
      _el$13 = _$createElement("box");
    _$insertNode(_el$11, _el$12);
    _$insertNode(_el$11, _el$13);
    _$setProp(_el$11, "width", "100%");
    _$setProp(_el$11, "flexDirection", "column");
    _$setProp(_el$11, "border", false);
    _$setProp(_el$11, "backgroundColor", "transparent");
    _$setProp(_el$11, "flexShrink", 0);
    _$setProp(_el$12, "width", "100%");
    _$setProp(_el$12, "flexDirection", "column");
    _$setProp(_el$12, "border", false);
    _$setProp(_el$12, "backgroundColor", "transparent");
    _$setProp(_el$12, "flexShrink", 0);
    _$insert(_el$12, content);
    _$setProp(_el$13, "width", "100%");
    _$setProp(_el$13, "border", false);
    _$setProp(_el$13, "backgroundColor", "transparent");
    _$setProp(_el$13, "flexShrink", 0);
    _$insert(_el$13, (() => {
      var _c$3 = _$memo(() => !!(props.layout.compact || props.mono || props.background === false));
      return () => _c$3() ? null : (() => {
        var _el$14 = _$createElement("box");
        _$setProp(_el$14, "width", "100%");
        _$setProp(_el$14, "height", 1);
        _$setProp(_el$14, "border", ["bottom"]);
        _$setProp(_el$14, "backgroundColor", "transparent");
        _$setProp(_el$14, "customBorderChars", HALF_BLOCK_BORDER);
        _$effect(_$p => _$setProp(_el$14, "borderColor", background(), _$p));
        return _el$14;
      })();
    })());
    _$effect(_$p => _$setProp(_el$13, "height", props.layout.compact ? 0 : 1, _$p));
    return _el$11;
  })();
}
export function RunCommandMenuBody(props) {
  const activeSubagentCount = createMemo(() => props.subagents().filter(item => item.status === "running").length);
  const entries = createMemo(() => {
    const session = [{
      action: "editor",
      category: "Session",
      display: "Open editor",
      footer: "/editor",
      keywords: "editor compose draft external editor"
    }, {
      action: "status",
      category: "Session",
      display: "Show status",
      keywords: "status activity model context usage footer"
    }, ...(props.subagents().length > 0 ? [{
      action: "subagent",
      category: "Session",
      display: "View subagents",
      footer: activeSubagentCount() > 0 ? `${activeSubagentCount()} active` : `${props.subagents().length} recent`,
      keywords: props.subagents().map(item => `${item.label} ${item.description} ${item.title ?? ""}`).join(" ")
    }] : []), {
      action: "slash",
      category: "Session",
      name: "compact",
      display: "Compact session",
      footer: "/compact",
      keywords: "compact session context"
    }, {
      action: "slash",
      category: "Session",
      name: "new",
      display: "New session",
      footer: "/new",
      keywords: "new session clear"
    }];
    const agent = [{
      action: "agent",
      category: "Agent",
      display: "Switch agent"
    }, {
      action: "model",
      category: "Agent",
      display: "Switch model"
    }, ...(props.queued().length > 0 ? [{
      action: "queued",
      category: "Agent",
      display: "View pending prompts",
      footer: `${props.queued().length} pending`,
      keywords: props.queued().map(item => item.prompt.text).join(" ")
    }] : []), {
      action: "variant.cycle",
      category: "Agent",
      display: "Variant cycle",
      footer: props.variantCycle,
      keywords: "variant cycle"
    }, ...(props.variants().length > 0 ? [{
      action: "variant.list",
      category: "Agent",
      display: "Switch model variant",
      keywords: `variant variants ${props.variants().join(" ")}`
    }] : [])];
    return [...session, ...agent, {
      action: "clear",
      category: "System",
      display: "Clear screen",
      footer: props.clearShortcut,
      keywords: "clear screen cls redraw"
    }, {
      action: "settings",
      category: "System",
      display: "Settings",
      footer: "/settings",
      keywords: "/settings settings preferences configuration"
    }, {
      action: "exit",
      category: "System",
      display: "Exit",
      footer: "/exit",
      keywords: "/exit exit"
    }];
  });
  const pick = item => {
    if (item.action === "agent") {
      props.onAgent();
      return;
    }
    if (item.action === "model") {
      props.onModel();
      return;
    }
    if (item.action === "editor") {
      props.onEditor();
      return;
    }
    if (item.action === "subagent") {
      props.onSubagent();
      return;
    }
    if (item.action === "queued") {
      props.onQueued();
      return;
    }
    if (item.action === "variant.cycle") {
      props.onVariantCycle();
      return;
    }
    if (item.action === "variant.list") {
      props.onVariant();
      return;
    }
    if (item.action === "status") {
      props.onStatus();
      return;
    }
    if (item.action === "settings") {
      props.onSettings();
      return;
    }
    if (item.action === "clear") {
      props.onClear?.();
      return;
    }
    if (item.action === "exit") {
      props.onExit();
      return;
    }
    if (item.name === "new") {
      props.onNew();
      return;
    }
    props.onCommand(item.name);
  };
  const controller = createSearchablePanelController({
    entries,
    limit: PANEL_LIST_ROWS,
    onClose: props.onClose,
    onSelect: pick
  });
  return _$createComponent(PanelShell, {
    title: "Commands",
    get layout() {
      return controller.layout();
    },
    countVisible: false,
    get query() {
      return controller.query();
    },
    get count() {
      return controller.items().length;
    },
    get total() {
      return entries().length;
    },
    placeholder: "Search",
    get theme() {
      return props.theme;
    },
    get inputRef() {
      return controller.inputRef;
    },
    get onQuery() {
      return controller.setQuery;
    },
    get mono() {
      return props.mono;
    },
    get children() {
      return _$createComponent(RunFooterMenu, {
        get theme() {
          return props.theme;
        },
        get items() {
          return controller.items;
        },
        get selected() {
          return controller.menu.selected;
        },
        get offset() {
          return controller.menu.offset;
        },
        get rows() {
          return controller.menu.limit;
        },
        get limit() {
          return controller.menu.limit();
        },
        get compact() {
          return controller.layout().compact;
        },
        empty: "No results found",
        border: false,
        get paddingLeft() {
          return panelPad(props.mono);
        },
        get paddingRight() {
          return panelPad(props.mono);
        },
        get grouped() {
          return !controller.query().trim();
        },
        background: true,
        get headerColor() {
          return props.theme().muted;
        },
        get mono() {
          return props.mono;
        }
      });
    }
  });
}
export function RunAgentSelectBody(props) {
  const entries = createMemo(() => props.agents().filter(agent => agent.mode !== "subagent" && !agent.hidden).map(agent => ({
    category: "",
    display: agent.id,
    description: agent.description,
    footer: props.current() === agent.id ? "current" : undefined,
    footerTone: "selection",
    keywords: `${agent.id} ${agent.name} ${agent.description ?? ""}`,
    id: agent.id,
    current: props.current() === agent.id
  })));
  const controller = createSearchablePanelController({
    entries,
    limit: PANEL_LIST_ROWS,
    onClose: props.onClose,
    onSelect: item => props.onSelect(item.id),
    isCurrent: item => item.current
  });
  return _$createComponent(PanelShell, {
    title: "Select agent",
    get layout() {
      return controller.layout();
    },
    get query() {
      return controller.query();
    },
    get count() {
      return controller.items().length;
    },
    get total() {
      return entries().length;
    },
    placeholder: "Search",
    get theme() {
      return props.theme;
    },
    get inputRef() {
      return controller.inputRef;
    },
    get onQuery() {
      return controller.setQuery;
    },
    get mono() {
      return props.mono;
    },
    get children() {
      return _$createComponent(RunFooterMenu, {
        get theme() {
          return props.theme;
        },
        get items() {
          return controller.items;
        },
        get selected() {
          return controller.menu.selected;
        },
        get offset() {
          return controller.menu.offset;
        },
        get rows() {
          return controller.menu.limit;
        },
        get limit() {
          return controller.menu.limit();
        },
        get compact() {
          return controller.layout().compact;
        },
        empty: "No agents found",
        border: false,
        get paddingLeft() {
          return panelPad(props.mono);
        },
        get paddingRight() {
          return panelPad(props.mono);
        },
        grouped: false,
        background: true,
        get mono() {
          return props.mono;
        }
      });
    }
  });
}
export function RunSettingsBody(props) {
  const [saving, setSaving] = createSignal();
  const entries = createMemo(() => [{
    category: "Transcript",
    display: "Verbosity",
    footer: saving() === "verbosity" ? "saving" : verbosityLabel(matchMiniVerbosity(props.settings())),
    footerTone: saving() === "verbosity" ? "running" : "selection",
    keywords: `verbosity quiet default everything custom noise ${verbosityLabel(matchMiniVerbosity(props.settings()))}`,
    key: "verbosity"
  }, {
    category: "Transcript",
    display: "Thinking",
    footer: saving() === "thinking" ? "saving" : props.settings().thinking,
    footerTone: saving() === "thinking" ? "running" : "selection",
    keywords: `thinking reasoning ${props.settings().thinking}`,
    key: "thinking"
  }, {
    category: "Transcript",
    display: "Tools",
    footer: saving() === "tools" ? "saving" : props.settings().tools,
    footerTone: saving() === "tools" ? "running" : "selection",
    keywords: `tools files skills activity work steps intermediate ${props.settings().tools}`,
    key: "tools"
  }, {
    category: "Transcript",
    display: "Shell",
    footer: saving() === "shell_output" ? "saving" : props.settings().shell_output,
    footerTone: saving() === "shell_output" ? "running" : "selection",
    keywords: `shell tool command output ${props.settings().shell_output}`,
    key: "shell_output"
  }, {
    category: "Transcript",
    display: "Turn summary",
    footer: saving() === "turn_summary" ? "saving" : props.settings().turn_summary,
    footerTone: saving() === "turn_summary" ? "running" : "selection",
    keywords: `turn summary agent model duration ${props.settings().turn_summary}`,
    key: "turn_summary"
  }, {
    category: "Terminal",
    display: "Footer details",
    footer: saving() === "footer" ? "saving" : props.settings().footer,
    footerTone: saving() === "footer" ? "running" : "selection",
    keywords: `footer status activity model context usage ${props.settings().footer}`,
    key: "footer"
  }, {
    category: "Terminal",
    display: "Splash",
    footer: saving() === "splash" ? "saving" : props.settings().splash,
    footerTone: saving() === "splash" ? "running" : "selection",
    keywords: `splash entry exit banner ${props.settings().splash}`,
    key: "splash"
  }, {
    category: "Terminal",
    display: "Monochrome UI",
    footer: saving() === "mono" ? "saving" : props.settings().mono ? "on" : "off",
    footerTone: saving() === "mono" ? "running" : "selection",
    keywords: `mono monochrome ascii legacy compat terminal ${props.settings().mono ? "on" : "off"}`,
    key: "mono"
  }, {
    category: "Terminal",
    display: "Work spinner",
    icon: color => _$createComponent(OneCellSpinner, {
      get animation() {
        return _$memo(() => !!props.mono)() ? SEED_MONO : WORK_SPINNERS[props.settings().work_spinner];
      },
      color: color,
      get animations() {
        return props.animations;
      },
      get glow() {
        return !props.mono;
      },
      get still() {
        return props.mono ? "*" : undefined;
      }
    }),
    footer: saving() === "work_spinner" ? "saving" : props.settings().work_spinner.replace("block-", "").replaceAll("-", " "),
    footerTone: saving() === "work_spinner" ? "running" : "selection",
    keywords: `work spinner animation ${props.settings().work_spinner}`,
    key: "work_spinner"
  }]);
  const change = (item, direction = 1) => {
    if (saving()) return;
    const spinners = Config.MiniWorkSpinner.literals;
    const next = item.key === "verbosity" ? verbosityChange(props.settings(), direction < 0 ? -1 : 1) : item.key === "work_spinner" ? {
      key: "work_spinner",
      value: spinners[(spinners.indexOf(props.settings().work_spinner) + direction + spinners.length) % spinners.length]
    } : item.key === "mono" ? {
      key: "mono",
      value: !props.settings().mono
    } : {
      key: item.key,
      value: props.settings()[item.key] === "show" ? "hide" : "show"
    };
    if (!next) return;
    setSaving(item.key);
    void Promise.resolve(props.onChange(next)).catch(() => {}).finally(() => setSaving());
  };
  const controller = createSearchablePanelController({
    entries,
    limit: PANEL_LIST_ROWS,
    onClose: props.onClose,
    onSelect: change,
    onKey(event, item) {
      const name = event.name.toLowerCase();
      if (name !== "left" && name !== "right") return false;
      event.preventDefault();
      if (item) change(item, name === "left" ? -1 : 1);
      return true;
    }
  });
  return _$createComponent(PanelShell, {
    title: "Settings",
    get layout() {
      return controller.layout();
    },
    countVisible: false,
    get query() {
      return controller.query();
    },
    get count() {
      return controller.items().length;
    },
    get total() {
      return entries().length;
    },
    placeholder: "Search",
    get theme() {
      return props.theme;
    },
    get inputRef() {
      return controller.inputRef;
    },
    get onQuery() {
      return controller.setQuery;
    },
    hint: "left/right change",
    get mono() {
      return props.mono;
    },
    get children() {
      return _$createComponent(RunFooterMenu, {
        get theme() {
          return props.theme;
        },
        get items() {
          return controller.items;
        },
        get selected() {
          return controller.menu.selected;
        },
        get offset() {
          return controller.menu.offset;
        },
        get rows() {
          return controller.menu.limit;
        },
        get limit() {
          return controller.menu.limit();
        },
        get compact() {
          return controller.layout().compact;
        },
        empty: "No settings found",
        border: false,
        get paddingLeft() {
          return panelPad(props.mono);
        },
        get paddingRight() {
          return panelPad(props.mono);
        },
        get grouped() {
          return !controller.query().trim();
        },
        background: true,
        get headerColor() {
          return props.theme().muted;
        },
        get mono() {
          return props.mono;
        }
      });
    }
  });
}
export function RunSubagentSelectBody(props) {
  const [active, setActive] = createSignal(true);
  const entries = createMemo(() => props.tabs().filter(item => active() ? item.status === "running" : item.status !== "running").map(item => {
    const title = item.description || item.title || item.label;
    return {
      category: "",
      display: title,
      description: title === item.label ? undefined : item.label,
      footer: subagentStatusLabel(item.status),
      footerTone: item.status === "running" || item.status === "error" ? item.status : item.status === "completed" ? "success" : undefined,
      keywords: `${item.label} ${item.description} ${item.title ?? ""} ${item.status}`,
      sessionID: item.sessionID,
      current: props.current() === item.sessionID
    };
  }));
  const controller = createSearchablePanelController({
    entries,
    limit: SUBAGENT_LIST_ROWS,
    onClose: props.onClose,
    onSelect: item => props.onSelect(item.sessionID),
    isCurrent: item => item.current,
    closeOnFirstUp: true,
    onKey(event) {
      if (event.name.toLowerCase() !== "tab") return false;
      event.preventDefault();
      setActive(value => !value);
      return true;
    },
    onRows: props.onRows
  });
  return _$createComponent(PanelShell, {
    title: "Select subagent",
    get layout() {
      return controller.layout();
    },
    get query() {
      return controller.query();
    },
    get count() {
      return controller.items().length;
    },
    get total() {
      return entries().length;
    },
    placeholder: "Search",
    get theme() {
      return props.theme;
    },
    get inputRef() {
      return controller.inputRef;
    },
    get onQuery() {
      return controller.setQuery;
    },
    get hint() {
      return `tab show ${active() ? "inactive" : "active"}`;
    },
    get mono() {
      return props.mono;
    },
    get children() {
      return _$createComponent(RunFooterMenu, {
        get theme() {
          return props.theme;
        },
        get items() {
          return controller.items;
        },
        get selected() {
          return controller.menu.selected;
        },
        get offset() {
          return controller.menu.offset;
        },
        get rows() {
          return controller.menu.rows;
        },
        get limit() {
          return controller.menu.limit();
        },
        get compact() {
          return controller.layout().compact;
        },
        empty: "No subagents found",
        border: false,
        get paddingLeft() {
          return panelPad(props.mono);
        },
        get paddingRight() {
          return panelPad(props.mono);
        },
        grouped: false,
        background: true,
        get mono() {
          return props.mono;
        }
      });
    }
  });
}
export function RunQueuedPromptSelectBody(props) {
  const entries = createMemo(() => props.prompts().map(prompt => ({
    category: "",
    display: prompt.prompt.text.replaceAll("\n", " "),
    footer: prompt.delivery === "queue" ? "queued" : "steering",
    keywords: prompt.prompt.text,
    prompt
  })));
  const controller = createSearchablePanelController({
    entries,
    limit: SUBAGENT_LIST_ROWS,
    onClose: props.onClose,
    onSelect: item => props.onSelect(item.prompt),
    onRows: props.onRows
  });
  const shortcuts = Keymap.useShortcuts();
  const undoShortcut = () => monoShortcut(shortcuts.get("queued_prompt.undo") ?? "", props.mono ?? false);
  const deleteShortcut = () => monoShortcut(shortcuts.get("queued_prompt.delete") ?? "", props.mono ?? false);
  Keymap.createLayer(() => ({
    priority: 1,
    commands: [{
      id: "queued_prompt.undo",
      title: "Undo",
      group: "Prompt",
      run() {
        const item = controller.items()[controller.menu.selected()];
        if (!item) return false;
        props.onUndo(item.prompt);
      }
    }, {
      id: "queued_prompt.delete",
      title: "Delete pending prompt",
      group: "Prompt",
      run() {
        const item = controller.items()[controller.menu.selected()];
        if (!item) return false;
        props.onDelete(item.prompt);
      }
    }]
  }));
  return _$createComponent(PanelShell, {
    title: "Pending prompts",
    get layout() {
      return controller.layout();
    },
    get query() {
      return controller.query();
    },
    get count() {
      return controller.items().length;
    },
    get total() {
      return entries().length;
    },
    placeholder: "Search",
    get theme() {
      return props.theme;
    },
    get inputRef() {
      return controller.inputRef;
    },
    get onQuery() {
      return controller.setQuery;
    },
    get hint() {
      return [controller.items()[controller.menu.selected()]?.prompt.delivery === "steer" ? "enter queue" : "enter steer", deleteShortcut() ? `${deleteShortcut()} delete` : undefined, undoShortcut() ? `${undoShortcut()} undo` : undefined].filter(Boolean).join(" · ");
    },
    get mono() {
      return props.mono;
    },
    get children() {
      return _$createComponent(RunFooterMenu, {
        get theme() {
          return props.theme;
        },
        get items() {
          return controller.items;
        },
        get selected() {
          return controller.menu.selected;
        },
        get offset() {
          return controller.menu.offset;
        },
        get rows() {
          return controller.menu.rows;
        },
        get limit() {
          return controller.menu.limit();
        },
        get compact() {
          return controller.layout().compact;
        },
        empty: "No pending prompts",
        border: false,
        get paddingLeft() {
          return panelPad(props.mono);
        },
        get paddingRight() {
          return panelPad(props.mono);
        },
        grouped: false,
        background: true,
        get mono() {
          return props.mono;
        }
      });
    }
  });
}
export function RunVariantSelectBody(props) {
  const entries = createMemo(() => [{
    category: "",
    display: "Default",
    footer: props.current() === undefined ? "current" : undefined,
    footerTone: "selection",
    keywords: "default",
    variant: undefined,
    current: props.current() === undefined
  }, ...props.variants().map(variant => ({
    category: "",
    display: variant,
    footer: props.current() === variant ? "current" : undefined,
    footerTone: "selection",
    keywords: variant,
    variant,
    current: props.current() === variant
  }))]);
  const controller = createSearchablePanelController({
    entries,
    limit: PANEL_LIST_ROWS,
    onClose: props.onClose,
    onSelect: item => props.onSelect(item.variant),
    isCurrent: item => item.current
  });
  return _$createComponent(PanelShell, {
    title: "Select variant",
    get layout() {
      return controller.layout();
    },
    get query() {
      return controller.query();
    },
    get count() {
      return controller.items().length;
    },
    get total() {
      return entries().length;
    },
    placeholder: "Search",
    get theme() {
      return props.theme;
    },
    get inputRef() {
      return controller.inputRef;
    },
    get onQuery() {
      return controller.setQuery;
    },
    get mono() {
      return props.mono;
    },
    get children() {
      return _$createComponent(RunFooterMenu, {
        get theme() {
          return props.theme;
        },
        get items() {
          return controller.items;
        },
        get selected() {
          return controller.menu.selected;
        },
        get offset() {
          return controller.menu.offset;
        },
        get rows() {
          return controller.menu.limit;
        },
        get limit() {
          return controller.menu.limit();
        },
        get compact() {
          return controller.layout().compact;
        },
        empty: "No results found",
        border: false,
        get paddingLeft() {
          return panelPad(props.mono);
        },
        get paddingRight() {
          return panelPad(props.mono);
        },
        grouped: false,
        background: true,
        get mono() {
          return props.mono;
        }
      });
    }
  });
}
export function RunModelSelectBody(props) {
  const entries = createMemo(() => (props.providers() ?? []).flatMap(provider => Object.entries(provider.models).filter(([, model]) => model.status !== "deprecated").map(([modelID, model]) => {
    const title = model.name ?? modelID;
    const current = props.current()?.providerID === provider.id && props.current()?.modelID === modelID;
    const footer = current ? "current" : model.cost?.input === 0 && provider.id === "opencode" ? "Free" : title !== modelID ? modelID : undefined;
    return {
      providerID: provider.id,
      modelID,
      providerName: provider.name,
      category: provider.name,
      display: title,
      footer,
      footerTone: current ? "selection" : undefined,
      keywords: `${provider.id} ${provider.name} ${modelID} ${title} ${footer ?? ""}`,
      current
    };
  })).sort((a, b) => {
    const provider = Number(a.providerID !== "opencode") - Number(b.providerID !== "opencode");
    if (provider !== 0) {
      return provider;
    }
    const name = a.providerName.localeCompare(b.providerName);
    if (name !== 0) {
      return name;
    }
    return a.display.localeCompare(b.display);
  }));
  const controller = createSearchablePanelController({
    entries,
    limit: PANEL_LIST_ROWS,
    onClose: props.onClose,
    onSelect: item => props.onSelect({
      providerID: item.providerID,
      modelID: item.modelID
    }),
    isCurrent: item => item.current
  });
  return _$createComponent(PanelShell, {
    title: "Select model",
    get layout() {
      return controller.layout();
    },
    get query() {
      return controller.query();
    },
    get count() {
      return controller.items().length;
    },
    get total() {
      return entries().length;
    },
    placeholder: "Search",
    get theme() {
      return props.theme;
    },
    get inputRef() {
      return controller.inputRef;
    },
    get onQuery() {
      return controller.setQuery;
    },
    get mono() {
      return props.mono;
    },
    background: false,
    get children() {
      return _$createComponent(RunFooterMenu, {
        get theme() {
          return props.theme;
        },
        items: () => controller.query().trim() || controller.layout().compact && new Set(controller.items().map(item => item.providerID)).size > 1 ? controller.items().map(item => ({
          ...item,
          footer: item.providerName,
          footerTone: undefined
        })) : controller.items(),
        get selected() {
          return controller.menu.selected;
        },
        get offset() {
          return controller.menu.offset;
        },
        get rows() {
          return controller.menu.limit;
        },
        get limit() {
          return controller.menu.limit();
        },
        get compact() {
          return controller.layout().compact;
        },
        get empty() {
          return props.providers() ? "No results found" : "Models loading";
        },
        border: false,
        get paddingLeft() {
          return panelPad(props.mono);
        },
        get paddingRight() {
          return panelPad(props.mono);
        },
        get grouped() {
          return !controller.query().trim();
        },
        get headerColor() {
          return props.theme().muted;
        },
        get mono() {
          return props.mono;
        }
      });
    }
  });
}