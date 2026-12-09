import { use as _$use } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createMemo, createSignal, Match, Show, Switch } from "solid-js";
import { RGBA, TextAttributes } from "@opentui/core";
import { useRenderer } from "@opentui/solid";
import { Spinner } from "../../component/spinner";
import { createSyntaxStyleMemo, useTheme, useThemes } from "../../context/theme";
import { reasoningSummary } from "../../context/thinking";
import { usePlugin } from "../../plugin/context";
import { SplitBorder } from "../../ui/border";
import { Locale } from "../../util/locale";
import { use } from "./render-context";
import { generateThinkingSyntax } from "./thinking-syntax";
import { canonicalToolName } from "../../util/tool-display";
import { useSessionLinks } from "../../ui/session-link";
export const INLINE_TOOL_ICON_WIDTH = 2;
const toolDisplays = new Set(["shell", "glob", "read", "grep", "webfetch", "websearch", "write", "edit", "subagent", "execute", "patch", "todowrite", "question", "skill"]);
export function toolDisplay(tool) {
  const normalized = canonicalToolName(tool);
  return toolDisplays.has(normalized) ? normalized : "generic";
}
export function ReasoningPart(props) {
  const theme = useTheme();
  const {
    currentSyntax: syntax
  } = useThemes();
  const renderer = useRenderer();
  const thinkingSyntax = createSyntaxStyleMemo(() => generateThinkingSyntax(syntax(), theme.text.muted, renderer.nativeScene));
  const ctx = use();
  // Collapsed by default in hide mode: a single line throughout, so the
  // layout never shifts. Click to open the full markdown block, click to close.
  const [expanded, setExpanded] = createSignal(false);
  const content = createMemo(() => reasoningContent(props.part));
  const isDone = createMemo(() => props.part.time?.completed !== undefined || props.message.time.completed !== undefined);
  const inMinimal = createMemo(() => ctx.thinkingMode() === "hide");
  const duration = createMemo(() => {
    const end = props.part.time?.completed ?? props.message.time.completed;
    const start = props.part.time?.created ?? props.message.time.created;
    return end === undefined ? 0 : Math.max(0, end - start);
  });
  const summary = createMemo(() => reasoningSummary(content()));
  const toggle = () => {
    if (!inMinimal()) return;
    setExpanded(prev => !prev);
  };
  return _$createComponent(Show, {
    get when() {
      return content();
    },
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("box"),
        _el$3 = _$createElement("box");
      _$insertNode(_el$, _el$2);
      _$setProp(_el$, "paddingLeft", 3);
      _$setProp(_el$, "flexDirection", "column");
      _$setProp(_el$, "flexShrink", 0);
      _$insertNode(_el$2, _el$3);
      _$setProp(_el$3, "onMouseUp", toggle);
      _$insert(_el$3, _$createComponent(ReasoningHeader, {
        get toggleable() {
          return inMinimal();
        },
        get open() {
          return !inMinimal() || expanded();
        },
        get done() {
          return isDone();
        },
        get title() {
          return _$memo(() => !!(inMinimal() && !expanded()))() ? summary().title : null;
        },
        get duration() {
          return _$memo(() => !!isDone())() ? Locale.duration(duration()) : undefined;
        }
      }));
      _$insert(_el$, _$createComponent(Show, {
        get when() {
          return !inMinimal() || expanded();
        },
        get children() {
          var _el$4 = _$createElement("box"),
            _el$5 = _$createElement("box"),
            _el$6 = _$createElement("code");
          _$insertNode(_el$4, _el$5);
          _$setProp(_el$4, "marginTop", 1);
          _$insertNode(_el$5, _el$6);
          _$setProp(_el$5, "border", ["left"]);
          _$setProp(_el$6, "filetype", "markdown");
          _$setProp(_el$6, "drawUnstyledText", false);
          _$setProp(_el$6, "streaming", true);
          _$effect(_p$ => {
            var _v$ = SplitBorder.customBorderChars,
              _v$2 = theme.decrease(theme.background.base),
              _v$3 = inMinimal() ? 3 : 1,
              _v$4 = thinkingSyntax(),
              _v$5 = content(),
              _v$6 = ctx.markdownMode() === "rendered",
              _v$7 = theme.text.muted;
            _v$ !== _p$.e && (_p$.e = _$setProp(_el$5, "customBorderChars", _v$, _p$.e));
            _v$2 !== _p$.t && (_p$.t = _$setProp(_el$5, "borderColor", _v$2, _p$.t));
            _v$3 !== _p$.a && (_p$.a = _$setProp(_el$5, "paddingLeft", _v$3, _p$.a));
            _v$4 !== _p$.o && (_p$.o = _$setProp(_el$6, "syntaxStyle", _v$4, _p$.o));
            _v$5 !== _p$.i && (_p$.i = _$setProp(_el$6, "content", _v$5, _p$.i));
            _v$6 !== _p$.n && (_p$.n = _$setProp(_el$6, "conceal", _v$6, _p$.n));
            _v$7 !== _p$.s && (_p$.s = _$setProp(_el$6, "fg", _v$7, _p$.s));
            return _p$;
          }, {
            e: undefined,
            t: undefined,
            a: undefined,
            o: undefined,
            i: undefined,
            n: undefined,
            s: undefined
          });
          return _el$4;
        }
      }), null);
      _$effect(_p$ => {
        var _v$8 = !inMinimal() || expanded() ? ["left"] : undefined,
          _v$9 = SplitBorder.customBorderChars,
          _v$0 = theme.decrease(theme.background.base),
          _v$1 = !inMinimal() || expanded() ? 1 : 0;
        _v$8 !== _p$.e && (_p$.e = _$setProp(_el$2, "border", _v$8, _p$.e));
        _v$9 !== _p$.t && (_p$.t = _$setProp(_el$2, "customBorderChars", _v$9, _p$.t));
        _v$0 !== _p$.a && (_p$.a = _$setProp(_el$2, "borderColor", _v$0, _p$.a));
        _v$1 !== _p$.o && (_p$.o = _$setProp(_el$2, "paddingLeft", _v$1, _p$.o));
        return _p$;
      }, {
        e: undefined,
        t: undefined,
        a: undefined,
        o: undefined
      });
      return _el$;
    }
  });
}
export function reasoningContent(part) {
  // OpenRouter encrypts some reasoning blocks; drop the placeholder.
  return part.text.replace("[REDACTED]", "").trim();
}
function ReasoningHeader(props) {
  const theme = useTheme();
  const fg = () => props.open ? RGBA.fromValues(theme.text.feedback.warning.base.r, theme.text.feedback.warning.base.g, theme.text.feedback.warning.base.b, 0.6) : theme.text.feedback.warning.base;
  return _$createComponent(Switch, {
    get children() {
      return [_$createComponent(Match, {
        get when() {
          return !props.done;
        },
        get children() {
          var _el$7 = _$createElement("box");
          _$setProp(_el$7, "flexDirection", "row");
          _$insert(_el$7, _$createComponent(Spinner, {
            get color() {
              return fg();
            },
            get children() {
              return _$memo(() => !!props.title)() ? "Thinking: " + props.title : "Thinking";
            }
          }));
          return _el$7;
        }
      }), _$createComponent(Match, {
        when: true,
        get children() {
          var _el$8 = _$createElement("text"),
            _el$0 = _$createElement("span");
          _$insertNode(_el$8, _el$0);
          _$setProp(_el$8, "wrapMode", "none");
          _$insert(_el$8, _$createComponent(Show, {
            get when() {
              return props.toggleable;
            },
            get children() {
              var _el$9 = _$createElement("span");
              _$insert(_el$9, () => props.open ? "- " : "+ ");
              return _el$9;
            }
          }), _el$0);
          _$insertNode(_el$0, _$createTextNode(`Thought`));
          _$insert(_el$8, _$createComponent(Show, {
            get when() {
              return props.title || props.duration;
            },
            get children() {
              var _el$10 = _$createElement("span");
              _$insertNode(_el$10, _$createTextNode(`: `));
              return _el$10;
            }
          }), null);
          _$insert(_el$8, _$createComponent(Show, {
            get when() {
              return props.title;
            },
            get children() {
              var _el$12 = _$createElement("span");
              _$insert(_el$12, () => props.title);
              return _el$12;
            }
          }), null);
          _$insert(_el$8, _$createComponent(Show, {
            get when() {
              return props.duration;
            },
            get children() {
              var _el$13 = _$createElement("span");
              _$insert(_el$13, () => props.title ? " · " : "", null);
              _$insert(_el$13, () => props.duration, null);
              return _el$13;
            }
          }), null);
          _$effect(_$p => _$setProp(_el$8, "fg", fg(), _$p));
          return _el$8;
        }
      })];
    }
  });
}
export function TextPart(props) {
  const ctx = use();
  const theme = useTheme();
  const {
    currentSyntax: syntax
  } = useThemes();
  const plugins = usePlugin();
  return _$createComponent(Show, {
    get when() {
      return props.part.text.trim();
    },
    get children() {
      var _el$14 = _$createElement("box"),
        _el$15 = _$createElement("markdown");
      _$insertNode(_el$14, _el$15);
      _$setProp(_el$14, "paddingLeft", 3);
      _$setProp(_el$14, "flexShrink", 0);
      var _ref$ = useSessionLinks();
      typeof _ref$ === "function" && _$use(_ref$, _el$15);
      _$setProp(_el$15, "internalBlockMode", "top-level");
      _$setProp(_el$15, "tableOptions", {
        style: "grid",
        cellPaddingX: 1
      });
      _$effect(_p$ => {
        var _v$10 = syntax(),
          _v$11 = plugins.markdown(),
          _v$12 = props.part.text.trim(),
          _v$13 = props.message.time.completed === undefined,
          _v$14 = ctx.markdownMode() === "rendered",
          _v$15 = theme.markdown.text,
          _v$16 = theme.background.base;
        _v$10 !== _p$.e && (_p$.e = _$setProp(_el$15, "syntaxStyle", _v$10, _p$.e));
        _v$11 !== _p$.t && (_p$.t = _$setProp(_el$15, "renderNode", _v$11, _p$.t));
        _v$12 !== _p$.a && (_p$.a = _$setProp(_el$15, "content", _v$12, _p$.a));
        _v$13 !== _p$.o && (_p$.o = _$setProp(_el$15, "streaming", _v$13, _p$.o));
        _v$14 !== _p$.i && (_p$.i = _$setProp(_el$15, "conceal", _v$14, _p$.i));
        _v$15 !== _p$.n && (_p$.n = _$setProp(_el$15, "fg", _v$15, _p$.n));
        _v$16 !== _p$.s && (_p$.s = _$setProp(_el$15, "bg", _v$16, _p$.s));
        return _p$;
      }, {
        e: undefined,
        t: undefined,
        a: undefined,
        o: undefined,
        i: undefined,
        n: undefined,
        s: undefined
      });
      return _el$14;
    }
  });
}
export function InlineToolRow(props) {
  return (() => {
    var _el$16 = _$createElement("box");
    _$setProp(_el$16, "paddingLeft", 3);
    _$insert(_el$16, _$createComponent(Switch, {
      get children() {
        return [_$createComponent(Match, {
          get when() {
            return props.spinner;
          },
          get children() {
            return _$createComponent(Show, {
              get when() {
                return props.status;
              },
              get fallback() {
                return _$createComponent(Spinner, {
                  get color() {
                    return props.color;
                  },
                  get children() {
                    return props.children;
                  }
                });
              },
              children: status => (() => {
                var _el$21 = _$createElement("box");
                _$setProp(_el$21, "flexDirection", "row");
                _$setProp(_el$21, "gap", 1);
                _$insert(_el$21, _$createComponent(Spinner, {
                  get color() {
                    return props.color;
                  }
                }), null);
                _$insert(_el$21, _$createComponent(InlineToolLabel, {
                  get color() {
                    return props.color;
                  },
                  get status() {
                    return status();
                  },
                  get children() {
                    return props.children;
                  }
                }), null);
                return _el$21;
              })()
            });
          }
        }), _$createComponent(Match, {
          when: true,
          get children() {
            return _$createComponent(Show, {
              get fallback() {
                return _$createComponent(Spinner, {
                  get color() {
                    return props.color;
                  },
                  get children() {
                    return props.pending;
                  }
                });
              },
              get when() {
                return props.complete || props.failed;
              },
              get children() {
                var _el$17 = _$createElement("box"),
                  _el$18 = _$createElement("text");
                _$insertNode(_el$17, _el$18);
                _$setProp(_el$17, "flexDirection", "row");
                _$setProp(_el$18, "width", 2);
                _$insert(_el$18, () => props.icon);
                _$insert(_el$17, _$createComponent(Show, {
                  get when() {
                    return props.status;
                  },
                  get fallback() {
                    return (() => {
                      var _el$22 = _$createElement("text");
                      _$setProp(_el$22, "flexGrow", 1);
                      _$insert(_el$22, (() => {
                        var _c$ = _$memo(() => !!(props.failed && !props.complete));
                        return () => _c$() ? props.failure ?? props.children : props.children;
                      })());
                      _$effect(_p$ => {
                        var _v$22 = props.failed ? props.errorColor : props.color,
                          _v$23 = props.denied ? TextAttributes.STRIKETHROUGH : undefined;
                        _v$22 !== _p$.e && (_p$.e = _$setProp(_el$22, "fg", _v$22, _p$.e));
                        _v$23 !== _p$.t && (_p$.t = _$setProp(_el$22, "attributes", _v$23, _p$.t));
                        return _p$;
                      }, {
                        e: undefined,
                        t: undefined
                      });
                      return _el$22;
                    })();
                  },
                  children: status => _$createComponent(InlineToolLabel, {
                    get color() {
                      return _$memo(() => !!props.failed)() ? props.errorColor : props.color;
                    },
                    get denied() {
                      return props.denied;
                    },
                    get status() {
                      return status();
                    },
                    get children() {
                      return _$memo(() => !!(props.failed && !props.complete))() ? props.failure ?? props.children : props.children;
                    }
                  })
                }), null);
                _$effect(_p$ => {
                  var _v$17 = props.failed ? props.errorColor : props.iconColor ?? props.color,
                    _v$18 = props.denied ? TextAttributes.STRIKETHROUGH : undefined;
                  _v$17 !== _p$.e && (_p$.e = _$setProp(_el$18, "fg", _v$17, _p$.e));
                  _v$18 !== _p$.t && (_p$.t = _$setProp(_el$18, "attributes", _v$18, _p$.t));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined
                });
                return _el$17;
              }
            });
          }
        })];
      }
    }), null);
    _$insert(_el$16, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!props.failed)() && props.errorExpanded;
      },
      get children() {
        var _el$19 = _$createElement("box"),
          _el$20 = _$createElement("text");
        _$insertNode(_el$19, _el$20);
        _$setProp(_el$19, "paddingLeft", 2);
        _$insert(_el$20, () => props.error);
        _$effect(_$p => _$setProp(_el$20, "fg", props.errorColor, _$p));
        return _el$19;
      }
    }), null);
    _$effect(_p$ => {
      var _v$19 = props.onMouseOver,
        _v$20 = props.onMouseOut,
        _v$21 = props.onMouseUp;
      _v$19 !== _p$.e && (_p$.e = _$setProp(_el$16, "onMouseOver", _v$19, _p$.e));
      _v$20 !== _p$.t && (_p$.t = _$setProp(_el$16, "onMouseOut", _v$20, _p$.t));
      _v$21 !== _p$.a && (_p$.a = _$setProp(_el$16, "onMouseUp", _v$21, _p$.a));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined
    });
    return _el$16;
  })();
}
function InlineToolLabel(props) {
  return (() => {
    var _el$23 = _$createElement("box"),
      _el$24 = _$createElement("text");
    _$insertNode(_el$23, _el$24);
    _$setProp(_el$23, "flexDirection", "row");
    _$setProp(_el$23, "flexWrap", "wrap");
    _$setProp(_el$23, "columnGap", 1);
    _$setProp(_el$23, "flexGrow", 1);
    _$setProp(_el$24, "maxWidth", "100%");
    _$setProp(_el$24, "flexShrink", 0);
    _$insert(_el$24, () => props.children);
    _$insert(_el$23, () => props.status, null);
    _$effect(_p$ => {
      var _v$24 = props.color,
        _v$25 = props.denied ? TextAttributes.STRIKETHROUGH : undefined;
      _v$24 !== _p$.e && (_p$.e = _$setProp(_el$24, "fg", _v$24, _p$.e));
      _v$25 !== _p$.t && (_p$.t = _$setProp(_el$24, "attributes", _v$25, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$23;
  })();
}