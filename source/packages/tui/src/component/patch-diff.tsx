import { memo as _$memo } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { spread as _$spread } from "@opentui/solid";
import { mergeProps as _$mergeProps } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
/** @jsxImportSource @opentui/solid */
import { CodeRenderable, getTreeSitterClient } from "@opentui/core";
import { useRenderer } from "@opentui/solid";
import { batch, createMemo, createSignal, For, onCleanup, Show, splitProps } from "solid-js";
import { splitAddedPatch, splitPatchHunks } from "../util/diff";
// Smaller patches render fine as a single DiffRenderable; only split files large enough to stall the TUI.
const VIRTUAL_MIN_LINES = 3000;
const VIRTUAL_CHUNK_LINES = 128;
export function PatchDiff(props) {
  const [local, diffProps] = splitProps(props, ["diff", "hunkFg", "lineNumberBg", "ref", "scroll", "gutterPadding"]);
  const hunks = createMemo(() => splitPatchHunks(local.diff));
  const chunks = createMemo(() => {
    if (!local.scroll) return;
    const result = splitAddedPatch(local.diff, VIRTUAL_CHUNK_LINES);
    return result && lineCount(result) > VIRTUAL_MIN_LINES ? result : undefined;
  });
  // Hunks, virtual chunks and split sides each have their own gutter; give them all one width so the code lines up.
  const gutter = createMemo(() => {
    const items = chunks();
    const paddingLeft = 1 + (local.gutterPadding ?? 0);
    if (items) return {
      paddingLeft,
      minDigits: String(lineCount(items)).length
    };
    const last = [...local.diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)].flatMap(match => [Number(match[1]) + Number(match[2] ?? 1) - 1, Number(match[3]) + Number(match[4] ?? 1) - 1]);
    return {
      paddingLeft,
      minDigits: String(Math.max(1, ...last)).length
    };
  });
  const nodes = new Map();
  let virtualRoot;
  local.ref?.({
    hunks: () => {
      if (chunks()) return virtualRoot && !virtualRoot.isDestroyed ? [virtualRoot] : [];
      return [...nodes.entries()].sort(([left], [right]) => left - right).map(([, node]) => node).filter(node => !node.isDestroyed);
    }
  });
  const register = (index, node) => {
    nodes.set(index, node);
    onCleanup(() => nodes.delete(index));
  };
  return _$createComponent(Show, {
    get when() {
      return chunks();
    },
    get fallback() {
      return _$createComponent(For, {
        get each() {
          return hunks();
        },
        children: (hunk, index) => [_$createComponent(Show, {
          get when() {
            return index() > 0;
          },
          get children() {
            var _el$ = _$createElement("box"),
              _el$2 = _$createElement("text");
            _$insertNode(_el$, _el$2);
            _$setProp(_el$, "width", "100%");
            _$setProp(_el$, "height", 1);
            _$insert(_el$2, () => ` ${hunk.header ?? ""}`);
            _$effect(_p$ => {
              var _v$ = local.lineNumberBg,
                _v$2 = local.hunkFg,
                _v$3 = local.lineNumberBg;
              _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "backgroundColor", _v$, _p$.e));
              _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "fg", _v$2, _p$.t));
              _v$3 !== _p$.a && (_p$.a = _$setProp(_el$2, "bg", _v$3, _p$.a));
              return _p$;
            }, {
              e: undefined,
              t: undefined,
              a: undefined
            });
            return _el$;
          }
        }), (() => {
          var _el$3 = _$createElement("diff");
          _$use(node => register(index(), node), _el$3);
          _$spread(_el$3, _$mergeProps(diffProps, {
            get diff() {
              return hunk.patch;
            },
            get minHeight() {
              return hunk.rows;
            },
            get lineNumberBg() {
              return local.lineNumberBg;
            },
            get gutter() {
              return gutter();
            }
          }), false);
          return _el$3;
        })()]
      });
    },
    children: items => _$createComponent(VirtualAddedPatch, {
      get chunks() {
        return items();
      },
      get scroll() {
        return local.scroll;
      },
      diffProps: diffProps,
      get lineNumberBg() {
        return local.lineNumberBg;
      },
      get gutter() {
        return gutter();
      },
      register: register,
      registerRoot: root => virtualRoot = root
    })
  });
}

// Chunks render without wrapping so each one is exactly `rows` tall. Offscreen chunks become fixed-height
// placeholders, and the chunks overlapping the viewport (plus one on each side) follow from the scroll offset.
function VirtualAddedPatch(props) {
  const renderer = useRenderer();
  const [first, setFirst] = createSignal(0);
  const [last, setLast] = createSignal(0);
  // A chunk is not valid source on its own (a slice of a JSON object parses as an error), so highlight
  // the whole file once and give each chunk its slice of the result.
  const contents = createMemo(() => props.chunks.map(chunk => chunk.lines.map(line => line.slice(1)).join("\n")));
  const offsets = createMemo(() => contents().map((_, index, all) => all.slice(0, index).reduce((sum, content) => sum + content.length + 1, 0)));
  const fileHighlights = createMemo(() => {
    const filetype = props.diffProps.filetype;
    if (!filetype) return;
    return getTreeSitterClient().highlightOnce(contents().join("\n"), filetype).then(result => result.highlights)
    // Rejects when the renderer tears down the client mid-parse; chunks then keep their own highlights.
    .catch(() => undefined);
  });
  const chunkHighlights = index => async () => {
    const all = await fileHighlights();
    if (!all) return;
    const start = offsets()[index];
    const end = start + contents()[index].length;
    return all.flatMap(highlight => highlight[0] < end && highlight[1] > start ? [[Math.max(highlight[0], start) - start, Math.min(highlight[1], end) - start, highlight[2], highlight[3]]] : []);
  };
  return (() => {
    var _el$4 = _$createElement("box");
    _$use(root => {
      props.registerRoot(root);
      root.onLifecyclePass = () => {
        const scroll = props.scroll();
        if (!scroll) return;
        // ScrollBox's scroll position is not a Solid signal; observe it during the render pass.
        const top = scroll.scrollTop - (root.y - scroll.content.y);
        batch(() => {
          setFirst(Math.floor(top / VIRTUAL_CHUNK_LINES));
          setLast(Math.floor((top + scroll.viewport.height) / VIRTUAL_CHUNK_LINES));
        });
      };
      renderer.registerLifecyclePass(root);
      onCleanup(() => renderer.unregisterLifecyclePass(root));
    }, _el$4);
    _$setProp(_el$4, "width", "100%");
    _$insert(_el$4, _$createComponent(For, {
      get each() {
        return props.chunks;
      },
      children: (chunk, index) => _$createComponent(Show, {
        get when() {
          return _$memo(() => index() >= first() - 1)() && index() <= last() + 1;
        },
        get fallback() {
          return (() => {
            var _el$6 = _$createElement("box");
            _$effect(_$p => _$setProp(_el$6, "height", chunk.rows, _$p));
            return _el$6;
          })();
        },
        get children() {
          var _el$5 = _$createElement("diff");
          _$use(node => {
            props.register(index(), node);
            // DiffRenderable creates its CodeRenderable after ref runs; setting onHighlight re-highlights.
            queueMicrotask(() => {
              const code = findCode(node);
              if (code) code.onHighlight = chunkHighlights(index());
            });
          }, _el$5);
          _$spread(_el$5, _$mergeProps(() => props.diffProps, {
            get diff() {
              return chunk.patch;
            },
            "wrapMode": "none",
            get height() {
              return chunk.rows;
            },
            get lineNumberBg() {
              return props.lineNumberBg;
            },
            get gutter() {
              return props.gutter;
            }
          }), false);
          return _el$5;
        }
      })
    }));
    return _el$4;
  })();
}
function findCode(node) {
  if (node instanceof CodeRenderable) return node;
  return node.getChildren().reduce((found, child) => found ?? findCode(child), undefined);
}
function lineCount(chunks) {
  return chunks.reduce((count, chunk) => count + chunk.rows, 0);
}