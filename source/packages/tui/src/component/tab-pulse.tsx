import { effect as _$effect } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Renderable, RGBA } from "@opentui/core";
import { extend } from "@opentui/solid";
export const clamp = value => Math.max(0, Math.min(1, value));
export const smootherstep = value => value * value * value * (value * (value * 6 - 15) + 10);
const RUN_DURATION = 2_800;
const RUN_ATTACK = 450;
const RUN_HEAD = 4;
const RUN_TAIL = 18;
const RUN_FADE_OUT = 500;
const COMPLETION_DURATION = 1_200;
const COMPLETION_ATTACK = 0.12;
const COMPLETION_OPACITY = 0.18;
const EDGE_FLASH_DURATION = 800;
const EDGE_FLASH_ATTACK = 0.1;
const EDGE_FLASH_OPACITY = 0.1;
const PROMPT_FLASH_SCALE = 2;
const GLOW_IGNITION_DURATION = 600;
const GLOW_IGNITION_PEAK = 1.5;
const GLOW_IGNITION_ATTACK = 0.3;
const GLOW_FADE_OUT = 200;
const GLOW_RELEASE_DURATION = 900;
const GLOW_RELEASE_ATTACK = 0.12;
const GLOW_RELEASE_PEAK = 1.25;
const GLOW_TAIL = 12;
const GLOW_OPACITY = 0.16;
const DEFAULT_FOREGROUND = RGBA.defaultForeground();
// The sweep front crosses a 32-cell tab at up to about 24 cells per second, so 20 fps steps it about a cell at a time.
const PULSE_FPS = 20;
export const intensityAt = (index, front, head, tail) => {
  const distance = front - index;
  return distance < 0 ? smootherstep(clamp(1 + distance / head)) : smootherstep(clamp(1 - distance / tail));
};
export const coast = value => {
  const ramp = 0.2;
  if (value < ramp) return value * value / (2 * ramp * (1 - ramp));
  if (value > 1 - ramp) return 1 - (1 - value) * (1 - value) / (2 * ramp * (1 - ramp));
  return (value - ramp / 2) / (1 - ramp);
};
const fadeOut = progress => 1 - smootherstep(progress);
/** Rise to peak over the attack fraction, then settle to rest over the remainder. */
const attackDecay = (progress, attack, peak, rest) => progress < attack ? peak * smootherstep(clamp(progress / attack)) : peak - (peak - rest) * smootherstep(clamp((progress - attack) / (1 - attack)));
export const completionPulseOpacity = progress => attackDecay(progress, COMPLETION_ATTACK, 1, 0);
export const glowIgnitionLevel = progress => attackDecay(progress, GLOW_IGNITION_ATTACK, GLOW_IGNITION_PEAK, 1);
const glowIntensityAt = (index, tail) => smootherstep(clamp(1 - Math.max(0, index - 1) / tail));
export const tabFlashIntensity = (index, tail) => glowIntensityAt(index, tail);
export const unreadGlowIntensity = (index, width, maximumTail = GLOW_TAIL) => {
  const tail = Math.min(maximumTail, Math.max(1, width - 2));
  return glowIntensityAt(index, tail);
};
/** How far a resolving glow has diffused: the resting tail spreads across the full width as it thins away. */
const glowReleaseSpread = (progress, tail, width) => tail + smootherstep(progress) * width;
// The resting glow drains away over this leading fraction of the release, i.e. the old 200ms fade.
const GLOW_RELEASE_DRAIN_FRACTION = GLOW_FADE_OUT / GLOW_RELEASE_DURATION;
const glowReleaseDrain = progress => fadeOut(clamp(progress / GLOW_RELEASE_DRAIN_FRACTION));
/** The diffusing glow swells gently above its resting level, then decays to nothing. */
const glowReleaseSwell = progress => attackDecay(progress, GLOW_RELEASE_ATTACK, GLOW_RELEASE_PEAK, 0);
export function blendTabPulseColor(output, background, glowColor, runningColor, flashColor, completionColor, glow, running, flash, completion) {
  if (glow === 0) {
    output.r = background.r;
    output.g = background.g;
    output.b = background.b;
  } else {
    output.r = background.r + (glowColor.r - background.r) * glow;
    output.g = background.g + (glowColor.g - background.g) * glow;
    output.b = background.b + (glowColor.b - background.b) * glow;
  }
  if (running !== 0) {
    output.r += (runningColor.r - output.r) * running;
    output.g += (runningColor.g - output.g) * running;
    output.b += (runningColor.b - output.b) * running;
  }
  if (flash !== 0) {
    output.r += (flashColor.r - output.r) * flash;
    output.g += (flashColor.g - output.g) * flash;
    output.b += (flashColor.b - output.b) * flash;
  }
  if (completion !== 0) {
    output.r += (completionColor.r - output.r) * completion;
    output.g += (completionColor.g - output.g) * completion;
    output.b += (completionColor.b - output.b) * completion;
  }
}

/** A one-shot animation clock: level() follows shape over duration, scaled by the value passed to start. */
class Envelope {
  scale = 1;
  constructor(duration, shape) {
    this.duration = duration;
    this.shape = shape;
  }
  start(scale = 1) {
    if (this.clock !== undefined) return;
    this.clock = 0;
    this.scale = scale;
  }
  restart(scale = 1) {
    this.clock = 0;
    this.scale = scale;
  }
  stop() {
    this.clock = undefined;
  }
  advance(delta) {
    if (this.clock === undefined) return;
    this.clock += delta;
    if (this.clock >= this.duration) this.clock = undefined;
  }
  get active() {
    return this.clock !== undefined;
  }
  level() {
    return this.clock === undefined ? 0 : this.scale * this.shape(this.clock / this.duration);
  }
}
/**
 * A gated animation stage, in the synthesizer sense: trigger runs the attack shape and holds
 * sustain at 1; release fades out from whatever level the stage had at note-off. Sustain is
 * motionless, so only the attack and release phases count as animating.
 */
class GatedEnvelope {
  phaseClock = 0;
  // Level captured at note-off; only meaningful while releasing.
  releaseScale = 1;
  constructor(attackStage, releaseStage, initial = "idle") {
    this.attackStage = attackStage;
    this.releaseStage = releaseStage;
    this.phase = initial;
  }

  /** Note-on: run the attack from silence and hold sustain. */
  trigger() {
    this.phase = "attack";
    this.phaseClock = 0;
  }

  /** Note-off: fade out from the current level. */
  release() {
    if (this.phase === "idle") return;
    this.releaseScale = this.level;
    this.phase = "release";
    this.phaseClock = 0;
  }

  /** Halt mid-motion without a fade, e.g. when animations are disabled. */
  settle(phase) {
    this.phase = phase;
    this.phaseClock = 0;
  }
  advance(delta) {
    if (this.phase === "idle" || this.phase === "sustain") return;
    this.phaseClock += delta;
    const duration = this.phase === "attack" ? this.attackStage.duration : this.releaseStage.duration;
    if (this.phaseClock < duration) return;
    this.phase = this.phase === "attack" ? "sustain" : "idle";
    this.phaseClock = 0;
  }
  get level() {
    if (this.phase === "idle") return 0;
    if (this.phase === "sustain") return 1;
    if (this.phase === "attack") return this.attackStage.shape(this.phaseClock / this.attackStage.duration);
    return this.releaseScale * this.releaseStage.shape(this.phaseClock / this.releaseStage.duration);
  }
  get animating() {
    return this.phase === "attack" || this.phase === "release";
  }
  get idle() {
    return this.phase === "idle";
  }
  get releaseProgress() {
    return this.phase === "release" ? this.phaseClock / this.releaseStage.duration : undefined;
  }
  get noteOffLevel() {
    return this.releaseScale;
  }
}
class PulseState {
  completionPending = false;
  sweepClock = 0;
  // Two gated voices: the running sweep and the unread glow. One-shots handle flash and completion.
  runEnvelope = new GatedEnvelope({
    duration: RUN_ATTACK,
    shape: smootherstep
  }, {
    duration: RUN_FADE_OUT,
    shape: fadeOut
  });
  completionPulse = new Envelope(COMPLETION_DURATION, completionPulseOpacity);
  edgeFlash = new Envelope(EDGE_FLASH_DURATION, progress => attackDecay(progress, EDGE_FLASH_ATTACK, 1, 0));
  constructor(options) {
    this.enabled = options.enabled;
    this.active = options.active;
    this.promptPulse = options.promptPulse;
    this.complete = options.complete;
    this.glow = options.glow;
    // A glow that exists at mount holds sustain without an ignition flash, even when animations are off.
    this.glowEnvelope = new GatedEnvelope({
      duration: GLOW_IGNITION_DURATION,
      shape: glowIgnitionLevel
    }, {
      duration: GLOW_RELEASE_DURATION,
      shape: glowReleaseDrain
    }, options.glow ? "sustain" : "idle");
    if (this.enabled && this.active) this.runEnvelope.trigger();
  }
  get live() {
    return this.enabled && (this.active || this.runEnvelope.animating || this.glowEnvelope.animating || this.completionPulse.active || this.edgeFlash.active);
  }
  get running() {
    return this.runEnvelope.level;
  }
  get completion() {
    return this.completionPulse.level() * COMPLETION_OPACITY;
  }
  get flash() {
    return this.edgeFlash.level() * EDGE_FLASH_OPACITY;
  }

  /** The resting glow's amplitude: ignition attack, sustain, or the draining note-off residue. */
  get glowLevel() {
    return this.glowEnvelope.level;
  }
  get glowReleaseProgress() {
    return this.glowEnvelope.releaseProgress;
  }

  /** The diffusing swell's amplitude; it rides above the glow it released from, never below its resting level. */
  get glowReleaseSwell() {
    const progress = this.glowEnvelope.releaseProgress;
    if (progress === undefined) return 0;
    return glowReleaseSwell(progress) * Math.max(1, this.glowEnvelope.noteOffLevel);
  }
  setEnabled(value) {
    if (value === this.enabled) return false;
    this.enabled = value;
    if (!value) {
      this.runEnvelope.settle("idle");
      this.glowEnvelope.settle(this.glow ? "sustain" : "idle");
      this.completionPulse.stop();
      this.edgeFlash.stop();
      this.completionPending = false;
    } else if (this.active) {
      // Re-enable resumes the sweep from its prior position, so no sweep clock reset here.
      this.runEnvelope.trigger();
    }
    return true;
  }
  setActive(value) {
    if (value === this.active) return false;
    this.active = value;
    if (!this.enabled) return true;
    if (value) {
      this.sweepClock = 0;
      this.runEnvelope.trigger();
      this.completionPulse.stop();
      this.completionPending = false;
    } else {
      this.runEnvelope.release();
      this.completionPending = true;
    }
    this.edgeFlash.start();
    return true;
  }
  setPromptPulse(value) {
    if (value === this.promptPulse) return false;
    this.promptPulse = value;
    if (this.enabled) this.edgeFlash.restart(PROMPT_FLASH_SCALE);
    return true;
  }
  setComplete(value) {
    if (value === this.complete) return false;
    this.complete = value;
    if (!value) {
      this.completionPulse.stop();
      this.completionPending = false;
    }
    if (value && this.completionPending) {
      this.completionPending = false;
      if (this.enabled) this.completionPulse.start();
    }
    return true;
  }
  setGlow(value) {
    if (value === this.glow) return false;
    this.glow = value;
    // Without animations the glow still holds statically; it just skips the ignition and release motion.
    if (!this.enabled) {
      this.glowEnvelope.settle(value ? "sustain" : "idle");
      return true;
    }
    if (value) this.glowEnvelope.trigger();else this.glowEnvelope.release();
    return true;
  }
  advance(deltaTime) {
    if (!this.live) return;
    // The sweep keeps coasting from note-on through the release fade.
    if (!this.runEnvelope.idle) this.sweepClock += deltaTime;
    this.runEnvelope.advance(deltaTime);
    this.glowEnvelope.advance(deltaTime);
    this.completionPulse.advance(deltaTime);
    this.edgeFlash.advance(deltaTime);
    if (!this.completionPending) return;
    if (this.complete) {
      this.completionPending = false;
      this.completionPulse.start();
      return;
    }
    if (this.runEnvelope.releaseProgress === undefined) this.completionPending = false;
  }

  // Scratch tuple reused across frames so the steady-state render allocates nothing.
  sweepFronts = [0, 0];
  fronts(width) {
    const cycles = this.sweepClock / RUN_DURATION;
    const progress = cycles % 1;
    const start = -RUN_HEAD;
    const end = width - 1 + RUN_TAIL;
    const secondProgress = cycles < 0.5 ? 0 : (cycles + 0.5) % 1;
    this.sweepFronts[0] = start + coast(progress) * (end - start);
    this.sweepFronts[1] = start + coast(secondProgress) * (end - start);
    return this.sweepFronts;
  }
}

// Not live: a live node holds the renderer at its full frame rate. The pulse ticks at PULSE_FPS on the renderer's shared
// animation clock while it animates and is drawn, on frames it shares with the other animations.
class TabPulseRenderable extends Renderable {
  renderColor = RGBA.fromInts(0, 0, 0);
  outerRenderColor = RGBA.fromInts(0, 0, 0);
  lastLevel = 0;
  constructor(ctx, options = {}) {
    const enabled = options.enabled ?? true;
    const active = options.active ?? false;
    const glow = options.glow ?? false;
    const edge = options.edge;
    const outerActive = options.outerActive ?? active;
    const outerGlow = options.outerGlow ?? glow;
    super(ctx, {
      ...options,
      height: 1
    });
    this._enabled = enabled;
    this.inner = new PulseState({
      enabled,
      active,
      promptPulse: options.promptPulse ?? 0,
      complete: options.complete ?? false,
      glow
    });
    this.outer = new PulseState({
      enabled: enabled && edge !== undefined,
      active: outerActive,
      promptPulse: options.outerPromptPulse ?? options.promptPulse ?? 0,
      complete: options.outerComplete ?? options.complete ?? false,
      glow: outerGlow
    });
    this._color = options.color ?? RGBA.defaultForeground();
    this._outerColor = options.outerColor ?? this._color;
    this._glowColor = options.glowColor ?? this._color;
    this._outerGlowColor = options.outerGlowColor ?? this._glowColor;
    this._glowTail = options.glowTail ?? GLOW_TAIL;
    this._outerGlowTail = options.outerGlowTail ?? this._glowTail;
    this._edge = edge;
    this._flashColor = options.flashColor ?? this._color;
    this._outerFlashColor = options.outerFlashColor ?? options.flashColor ?? this._outerColor;
    this._flashTail = options.flashTail;
    this._outerFlashTail = options.outerFlashTail ?? options.flashTail;
    this._completionColor = options.completionColor ?? this._color;
    this._outerCompletionColor = options.outerCompletionColor ?? options.completionColor ?? this._outerColor;
    this._backgroundColor = options.backgroundColor ?? RGBA.defaultBackground();
    this._onLevel = options.onLevel;
    this.changed();
  }
  set onLevel(value) {
    this._onLevel = value;
  }
  emitLevel(value) {
    if (!this._onLevel) return;
    const quantized = Math.round(value * 32) / 32;
    if (quantized === this.lastLevel) return;
    this.lastLevel = quantized;
    this._onLevel?.(quantized);
  }
  set enabled(value) {
    if (value === this._enabled) return;
    this._enabled = value;
    this.inner.setEnabled(value);
    this.outer.setEnabled(value && this._edge !== undefined);
    this.changed();
  }
  set active(value) {
    if (this.inner.setActive(value)) this.changed();
  }
  set outerActive(value) {
    if (this.outer.setActive(value)) this.changed();
  }
  set promptPulse(value) {
    if (this.inner.setPromptPulse(value)) this.changed();
  }
  set outerPromptPulse(value) {
    if (this.outer.setPromptPulse(value)) this.changed();
  }
  set complete(value) {
    if (this.inner.setComplete(value)) this.changed();
  }
  set outerComplete(value) {
    if (this.outer.setComplete(value)) this.changed();
  }
  set glow(value) {
    if (this.inner.setGlow(value)) this.changed();
  }
  set outerGlow(value) {
    if (this.outer.setGlow(value)) this.changed();
  }

  // The level and the clock follow every state change, outside the paint, so onLevel's color update needs no frame.
  changed() {
    const animating = this.inner.live || this.outer.live;
    this.animationFps = animating ? PULSE_FPS : undefined;
    this.emitLevel(this.level());
    this.requestRender();
  }
  level() {
    const running = this.inner.running;
    if (running === 0 || this.width <= 0) return 0;
    const fronts = this.inner.fronts(this.width);
    return Math.max(intensityAt(1, fronts[0], RUN_HEAD, RUN_TAIL), intensityAt(1, fronts[1], RUN_HEAD, RUN_TAIL)) * running;
  }
  set color(value) {
    if (value.equals(this._color)) return;
    this._color = value;
    this.requestRender();
  }
  set glowColor(value) {
    if (value.equals(this._glowColor)) return;
    this._glowColor = value;
    this.requestRender();
  }
  set outerColor(value) {
    if (value.equals(this._outerColor)) return;
    this._outerColor = value;
    this.requestRender();
  }
  set outerGlowColor(value) {
    if (value.equals(this._outerGlowColor)) return;
    this._outerGlowColor = value;
    this.requestRender();
  }
  set glowTail(value) {
    if (value === this._glowTail) return;
    this._glowTail = value;
    this.requestRender();
  }
  set outerGlowTail(value) {
    if (value === this._outerGlowTail) return;
    this._outerGlowTail = value;
    this.requestRender();
  }
  set edge(value) {
    if (value === this._edge) return;
    this._edge = value;
    this.outer.setEnabled(this._enabled && value !== undefined);
    this.changed();
  }
  set flashColor(value) {
    if (value.equals(this._flashColor)) return;
    this._flashColor = value;
    this.requestRender();
  }
  set outerFlashColor(value) {
    if (value.equals(this._outerFlashColor)) return;
    this._outerFlashColor = value;
    this.requestRender();
  }
  set flashTail(value) {
    if (value === this._flashTail) return;
    this._flashTail = value;
    this.requestRender();
  }
  set outerFlashTail(value) {
    if (value === this._outerFlashTail) return;
    this._outerFlashTail = value;
    this.requestRender();
  }
  set completionColor(value) {
    if (value.equals(this._completionColor)) return;
    this._completionColor = value;
    this.requestRender();
  }
  set outerCompletionColor(value) {
    if (value.equals(this._outerCompletionColor)) return;
    this._outerCompletionColor = value;
    this.requestRender();
  }
  set backgroundColor(value) {
    if (value.equals(this._backgroundColor)) return;
    this._backgroundColor = value;
    this.requestRender();
  }

  // deltaTime is the time since the previous tick, so a tick that runs early or late draws the sweep where it is.
  onAnimationTick(deltaTime) {
    this.inner.advance(deltaTime);
    this.outer.advance(deltaTime);
    this.changed();
  }
  renderSelf(buffer) {
    if (!this.visible || this.isDestroyed || this.width <= 0) return;
    const running = this.inner.running;
    const completion = this.inner.completion;
    const flash = this.inner.flash;
    const glowLevel = this.inner.glowLevel;
    const releaseProgress = this.inner.glowReleaseProgress;
    const outerRunning = this.outer.running;
    const outerCompletion = this.outer.completion;
    const outerFlash = this.outer.flash;
    const outerGlowLevel = this.outer.glowLevel;
    const outerReleaseProgress = this.outer.glowReleaseProgress;
    if (glowLevel === 0 && releaseProgress === undefined && running === 0 && completion === 0 && flash === 0 && outerGlowLevel === 0 && outerReleaseProgress === undefined && outerRunning === 0 && outerCompletion === 0 && outerFlash === 0) return;
    const fronts = running === 0 ? undefined : this.inner.fronts(this.width);
    const outerFronts = outerRunning === 0 ? undefined : this.outer.fronts(this.width);
    const glowTail = Math.min(this._glowTail, Math.max(1, this.width - 2));
    const outerGlowTail = Math.min(this._outerGlowTail, Math.max(1, this.width - 2));
    const releaseSwell = this.inner.glowReleaseSwell;
    const releaseSpread = releaseSwell === 0 ? 0 : glowReleaseSpread(releaseProgress, glowTail, this.width);
    const outerReleaseSwell = this.outer.glowReleaseSwell;
    const outerReleaseSpread = outerReleaseSwell === 0 ? 0 : glowReleaseSpread(outerReleaseProgress, outerGlowTail, this.width);
    const flashTail = this._flashTail === undefined ? undefined : Math.min(this._flashTail, Math.max(1, this.width - 2));
    const outerFlashTail = this._outerFlashTail === undefined ? undefined : Math.min(this._outerFlashTail, Math.max(1, this.width - 2));
    for (let index = 0; index < this.width; index++) {
      // Skip per-cell sweep and glow math when that stage is idle, e.g. a steady breathing glow.
      const sweep = running === 0 ? 0 : Math.max(intensityAt(index, fronts[0], RUN_HEAD, RUN_TAIL), intensityAt(index, fronts[1], RUN_HEAD, RUN_TAIL)) * 0.14 * running;
      const outerSweep = outerRunning === 0 ? 0 : Math.max(intensityAt(index, outerFronts[0], RUN_HEAD, RUN_TAIL), intensityAt(index, outerFronts[1], RUN_HEAD, RUN_TAIL)) * 0.14 * outerRunning;
      blendTabPulseColor(this.renderColor, this._backgroundColor, this._glowColor, this._color, this._flashColor, this._completionColor, Math.max(glowLevel === 0 ? 0 : glowIntensityAt(index, glowTail) * GLOW_OPACITY * glowLevel, releaseSwell === 0 ? 0 : glowIntensityAt(index, releaseSpread) * GLOW_OPACITY * releaseSwell), sweep, flashTail === undefined ? flash : flash * tabFlashIntensity(index, flashTail), completion);
      if (!this._edge) {
        buffer.setCell(this.screenX + index, this.screenY, " ", DEFAULT_FOREGROUND, this.renderColor);
        continue;
      }
      blendTabPulseColor(this.outerRenderColor, this._backgroundColor, this._outerGlowColor, this._outerColor, this._outerFlashColor, this._outerCompletionColor, Math.max(outerGlowLevel === 0 ? 0 : glowIntensityAt(index, outerGlowTail) * GLOW_OPACITY * outerGlowLevel, outerReleaseSwell === 0 ? 0 : glowIntensityAt(index, outerReleaseSpread) * GLOW_OPACITY * outerReleaseSwell), outerSweep, outerFlashTail === undefined ? outerFlash : outerFlash * tabFlashIntensity(index, outerFlashTail), outerCompletion);
      buffer.setCell(this.screenX + index, this.screenY, this._edge === "above" ? "▄" : "▀", this.renderColor, this.outerRenderColor);
    }
  }
}
extend({
  tab_pulse: TabPulseRenderable
});
export function TabPulse(props) {
  return (() => {
    var _el$ = _$createElement("tab_pulse");
    _$setProp(_el$, "position", "absolute");
    _$setProp(_el$, "zIndex", 0);
    _$effect(_p$ => {
      var _v$ = props.top,
        _v$2 = props.edge,
        _v$3 = props.width ?? "100%",
        _v$4 = props.enabled ?? true,
        _v$5 = props.active,
        _v$6 = props.outerActive ?? props.active,
        _v$7 = props.promptPulse ?? 0,
        _v$8 = props.outerPromptPulse ?? props.promptPulse ?? 0,
        _v$9 = props.complete ?? false,
        _v$0 = props.outerComplete ?? props.complete ?? false,
        _v$1 = props.glow ?? false,
        _v$10 = props.outerGlow ?? props.glow ?? false,
        _v$11 = props.color,
        _v$12 = props.outerColor ?? props.color,
        _v$13 = props.glowColor ?? props.color,
        _v$14 = props.outerGlowColor ?? props.glowColor ?? props.color,
        _v$15 = props.glowTail ?? GLOW_TAIL,
        _v$16 = props.outerGlowTail ?? props.glowTail ?? GLOW_TAIL,
        _v$17 = props.flashColor ?? props.color,
        _v$18 = props.outerFlashColor ?? props.flashColor ?? props.outerColor ?? props.color,
        _v$19 = props.flashTail,
        _v$20 = props.flashTail,
        _v$21 = props.completionColor ?? props.color,
        _v$22 = props.outerCompletionColor ?? props.completionColor ?? props.outerColor ?? props.color,
        _v$23 = props.backgroundColor,
        _v$24 = props.onLevel;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "top", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "edge", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$, "width", _v$3, _p$.a));
      _v$4 !== _p$.o && (_p$.o = _$setProp(_el$, "enabled", _v$4, _p$.o));
      _v$5 !== _p$.i && (_p$.i = _$setProp(_el$, "active", _v$5, _p$.i));
      _v$6 !== _p$.n && (_p$.n = _$setProp(_el$, "outerActive", _v$6, _p$.n));
      _v$7 !== _p$.s && (_p$.s = _$setProp(_el$, "promptPulse", _v$7, _p$.s));
      _v$8 !== _p$.h && (_p$.h = _$setProp(_el$, "outerPromptPulse", _v$8, _p$.h));
      _v$9 !== _p$.r && (_p$.r = _$setProp(_el$, "complete", _v$9, _p$.r));
      _v$0 !== _p$.d && (_p$.d = _$setProp(_el$, "outerComplete", _v$0, _p$.d));
      _v$1 !== _p$.l && (_p$.l = _$setProp(_el$, "glow", _v$1, _p$.l));
      _v$10 !== _p$.u && (_p$.u = _$setProp(_el$, "outerGlow", _v$10, _p$.u));
      _v$11 !== _p$.c && (_p$.c = _$setProp(_el$, "color", _v$11, _p$.c));
      _v$12 !== _p$.w && (_p$.w = _$setProp(_el$, "outerColor", _v$12, _p$.w));
      _v$13 !== _p$.m && (_p$.m = _$setProp(_el$, "glowColor", _v$13, _p$.m));
      _v$14 !== _p$.f && (_p$.f = _$setProp(_el$, "outerGlowColor", _v$14, _p$.f));
      _v$15 !== _p$.y && (_p$.y = _$setProp(_el$, "glowTail", _v$15, _p$.y));
      _v$16 !== _p$.g && (_p$.g = _$setProp(_el$, "outerGlowTail", _v$16, _p$.g));
      _v$17 !== _p$.p && (_p$.p = _$setProp(_el$, "flashColor", _v$17, _p$.p));
      _v$18 !== _p$.b && (_p$.b = _$setProp(_el$, "outerFlashColor", _v$18, _p$.b));
      _v$19 !== _p$.T && (_p$.T = _$setProp(_el$, "flashTail", _v$19, _p$.T));
      _v$20 !== _p$.A && (_p$.A = _$setProp(_el$, "outerFlashTail", _v$20, _p$.A));
      _v$21 !== _p$.O && (_p$.O = _$setProp(_el$, "completionColor", _v$21, _p$.O));
      _v$22 !== _p$.I && (_p$.I = _$setProp(_el$, "outerCompletionColor", _v$22, _p$.I));
      _v$23 !== _p$.S && (_p$.S = _$setProp(_el$, "backgroundColor", _v$23, _p$.S));
      _v$24 !== _p$.W && (_p$.W = _$setProp(_el$, "onLevel", _v$24, _p$.W));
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
      c: undefined,
      w: undefined,
      m: undefined,
      f: undefined,
      y: undefined,
      g: undefined,
      p: undefined,
      b: undefined,
      T: undefined,
      A: undefined,
      O: undefined,
      I: undefined,
      S: undefined,
      W: undefined
    });
    return _el$;
  })();
}