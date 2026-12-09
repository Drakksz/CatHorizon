import { createTextNode as _$createTextNode } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { BoxRenderable, CliRenderEvents, TextAttributes } from "@opentui/core";
import { For, Index, Match, Show, Switch, createComputed, createEffect, createMemo, createSignal, onCleanup, untrack } from "solid-js";
import { Portal, useRenderer, useTerminalDimensions } from "@opentui/solid";
import { useConfig } from "../config";
import { useSessionTabs } from "../context/session-tabs";
import { useData } from "../context/data";
import { useClipboard } from "../context/clipboard";
import { useTheme } from "../context/theme";
import { adaptiveSessionTabLayout, moveSessionTab, NEW_SESSION_TAB_TITLE, sessionTabComplete, sessionTabDetail, sessionTabNumberLabel, seedSessionTabMotion, sessionTabOverflowWidth } from "../context/session-tabs-model";
import { createAnimatable, spring, tween } from "../ui/animation";
import { Locale } from "../util/locale";
import { TabPulse, unreadGlowIntensity } from "./tab-pulse";
import { tint } from "../theme/color";
import { SESSION_SIDEBAR_WIDTH, SESSION_TABS_COMPACT_BREAKPOINT } from "../ui/layout";
import { projectName } from "../util/project";
import { stringWidth } from "../util/string-width";
import { marqueeCycleWidth, marqueeOverflows, marqueeTextParts } from "../util/marquee";
import { useDialog } from "../ui/dialog";
import { useToast } from "../ui/toast";
import { DialogSessionRename } from "./dialog-session-rename";
import { Keymap } from "../context/keymap";
import "./spinner-renderable";
import { SPINNER_FRAMES } from "./spinner-frames";
import { SessionTabsRailControls, SessionTabHalfRow } from "./session-tabs-rail";
import "./title-shimmer";
export const TAB_SPINNERS = {
  dots: {
    frames: SPINNER_FRAMES,
    interval: 80
  },
  arcs: {
    frames: ["◜", "◝", "◞", "◟"],
    interval: 120
  },
  quadrants: {
    frames: ["◴", "◷", "◶", "◵"],
    interval: 120
  },
  line: {
    frames: ["|", "/", "-", "\\"],
    interval: 120
  }
};
export const TAB_UNREAD_MARKERS = {
  "small-dot": "•",
  dot: "●",
  square: "▪",
  "large-square": "■"
};
// A long title fades out over its last cells instead of cutting hard.
const FADE_WIDTH = 4;
// The add button renders as " + " at the end of the strip, so the tab layout leaves it room.
const ADD_TAB_WIDTH = 3;
const MARQUEE_DELAY = 600;
const MARQUEE_INTERVAL = 80;
const CONTEXT_MENU_WIDTH = 20;
const MIDDLE_MOUSE_BUTTON = 1;
const RIGHT_MOUSE_BUTTON = 2;
const MOUSE_CLOSE_HOLD_MS = 5_000;
export const EMPTY_SESSION_TAB_STATUS = {
  unread: undefined,
  promptPulse: 0,
  attention: false,
  busy: false,
  renaming: false
};
const NEW_SESSION_TAB = {
  sessionID: "new",
  title: NEW_SESSION_TAB_TITLE
};
const glowTextColor = (base, glow, index, width, level = 1) => tint(base, glow, 0.12 * unreadGlowIntensity(index, width) * level);
function tabFeedbackColor(status, theme) {
  if (status.attention) return theme.hue.accent[200];
  if (status.unread === "error") return theme.text.feedback.error.base;
  return undefined;
}
function TabIndicator(props) {
  const runs = () => props.status.busy && !props.status.attention;
  const pending = createMemo(() => props.status.busy || Boolean(props.status.attention));
  const unread = createMemo(() => Boolean(props.status.unread) && !pending());
  const unreadColor = createMemo(previous => unread() ? props.unreadColor : previous, props.unreadColor);
  const fade = createAnimatable({
    opacity: unread() ? 1 : 0
  }, {
    enabled: () => props.animations,
    transition: tween({
      duration: 0.18
    })
  });
  createComputed(() => {
    if (unread()) return fade.jump({
      opacity: 1
    });
    if (pending()) return fade.jump({
      opacity: 0
    });
    fade.animate({
      opacity: 0
    });
  });
  const fading = () => !props.status.unread && fade.value().opacity > 0;
  const color = () => {
    if (props.numbers || props.selected) return props.color;
    if (unread()) return props.unreadColor;
    if (!fading()) return props.color;
    const opacity = fade.value().opacity;
    // Brighten during the first fifth, then dissolve into the tab background.
    const flash = Math.max(0, 1 - Math.abs(opacity - 0.8) / 0.2);
    return tint(props.backgroundColor, tint(unreadColor(), props.flashColor, flash * 0.3), Math.min(1, opacity / 0.8));
  };
  const spinner = () => TAB_SPINNERS[props.spinner ?? "dots"];
  const label = () => {
    if (props.numbers) return props.label;
    if (props.status.attention === "permission") return "!";
    if (props.status.attention === "question") return "?";
    if (runs()) return spinner().frames[0];
    if (props.label === "+") return "+";
    if (props.status.unread || fading()) return TAB_UNREAD_MARKERS[props.unreadMarker ?? "small-dot"];
    return props.idleLabel ?? "";
  };
  return (() => {
    var _el$ = _$createElement("box");
    _$setProp(_el$, "flexShrink", 0);
    _$setProp(_el$, "flexDirection", "row");
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!(runs() && props.animations))() && !props.numbers;
      },
      get fallback() {
        return (() => {
          var _el$3 = _$createElement("text");
          _$setProp(_el$3, "selectable", false);
          _$insert(_el$3, label);
          _$effect(_p$ => {
            var _v$8 = color(),
              _v$9 = props.attributes;
            _v$8 !== _p$.e && (_p$.e = _$setProp(_el$3, "fg", _v$8, _p$.e));
            _v$9 !== _p$.t && (_p$.t = _$setProp(_el$3, "attributes", _v$9, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$3;
        })();
      },
      get children() {
        var _el$2 = _$createElement("spinner");
        _$effect(_p$ => {
          var _v$ = spinner().frames,
            _v$2 = spinner().interval,
            _v$3 = props.color;
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "frames", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "interval", _v$2, _p$.t));
          _v$3 !== _p$.a && (_p$.a = _$setProp(_el$2, "color", _v$3, _p$.a));
          return _p$;
        }, {
          e: undefined,
          t: undefined,
          a: undefined
        });
        return _el$2;
      }
    }));
    _$effect(_p$ => {
      var _v$4 = props.width + (props.centered ? 0 : 1),
        _v$5 = props.centered ? 1 : undefined,
        _v$6 = props.centered ? "center" : "flex-end",
        _v$7 = props.centered ? 0 : 1;
      _v$4 !== _p$.e && (_p$.e = _$setProp(_el$, "width", _v$4, _p$.e));
      _v$5 !== _p$.t && (_p$.t = _$setProp(_el$, "height", _v$5, _p$.t));
      _v$6 !== _p$.a && (_p$.a = _$setProp(_el$, "justifyContent", _v$6, _p$.a));
      _v$7 !== _p$.o && (_p$.o = _$setProp(_el$, "paddingRight", _v$7, _p$.o));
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
function createGlowLevel(dimmed, animations) {
  const motion = createAnimatable({
    level: dimmed() ? 0.7 : 1
  }, {
    enabled: animations,
    transition: tween({
      duration: 0.2
    })
  });
  createEffect(() => motion.animate({
    level: dimmed() ? 0.7 : 1
  }));
  return () => motion.value().level;
}
function createNumberIgnition(runs, prompt, animations) {
  const ignition = createAnimatable({
    level: 0
  }, {
    enabled: animations,
    transition: tween({
      duration: 0.7
    })
  });
  let wasRunning = runs();
  let promptPulse = prompt();
  createEffect(() => {
    const running = runs();
    const nextPromptPulse = prompt();
    if (running !== wasRunning || nextPromptPulse !== promptPulse) {
      ignition.jump({
        level: 0.85
      });
      ignition.animate({
        level: 0
      });
    }
    wasRunning = running;
    promptPulse = nextPromptPulse;
  });
  return ignition;
}
function fadeTitleColor(color, background, index, length, leading) {
  const fade = position => position <= 0 ? 0 : 0.2 + 0.72 * ((position - 1) / Math.max(1, FADE_WIDTH - 1));
  const start = index < FADE_WIDTH ? FADE_WIDTH - index : 0;
  const end = index - (length - FADE_WIDTH) + 1;
  const opacity = Math.max(fade(start) * leading, fade(end));
  return opacity === 0 ? color : tint(color, background, opacity);
}
function heldSessionTabLayout(hold, tabs) {
  const ids = tabs.map(tab => tab.sessionID);
  const expected = hold.items.filter(id => id !== hold.closed);
  const unchanged = ids.length === hold.items.length && ids.every((id, index) => id === hold.items[index]);
  const removed = ids.length === expected.length && ids.every((id, index) => id === expected[index]);
  if (!unchanged && !removed) return undefined;
  const visibleIDs = hold.ids.filter(id => ids.includes(id));
  if (removed && !visibleIDs.includes(hold.target)) {
    visibleIDs.push(hold.target);
    visibleIDs.sort((a, b) => ids.indexOf(a) - ids.indexOf(b));
  }
  const positions = visibleIDs.map(id => ids.indexOf(id));
  const start = positions[0];
  if (start === undefined || positions.some((position, index) => position !== start + index)) return undefined;
  const visible = visibleIDs.flatMap(id => tabs.find(tab => tab.sessionID === id) ?? []);
  if (visible.length !== visibleIDs.length) return undefined;
  const widths = visibleIDs.map(id => hold.widths[hold.ids.indexOf(id)] ?? 1);
  if (removed) {
    const index = visibleIDs.indexOf(hold.target);
    if (index === -1) return undefined;
    const leading = start > 0 ? sessionTabOverflowWidth(start) : 0;
    const preceding = widths.slice(0, index).reduce((sum, width) => sum + width, 0);
    // The close glyph sits one cell in from the right edge: x = tab start + width - 2.
    const width = hold.x - leading - preceding + 2;
    if (width < 1) return undefined;
    widths[index] = width;
  }
  return {
    tabs: visible,
    widths,
    before: start,
    after: tabs.length - start - visible.length,
    start,
    total: widths.reduce((sum, width) => sum + width, 0)
  };
}
export function createMarquee(animations) {
  const [offset, setOffset] = createSignal(0);
  const [active, setActive] = createSignal();
  const leading = createAnimatable({
    opacity: 0
  }, {
    enabled: animations,
    transition: tween({
      duration: 0.25
    })
  });
  let delay;
  let interval;
  let cycleWidth = 0;
  const clear = () => {
    if (delay) clearTimeout(delay);
    if (interval) clearInterval(interval);
    delay = undefined;
    interval = undefined;
  };
  const scroll = () => {
    interval = setInterval(() => setOffset(value => {
      if (value + 1 < cycleWidth) return value + 1;
      clear();
      leading.animate({
        opacity: 0
      });
      return 0;
    }), MARQUEE_INTERVAL);
  };
  const enter = (sessionID, title, width) => {
    if (!marqueeOverflows(title, width)) {
      reset();
      return;
    }
    if (active() === sessionID) return;
    clear();
    cycleWidth = marqueeCycleWidth(title);
    setActive(sessionID);
    setOffset(0);
    leading.jump({
      opacity: 0
    });
    delay = setTimeout(() => {
      setOffset(1);
      leading.animate({
        opacity: 1
      });
      scroll();
    }, MARQUEE_DELAY);
  };
  const leave = sessionID => {
    if (active() !== sessionID) return;
    reset();
  };
  const reset = () => {
    clear();
    setActive(undefined);
    setOffset(0);
    leading.jump({
      opacity: 0
    });
  };
  onCleanup(clear);
  return {
    offset,
    active,
    enter,
    leave,
    reset,
    leading: () => leading.value().opacity
  };
}
export function createTabMarquee(animations) {
  const [hovered, setHovered] = createSignal();
  const marquee = createMarquee(animations);
  let hoverClear;
  const enter = (sessionID, title, width) => {
    if (hoverClear) clearTimeout(hoverClear);
    setHovered(sessionID);
    marquee.enter(sessionID, title, width);
  };
  const leave = sessionID => {
    if (hoverClear) clearTimeout(hoverClear);
    hoverClear = setTimeout(() => {
      if (hovered() !== sessionID) return;
      setHovered(undefined);
      marquee.leave(sessionID);
    });
  };
  const leaveHovered = () => {
    const sessionID = hovered();
    if (sessionID) leave(sessionID);
  };
  const reset = () => {
    if (hoverClear) clearTimeout(hoverClear);
    hoverClear = undefined;
    setHovered(undefined);
    marquee.reset();
  };
  onCleanup(() => {
    if (hoverClear) clearTimeout(hoverClear);
  });
  return {
    ...marquee,
    hovered,
    enter,
    leave,
    leaveHovered,
    reset
  };
}
function TabContextMenu(props) {
  const dimensions = useTerminalDimensions();
  const theme = useTheme();
  const background = () => theme.background.raised.base;
  const actionHovered = () => theme.background.raised.high;
  const dialog = useDialog();
  const clipboard = useClipboard();
  const toast = useToast();
  onCleanup(Keymap.use().mode.push("menu"));
  Keymap.createLayer(() => ({
    mode: "menu",
    commands: [{
      bind: "escape,ctrl+c",
      title: "Close tab menu",
      group: "Tabs",
      run: props.onClose
    }]
  }));
  const actions = createMemo(() => {
    const sessionID = props.state.sessionID;
    const title = props.state.title;
    const closed = (props.tabs.recentlyClosed?.() ?? []).slice(0, 10);
    return [...(sessionID && props.tabs.add ? [{
      title: NEW_SESSION_TAB_TITLE,
      run: () => props.tabs.add?.()
    }] : []), ...(sessionID ? [{
      title: "Rename",
      run: () => props.tabs.rename ? props.tabs.rename(sessionID) : DialogSessionRename.show(dialog, sessionID, title)
    }, {
      title: "Copy session ID",
      run: () => void clipboard.write(sessionID).then(() => toast.show({
        message: "Session ID copied to clipboard",
        variant: "info"
      })).catch(toast.error)
    }, {
      title: "Close",
      run: () => props.tabs.close(sessionID)
    }] : []), ...(!sessionID && props.tabs.reopen ? [{
      title: "Recently closed tabs"
    }, ...closed.map(tab => ({
      title: tab.title || "Untitled session",
      run: () => props.tabs.reopen?.(tab.sessionID)
    })), ...(closed.length === 0 ? [{
      title: "No recently closed tabs"
    }] : [])] : [])];
  });
  const [selected, setSelected] = createSignal();
  const width = () => Math.min(dimensions().width, Math.max(CONTEXT_MENU_WIDTH, ...actions().map(action => Math.min(50, stringWidth(action.title) + 2))));
  const height = () => Math.min(actions().length, dimensions().height);
  const top = () => Math.max(0, Math.min(props.state.y + 1, dimensions().height - height()));
  const left = () => Math.max(0, Math.min(props.state.x, dimensions().width - width()));
  const run = index => {
    const action = actions()[index];
    if (!action?.run) return;
    props.onClose();
    action.run();
  };
  return _$createComponent(Portal, {
    ref: container => {
      if (!(container instanceof BoxRenderable)) return;
      // Portal's wrapper otherwise follows the full-height app in root layout.
      container.position = "absolute";
      container.left = 0;
      container.top = 0;
      container.zIndex = 2500;
    },
    get children() {
      var _el$4 = _$createElement("box"),
        _el$5 = _$createElement("scrollbox");
      _$insertNode(_el$4, _el$5);
      _$setProp(_el$4, "position", "absolute");
      _$setProp(_el$4, "left", 0);
      _$setProp(_el$4, "top", 0);
      _$setProp(_el$4, "zIndex", 2500);
      _$setProp(_el$4, "onMouseDown", event => {
        props.onClose();
        event.preventDefault();
        event.stopPropagation();
      });
      _$setProp(_el$5, "position", "absolute");
      _$setProp(_el$5, "scrollX", false);
      _$setProp(_el$5, "scrollbarOptions", {
        visible: false
      });
      _$setProp(_el$5, "onMouseDown", event => {
        if (event.button === RIGHT_MOUSE_BUTTON) props.onClose();
        event.preventDefault();
        event.stopPropagation();
      });
      _$insert(_el$5, _$createComponent(For, {
        get each() {
          return actions();
        },
        children: (action, index) => (() => {
          var _el$6 = _$createElement("box"),
            _el$7 = _$createElement("text");
          _$insertNode(_el$6, _el$7);
          _$setProp(_el$6, "width", "100%");
          _$setProp(_el$6, "paddingLeft", 1);
          _$setProp(_el$6, "paddingRight", 1);
          _$setProp(_el$6, "height", 1);
          _$setProp(_el$6, "flexShrink", 0);
          _$setProp(_el$6, "onMouseOver", () => setSelected(action.run ? index() : undefined));
          _$setProp(_el$6, "onMouseOut", () => setSelected(undefined));
          _$setProp(_el$6, "onMouseUp", event => {
            event.preventDefault();
            event.stopPropagation();
            if (event.button === RIGHT_MOUSE_BUTTON) return;
            run(index());
          });
          _$setProp(_el$7, "selectable", false);
          _$setProp(_el$7, "truncate", true);
          _$insert(_el$7, () => action.title);
          _$effect(_p$ => {
            var _v$15 = action.run && selected() === index() ? actionHovered() : undefined,
              _v$16 = action.run ? theme.text.base : theme.text.muted;
            _v$15 !== _p$.e && (_p$.e = _$setProp(_el$6, "backgroundColor", _v$15, _p$.e));
            _v$16 !== _p$.t && (_p$.t = _$setProp(_el$7, "fg", _v$16, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$6;
        })()
      }));
      _$effect(_p$ => {
        var _v$0 = dimensions().width,
          _v$1 = dimensions().height,
          _v$10 = left(),
          _v$11 = top(),
          _v$12 = height(),
          _v$13 = width(),
          _v$14 = background();
        _v$0 !== _p$.e && (_p$.e = _$setProp(_el$4, "width", _v$0, _p$.e));
        _v$1 !== _p$.t && (_p$.t = _$setProp(_el$4, "height", _v$1, _p$.t));
        _v$10 !== _p$.a && (_p$.a = _$setProp(_el$5, "left", _v$10, _p$.a));
        _v$11 !== _p$.o && (_p$.o = _$setProp(_el$5, "top", _v$11, _p$.o));
        _v$12 !== _p$.i && (_p$.i = _$setProp(_el$5, "height", _v$12, _p$.i));
        _v$13 !== _p$.n && (_p$.n = _$setProp(_el$5, "width", _v$13, _p$.n));
        _v$14 !== _p$.s && (_p$.s = _$setProp(_el$5, "backgroundColor", _v$14, _p$.s));
        return _p$;
      }, {
        e: undefined,
        t: undefined,
        a: undefined,
        o: undefined,
        i: undefined,
        n: undefined,
        s: undefined
      });
      return _el$4;
    }
  });
}
export function SessionTabs(props = {}) {
  const config = useConfig().data;
  return _$createComponent(Switch, {
    get children() {
      return [_$createComponent(Match, {
        get when() {
          return props.orientation === "vertical";
        },
        get children() {
          return _$createComponent(VerticalSessionTabs, {
            get controller() {
              return props.controller;
            },
            get animations() {
              return props.animations;
            },
            get spinner() {
              return props.spinner;
            },
            get unreadMarker() {
              return props.unreadMarker;
            },
            get numbers() {
              return (props.indicators ?? config.tabs.indicators) === "numbers";
            },
            get width() {
              return props.width;
            }
          });
        }
      }), _$createComponent(Match, {
        when: true,
        get children() {
          return _$createComponent(HorizontalSessionTabs, {
            get controller() {
              return props.controller;
            },
            get animations() {
              return props.animations;
            },
            get spinner() {
              return props.spinner;
            },
            get unreadMarker() {
              return props.unreadMarker;
            },
            get numbers() {
              return (props.indicators ?? config.tabs.indicators) === "numbers";
            },
            get right() {
              return props.right;
            },
            get rightWidth() {
              return props.rightWidth;
            }
          });
        }
      })];
    }
  });
}
function VerticalSessionTabs(props) {
  const tabs = props.controller ?? useSessionTabs();
  const data = props.controller ? undefined : useData();
  const dimensions = useTerminalDimensions();
  const renderer = useRenderer();
  const theme = useTheme();
  const background = () => theme.background.raised.base;
  const actionSelected = () => theme.background.action.primary.selected;
  const actionHovered = () => theme.background.raised.high;
  const base = useTheme();
  const config = useConfig().data;
  const animations = () => props.animations ?? config.animations ?? true;
  const width = () => props.width ?? SESSION_SIDEBAR_WIDTH;
  const compact = createMemo(() => width() < SESSION_TABS_COMPACT_BREAKPOINT);
  const tooltipWidth = () => Math.min(54, dimensions().width - width());
  const stride = () => compact() ? 2 : 3;
  const unreadColor = () => theme.hue.accent[200];
  const activeNumber = () => theme.hue.interactive[200];
  const idleNumber = () => tint(theme.text.formfield.base, background(), 0.55);
  const separatorUpperPulseColor = createMemo(() => tint(background(), theme.text.base, 0.04));
  const separatorLowerPulseColor = createMemo(() => tint(background(), theme.text.base, 0.05));
  const [addHovered, setAddHovered] = createSignal(false);
  const marquee = createTabMarquee(animations);
  const hovered = marquee.hovered;
  createEffect(() => {
    compact();
    untrack(marquee.reset);
  });
  const [hoverY, setHoverY] = createSignal(0);
  const [scrollTop, setScrollTop] = createSignal(0);
  const detail = sessionID => {
    const fixture = tabs.detail?.(sessionID);
    if (fixture !== undefined) return fixture;
    const session = data?.session.get(sessionID);
    const project = session ? data?.project.get(session.projectID) : undefined;
    const vcs = session ? data?.location.vcs.info(session.location) : undefined;
    const location = session ? data?.location.info(session.location) : undefined;
    return sessionTabDetail(projectName(project, session?.location.directory) ?? "", vcs?.branch.current, vcs?.branch.default, !!location && location.project.directory !== location.project.canonical);
  };
  // OpenTUI captures the first drag target, which may differ from the tab pressed on a fast move.
  const [dragging, setDragging] = createSignal();
  const [preview, setPreview] = createSignal();
  const [contextMenu, setContextMenu] = createSignal();
  const newTab = () => tabs.newTab?.() ?? false;
  const activeID = createMemo(() => newTab() ? undefined : tabs.current());
  const ordered = createMemo(() => {
    const pending = preview();
    if (!pending) return tabs.tabs();
    return moveSessionTab(tabs.tabs(), pending.sessionID, pending.index);
  });
  const items = ordered;
  const highlightColor = createMemo(() => tint(background(), actionHovered(), actionHovered().a));
  const highlighted = sessionID => sessionID !== undefined && (activeID() === sessionID || hovered() === sessionID || dragging() === sessionID);
  const addHighlighted = () => newTab() || addHovered();
  const belowHighlighted = createMemo(() => {
    const tab = items()[Math.floor(scrollTop() / stride())];
    return tab ? highlighted(tab.sessionID) : addHighlighted();
  });
  createEffect(() => {
    const active = marquee.active();
    if (active && !items().some(tab => tab.sessionID === active)) marquee.reset();
  });
  const statuses = createMemo(() => new Map(items().map(tab => {
    const status = tabs.status(tab.sessionID);
    return [tab.sessionID, {
      ...status,
      complete: sessionTabComplete(status.unread, status.busy),
      runs: status.busy && !status.attention,
      glows: Boolean(status.attention || tab.sessionID !== activeID() && !status.busy && status.unread !== undefined)
    }];
  })));
  const itemStatus = tab => statuses().get(tab.sessionID);
  let rail;
  let scroll;
  const updateScroll = () => setScrollTop(scroll?.scrollTop ?? 0);
  onCleanup(() => scroll?.verticalScrollBar.off("change", updateScroll));
  let didDrag = false;
  let addPressed = false;
  // A captured drag ends with a synthetic up on its drop target; do not turn that into a click.
  let suppressClick = false;
  createEffect(() => {
    const pending = preview();
    if (!pending || dragging()) return;
    const index = tabs.tabs().findIndex(tab => tab.sessionID === pending.sessionID);
    if (index === -1 || index === Math.min(pending.index, tabs.tabs().length - 1)) setPreview(undefined);
  });
  createEffect(() => {
    if (!scroll) return;
    dimensions();
    const index = newTab() ? items().length : items().findIndex(tab => tab.sessionID === activeID());
    if (index === -1) return;
    const top = index * stride();
    const height = compact() ? 3 : newTab() ? 1 : 2;
    // Scroll after layout: newly opened tabs do not contribute to the scroll range yet.
    const reveal = () => {
      if (!scroll) return;
      if (top < scroll.scrollTop) return scroll.scrollTo(top);
      if (top + height > scroll.scrollTop + scroll.viewport.height) {
        scroll.scrollTo(top + height - scroll.viewport.height);
      }
    };
    renderer.once(CliRenderEvents.FRAME, reveal);
    renderer.requestRender();
    onCleanup(() => renderer.off(CliRenderEvents.FRAME, reveal));
  });
  const release = () => {
    const source = dragging();
    if (!source) return;
    if (didDrag) suppressClick = true;
    setDragging(undefined);
    const pending = preview();
    if (pending?.sessionID === source) tabs.move(pending.sessionID, pending.index);
    tabs.select(source);
  };
  const drag = event => {
    if (!rail) return;
    const source = dragging();
    if (!source) return;
    didDrag = true;
    const target = Math.max(0, Math.min(tabs.tabs().length - 1, Math.floor((event.y - (scroll?.viewport.screenY ?? rail.screenY + 1) - (compact() ? 1 : 0) + (scroll?.scrollTop ?? 0)) / stride())));
    const sourceIndex = items().findIndex(item => item.sessionID === source);
    if (target !== sourceIndex && preview()?.index !== target) setPreview({
      sessionID: source,
      index: target
    });
  };
  return (() => {
    var _el$8 = _$createElement("box"),
      _el$9 = _$createElement("scrollbox"),
      _el$0 = _$createElement("box");
    _$insertNode(_el$8, _el$9);
    _$use(element => rail = element, _el$8);
    _$setProp(_el$8, "height", "100%");
    _$setProp(_el$8, "flexShrink", 0);
    _$setProp(_el$8, "flexDirection", "column");
    _$setProp(_el$8, "position", "relative");
    _$setProp(_el$8, "paddingTop", 1);
    _$setProp(_el$8, "onMouseUp", event => {
      if (event.button === RIGHT_MOUSE_BUTTON) return;
      release();
      if (!didDrag) return;
      didDrag = false;
      queueMicrotask(() => suppressClick = false);
    });
    _$setProp(_el$8, "onMouseDrag", drag);
    _$setProp(_el$8, "onMouseDragEnd", release);
    _$insert(_el$8, _$createComponent(Show, {
      get when() {
        return compact();
      },
      get children() {
        return _$createComponent(SessionTabsRailControls, {
          get width() {
            return width();
          },
          tabs: tabs,
          get belowHighlighted() {
            return belowHighlighted();
          }
        });
      }
    }), _el$9);
    _$insertNode(_el$9, _el$0);
    _$use(element => {
      scroll = element;
      scroll.verticalScrollBar.on("change", updateScroll);
      updateScroll();
    }, _el$9);
    _$setProp(_el$9, "flexGrow", 1);
    _$setProp(_el$9, "minHeight", 0);
    _$setProp(_el$9, "scrollbarOptions", {
      visible: false
    });
    _$setProp(_el$0, "flexShrink", 0);
    _$setProp(_el$0, "flexDirection", "column");
    _$setProp(_el$0, "gap", 1);
    _$insert(_el$0, _$createComponent(For, {
      get each() {
        return items();
      },
      children: (tab, index) => {
        const selected = () => activeID() === tab.sessionID;
        const status = createMemo(() => itemStatus(tab));
        const [sweepLevel, setSweepLevel] = createSignal(0);
        const [closeHovered, setCloseHovered] = createSignal(false);
        const session = createMemo(() => data?.session.get(tab.sessionID));
        const numberWidth = () => Math.max(2, String(items().length).length);
        const prefixWidth = () => numberWidth() + 1;
        const restingTitleWidth = () => Math.max(1, width() - prefixWidth() - 1);
        const hoveredTitleWidth = () => Math.max(1, restingTitleWidth() - 1);
        const titleWidth = () => hovered() === tab.sessionID ? hoveredTitleWidth() : restingTitleWidth();
        const title = () => (props.controller ? undefined : session()?.title) ?? tab.title ?? "Untitled session";
        const scrolling = () => marquee.active() === tab.sessionID;
        const visibleTitleParts = createMemo(() => scrolling() ? marqueeTextParts(title(), titleWidth(), marquee.offset()) : Locale.graphemes(Locale.takeWidth(title(), titleWidth())).map(value => ({
          value,
          separator: false
        })));
        const visibleTitle = createMemo(() => visibleTitleParts().map(part => part.value).join(""));
        const titleFades = createMemo(() => marqueeOverflows(title(), titleWidth()) && titleWidth() > FADE_WIDTH);
        const tabDetail = createMemo(() => detail(tab.sessionID));
        const visibleDetail = createMemo(() => Locale.takeWidth(tabDetail(), titleWidth()));
        const visibleDetailParts = createMemo(() => Locale.graphemes(visibleDetail()));
        const detailFades = createMemo(() => marqueeOverflows(tabDetail(), titleWidth()) && titleWidth() > FADE_WIDTH);
        const tabBackground = createMemo(() => {
          if (selected() && !compact()) return actionSelected();
          if (compact() && selected() || hovered() === tab.sessionID || dragging() === tab.sessionID) return actionHovered();
          return background();
        });
        const pulseBackground = createMemo(() => tint(background(), tabBackground(), tabBackground().a));
        const runs = () => status().runs;
        const numberIgnition = createNumberIgnition(runs, () => status().promptPulse, animations);
        const numberColor = () => {
          const base = hovered() === tab.sessionID && !selected() ? foreground() : tint(idleNumber(), tint(theme.text.base, pulseBackground(), 0.25), Number(selected()));
          const color = tabFeedbackColor(status(), theme) ?? tint(base, glowHue(), numberGlow.value().level);
          const runningColor = runs() ? activeNumber() : color;
          return sweepLevel() === 0 ? tint(runningColor, theme.text.base, numberIgnition.value().level) : tint(runningColor, theme.text.base, Math.max(numberIgnition.value().level, 0.35 * sweepLevel()));
        };
        const foreground = () => {
          if (hovered() === tab.sessionID) return theme.text.base;
          return selected() ? theme.text.base : theme.text.muted;
        };
        const complete = () => status().complete;
        // Latched so a resolving glow fades out in the hue it lit with instead of snapping to the unread color.
        let lastGlowHue;
        const glowHue = () => {
          const feedback = tabFeedbackColor(status(), theme);
          if (feedback) return lastGlowHue = feedback;
          if (status().unread !== undefined) return lastGlowHue = unreadColor();
          return lastGlowHue ?? unreadColor();
        };
        const pulseColor = createMemo(() => tint(pulseBackground(), theme.text.base, 0.25));
        const flashColor = createMemo(() => tint(pulseBackground(), theme.text.base, 0.7));
        const glowLevel = createGlowLevel(() => selected() && Boolean(status().attention), animations);
        const glowColor = createMemo(() => tint(pulseBackground(), glowHue(), 0.45 * glowLevel()));
        const detailPulseColor = createMemo(() => tint(pulseBackground(), theme.text.base, 0.13));
        const detailFlashColor = createMemo(() => tint(pulseBackground(), theme.text.base, 0.42));
        const detailGlowColor = createMemo(() => tint(pulseBackground(), glowHue(), 0.25 * glowLevel()));
        const detailColor = createMemo(() => tint(theme.text.muted, pulseBackground(), 0.35));
        const detailTextColor = index => detailFades() ? fadeTitleColor(detailColor(), pulseBackground(), index, visibleDetailParts().length, 0) : detailColor();
        const glows = () => status().glows;
        // Text tints ride an eased level so they diffuse away with the background glow instead of snapping.
        const titleGlow = createAnimatable({
          level: 0
        }, {
          enabled: animations,
          transition: tween({
            duration: 0.4
          })
        });
        createEffect(() => titleGlow.animate({
          level: glows() ? 1 : 0
        }));
        const numberGlow = createAnimatable({
          level: 0
        }, {
          enabled: animations,
          transition: tween({
            duration: 0.4
          })
        });
        createEffect(() => numberGlow.animate({
          level: status().attention || status().unread === "error" || complete() ? 1 : 0
        }));
        const previous = createMemo(() => items()[index() - 1]);
        const previousStatus = createMemo(() => {
          const tab = previous();
          return tab ? itemStatus(tab) : {
            ...EMPTY_SESSION_TAB_STATUS,
            complete: false,
            runs: false,
            glows: false
          };
        });
        const previousGlows = () => previousStatus().glows;
        const previousRuns = () => previousStatus().runs;
        const previousGlowLevel = createGlowLevel(() => previous()?.sessionID === activeID() && Boolean(previousStatus().attention), animations);
        let lastPreviousGlowHue;
        const previousGlowHue = () => {
          const feedback = tabFeedbackColor(previousStatus(), theme);
          if (feedback) return lastPreviousGlowHue = feedback;
          if (previousStatus().unread !== undefined) return lastPreviousGlowHue = unreadColor();
          return lastPreviousGlowHue ?? unreadColor();
        };
        const separatorUpperColor = createMemo(() => tint(background(), previousGlowHue(), 0.1 * previousGlowLevel()));
        const separatorLowerColor = createMemo(() => tint(background(), glowHue(), 0.12 * glowLevel()));
        const titleColor = (index, separator) => {
          const level = titleGlow.value().level;
          const color = level === 0 ? foreground() : glowTextColor(foreground(), glowColor(), 1 + numberWidth() + index, width(), level);
          const faded = titleFades() ? fadeTitleColor(color, pulseBackground(), index, visibleTitleParts().length, scrolling() ? marquee.leading() : 0) : color;
          return separator ? tint(faded, pulseBackground(), 0.55) : faded;
        };
        return (() => {
          var _el$14 = _$createElement("box");
          _$setProp(_el$14, "width", "100%");
          _$setProp(_el$14, "position", "relative");
          _$setProp(_el$14, "flexDirection", "column");
          _$setProp(_el$14, "onMouseOver", event => {
            setHoverY(event.y);
            marquee.enter(tab.sessionID, title(), compact() ? Infinity : hoveredTitleWidth());
          });
          _$setProp(_el$14, "onMouseOut", () => marquee.leave(tab.sessionID));
          _$setProp(_el$14, "onMouseDown", event => {
            if (event.button === MIDDLE_MOUSE_BUTTON) {
              didDrag = false;
              setDragging(undefined);
              tabs.close(tab.sessionID);
              event.preventDefault();
              event.stopPropagation();
              return;
            }
            if (event.button === RIGHT_MOUSE_BUTTON) {
              didDrag = false;
              setDragging(undefined);
              if (!rail) return;
              setContextMenu({
                x: event.x,
                y: event.y,
                sessionID: tab.sessionID,
                title: tab.title
              });
              event.preventDefault();
              event.stopPropagation();
              return;
            }
            didDrag = false;
            marquee.enter(tab.sessionID, title(), compact() ? Infinity : hoveredTitleWidth());
            setDragging(tab.sessionID);
          });
          _$insert(_el$14, _$createComponent(Show, {
            get when() {
              return compact();
            },
            get children() {
              return [_$createComponent(Show, {
                get when() {
                  return highlighted(tab.sessionID);
                },
                get children() {
                  return [_$createComponent(SessionTabHalfRow, {
                    top: -1,
                    edge: "top",
                    get width() {
                      return width();
                    },
                    get color() {
                      return pulseBackground();
                    },
                    get background() {
                      return _$memo(() => !!highlighted(items()[index() - 1]?.sessionID))() ? highlightColor() : background();
                    }
                  }), _$createComponent(SessionTabHalfRow, {
                    top: 1,
                    edge: "bottom",
                    get width() {
                      return width();
                    },
                    get color() {
                      return pulseBackground();
                    },
                    get background() {
                      return _$memo(() => !!(index() === items().length - 1 ? addHighlighted() : highlighted(items()[index() + 1]?.sessionID)))() ? highlightColor() : background();
                    }
                  })];
                }
              }), (() => {
                var _el$15 = _$createElement("box");
                _$setProp(_el$15, "height", 1);
                _$setProp(_el$15, "flexDirection", "row");
                _$setProp(_el$15, "justifyContent", "center");
                _$insert(_el$15, _$createComponent(TabIndicator, {
                  centered: true,
                  get selected() {
                    return selected();
                  },
                  get width() {
                    return width();
                  },
                  get status() {
                    return status();
                  },
                  get label() {
                    return sessionTabNumberLabel(index());
                  },
                  get idleLabel() {
                    return Locale.graphemes(title().trimStart())[0] ?? "U";
                  },
                  get color() {
                    return _$memo(() => !!selected())() ? theme.text.base : _$memo(() => !!props.numbers)() ? numberColor() : tabFeedbackColor(status(), theme) ?? (runs() ? activeNumber() : foreground());
                  },
                  get unreadColor() {
                    return tabFeedbackColor(status(), theme) ?? unreadColor();
                  },
                  get backgroundColor() {
                    return pulseBackground();
                  },
                  get flashColor() {
                    return theme.text.base;
                  },
                  get animations() {
                    return animations();
                  },
                  get numbers() {
                    return props.numbers;
                  },
                  get spinner() {
                    return props.spinner;
                  },
                  get unreadMarker() {
                    return props.unreadMarker;
                  },
                  get attributes() {
                    return _$memo(() => !!selected())() ? TextAttributes.BOLD : undefined;
                  }
                }));
                return _el$15;
              })()];
            }
          }), null);
          _$insert(_el$14, _$createComponent(Show, {
            get when() {
              return !compact();
            },
            get children() {
              return [_$createComponent(TabPulse, {
                top: -1,
                edge: "above",
                get enabled() {
                  return animations();
                },
                get active() {
                  return runs();
                },
                get outerActive() {
                  return previousRuns();
                },
                get promptPulse() {
                  return status().promptPulse;
                },
                get outerPromptPulse() {
                  return previousStatus().promptPulse;
                },
                get complete() {
                  return _$memo(() => !!complete())() && !status().attention;
                },
                get outerComplete() {
                  return _$memo(() => !!previousStatus().complete)() && !previousStatus().attention;
                },
                get glow() {
                  return glows();
                },
                get outerGlow() {
                  return previousGlows();
                },
                get color() {
                  return separatorLowerPulseColor();
                },
                get outerColor() {
                  return separatorUpperPulseColor();
                },
                get flashColor() {
                  return tint(background(), theme.text.base, 0.22);
                },
                get outerFlashColor() {
                  return tint(background(), theme.text.base, 0.18);
                },
                flashTail: 8,
                get glowColor() {
                  return separatorLowerColor();
                },
                get outerGlowColor() {
                  return separatorUpperColor();
                },
                glowTail: 8,
                outerGlowTail: 5,
                get completionColor() {
                  return separatorLowerColor();
                },
                get outerCompletionColor() {
                  return separatorUpperColor();
                },
                get backgroundColor() {
                  return background();
                }
              }), _$createComponent(Show, {
                get when() {
                  return index() === items().length - 1;
                },
                get children() {
                  return _$createComponent(TabPulse, {
                    top: 2,
                    edge: "below",
                    get enabled() {
                      return animations();
                    },
                    get active() {
                      return runs();
                    },
                    outerActive: false,
                    get promptPulse() {
                      return status().promptPulse;
                    },
                    outerPromptPulse: 0,
                    get complete() {
                      return _$memo(() => !!complete())() && !status().attention;
                    },
                    outerComplete: false,
                    get glow() {
                      return glows();
                    },
                    outerGlow: false,
                    get color() {
                      return tint(background(), theme.text.base, 0.04);
                    },
                    get outerColor() {
                      return tint(background(), theme.text.base, 0.006);
                    },
                    get flashColor() {
                      return tint(background(), theme.text.base, 0.18);
                    },
                    flashTail: 8,
                    get glowColor() {
                      return tint(background(), glowHue(), 0.1 * glowLevel());
                    },
                    get outerGlowColor() {
                      return background();
                    },
                    glowTail: 8,
                    outerGlowTail: 5,
                    get completionColor() {
                      return tint(background(), glowHue(), 0.1 * glowLevel());
                    },
                    get outerCompletionColor() {
                      return background();
                    },
                    get backgroundColor() {
                      return background();
                    }
                  });
                }
              }), (() => {
                var _el$16 = _$createElement("box"),
                  _el$17 = _$createElement("box"),
                  _el$18 = _$createElement("title_shimmer"),
                  _el$19 = _$createElement("text");
                _$insertNode(_el$16, _el$17);
                _$setProp(_el$16, "height", 1);
                _$setProp(_el$16, "width", "100%");
                _$setProp(_el$16, "flexDirection", "row");
                _$setProp(_el$16, "position", "relative");
                _$insert(_el$16, _$createComponent(TabPulse, {
                  get enabled() {
                    return animations();
                  },
                  get active() {
                    return runs();
                  },
                  get promptPulse() {
                    return status().promptPulse;
                  },
                  get complete() {
                    return _$memo(() => !!complete())() && !status().attention;
                  },
                  get glow() {
                    return glows();
                  },
                  get color() {
                    return pulseColor();
                  },
                  get glowColor() {
                    return glowColor();
                  },
                  get flashColor() {
                    return flashColor();
                  },
                  flashTail: 8,
                  get completionColor() {
                    return glowColor();
                  },
                  get backgroundColor() {
                    return pulseBackground();
                  },
                  onLevel: setSweepLevel
                }), _el$17);
                _$insertNode(_el$17, _el$18);
                _$insertNode(_el$17, _el$19);
                _$setProp(_el$17, "zIndex", 1);
                _$setProp(_el$17, "width", "100%");
                _$setProp(_el$17, "flexDirection", "row");
                _$setProp(_el$17, "paddingRight", 1);
                _$insert(_el$17, _$createComponent(TabIndicator, {
                  get status() {
                    return status();
                  },
                  get label() {
                    return sessionTabNumberLabel(index());
                  },
                  get width() {
                    return numberWidth();
                  },
                  get color() {
                    return numberColor();
                  },
                  get unreadColor() {
                    return tabFeedbackColor(status(), theme) ?? unreadColor();
                  },
                  get backgroundColor() {
                    return pulseBackground();
                  },
                  get flashColor() {
                    return theme.text.base;
                  },
                  get animations() {
                    return animations();
                  },
                  get numbers() {
                    return props.numbers;
                  },
                  get spinner() {
                    return props.spinner;
                  },
                  get unreadMarker() {
                    return props.unreadMarker;
                  },
                  get attributes() {
                    return _$memo(() => !!selected())() ? TextAttributes.BOLD : undefined;
                  }
                }), _el$18);
                _$setProp(_el$18, "height", 1);
                _$setProp(_el$18, "wrapMode", "none");
                _$setProp(_el$18, "selectable", false);
                _$insert(_el$18, _$createComponent(Show, {
                  get when() {
                    return scrolling() || titleGlow.value().level > 0 || titleFades();
                  },
                  get fallback() {
                    return visibleTitle();
                  },
                  get children() {
                    return _$createComponent(Index, {
                      get each() {
                        return visibleTitleParts();
                      },
                      children: (part, index) => (() => {
                        var _el$23 = _$createElement("span");
                        _$insert(_el$23, () => part().value);
                        _$effect(_$p => _$setProp(_el$23, "style", {
                          fg: titleColor(index, part().separator)
                        }, _$p));
                        return _el$23;
                      })()
                    });
                  }
                }));
                _$setProp(_el$19, "position", "absolute");
                _$setProp(_el$19, "right", 1);
                _$setProp(_el$19, "zIndex", 2);
                _$setProp(_el$19, "width", 1);
                _$setProp(_el$19, "selectable", false);
                _$setProp(_el$19, "onMouseOver", () => setCloseHovered(true));
                _$setProp(_el$19, "onMouseOut", () => setCloseHovered(false));
                _$setProp(_el$19, "onMouseDown", event => {
                  if (event.button === RIGHT_MOUSE_BUTTON || hovered() !== tab.sessionID) return;
                  didDrag = false;
                  event.stopPropagation();
                });
                _$setProp(_el$19, "onMouseUp", event => {
                  if (event.button === RIGHT_MOUSE_BUTTON) return;
                  if (suppressClick) return;
                  if (hovered() !== tab.sessionID) return;
                  event.stopPropagation();
                  tabs.close(tab.sessionID);
                });
                _$insert(_el$19, () => hovered() === tab.sessionID ? "✕" : "");
                _$effect(_p$ => {
                  var _v$30 = titleWidth(),
                    _v$31 = foreground(),
                    _v$32 = {
                      pending: status().renaming,
                      title: title()
                    },
                    _v$33 = animations(),
                    _v$34 = pulseBackground(),
                    _v$35 = status().renaming && !animations() ? TextAttributes.DIM : selected() ? TextAttributes.BOLD : undefined,
                    _v$36 = closeHovered() ? theme.text.base : theme.text.muted;
                  _v$30 !== _p$.e && (_p$.e = _$setProp(_el$18, "width", _v$30, _p$.e));
                  _v$31 !== _p$.t && (_p$.t = _$setProp(_el$18, "fg", _v$31, _p$.t));
                  _v$32 !== _p$.a && (_p$.a = _$setProp(_el$18, "rename", _v$32, _p$.a));
                  _v$33 !== _p$.o && (_p$.o = _$setProp(_el$18, "enabled", _v$33, _p$.o));
                  _v$34 !== _p$.i && (_p$.i = _$setProp(_el$18, "backdrop", _v$34, _p$.i));
                  _v$35 !== _p$.n && (_p$.n = _$setProp(_el$18, "attributes", _v$35, _p$.n));
                  _v$36 !== _p$.s && (_p$.s = _$setProp(_el$19, "fg", _v$36, _p$.s));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined,
                  a: undefined,
                  o: undefined,
                  i: undefined,
                  n: undefined,
                  s: undefined
                });
                return _el$16;
              })(), (() => {
                var _el$20 = _$createElement("box"),
                  _el$21 = _$createElement("box"),
                  _el$22 = _$createElement("text");
                _$insertNode(_el$20, _el$21);
                _$setProp(_el$20, "height", 1);
                _$setProp(_el$20, "width", "100%");
                _$setProp(_el$20, "position", "relative");
                _$setProp(_el$20, "flexDirection", "row");
                _$insert(_el$20, _$createComponent(TabPulse, {
                  get enabled() {
                    return animations();
                  },
                  get active() {
                    return runs();
                  },
                  get promptPulse() {
                    return status().promptPulse;
                  },
                  get complete() {
                    return _$memo(() => !!complete())() && !status().attention;
                  },
                  get glow() {
                    return glows();
                  },
                  get color() {
                    return detailPulseColor();
                  },
                  get glowColor() {
                    return detailGlowColor();
                  },
                  glowTail: 10,
                  get flashColor() {
                    return detailFlashColor();
                  },
                  flashTail: 8,
                  get completionColor() {
                    return detailGlowColor();
                  },
                  get backgroundColor() {
                    return pulseBackground();
                  }
                }), _el$21);
                _$insertNode(_el$21, _el$22);
                _$setProp(_el$21, "zIndex", 1);
                _$setProp(_el$21, "width", "100%");
                _$setProp(_el$21, "flexDirection", "row");
                _$setProp(_el$21, "paddingRight", 2);
                _$setProp(_el$22, "wrapMode", "none");
                _$setProp(_el$22, "selectable", false);
                _$insert(_el$22, _$createComponent(Show, {
                  get when() {
                    return detailFades();
                  },
                  get fallback() {
                    return visibleDetail();
                  },
                  get children() {
                    return _$createComponent(For, {
                      get each() {
                        return visibleDetailParts();
                      },
                      children: (character, index) => (() => {
                        var _el$24 = _$createElement("span");
                        _$insert(_el$24, character);
                        _$effect(_$p => _$setProp(_el$24, "style", {
                          fg: detailTextColor(index())
                        }, _$p));
                        return _el$24;
                      })()
                    });
                  }
                }));
                _$effect(_p$ => {
                  var _v$37 = prefixWidth(),
                    _v$38 = detailColor();
                  _v$37 !== _p$.e && (_p$.e = _$setProp(_el$21, "paddingLeft", _v$37, _p$.e));
                  _v$38 !== _p$.t && (_p$.t = _$setProp(_el$22, "fg", _v$38, _p$.t));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined
                });
                return _el$20;
              })()];
            }
          }), null);
          _$effect(_p$ => {
            var _v$39 = compact() ? 1 : 2,
              _v$40 = tabBackground();
            _v$39 !== _p$.e && (_p$.e = _$setProp(_el$14, "height", _v$39, _p$.e));
            _v$40 !== _p$.t && (_p$.t = _$setProp(_el$14, "backgroundColor", _v$40, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$14;
        })();
      }
    }), null);
    _$insert(_el$0, _$createComponent(Show, {
      get when() {
        return tabs.add || newTab();
      },
      get children() {
        var _el$1 = _$createElement("box"),
          _el$10 = _$createElement("text");
        _$insertNode(_el$1, _el$10);
        _$setProp(_el$1, "height", 1);
        _$setProp(_el$1, "width", "100%");
        _$setProp(_el$1, "position", "relative");
        _$setProp(_el$1, "flexDirection", "row");
        _$setProp(_el$1, "alignItems", "center");
        _$setProp(_el$1, "onMouseOver", () => setAddHovered(true));
        _$setProp(_el$1, "onMouseOut", () => setAddHovered(false));
        _$setProp(_el$1, "onMouseDown", event => {
          didDrag = false;
          setDragging(undefined);
          addPressed = event.button !== RIGHT_MOUSE_BUTTON;
          if (addPressed) return;
          if (!rail) return;
          setContextMenu({
            x: event.x,
            y: event.y
          });
          event.preventDefault();
          event.stopPropagation();
        });
        _$setProp(_el$1, "onMouseUp", event => {
          if (event.button === RIGHT_MOUSE_BUTTON) return;
          if (suppressClick) return;
          if (!addPressed) return;
          addPressed = false;
          if (!newTab()) tabs.add?.();
        });
        _$setProp(_el$1, "onMouseDragEnd", () => addPressed = false);
        _$insert(_el$1, _$createComponent(Show, {
          get when() {
            return _$memo(() => !!compact())() && addHighlighted();
          },
          get children() {
            return [_$createComponent(SessionTabHalfRow, {
              top: -1,
              edge: "top",
              get width() {
                return width();
              },
              get color() {
                return highlightColor();
              },
              get background() {
                return _$memo(() => !!highlighted(items().at(-1)?.sessionID))() ? highlightColor() : background();
              }
            }), _$createComponent(SessionTabHalfRow, {
              top: 1,
              edge: "bottom",
              get width() {
                return width();
              },
              get color() {
                return highlightColor();
              },
              get background() {
                return background();
              }
            })];
          }
        }), _el$10);
        _$insertNode(_el$10, _$createTextNode(`+`));
        _$setProp(_el$10, "selectable", false);
        _$insert(_el$1, _$createComponent(Show, {
          get when() {
            return !compact();
          },
          get children() {
            var _el$12 = _$createElement("text");
            _$setProp(_el$12, "wrapMode", "none");
            _$setProp(_el$12, "selectable", false);
            _$insert(_el$12, NEW_SESSION_TAB_TITLE);
            _$effect(_p$ => {
              var _v$17 = newTab() || addHovered() ? theme.text.base : theme.text.muted,
                _v$18 = newTab() ? TextAttributes.BOLD : undefined;
              _v$17 !== _p$.e && (_p$.e = _$setProp(_el$12, "fg", _v$17, _p$.e));
              _v$18 !== _p$.t && (_p$.t = _$setProp(_el$12, "attributes", _v$18, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$12;
          }
        }), null);
        _$insert(_el$1, _$createComponent(Show, {
          get when() {
            return _$memo(() => !!newTab())() && !compact();
          },
          get children() {
            var _el$13 = _$createElement("text");
            _$setProp(_el$13, "position", "absolute");
            _$setProp(_el$13, "right", 1);
            _$setProp(_el$13, "zIndex", 2);
            _$setProp(_el$13, "width", 1);
            _$setProp(_el$13, "selectable", false);
            _$setProp(_el$13, "onMouseUp", event => {
              if (event.button === RIGHT_MOUSE_BUTTON) return;
              if (suppressClick) return;
              if (!addHovered()) return;
              event.stopPropagation();
              tabs.close();
            });
            _$insert(_el$13, () => addHovered() ? "×" : "");
            _$effect(_$p => _$setProp(_el$13, "fg", theme.text.muted, _$p));
            return _el$13;
          }
        }), null);
        _$effect(_p$ => {
          var _v$19 = compact() ? 0 : 1,
            _v$20 = compact() ? "center" : "flex-start",
            _v$21 = newTab() && !compact() ? actionSelected() : addHovered() || compact() && newTab() ? actionHovered() : background(),
            _v$22 = compact() ? 1 : 2,
            _v$23 = newTab() || addHovered() ? theme.text.base : idleNumber(),
            _v$24 = newTab() ? TextAttributes.BOLD : undefined;
          _v$19 !== _p$.e && (_p$.e = _$setProp(_el$1, "paddingLeft", _v$19, _p$.e));
          _v$20 !== _p$.t && (_p$.t = _$setProp(_el$1, "justifyContent", _v$20, _p$.t));
          _v$21 !== _p$.a && (_p$.a = _$setProp(_el$1, "backgroundColor", _v$21, _p$.a));
          _v$22 !== _p$.o && (_p$.o = _$setProp(_el$10, "width", _v$22, _p$.o));
          _v$23 !== _p$.i && (_p$.i = _$setProp(_el$10, "fg", _v$23, _p$.i));
          _v$24 !== _p$.n && (_p$.n = _$setProp(_el$10, "attributes", _v$24, _p$.n));
          return _p$;
        }, {
          e: undefined,
          t: undefined,
          a: undefined,
          o: undefined,
          i: undefined,
          n: undefined
        });
        return _el$1;
      }
    }), null);
    _$insert(_el$8, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!(compact() && !dragging() && !contextMenu()))() && hovered();
      },
      children: sessionID => (() => {
        var _el$25 = _$createElement("box"),
          _el$26 = _$createElement("box"),
          _el$27 = _$createElement("text"),
          _el$28 = _$createElement("text");
        _$insertNode(_el$25, _el$26);
        _$setProp(_el$25, "position", "absolute");
        _$setProp(_el$25, "height", 4);
        _$setProp(_el$25, "paddingY", 1);
        _$setProp(_el$25, "zIndex", 2000);
        _$insert(_el$25, _$createComponent(SessionTabHalfRow, {
          top: 0,
          edge: "top",
          get width() {
            return tooltipWidth();
          },
          get color() {
            return background();
          },
          get background() {
            return base.background.base;
          }
        }), _el$26);
        _$insertNode(_el$26, _el$27);
        _$insertNode(_el$26, _el$28);
        _$setProp(_el$26, "height", 2);
        _$setProp(_el$26, "paddingX", 1);
        _$setProp(_el$27, "wrapMode", "none");
        _$setProp(_el$27, "selectable", false);
        _$insert(_el$27, () => Locale.truncateWidth(data?.session.get(sessionID())?.title ?? items().find(tab => tab.sessionID === sessionID())?.title ?? "Untitled session", tooltipWidth() - 2));
        _$setProp(_el$28, "wrapMode", "none");
        _$setProp(_el$28, "selectable", false);
        _$insert(_el$28, () => Locale.takeWidth(detail(sessionID()), tooltipWidth() - 2));
        _$insert(_el$25, _$createComponent(SessionTabHalfRow, {
          top: 3,
          edge: "bottom",
          get width() {
            return tooltipWidth();
          },
          get color() {
            return background();
          },
          get background() {
            return base.background.base;
          }
        }), null);
        _$effect(_p$ => {
          var _v$41 = width(),
            _v$42 = Math.max(0, Math.min(hoverY() - 1, dimensions().height - 4) - (rail?.screenY ?? 0)),
            _v$43 = tooltipWidth(),
            _v$44 = background(),
            _v$45 = theme.text.base,
            _v$46 = theme.text.muted;
          _v$41 !== _p$.e && (_p$.e = _$setProp(_el$25, "left", _v$41, _p$.e));
          _v$42 !== _p$.t && (_p$.t = _$setProp(_el$25, "top", _v$42, _p$.t));
          _v$43 !== _p$.a && (_p$.a = _$setProp(_el$25, "width", _v$43, _p$.a));
          _v$44 !== _p$.o && (_p$.o = _$setProp(_el$26, "backgroundColor", _v$44, _p$.o));
          _v$45 !== _p$.i && (_p$.i = _$setProp(_el$27, "fg", _v$45, _p$.i));
          _v$46 !== _p$.n && (_p$.n = _$setProp(_el$28, "fg", _v$46, _p$.n));
          return _p$;
        }, {
          e: undefined,
          t: undefined,
          a: undefined,
          o: undefined,
          i: undefined,
          n: undefined
        });
        return _el$25;
      })()
    }), null);
    _$insert(_el$8, _$createComponent(Show, {
      get when() {
        return contextMenu();
      },
      children: state => _$createComponent(TabContextMenu, {
        get state() {
          return state();
        },
        tabs: tabs,
        onClose: () => setContextMenu(undefined)
      })
    }), null);
    _$effect(_p$ => {
      var _v$25 = width(),
        _v$26 = background(),
        _v$27 = marquee.leaveHovered,
        _v$28 = background(),
        _v$29 = compact() ? 1 : 0;
      _v$25 !== _p$.e && (_p$.e = _$setProp(_el$8, "width", _v$25, _p$.e));
      _v$26 !== _p$.t && (_p$.t = _$setProp(_el$8, "backgroundColor", _v$26, _p$.t));
      _v$27 !== _p$.a && (_p$.a = _$setProp(_el$8, "onMouseOut", _v$27, _p$.a));
      _v$28 !== _p$.o && (_p$.o = _$setProp(_el$9, "backgroundColor", _v$28, _p$.o));
      _v$29 !== _p$.i && (_p$.i = _$setProp(_el$0, "paddingY", _v$29, _p$.i));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined
    });
    return _el$8;
  })();
}
function HorizontalSessionTabs(props) {
  const tabs = props.controller ?? useSessionTabs();
  const data = props.controller ? undefined : useData();
  const dimensions = useTerminalDimensions();
  const theme = useTheme();
  const config = useConfig().data;
  const animations = () => props.animations ?? config.animations ?? true;
  const [addHovered, setAddHovered] = createSignal(false);
  const marquee = createTabMarquee(animations);
  const hovered = marquee.hovered;
  // OpenTUI captures the first drag target, which may differ from the tab pressed on a fast move.
  const [dragging, setDragging] = createSignal();
  // A drag reorders a local preview and persists one move on release instead of writing
  // per slot crossing; the preview holds after release until the store reflects the move,
  // so the strip never flashes the pre-drag order while the write is in flight.
  const [preview, setPreview] = createSignal();
  const [contextMenu, setContextMenu] = createSignal();
  const [closeHold, setCloseHold] = createSignal();
  let strip;
  let didDrag = false;
  let addPressed = false;
  let closeHoldTimer;
  let releasingCloseHold = false;
  const clearCloseHold = () => {
    setCloseHold(undefined);
    if (closeHoldTimer) clearTimeout(closeHoldTimer);
    closeHoldTimer = undefined;
  };
  const releaseCloseHold = () => {
    if (!closeHold()) return;
    releasingCloseHold = true;
    clearCloseHold();
  };
  onCleanup(clearCloseHold);
  // A captured drag ends with a synthetic up on its drop target; do not turn that into a click.
  let suppressClick = false;
  const unreadColor = () => theme.hue.accent[200];
  const activeNumber = () => theme.hue.interactive[200];
  const idleNumber = () => tint(theme.text.formfield.base, theme.background.base, 0.55);
  const newTab = () => tabs.newTab?.() ?? false;
  const activeID = createMemo(() => newTab() ? NEW_SESSION_TAB.sessionID : tabs.current());
  const ordered = createMemo(() => {
    const pending = preview();
    if (!pending) return tabs.tabs();
    return moveSessionTab(tabs.tabs(), pending.sessionID, pending.index);
  });
  // The promoted new-session slot joins the strip as the active tab; the idle plus affordance
  // and the promoted slot are mutually exclusive states of one control.
  const items = createMemo(() => newTab() ? [...ordered(), NEW_SESSION_TAB] : ordered());
  const showPlus = () => Boolean(tabs.add) && !newTab();
  createEffect(() => {
    const pending = preview();
    if (!pending || dragging()) return;
    const index = tabs.tabs().findIndex(tab => tab.sessionID === pending.sessionID);
    if (index === -1 || index === Math.min(pending.index, tabs.tabs().length - 1)) setPreview(undefined);
  });
  const heldLayout = createMemo(() => {
    const hold = closeHold();
    return hold ? heldSessionTabLayout(hold, items()) : undefined;
  });
  const layout = createMemo(previous => heldLayout() ?? adaptiveSessionTabLayout(items(), activeID(), dimensions().width - (showPlus() ? ADD_TAB_WIDTH : 0) - (props.rightWidth ?? 0), previous?.start));
  createEffect(() => {
    if (closeHold() && !heldLayout()) clearCloseHold();
  });
  createEffect(() => {
    const active = marquee.active();
    if (active && !layout().tabs.some(tab => tab.sessionID === active)) marquee.reset();
  });
  const statuses = createMemo(() => new Map(layout().tabs.map(tab => {
    const status = tab === NEW_SESSION_TAB ? EMPTY_SESSION_TAB_STATUS : tabs.status(tab.sessionID);
    return [tab.sessionID, {
      ...status,
      complete: sessionTabComplete(status.unread, status.busy)
    }];
  })));
  const targets = createMemo(() => ({
    widths: layout().widths,
    selections: layout().tabs.map(tab => Number(tab.sessionID === activeID())),
    activities: layout().tabs.map(tab => Number(statuses().get(tab.sessionID).complete))
  }));
  const motion = createAnimatable(targets(), {
    enabled: animations,
    transition: spring({
      visualDuration: 0.1
    })
  });
  const identity = createMemo(() => layout().tabs.map(tab => tab.sessionID).join(":"));
  let signature = "";
  let total = 0;
  let terminalWidth = dimensions().width;

  // createComputed runs before render effects, so seeded widths are visible on the first frame
  // of a membership change instead of flashing the final layout.
  createComputed(() => {
    const next = targets();
    const nextSignature = identity();
    const changed = Boolean(signature) && signature !== nextSignature;
    const resized = Boolean(total) && total !== layout().total;
    const terminalResized = terminalWidth !== dimensions().width;
    const previous = signature;
    signature = nextSignature;
    total = layout().total;
    terminalWidth = dimensions().width;
    const releasing = releasingCloseHold;
    releasingCloseHold = false;
    if (terminalResized && closeHold()) {
      clearCloseHold();
      return;
    }
    if (closeHold() && heldLayout()) {
      const current = untrack(motion.value);
      const seeded = changed ? seedSessionTabMotion(previous.split(":"), layout().tabs.map(tab => tab.sessionID), current, next) : current;
      if (!seeded) return motion.jump(next);
      motion.jump({
        ...seeded,
        widths: next.widths
      });
      return motion.animate(next);
    }
    if (!changed && !resized) return motion.animate(next);
    // Identity-stable total changes are terminal resizes and still jump.
    if (!changed) return releasing ? motion.animate(next) : motion.jump(next);
    const seeded = seedSessionTabMotion(previous.split(":"), layout().tabs.map(tab => tab.sessionID), untrack(motion.value), next);
    if (!seeded) return motion.jump(next);
    motion.jump(seeded);
    motion.animate(next);
  });
  const activeIndex = createMemo(() => layout().tabs.findIndex(tab => tab.sessionID === activeID()));
  const visuals = createMemo(() => {
    const current = signature === identity() && total === layout().total ? motion.value() : targets();
    const widths = current.widths.map(width => Math.max(1, Math.round(width)));
    const active = activeIndex();
    const remainder = layout().total - widths.reduce((sum, width) => sum + width, 0);
    // Absorb only rounding slack; membership animations leave a real gap while widths grow into place.
    if (active !== -1 && Math.abs(remainder) <= layout().tabs.length) widths[active] += remainder;
    return new Map(layout().tabs.map((tab, index) => [tab.sessionID, {
      width: widths[index],
      selection: current.selections[index] ?? Number(tab.sessionID === activeID()),
      activity: current.activities[index] ?? Number(statuses().get(tab.sessionID).complete)
    }]));
  });
  const holdCloseCell = (sessionID, x) => {
    if (!strip) return clearCloseHold();
    const current = layout();
    const index = current.tabs.findIndex(tab => tab.sessionID === sessionID);
    const all = items();
    const itemIndex = all.findIndex(tab => tab.sessionID === sessionID);
    const target = all[itemIndex + 1] ?? all[itemIndex - 1];
    if (index === -1 || itemIndex === -1 || !target) return clearCloseHold();
    const ids = current.tabs.map(tab => tab.sessionID);
    const values = ids.map(id => visuals().get(id));
    if (values.some(value => !value)) return clearCloseHold();
    setCloseHold({
      items: all.map(tab => tab.sessionID),
      ids,
      widths: values.map(value => value.width),
      closed: sessionID,
      target: target.sessionID,
      x: x - strip.screenX
    });
    if (closeHoldTimer) clearTimeout(closeHoldTimer);
    closeHoldTimer = setTimeout(releaseCloseHold, MOUSE_CLOSE_HOLD_MS);
  };

  // Map an absolute pointer column to the items index of the visible slot beneath it.
  const slotAt = x => {
    if (!strip) return undefined;
    const stripX = x - strip.screenX;
    let edge = layout().before > 0 ? sessionTabOverflowWidth(layout().before) : 0;
    for (const [index, width] of layout().widths.entries()) {
      edge += width;
      if (stripX < edge) return layout().before + index;
    }
    return layout().before + layout().widths.length - 1;
  };
  const release = () => {
    const source = dragging();
    if (!source) return;
    if (didDrag) suppressClick = true;
    setDragging(undefined);
    const pending = preview();
    if (pending?.sessionID === source) tabs.move(pending.sessionID, pending.index);
    if (source === NEW_SESSION_TAB.sessionID) return;
    tabs.select(source);
  };
  const drag = event => {
    const source = dragging();
    if (!source || source === NEW_SESSION_TAB.sessionID) return;
    didDrag = true;
    const slot = slotAt(event.x);
    const target = slot === undefined ? undefined : Math.min(slot, tabs.tabs().length - 1);
    const sourceIndex = items().findIndex(item => item.sessionID === source);
    if (target !== undefined && target !== sourceIndex && preview()?.index !== target) {
      setPreview({
        sessionID: source,
        index: target
      });
    }
  };
  return (() => {
    var _el$29 = _$createElement("box");
    _$use(element => strip = element, _el$29);
    _$setProp(_el$29, "width", "100%");
    _$setProp(_el$29, "height", 1);
    _$setProp(_el$29, "flexShrink", 0);
    _$setProp(_el$29, "position", "relative");
    _$setProp(_el$29, "flexDirection", "row");
    _$setProp(_el$29, "zIndex", 1);
    _$setProp(_el$29, "onMouseOut", event => {
      marquee.leaveHovered();
      if (!strip) return;
      if (event.x < strip.screenX || event.x >= strip.screenX + strip.width || event.y < strip.screenY || event.y >= strip.screenY + strip.height) releaseCloseHold();
    });
    _$setProp(_el$29, "onMouseUp", event => {
      if (event.button === RIGHT_MOUSE_BUTTON) return;
      release();
      if (!didDrag) return;
      didDrag = false;
      queueMicrotask(() => suppressClick = false);
    });
    _$setProp(_el$29, "onMouseDrag", drag);
    _$setProp(_el$29, "onMouseDragEnd", release);
    _$insert(_el$29, _$createComponent(Show, {
      get when() {
        return layout().before > 0;
      },
      get children() {
        var _el$30 = _$createElement("text"),
          _el$31 = _$createTextNode(`‹`);
        _$insertNode(_el$30, _el$31);
        _$setProp(_el$30, "selectable", false);
        _$insert(_el$30, () => layout().before, null);
        _$effect(_p$ => {
          var _v$47 = sessionTabOverflowWidth(layout().before),
            _v$48 = theme.text.muted;
          _v$47 !== _p$.e && (_p$.e = _$setProp(_el$30, "width", _v$47, _p$.e));
          _v$48 !== _p$.t && (_p$.t = _$setProp(_el$30, "fg", _v$48, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$30;
      }
    }), null);
    _$insert(_el$29, _$createComponent(For, {
      get each() {
        return layout().tabs;
      },
      children: tab => {
        const selected = () => activeID() === tab.sessionID;
        const status = () => statuses().get(tab.sessionID);
        const width = () => visuals().get(tab.sessionID)?.width ?? 1;
        const selection = () => visuals().get(tab.sessionID)?.selection ?? Number(selected());
        const activity = () => visuals().get(tab.sessionID)?.activity ?? Number(status().complete);
        const dragged = () => dragging() === tab.sessionID;
        const background = createMemo(() => {
          const lifted = (hovered() === tab.sessionID || dragged()) && !selected();
          const base = lifted ? theme.background.action.primary.hovered : theme.background.base;
          // A dragged tab lifts to full selected elevation while it is held.
          return tint(base, theme.decrease(theme.background.raised.base), dragged() ? 1 : selection());
        });
        const pulseColor = () => tint(background(), theme.text.base, 0.45);
        // The edge flash washes toward a brighter stop on the same background-to-text ramp,
        // so it reads as a lift of the pulse color rather than a different hue.
        const flashColor = () => tint(background(), theme.text.base, 0.65);
        const feedbackColor = () => tabFeedbackColor(status(), theme);
        const glowLevel = createGlowLevel(() => selected() && Boolean(status().attention), animations);
        const glowColor = createMemo(() => tint(background(), feedbackColor() ?? unreadColor(), glowLevel()));
        const glows = () => Boolean(status().attention || !selected() && !status().busy && status().unread !== undefined);
        const title = () => data?.session.get(tab.sessionID)?.title ?? tab.title ?? "Untitled session";
        const tabNumber = createMemo(() => items().findIndex(item => item.sessionID === tab.sessionID) + 1);
        const numberWidth = () => Math.max(2, String(items().length).length);
        // Hovering reveals the close mark, so the title's right bound shifts left of it.
        const restingTitleWidth = () => Math.max(1, width() - 1 - numberWidth());
        const hoveredTitleWidth = () => Math.max(1, restingTitleWidth() - 2);
        const availableTitleWidth = () => hovered() === tab.sessionID ? hoveredTitleWidth() : restingTitleWidth();
        const scrolling = () => marquee.active() === tab.sessionID;
        const visibleTitleParts = createMemo(() => scrolling() ? marqueeTextParts(title(), availableTitleWidth(), marquee.offset()) : Locale.graphemes(Locale.takeWidth(title(), availableTitleWidth())).map(value => ({
          value,
          separator: false
        })));
        const visibleTitle = createMemo(() => visibleTitleParts().map(part => part.value).join(""));
        const titleFades = createMemo(() => marqueeOverflows(title(), availableTitleWidth()) && availableTitleWidth() > FADE_WIDTH);
        const runs = () => status().busy && !status().attention;
        const numberIgnition = createNumberIgnition(runs, () => status().promptPulse, animations);
        const foreground = () => {
          if (hovered() === tab.sessionID) return theme.text.base;
          return tint(theme.text.muted, theme.text.base, selection());
        };
        // Title characters sitting over the glow tinge toward its color, following the same
        // spatial falloff as the glow itself; characters beyond the tail stay neutral.
        const characterColor = (index, separator) => {
          const base = foreground();
          const color = glows() ? glowTextColor(base, glowColor(), 1 + numberWidth() + index, width()) : base;
          const faded = titleFades() ? fadeTitleColor(color, background(), index, visibleTitleParts().length, scrolling() ? marquee.leading() : 0) : color;
          return separator ? tint(faded, background(), 0.55) : faded;
        };
        // The running sweep's level under the number cell, reported by the pulse renderable.
        const [sweepLevel, setSweepLevel] = createSignal(0);
        const [closeHovered, setCloseHovered] = createSignal(false);
        const numberColor = () => {
          const feedback = feedbackColor();
          const base = hovered() === tab.sessionID && !selected() ? foreground() : tint(idleNumber(), tint(theme.text.base, background(), 0.25), selection());
          const color = runs() ? activeNumber() : feedback ?? tint(base, unreadColor(), activity());
          // The number brightens faintly as the running sweep passes beneath it.
          return tint(color, theme.text.base, Math.max(numberIgnition.value().level, 0.15 * sweepLevel()));
        };
        const bold = () => selected() || dragged() ? TextAttributes.BOLD : undefined;
        const closeColor = () => tint(theme.text.muted, theme.text.base, 0.6);
        return (() => {
          var _el$37 = _$createElement("box"),
            _el$38 = _$createElement("box"),
            _el$39 = _$createElement("title_shimmer"),
            _el$40 = _$createElement("text");
          _$insertNode(_el$37, _el$38);
          _$setProp(_el$37, "position", "relative");
          _$setProp(_el$37, "flexDirection", "row");
          _$setProp(_el$37, "onMouseOver", () => marquee.enter(tab.sessionID, title(), hoveredTitleWidth()));
          _$setProp(_el$37, "onMouseOut", () => marquee.leave(tab.sessionID));
          _$setProp(_el$37, "onMouseDown", event => {
            if (event.button === MIDDLE_MOUSE_BUTTON) {
              releaseCloseHold();
              didDrag = false;
              setDragging(undefined);
              tabs.close(tab === NEW_SESSION_TAB ? undefined : tab.sessionID);
              event.preventDefault();
              event.stopPropagation();
              return;
            }
            if (event.button === RIGHT_MOUSE_BUTTON) {
              releaseCloseHold();
              didDrag = false;
              setDragging(undefined);
              setContextMenu({
                x: event.x,
                y: event.y,
                sessionID: tab === NEW_SESSION_TAB ? undefined : tab.sessionID,
                title: tab === NEW_SESSION_TAB ? undefined : tab.title
              });
              event.preventDefault();
              event.stopPropagation();
              return;
            }
            didDrag = false;
            releaseCloseHold();
            marquee.enter(tab.sessionID, title(), hoveredTitleWidth());
            setDragging(tab.sessionID);
          });
          _$insert(_el$37, _$createComponent(TabPulse, {
            get enabled() {
              return animations();
            },
            get active() {
              return _$memo(() => !!status().busy)() && !status().attention;
            },
            get promptPulse() {
              return status().promptPulse;
            },
            get complete() {
              return _$memo(() => !!status().complete)() && !status().attention;
            },
            get glow() {
              return glows();
            },
            get color() {
              return pulseColor();
            },
            get glowColor() {
              return glowColor();
            },
            get flashColor() {
              return flashColor();
            },
            get completionColor() {
              return unreadColor();
            },
            get backgroundColor() {
              return background();
            },
            onLevel: setSweepLevel
          }), _el$38);
          _$insertNode(_el$38, _el$39);
          _$insertNode(_el$38, _el$40);
          _$setProp(_el$38, "zIndex", 1);
          _$setProp(_el$38, "width", "100%");
          _$setProp(_el$38, "flexDirection", "row");
          _$insert(_el$38, _$createComponent(TabIndicator, {
            get status() {
              return status();
            },
            get label() {
              return tab === NEW_SESSION_TAB ? "+" : sessionTabNumberLabel(tabNumber() - 1);
            },
            get width() {
              return numberWidth();
            },
            get color() {
              return numberColor();
            },
            get unreadColor() {
              return feedbackColor() ?? unreadColor();
            },
            get backgroundColor() {
              return background();
            },
            get flashColor() {
              return theme.text.base;
            },
            get animations() {
              return animations();
            },
            get numbers() {
              return props.numbers;
            },
            get spinner() {
              return props.spinner;
            },
            get unreadMarker() {
              return props.unreadMarker;
            },
            get attributes() {
              return bold();
            }
          }), _el$39);
          _$setProp(_el$39, "height", 1);
          _$setProp(_el$39, "wrapMode", "none");
          _$setProp(_el$39, "selectable", false);
          _$insert(_el$39, _$createComponent(Show, {
            get when() {
              return scrolling() || glows() || titleFades();
            },
            get fallback() {
              return visibleTitle();
            },
            get children() {
              return _$createComponent(Index, {
                get each() {
                  return visibleTitleParts();
                },
                children: (part, index) => (() => {
                  var _el$41 = _$createElement("span");
                  _$insert(_el$41, () => part().value);
                  _$effect(_$p => _$setProp(_el$41, "style", {
                    fg: characterColor(index, part().separator)
                  }, _$p));
                  return _el$41;
                })()
              });
            }
          }));
          _$setProp(_el$40, "position", "absolute");
          _$setProp(_el$40, "right", 1);
          _$setProp(_el$40, "zIndex", 2);
          _$setProp(_el$40, "width", 1);
          _$setProp(_el$40, "selectable", false);
          _$setProp(_el$40, "onMouseOver", () => setCloseHovered(true));
          _$setProp(_el$40, "onMouseOut", () => setCloseHovered(false));
          _$setProp(_el$40, "onMouseDown", event => {
            if (event.button === RIGHT_MOUSE_BUTTON || hovered() !== tab.sessionID) return;
            didDrag = false;
            event.stopPropagation();
          });
          _$setProp(_el$40, "onMouseUp", event => {
            if (event.button === RIGHT_MOUSE_BUTTON) return;
            if (suppressClick) return;
            // The close mark only renders while hovered; without motion events a click can
            // land here first, and must select the tab instead of closing it invisibly.
            if (hovered() !== tab.sessionID) return;
            event.stopPropagation();
            holdCloseCell(tab.sessionID, event.x);
            tabs.close(tab === NEW_SESSION_TAB ? undefined : tab.sessionID);
          });
          _$insert(_el$40, () => hovered() === tab.sessionID ? "✕" : "");
          _$effect(_p$ => {
            var _v$53 = width(),
              _v$54 = background(),
              _v$55 = availableTitleWidth(),
              _v$56 = foreground(),
              _v$57 = {
                pending: status().renaming,
                title: title()
              },
              _v$58 = animations(),
              _v$59 = background(),
              _v$60 = status().renaming && !animations() ? TextAttributes.DIM : bold(),
              _v$61 = closeHovered() ? theme.text.base : closeColor();
            _v$53 !== _p$.e && (_p$.e = _$setProp(_el$37, "width", _v$53, _p$.e));
            _v$54 !== _p$.t && (_p$.t = _$setProp(_el$37, "backgroundColor", _v$54, _p$.t));
            _v$55 !== _p$.a && (_p$.a = _$setProp(_el$39, "width", _v$55, _p$.a));
            _v$56 !== _p$.o && (_p$.o = _$setProp(_el$39, "fg", _v$56, _p$.o));
            _v$57 !== _p$.i && (_p$.i = _$setProp(_el$39, "rename", _v$57, _p$.i));
            _v$58 !== _p$.n && (_p$.n = _$setProp(_el$39, "enabled", _v$58, _p$.n));
            _v$59 !== _p$.s && (_p$.s = _$setProp(_el$39, "backdrop", _v$59, _p$.s));
            _v$60 !== _p$.h && (_p$.h = _$setProp(_el$39, "attributes", _v$60, _p$.h));
            _v$61 !== _p$.r && (_p$.r = _$setProp(_el$40, "fg", _v$61, _p$.r));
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
          return _el$37;
        })();
      }
    }), null);
    _$insert(_el$29, _$createComponent(Show, {
      get when() {
        return layout().after > 0;
      },
      get children() {
        var _el$32 = _$createElement("text"),
          _el$33 = _$createTextNode(`›`);
        _$insertNode(_el$32, _el$33);
        _$setProp(_el$32, "selectable", false);
        _$insert(_el$32, () => " " + layout().after, _el$33);
        _$effect(_p$ => {
          var _v$49 = sessionTabOverflowWidth(layout().after),
            _v$50 = theme.text.muted;
          _v$49 !== _p$.e && (_p$.e = _$setProp(_el$32, "width", _v$49, _p$.e));
          _v$50 !== _p$.t && (_p$.t = _$setProp(_el$32, "fg", _v$50, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$32;
      }
    }), null);
    _$insert(_el$29, _$createComponent(Show, {
      get when() {
        return showPlus();
      },
      get children() {
        var _el$34 = _$createElement("text");
        _$insertNode(_el$34, _$createTextNode(` + `));
        _$setProp(_el$34, "width", 3);
        _$setProp(_el$34, "selectable", false);
        _$setProp(_el$34, "onMouseOver", () => setAddHovered(true));
        _$setProp(_el$34, "onMouseOut", () => setAddHovered(false));
        _$setProp(_el$34, "onMouseDown", event => {
          releaseCloseHold();
          didDrag = false;
          setDragging(undefined);
          addPressed = event.button !== RIGHT_MOUSE_BUTTON;
          if (addPressed) return;
          setContextMenu({
            x: event.x,
            y: event.y
          });
          event.preventDefault();
          event.stopPropagation();
        });
        _$setProp(_el$34, "onMouseUp", event => {
          if (event.button === RIGHT_MOUSE_BUTTON) return;
          if (suppressClick) return;
          if (!addPressed) return;
          addPressed = false;
          tabs.add?.();
        });
        _$setProp(_el$34, "onMouseDragEnd", () => addPressed = false);
        _$effect(_p$ => {
          var _v$51 = addHovered() ? theme.text.base : theme.text.muted,
            _v$52 = addHovered() ? theme.background.action.primary.hovered : undefined;
          _v$51 !== _p$.e && (_p$.e = _$setProp(_el$34, "fg", _v$51, _p$.e));
          _v$52 !== _p$.t && (_p$.t = _$setProp(_el$34, "bg", _v$52, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$34;
      }
    }), null);
    _$insert(_el$29, _$createComponent(Show, {
      get when() {
        return props.right;
      },
      get children() {
        return [(() => {
          var _el$36 = _$createElement("box");
          _$setProp(_el$36, "flexGrow", 1);
          return _el$36;
        })(), _$memo(() => props.right)];
      }
    }), null);
    _$insert(_el$29, _$createComponent(Show, {
      get when() {
        return contextMenu();
      },
      children: state => _$createComponent(TabContextMenu, {
        get state() {
          return state();
        },
        tabs: tabs,
        onClose: () => setContextMenu(undefined)
      })
    }), null);
    return _el$29;
  })();
}