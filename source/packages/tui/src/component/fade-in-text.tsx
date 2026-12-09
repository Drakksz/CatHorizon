import { spread as _$spread } from "@opentui/solid";
import { mergeProps as _$mergeProps } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { RGBA } from "@opentui/core";
import { extend } from "@opentui/solid";
import { splitProps } from "solid-js";
import { useConfig } from "../config";
import { MaskedTextRenderable } from "./masked-text";
import { clamp, coast, smootherstep } from "./tab-pulse";
const DURATION = 200;
const FEATHER = 8;
class FadeInTextRenderable extends MaskedTextRenderable {
  _backdrop = RGBA.defaultBackground();
  _enabled = true;
  _sweepOffset = 0;
  elapsed = 0;
  constructor(ctx, options) {
    super(ctx, options);
    this.matrix[15] = 1;
    this.updateBackdrop();
    if (options.backdrop) this.backdrop = options.backdrop;
    if (options.enabled === false) this.enabled = false;
    this.live = this._enabled;
  }
  set backdrop(value) {
    if (value.equals(this._backdrop)) return;
    this._backdrop = value;
    this.updateBackdrop();
    this.requestRender();
  }
  set enabled(value) {
    if (value === this._enabled) return;
    this._enabled = value;
    this.live = value && this.elapsed < DURATION;
    this.requestRender();
  }
  set sweepOffset(value) {
    this._sweepOffset = value ?? 0;
    this.requestRender();
  }
  set sweepWidth(value) {
    this._sweepWidth = value;
    this.requestRender();
  }
  updateBackdrop() {
    this.matrix[3] = this._backdrop.r;
    this.matrix[7] = this._backdrop.g;
    this.matrix[11] = this._backdrop.b;
  }
  renderSelf(buffer, deltaTime = 0) {
    if (!this._enabled || this.elapsed >= DURATION) return super.renderSelf(buffer);
    if (!this.visible || this.isDestroyed || !Number.isFinite(this.width) || this.width <= 0 || this.height <= 0) return;
    this.elapsed = Math.min(DURATION, this.elapsed + deltaTime);
    this.renderMasked(buffer, 1, end => {
      const progress = this.elapsed / DURATION;
      const front = -FEATHER + coast(progress) * ((this._sweepWidth ?? end) + FEATHER * 2);
      return column => 1 - smootherstep(clamp((front - (this._sweepOffset + column)) / FEATHER));
    });
    if (this.elapsed >= DURATION) this.live = false;
  }
}
extend({
  fade_in_text: FadeInTextRenderable
});
export function FadeInText(props) {
  const config = useConfig().data;
  const [local, text] = splitProps(props, ["animate", "backdrop", "sweepOffset", "sweepWidth"]);
  return (() => {
    var _el$ = _$createElement("fade_in_text");
    _$spread(_el$, _$mergeProps(text, {
      get backdrop() {
        return local.backdrop;
      },
      get enabled() {
        return _$memo(() => !!(local.animate ?? true))() && (config.animations ?? true);
      },
      get sweepOffset() {
        return local.sweepOffset;
      },
      get sweepWidth() {
        return local.sweepWidth;
      }
    }), false);
    return _el$;
  })();
}