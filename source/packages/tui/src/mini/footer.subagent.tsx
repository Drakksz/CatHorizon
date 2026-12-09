import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
/** @jsxImportSource @opentui/solid */

import { useKeyboard, useTerminalDimensions } from "@opentui/solid";
import "../component/spinner-renderable";
import { Show, createMemo, createSignal, indexArray } from "solid-js";
import { SPINNER_FRAMES } from "../component/spinner-frames";
import { RunEntryContent, separatorRows } from "./scrollback.writer";
import { stringWidth } from "../util/string-width";
import { footerMenuText } from "./footer.menu";
export const SUBAGENT_INSPECTOR_ROWS = 14;
function statusColor(theme, status) {
  if (status === "completed") {
    return theme.success;
  }
  if (status === "cancelled") {
    return theme.muted;
  }
  if (status === "error") {
    return theme.error;
  }
  return theme.running;
}
function statusIcon(status, mono) {
  if (status === "completed") {
    return mono ? "*" : "●";
  }
  if (status === "cancelled") {
    return mono ? "-" : "○";
  }
  if (status === "error") {
    return mono ? "!" : "◍";
  }
  return mono ? "." : "◔";
}
export function RunFooterSubagentBody(props) {
  const dims = useTerminalDimensions();
  const [size, setSize] = createSignal(dims());
  const width = () => size().width;
  const compact = () => width() < 56 || size().height < 12;
  const theme = createMemo(() => props.theme());
  const footer = createMemo(() => theme().footer);
  const tab = createMemo(() => props.tab());
  const commits = createMemo(() => props.detail()?.commits ?? []);
  const scrollbar = createMemo(() => ({
    trackOptions: {
      backgroundColor: footer().surface,
      foregroundColor: footer().line
    },
    visible: !props.mono
  }));
  const title = createMemo(() => {
    const current = tab();
    if (!current) {
      return "";
    }
    return current.description || current.title || current.label;
  });
  const subtitle = createMemo(() => {
    const current = tab();
    if (!current || title() === current.label) {
      return "";
    }
    return current.label;
  });
  const rows = indexArray(commits, (commit, index) => (() => {
    var _el$ = _$createElement("box");
    _$setProp(_el$, "flexDirection", "column");
    _$setProp(_el$, "gap", 0);
    _$setProp(_el$, "flexShrink", 0);
    _$insert(_el$, (() => {
      var _c$ = _$memo(() => !!(index > 0 && separatorRows(commits()[index - 1], commit()) > 0));
      return () => _c$() ? (() => {
        var _el$2 = _$createElement("box");
        _$setProp(_el$2, "height", 1);
        _$setProp(_el$2, "flexShrink", 0);
        return _el$2;
      })() : null;
    })(), null);
    _$insert(_el$, _$createComponent(RunEntryContent, {
      get commit() {
        return commit();
      },
      get theme() {
        return theme();
      },
      get opts() {
        return {
          shellOutput: props.shellOutput?.() ?? true,
          mono: props.mono
        };
      }
    }), null);
    return _el$;
  })());
  let scroll;
  const interruptHint = createMemo(() => {
    if (tab()?.status !== "running") return undefined;
    return props.interrupt?.();
  });
  const count = () => props.total() > 1 && props.index() > 0 ? `${props.index()} of ${props.total()}` : "";
  const headerControlsWidth = () => (interruptHint() ? stringWidth(`${interruptHint()} interrupt`) + 1 : 0) + (count() ? stringWidth(count()) + 1 : 0);
  const headerControls = () => !compact() && stringWidth(title()) + 2 + headerControlsWidth() <= width() - 4;
  const titleWidth = () => Math.max(1, width() - (compact() ? 2 : 6) - (headerControls() ? headerControlsWidth() : 0));
  useKeyboard(event => {
    if (!props.active()) {
      return;
    }
    if (event.name === "escape") {
      event.preventDefault();
      props.onClose();
      return;
    }
    if (event.name === "tab" && !event.shift) {
      event.preventDefault();
      props.onCycle(1);
      return;
    }
    if (event.name === "up" || event.name === "k") {
      event.preventDefault();
      scroll?.scrollBy(-1);
      return;
    }
    if (event.name === "down" || event.name === "j") {
      event.preventDefault();
      scroll?.scrollBy(1);
      return;
    }
    if (event.name === "pageup" || event.name === "pagedown") {
      event.preventDefault();
      scroll?.scrollBy(event.name === "pageup" ? -1 : 1, "viewport");
    }
  });
  return (() => {
    var _el$3 = _$createElement("box"),
      _el$4 = _$createElement("scrollbox"),
      _el$5 = _$createElement("box");
    _$insertNode(_el$3, _el$4);
    _$setProp(_el$3, "width", "100%");
    _$setProp(_el$3, "height", "100%");
    _$setProp(_el$3, "minHeight", 0);
    _$setProp(_el$3, "flexDirection", "column");
    _$setProp(_el$3, "onSizeChange", function () {
      setSize({
        width: this.width,
        height: this.height
      });
    });
    _$insert(_el$3, _$createComponent(Show, {
      get when() {
        return tab();
      },
      children: current => (() => {
        var _el$12 = _$createElement("box"),
          _el$13 = _$createElement("text");
        _$insertNode(_el$12, _el$13);
        _$setProp(_el$12, "width", "100%");
        _$setProp(_el$12, "flexDirection", "row");
        _$setProp(_el$12, "gap", 1);
        _$setProp(_el$12, "flexShrink", 0);
        _$insert(_el$12, (() => {
          var _c$3 = _$memo(() => current().status === "running");
          return () => _c$3() ? (() => {
            var _el$15 = _$createElement("box"),
              _el$16 = _$createElement("spinner");
            _$insertNode(_el$15, _el$16);
            _$setProp(_el$15, "flexShrink", 0);
            _$effect(_p$ => {
              var _v$11 = props.mono ? ["-", "\\", "|", "/"] : SPINNER_FRAMES,
                _v$12 = props.mono ? 160 : 80,
                _v$13 = statusColor(footer(), current().status);
              _v$11 !== _p$.e && (_p$.e = _$setProp(_el$16, "frames", _v$11, _p$.e));
              _v$12 !== _p$.t && (_p$.t = _$setProp(_el$16, "interval", _v$12, _p$.t));
              _v$13 !== _p$.a && (_p$.a = _$setProp(_el$16, "color", _v$13, _p$.a));
              return _p$;
            }, {
              e: undefined,
              t: undefined,
              a: undefined
            });
            return _el$15;
          })() : (() => {
            var _el$17 = _$createElement("text");
            _$setProp(_el$17, "wrapMode", "none");
            _$setProp(_el$17, "truncate", true);
            _$setProp(_el$17, "flexShrink", 0);
            _$insert(_el$17, () => statusIcon(current().status, props.mono ?? false));
            _$effect(_$p => _$setProp(_el$17, "fg", statusColor(footer(), current().status), _$p));
            return _el$17;
          })();
        })(), _el$13);
        _$setProp(_el$13, "wrapMode", "none");
        _$setProp(_el$13, "flexGrow", 1);
        _$setProp(_el$13, "flexShrink", 1);
        _$insert(_el$13, () => footerMenuText(title(), titleWidth(), props.mono), null);
        _$insert(_el$13, _$createComponent(Show, {
          get when() {
            return _$memo(() => subtitle().length > 0)() && titleWidth() >= stringWidth(title()) + stringWidth(subtitle()) + 2;
          },
          get children() {
            var _el$14 = _$createElement("span");
            _$insert(_el$14, () => "  " + subtitle());
            _$effect(_$p => _$setProp(_el$14, "style", {
              fg: footer().muted
            }, _$p));
            return _el$14;
          }
        }), null);
        _$insert(_el$12, _$createComponent(Show, {
          get when() {
            return headerControls();
          },
          get children() {
            return [_$createComponent(Show, {
              get when() {
                return interruptHint();
              },
              children: hint => (() => {
                var _el$18 = _$createElement("text"),
                  _el$19 = _$createTextNode(` interrupt`);
                _$insertNode(_el$18, _el$19);
                _$setProp(_el$18, "wrapMode", "none");
                _$setProp(_el$18, "flexShrink", 0);
                _$insert(_el$18, hint, _el$19);
                _$effect(_$p => _$setProp(_el$18, "fg", footer().muted, _$p));
                return _el$18;
              })()
            }), _$createComponent(Show, {
              get when() {
                return count();
              },
              children: value => (() => {
                var _el$20 = _$createElement("text");
                _$setProp(_el$20, "wrapMode", "none");
                _$setProp(_el$20, "flexShrink", 0);
                _$insert(_el$20, value);
                _$effect(_$p => _$setProp(_el$20, "fg", footer().muted, _$p));
                return _el$20;
              })()
            })];
          }
        }), null);
        _$effect(_p$ => {
          var _v$0 = compact() ? 1 : 2,
            _v$1 = compact() ? 0 : 1,
            _v$10 = footer().text;
          _v$0 !== _p$.e && (_p$.e = _$setProp(_el$12, "height", _v$0, _p$.e));
          _v$1 !== _p$.t && (_p$.t = _$setProp(_el$12, "paddingBottom", _v$1, _p$.t));
          _v$10 !== _p$.a && (_p$.a = _$setProp(_el$13, "fg", _v$10, _p$.a));
          return _p$;
        }, {
          e: undefined,
          t: undefined,
          a: undefined
        });
        return _el$12;
      })()
    }), _el$4);
    _$insertNode(_el$4, _el$5);
    _$use(item => {
      scroll = item;
    }, _el$4);
    _$setProp(_el$4, "width", "100%");
    _$setProp(_el$4, "flexGrow", 1);
    _$setProp(_el$4, "minHeight", 0);
    _$setProp(_el$4, "stickyScroll", true);
    _$setProp(_el$4, "stickyStart", "bottom");
    _$setProp(_el$5, "width", "100%");
    _$setProp(_el$5, "flexDirection", "column");
    _$setProp(_el$5, "gap", 0);
    _$setProp(_el$5, "flexShrink", 0);
    _$insert(_el$5, (() => {
      var _c$2 = _$memo(() => commits().length > 0);
      return () => _c$2() ? rows() : (() => {
        var _el$21 = _$createElement("text");
        _$insertNode(_el$21, _$createTextNode(`No subagent activity yet`));
        _$setProp(_el$21, "width", "100%");
        _$setProp(_el$21, "wrapMode", "word");
        _$setProp(_el$21, "flexShrink", 0);
        _$effect(_$p => _$setProp(_el$21, "fg", footer().muted, _$p));
        return _el$21;
      })();
    })());
    _$insert(_el$3, _$createComponent(Show, {
      get when() {
        return !headerControls();
      },
      get children() {
        var _el$6 = _$createElement("box"),
          _el$7 = _$createElement("text");
        _$insertNode(_el$6, _el$7);
        _$setProp(_el$6, "width", "100%");
        _$setProp(_el$6, "flexDirection", "row");
        _$setProp(_el$6, "flexWrap", "wrap");
        _$setProp(_el$6, "columnGap", 1);
        _$setProp(_el$6, "flexShrink", 0);
        _$insertNode(_el$7, _$createTextNode(`esc back`));
        _$setProp(_el$7, "height", 1);
        _$setProp(_el$7, "wrapMode", "none");
        _$setProp(_el$7, "flexShrink", 0);
        _$insert(_el$6, _$createComponent(Show, {
          get when() {
            return interruptHint();
          },
          children: hint => (() => {
            var _el$23 = _$createElement("text"),
              _el$24 = _$createTextNode(` `);
            _$insertNode(_el$23, _el$24);
            _$setProp(_el$23, "maxWidth", "100%");
            _$setProp(_el$23, "wrapMode", "word");
            _$setProp(_el$23, "flexShrink", 0);
            _$insert(_el$23, hint, _el$24);
            _$insert(_el$23, () => width() >= stringWidth(hint()) + 10 ? "interrupt" : "stop", null);
            _$effect(_$p => _$setProp(_el$23, "fg", footer().actionSecondaryText, _$p));
            return _el$23;
          })()
        }), null);
        _$insert(_el$6, _$createComponent(Show, {
          get when() {
            return width() >= 56;
          },
          get children() {
            return [(() => {
              var _el$9 = _$createElement("text");
              _$insertNode(_el$9, _$createTextNode(`pgup/pgdn scroll`));
              _$setProp(_el$9, "height", 1);
              _$setProp(_el$9, "wrapMode", "none");
              _$setProp(_el$9, "flexShrink", 0);
              _$effect(_$p => _$setProp(_el$9, "fg", footer().muted, _$p));
              return _el$9;
            })(), _$createComponent(Show, {
              get when() {
                return _$memo(() => props.total() > 1)() && props.index() > 0;
              },
              get children() {
                var _el$1 = _$createElement("text"),
                  _el$10 = _$createTextNode(`tab next `),
                  _el$11 = _$createTextNode(`/`);
                _$insertNode(_el$1, _el$10);
                _$insertNode(_el$1, _el$11);
                _$setProp(_el$1, "height", 1);
                _$setProp(_el$1, "wrapMode", "none");
                _$setProp(_el$1, "flexShrink", 0);
                _$setProp(_el$1, "onMouseUp", () => props.onCycle(1));
                _$insert(_el$1, () => props.index(), _el$11);
                _$insert(_el$1, () => props.total(), null);
                _$effect(_$p => _$setProp(_el$1, "fg", footer().actionSecondaryText, _$p));
                return _el$1;
              }
            })];
          }
        }), null);
        _$effect(_p$ => {
          var _v$ = footer().actionSecondaryText,
            _v$2 = props.onClose;
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$7, "fg", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$7, "onMouseUp", _v$2, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$6;
      }
    }), null);
    _$effect(_p$ => {
      var _v$3 = footer().surface,
        _v$4 = compact() ? 0 : 1,
        _v$5 = compact() ? 0 : 1,
        _v$6 = compact() ? 0 : 3,
        _v$7 = compact() ? 0 : 1,
        _v$8 = scrollbar(),
        _v$9 = {
          paddingRight: props.mono ? 0 : 1
        };
      _v$3 !== _p$.e && (_p$.e = _$setProp(_el$3, "backgroundColor", _v$3, _p$.e));
      _v$4 !== _p$.t && (_p$.t = _$setProp(_el$3, "paddingTop", _v$4, _p$.t));
      _v$5 !== _p$.a && (_p$.a = _$setProp(_el$3, "paddingLeft", _v$5, _p$.a));
      _v$6 !== _p$.o && (_p$.o = _$setProp(_el$3, "paddingRight", _v$6, _p$.o));
      _v$7 !== _p$.i && (_p$.i = _$setProp(_el$3, "paddingBottom", _v$7, _p$.i));
      _v$8 !== _p$.n && (_p$.n = _$setProp(_el$4, "verticalScrollbarOptions", _v$8, _p$.n));
      _v$9 !== _p$.s && (_p$.s = _$setProp(_el$4, "viewportOptions", _v$9, _p$.s));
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
    return _el$3;
  })();
}