import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { useTerminalDimensions } from "@opentui/solid";
import { batch, createSignal, For, Show } from "solid-js";
import { createStore, reconcile } from "solid-js/store";
import { EMPTY_SESSION_TAB_STATUS, SessionTabs, TAB_SPINNERS, TAB_UNREAD_MARKERS } from "../../../component/session-tabs";
import { closeSessionTab, cycleSessionTab, moveSessionTab } from "../../../context/session-tabs-model";
import { StoryFooter } from "./footer";
import { DialogPrompt } from "../../../ui/dialog-prompt";
import { useDialog } from "../../../ui/dialog";
import { DialogSelect } from "../../../ui/dialog-select";
import { clampSessionTabsWidth, sessionTabsFitVertically, SESSION_SIDEBAR_WIDTH, SESSION_TABS_COMPACT_BREAKPOINT, SESSION_TABS_COMPACT_WIDTH } from "../../../ui/layout";
import { createPaneResize } from "../../../ui/pane-resize";
import { PaneResizeHandle } from "../../../ui/pane-resize-handle";
const FIXTURE_TABS = [{
  sessionID: "fixture-1",
  title: "Implement session tabs",
  project: "opencode"
}, {
  sessionID: "fixture-2",
  title: "Investigate rendering",
  project: "opencode"
}, {
  sessionID: "fixture-3",
  title: "A deliberately long session title for truncation",
  project: "opencode-slack"
}, {
  sessionID: "fixture-4",
  title: "Fix provider state",
  project: "opencode"
}, {
  sessionID: "fixture-5",
  title: "Review animation",
  project: "opencode-slack"
}, {
  sessionID: "fixture-6",
  title: "Untitled behavior",
  project: "opencode-drive"
}, {
  sessionID: "fixture-7",
  title: "Queue follow-up work",
  project: "opencode"
}, {
  sessionID: "fixture-8",
  title: "Check narrow layout",
  project: "opencode-drive"
}, {
  sessionID: "fixture-9",
  title: "Profile terminal output",
  project: "opencode"
}, {
  sessionID: "fixture-10",
  title: "Handle permission",
  project: "opencode-slack"
}, {
  sessionID: "fixture-11",
  title: "Run focused tests",
  project: "opencode"
}, {
  sessionID: "fixture-12",
  title: "Prepare review",
  project: "opencode-drive"
}];
const FIXTURE_STATUSES = {
  "fixture-2": {
    ...EMPTY_SESSION_TAB_STATUS,
    busy: true
  },
  "fixture-3": {
    ...EMPTY_SESSION_TAB_STATUS,
    busy: true,
    attention: "question"
  },
  "fixture-4": {
    ...EMPTY_SESSION_TAB_STATUS,
    busy: true,
    attention: "permission"
  },
  "fixture-5": {
    ...EMPTY_SESSION_TAB_STATUS,
    unread: "activity"
  },
  "fixture-6": {
    ...EMPTY_SESSION_TAB_STATUS,
    unread: "error"
  }
};
const FIXTURE_OUTCOMES = {
  "fixture-5": "completed",
  "fixture-6": "failed"
};

// Plausible targets for the fake transcript's tool calls, picked per fixture index.
const TRANSCRIPT_FILES = ["packages/tui/src/component/session-tabs.tsx", "packages/tui/src/component/tab-pulse.tsx", "packages/tui/src/context/session-tabs-model.ts", "packages/core/src/session/runner.ts", "packages/server/src/routes/session.ts", "packages/tui/src/ui/animation.ts"];
function SessionTabsStory(props) {
  const dimensions = useTerminalDimensions();
  const theme = props.context.theme;
  const dialog = useDialog();
  // A keyed store mirrors production: retitles mutate rows in place instead of remounting them.
  const [tabStore, setTabStore] = createStore({
    items: FIXTURE_TABS.slice(0, 6).map(tab => ({
      ...tab
    }))
  });
  const tabs = () => tabStore.items;
  const setItems = next => setTabStore("items", reconcile(next, {
    key: "sessionID"
  }));
  const [active, setActive] = createSignal("fixture-1");
  const [lastEvent, setLastEvent] = createSignal("idle / working / question / permission / complete / error");
  const [statuses, setStatuses] = createSignal(FIXTURE_STATUSES);
  const [orientation, setOrientation] = createSignal("vertical");
  const [width, setWidth] = createSignal(SESSION_SIDEBAR_WIDTH);
  const resize = createPaneResize({
    value: width,
    defaultValue: () => SESSION_SIDEBAR_WIDTH,
    clamp: width => clampSessionTabsWidth(width, dimensions().width),
    fromMouse: event => event.x + 1,
    contains: (event, width) => event.x >= width - 1 && event.x <= width,
    onCommit: setWidth
  });
  const vertical = () => orientation() === "vertical" && sessionTabsFitVertically(dimensions().width, resize.size());
  const [indicators, setIndicators] = createSignal("status");
  const railCompact = () => resize.size() < SESSION_TABS_COMPACT_BREAKPOINT;
  const spinners = Object.keys(TAB_SPINNERS);
  const [spinner, setSpinner] = createSignal("dots");
  const markers = Object.keys(TAB_UNREAD_MARKERS);
  const [marker, setMarker] = createSignal("small-dot");
  const [animations, setAnimations] = createSignal(true);
  // Unread clears on select, so the transcript remembers how each session's last run ended.
  const [outcomes, setOutcomes] = createSignal(FIXTURE_OUTCOMES);
  const number = sessionID => tabs().findIndex(tab => tab.sessionID === sessionID) + 1;
  function finishRun(sessionID, failed = Math.random() >= 0.75) {
    if (!tabs().some(item => item.sessionID === sessionID)) return;
    const unread = active() === sessionID ? undefined : failed ? "error" : "activity";
    batch(() => {
      setOutcomes(current => ({
        ...current,
        [sessionID]: failed ? "failed" : "completed"
      }));
      setStatuses(current => ({
        ...current,
        [sessionID]: {
          ...(current[sessionID] ?? EMPTY_SESSION_TAB_STATUS),
          busy: false,
          attention: false,
          unread
        }
      }));
      // An untitled session earns its title after its first completed run, like a real summarization.
      const index = number(sessionID) - 1;
      const fixture = FIXTURE_TABS.find(tab => tab.sessionID === sessionID);
      if (!failed && fixture && tabs()[index]?.title === undefined) setTabStore("items", index, "title", fixture.title);
    });
    setLastEvent(`tab ${number(sessionID)} ${failed ? "failed" : "completed"}${unread ? " (unread)" : " while selected"}`);
  }
  const select = sessionID => {
    const status = statuses()[sessionID];
    batch(() => {
      setActive(sessionID);
      if (status?.unread) setStatuses(current => ({
        ...current,
        [sessionID]: {
          ...status,
          unread: undefined
        }
      }));
    });
  };
  const addTab = () => {
    const next = FIXTURE_TABS.find(fixture => !tabs().some(tab => tab.sessionID === fixture.sessionID));
    if (!next) {
      setLastEvent("all fixture tabs are open");
      return;
    }
    setItems([...tabs().map(tab => ({
      ...tab
    })), {
      sessionID: next.sessionID
    }]);
    select(next.sessionID);
    setLastEvent(`tab ${number(next.sessionID)} opened untitled; run it to earn its title`);
  };
  const controller = {
    tabs,
    current: active,
    add: addTab,
    search() {
      dialog.replace(() => _$createComponent(DialogSelect, {
        title: "Sessions (fixture)",
        get current() {
          return active();
        },
        get options() {
          return FIXTURE_TABS.map(tab => ({
            title: tab.title,
            value: tab.sessionID,
            description: tab.project
          }));
        },
        onSelect: option => {
          if (!tabs().some(tab => tab.sessionID === option.value)) {
            setItems([...tabs(), {
              ...FIXTURE_TABS.find(tab => tab.sessionID === option.value)
            }]);
          }
          select(option.value);
          dialog.clear();
        }
      }));
    },
    detail(sessionID) {
      return FIXTURE_TABS.find(tab => tab.sessionID === sessionID)?.project;
    },
    status(sessionID) {
      return statuses()[sessionID] ?? EMPTY_SESSION_TAB_STATUS;
    },
    select,
    rename(sessionID) {
      dialog.replace(() => _$createComponent(DialogPrompt, {
        title: "Rename fixture tab",
        get value() {
          return tabs().find(tab => tab.sessionID === sessionID)?.title;
        },
        onConfirm: title => {
          if (!title.trim()) return;
          setTabStore("items", tab => tab.sessionID === sessionID, "title", title.trim());
          dialog.clear();
        }
      }));
    },
    move(sessionID, index) {
      const next = moveSessionTab(tabs(), sessionID, index);
      if (next === tabs()) return;
      setItems(next.map(tab => ({
        ...tab
      })));
    },
    close(sessionID) {
      const target = sessionID ?? active();
      if (!target) return;
      const result = closeSessionTab(tabs(), target);
      if (result.tabs === tabs()) return;
      batch(() => {
        setItems(result.tabs.map(tab => ({
          ...tab
        })));
        setStatuses(current => {
          const updated = {
            ...current
          };
          delete updated[target];
          return updated;
        });
        if (active() === target && result.next) select(result.next);
        if (active() === target && !result.next) setActive(undefined);
      });
    }
  };
  const cycle = direction => {
    const tab = cycleSessionTab(tabs(), active(), direction);
    if (tab) select(tab.sessionID);
  };
  const startRun = sessionID => {
    setStatuses(current => ({
      ...current,
      [sessionID]: {
        ...(current[sessionID] ?? EMPTY_SESSION_TAB_STATUS),
        busy: true,
        attention: false,
        unread: undefined
      }
    }));
    setOutcomes(current => {
      const next = {
        ...current
      };
      delete next[sessionID];
      return next;
    });
    setLastEvent(`tab ${number(sessionID)} running`);
  };
  const prompt = sessionID => {
    const wasBusy = controller.status(sessionID).busy;
    setStatuses(current => {
      const status = current[sessionID] ?? EMPTY_SESSION_TAB_STATUS;
      return {
        ...current,
        [sessionID]: {
          ...status,
          busy: true,
          unread: undefined,
          promptPulse: status.promptPulse + 1
        }
      };
    });
    setLastEvent(`prompt sent to tab ${number(sessionID)}${wasBusy ? " while running" : ""}`);
  };
  const randomInactiveTab = () => {
    const candidates = tabs().filter(tab => {
      const status = controller.status(tab.sessionID);
      return !status.busy && !status.unread && !status.attention;
    });
    // Untitled sessions run first so their title arrival is easy to trigger.
    const untitled = candidates.filter(tab => tab.title === undefined);
    const pool = untitled.length > 0 ? untitled : candidates;
    return pool[Math.floor(Math.random() * pool.length)];
  };
  const randomRunningTab = () => {
    const candidates = tabs().filter(tab => {
      const status = controller.status(tab.sessionID);
      return status.busy && !status.attention;
    });
    return candidates[Math.floor(Math.random() * candidates.length)];
  };
  // A fake transcript for the selected session so tab switches feel like moving between real
  // sessions; the tail line tracks the live status of the current run.
  const transcript = () => {
    const current = active();
    if (!current) return [{
      text: "no session selected",
      color: theme.text.muted
    }];
    const index = Math.max(0, FIXTURE_TABS.findIndex(fixture => fixture.sessionID === current));
    const fixture = FIXTURE_TABS[index];
    const status = controller.status(current);
    const outcome = outcomes()[current];
    const file = TRANSCRIPT_FILES[index % TRANSCRIPT_FILES.length];
    const lines = [{
      text: `> ${fixture.title}`,
      color: theme.text.base
    }, {
      text: "",
      color: theme.text.base
    }];
    if (!status.busy && !status.attention && outcome === undefined) {
      lines.push({
        text: "no activity yet — press s to run this session",
        color: theme.text.muted
      });
      return lines;
    }
    lines.push({
      text: "● Taking a look — reading the relevant code first.",
      color: theme.text.base
    }, {
      text: "",
      color: theme.text.base
    }, {
      text: `  ✱ Read ${file}`,
      color: theme.text.muted
    }, {
      text: `  ✱ Edit ${file}`,
      color: theme.text.muted
    }, {
      text: `  ✱ Bash bun run test`,
      color: theme.text.muted
    }, {
      text: "",
      color: theme.text.base
    });
    if (status.attention === "question") lines.push({
      text: "? Which approach should I take?",
      color: theme.hue.accent[200]
    });else if (status.attention === "permission") lines.push({
      text: "! Waiting for permission to run the command",
      color: theme.hue.accent[200]
    });else if (status.busy) lines.push({
      text: "● Working…",
      color: theme.hue.interactive[200]
    });else if (outcome === "failed") lines.push({
      text: `✗ bun run test failed — 3 tests failing in ${file}`,
      color: theme.text.feedback.error.base
    });else lines.push({
      text: `✓ Done — updated ${file} and the tests pass.`,
      color: theme.text.feedback.success.base
    });
    return lines;
  };
  const stateSummary = () => {
    const values = tabs().map(tab => controller.status(tab.sessionID));
    const running = values.filter(status => status.busy && !status.attention).length;
    const waiting = values.filter(status => status.attention).length;
    const unread = values.filter(status => status.unread !== undefined).length;
    return [`selected ${number(active() ?? "")}`, `${running} running`, `${waiting} waiting`, `${unread} unread`].join("  ·  ");
  };
  const reset = (showcase = false) => {
    batch(() => {
      setItems(FIXTURE_TABS.slice(0, 6).map(tab => ({
        ...tab
      })));
      setStatuses(showcase ? FIXTURE_STATUSES : {});
      setOutcomes(showcase ? FIXTURE_OUTCOMES : {});
      setActive("fixture-1");
      setSpinner("dots");
      setMarker("small-dot");
      setAnimations(true);
      setOrientation("vertical");
      setWidth(SESSION_SIDEBAR_WIDTH);
      setIndicators("status");
    });
    setLastEvent(showcase ? "all six states are visible" : "reset; all tabs idle");
  };
  props.context.keymap.layer(() => ({
    commands: [{
      bind: "escape",
      title: "Back to storybook",
      group: "Storybook",
      run() {
        props.context.ui.router.navigate({
          type: "plugin",
          name: "storybook"
        });
      }
    }, {
      bind: "up,k,left,h",
      title: "Previous tab",
      group: "Storybook",
      run: () => cycle(-1)
    }, {
      bind: "down,j,right,l",
      title: "Next tab",
      group: "Storybook",
      run: () => cycle(1)
    }, ...Array.from({
      length: 10
    }, (_, index) => ({
      bind: `${(index + 1) % 10},ctrl+${(index + 1) % 10}`,
      title: `Select tab ${index + 1}`,
      group: "Storybook",
      run() {
        const tab = tabs()[index];
        if (tab) select(tab.sessionID);
      }
    })), {
      bind: "space",
      title: "Start a random tab",
      group: "Storybook",
      run() {
        const tab = randomInactiveTab();
        if (!tab) {
          setLastEvent("every tab is busy or unread; select tabs to read them, or press r");
          return;
        }
        startRun(tab.sessionID);
      }
    }, {
      bind: "e",
      title: "End a random running tab",
      group: "Storybook",
      run() {
        const tab = randomRunningTab();
        if (!tab) {
          setLastEvent("no tabs are running; press space to start one");
          return;
        }
        finishRun(tab.sessionID);
      }
    }, {
      bind: "p",
      title: "Prompt selected tab",
      group: "Storybook",
      run() {
        const current = active();
        if (!current) return;
        prompt(current);
      }
    }, {
      // Random runs may select any eligible tab; this command guarantees the edge flash
      // and running sweep can be watched under the cursor.
      bind: "s",
      title: "Run selected tab",
      group: "Storybook",
      run() {
        const current = active();
        if (!current) return;
        if (controller.status(current).busy && !controller.status(current).attention) {
          setLastEvent(`tab ${number(current)} is already running`);
          return;
        }
        startRun(current);
      }
    }, ...[{
      bind: "q",
      title: "Ask a question",
      attention: "question"
    }, {
      bind: "a",
      title: "Request permission",
      attention: "permission"
    }, {
      bind: "i",
      title: "Set idle",
      attention: false
    }].map(state => ({
      bind: state.bind,
      title: state.title,
      group: "Storybook",
      run() {
        const current = active();
        if (!current) return;
        startRun(current);
        setStatuses(statuses => ({
          ...statuses,
          [current]: {
            ...EMPTY_SESSION_TAB_STATUS,
            busy: Boolean(state.attention),
            attention: state.attention
          }
        }));
        setLastEvent(`tab ${number(current)} ${state.attention || "idle"}`);
      }
    })), ...[{
      bind: "f",
      title: "Complete selected tab",
      failed: false
    }, {
      bind: "x",
      title: "Fail selected tab",
      failed: true
    }].map(state => ({
      bind: state.bind,
      title: state.title,
      group: "Storybook",
      run() {
        const current = active();
        if (!current) return;
        // Leave the result unread so its indicator can be inspected before selecting it again.
        cycle(1);
        finishRun(current, state.failed);
      }
    })), {
      bind: "c",
      title: "Cycle spinner shape",
      group: "Storybook",
      run: () => setSpinner(value => spinners[(spinners.indexOf(value) + 1) % spinners.length])
    }, {
      bind: "u",
      title: "Cycle unread marker",
      group: "Storybook",
      run: () => setMarker(value => markers[(markers.indexOf(value) + 1) % markers.length])
    }, {
      bind: "m",
      title: "Toggle animations",
      group: "Storybook",
      run: () => setAnimations(value => !value)
    }, {
      bind: "g",
      title: "Toggle status icons or numbers",
      group: "Storybook",
      run: () => setIndicators(value => value === "status" ? "numbers" : "status")
    }, {
      bind: "t",
      title: "Add tab",
      group: "Storybook",
      run: addTab
    }, {
      bind: "d",
      title: "Close tab",
      group: "Storybook",
      run: () => controller.close()
    }, {
      bind: "b",
      title: "Switch minimum or default width",
      group: "Storybook",
      run: () => setWidth(railCompact() ? SESSION_SIDEBAR_WIDTH : SESSION_TABS_COMPACT_WIDTH)
    }, {
      bind: "n",
      title: "Cycle tab count",
      group: "Storybook",
      run() {
        const count = tabs().length < 6 ? 6 : tabs().length < 12 ? 12 : 3;
        setItems(FIXTURE_TABS.slice(0, count).map(tab => ({
          ...tab
        })));
        if (!tabs().some(tab => tab.sessionID === active())) setActive("fixture-1");
      }
    }, {
      bind: "o",
      title: "Toggle tab orientation",
      group: "Storybook",
      run() {
        setOrientation(value => value === "vertical" ? "horizontal" : "vertical");
      }
    }, {
      bind: "r,shift+r",
      title: "Reset to idle",
      group: "Storybook",
      run: () => reset()
    }, {
      bind: "v",
      title: "Show all states",
      group: "Storybook",
      run: () => reset(true)
    }]
  }));
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box"),
      _el$3 = _$createElement("box");
    _$insertNode(_el$, _el$2);
    _$setProp(_el$, "flexDirection", "column");
    _$insertNode(_el$2, _el$3);
    _$setProp(_el$2, "flexGrow", 1);
    _$setProp(_el$2, "minHeight", 0);
    _$insert(_el$2, _$createComponent(SessionTabs, {
      controller: controller,
      get orientation() {
        return vertical() ? "vertical" : "horizontal";
      },
      get width() {
        return resize.size();
      },
      get spinner() {
        return spinner();
      },
      get unreadMarker() {
        return marker();
      },
      get animations() {
        return animations();
      },
      get indicators() {
        return indicators();
      }
    }), _el$3);
    _$setProp(_el$3, "flexGrow", 1);
    _$setProp(_el$3, "minWidth", 0);
    _$setProp(_el$3, "paddingLeft", 2);
    _$setProp(_el$3, "paddingRight", 2);
    _$setProp(_el$3, "paddingTop", 1);
    _$setProp(_el$3, "flexDirection", "column");
    _$insert(_el$3, _$createComponent(For, {
      get each() {
        return transcript();
      },
      children: line => (() => {
        var _el$4 = _$createElement("text");
        _$setProp(_el$4, "wrapMode", "none");
        _$setProp(_el$4, "selectable", false);
        _$insert(_el$4, () => line.text || " ");
        _$effect(_$p => _$setProp(_el$4, "fg", line.color, _$p));
        return _el$4;
      })()
    }));
    _$insert(_el$2, _$createComponent(Show, {
      get when() {
        return vertical();
      },
      get children() {
        return _$createComponent(PaneResizeHandle, {
          resize: resize,
          get left() {
            return resize.size() - 1;
          }
        });
      }
    }), null);
    _$insert(_el$, _$createComponent(StoryFooter, {
      get context() {
        return props.context;
      },
      title: "storybook / tabs",
      get details() {
        return [vertical() ? `${railCompact() ? "compact rail" : "expanded rail"} · ${resize.size()} cols` : "top strip", spinner(), indicators(), `${TAB_UNREAD_MARKERS[marker()]} ${marker()}`, animations() ? "animated" : "still"];
      },
      get status() {
        return stateSummary();
      },
      get message() {
        return lastEvent();
      },
      controls: [{
        shortcut: "b",
        label: "min/default width"
      }, {
        shortcut: "n",
        label: "3/6/12 tabs"
      }, {
        shortcut: "s",
        label: "work"
      }, {
        shortcut: "space/e",
        label: "random work"
      }, {
        shortcut: "p",
        label: "prompt"
      }, {
        shortcut: "q",
        label: "question"
      }, {
        shortcut: "a",
        label: "permission"
      }, {
        shortcut: "i",
        label: "idle"
      }, {
        shortcut: "f/x",
        label: "complete/fail"
      }, {
        shortcut: "t/d",
        label: "add/close"
      }, {
        shortcut: "c",
        label: "spinner"
      }, {
        shortcut: "g",
        label: "status/numbers"
      }, {
        shortcut: "u",
        label: "unread marker"
      }, {
        shortcut: "m",
        label: "motion"
      }, {
        shortcut: "↑/↓",
        label: "select"
      }, {
        shortcut: "o",
        label: "layout"
      }, {
        shortcut: "drag edge",
        label: "resize / double-click reset"
      }, {
        shortcut: "r",
        label: "reset idle"
      }, {
        shortcut: "v",
        label: "all states"
      }, {
        shortcut: "esc",
        label: "back"
      }]
    }), null);
    _$effect(_p$ => {
      var _v$ = dimensions().width,
        _v$2 = dimensions().height,
        _v$3 = theme.background.base,
        _v$4 = vertical() ? "row" : "column",
        _v$5 = resize.onMouseDrag,
        _v$6 = resize.onMouseDragEnd,
        _v$7 = resize.onMouseUp;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "width", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "height", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$, "backgroundColor", _v$3, _p$.a));
      _v$4 !== _p$.o && (_p$.o = _$setProp(_el$2, "flexDirection", _v$4, _p$.o));
      _v$5 !== _p$.i && (_p$.i = _$setProp(_el$2, "onMouseDrag", _v$5, _p$.i));
      _v$6 !== _p$.n && (_p$.n = _$setProp(_el$2, "onMouseDragEnd", _v$6, _p$.n));
      _v$7 !== _p$.s && (_p$.s = _$setProp(_el$2, "onMouseUp", _v$7, _p$.s));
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
    return _el$;
  })();
}
export const sessionTabsStory = {
  id: "session-tabs",
  title: "Tabs",
  render: context => _$createComponent(SessionTabsStory, {
    context: context
  })
};