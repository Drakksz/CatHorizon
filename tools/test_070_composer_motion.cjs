#!/usr/bin/env node
// Exercise the actual embedded composer component with deterministic browser events.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const file = path.join(__dirname, '../source/packages/v5-web/assets/_assets/logo-_3Tz97HL.js')
const text = fs.readFileSync(file, 'utf8')
const start = text.indexOf('function td(e) {')
const end = text.indexOf('\nfunction nd(e)', start)
assert(start > 0 && end > start, 'Select the real composer animation component')
const checks = []
function check(name, condition) { assert(condition, name); checks.push({ name, passed: true }) }
function fixture(reduced = false) {
  const mounts = [], cleanups = [], effects = [], frames = new Map(), events = new Map(), attributes = new Map()
  let serial = 0, paints = 0, mutations, intersections, ratio = 0.7, gradientEnd = 0, width = 320, height = 20
  const observers = []
  function eventTarget() {
    return {
      addEventListener(name, callback) {
        if (!events.has(this)) events.set(this, new Map())
        events.get(this).set(name, callback)
      },
      removeEventListener(name) { events.get(this)?.delete(name) },
      emit(name) { events.get(this)?.get(name)?.() },
    }
  }
  const media = { ...eventTarget(), matches: reduced }
  const window = { ...eventTarget(), devicePixelRatio: 1, matchMedia: () => media }
  const document = { ...eventTarget(), hidden: false, hasFocus: () => true,
    documentElement: { getAttribute: name => attributes.get(name) ?? null } }
  const context = { setTransform() {}, clearRect() { paints++ }, fillRect() {},
    createLinearGradient: (_x, _y, end) => { gradientEnd = end; return { addColorStop() {} } } }
  const canvas = { getContext: () => context, getBoundingClientRect: () => ({ width, height }) }
  class Observer {
    constructor(callback) { this.callback = callback; this.disconnected = false; observers.push(this) }
    observe() {}
    disconnect() { this.disconnected = true }
  }
  const sandbox = { window, document, performance: { now: () => 500 }, Math,
    ResizeObserver: Observer,
    MutationObserver: class extends Observer { constructor(callback) { super(callback); mutations = callback } },
    IntersectionObserver: class extends Observer { constructor(callback) { super(callback); intersections = callback } },
    requestAnimationFrame(callback) { const id = ++serial; frames.set(id, callback); return id },
    cancelAnimationFrame(id) { frames.delete(id) },
    r(callback) { mounts.push(callback) }, s(callback) { cleanups.push(callback) },
    y(callback) { effects.push(callback); callback() }, ratio: () => ratio,
    Uu: () => canvas, N() { throw Error('Unexpected ref callback') }, $u: () => 0.8 }
  vm.runInNewContext(text.slice(start, end) + '\ntd({ratio, dragging: () => false})', sandbox)
  mounts.forEach(callback => callback())
  return { window, document, media, frames, observers, canvas,
    get paints() { return paints },
    get gradientEnd() { return gradientEnd },
    ratio(value) { ratio = value; effects.forEach(callback => callback()) },
    resize(nextWidth, nextHeight) { width = nextWidth; height = nextHeight; observers[0].callback() },
    tick() { const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback(1000)) },
    attribute(name, value) { attributes.set(name, value); mutations() },
    visible(value) { intersections([{ target: canvas, isIntersecting: value }]) },
    cleanup() { cleanups.forEach(callback => callback()) },
    listenerCount() { return [...events.values()].reduce((count, map) => count + map.size, 0) } }
}
try {
  const page = fixture()
  check('focused_visible_starts_one_frame', page.frames.size === 1)
  page.tick()
  check('animation_draws_and_schedules_once', page.paints === 1 && page.frames.size === 1)
  page.window.emit('blur')
  check('blur_cancels_animation', page.frames.size === 0)
  page.window.emit('focus')
  page.window.emit('focus')
  check('focus_resumes_without_duplicate_frames', page.frames.size === 1)
  page.document.hidden = true
  page.document.emit('visibilitychange')
  check('hidden_cancels_animation', page.frames.size === 0)
  page.document.hidden = false
  page.document.emit('visibilitychange')
  check('visible_resumes_one_frame', page.frames.size === 1)
  page.attribute('data-motion', 'reduce')
  check('root_reduced_motion_has_static_frame', page.frames.size === 0 && page.paints > 1)
  page.attribute('data-motion', 'normal')
  page.attribute('data-gb-lite', 'on')
  check('lite_mode_cancels_animation', page.frames.size === 0)
  page.attribute('data-gb-lite', 'off')
  page.visible(false)
  check('offscreen_cancels_animation', page.frames.size === 0)
  page.visible(true)
  check('onscreen_resumes_one_frame', page.frames.size === 1)
  page.resize(0, 20)
  check('zero_width_cancels_even_when_intersecting', page.frames.size === 0)
  page.resize(320, 20)
  check('restored_area_resumes_one_frame', page.frames.size === 1)
  page.media.matches = true
  page.media.emit('change')
  check('system_reduced_motion_cancels_animation', page.frames.size === 0)
  page.cleanup()
  check('dispose_removes_frames_observers_and_listeners', page.frames.size === 0
    && page.observers.every(observer => observer.disconnected) && page.listenerCount() === 0)
  const still = fixture(true)
  check('initial_system_reduced_motion_renders_without_loop', still.frames.size === 0 && still.paints === 1)
  const oldEnd = still.gradientEnd
  still.ratio(0.9)
  check('static_ratio_redraws_without_animation', still.frames.size === 0 && still.paints === 2 && still.gradientEnd > oldEnd
    && Math.abs(still.gradientEnd - (20 + 0.9 * 280 + 18)) < 0.001)
  still.cleanup()
  console.log(JSON.stringify({ version: '0.7.0', success: true, passed: checks.length, checks,
    limit: 'Actual embedded component under deterministic browser facades; no browser screenshot or product acceptance.' }))
} catch (error) {
  console.log(JSON.stringify({ version: '0.7.0', success: false, checks, error: String(error) }))
  process.exitCode = 1
}
