import { createTextNode as _$createTextNode } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createScrollbackWriter, useRenderer } from "@opentui/solid";
import { TextAttributes, TextRenderable } from "@opentui/core";
import { For, Match, Switch, createMemo, onCleanup } from "solid-js";
import { entryBody, entryFlags } from "./entry.body";
import { monoMarkdownRenderable, monoMarkdownTableOptions } from "./mono";
import { entryColor, entryLook, entrySyntax } from "./scrollback.shared";
import { toolFiletype, toolStructuredFinal } from "./tool";
import { RUN_THEME_FALLBACK, transparent } from "./theme";
import { todoMarker } from "../util/todo";
import { PatchDiff } from "../component/patch-diff";
export function entryGroupKey(commit) {
  if (!commit.partID) {
    return undefined;
  }
  const part = `${commit.messageID ?? ""}\u0000${commit.partID}`;
  if (toolStructuredFinal(commit)) {
    return `tool:${part}:final`;
  }
  return `${commit.kind}:${part}`;
}
export function sameEntryGroup(left, right) {
  if (!left) {
    return false;
  }
  const current = entryGroupKey(left);
  const next = entryGroupKey(right);
  return Boolean(current && next && current === next);
}
function entryLayout(commit, body = entryBody(commit)) {
  if (commit.image) return "block";
  if (commit.kind === "tool") {
    if (body.type === "structured" || body.type === "markdown") {
      return "block";
    }
    if (commit.phase === "progress" && commit.toolState === "completed" && body.type === "text" && body.content.includes("\n")) {
      return "block";
    }
    return "inline";
  }
  return "block";
}
export function separatorRows(prev, next, body = entryBody(next)) {
  if (!prev || sameEntryGroup(prev, next)) {
    return 0;
  }
  if (entryLayout(prev) === "inline" && entryLayout(next, body) === "inline") {
    return 0;
  }
  return 1;
}
export function RunEntryContent(props) {
  const renderer = useRenderer();
  const borrowers = [];
  let fallback;
  const theme = createMemo(() => props.theme ?? RUN_THEME_FALLBACK);
  const body = createMemo(() => props.body ?? entryBody(props.commit, props.opts));
  const style = createMemo(() => entryLook(props.commit, theme().entry));
  const syntax = () => theme().block.syntax ?? (fallback ??= entrySyntax(RUN_THEME_FALLBACK, renderer.nativeScene));
  onCleanup(() => {
    if (!fallback) return;
    // Solid defers removed-node destruction; release borrowers before their fallback style.
    borrowers.forEach(node => node.destroyRecursively());
    fallback.destroy();
  });
  const color = createMemo(() => entryColor(props.commit, theme()));
  const suppressBackgrounds = createMemo(() => props.opts?.suppressBackgrounds === true);
  const diffBg = color => suppressBackgrounds() ? transparent : color;
  const streaming = createMemo(() => props.commit.phase === "progress");
  const text = createMemo(() => {
    const next = body();
    return next.type === "text" ? next : undefined;
  });
  const code = createMemo(() => {
    const next = body();
    return next.type === "code" ? next : undefined;
  });
  const structured = createMemo(() => {
    const next = body();
    return next.type === "structured" ? next.snapshot : undefined;
  });
  const markdown = createMemo(() => {
    const next = body();
    return next.type === "markdown" ? next : undefined;
  });
  const code_snapshot = createMemo(() => {
    const next = structured();
    return next?.kind === "code" ? next : undefined;
  });
  const diff_snapshot = createMemo(() => {
    const next = structured();
    return next?.kind === "diff" ? next : undefined;
  });
  const task_snapshot = createMemo(() => {
    const next = structured();
    return next?.kind === "task" ? next : undefined;
  });
  const todo_snapshot = createMemo(() => {
    const next = structured();
    return next?.kind === "todo" ? next : undefined;
  });
  const todoColor = status => {
    if (status === "in_progress") return theme().block.warning;
    if (status === "cancelled") return theme().block.faint;
    return theme().block.muted;
  };
  const question_snapshot = createMemo(() => {
    const next = structured();
    return next?.kind === "question" ? next : undefined;
  });
  return _$createComponent(Switch, {
    fallback: null,
    get children() {
      return [_$createComponent(Match, {
        get when() {
          return props.commit.compaction;
        },
        get children() {
          var _el$ = _$createElement("box"),
            _el$2 = _$createElement("box"),
            _el$3 = _$createElement("box"),
            _el$4 = _$createElement("text"),
            _el$5 = _$createElement("box");
          _$insertNode(_el$, _el$2);
          _$insertNode(_el$, _el$3);
          _$insertNode(_el$, _el$5);
          _$setProp(_el$, "width", "100%");
          _$setProp(_el$, "flexDirection", "row");
          _$setProp(_el$, "alignItems", "center");
          _$setProp(_el$2, "border", ["top"]);
          _$setProp(_el$2, "flexGrow", 1);
          _$insertNode(_el$3, _el$4);
          _$setProp(_el$3, "paddingLeft", 1);
          _$setProp(_el$3, "paddingRight", 1);
          _$insert(_el$4, () => props.commit.text);
          _$setProp(_el$5, "border", ["top"]);
          _$setProp(_el$5, "flexGrow", 1);
          _$effect(_p$ => {
            var _v$ = theme().block.muted,
              _v$2 = theme().block.muted,
              _v$3 = theme().block.muted;
            _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "borderColor", _v$, _p$.e));
            _v$2 !== _p$.t && (_p$.t = _$setProp(_el$4, "fg", _v$2, _p$.t));
            _v$3 !== _p$.a && (_p$.a = _$setProp(_el$5, "borderColor", _v$3, _p$.a));
            return _p$;
          }, {
            e: undefined,
            t: undefined,
            a: undefined
          });
          return _el$;
        }
      }), _$createComponent(Match, {
        get when() {
          return text();
        },
        get children() {
          var _el$6 = _$createElement("text");
          _$setProp(_el$6, "width", "100%");
          _$setProp(_el$6, "wrapMode", "word");
          _$insert(_el$6, () => text().content);
          _$effect(_p$ => {
            var _v$4 = style().fg,
              _v$5 = style().attrs;
            _v$4 !== _p$.e && (_p$.e = _$setProp(_el$6, "fg", _v$4, _p$.e));
            _v$5 !== _p$.t && (_p$.t = _$setProp(_el$6, "attributes", _v$5, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$6;
        }
      }), _$createComponent(Match, {
        get when() {
          return code();
        },
        get children() {
          var _el$7 = _$createElement("code");
          _$use(node => borrowers.push(node), _el$7);
          _$setProp(_el$7, "width", "100%");
          _$setProp(_el$7, "wrapMode", "word");
          _$setProp(_el$7, "drawUnstyledText", false);
          _$effect(_p$ => {
            var _v$6 = code().filetype,
              _v$7 = streaming(),
              _v$8 = syntax(),
              _v$9 = code().content,
              _v$0 = color();
            _v$6 !== _p$.e && (_p$.e = _$setProp(_el$7, "filetype", _v$6, _p$.e));
            _v$7 !== _p$.t && (_p$.t = _$setProp(_el$7, "streaming", _v$7, _p$.t));
            _v$8 !== _p$.a && (_p$.a = _$setProp(_el$7, "syntaxStyle", _v$8, _p$.a));
            _v$9 !== _p$.o && (_p$.o = _$setProp(_el$7, "content", _v$9, _p$.o));
            _v$0 !== _p$.i && (_p$.i = _$setProp(_el$7, "fg", _v$0, _p$.i));
            return _p$;
          }, {
            e: undefined,
            t: undefined,
            a: undefined,
            o: undefined,
            i: undefined
          });
          return _el$7;
        }
      }), _$createComponent(Match, {
        get when() {
          return code_snapshot();
        },
        get children() {
          var _el$8 = _$createElement("box"),
            _el$9 = _$createElement("text"),
            _el$0 = _$createElement("box"),
            _el$1 = _$createElement("line_number"),
            _el$10 = _$createElement("code");
          _$insertNode(_el$8, _el$9);
          _$insertNode(_el$8, _el$0);
          _$setProp(_el$8, "width", "100%");
          _$setProp(_el$8, "flexDirection", "column");
          _$setProp(_el$8, "gap", 1);
          _$setProp(_el$9, "width", "100%");
          _$setProp(_el$9, "wrapMode", "word");
          _$insert(_el$9, () => code_snapshot().title);
          _$insertNode(_el$0, _el$1);
          _$setProp(_el$0, "width", "100%");
          _$setProp(_el$0, "paddingLeft", 1);
          _$insertNode(_el$1, _el$10);
          _$setProp(_el$1, "width", "100%");
          _$setProp(_el$1, "minWidth", 3);
          _$setProp(_el$1, "paddingRight", 1);
          _$use(node => borrowers.push(node), _el$10);
          _$setProp(_el$10, "width", "100%");
          _$setProp(_el$10, "wrapMode", "char");
          _$setProp(_el$10, "streaming", false);
          _$effect(_p$ => {
            var _v$1 = theme().block.muted,
              _v$10 = theme().block.muted,
              _v$11 = toolFiletype(code_snapshot().file),
              _v$12 = syntax(),
              _v$13 = code_snapshot().content,
              _v$14 = theme().block.text;
            _v$1 !== _p$.e && (_p$.e = _$setProp(_el$9, "fg", _v$1, _p$.e));
            _v$10 !== _p$.t && (_p$.t = _$setProp(_el$1, "fg", _v$10, _p$.t));
            _v$11 !== _p$.a && (_p$.a = _$setProp(_el$10, "filetype", _v$11, _p$.a));
            _v$12 !== _p$.o && (_p$.o = _$setProp(_el$10, "syntaxStyle", _v$12, _p$.o));
            _v$13 !== _p$.i && (_p$.i = _$setProp(_el$10, "content", _v$13, _p$.i));
            _v$14 !== _p$.n && (_p$.n = _$setProp(_el$10, "fg", _v$14, _p$.n));
            return _p$;
          }, {
            e: undefined,
            t: undefined,
            a: undefined,
            o: undefined,
            i: undefined,
            n: undefined
          });
          return _el$8;
        }
      }), _$createComponent(Match, {
        get when() {
          return diff_snapshot();
        },
        get children() {
          var _el$11 = _$createElement("box");
          _$setProp(_el$11, "width", "100%");
          _$setProp(_el$11, "flexDirection", "column");
          _$setProp(_el$11, "gap", 1);
          _$insert(_el$11, () => diff_snapshot().items.map(item => (() => {
            var _el$23 = _$createElement("box"),
              _el$24 = _$createElement("text");
            _$insertNode(_el$23, _el$24);
            _$setProp(_el$23, "width", "100%");
            _$setProp(_el$23, "flexDirection", "column");
            _$setProp(_el$23, "gap", 1);
            _$setProp(_el$24, "width", "100%");
            _$setProp(_el$24, "wrapMode", "word");
            _$insert(_el$24, () => item.title);
            _$insert(_el$23, (() => {
              var _c$3 = _$memo(() => !!item.diff.trim());
              return () => _c$3() ? (() => {
                var _el$25 = _$createElement("box");
                _$use(node => borrowers.push(node), _el$25);
                _$setProp(_el$25, "width", "100%");
                _$setProp(_el$25, "paddingLeft", 1);
                _$insert(_el$25, _$createComponent(PatchDiff, {
                  get diff() {
                    return item.diff;
                  },
                  get hunkFg() {
                    return theme().block.diffLineNumber;
                  },
                  view: "unified",
                  get filetype() {
                    return toolFiletype(item.file);
                  },
                  get syntaxStyle() {
                    return syntax();
                  },
                  showLineNumbers: true,
                  width: "100%",
                  wrapMode: "word",
                  get fg() {
                    return theme().block.text;
                  },
                  get addedBg() {
                    return diffBg(theme().block.diffAddedBg);
                  },
                  get removedBg() {
                    return diffBg(theme().block.diffRemovedBg);
                  },
                  get contextBg() {
                    return diffBg(theme().block.diffContextBg);
                  },
                  get addedSignColor() {
                    return theme().block.diffHighlightAdded;
                  },
                  get removedSignColor() {
                    return theme().block.diffHighlightRemoved;
                  },
                  get lineNumberFg() {
                    return theme().block.diffLineNumber;
                  },
                  get lineNumberBg() {
                    return diffBg(theme().block.diffContextBg);
                  },
                  get addedLineNumberBg() {
                    return diffBg(theme().block.diffAddedLineNumberBg);
                  },
                  get removedLineNumberBg() {
                    return diffBg(theme().block.diffRemovedLineNumberBg);
                  }
                }));
                return _el$25;
              })() : (() => {
                var _el$26 = _$createElement("text"),
                  _el$27 = _$createTextNode(`-`),
                  _el$28 = _$createTextNode(` line`);
                _$insertNode(_el$26, _el$27);
                _$insertNode(_el$26, _el$28);
                _$setProp(_el$26, "width", "100%");
                _$setProp(_el$26, "wrapMode", "word");
                _$insert(_el$26, () => item.deletions ?? 0, _el$28);
                _$insert(_el$26, () => item.deletions === 1 ? "" : "s", null);
                _$effect(_$p => _$setProp(_el$26, "fg", theme().block.diffRemoved, _$p));
                return _el$26;
              })();
            })(), null);
            _$effect(_$p => _$setProp(_el$24, "fg", theme().block.muted, _$p));
            return _el$23;
          })()));
          return _el$11;
        }
      }), _$createComponent(Match, {
        get when() {
          return task_snapshot();
        },
        get children() {
          var _el$12 = _$createElement("box"),
            _el$13 = _$createElement("text"),
            _el$14 = _$createElement("box");
          _$insertNode(_el$12, _el$13);
          _$insertNode(_el$12, _el$14);
          _$setProp(_el$12, "width", "100%");
          _$setProp(_el$12, "flexDirection", "column");
          _$setProp(_el$12, "gap", 1);
          _$setProp(_el$13, "width", "100%");
          _$setProp(_el$13, "wrapMode", "word");
          _$insert(_el$13, () => task_snapshot().title);
          _$setProp(_el$14, "width", "100%");
          _$setProp(_el$14, "flexDirection", "column");
          _$setProp(_el$14, "gap", 0);
          _$setProp(_el$14, "paddingLeft", 1);
          _$insert(_el$14, () => task_snapshot().rows.map(row => (() => {
            var _el$29 = _$createElement("text");
            _$setProp(_el$29, "width", "100%");
            _$setProp(_el$29, "wrapMode", "word");
            _$insert(_el$29, row);
            _$effect(_$p => _$setProp(_el$29, "fg", theme().block.text, _$p));
            return _el$29;
          })()), null);
          _$insert(_el$14, (() => {
            var _c$ = _$memo(() => !!task_snapshot().tail);
            return () => _c$() ? (() => {
              var _el$30 = _$createElement("text");
              _$setProp(_el$30, "width", "100%");
              _$setProp(_el$30, "wrapMode", "word");
              _$insert(_el$30, () => task_snapshot().tail);
              _$effect(_$p => _$setProp(_el$30, "fg", theme().block.muted, _$p));
              return _el$30;
            })() : null;
          })(), null);
          _$effect(_$p => _$setProp(_el$13, "fg", theme().block.muted, _$p));
          return _el$12;
        }
      }), _$createComponent(Match, {
        get when() {
          return todo_snapshot();
        },
        get children() {
          var _el$15 = _$createElement("box"),
            _el$16 = _$createElement("text"),
            _el$18 = _$createElement("box");
          _$insertNode(_el$15, _el$16);
          _$insertNode(_el$15, _el$18);
          _$setProp(_el$15, "width", "100%");
          _$setProp(_el$15, "flexDirection", "column");
          _$setProp(_el$15, "gap", 1);
          _$insertNode(_el$16, _$createTextNode(`# Todos`));
          _$setProp(_el$16, "width", "100%");
          _$setProp(_el$16, "wrapMode", "word");
          _$setProp(_el$18, "width", "100%");
          _$setProp(_el$18, "flexDirection", "column");
          _$setProp(_el$18, "gap", 0);
          _$insert(_el$18, () => todo_snapshot().items.map(item => (() => {
            var _el$31 = _$createElement("box"),
              _el$32 = _$createElement("text"),
              _el$33 = _$createTextNode(` `),
              _el$34 = _$createElement("text");
            _$insertNode(_el$31, _el$32);
            _$insertNode(_el$31, _el$34);
            _$setProp(_el$31, "width", "100%");
            _$setProp(_el$31, "flexDirection", "row");
            _$setProp(_el$31, "gap", 0);
            _$insertNode(_el$32, _el$33);
            _$setProp(_el$32, "flexShrink", 0);
            _$insert(_el$32, () => todoMarker(item.status, props.opts?.mono === true), _el$33);
            _$setProp(_el$34, "flexGrow", 1);
            _$setProp(_el$34, "flexShrink", 1);
            _$setProp(_el$34, "minWidth", 0);
            _$setProp(_el$34, "wrapMode", "word");
            _$insert(_el$34, () => item.content);
            _$effect(_p$ => {
              var _v$15 = todoColor(item.status),
                _v$16 = todoColor(item.status),
                _v$17 = item.status === "cancelled" ? TextAttributes.STRIKETHROUGH : undefined;
              _v$15 !== _p$.e && (_p$.e = _$setProp(_el$32, "fg", _v$15, _p$.e));
              _v$16 !== _p$.t && (_p$.t = _$setProp(_el$34, "fg", _v$16, _p$.t));
              _v$17 !== _p$.a && (_p$.a = _$setProp(_el$34, "attributes", _v$17, _p$.a));
              return _p$;
            }, {
              e: undefined,
              t: undefined,
              a: undefined
            });
            return _el$31;
          })()));
          _$effect(_$p => _$setProp(_el$16, "fg", theme().block.muted, _$p));
          return _el$15;
        }
      }), _$createComponent(Match, {
        get when() {
          return question_snapshot();
        },
        get children() {
          var _el$19 = _$createElement("box"),
            _el$20 = _$createElement("text"),
            _el$22 = _$createElement("box");
          _$insertNode(_el$19, _el$20);
          _$insertNode(_el$19, _el$22);
          _$setProp(_el$19, "width", "100%");
          _$setProp(_el$19, "flexDirection", "column");
          _$setProp(_el$19, "gap", 1);
          _$insertNode(_el$20, _$createTextNode(`# Questions`));
          _$setProp(_el$20, "width", "100%");
          _$setProp(_el$20, "wrapMode", "word");
          _$setProp(_el$22, "width", "100%");
          _$setProp(_el$22, "flexDirection", "column");
          _$setProp(_el$22, "gap", 1);
          _$insert(_el$22, () => question_snapshot().items.map(item => (() => {
            var _el$35 = _$createElement("box"),
              _el$36 = _$createElement("text"),
              _el$37 = _$createElement("text");
            _$insertNode(_el$35, _el$36);
            _$insertNode(_el$35, _el$37);
            _$setProp(_el$35, "width", "100%");
            _$setProp(_el$35, "flexDirection", "column");
            _$setProp(_el$35, "gap", 0);
            _$setProp(_el$36, "width", "100%");
            _$setProp(_el$36, "wrapMode", "word");
            _$insert(_el$36, () => item.question);
            _$setProp(_el$37, "width", "100%");
            _$setProp(_el$37, "wrapMode", "word");
            _$insert(_el$37, () => item.answer);
            _$effect(_p$ => {
              var _v$18 = theme().block.muted,
                _v$19 = theme().block.text;
              _v$18 !== _p$.e && (_p$.e = _$setProp(_el$36, "fg", _v$18, _p$.e));
              _v$19 !== _p$.t && (_p$.t = _$setProp(_el$37, "fg", _v$19, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$35;
          })()), null);
          _$insert(_el$22, (() => {
            var _c$2 = _$memo(() => !!question_snapshot().tail);
            return () => _c$2() ? (() => {
              var _el$38 = _$createElement("text");
              _$setProp(_el$38, "width", "100%");
              _$setProp(_el$38, "wrapMode", "word");
              _$insert(_el$38, () => question_snapshot().tail);
              _$effect(_$p => _$setProp(_el$38, "fg", theme().block.muted, _$p));
              return _el$38;
            })() : null;
          })(), null);
          _$effect(_$p => _$setProp(_el$20, "fg", theme().block.muted, _$p));
          return _el$19;
        }
      }), _$createComponent(Match, {
        get when() {
          return markdown();
        },
        get children() {
          return _$createComponent(For, {
            get each() {
              return [props.opts?.mono === true];
            },
            children: mono => (() => {
              var _el$39 = _$createElement("markdown");
              _$use(renderable => {
                borrowers.push(renderable);
                if (mono) monoMarkdownRenderable(renderable);
              }, _el$39);
              _$setProp(_el$39, "width", "100%");
              _$setProp(_el$39, "tableOptions", mono ? monoMarkdownTableOptions : {
                widthMode: "content"
              });
              _$effect(_p$ => {
                var _v$20 = syntax(),
                  _v$21 = streaming(),
                  _v$22 = markdown().content,
                  _v$23 = color();
                _v$20 !== _p$.e && (_p$.e = _$setProp(_el$39, "syntaxStyle", _v$20, _p$.e));
                _v$21 !== _p$.t && (_p$.t = _$setProp(_el$39, "streaming", _v$21, _p$.t));
                _v$22 !== _p$.a && (_p$.a = _$setProp(_el$39, "content", _v$22, _p$.a));
                _v$23 !== _p$.o && (_p$.o = _$setProp(_el$39, "fg", _v$23, _p$.o));
                return _p$;
              }, {
                e: undefined,
                t: undefined,
                a: undefined,
                o: undefined
              });
              return _el$39;
            })()
          });
        }
      })];
    }
  });
}
export function entryWriter(input) {
  return createScrollbackWriter(ctx => {
    const theme = input.theme ?? RUN_THEME_FALLBACK;
    const syntax = entrySyntax(theme, ctx.renderContext.nativeScene);
    // The writer tears down its Solid root after destroying the snapshot tree.
    onCleanup(() => syntax.destroy());
    return _$createComponent(RunEntryContent, {
      get commit() {
        return input.commit;
      },
      get body() {
        return input.body;
      },
      get theme() {
        return {
          ...theme,
          block: {
            ...theme.block,
            syntax
          }
        };
      },
      get opts() {
        return {
          ...input.opts,
          suppressBackgrounds: true
        };
      }
    });
  }, entryFlags(input.commit));
}
export function spacerWriter() {
  return ctx => ({
    root: new TextRenderable(ctx.renderContext, {
      width: Math.max(1, Math.trunc(ctx.width)),
      height: 1,
      content: ""
    }),
    width: Math.max(1, Math.trunc(ctx.width)),
    height: 1,
    startOnNewLine: true,
    trailingNewline: true
  });
}
export function turnSummaryWriter(input) {
  return createScrollbackWriter(() => (() => {
    var _el$40 = _$createElement("box"),
      _el$41 = _$createElement("text"),
      _el$42 = _$createElement("span"),
      _el$43 = _$createElement("span"),
      _el$44 = _$createTextNode(` `),
      _el$45 = _$createTextNode(` `),
      _el$46 = _$createTextNode(` `),
      _el$47 = _$createTextNode(` `);
    _$insertNode(_el$40, _el$41);
    _$setProp(_el$40, "width", "100%");
    _$setProp(_el$40, "height", 1);
    _$insertNode(_el$41, _el$42);
    _$insertNode(_el$41, _el$43);
    _$setProp(_el$41, "wrapMode", "none");
    _$setProp(_el$41, "truncate", true);
    _$insert(_el$42, () => input.agent);
    _$insertNode(_el$43, _el$44);
    _$insertNode(_el$43, _el$45);
    _$insertNode(_el$43, _el$46);
    _$insertNode(_el$43, _el$47);
    _$insert(_el$43, () => input.mono ? "-" : "·", _el$45);
    _$insert(_el$43, () => input.model, _el$46);
    _$insert(_el$43, () => input.mono ? "-" : "·", _el$47);
    _$insert(_el$43, () => input.duration, null);
    _$effect(_p$ => {
      var _v$24 = {
          fg: input.theme.block.text
        },
        _v$25 = {
          fg: input.theme.block.muted
        };
      _v$24 !== _p$.e && (_p$.e = _$setProp(_el$42, "style", _v$24, _p$.e));
      _v$25 !== _p$.t && (_p$.t = _$setProp(_el$43, "style", _v$25, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$40;
  })(), {
    startOnNewLine: true,
    trailingNewline: false
  });
}