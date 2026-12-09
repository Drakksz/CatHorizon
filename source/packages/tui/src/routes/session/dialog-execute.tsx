import { memo as _$memo } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { TextAttributes } from "@opentui/core";
import { useTerminalDimensions } from "@opentui/solid";
import { createMemo, createSignal, onCleanup, Show } from "solid-js";
import stripAnsi from "strip-ansi";
import { useConfig } from "../../config";
import { useClipboard } from "../../context/clipboard";
import { Keymap } from "../../context/keymap";
import { useTheme, useThemes } from "../../context/theme";
import { DIALOG_INSET, DialogBleed, DialogFooter, DialogHeader, DialogLayout, dialogWidth, useDialog } from "../../ui/dialog";
import { useToast } from "../../ui/toast";
import { Locale } from "../../util/locale";
import { getScrollAcceleration } from "../../util/scroll";
import { formatExecuteOutput } from "@opencode/util/execute-output";

// The part is the live store object, so the dialog follows the tool while child
// calls stream and the output arrives.
export function DialogExecute(props) {
  const dialog = useDialog();
  const clipboard = useClipboard();
  const toast = useToast();
  const theme = useTheme().surface("dialog");
  const contentTheme = useTheme();
  const dimensions = useTerminalDimensions();
  const config = useConfig().data;
  const [copied, setCopied] = createSignal();
  const maxHeight = createMemo(() => Math.max(3, Math.floor(dimensions().height * 0.7) - 6));
  let scroll;
  dialog.setSize("xlarge");
  dialog.setCentered(true);
  const code = createMemo(() => executeCode(props.part.state.input));
  const text = createMemo(() => outputText(props.part.state));
  const highlighted = createMemo(() => {
    const value = text();
    return value ? highlightedOutput(value) : undefined;
  });
  const failed = createMemo(() => {
    const state = props.part.state;
    if (state.status === "error") return true;
    if (state.status === "streaming") return false;
    return state.metadata?.error === true;
  });
  // Both blocks share one gutter width so their content starts on the same column.
  const digits = createMemo(() => String(Math.max(lineCount(code()), lineCount(highlighted()?.json), 1)).length);
  // Code and JSON wrap by character, so the content height is known up front.
  // Sizing synchronously lets the dialog open complete instead of growing over frames.
  const height = createMemo(() => {
    const width = Math.max(20, Math.min(dialogWidth(dialog.size), dimensions().width - 2) - DIALOG_INSET * 2);
    const codeWidth = Math.max(1, width - digits() - 1);
    const body = highlighted();
    const outputRows = body ? wrappedRows(body.json, codeWidth) + wrappedRows(body.rest, codeWidth) : wrappedRows(text(), width) || 1;
    return Math.min(maxHeight(), (wrappedRows(code(), codeWidth) || 1) + outputRows + 5);
  });
  const status = createMemo(() => {
    const state = props.part.state;
    if (state.status === "streaming") return "Receiving code…";
    if (state.status === "running") return "Running";
    const duration = props.part.time.completed ? ` · ${Locale.duration(props.part.time.completed - (props.part.time.ran ?? props.part.time.created))}` : "";
    if (failed()) return `Failed${duration}`;
    return `Completed${duration}`;
  });
  const copy = kind => {
    const value = kind === "code" ? code() : text();
    if (!value) return;
    void clipboard.write(value).then(() => setCopied(kind)).catch(toast.error);
  };
  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [{
      bind: "up",
      title: "Scroll up",
      group: "Execute",
      run: () => scroll?.scrollBy(-1)
    }, {
      bind: "down",
      title: "Scroll down",
      group: "Execute",
      run: () => scroll?.scrollBy(1)
    }, {
      bind: "pageup",
      title: "Previous page",
      group: "Execute",
      run: () => scroll?.scrollBy(-maxHeight())
    }, {
      bind: "pagedown",
      title: "Next page",
      group: "Execute",
      run: () => scroll?.scrollBy(maxHeight())
    }, {
      bind: "home",
      title: "Scroll to code",
      group: "Execute",
      run: () => scroll?.scrollTo(0)
    }, {
      bind: "end",
      title: "Scroll to output",
      group: "Execute",
      run: () => scroll?.scrollTo(Infinity)
    }, {
      bind: "c",
      title: "Copy code",
      group: "Execute",
      run: () => copy("code")
    }, {
      bind: "o",
      title: "Copy output",
      group: "Execute",
      run: () => copy("output")
    }]
  }));
  const copyActions = () => [copied() === "code" ? {
    title: "✓ copied",
    color: theme.text.feedback.success.base,
    onTrigger: () => copy("code")
  } : {
    title: "copy code",
    key: "c",
    onTrigger: () => copy("code")
  }, copied() === "output" ? {
    title: "✓ copied",
    color: theme.text.feedback.success.base,
    onTrigger: () => copy("output")
  } : {
    title: "copy output",
    key: "o",
    onTrigger: () => copy("output")
  }];
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        gap: 2,
        get titleView() {
          return (() => {
            var _el$0 = _$createElement("text");
            _$insertNode(_el$0, _$createTextNode(`execute`));
            _$setProp(_el$0, "flexGrow", 1);
            _$effect(_p$ => {
              var _v$8 = theme.text.base,
                _v$9 = TextAttributes.BOLD;
              _v$8 !== _p$.e && (_p$.e = _$setProp(_el$0, "fg", _v$8, _p$.e));
              _v$9 !== _p$.t && (_p$.t = _$setProp(_el$0, "attributes", _v$9, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$0;
          })();
        },
        get children() {
          var _el$9 = _$createElement("text");
          _$insert(_el$9, status);
          _$effect(_$p => _$setProp(_el$9, "fg", failed() ? theme.text.feedback.error.base : theme.text.muted, _$p));
          return _el$9;
        }
      });
    },
    get footer() {
      return {
        actions: {
          primary: copyActions()
        }
      };
    },
    footerGap: 0,
    get legacyFooter() {
      return _$createComponent(DialogFooter, {
        get actions() {
          return {
            secondary: [{
              title: "scroll",
              key: "↑/↓"
            }, ...copyActions(), {
              title: "back",
              key: "esc",
              onTrigger: () => dialog.clear()
            }]
          };
        }
      });
    },
    get children() {
      return _$createComponent(DialogBleed, {
        get children() {
          var _el$ = _$createElement("scrollbox"),
            _el$2 = _$createElement("box"),
            _el$3 = _$createElement("box"),
            _el$4 = _$createElement("text"),
            _el$6 = _$createElement("box"),
            _el$7 = _$createElement("text");
          _$insertNode(_el$, _el$2);
          _$use(value => scroll = value, _el$);
          _$setProp(_el$, "id", "execute-detail-scroll");
          _$setProp(_el$, "contentOptions", {
            minHeight: 0
          });
          _$setProp(_el$, "scrollbarOptions", {
            visible: false
          });
          _$insertNode(_el$2, _el$3);
          _$insertNode(_el$2, _el$6);
          _$setProp(_el$2, "gap", 1);
          _$setProp(_el$2, "paddingLeft", DIALOG_INSET);
          _$setProp(_el$2, "paddingRight", DIALOG_INSET);
          _$setProp(_el$2, "paddingTop", 1);
          _$setProp(_el$2, "paddingBottom", 1);
          _$insertNode(_el$3, _el$4);
          _$insertNode(_el$4, _$createTextNode(`Code`));
          _$insert(_el$3, _$createComponent(Show, {
            get when() {
              return code();
            },
            get fallback() {
              return (() => {
                var _el$10 = _$createElement("text");
                _$insertNode(_el$10, _$createTextNode(`Waiting for code…`));
                _$effect(_$p => _$setProp(_el$10, "fg", contentTheme.text.muted, _$p));
                return _el$10;
              })();
            },
            children: value => _$createComponent(GutteredCode, {
              get content() {
                return value();
              },
              filetype: "typescript",
              get digits() {
                return digits();
              }
            })
          }), null);
          _$insertNode(_el$6, _el$7);
          _$insertNode(_el$7, _$createTextNode(`Output`));
          _$insert(_el$6, _$createComponent(Show, {
            get when() {
              return highlighted();
            },
            get fallback() {
              return (() => {
                var _el$12 = _$createElement("text");
                _$setProp(_el$12, "wrapMode", "word");
                _$insert(_el$12, () => text() ?? (props.part.state.status === "completed" ? "No output" : "Waiting for output…"));
                _$effect(_$p => _$setProp(_el$12, "fg", text() ? failed() ? contentTheme.text.feedback.error.base : contentTheme.text.base : contentTheme.text.muted, _$p));
                return _el$12;
              })();
            },
            children: body => [_$createComponent(GutteredCode, {
              get content() {
                return body().json;
              },
              filetype: "json",
              get digits() {
                return digits();
              }
            }), _$createComponent(Show, {
              get when() {
                return body().rest;
              },
              children: rest => (() => {
                var _el$13 = _$createElement("box"),
                  _el$14 = _$createElement("text");
                _$insertNode(_el$13, _el$14);
                _$setProp(_el$14, "wrapMode", "word");
                _$insert(_el$14, rest);
                _$effect(_p$ => {
                  var _v$0 = digits() + 1,
                    _v$1 = failed() ? contentTheme.text.feedback.error.base : contentTheme.text.base;
                  _v$0 !== _p$.e && (_p$.e = _$setProp(_el$13, "paddingLeft", _v$0, _p$.e));
                  _v$1 !== _p$.t && (_p$.t = _$setProp(_el$14, "fg", _v$1, _p$.t));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined
                });
                return _el$13;
              })()
            })]
          }), null);
          _$effect(_p$ => {
            var _v$ = height(),
              _v$2 = contentTheme.background.raised.high,
              _v$3 = getScrollAcceleration(config),
              _v$4 = contentTheme.text.muted,
              _v$5 = TextAttributes.BOLD,
              _v$6 = contentTheme.text.muted,
              _v$7 = TextAttributes.BOLD;
            _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "height", _v$, _p$.e));
            _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "backgroundColor", _v$2, _p$.t));
            _v$3 !== _p$.a && (_p$.a = _$setProp(_el$, "scrollAcceleration", _v$3, _p$.a));
            _v$4 !== _p$.o && (_p$.o = _$setProp(_el$4, "fg", _v$4, _p$.o));
            _v$5 !== _p$.i && (_p$.i = _$setProp(_el$4, "attributes", _v$5, _p$.i));
            _v$6 !== _p$.n && (_p$.n = _$setProp(_el$7, "fg", _v$6, _p$.n));
            _v$7 !== _p$.s && (_p$.s = _$setProp(_el$7, "attributes", _v$7, _p$.s));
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
          return _el$;
        }
      });
    }
  });
}
function executeCode(input) {
  if (typeof input === "string") return;
  return typeof input.code === "string" && input.code ? input.code : undefined;
}
function outputText(state) {
  if (state.status === "error") return stripAnsi(state.error.message) || undefined;
  if (state.status !== "completed") return;
  const text = stripAnsi(state.content.flatMap(item => item.type === "text" ? [item.text] : []).join("\n").trim());
  return text || undefined;
}

// A JSON result shows indented and highlighted, with any "Warnings:" and "Logs:" sections below it.
function highlightedOutput(text) {
  const formatted = formatExecuteOutput(text);
  if (formatted.json === undefined) return;
  return {
    json: formatted.json,
    rest: formatted.rest
  };
}
function lineCount(text) {
  return text ? text.split("\n").length : 0;
}
function wrappedRows(text, width) {
  if (!text) return 0;
  return text.split("\n").reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / width)), 0);
}

// `<line_number>` right-aligns digits in a gutter sized to that block alone, so
// the column "1" starts on depends on the line count and differs between calls.
// One shared left-aligned gutter keeps the title and every line number on the
// same column, and keeps code and output on one content column. The gutter
// follows the wrapped layout so continuation rows stay unnumbered.
function GutteredCode(props) {
  const theme = useTheme();
  const syntax = useThemes().currentSyntax;
  const [info, setInfo] = createSignal();
  const gutter = createMemo(() => {
    const sources = info()?.lineSources ?? props.content.split("\n").map((_, index) => index);
    return sources.map((source, index) => (sources[index - 1] === source ? "" : String(source + 1)).padEnd(props.digits)).join("\n");
  });
  const track = block => {
    const update = () => setInfo({
      ...block.lineInfo
    });
    block.on("line-info-change", update);
    onCleanup(() => block.off("line-info-change", update));
  };
  return (() => {
    var _el$15 = _$createElement("box"),
      _el$16 = _$createElement("text"),
      _el$17 = _$createElement("box"),
      _el$18 = _$createElement("code");
    _$insertNode(_el$15, _el$16);
    _$insertNode(_el$15, _el$17);
    _$setProp(_el$15, "flexDirection", "row");
    _$setProp(_el$15, "gap", 1);
    _$setProp(_el$15, "width", "100%");
    _$setProp(_el$16, "flexShrink", 0);
    _$insert(_el$16, gutter);
    _$insertNode(_el$17, _el$18);
    _$setProp(_el$17, "flexGrow", 1);
    _$setProp(_el$17, "flexShrink", 1);
    _$setProp(_el$17, "minWidth", 0);
    _$use(track, _el$18);
    _$setProp(_el$18, "width", "100%");
    _$setProp(_el$18, "conceal", false);
    _$setProp(_el$18, "wrapMode", "char");
    _$effect(_p$ => {
      var _v$10 = theme.text.muted,
        _v$11 = props.digits,
        _v$12 = theme.text.base,
        _v$13 = props.filetype,
        _v$14 = syntax(),
        _v$15 = props.content;
      _v$10 !== _p$.e && (_p$.e = _$setProp(_el$16, "fg", _v$10, _p$.e));
      _v$11 !== _p$.t && (_p$.t = _$setProp(_el$16, "width", _v$11, _p$.t));
      _v$12 !== _p$.a && (_p$.a = _$setProp(_el$18, "fg", _v$12, _p$.a));
      _v$13 !== _p$.o && (_p$.o = _$setProp(_el$18, "filetype", _v$13, _p$.o));
      _v$14 !== _p$.i && (_p$.i = _$setProp(_el$18, "syntaxStyle", _v$14, _p$.i));
      _v$15 !== _p$.n && (_p$.n = _$setProp(_el$18, "content", _v$15, _p$.n));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined
    });
    return _el$15;
  })();
}