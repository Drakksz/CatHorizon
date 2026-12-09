import { memo as _$memo } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Plugin } from "@opencode/plugin/tui";
import { createMemo, Show } from "solid-js";
import { useTerminalDimensions } from "@opentui/solid";
import { FilePath } from "../../ui/file-path";
import { useWorkingDirectoryActions } from "../../ui/working-directory-actions";
import { usePromptMove } from "../../component/prompt/move";
import { hasConnectedProvider } from "../../util/connected-provider";
export function SidebarOnboarding(props) {
  const dimensions = useTerminalDimensions();
  const [onboarding, updateOnboarding] = props.context.storage.store("getting-started", {
    initial: {
      dismissed: false
    }
  });
  const session = createMemo(() => props.context.data.session.get(props.sessionID));
  const integrations = createMemo(() => props.context.data.location.integration.list(session()?.location ?? props.context.location));
  const showOnboarding = createMemo(() => {
    if (dimensions().height < 22) return false;
    const list = integrations();
    if (!list) return false;
    return !onboarding.dismissed && !hasConnectedProvider(list);
  });
  return _$createComponent(Show, {
    get when() {
      return showOnboarding();
    },
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("text"),
        _el$4 = _$createElement("box"),
        _el$5 = _$createElement("box"),
        _el$6 = _$createElement("text"),
        _el$7 = _$createElement("b"),
        _el$9 = _$createElement("text"),
        _el$1 = _$createElement("text"),
        _el$11 = _$createElement("text"),
        _el$13 = _$createElement("box"),
        _el$14 = _$createElement("text"),
        _el$16 = _$createElement("text");
      _$insertNode(_el$, _el$2);
      _$insertNode(_el$, _el$4);
      _$setProp(_el$, "id", "sidebar.footer.getting-started");
      _$setProp(_el$, "paddingTop", 1);
      _$setProp(_el$, "paddingBottom", 1);
      _$setProp(_el$, "paddingLeft", 2);
      _$setProp(_el$, "paddingRight", 2);
      _$setProp(_el$, "flexDirection", "row");
      _$setProp(_el$, "gap", 1);
      _$insertNode(_el$2, _$createTextNode(`⬖`));
      _$setProp(_el$2, "flexShrink", 0);
      _$insertNode(_el$4, _el$5);
      _$insertNode(_el$4, _el$1);
      _$insertNode(_el$4, _el$11);
      _$insertNode(_el$4, _el$13);
      _$setProp(_el$4, "flexGrow", 1);
      _$setProp(_el$4, "gap", 1);
      _$insertNode(_el$5, _el$6);
      _$insertNode(_el$5, _el$9);
      _$setProp(_el$5, "flexDirection", "row");
      _$setProp(_el$5, "justifyContent", "space-between");
      _$insertNode(_el$6, _el$7);
      _$insertNode(_el$7, _$createTextNode(`Getting started`));
      _$insertNode(_el$9, _$createTextNode(`✕`));
      _$setProp(_el$9, "id", "sidebar.footer.getting-started.dismiss");
      _$setProp(_el$9, "onMouseUp", () => {
        void updateOnboarding(draft => {
          draft.dismissed = true;
        }).catch(error => console.error("Failed to dismiss sidebar onboarding", error));
      });
      _$insertNode(_el$1, _$createTextNode(`CatHorizon includes free models so you can start immediately.`));
      _$insertNode(_el$11, _$createTextNode(`Connect from 75+ providers to use other models, including Claude, GPT, Gemini etc`));
      _$insertNode(_el$13, _el$14);
      _$insertNode(_el$13, _el$16);
      _$setProp(_el$13, "id", "sidebar.footer.getting-started.connect");
      _$setProp(_el$13, "flexDirection", "row");
      _$setProp(_el$13, "gap", 1);
      _$setProp(_el$13, "justifyContent", "space-between");
      _$setProp(_el$13, "onMouseUp", () => props.context.keymap.dispatch("provider.connect"));
      _$insertNode(_el$14, _$createTextNode(`Connect provider`));
      _$insertNode(_el$16, _$createTextNode(`/connect`));
      _$effect(_p$ => {
        var _v$ = props.context.theme.background.raised.high,
          _v$2 = props.context.theme.text.base,
          _v$3 = props.context.theme.text.base,
          _v$4 = props.context.theme.text.muted,
          _v$5 = props.context.theme.text.muted,
          _v$6 = props.context.theme.text.muted,
          _v$7 = props.context.theme.text.base,
          _v$8 = props.context.theme.text.muted;
        _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "backgroundColor", _v$, _p$.e));
        _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "fg", _v$2, _p$.t));
        _v$3 !== _p$.a && (_p$.a = _$setProp(_el$6, "fg", _v$3, _p$.a));
        _v$4 !== _p$.o && (_p$.o = _$setProp(_el$9, "fg", _v$4, _p$.o));
        _v$5 !== _p$.i && (_p$.i = _$setProp(_el$1, "fg", _v$5, _p$.i));
        _v$6 !== _p$.n && (_p$.n = _$setProp(_el$11, "fg", _v$6, _p$.n));
        _v$7 !== _p$.s && (_p$.s = _$setProp(_el$14, "fg", _v$7, _p$.s));
        _v$8 !== _p$.h && (_p$.h = _$setProp(_el$16, "fg", _v$8, _p$.h));
        return _p$;
      }, {
        e: undefined,
        t: undefined,
        a: undefined,
        o: undefined,
        i: undefined,
        n: undefined,
        s: undefined,
        h: undefined
      });
      return _el$;
    }
  });
}
function SidebarFooter(props) {
  const session = createMemo(() => props.context.data.session.get(props.sessionID));
  const move = usePromptMove({
    projectID: () => session()?.projectID,
    sessionID: () => props.sessionID
  });
  const actions = useWorkingDirectoryActions({
    directory: () => props.context.location?.directory,
    onMove: () => void move.open()
  });
  const directory = createMemo(() => {
    if (!props.context.location) return undefined;
    const value = props.context.ui.format.path(props.context.location.directory);
    const branch = props.context.data.location.vcs.info(props.context.location)?.branch.current;
    return branch ? `${value}:${branch}` : value;
  });
  return (() => {
    var _el$18 = _$createElement("box");
    _$setProp(_el$18, "gap", 1);
    _$insert(_el$18, _$createComponent(SidebarOnboarding, {
      get context() {
        return props.context;
      },
      get sessionID() {
        return props.sessionID;
      }
    }), null);
    _$insert(_el$18, _$createComponent(Show, {
      get when() {
        return directory();
      },
      children: value => (() => {
        var _el$19 = _$createElement("box");
        _$setProp(_el$19, "id", "sidebar.footer.location");
        _$insert(_el$19, _$createComponent(FilePath, {
          get value() {
            return value();
          },
          maxWidth: 38,
          get fg() {
            return _$memo(() => !!actions.hovered())() ? props.context.theme.text.base : props.context.theme.text.muted;
          }
        }));
        _$effect(_p$ => {
          var _v$9 = actions.onMouseOver,
            _v$0 = actions.onMouseOut,
            _v$1 = actions.onMouseUp;
          _v$9 !== _p$.e && (_p$.e = _$setProp(_el$19, "onMouseOver", _v$9, _p$.e));
          _v$0 !== _p$.t && (_p$.t = _$setProp(_el$19, "onMouseOut", _v$0, _p$.t));
          _v$1 !== _p$.a && (_p$.a = _$setProp(_el$19, "onMouseUp", _v$1, _p$.a));
          return _p$;
        }, {
          e: undefined,
          t: undefined,
          a: undefined
        });
        return _el$19;
      })()
    }), null);
    return _el$18;
  })();
}
export default Plugin.define({
  id: "opencode.sidebar.footer",
  setup(context) {
    // Append keeps the path open to additive plugin claims; an external
    // replace still takes the boundary over.
    context.ui.slot({
      append: "sidebar.footer",
      render: props => _$createComponent(SidebarFooter, {
        context: context,
        get sessionID() {
          return props.sessionID;
        }
      })
    });
  }
});
