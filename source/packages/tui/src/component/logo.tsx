import { createComponent as _$createComponent } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { TextAttributes } from "@opentui/core";
import { For } from "solid-js";
import { useTerminalDimensions } from "@opentui/solid";
import { useTheme } from "../context/theme";
import { tint } from "../theme/color";
import { go, logo } from "../logo";

/**
 * Narrowest terminal that can seat `logo.wide` without wrapping.
 *
 * The art is 90 columns; a wrapped wordmark is worse than a small one, and the
 * terminal itself can sit in a pane far narrower than the display, so the
 * decision has to come from the measured width rather than the window size.
 */
const WIDE_MIN_WIDTH = 90;
export function Logo() {
  const theme = useTheme();
  const dimensions = useTerminalDimensions();
  const renderLine = (line, fg, bold) => {
    const shadow = tint(theme.background.base, fg, 0.25);
    const attrs = bold ? TextAttributes.BOLD : undefined;
    return Array.from(line).map(char => {
      if (char === "_") {
        return (() => {
          var _el$ = _$createElement("text");
          _$insertNode(_el$, _$createTextNode(` `));
          _$setProp(_el$, "fg", fg);
          _$setProp(_el$, "bg", shadow);
          _$setProp(_el$, "attributes", attrs);
          _$setProp(_el$, "selectable", false);
          return _el$;
        })();
      }
      if (char === "^") {
        return (() => {
          var _el$3 = _$createElement("text");
          _$insertNode(_el$3, _$createTextNode(`▀`));
          _$setProp(_el$3, "fg", fg);
          _$setProp(_el$3, "bg", shadow);
          _$setProp(_el$3, "attributes", attrs);
          _$setProp(_el$3, "selectable", false);
          return _el$3;
        })();
      }
      if (char === "~") {
        return (() => {
          var _el$5 = _$createElement("text");
          _$insertNode(_el$5, _$createTextNode(`▀`));
          _$setProp(_el$5, "fg", shadow);
          _$setProp(_el$5, "attributes", attrs);
          _$setProp(_el$5, "selectable", false);
          return _el$5;
        })();
      }
      if (char === ",") {
        return (() => {
          var _el$7 = _$createElement("text");
          _$insertNode(_el$7, _$createTextNode(`▄`));
          _$setProp(_el$7, "fg", shadow);
          _$setProp(_el$7, "attributes", attrs);
          _$setProp(_el$7, "selectable", false);
          return _el$7;
        })();
      }
      return (() => {
        var _el$9 = _$createElement("text");
        _$setProp(_el$9, "fg", fg);
        _$setProp(_el$9, "attributes", attrs);
        _$setProp(_el$9, "selectable", false);
        _$insert(_el$9, char);
        return _el$9;
      })();
    });
  };
  return (() => {
    var _el$0 = _$createElement("box");
    _$insert(_el$0, (() => {
      var _c$ = _$memo(() => dimensions().height < 12);
      return () => _c$() ? null : _$memo(() => dimensions().width >= WIDE_MIN_WIDTH)() ? _$createComponent(For, {
        get each() {
          return logo.wide;
        },
        children: line => (() => {
          var _el$1 = _$createElement("box");
          _$setProp(_el$1, "flexDirection", "row");
          _$insert(_el$1, () => renderLine(line, theme.text.base, true));
          return _el$1;
        })()
      }) : _$memo(() => dimensions().width < 22)() ? _$createComponent(For, {
        get each() {
          return go.right.slice(1);
        },
        children: line => (() => {
          var _el$10 = _$createElement("box");
          _$setProp(_el$10, "flexDirection", "row");
          _$insert(_el$10, () => renderLine(line, theme.text.base, true));
          return _el$10;
        })()
      }) : _$createComponent(For, {
        get each() {
          return logo.left;
        },
        children: (line, index) => (() => {
          var _el$11 = _$createElement("box"),
            _el$12 = _$createElement("box"),
            _el$13 = _$createElement("box");
          _$insertNode(_el$11, _el$12);
          _$insertNode(_el$11, _el$13);
          _$setProp(_el$11, "flexDirection", "row");
          _$setProp(_el$11, "gap", 1);
          _$setProp(_el$12, "flexDirection", "row");
          _$insert(_el$12, () => renderLine(line, theme.text.muted, false));
          _$setProp(_el$13, "flexDirection", "row");
          _$insert(_el$13, () => renderLine(logo.right[index()], theme.text.base, true));
          return _el$11;
        })()
      });
    })());
    return _el$0;
  })();
}