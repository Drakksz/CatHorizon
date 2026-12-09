import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import { useTheme } from "../context/theme";
import { useConfig } from "../config";
import "./spinner-renderable";
import { SPINNER_FRAMES } from "./spinner-frames";
import { ShimmerText } from "./shimmer-text";
export { SPINNER_FRAMES } from "./spinner-frames";
export function Spinner(props) {
  const theme = useTheme();
  const config = useConfig().data;
  const color = () => props.color ?? theme.text.muted;
  const [frame, setFrame] = createSignal(0);
  createEffect(() => {
    if (!(config.animations ?? true) || !props.shimmer) return;
    const timer = setInterval(() => setFrame(value => (value + 1) % SPINNER_FRAMES.length), 80);
    onCleanup(() => clearInterval(timer));
  });
  // A bare spinner beside a long sibling shrinks to a fractional width that rounds to 0, so the
  // glyph paints on top of the row gap. Only a labeled spinner may shrink (to wrap its text).
  return _$createComponent(Show, {
    get when() {
      return config.animations ?? true;
    },
    get fallback() {
      return (() => {
        var _el$ = _$createElement("text");
        _$insert(_el$, (() => {
          var _c$ = _$memo(() => !!props.children);
          return () => _c$() ? ["\u22EF ", _$memo(() => props.children)] : "⋯";
        })());
        _$effect(_$p => _$setProp(_el$, "fg", color(), _$p));
        return _el$;
      })();
    },
    get children() {
      return _$createComponent(Show, {
        get when() {
          return props.shimmer;
        },
        get fallback() {
          return (() => {
            var _el$2 = _$createElement("box"),
              _el$3 = _$createElement("box"),
              _el$4 = _$createElement("spinner");
            _$insertNode(_el$2, _el$3);
            _$setProp(_el$2, "flexDirection", "row");
            _$setProp(_el$2, "gap", 1);
            _$insertNode(_el$3, _el$4);
            _$setProp(_el$3, "flexShrink", 0);
            _$setProp(_el$4, "frames", SPINNER_FRAMES);
            _$setProp(_el$4, "interval", 80);
            _$insert(_el$2, _$createComponent(Show, {
              get when() {
                return props.children;
              },
              get children() {
                var _el$5 = _$createElement("text");
                _$insert(_el$5, () => props.children);
                _$effect(_$p => _$setProp(_el$5, "fg", color(), _$p));
                return _el$5;
              }
            }), null);
            _$effect(_p$ => {
              var _v$ = props.children ? 1 : 0,
                _v$2 = color();
              _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "flexShrink", _v$, _p$.e));
              _v$2 !== _p$.t && (_p$.t = _$setProp(_el$4, "color", _v$2, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$2;
          })();
        },
        children: shimmer => _$createComponent(ShimmerText, {
          get fg() {
            return color();
          },
          get shimmer() {
            return shimmer();
          },
          get children() {
            return [_$memo(() => SPINNER_FRAMES[frame()]), " ", _$memo(() => props.children)];
          }
        })
      });
    }
  });
}