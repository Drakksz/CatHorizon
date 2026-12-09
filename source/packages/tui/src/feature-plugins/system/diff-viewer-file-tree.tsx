import { use as _$use } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
/** @jsxImportSource @opentui/solid */
import { MouseButton, TextAttributes } from "@opentui/core";
import { useRenderer } from "@opentui/solid";
import { truncateFilePath } from "../../ui/file-path";
import { stringWidth } from "../../util/string-width";
import { useTheme } from "../../context/theme";
import { tint } from "../../theme/color";
import { createEffect, createMemo, createSignal, For, Match, Show, Switch } from "solid-js";
import { buildFileTree, flattenFileTree } from "./diff-viewer-file-tree-utils";
const FILE_TREE_STATUS_WIDTH = 1;
export function DiffViewerFileTree(props) {
  const renderer = useRenderer();
  const theme = useTheme();
  const [sourceHovered, setSourceHovered] = createSignal(false);
  const list = () => props.layout === "list";
  const tree = createMemo(() => buildFileTree(props.files));
  const rows = createMemo(() => list() ? flattenFileTree(tree()).filter(row => row.fileIndex !== undefined) : flattenFileTree(tree(), props.expandedNodes));
  // Quieter than muted text: markers are affordances, not content.
  const faint = createMemo(() => tint(theme.text.muted, theme.background.raised.base, 0.45));
  // Rails are pure texture; keep them barely above the surface.
  const rail = createMemo(() => tint(theme.text.muted, theme.background.raised.base, 0.7));
  const reviewedCount = createMemo(() => props.files.filter(file => props.reviewedFileNames?.has(file.file)).length);
  const contentWidth = () => Math.max(0, props.width - 4 - FILE_TREE_STATUS_WIDTH - 1);
  let scroll;
  createEffect(() => {
    const index = rows().findIndex(row => row.fileIndex !== undefined && row.fileIndex === props.selectedFileIndex);
    if (index === -1) return;
    const top = index * (list() ? 3 : 1);
    const height = list() ? 2 : 1;
    const scrollSelectedIntoView = () => scrollFileTreeRowIntoView(scroll, top, height);
    scrollSelectedIntoView();
    renderer.requestAnimationFrame(scrollSelectedIntoView);
  });
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box"),
      _el$3 = _$createElement("box"),
      _el$4 = _$createElement("box"),
      _el$5 = _$createElement("box"),
      _el$6 = _$createElement("text"),
      _el$8 = _$createElement("text"),
      _el$9 = _$createTextNode(`/`),
      _el$0 = _$createElement("scrollbox");
    _$insertNode(_el$, _el$2);
    _$insertNode(_el$, _el$3);
    _$setProp(_el$, "height", "100%");
    _$setProp(_el$, "minWidth", 0);
    _$setProp(_el$, "minHeight", 0);
    _$setProp(_el$, "flexShrink", 0);
    _$setProp(_el$, "flexDirection", "column");
    _$setProp(_el$2, "id", "diff-tree-top-edge");
    _$setProp(_el$2, "height", 1);
    _$setProp(_el$2, "flexShrink", 0);
    _$insertNode(_el$3, _el$4);
    _$insertNode(_el$3, _el$0);
    _$setProp(_el$3, "flexGrow", 1);
    _$setProp(_el$3, "minWidth", 0);
    _$setProp(_el$3, "minHeight", 0);
    _$setProp(_el$3, "paddingBottom", 1);
    _$setProp(_el$3, "paddingLeft", 2);
    _$setProp(_el$3, "paddingRight", 2);
    _$insertNode(_el$4, _el$5);
    _$insertNode(_el$4, _el$8);
    _$setProp(_el$4, "id", "diff-source-header");
    _$setProp(_el$4, "height", 1);
    _$setProp(_el$4, "flexShrink", 0);
    _$setProp(_el$4, "flexDirection", "row");
    _$setProp(_el$4, "marginBottom", 1);
    _$setProp(_el$4, "gap", 1);
    _$insertNode(_el$5, _el$6);
    _$setProp(_el$5, "id", "diff-source-switch");
    _$setProp(_el$5, "flexDirection", "row");
    _$setProp(_el$5, "flexGrow", 1);
    _$setProp(_el$5, "minWidth", 0);
    _$setProp(_el$5, "onMouseOver", () => setSourceHovered(true));
    _$setProp(_el$5, "onMouseOut", () => setSourceHovered(false));
    _$setProp(_el$5, "onMouseUp", event => {
      if (event.button !== MouseButton.LEFT) return;
      event.stopPropagation();
      props.onSwitchSource?.();
    });
    _$setProp(_el$6, "flexShrink", 0);
    _$setProp(_el$6, "wrapMode", "none");
    _$setProp(_el$6, "selectable", false);
    _$insert(_el$6, () => props.source ?? "Files");
    _$insert(_el$5, _$createComponent(Show, {
      get when() {
        return props.sourceDetail;
      },
      get children() {
        var _el$7 = _$createElement("text");
        _$setProp(_el$7, "selectable", false);
        _$setProp(_el$7, "flexGrow", 1);
        _$setProp(_el$7, "minWidth", 0);
        _$setProp(_el$7, "wrapMode", "none");
        _$setProp(_el$7, "truncate", true);
        _$insert(_el$7, () => ` · ${props.sourceDetail}`);
        _$effect(_$p => _$setProp(_el$7, "fg", theme.text.muted, _$p));
        return _el$7;
      }
    }), null);
    _$insertNode(_el$8, _el$9);
    _$setProp(_el$8, "id", "diff-review-count");
    _$setProp(_el$8, "wrapMode", "none");
    _$setProp(_el$8, "flexShrink", 0);
    _$insert(_el$8, reviewedCount, _el$9);
    _$insert(_el$8, () => props.files.length, null);
    _$insert(_el$8, () => props.source ? "" : " reviewed", null);
    _$use(element => scroll = element, _el$0);
    _$setProp(_el$0, "id", "diff-files");
    _$setProp(_el$0, "flexGrow", 1);
    _$setProp(_el$0, "minHeight", 0);
    _$setProp(_el$0, "verticalScrollbarOptions", {
      visible: false
    });
    _$setProp(_el$0, "horizontalScrollbarOptions", {
      visible: false
    });
    _$insert(_el$0, _$createComponent(Switch, {
      get children() {
        return [_$createComponent(Match, {
          get when() {
            return props.loading || props.error;
          },
          get children() {
            return _$createElement("text");
          }
        }), _$createComponent(Match, {
          get when() {
            return props.files.length === 0;
          },
          get children() {
            var _el$10 = _$createElement("text");
            _$insertNode(_el$10, _$createTextNode(`No files`));
            _$effect(_$p => _$setProp(_el$10, "fg", theme.text.muted, _$p));
            return _el$10;
          }
        }), _$createComponent(Match, {
          get when() {
            return props.files.length > 0;
          },
          get children() {
            var _el$12 = _$createElement("box");
            _$setProp(_el$12, "flexShrink", 0);
            _$insert(_el$12, _$createComponent(For, {
              get each() {
                return rows();
              },
              children: row => {
                const [hovered, setHovered] = createSignal(false);
                const selected = () => row.fileIndex !== undefined && props.selectedFileIndex === row.fileIndex;
                const reviewed = () => {
                  const file = row.fileIndex === undefined ? undefined : props.files[row.fileIndex]?.file;
                  return file !== undefined && (props.reviewedFileNames?.has(file) ?? false);
                };
                const foreground = () => {
                  if (row.kind === "directory") return theme.text.muted;
                  if (selected()) return theme.text.action.primary.selected;
                  return reviewed() ? theme.text.muted : theme.text.base;
                };
                const background = () => {
                  // Elevated context maps this to a quiet neutral surface step, not the loud accent.
                  if (hovered()) return theme.background.raised.high;
                  return theme.background.raised.base;
                };
                const marker = () => {
                  if (row.kind !== "directory") return "≡ ";
                  return props.expandedNodes && !props.expandedNodes.has(row.id) ? "▸ " : "▾ ";
                };
                // Rails run straight down from each ancestor folder; no end hooks.
                const indent = createMemo(() => {
                  if (list()) return "";
                  return "│ ".repeat(Math.max(0, Math.min(row.depth, Math.floor((contentWidth() - 3) / 2))));
                });
                const status = () => fileTreeRowStatus(row, props.files, reviewed());
                const statusColor = () => {
                  if (reviewed()) return theme.text.muted;
                  const status = row.fileIndex === undefined ? undefined : props.files[row.fileIndex]?.status;
                  if (status === "added") return theme.diff.text.added;
                  if (status === "deleted") return theme.diff.text.removed;
                  return theme.text.muted;
                };
                const name = () => {
                  const width = contentWidth() - stringWidth(indent()) - stringWidth(marker());
                  if (row.kind === "directory") return truncateDirectoryChain(row.name, width);
                  return truncateFilePath(row.name, width);
                };
                const parent = () => {
                  const file = row.fileIndex === undefined ? "" : props.files[row.fileIndex]?.file ?? "";
                  const directory = file.slice(0, Math.max(0, file.lastIndexOf("/")));
                  return directory ? truncateDirectoryChain(directory, contentWidth() - stringWidth(marker())) : "";
                };
                return (() => {
                  var _el$14 = _$createElement("box"),
                    _el$15 = _$createElement("box"),
                    _el$16 = _$createElement("text"),
                    _el$17 = _$createElement("span"),
                    _el$18 = _$createElement("span"),
                    _el$19 = _$createElement("box"),
                    _el$20 = _$createElement("text"),
                    _el$21 = _$createElement("text");
                  _$insertNode(_el$14, _el$15);
                  _$setProp(_el$14, "flexDirection", "column");
                  _$setProp(_el$14, "width", "100%");
                  _$setProp(_el$14, "flexShrink", 0);
                  _$setProp(_el$14, "onMouseOver", () => setHovered(true));
                  _$setProp(_el$14, "onMouseOut", () => setHovered(false));
                  _$setProp(_el$14, "onMouseDown", event => {
                    if (row.fileIndex !== undefined) props.onFileContextMenu?.(row.fileIndex, event);
                  });
                  _$setProp(_el$14, "onMouseUp", event => {
                    if (event.button !== MouseButton.LEFT) return;
                    event.stopPropagation();
                    props.onRowClick?.(row);
                  });
                  _$insertNode(_el$15, _el$16);
                  _$insertNode(_el$15, _el$19);
                  _$insertNode(_el$15, _el$21);
                  _$setProp(_el$15, "flexDirection", "row");
                  _$setProp(_el$15, "height", 1);
                  _$insertNode(_el$16, _el$17);
                  _$insertNode(_el$16, _el$18);
                  _$setProp(_el$16, "wrapMode", "none");
                  _$setProp(_el$16, "flexShrink", 0);
                  _$insert(_el$17, indent);
                  _$insert(_el$18, marker);
                  _$insertNode(_el$19, _el$20);
                  _$setProp(_el$19, "flexGrow", 1);
                  _$setProp(_el$19, "minWidth", 0);
                  _$setProp(_el$19, "marginRight", 1);
                  _$setProp(_el$20, "wrapMode", "none");
                  _$setProp(_el$20, "truncate", true);
                  _$insert(_el$20, name);
                  _$setProp(_el$21, "wrapMode", "none");
                  _$setProp(_el$21, "width", 1);
                  _$setProp(_el$21, "flexShrink", 0);
                  _$insert(_el$21, status);
                  _$insert(_el$14, _$createComponent(Show, {
                    get when() {
                      return list();
                    },
                    get children() {
                      var _el$22 = _$createElement("text");
                      _$setProp(_el$22, "wrapMode", "none");
                      _$setProp(_el$22, "truncate", true);
                      _$insert(_el$22, parent);
                      _$effect(_p$ => {
                        var _v$7 = foreground(),
                          _v$8 = selected() || hovered() ? TextAttributes.DIM : undefined,
                          _v$9 = stringWidth(marker());
                        _v$7 !== _p$.e && (_p$.e = _$setProp(_el$22, "fg", _v$7, _p$.e));
                        _v$8 !== _p$.t && (_p$.t = _$setProp(_el$22, "attributes", _v$8, _p$.t));
                        _v$9 !== _p$.a && (_p$.a = _$setProp(_el$22, "marginLeft", _v$9, _p$.a));
                        return _p$;
                      }, {
                        e: undefined,
                        t: undefined,
                        a: undefined
                      });
                      return _el$22;
                    }
                  }), null);
                  _$effect(_p$ => {
                    var _v$0 = row.fileIndex === undefined ? `diff-folder-row-${row.id}` : `diff-file-row-${row.fileIndex}`,
                      _v$1 = list() ? 2 : 1,
                      _v$10 = background(),
                      _v$11 = {
                        fg: rail()
                      },
                      _v$12 = {
                        fg: faint()
                      },
                      _v$13 = foreground(),
                      _v$14 = selected() ? TextAttributes.BOLD : undefined,
                      _v$15 = statusColor();
                    _v$0 !== _p$.e && (_p$.e = _$setProp(_el$14, "id", _v$0, _p$.e));
                    _v$1 !== _p$.t && (_p$.t = _$setProp(_el$14, "height", _v$1, _p$.t));
                    _v$10 !== _p$.a && (_p$.a = _$setProp(_el$14, "backgroundColor", _v$10, _p$.a));
                    _v$11 !== _p$.o && (_p$.o = _$setProp(_el$17, "style", _v$11, _p$.o));
                    _v$12 !== _p$.i && (_p$.i = _$setProp(_el$18, "style", _v$12, _p$.i));
                    _v$13 !== _p$.n && (_p$.n = _$setProp(_el$20, "fg", _v$13, _p$.n));
                    _v$14 !== _p$.s && (_p$.s = _$setProp(_el$20, "attributes", _v$14, _p$.s));
                    _v$15 !== _p$.h && (_p$.h = _$setProp(_el$21, "fg", _v$15, _p$.h));
                    return _p$;
                  }, {
                    e: undefined,
                    t: undefined,
                    a: undefined,
                    o: undefined,
                    i: undefined,
                    n: undefined,
                    s: undefined,
                    h: undefined
                  });
                  return _el$14;
                })();
              }
            }));
            _$effect(_$p => _$setProp(_el$12, "gap", list() ? 1 : 0, _$p));
            return _el$12;
          }
        })];
      }
    }));
    _$insert(_el$3, _$createComponent(Show, {
      get when() {
        return props.footer;
      },
      get children() {
        var _el$13 = _$createElement("box");
        _$setProp(_el$13, "flexShrink", 0);
        _$setProp(_el$13, "paddingTop", 1);
        _$setProp(_el$13, "paddingBottom", 1);
        _$insert(_el$13, () => props.footer);
        return _el$13;
      }
    }), null);
    _$effect(_p$ => {
      var _v$ = props.width,
        _v$2 = theme.background.raised.base,
        _v$3 = theme.background.raised.base,
        _v$4 = props.onSwitchSource ? sourceHovered() ? theme.text.action.secondary.hovered : theme.text.action.secondary.base : theme.text.base,
        _v$5 = TextAttributes.BOLD,
        _v$6 = theme.text.muted;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "width", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "backgroundColor", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$3, "backgroundColor", _v$3, _p$.a));
      _v$4 !== _p$.o && (_p$.o = _$setProp(_el$6, "fg", _v$4, _p$.o));
      _v$5 !== _p$.i && (_p$.i = _$setProp(_el$6, "attributes", _v$5, _p$.i));
      _v$6 !== _p$.n && (_p$.n = _$setProp(_el$8, "fg", _v$6, _p$.n));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined
    });
    return _el$;
  })();
}
function scrollFileTreeRowIntoView(scroll, top, height) {
  if (!scroll || scroll.isDestroyed) return;
  if (top < scroll.scrollTop) {
    scroll.scrollTo(top);
    return;
  }
  if (top + height > scroll.scrollTop + scroll.viewport.height) {
    scroll.scrollTo(top + height - scroll.viewport.height);
  }
}
function fileTreeRowStatus(row, files, reviewed) {
  if (row.fileIndex === undefined) return "";
  if (reviewed) return "✓";
  const status = files[row.fileIndex]?.status;
  return status === "modified" ? "M" : status === "added" ? "A" : status === "deleted" ? "D" : "?";
}

// Collapsed chains drop whole leading segments instead of squeezing
// mid-segment, so "a/b/c/d" narrows to "…/c/d" rather than "…/b…/c/d".
function truncateDirectoryChain(name, maxWidth) {
  if (stringWidth(name) <= maxWidth) return name;
  const kept = [];
  let width = stringWidth("…/");
  for (const segment of name.split("/").toReversed()) {
    const next = stringWidth(segment) + (kept.length ? 1 : 0);
    if (width + next > maxWidth) break;
    kept.unshift(segment);
    width += next;
  }
  if (kept.length === 0) return truncateFilePath(name, maxWidth);
  return `…/${kept.join("/")}`;
}