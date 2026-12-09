import { memo as _$memo } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Plugin } from "@opencode/plugin/tui";
import { useTerminalDimensions } from "@opentui/solid";
import { createSignal, For } from "solid-js";
import { StoryFooter } from "./footer";
import { mermanLayoutsStory } from "./merman-layouts";
import { sessionTabsStory } from "./session-tabs";
import { sessionLocationMissingStory } from "./session-location-missing";
import { oneCellSpinnerStory } from "./one-cell-spinner";
import { linkClicksStory } from "./link-clicks";
import { highlightsStory } from "./highlights";
import { todoStory } from "./todo";

/**
 * A story is a full-screen, fixture-driven simulation of a real production component. Stories own
 * their entire screen (including any footer) and should bind escape back to the storybook index.
 */

const stories = [mermanLayoutsStory, sessionTabsStory, sessionLocationMissingStory, oneCellSpinnerStory, linkClicksStory, highlightsStory, todoStory];
function Commands(props) {
  props.context.keymap.layer(() => ({
    mode: "global",
    commands: [{
      id: "app.storybook",
      title: "Open storybook",
      group: "Debug",
      palette: true,
      run() {
        props.context.ui.router.navigate({
          type: "plugin",
          name: "storybook"
        });
        props.context.ui.dialog.clear();
      }
    }, ...stories.map(story => ({
      id: `app.storybook.${story.id}`,
      title: `Storybook: ${story.title}`,
      group: "Debug",
      palette: true,
      run() {
        props.context.ui.router.navigate({
          type: "plugin",
          name: "storybook",
          data: {
            story: story.id
          }
        });
        props.context.ui.dialog.clear();
      }
    }))]
  }));
  return null;
}
function StorybookIndex(props) {
  const dimensions = useTerminalDimensions();
  const theme = props.context.theme;
  const [selected, setSelected] = createSignal(0);
  const open = story => props.context.ui.router.navigate({
    type: "plugin",
    name: "storybook",
    data: {
      story: story.id
    }
  });
  props.context.keymap.layer(() => ({
    commands: [{
      bind: "escape",
      title: "Back home",
      group: "Storybook",
      run() {
        props.context.ui.router.navigate({
          type: "home"
        });
      }
    }, {
      bind: "up,k",
      title: "Previous story",
      group: "Storybook",
      run: () => setSelected(current => (current + stories.length - 1) % stories.length)
    }, {
      bind: "down,j",
      title: "Next story",
      group: "Storybook",
      run: () => setSelected(current => (current + 1) % stories.length)
    }, {
      bind: "return",
      title: "Open story",
      group: "Storybook",
      run: () => open(stories[selected()])
    }, ...stories.map((story, index) => ({
      bind: String(index + 1),
      title: `Open ${story.title}`,
      group: "Storybook",
      run: () => open(story)
    }))]
  }));
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box"),
      _el$3 = _$createElement("text"),
      _el$5 = _$createElement("text"),
      _el$7 = _$createElement("box"),
      _el$8 = _$createElement("box");
    _$insertNode(_el$, _el$2);
    _$insertNode(_el$, _el$8);
    _$setProp(_el$, "flexDirection", "column");
    _$insertNode(_el$2, _el$3);
    _$insertNode(_el$2, _el$5);
    _$insertNode(_el$2, _el$7);
    _$setProp(_el$2, "paddingTop", 2);
    _$setProp(_el$2, "paddingLeft", 2);
    _$setProp(_el$2, "flexDirection", "column");
    _$insertNode(_el$3, _$createTextNode(`storybook`));
    _$insertNode(_el$5, _$createTextNode(`fixture-driven simulations of production components`));
    _$setProp(_el$7, "height", 1);
    _$insert(_el$2, _$createComponent(For, {
      each: stories,
      children: (story, index) => (() => {
        var _el$9 = _$createElement("text"),
          _el$0 = _$createTextNode(` `);
        _$insertNode(_el$9, _el$0);
        _$insert(_el$9, () => index() === selected() ? "› " : "  ", _el$0);
        _$insert(_el$9, () => index() + 1, _el$0);
        _$insert(_el$9, () => story.title, null);
        _$effect(_$p => _$setProp(_el$9, "fg", index() === selected() ? theme.text.base : theme.text.muted, _$p));
        return _el$9;
      })()
    }), null);
    _$setProp(_el$8, "flexGrow", 1);
    _$insert(_el$, _$createComponent(StoryFooter, {
      get context() {
        return props.context;
      },
      title: "storybook",
      controls: [{
        shortcut: "↑/↓",
        label: "select"
      }, {
        shortcut: "enter",
        label: "open"
      }, {
        shortcut: "esc",
        label: "home"
      }]
    }), null);
    _$effect(_p$ => {
      var _v$ = dimensions().width,
        _v$2 = dimensions().height,
        _v$3 = theme.background.base,
        _v$4 = theme.text.base,
        _v$5 = theme.text.muted;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "width", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "height", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$, "backgroundColor", _v$3, _p$.a));
      _v$4 !== _p$.o && (_p$.o = _$setProp(_el$3, "fg", _v$4, _p$.o));
      _v$5 !== _p$.i && (_p$.i = _$setProp(_el$5, "fg", _v$5, _p$.i));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined
    });
    return _el$;
  })();
}
export default Plugin.define({
  id: "opencode.storybook",
  setup(context) {
    context.ui.router.register({
      name: "storybook",
      render: input => {
        const story = stories.find(story => story.id === input.data?.story);
        if (story) return story.render(context);
        return _$createComponent(StorybookIndex, {
          context: context
        });
      }
    });
    context.ui.slot({
      append: "app",
      render: () => _$createComponent(Commands, {
        context: context
      })
    });
  }
});