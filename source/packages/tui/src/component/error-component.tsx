import { memo as _$memo } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { TextAttributes } from "@opentui/core";
import { useKeyboard, useTerminalDimensions } from "@opentui/solid";
import { createSignal, For, Show } from "solid-js";
import { getScrollAcceleration } from "../util/scroll";
import { useClipboard } from "../context/clipboard";
import { useExit } from "../context/exit";
import { useTuiApp } from "../context/runtime";
import { describeOS, describeTerminal } from "../util/system";
export function ErrorComponent(props) {
  const term = useTerminalDimensions();
  const exit = useExit();
  const clipboard = useClipboard();
  const app = useTuiApp();
  const [copyState, setCopyState] = createSignal("idle");

  // Safe fallback palette per mode (mirrors theme/assets/opencode.json) since the
  // theme context may be the thing that crashed.
  const isLight = props.mode === "light";
  const colors = isLight ? {
    bg: "#ffffff",
    element: "#f5f5f5",
    borderSubtle: "#d4d4d4",
    text: "#1a1a1a",
    muted: "#8a8a8a",
    primary: "#3b7dd8",
    onPrimary: "#ffffff",
    error: "#d1383d",
    success: "#3d9a57"
  } : {
    bg: "#0a0a0a",
    element: "#1e1e1e",
    borderSubtle: "#3c3c3c",
    text: "#eeeeee",
    muted: "#808080",
    primary: "#fab283",
    onPrimary: "#0a0a0a",
    error: "#e06c75",
    success: "#7fd88f"
  };
  const message = props.error.message || "An unknown error occurred.";
  const stack = props.error.stack || "No stack trace available.";
  const issueURL = buildIssueURL(message, stack, app.version);
  const copyReport = () => {
    void clipboard.write(issueURL.toString()).then(() => setCopyState("copied")).catch(() => setCopyState("failed"));
  };
  const actions = [{
    key: "c",
    label: () => ({
      idle: "Copy report",
      copied: "✓ Copied",
      failed: "Copy failed"
    })[copyState()],
    copy: true,
    onUse: copyReport
  }, {
    key: "r",
    label: () => "Restart",
    onUse: props.reset
  }, {
    key: "q",
    label: () => "Quit",
    onUse: () => exit()
  }];
  const [selected, setSelected] = createSignal(0);
  const move = delta => setSelected(prev => (prev + delta + actions.length) % actions.length);
  let scroll;
  useKeyboard(evt => {
    if (evt.ctrl && evt.name === "c") return exit();
    if (evt.name === "return") {
      evt.preventDefault();
      evt.stopPropagation();
      return actions[selected()].onUse();
    }
    if (evt.name === "left") {
      evt.preventDefault();
      evt.stopPropagation();
      return move(-1);
    }
    if (evt.name === "right") {
      evt.preventDefault();
      evt.stopPropagation();
      return move(1);
    }
    if (evt.name === "tab") {
      evt.preventDefault();
      evt.stopPropagation();
      return move(evt.shift ? -1 : 1);
    }
    // Vertical keys scroll the stack trace; buttons navigate horizontally.
    if (evt.name === "up") return scroll?.scrollBy(-1);
    if (evt.name === "down") return scroll?.scrollBy(1);
    if (evt.name === "pageup" && scroll) return scroll.scrollBy(-scroll.height);
    if (evt.name === "pagedown" && scroll) return scroll.scrollBy(scroll.height);
    if (evt.name === "home" && scroll) return scroll.scrollTo(0);
    if (evt.name === "end" && scroll) return scroll.scrollTo(scroll.scrollHeight);
    if (evt.name === "q") return exit();
    if (evt.name === "c") return copyReport();
    if (evt.name === "r") return props.reset();
  });

  // Responsive thresholds.
  const contentWidth = () => Math.min(84, Math.max(24, term().width - 4));
  const showSubtext = () => term().height >= 18;
  const showFooter = () => term().height >= 20;
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box"),
      _el$3 = _$createElement("box"),
      _el$4 = _$createElement("text"),
      _el$8 = _$createElement("box"),
      _el$9 = _$createElement("text"),
      _el$0 = _$createElement("box"),
      _el$1 = _$createElement("box"),
      _el$10 = _$createElement("scrollbox"),
      _el$11 = _$createElement("text");
    _$insertNode(_el$, _el$2);
    _$setProp(_el$, "flexDirection", "column");
    _$setProp(_el$, "alignItems", "center");
    _$insertNode(_el$2, _el$3);
    _$insertNode(_el$2, _el$8);
    _$insertNode(_el$2, _el$0);
    _$insertNode(_el$2, _el$1);
    _$setProp(_el$2, "flexGrow", 1);
    _$setProp(_el$2, "flexDirection", "column");
    _$setProp(_el$2, "paddingTop", 1);
    _$setProp(_el$2, "paddingBottom", 1);
    _$setProp(_el$2, "gap", 1);
    _$insertNode(_el$3, _el$4);
    _$setProp(_el$3, "flexDirection", "column");
    _$setProp(_el$3, "alignItems", "center");
    _$setProp(_el$3, "flexShrink", 0);
    _$insertNode(_el$4, _$createTextNode(`CatHorizon crashed`));
    _$insert(_el$3, _$createComponent(Show, {
      get when() {
        return showSubtext();
      },
      get children() {
        var _el$6 = _$createElement("text");
        _$insertNode(_el$6, _$createTextNode(`An unexpected error stopped the session.`));
        _$effect(_$p => _$setProp(_el$6, "fg", colors.muted, _$p));
        return _el$6;
      }
    }), null);
    _$insertNode(_el$8, _el$9);
    _$setProp(_el$8, "flexShrink", 0);
    _$setProp(_el$8, "border", true);
    _$setProp(_el$8, "borderStyle", "rounded");
    _$setProp(_el$8, "title", " Error ");
    _$setProp(_el$8, "paddingLeft", 2);
    _$setProp(_el$8, "paddingRight", 2);
    _$insert(_el$9, message);
    _$setProp(_el$0, "flexDirection", "row");
    _$setProp(_el$0, "flexWrap", "wrap");
    _$setProp(_el$0, "justifyContent", "center");
    _$setProp(_el$0, "gap", 2);
    _$setProp(_el$0, "rowGap", 1);
    _$setProp(_el$0, "flexShrink", 0);
    _$insert(_el$0, _$createComponent(For, {
      each: actions,
      children: (action, index) => {
        const isSelected = () => selected() === index();
        const copyColor = () => action.copy ? copyState() === "copied" ? colors.success : copyState() === "failed" ? colors.error : undefined : undefined;
        return (() => {
          var _el$16 = _$createElement("box"),
            _el$17 = _$createElement("box"),
            _el$18 = _$createElement("text"),
            _el$19 = _$createElement("text");
          _$insertNode(_el$16, _el$17);
          _$insertNode(_el$16, _el$19);
          _$setProp(_el$16, "flexDirection", "column");
          _$setProp(_el$16, "alignItems", "center");
          _$setProp(_el$16, "flexShrink", 0);
          _$insertNode(_el$17, _el$18);
          _$setProp(_el$17, "onMouseDown", () => setSelected(index()));
          _$setProp(_el$17, "onMouseUp", () => action.onUse());
          _$setProp(_el$17, "minWidth", 15);
          _$setProp(_el$17, "alignItems", "center");
          _$setProp(_el$17, "paddingLeft", 2);
          _$setProp(_el$17, "paddingRight", 2);
          _$insert(_el$18, () => action.label());
          _$insert(_el$19, () => action.key);
          _$effect(_p$ => {
            var _v$14 = copyColor() ?? (isSelected() ? colors.primary : colors.element),
              _v$15 = TextAttributes.BOLD,
              _v$16 = copyColor() || isSelected() ? colors.onPrimary : colors.text,
              _v$17 = isSelected() ? colors.primary : colors.muted;
            _v$14 !== _p$.e && (_p$.e = _$setProp(_el$17, "backgroundColor", _v$14, _p$.e));
            _v$15 !== _p$.t && (_p$.t = _$setProp(_el$18, "attributes", _v$15, _p$.t));
            _v$16 !== _p$.a && (_p$.a = _$setProp(_el$18, "fg", _v$16, _p$.a));
            _v$17 !== _p$.o && (_p$.o = _$setProp(_el$19, "fg", _v$17, _p$.o));
            return _p$;
          }, {
            e: undefined,
            t: undefined,
            a: undefined,
            o: undefined
          });
          return _el$16;
        })();
      }
    }));
    _$insertNode(_el$1, _el$10);
    _$setProp(_el$1, "flexGrow", 1);
    _$setProp(_el$1, "flexBasis", 0);
    _$setProp(_el$1, "minHeight", 3);
    _$setProp(_el$1, "border", true);
    _$setProp(_el$1, "borderStyle", "rounded");
    _$setProp(_el$1, "title", " Stack trace ");
    _$setProp(_el$1, "bottomTitle", " ↑↓ scroll ");
    _$setProp(_el$1, "bottomTitleAlignment", "right");
    _$setProp(_el$1, "paddingLeft", 1);
    _$setProp(_el$1, "paddingRight", 1);
    _$insertNode(_el$10, _el$11);
    _$use(element => scroll = element, _el$10);
    _$setProp(_el$10, "flexGrow", 1);
    _$insert(_el$11, stack);
    _$insert(_el$2, _$createComponent(Show, {
      get when() {
        return showFooter();
      },
      get children() {
        var _el$12 = _$createElement("box"),
          _el$13 = _$createElement("text"),
          _el$14 = _$createElement("text"),
          _el$15 = _$createTextNode(`CatHorizon `);
        _$insertNode(_el$12, _el$13);
        _$insertNode(_el$12, _el$14);
        _$setProp(_el$12, "flexDirection", "column");
        _$setProp(_el$12, "alignItems", "center");
        _$setProp(_el$12, "flexShrink", 0);
        _$insert(_el$13, (() => {
          var _c$ = _$memo(() => copyState() === "copied");
          return () => _c$() ? "Report copied — paste it into a new GitHub issue." : copyState() === "failed" ? "Clipboard write failed. Try again or report the crash manually." : "Copy the report and open a GitHub issue to help us fix this.";
        })());
        _$insertNode(_el$14, _el$15);
        _$insert(_el$14, () => app.version, null);
        _$effect(_p$ => {
          var _v$ = colors.muted,
            _v$2 = colors.muted;
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$13, "fg", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$14, "fg", _v$2, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$12;
      }
    }), null);
    _$effect(_p$ => {
      var _v$3 = term().width,
        _v$4 = term().height,
        _v$5 = colors.bg,
        _v$6 = contentWidth(),
        _v$7 = TextAttributes.BOLD,
        _v$8 = colors.text,
        _v$9 = colors.error,
        _v$0 = colors.error,
        _v$1 = colors.text,
        _v$10 = colors.borderSubtle,
        _v$11 = colors.muted,
        _v$12 = getScrollAcceleration(),
        _v$13 = colors.muted;
      _v$3 !== _p$.e && (_p$.e = _$setProp(_el$, "width", _v$3, _p$.e));
      _v$4 !== _p$.t && (_p$.t = _$setProp(_el$, "height", _v$4, _p$.t));
      _v$5 !== _p$.a && (_p$.a = _$setProp(_el$, "backgroundColor", _v$5, _p$.a));
      _v$6 !== _p$.o && (_p$.o = _$setProp(_el$2, "width", _v$6, _p$.o));
      _v$7 !== _p$.i && (_p$.i = _$setProp(_el$4, "attributes", _v$7, _p$.i));
      _v$8 !== _p$.n && (_p$.n = _$setProp(_el$4, "fg", _v$8, _p$.n));
      _v$9 !== _p$.s && (_p$.s = _$setProp(_el$8, "borderColor", _v$9, _p$.s));
      _v$0 !== _p$.h && (_p$.h = _$setProp(_el$8, "titleColor", _v$0, _p$.h));
      _v$1 !== _p$.r && (_p$.r = _$setProp(_el$9, "fg", _v$1, _p$.r));
      _v$10 !== _p$.d && (_p$.d = _$setProp(_el$1, "borderColor", _v$10, _p$.d));
      _v$11 !== _p$.l && (_p$.l = _$setProp(_el$1, "titleColor", _v$11, _p$.l));
      _v$12 !== _p$.u && (_p$.u = _$setProp(_el$10, "scrollAcceleration", _v$12, _p$.u));
      _v$13 !== _p$.c && (_p$.c = _$setProp(_el$11, "fg", _v$13, _p$.c));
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
      d: undefined,
      l: undefined,
      u: undefined,
      c: undefined
    });
    return _el$;
  })();
}
function buildIssueURL(message, stack, version) {
  // LarpCode has no bug-report issue template, so prefill the standard title and
  // body fields that GitHub's new-issue form accepts from the query string.
  const url = new URL("https://github.com/Tazmyan/LarpCode/issues/new");
  url.searchParams.set("title", `TUI crash: ${message}`);

  // Budget the stack against the fully URL-encoded length (not the raw length) so
  // the final link stays under GitHub's practical limit; flag truncation so a
  // clipped trace is obvious. searchParams.set handles encoding without throwing,
  // so measuring url.toString() is both correct and safe on any input.
  const MAX_URL_LENGTH = 6000;
  const marker = "\n… (truncated)";
  const head = `The LarpCode TUI crashed with an unexpected error.\n\n**Version:** ${version}\n**OS:** ${describeOS()}\n**Terminal:** ${describeTerminal()}\n\n**Error:** ${message}\n\n**Stack trace:**\n`;
  const setBody = body => url.searchParams.set("body", head + "```\n" + body + "\n```");
  setBody(stack);
  if (url.toString().length <= MAX_URL_LENGTH) return url;

  // Largest raw stack prefix whose encoded URL (with the marker) still fits.
  let lo = 0;
  let hi = stack.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    setBody(stack.slice(0, mid) + marker);
    if (url.toString().length <= MAX_URL_LENGTH) lo = mid;else hi = mid - 1;
  }
  setBody(stack.slice(0, lo) + marker);
  return url;
}
