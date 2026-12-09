import { use as _$use } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { CliRenderer, RGBA, RootTextNodeRenderable, TextNodeRenderable } from "@opentui/core";
import { extend } from "@opentui/solid";
import { createEffect, onCleanup } from "solid-js";
import { smootherstep } from "./tab-pulse";
import { stringWidth } from "../util/string-width";
import { webSearchProviderName } from "../util/tool-display";
const FADE = 80;
const RESIZE = 60;
const DURATION = FADE * 2 + RESIZE;

/** An inline span: keep native wrapping, selection, and the surrounding tool's styles. */
export class RetryProviderRenderable extends TextNodeRenderable {
  painted = false;
  disposed = false;
  fresh = false;
  source = "";
  target = "";
  displayed = "";
  opacity = 1;
  fromOpacity = 1;
  constructor(ctx, options) {
    super(options);
    if (!(ctx instanceof CliRenderer)) throw new Error("RetryProvider requires a renderer frame clock");
    this.ctx = ctx;
    this.enabledValue = options.enabled ?? true;
    if (options.value) this.value = options.value;
  }
  markPainted = () => {
    if (!this.onScreen()) return;
    this.painted = true;
    this.ctx.off("frame", this.markPainted);
  };
  onScreen() {
    let node = this;
    while (node && !(node instanceof RootTextNodeRenderable)) {
      if (!node.visible) return false;
      node = node.parent;
    }
    if (!node) return false;
    const text = node.textParent;
    if (text.width <= 0 || text.height <= 0 || text.screenX < 0 || text.screenY < 0 || text.screenX + text.width > this.ctx.width || text.screenY + text.height > this.ctx.height) return false;
    // Be conservative with clipped rows: do not start a transition as history enters the viewport.
    for (let parent = text; parent; parent = parent.parent) {
      if (!parent.visible) return false;
      if (parent.overflow === "visible") continue;
      if (text.screenX < parent.screenX || text.screenY < parent.screenY || text.screenX + text.width > parent.screenX + parent.width || text.screenY + text.height > parent.screenY + parent.height) return false;
    }
    return true;
  }
  set value(value) {
    if (this.disposed) return;
    const previous = this.current;
    this.current = value;
    if (!value.running) this.ctx.off("frame", this.markPainted);
    if (previous?.id === value.id && previous.provider === value.provider) return;
    this.target = webSearchProviderName(value.provider);
    const retry = this.enabledValue && this.painted && previous?.id === value.id && previous.running && value.running && this.onScreen();
    if (!retry) {
      this.finish();
      this.painted = false;
      this.ctx.off("frame", this.markPainted);
      if (value.running) this.ctx.on("frame", this.markPainted);
      return;
    }
    // During fade-out, replace the destination without restarting or queuing transitions.
    if (this.elapsed !== undefined && this.elapsed < FADE) return;
    this.source = this.displayed;
    this.fromOpacity = this.opacity;
    const start = this.elapsed === undefined;
    this.elapsed = 0;
    this.fresh = true;
    if (start) {
      this.ctx.setFrameCallback(this.tick);
      this.ctx.requestLive();
    }
  }
  set enabled(value) {
    if (value === this.enabledValue) return;
    this.enabledValue = value;
    if (!value) this.finish();
  }
  tick = async delta => {
    if (this.elapsed === undefined) return;
    if (!this.onScreen()) {
      this.finish();
      this.painted = false;
      if (this.current?.running) this.ctx.on("frame", this.markPainted);
      return;
    }
    // Ignore time the renderer spent idle before this transition started.
    this.elapsed += this.fresh ? 0 : delta;
    this.fresh = false;
    if (this.elapsed >= DURATION) return this.finish();
    if (this.elapsed < FADE) {
      return this.show(this.source, this.fromOpacity * (1 - smootherstep(this.elapsed / FADE)));
    }
    if (this.elapsed < FADE + RESIZE) {
      // Move the query only while the name is invisible; never reveal partial provider glyphs.
      const from = stringWidth(this.source);
      const to = stringWidth(this.target);
      return this.show(" ".repeat(Math.round(from + (to - from) * smootherstep((this.elapsed - FADE) / RESIZE))), 0);
    }
    this.show(this.target, smootherstep((this.elapsed - FADE - RESIZE) / FADE));
  };
  show(text, opacity) {
    if (text === this.displayed && opacity === this.opacity) return;
    this.displayed = text;
    this.opacity = opacity;
    this.children = [text];
  }
  stop() {
    if (this.elapsed !== undefined) {
      this.ctx.removeFrameCallback(this.tick);
      this.ctx.dropLive();
    }
    this.elapsed = undefined;
  }
  finish() {
    this.stop();
    this.show(this.target, 1);
  }
  mergeStyles(parentStyle) {
    const style = super.mergeStyles(parentStyle);
    if (this.opacity === 1) return style;
    const fg = RGBA.clone(style.fg ?? RGBA.defaultForeground());
    fg.a *= this.opacity;
    return {
      ...style,
      fg
    };
  }
  destroy() {
    if (this.disposed) return;
    this.disposed = true;
    this.ctx.off("frame", this.markPainted);
    this.stop();
    super.destroy();
  }
  destroyRecursively() {
    this.destroy();
  }
}
extend({
  retry_provider: RetryProviderRenderable
});
export function RetryProvider(props) {
  // Solid's text-node reconciler only applies inline styles; control the custom span through its ref.
  return (() => {
    var _el$ = _$createElement("retry_provider");
    _$use(node => {
      onCleanup(() => node.destroy());
      createEffect(() => {
        node.enabled = props.enabled;
        node.value = props.value;
      });
    }, _el$);
    return _el$;
  })();
}