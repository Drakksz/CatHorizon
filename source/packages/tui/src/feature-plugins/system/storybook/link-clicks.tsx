import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { useTerminalDimensions } from "@opentui/solid";
import { createSignal } from "solid-js";
import { useConfig } from "../../../config";
import { createTimelineAnchors } from "../../../routes/session/anchors";
import { TextPart } from "../../../routes/session/message-parts";
import { context } from "../../../routes/session/render-context";
import { StoryFooter } from "./footer";
const text = `Click, double-click, drag, right-click, or Ctrl/Shift+click the links below.

**Long bare URL:** https://www.rockauto.com/en/catalog/dodge,2004,ram+1500,4.7l+v8,1432463,brake+&+wheel+hub,brake+pad,1684

**Named link:** read [the OpenTUI terminal capabilities guide](https://github.com/anomalyco/opentui/blob/main/packages/core/docs/terminal-capabilities.mdx) for details.

**URL in inline code (not linked):** \`https://github.com/anomalyco/opencode/issues/51727#issuecomment-wrapped-link\`

**Relative link (not http):** see [link.tsx](packages/tui/src/ui/link.tsx).

| Issue | Link |
| --- | --- |
| Wrapped links | https://github.com/anomalyco/opencode/issues/51727 |
| Ctrl+click | https://github.com/anomalyco/opencode/issues/44442 |

- A list item ending in https://example.com/a/very/long/path/that/keeps/going/until/it/wraps/around`;
const part = {
  type: "text",
  text
};
const message = {
  id: "link-clicks",
  type: "assistant",
  agent: "build",
  model: {
    providerID: "fixture",
    id: "fixture"
  },
  time: {
    created: 0,
    completed: 1
  },
  content: [part]
};
function LinkClicksStory(props) {
  const dimensions = useTerminalDimensions();
  const theme = props.context.theme;
  const config = useConfig();
  const [narrow, setNarrow] = createSignal(true);
  const [markdownMode, setMarkdownMode] = createSignal("rendered");
  const width = () => narrow() ? Math.min(48, dimensions().width) : dimensions().width;
  props.context.keymap.layer(() => ({
    commands: [{
      bind: "escape",
      title: "Back to storybook",
      group: "Storybook",
      run: () => props.context.ui.router.navigate({
        type: "plugin",
        name: "storybook"
      })
    }, {
      bind: "w",
      title: "Toggle narrow width",
      group: "Storybook",
      run: () => setNarrow(value => !value)
    }, {
      bind: "m",
      title: "Toggle markdown mode",
      group: "Storybook",
      run: () => setMarkdownMode(mode => mode === "rendered" ? "source" : "rendered")
    }]
  }));
  return (() => {
    var _el$ = _$createElement("box");
    _$setProp(_el$, "flexDirection", "column");
    _$insert(_el$, _$createComponent(context.Provider, {
      get value() {
        return {
          get width() {
            return width();
          },
          get terminal() {
            return dimensions();
          },
          sessionID: "link-clicks",
          anchors: createTimelineAnchors(),
          groupExpanded: () => true,
          setGroupExpanded: () => {},
          thinkingMode: () => "show",
          markdownMode,
          groupExploration: () => false,
          diffWrapMode: () => "word",
          models: () => [],
          messageIndex: () => undefined,
          legacyTurns: () => false,
          config: config.data,
          mutatePending: async () => false,
          pendingDelivery: () => undefined
        };
      },
      get children() {
        var _el$2 = _$createElement("scrollbox"),
          _el$3 = _$createElement("box");
        _$insertNode(_el$2, _el$3);
        _$setProp(_el$2, "flexGrow", 1);
        _$setProp(_el$2, "minHeight", 0);
        _$setProp(_el$3, "paddingTop", 1);
        _$setProp(_el$3, "paddingRight", 2);
        _$insert(_el$3, _$createComponent(TextPart, {
          part: part,
          message: message,
          last: true
        }));
        _$effect(_$p => _$setProp(_el$3, "width", width(), _$p));
        return _el$2;
      }
    }), null);
    _$insert(_el$, _$createComponent(StoryFooter, {
      get context() {
        return props.context;
      },
      title: "storybook / Link clicks",
      get details() {
        return [`${width()} cols`, markdownMode()];
      },
      controls: [{
        shortcut: "w",
        label: "narrow/full width"
      }, {
        shortcut: "m",
        label: "rendered/source"
      }, {
        shortcut: "esc",
        label: "back"
      }]
    }), null);
    _$effect(_p$ => {
      var _v$ = dimensions().width,
        _v$2 = dimensions().height,
        _v$3 = theme.background.base;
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
export const linkClicksStory = {
  id: "link-clicks",
  title: "Link clicks",
  render: context => _$createComponent(LinkClicksStory, {
    context: context
  })
};