import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { useTerminalDimensions } from "@opentui/solid";
import { onMount } from "solid-js";
import { DialogHighlights } from "../../../component/dialog-highlights";
import { StoryFooter } from "./footer";

// The v2.0.27 release highlights, as a release build embeds them.
const items = [{
  title: "Built-In Worktree Tools",
  body: "Ask OpenCode to use `worktree_create`, `worktree_list`, and `worktree_remove` in Code Mode. You can create isolated worktrees, move sessions into them, and remove them with normal edit approval."
}, {
  title: "Safer Remote Pairing",
  body: "The first `larpcode pair --remote` now warns that it will expose your server and asks for confirmation. For non-interactive use, pass `larpcode pair --remote --yes`."
}, {
  title: "Installable Web App",
  body: "Use Chrome or Edge’s Install button to install the OpenCode web app, including when it runs behind an authenticating proxy."
}, {
  title: "Clear Session Failures",
  body: "Desktop and TUI timelines now show execution errors that happen before or between model steps instead of ending without an explanation."
}, {
  title: "Automatic Project Cleanup",
  body: "Projects whose directories no longer exist are automatically hidden from the project list. Opening the directory again restores the project."
}];
function HighlightsStory(props) {
  const dimensions = useTerminalDimensions();
  const open = count => props.context.ui.dialog.show(() => _$createComponent(DialogHighlights, {
    version: "2.0.27",
    get items() {
      return items.slice(0, count);
    }
  }));
  props.context.keymap.layer(() => ({
    commands: [{
      bind: "o",
      title: "Open five highlights",
      group: "Storybook",
      run: () => open(5)
    }, {
      bind: "t",
      title: "Open two highlights",
      group: "Storybook",
      run: () => open(2)
    }, {
      bind: "escape",
      title: "Back to storybook",
      group: "Storybook",
      run: () => props.context.ui.router.navigate({
        type: "plugin",
        name: "storybook"
      })
    }]
  }));
  onMount(() => open(5));
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box");
    _$insertNode(_el$, _el$2);
    _$setProp(_el$2, "flexGrow", 1);
    _$insert(_el$, _$createComponent(StoryFooter, {
      get context() {
        return props.context;
      },
      title: "storybook / release highlights",
      controls: [{
        shortcut: "o",
        label: "five highlights"
      }, {
        shortcut: "t",
        label: "two highlights"
      }, {
        shortcut: "esc",
        label: "back"
      }]
    }), null);
    _$effect(_p$ => {
      var _v$ = dimensions().width,
        _v$2 = dimensions().height,
        _v$3 = props.context.theme.background.base;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "width", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "height", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$, "backgroundColor", _v$3, _p$.a));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined
    });
    return _el$;
  })();
}
export const highlightsStory = {
  id: "highlights",
  title: "Release highlights",
  render: context => _$createComponent(HighlightsStory, {
    context: context
  })
};