import { memo as _$memo } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Prompt } from "../component/prompt";
import { createEffect, createMemo, createSignal, onMount, Show, untrack } from "solid-js";
import { Logo } from "../component/logo";
import { useArgs } from "../context/args";
import { useRouteData } from "../context/route";
import { usePromptRef } from "../context/prompt";
import { useLocal } from "../context/local";
import { useEditorContext } from "../context/editor";
import { useData } from "../context/data";
import { useLocation } from "../context/location";
import { FormPrompt } from "./session/form";
import { Slot } from "../plugin/render";
import { useTerminalDimensions } from "@opentui/solid";
import { useTheme } from "../context/theme";
import { useUpdateNotification } from "../context/update-notification";
import { useExit } from "../context/exit";
import { FadeInText } from "../component/fade-in-text";
let once = false;
const placeholder = {
  normal: ["Fix a TODO in the codebase", "What is the tech stack of this project?", "Fix broken tests"],
  shell: ["ls -la", "git status", "pwd"]
};
export function Home() {
  const route = useRouteData("home");
  const promptRef = usePromptRef();
  const [ref, setRef] = createSignal();
  const args = useArgs();
  const local = useLocal();
  const editor = useEditorContext();
  const data = useData();
  const location = useLocation();
  const dimensions = useTerminalDimensions();
  const [logoWidth, setLogoWidth] = createSignal(0);
  // Global MCP elicitations can arrive without a session route, so keep them reachable from Home.
  const currentLocation = () => route.location ?? data.location.default();
  const forms = createMemo(() => data.session.form.list("global", currentLocation()) ?? []);
  let sent = false;

  // Track only the route location and (when absent) the default location; location.set
  // reads other signals internally and tracking them would re-assert the route location
  // after the user overrides it with /cd.
  createEffect(() => {
    const target = currentLocation();
    untrack(() => location.set(target));
  });
  onMount(() => {
    editor.clearSelection();
  });
  const bind = r => {
    setRef(r);
    promptRef.set(r);
    if (once || !r || route.prompt || !args.prompt) return;
    r.set({
      text: args.prompt,
      files: [],
      agents: [],
      pasted: []
    });
    once = true;
  };
  createEffect(() => {
    const composer = ref();
    const prompt = route.prompt;
    if (!composer || prompt?.text === undefined) return;
    untrack(() => composer.set(prompt));
  });

  // Wait for everything submit needs before auto-submitting --prompt; it runs once.
  createEffect(() => {
    const r = ref();
    if (sent) return;
    if (!r) return;
    if (!local.model.ready || !local.model.catalogReady) return;
    if (!local.agent.current() || !local.model.current()) return;
    if (!args.prompt) return;
    if (r.current.text !== args.prompt) return;
    sent = true;
    r.submit();
  });
  return [(() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box"),
      _el$3 = _$createElement("box"),
      _el$4 = _$createElement("box"),
      _el$5 = _$createElement("box"),
      _el$6 = _$createElement("box"),
      _el$7 = _$createElement("box");
    _$insertNode(_el$, _el$2);
    _$insertNode(_el$, _el$3);
    _$insertNode(_el$, _el$4);
    _$insertNode(_el$, _el$5);
    _$insertNode(_el$, _el$6);
    _$insertNode(_el$, _el$7);
    _$setProp(_el$, "flexGrow", 1);
    _$setProp(_el$, "alignItems", "center");
    _$setProp(_el$2, "flexGrow", 1);
    _$setProp(_el$2, "minHeight", 0);
    _$setProp(_el$3, "height", 3);
    _$setProp(_el$3, "minHeight", 0);
    _$setProp(_el$3, "flexShrink", 1);
    _$setProp(_el$4, "flexShrink", 0);
    _$setProp(_el$4, "onSizeChange", function () {
      setLogoWidth(this.width);
    });
    _$insert(_el$4, _$createComponent(Logo, {}));
    _$setProp(_el$5, "height", 1);
    _$setProp(_el$5, "flexShrink", 0);
    _$insert(_el$, _$createComponent(UpdateNotification, {
      get width() {
        return logoWidth();
      }
    }), _el$6);
    _$setProp(_el$6, "width", "100%");
    _$setProp(_el$6, "maxWidth", 75);
    _$setProp(_el$6, "zIndex", 1000);
    _$setProp(_el$6, "paddingTop", 1);
    _$setProp(_el$6, "flexShrink", 0);
    _$setProp(_el$6, "position", "relative");
    _$insert(_el$6, _$createComponent(Prompt, {
      ref: bind,
      placeholders: placeholder,
      get disabled() {
        return forms().length > 0;
      }
    }));
    _$setProp(_el$7, "flexGrow", 1);
    _$setProp(_el$7, "minHeight", 0);
    _$effect(_p$ => {
      var _v$ = dimensions().width < 92 ? 0 : 2,
        _v$2 = dimensions().width < 92 ? 0 : 2;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "paddingLeft", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "paddingRight", _v$2, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$;
  })(), (() => {
    var _el$8 = _$createElement("box");
    _$setProp(_el$8, "width", "100%");
    _$setProp(_el$8, "flexShrink", 0);
    _$insert(_el$8, _$createComponent(Slot, {
      path: "home.footer"
    }));
    return _el$8;
  })(), _$createComponent(Show, {
    get when() {
      return forms()[0]?.id;
    },
    keyed: true,
    children: _ => {
      const form = forms()[0];
      return form ? (() => {
        var _el$9 = _$createElement("box"),
          _el$0 = _$createElement("box");
        _$insertNode(_el$9, _el$0);
        _$setProp(_el$9, "position", "absolute");
        _$setProp(_el$9, "zIndex", 2000);
        _$setProp(_el$9, "left", 0);
        _$setProp(_el$9, "right", 0);
        _$setProp(_el$9, "bottom", 1);
        _$setProp(_el$9, "paddingLeft", 2);
        _$setProp(_el$9, "paddingRight", 2);
        _$setProp(_el$0, "width", "100%");
        _$insert(_el$0, _$createComponent(FormPrompt, {
          form: form
        }));
        return _el$9;
      })() : null;
    }
  })];
}
function UpdateNotification(props) {
  const update = useUpdateNotification();
  const exit = useExit();
  const theme = useTheme();
  const [hovered, setHovered] = createSignal(false);
  const backdrop = () => hovered() ? theme.background.action.primary.hovered : theme.background.base;
  createEffect(() => {
    update.notification();
    setHovered(false);
  });
  return _$createComponent(Show, {
    get when() {
      return update.notification();
    },
    keyed: true,
    children: state => {
      const remote = state.source === "server" && state.remote;
      return _$createComponent(Show, {
        get when() {
          return !remote || state.type === "available";
        },
        get children() {
          var _el$1 = _$createElement("box");
          _$setProp(_el$1, "flexShrink", 0);
          _$setProp(_el$1, "flexDirection", "row");
          _$setProp(_el$1, "justifyContent", "center");
          _$setProp(_el$1, "maxWidth", "100%");
          _$setProp(_el$1, "gap", 1);
          _$setProp(_el$1, "onMouseOver", () => setHovered(true));
          _$setProp(_el$1, "onMouseOut", () => setHovered(false));
          _$setProp(_el$1, "onMouseUp", () => {
            if (remote) return update.dismiss();
            if (state.type === "installed") return exit();
            update.open?.("notification");
          });
          _$insert(_el$1, _$createComponent(FadeInText, {
            get fg() {
              return theme.text.muted;
            },
            get backdrop() {
              return backdrop();
            },
            get children() {
              return [_$createComponent(Show, {
                when: !remote,
                get children() {
                  var _el$10 = _$createElement("span");
                  _$insert(_el$10, () => state.type === "installed" ? "/exit" : "/update");
                  _$effect(_$p => _$setProp(_el$10, "style", {
                    fg: theme.text.action.primary.selected
                  }, _$p));
                  return _el$10;
                }
              }), _$memo(() => remote ? "remote server update available" : state.type === "installed" ? ` restart to use v${state.version}` : ` to install v${state.version}`)];
            }
          }));
          _$effect(_p$ => {
            var _v$3 = props.width,
              _v$4 = hovered() ? theme.background.action.primary.hovered : undefined;
            _v$3 !== _p$.e && (_p$.e = _$setProp(_el$1, "width", _v$3, _p$.e));
            _v$4 !== _p$.t && (_p$.t = _$setProp(_el$1, "backgroundColor", _v$4, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$1;
        }
      });
    }
  });
}