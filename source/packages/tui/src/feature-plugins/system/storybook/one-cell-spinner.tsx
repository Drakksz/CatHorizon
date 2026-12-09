import { use as _$use } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { TextAttributes } from "@opentui/core";
import { useTerminalDimensions } from "@opentui/solid";
import { batch, createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { OneCellSpinner } from "../../../component/one-cell-spinner";
import { useConfig } from "../../../config";
import { entrySplashLayout } from "../../../mini/splash";
import { stringWidth } from "../../../util/string-width";
import { StoryFooter } from "./footer";
import { ONE_CELL_SPINNERS } from "./one-cell-spinner.fixtures";
function OneCellSpinnerStory(props) {
  const dimensions = useTerminalDimensions();
  const theme = props.context.theme;
  const config = useConfig();
  const [selected, setSelected] = createSignal(39);
  const [speed, setSpeed] = createSignal(1);
  const [animations, setAnimations] = createSignal(config.data.animations ?? true);
  const [paused, setPaused] = createSignal(false);
  const [glow, setGlow] = createSignal(true);
  const [solo, setSolo] = createSignal(false);
  const [epoch, setEpoch] = createSignal(0);
  const [age, setAge] = createSignal(0);
  const animation = () => ONE_CELL_SPINNERS[selected()];
  const timing = createMemo(() => {
    const item = animation();
    const cycle = item.frames.length * item.interval / speed();
    if (!item.pace) return `${Math.round(item.interval / speed() * 10) / 10}ms tick / ${cycle}ms cycle`;
    return `${(cycle / item.pace.initial / 1000).toFixed(2)}s to ${(cycle / item.pace.final / 1000).toFixed(2)}s cycle`;
  });
  const previewWidth = () => solo() ? Math.min(dimensions().width, 64) : dimensions().width;
  const speeds = createMemo(() => dimensions().width >= 60 ? [0.5, 1, 2] : [speed()]);
  const splash = createMemo(() => entrySplashLayout({
    width: Math.max(1, previewWidth() - 8),
    version: "1.18.4",
    detail: "~/src/opencode"
  }));
  let scroll;
  const revealSelected = () => {
    if (!scroll || scroll.isDestroyed) return;
    const rows = scroll.viewport.height;
    scroll.scrollTo(Math.max(0, Math.min(selected() - Math.floor(rows / 2), ONE_CELL_SPINNERS.length - rows)));
  };
  createEffect(revealSelected);
  props.context.keymap.layer(() => ({
    commands: [{
      bind: "escape",
      title: solo() ? "Leave focus" : "Back to storybook",
      group: "Storybook",
      run: () => {
        if (solo()) return setSolo(false);
        props.context.ui.router.navigate({
          type: "plugin",
          name: "storybook"
        });
      }
    }, {
      bind: "up,k",
      title: "Previous animation",
      group: "Storybook",
      run: () => setSelected(value => (value + ONE_CELL_SPINNERS.length - 1) % ONE_CELL_SPINNERS.length)
    }, {
      bind: "down,j",
      title: "Next animation",
      group: "Storybook",
      run: () => setSelected(value => (value + 1) % ONE_CELL_SPINNERS.length)
    }, {
      bind: "s",
      title: "Cycle preview speed",
      group: "Storybook",
      run: () => setSpeed(value => value === 0.5 ? 1 : value === 1 ? 2 : 0.5)
    }, {
      bind: "space",
      title: "Pause / resume",
      group: "Storybook",
      run: () => setPaused(value => !value)
    }, {
      bind: "a",
      title: "Toggle animations",
      group: "Storybook",
      run: () => setAnimations(value => !value)
    }, {
      bind: "g",
      title: "Toggle intensity pulse",
      group: "Storybook",
      run: () => setGlow(value => !value)
    }, {
      bind: "f",
      title: "Focus selected animation",
      group: "Storybook",
      run: () => batch(() => {
        setSolo(value => !value);
        if (solo()) setEpoch(value => value + 1);
      })
    }, {
      bind: "p",
      title: "Replay animation",
      group: "Storybook",
      run: () => batch(() => {
        setAge(0);
        setEpoch(value => value + 1);
      })
    }, ...(animation().pace ? [{
      bind: "t",
      title: "Cycle work age",
      group: "Storybook",
      run: () => setAge(value => value === 0 ? 30_000 : value === 30_000 ? 60_000 : 0)
    }] : []), {
      bind: "r",
      title: "Reset comparison",
      group: "Storybook",
      run: () => batch(() => {
        setSelected(39);
        setSpeed(1);
        setAnimations(config.data.animations ?? true);
        setPaused(false);
        setGlow(true);
        setSolo(false);
        setAge(0);
        setEpoch(value => value + 1);
      })
    }]
  }));
  return (() => {
    var _el$ = _$createElement("box");
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return !solo();
      },
      get children() {
        var _el$2 = _$createElement("text");
        _$insertNode(_el$2, _$createTextNode(`one-cell motion lab.`));
        _$setProp(_el$2, "flexShrink", 0);
        _$effect(_$p => _$setProp(_el$2, "fg", theme.text.base, _$p));
        return _el$2;
      }
    }), null);
    _$insert(_el$, _$createComponent(For, {
      get each() {
        return [epoch()];
      },
      children: () => [_$createComponent(Show, {
        get when() {
          return !solo();
        },
        get children() {
          return [(() => {
            var _el$4 = _$createElement("box"),
              _el$5 = _$createElement("text"),
              _el$7 = _$createElement("text");
            _$insertNode(_el$4, _el$5);
            _$insertNode(_el$4, _el$7);
            _$setProp(_el$4, "flexDirection", "row");
            _$setProp(_el$4, "height", 1);
            _$setProp(_el$4, "flexShrink", 0);
            _$setProp(_el$4, "paddingLeft", 1);
            _$insertNode(_el$5, _$createTextNode(`pattern`));
            _$setProp(_el$5, "width", 22);
            _$insert(_el$4, _$createComponent(For, {
              get each() {
                return speeds();
              },
              children: value => (() => {
                var _el$25 = _$createElement("text"),
                  _el$26 = _$createTextNode(`x`);
                _$insertNode(_el$25, _el$26);
                _$setProp(_el$25, "width", 7);
                _$insert(_el$25, value, _el$26);
                _$effect(_$p => _$setProp(_el$25, "fg", theme.text.muted, _$p));
                return _el$25;
              })()
            }), _el$7);
            _$insertNode(_el$7, _$createTextNode(`cycle @1x`));
            _$effect(_p$ => {
              var _v$6 = theme.text.muted,
                _v$7 = theme.text.muted;
              _v$6 !== _p$.e && (_p$.e = _$setProp(_el$5, "fg", _v$6, _p$.e));
              _v$7 !== _p$.t && (_p$.t = _$setProp(_el$7, "fg", _v$7, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$4;
          })(), (() => {
            var _el$9 = _$createElement("scrollbox");
            var _ref$ = scroll;
            typeof _ref$ === "function" ? _$use(_ref$, _el$9) : scroll = _el$9;
            _$setProp(_el$9, "flexGrow", 1);
            _$setProp(_el$9, "minHeight", 1);
            _$setProp(_el$9, "viewportOptions", {
              paddingLeft: 1
            });
            _$setProp(_el$9, "onSizeChange", () => queueMicrotask(revealSelected));
            _$insert(_el$9, _$createComponent(For, {
              each: ONE_CELL_SPINNERS,
              children: (item, index) => (() => {
                var _el$27 = _$createElement("box"),
                  _el$28 = _$createElement("text"),
                  _el$29 = _$createTextNode(` `),
                  _el$30 = _$createTextNode(`.`),
                  _el$31 = _$createElement("text");
                _$insertNode(_el$27, _el$28);
                _$insertNode(_el$27, _el$31);
                _$setProp(_el$27, "height", 1);
                _$setProp(_el$27, "flexShrink", 0);
                _$setProp(_el$27, "flexDirection", "row");
                _$insertNode(_el$28, _el$29);
                _$insertNode(_el$28, _el$30);
                _$setProp(_el$28, "width", 22);
                _$setProp(_el$28, "wrapMode", "none");
                _$insert(_el$28, () => index() === selected() ? ">" : " ", _el$29);
                _$insert(_el$28, () => String(index() + 1).padStart(2), _el$29);
                _$insert(_el$28, () => item.name.toLowerCase(), _el$30);
                _$insert(_el$27, _$createComponent(For, {
                  get each() {
                    return speeds();
                  },
                  children: value => (() => {
                    var _el$33 = _$createElement("box");
                    _$setProp(_el$33, "width", 7);
                    _$setProp(_el$33, "flexShrink", 0);
                    _$insert(_el$33, _$createComponent(OneCellSpinner, {
                      animation: item,
                      get age() {
                        return age();
                      },
                      speed: value,
                      get animations() {
                        return animations();
                      },
                      get paused() {
                        return paused();
                      },
                      get glow() {
                        return glow();
                      },
                      get color() {
                        return theme.hue.interactive[200];
                      }
                    }));
                    return _el$33;
                  })()
                }), _el$31);
                _$setProp(_el$31, "width", 10);
                _$insert(_el$31, (() => {
                  var _c$ = _$memo(() => !!item.pace);
                  return () => _c$() ? "adaptive" : `${item.frames.length * item.interval}ms`;
                })());
                _$insert(_el$27, _$createComponent(Show, {
                  get when() {
                    return dimensions().width >= 80;
                  },
                  get children() {
                    var _el$32 = _$createElement("text");
                    _$insert(_el$32, () => [...new Set(item.frames)].join(" "), null);
                    _$insert(_el$32, () => item.levels ? "  + intensity" : "", null);
                    _$effect(_$p => _$setProp(_el$32, "fg", theme.text.muted, _$p));
                    return _el$32;
                  }
                }), null);
                _$effect(_p$ => {
                  var _v$17 = index() === selected() ? theme.text.formfield.selected : theme.text.formfield.base,
                    _v$18 = theme.text.muted;
                  _v$17 !== _p$.e && (_p$.e = _$setProp(_el$28, "fg", _v$17, _p$.e));
                  _v$18 !== _p$.t && (_p$.t = _$setProp(_el$31, "fg", _v$18, _p$.t));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined
                });
                return _el$27;
              })()
            }));
            return _el$9;
          })()];
        }
      }), (() => {
        var _el$0 = _$createElement("box"),
          _el$1 = _$createElement("text"),
          _el$10 = _$createTextNode(`.`),
          _el$14 = _$createElement("box"),
          _el$15 = _$createElement("box"),
          _el$16 = _$createElement("text"),
          _el$18 = _$createElement("text"),
          _el$20 = _$createElement("box"),
          _el$21 = _$createElement("text"),
          _el$23 = _$createElement("text"),
          _el$24 = _$createElement("span");
        _$insertNode(_el$0, _el$1);
        _$insertNode(_el$0, _el$14);
        _$setProp(_el$0, "flexShrink", 0);
        _$setProp(_el$0, "paddingLeft", 1);
        _$setProp(_el$0, "paddingRight", 1);
        _$insertNode(_el$1, _el$10);
        _$setProp(_el$1, "maxWidth", "100%");
        _$insert(_el$1, _$createComponent(Show, {
          get when() {
            return !solo();
          },
          get children() {
            return [_$memo(() => String(selected() + 1).padStart(2, "0")), " / "];
          }
        }), _el$10);
        _$insert(_el$1, () => animation().name.toLowerCase(), _el$10);
        _$insert(_el$0, _$createComponent(Show, {
          get when() {
            return !solo();
          },
          get children() {
            return [(() => {
              var _el$11 = _$createElement("text");
              _$setProp(_el$11, "maxWidth", "100%");
              _$insert(_el$11, () => animation().description);
              _$effect(_$p => _$setProp(_el$11, "fg", theme.text.muted, _$p));
              return _el$11;
            })(), (() => {
              var _el$12 = _$createElement("text"),
                _el$13 = _$createTextNode(`x: `);
              _$insertNode(_el$12, _el$13);
              _$insert(_el$12, speed, _el$13);
              _$insert(_el$12, timing, null);
              _$effect(_$p => _$setProp(_el$12, "fg", theme.text.muted, _$p));
              return _el$12;
            })()];
          }
        }), _el$14);
        _$insertNode(_el$14, _el$15);
        _$insertNode(_el$14, _el$20);
        _$insertNode(_el$15, _el$16);
        _$insertNode(_el$15, _el$18);
        _$setProp(_el$15, "height", 1);
        _$setProp(_el$15, "flexDirection", "row");
        _$insertNode(_el$16, _$createTextNode(`work`));
        _$setProp(_el$16, "width", 7);
        _$insert(_el$15, _$createComponent(OneCellSpinner, {
          get animation() {
            return animation();
          },
          get age() {
            return age();
          },
          get speed() {
            return speed();
          },
          get animations() {
            return animations();
          },
          get paused() {
            return paused();
          },
          get glow() {
            return glow();
          },
          get color() {
            return theme.hue.interactive[200];
          }
        }), _el$18);
        _$insertNode(_el$18, _$createTextNode(` esc stop`));
        _$insertNode(_el$20, _el$21);
        _$insertNode(_el$20, _el$23);
        _$setProp(_el$20, "height", 1);
        _$setProp(_el$20, "flexDirection", "row");
        _$insertNode(_el$21, _$createTextNode(`launch`));
        _$setProp(_el$21, "width", 7);
        _$insert(_el$20, _$createComponent(OneCellSpinner, {
          get animation() {
            return animation().launch ?? animation();
          },
          get speed() {
            return speed();
          },
          get animations() {
            return animations();
          },
          get paused() {
            return paused();
          },
          get glow() {
            return glow();
          },
          get color() {
            return theme.text.base;
          }
        }), _el$23);
        _$insertNode(_el$23, _el$24);
        _$setProp(_el$23, "wrapMode", "none");
        _$insert(_el$23, () => splash().label.slice(1), _el$24);
        _$insert(_el$24, () => splash().metadata);
        _$effect(_p$ => {
          var _v$8 = previewWidth(),
            _v$9 = solo() ? "center" : undefined,
            _v$0 = theme.text.base,
            _v$1 = solo() ? TextAttributes.BOLD : 0,
            _v$10 = solo() ? Math.min(previewWidth() - 2, stringWidth(splash().label + splash().metadata) + 7) : "100%",
            _v$11 = solo() ? 1 : 0,
            _v$12 = theme.text.muted,
            _v$13 = theme.text.base,
            _v$14 = theme.text.muted,
            _v$15 = theme.text.base,
            _v$16 = {
              fg: theme.text.muted
            };
          _v$8 !== _p$.e && (_p$.e = _$setProp(_el$0, "width", _v$8, _p$.e));
          _v$9 !== _p$.t && (_p$.t = _$setProp(_el$0, "alignItems", _v$9, _p$.t));
          _v$0 !== _p$.a && (_p$.a = _$setProp(_el$1, "fg", _v$0, _p$.a));
          _v$1 !== _p$.o && (_p$.o = _$setProp(_el$1, "attributes", _v$1, _p$.o));
          _v$10 !== _p$.i && (_p$.i = _$setProp(_el$14, "width", _v$10, _p$.i));
          _v$11 !== _p$.n && (_p$.n = _$setProp(_el$14, "marginTop", _v$11, _p$.n));
          _v$12 !== _p$.s && (_p$.s = _$setProp(_el$16, "fg", _v$12, _p$.s));
          _v$13 !== _p$.h && (_p$.h = _$setProp(_el$18, "fg", _v$13, _p$.h));
          _v$14 !== _p$.r && (_p$.r = _$setProp(_el$21, "fg", _v$14, _p$.r));
          _v$15 !== _p$.d && (_p$.d = _$setProp(_el$23, "fg", _v$15, _p$.d));
          _v$16 !== _p$.l && (_p$.l = _$setProp(_el$24, "style", _v$16, _p$.l));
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
          l: undefined
        });
        return _el$0;
      })()]
    }), null);
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return !solo();
      },
      get children() {
        return _$createComponent(StoryFooter, {
          get context() {
            return props.context;
          },
          title: "motion lab.",
          get details() {
            return [animations() ? paused() ? "paused" : "playing" : "motion off", glow() ? "glow on" : "shape only"];
          },
          get status() {
            return _$memo(() => !!animation().pace)() ? `start at ${age() / 1000}s | slows after 30s` : undefined;
          },
          get controls() {
            return [{
              shortcut: "j/k",
              label: "select"
            }, {
              shortcut: "s",
              label: "speed"
            }, {
              shortcut: "space",
              label: "pause"
            }, {
              shortcut: "a",
              label: "motion"
            }, {
              shortcut: "g",
              label: "glow"
            }, {
              shortcut: "f",
              label: "focus"
            }, {
              shortcut: "p",
              label: "replay"
            }, ...(animation().pace ? [{
              shortcut: "t",
              label: "age 0/30/60s"
            }] : []), {
              shortcut: "r",
              label: "reset"
            }, {
              shortcut: "esc",
              label: "back"
            }];
          }
        });
      }
    }), null);
    _$effect(_p$ => {
      var _v$ = dimensions().width,
        _v$2 = dimensions().height,
        _v$3 = theme.background.base,
        _v$4 = solo() ? "center" : undefined,
        _v$5 = solo() ? "center" : undefined;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "width", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "height", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$, "backgroundColor", _v$3, _p$.a));
      _v$4 !== _p$.o && (_p$.o = _$setProp(_el$, "justifyContent", _v$4, _p$.o));
      _v$5 !== _p$.i && (_p$.i = _$setProp(_el$, "alignItems", _v$5, _p$.i));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined
    });
    return _el$;
  })();
}
export const oneCellSpinnerStory = {
  id: "one-cell-spinners",
  title: "one-cell spinners.",
  render: context => _$createComponent(OneCellSpinnerStory, {
    context: context
  })
};