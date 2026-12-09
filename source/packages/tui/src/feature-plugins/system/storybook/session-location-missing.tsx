import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { useTerminalDimensions } from "@opentui/solid";
import { TextAttributes } from "@opentui/core";
import { createSignal } from "solid-js";
import { DialogWorkspaces } from "../../../component/dialog-workspaces";
import { SessionLocationUnavailable } from "../../../routes/session/location-missing";
import { StoryFooter } from "./footer";
const directory = "/Users/kit/code/open-source/opencode-workerd-profile";
function SessionLocationMissingStory(props) {
  const dimensions = useTerminalDimensions();
  const theme = props.context.theme;
  const [message, setMessage] = createSignal("Choose another directory to continue");
  const open = () => props.context.ui.dialog.show(() => _$createComponent(DialogWorkspaces, {
    projectID: "fixture-project",
    initialDirectories: [{
      directory: "/Users/kit/code/open-source/opencode"
    }, {
      directory: "/Users/kit/code/open-source/opencode-instruction-rename",
      strategy: "git_worktree"
    }],
    fixture: true,
    onSelect: selection => {
      if (selection.type !== "directory") return;
      setMessage(`Selected ${selection.directory}`);
      props.context.ui.dialog.clear();
    }
  }));
  props.context.keymap.layer(() => ({
    commands: [{
      bind: "escape",
      title: "Back to storybook",
      group: "Storybook",
      run: () => props.context.ui.router.navigate({
        type: "plugin",
        name: "storybook"
      })
    }]
  }));
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box"),
      _el$3 = _$createElement("text"),
      _el$5 = _$createElement("text"),
      _el$7 = _$createElement("box"),
      _el$8 = _$createElement("text"),
      _el$0 = _$createElement("text"),
      _el$10 = _$createElement("box"),
      _el$11 = _$createElement("text"),
      _el$13 = _$createElement("text"),
      _el$15 = _$createElement("box");
    _$insertNode(_el$, _el$2);
    _$insertNode(_el$2, _el$3);
    _$insertNode(_el$2, _el$5);
    _$insertNode(_el$2, _el$7);
    _$insertNode(_el$2, _el$8);
    _$insertNode(_el$2, _el$0);
    _$insertNode(_el$2, _el$10);
    _$insertNode(_el$2, _el$11);
    _$insertNode(_el$2, _el$13);
    _$insertNode(_el$2, _el$15);
    _$setProp(_el$2, "paddingLeft", 2);
    _$setProp(_el$2, "paddingRight", 2);
    _$setProp(_el$2, "paddingTop", 1);
    _$setProp(_el$2, "flexGrow", 1);
    _$insertNode(_el$3, _$createTextNode(`Workerd Modal workspace driver`));
    _$insertNode(_el$5, _$createTextNode(`build · GPT-5.6 Sol (high)`));
    _$setProp(_el$7, "height", 1);
    _$insertNode(_el$8, _$createTextNode(`You`));
    _$insertNode(_el$0, _$createTextNode(`Test the mounted workspace and verify the deployment.`));
    _$setProp(_el$10, "height", 1);
    _$insertNode(_el$11, _$createTextNode(`Build · GPT-5.6 Sol (high)`));
    _$insertNode(_el$13, _$createTextNode(`The deployment is verified and the worktree is clean.`));
    _$setProp(_el$15, "flexGrow", 1);
    _$insert(_el$2, _$createComponent(SessionLocationUnavailable, {
      directory: directory,
      onMove: open
    }), null);
    _$insert(_el$, _$createComponent(StoryFooter, {
      get context() {
        return props.context;
      },
      title: "storybook / missing session directory",
      get status() {
        return message();
      },
      controls: [{
        shortcut: "enter",
        label: "confirm"
      }, {
        shortcut: "esc",
        label: "back"
      }]
    }), null);
    _$effect(_p$ => {
      var _v$ = dimensions().width,
        _v$2 = dimensions().height,
        _v$3 = theme.background.raised.base,
        _v$4 = theme.text.base,
        _v$5 = TextAttributes.BOLD,
        _v$6 = theme.text.muted,
        _v$7 = theme.text.base,
        _v$8 = theme.text.muted,
        _v$9 = theme.text.base,
        _v$0 = theme.text.muted;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "width", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "height", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$, "backgroundColor", _v$3, _p$.a));
      _v$4 !== _p$.o && (_p$.o = _$setProp(_el$3, "fg", _v$4, _p$.o));
      _v$5 !== _p$.i && (_p$.i = _$setProp(_el$3, "attributes", _v$5, _p$.i));
      _v$6 !== _p$.n && (_p$.n = _$setProp(_el$5, "fg", _v$6, _p$.n));
      _v$7 !== _p$.s && (_p$.s = _$setProp(_el$8, "fg", _v$7, _p$.s));
      _v$8 !== _p$.h && (_p$.h = _$setProp(_el$0, "fg", _v$8, _p$.h));
      _v$9 !== _p$.r && (_p$.r = _$setProp(_el$11, "fg", _v$9, _p$.r));
      _v$0 !== _p$.d && (_p$.d = _$setProp(_el$13, "fg", _v$0, _p$.d));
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
      r: undefined,
      d: undefined
    });
    return _el$;
  })();
}
export const sessionLocationMissingStory = {
  id: "session-location-missing",
  title: "Missing session directory",
  render: context => _$createComponent(SessionLocationMissingStory, {
    context: context
  })
};