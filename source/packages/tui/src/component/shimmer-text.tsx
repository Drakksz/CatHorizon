import { spread as _$spread } from "@opentui/solid";
import { mergeProps as _$mergeProps } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { RGBA } from "@opentui/core";
import { extend } from "@opentui/solid";
import { splitProps } from "solid-js";
import { MaskedTextRenderable } from "./masked-text";
import { coast, intensityAt } from "./tab-pulse";
const DURATION = 1200;
class ShimmerTextRenderable extends MaskedTextRenderable {
  _shimmer = RGBA.defaultForeground();
  elapsed = 0;
  constructor(ctx, options) {
    super(ctx, options);
    this.matrix[3] = this._shimmer.r;
    this.matrix[7] = this._shimmer.g;
    this.matrix[11] = this._shimmer.b;
    this.matrix[15] = 1;
    if (options.shimmer) this.shimmer = options.shimmer;
    this.live = true;
  }
  set shimmer(value) {
    if (value.equals(this._shimmer)) return;
    this._shimmer = value;
    this.matrix[3] = value.r;
    this.matrix[7] = value.g;
    this.matrix[11] = value.b;
    this.requestRender();
  }
  renderSelf(buffer, deltaTime = 0) {
    if (!this.visible || this.isDestroyed || !Number.isFinite(this.width) || this.width <= 0 || this.height <= 0) return;
    this.elapsed = (this.elapsed + deltaTime) % DURATION;
    this.renderMasked(buffer, 0, end => {
      const front = -4 + coast(this.elapsed / DURATION) * (end + 22);
      return column => intensityAt(column, front, 4, 18);
    });
  }
}
extend({
  shimmer_text: ShimmerTextRenderable
});
export function ShimmerText(props) {
  const [local, text] = splitProps(props, ["shimmer"]);
  return (() => {
    var _el$ = _$createElement("shimmer_text");
    _$spread(_el$, _$mergeProps(text, {
      get shimmer() {
        return local.shimmer;
      }
    }), false);
    return _el$;
  })();
}