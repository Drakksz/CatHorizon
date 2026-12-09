import { memo as _$memo } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { parseColor, RGBA } from "@opentui/core";
import { useRenderer } from "@opentui/solid";
import { createEffect, createMemo, createSignal, onCleanup, Show } from "solid-js";
import { oneCellFrame } from "../ui/one-cell-motion";
import "./spinner-renderable";
export function OneCellSpinner(props) {
  const renderer = useRenderer();
  const [elapsed, setElapsed] = createSignal(0);
  const sequenced = () => !!props.animation.intro || !!props.animation.once || !!props.animation.pace;
  const frame = createMemo(() => oneCellFrame(props.animation, elapsed()));
  const complete = createMemo(() => frame().complete);
  const base = createMemo(() => parseColor(props.color));
  const color = createMemo(() => {
    if (props.glow === false) return base();
    if (sequenced()) {
      const color = RGBA.clone(base());
      color.a *= frame().level;
      return color;
    }
    const palette = props.animation.levels?.map(level => {
      const color = RGBA.clone(base());
      color.a *= level;
      return color;
    });
    return palette ? frame => palette[frame] : base();
  });
  createEffect(() => {
    props.animation;
    props.animations;
    setElapsed(props.age ?? 0);
  });
  createEffect(() => {
    if (!sequenced() || props.animations === false || props.paused || complete()) return;
    let previous = performance.now();
    // Leave idle gaps: mini awaits renderer.idle() to flush and admit prompts.
    const timer = setInterval(() => {
      const now = performance.now();
      setElapsed(value => value + (now - previous) * (props.speed ?? 1));
      previous = now;
    }, Math.max(1000 / 60, Math.min(40, props.animation.interval / (props.speed ?? 1) / (props.animation.pace?.initial ?? 1))));
    onCleanup(() => {
      clearInterval(timer);
      renderer.requestRender();
    });
  });
  return (() => {
    var _el$ = _$createElement("box");
    _$setProp(_el$, "width", 1);
    _$setProp(_el$, "height", 1);
    _$setProp(_el$, "flexShrink", 0);
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return props.animations !== false;
      },
      get fallback() {
        return (() => {
          var _el$3 = _$createElement("text");
          _$insert(_el$3, () => props.still ?? "\u25aa");
          _$effect(_$p => _$setProp(_el$3, "fg", base(), _$p));
          return _el$3;
        })();
      },
      get children() {
        var _el$2 = _$createElement("spinner");
        _$effect(_p$ => {
          var _v$ = sequenced() ? [frame().glyph] : props.animation.frames,
            _v$2 = props.animation.interval / (props.speed ?? 1),
            _v$3 = !props.paused && !sequenced(),
            _v$4 = color();
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "frames", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "interval", _v$2, _p$.t));
          _v$3 !== _p$.a && (_p$.a = _$setProp(_el$2, "autoplay", _v$3, _p$.a));
          _v$4 !== _p$.o && (_p$.o = _$setProp(_el$2, "color", _v$4, _p$.o));
          return _p$;
        }, {
          e: undefined,
          t: undefined,
          a: undefined,
          o: undefined
        });
        return _el$2;
      }
    }));
    return _el$;
  })();
}