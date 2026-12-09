import { memo as _$memo } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { Goal } from "@opencode/schema/goal";
import { createEffect, createMemo, createSignal, on, onCleanup, Show } from "solid-js";
import { Keymap } from "../../context/keymap";
import { useTheme } from "../../context/theme";
import { DialogFooter, DialogHeader, DialogLayout } from "../../ui/dialog";

/**
 * The goal `/goal` set on a Session, from the goal plugin's RPC: fetched when the Session changes or the server
 * reconnects, since changes published meanwhile were missed, and kept current from its `changed` events.
 */
export function createGoal(context, sessionID) {
  const [goal, setGoal] = createSignal();
  const rpc = context.client.rpc(Goal.Definition);
  // A change that arrives while a fetch is in flight is newer than its reply, so each change or fetch takes a turn.
  const turn = {
    value: 0
  };
  const load = id => {
    const current = ++turn.value;
    const directory = context.data.session.get(id)?.location.directory;
    // A server without the goal plugin answers with an error, and the Session shows no goal.
    void rpc.get({
      sessionID: id
    }, directory ? {
      location: {
        directory
      }
    } : undefined).then(next => {
      if (current === turn.value && sessionID() === id) setGoal(next ?? undefined);
    }, () => undefined);
  };
  onCleanup(rpc.events.on("changed", event => {
    if (event.data.sessionID !== sessionID()) return;
    turn.value++;
    setGoal(event.data.goal ?? undefined);
  }));
  onCleanup(context.data.on("server.connected", () => {
    const id = sessionID();
    if (id) load(id);
  }));
  createEffect(on(sessionID, id => {
    setGoal(undefined);
    if (id) load(id);
  }));
  return goal;
}
function goalColor(theme, goal) {
  if (goal.status === "paused") return theme.text.feedback.warning.base;
  if (goal.status === "complete") return theme.text.feedback.success.base;
  return theme.text.muted;
}
function goalLabel(goal) {
  if (goal.status === "paused") return "goal paused";
  if (goal.status === "complete") return "goal met";
  return "goal";
}

/**
 * The goal under the prompt, beside the other session status. Its continuations are hidden from the timeline, so this
 * is where a running goal shows; the objective itself is in the dialog it opens.
 */
export function GoalStatus(props) {
  const [hovered, setHovered] = createSignal(false);
  const color = current => hovered() ? props.context.theme.text.base : goalColor(props.context.theme, current);
  return _$createComponent(Show, {
    get when() {
      return props.goal();
    },
    children: current => (() => {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("text"),
        _el$3 = _$createTextNode(`◎ `);
      _$insertNode(_el$, _el$2);
      _$setProp(_el$, "flexShrink", 0);
      _$setProp(_el$, "onMouseOver", () => setHovered(true));
      _$setProp(_el$, "onMouseOut", () => setHovered(false));
      _$setProp(_el$, "onMouseUp", () => showGoal(props.context, props.sessionID, props.goal));
      _$insertNode(_el$2, _el$3);
      _$setProp(_el$2, "wrapMode", "none");
      _$insert(_el$2, () => goalLabel(current()), null);
      _$effect(_$p => _$setProp(_el$2, "fg", color(current()), _$p));
      return _el$;
    })()
  });
}

/** Opens the goal dialog for a Session, or explains how to start one. */
function showGoal(context, sessionID, goal) {
  if (!goal()) {
    context.ui.toast.show({
      message: "No goal is set. Start one with /goal <objective>.",
      variant: "info"
    });
    return;
  }
  context.ui.dialog.show(() => _$createComponent(GoalDialog, {
    context: context,
    sessionID: sessionID,
    goal: goal
  }));
}
function GoalDialog(props) {
  const theme = useTheme().surface("dialog");
  const goal = props.goal;
  const run = text => {
    if (text === "clear") props.context.ui.dialog.clear();
    void props.context.client.session.command({
      sessionID: props.sessionID,
      name: "goal",
      text
    }).catch(error => props.context.ui.toast.show({
      title: "Failed to update the goal",
      message: error instanceof Error ? error.message : String(error),
      variant: "error"
    }));
  };
  const actions = createMemo(() => {
    const current = goal();
    if (!current) return [];
    return [...(current.status === "active" ? [{
      title: "pause",
      key: "p",
      onTrigger: () => run("pause")
    }] : []), ...(current.status === "paused" ? [{
      title: "resume",
      key: "r",
      onTrigger: () => run("resume")
    }] : []), {
      title: "clear",
      key: "x",
      onTrigger: () => run("clear")
    }];
  });
  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [{
      bind: "p",
      title: "Pause goal",
      group: "Dialog",
      enabled: goal()?.status === "active",
      run: () => run("pause")
    }, {
      bind: "r",
      title: "Resume goal",
      group: "Dialog",
      enabled: goal()?.status === "paused",
      run: () => run("resume")
    }, {
      bind: "x",
      title: "Clear goal",
      group: "Dialog",
      enabled: goal() !== undefined,
      run: () => run("clear")
    }]
  }));
  return _$createComponent(Show, {
    get when() {
      return goal();
    },
    children: current => _$createComponent(DialogLayout, {
      get header() {
        return _$createComponent(DialogHeader, {
          title: "Goal"
        });
      },
      get footer() {
        return {
          actions: {
            primary: actions()
          }
        };
      },
      get legacyFooter() {
        return _$createComponent(DialogFooter, {
          get actions() {
            return {
              primary: actions()
            };
          }
        });
      },
      get children() {
        var _el$4 = _$createElement("box"),
          _el$5 = _$createElement("text"),
          _el$6 = _$createElement("box"),
          _el$7 = _$createElement("text"),
          _el$8 = _$createTextNode(`◎ `);
        _$insertNode(_el$4, _el$5);
        _$insertNode(_el$4, _el$6);
        _$setProp(_el$4, "gap", 1);
        _$insert(_el$5, () => current().objective);
        _$insertNode(_el$6, _el$7);
        _$insertNode(_el$7, _el$8);
        _$setProp(_el$7, "wrapMode", "none");
        _$insert(_el$7, (() => {
          var _c$ = _$memo(() => current().status === "active");
          return () => _c$() ? "Active" : current().status === "paused" ? "Paused" : "Met";
        })(), null);
        _$insert(_el$6, _$createComponent(Show, {
          get when() {
            return current().reason;
          },
          children: reason => (() => {
            var _el$9 = _$createElement("text");
            _$insert(_el$9, reason);
            _$effect(_$p => _$setProp(_el$9, "fg", theme.text.muted, _$p));
            return _el$9;
          })()
        }), null);
        _$effect(_p$ => {
          var _v$ = theme.text.base,
            _v$2 = goalColor(theme, current());
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$5, "fg", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$7, "fg", _v$2, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$4;
      }
    })
  });
}