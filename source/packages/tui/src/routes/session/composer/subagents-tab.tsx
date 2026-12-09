import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createMemo, For, Show, createEffect, onMount, onCleanup } from "solid-js";
import { createStore } from "solid-js/store";
import { TextAttributes } from "@opentui/core";
import { useRenderer } from "@opentui/solid";
import { useRoute, useRouteData } from "../../../context/route";
import { useData } from "../../../context/data";
import { useClient } from "../../../context/client";
import { useTheme } from "../../../context/theme";
import { useStorage } from "../../../context/storage";
import { Locale } from "../../../util/locale";
import { Keymap } from "../../../context/keymap";
import { useComposerTab } from "./context";
import { withTimestampedFallback } from "@opencode/util/session-title-fallback";
import { sessionFamily } from "../../../util/session";
export function SubagentsTab(props) {
  const renderer = useRenderer();
  const route = useRouteData("session");
  const data = useData();
  const client = useClient();
  const theme = useTheme();
  const navigate = useRoute().navigate;
  const composer = useComposerTab();
  const shortcuts = Keymap.useShortcuts();
  const session = createMemo(() => data.session.get(props.sessionID));
  const [store, setStore] = createStore({
    selected: 0
  });
  // The session route remounts on navigation, so the filter lives in TUI memory and only ctrl+a changes it.
  const [filter, updateFilter] = useStorage().memory("subagents-filter", {
    initial: {
      active: true
    }
  });
  const entries = createMemo(() => {
    const current = session();
    if (!current) return [];
    const result = sessionFamily(data.session.list(), current.id).map(({
      session,
      prefix
    }) => {
      const title = withTimestampedFallback(session);
      const agentMatch = title.match(/@(\w+) subagent/);
      return {
        sessionID: session.id,
        agent: session.agent ? Locale.titlecase(session.agent) : agentMatch ? Locale.titlecase(agentMatch[1]) : "Subagent",
        title: agentMatch ? title.replace(agentMatch[0], "").trim() || title : title,
        status: data.session.status(session.id),
        current: session.id === route.sessionID,
        prefix
      };
    });
    return result.filter(entry => filter.active ? entry.status === "running" : entry.status !== "running");
  });
  let selectedSessionID = "";
  let wasActive = false;
  let scroll;
  const selectedEntry = createMemo(() => entries()[store.selected]);
  createEffect(() => {
    const active = composer.active("subagents");
    if (!active) {
      if (wasActive) {
        selectedSessionID = "";
        setStore("selected", 0);
      }
      wasActive = false;
      return;
    }
    const list = entries();
    if (selectedSessionID !== route.sessionID && list.length > 0) {
      const currentIdx = list.findIndex(e => e.current);
      const next = currentIdx >= 0 ? currentIdx : 0;
      selectedSessionID = route.sessionID;
      setStore("selected", next);
      const scrollCurrentIntoView = () => scrollToIndex(next, true);
      scrollCurrentIntoView();
      // The remounted scrollbox finishes layout on the next frame and resets its scroll position.
      renderer.requestAnimationFrame(() => renderer.requestAnimationFrame(scrollCurrentIntoView));
    }
    wasActive = true;
    if (store.selected >= list.length) moveTo(Math.max(0, list.length - 1));
  });
  function moveTo(next, center = false) {
    setStore("selected", next);
    scrollToIndex(next, center);
  }
  function scrollToIndex(index, center) {
    if (!scroll) return;
    if (center) {
      scroll.scrollTo(Math.max(0, index - Math.floor(scroll.viewport.height / 2)));
      return;
    }
    if (index >= scroll.scrollTop + scroll.viewport.height) {
      scroll.scrollTo(index - scroll.viewport.height + 1);
    }
    if (index < scroll.scrollTop) {
      scroll.scrollTo(index);
      if (index === 0) scroll.scrollTo(0);
    }
  }
  onMount(() => {
    const cleanup = composer.register({
      id: "subagents",
      label: "Subagents",
      hints: () => {
        const entry = selectedEntry();
        return [...(entry?.status === "running" ? [{
          label: "interrupt",
          shortcut: shortcuts.get("composer.subagent.interrupt") ?? ""
        }] : []), {
          label: `show ${filter.active ? "inactive" : "active"}`,
          shortcut: shortcuts.get("composer.subagent.toggle-activity") ?? ""
        }];
      }
    });
    onCleanup(cleanup);
  });
  Keymap.createLayer(() => ({
    mode: "composer",
    enabled: () => composer.active("subagents"),
    priority: 1,
    commands: [{
      id: "composer.subagent.up",
      title: "Previous subagent",
      group: "Composer",
      run() {
        if (store.selected === 0) {
          composer.close();
          return;
        }
        moveTo(store.selected - 1, true);
      }
    }, {
      id: "composer.subagent.down",
      title: "Next subagent",
      group: "Composer",
      run() {
        const list = entries();
        if (list.length === 0) return;
        moveTo((store.selected + 1) % list.length, true);
      }
    }, {
      id: "composer.subagent.select",
      title: "Navigate to subagent",
      group: "Composer",
      run() {
        const entry = entries()[store.selected];
        if (entry) navigate({
          type: "session",
          sessionID: entry.sessionID
        });
      }
    }, {
      id: "composer.subagent.toggle-activity",
      title: "Toggle active subagents",
      group: "Composer",
      bind: "ctrl+a",
      run() {
        updateFilter(draft => draft.active = !draft.active);
        setStore("selected", 0);
        scroll?.scrollTo(0);
      }
    }, {
      id: "composer.subagent.interrupt",
      title: "Interrupt subagent",
      group: "Composer",
      run() {
        const entry = selectedEntry();
        if (!entry || entry.status !== "running") return;
        void client.api.session.interrupt({
          sessionID: entry.sessionID
        });
      }
    }]
  }));
  return _$createComponent(Show, {
    get when() {
      return composer.active("subagents");
    },
    get children() {
      var _el$ = _$createElement("scrollbox");
      _$use(r => scroll = r, _el$);
      _$setProp(_el$, "scrollbarOptions", {
        visible: false
      });
      _$setProp(_el$, "maxHeight", 5);
      _$insert(_el$, _$createComponent(Show, {
        get when() {
          return entries().length > 0;
        },
        get fallback() {
          return (() => {
            var _el$2 = _$createElement("text"),
              _el$3 = _$createTextNode(` No `),
              _el$4 = _$createTextNode(` subagents`);
            _$insertNode(_el$2, _el$3);
            _$insertNode(_el$2, _el$4);
            _$insert(_el$2, () => filter.active ? "active" : "inactive", _el$4);
            _$effect(_$p => _$setProp(_el$2, "fg", theme.text.muted, _$p));
            return _el$2;
          })();
        },
        get children() {
          return _$createComponent(For, {
            get each() {
              return entries();
            },
            children: (entry, index) => {
              const active = createMemo(() => index() === store.selected);
              const status = createMemo(() => {
                if (entry.status === "running") return "Running";
                return "";
              });
              return (() => {
                var _el$5 = _$createElement("box"),
                  _el$6 = _$createElement("box"),
                  _el$7 = _$createElement("text"),
                  _el$8 = _$createTextNode(`: `);
                _$insertNode(_el$5, _el$6);
                _$setProp(_el$5, "flexDirection", "row");
                _$setProp(_el$5, "paddingLeft", 1);
                _$setProp(_el$5, "paddingRight", 1);
                _$setProp(_el$5, "onMouseMove", () => setStore("selected", index()));
                _$setProp(_el$5, "onMouseUp", () => {
                  setStore("selected", index());
                  navigate({
                    type: "session",
                    sessionID: entry.sessionID
                  });
                });
                _$insertNode(_el$6, _el$7);
                _$setProp(_el$6, "flexGrow", 1);
                _$setProp(_el$6, "minWidth", 0);
                _$setProp(_el$6, "flexDirection", "row");
                _$insertNode(_el$7, _el$8);
                _$setProp(_el$7, "wrapMode", "none");
                _$insert(_el$7, () => entry.prefix, _el$8);
                _$insert(_el$7, () => entry.agent, _el$8);
                _$insert(_el$7, () => entry.title, null);
                _$insert(_el$5, _$createComponent(Show, {
                  get when() {
                    return status();
                  },
                  get children() {
                    var _el$9 = _$createElement("text");
                    _$setProp(_el$9, "wrapMode", "none");
                    _$insert(_el$9, status);
                    _$effect(_$p => _$setProp(_el$9, "fg", active() ? theme.text.action.primary.focused : theme.text.muted, _$p));
                    return _el$9;
                  }
                }), null);
                _$effect(_p$ => {
                  var _v$ = active() ? theme.background.action.primary.focused : entry.current ? theme.background.action.primary.selected : theme.background.action.primary.base,
                    _v$2 = active() ? theme.text.action.primary.focused : entry.current ? theme.text.action.primary.selected : theme.text.action.primary.base,
                    _v$3 = active() ? TextAttributes.BOLD : undefined;
                  _v$ !== _p$.e && (_p$.e = _$setProp(_el$5, "backgroundColor", _v$, _p$.e));
                  _v$2 !== _p$.t && (_p$.t = _$setProp(_el$7, "fg", _v$2, _p$.t));
                  _v$3 !== _p$.a && (_p$.a = _$setProp(_el$7, "attributes", _v$3, _p$.a));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined,
                  a: undefined
                });
                return _el$5;
              })();
            }
          });
        }
      }));
      return _el$;
    }
  });
}