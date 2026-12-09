import { memo as _$memo } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { useRenderer, useTerminalDimensions } from "@opentui/solid";
import { batch, children, createContext, createEffect, createSignal, For, onCleanup, Show, useContext } from "solid-js";
import { Keymap } from "../context/keymap";
import { ThemeContextProvider, useTheme } from "../context/theme";
import { InputRenderable, MouseButton, RGBA, TextAttributes } from "@opentui/core";
import { createStore } from "solid-js/store";
import { useToast } from "./toast";
import { useClipboard } from "../context/clipboard";
import { useConfig, useNewDesigns } from "../config";
import { copy, copyOnSelectRelease } from "../util/selection";
export const DIALOG_INSET = 3;
// List rows reserve a 1-cell gutter for the ▌ bar / ● marker.
export const DIALOG_LIST_INSET = DIALOG_INSET + 1;
export function dialogWidth(size) {
  if (size === "xlarge") return 116;
  if (size === "large") return 88;
  return 60;
}
export function Dialog(props) {
  const dimensions = useTerminalDimensions();
  const theme = useTheme().surface("dialog");
  const renderer = useRenderer();
  let dismiss = false;
  return _$createComponent(ThemeContextProvider, {
    context: "dialog",
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("box");
      _$insertNode(_el$, _el$2);
      _$setProp(_el$, "onMouseDown", () => {
        dismiss = !!renderer.getSelection();
      });
      _$setProp(_el$, "onMouseUp", () => {
        if (dismiss) {
          dismiss = false;
          return;
        }
        props.onClose?.();
      });
      _$setProp(_el$, "alignItems", "center");
      _$setProp(_el$, "position", "absolute");
      _$setProp(_el$, "zIndex", 3000);
      _$setProp(_el$, "left", 0);
      _$setProp(_el$, "top", 0);
      _$setProp(_el$2, "onMouseUp", e => {
        // A selection release must bubble up to the copy-on-select handler in
        // DialogProvider; the backdrop's dismiss flag keeps it from closing the dialog.
        if (renderer.getSelection()?.getSelectedText()) return;
        dismiss = false;
        e.stopPropagation();
      });
      _$setProp(_el$2, "paddingTop", 1);
      _$insert(_el$2, () => props.children);
      _$effect(_p$ => {
        var _v$ = dimensions().width,
          _v$2 = dimensions().height,
          _v$3 = props.centered ? "center" : undefined,
          _v$4 = props.centered ? 0 : dimensions().height / 4,
          _v$5 = RGBA.fromInts(0, 0, 0, 150),
          _v$6 = dialogWidth(props.size ?? "medium"),
          _v$7 = dimensions().width - 2,
          _v$8 = theme.background.base;
        _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "width", _v$, _p$.e));
        _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "height", _v$2, _p$.t));
        _v$3 !== _p$.a && (_p$.a = _$setProp(_el$, "justifyContent", _v$3, _p$.a));
        _v$4 !== _p$.o && (_p$.o = _$setProp(_el$, "paddingTop", _v$4, _p$.o));
        _v$5 !== _p$.i && (_p$.i = _$setProp(_el$, "backgroundColor", _v$5, _p$.i));
        _v$6 !== _p$.n && (_p$.n = _$setProp(_el$2, "width", _v$6, _p$.n));
        _v$7 !== _p$.s && (_p$.s = _$setProp(_el$2, "maxWidth", _v$7, _p$.s));
        _v$8 !== _p$.h && (_p$.h = _$setProp(_el$2, "backgroundColor", _v$8, _p$.h));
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
      return _el$;
    }
  });
}
export function DialogHeader(props) {
  const dialog = useDialog();
  const theme = useTheme().surface("dialog");
  const newDesigns = useNewDesigns();
  const row = () => (() => {
    var _el$3 = _$createElement("box"),
      _el$4 = _$createElement("text");
    _$insertNode(_el$3, _el$4);
    _$setProp(_el$3, "flexDirection", "row");
    _$setProp(_el$3, "justifyContent", "space-between");
    _$insert(_el$3, () => props.titleView ?? (() => {
      var _el$5 = _$createElement("text");
      _$insert(_el$5, () => props.title);
      _$effect(_p$ => {
        var _v$1 = newDesigns() ? undefined : TextAttributes.BOLD,
          _v$10 = theme.text.base;
        _v$1 !== _p$.e && (_p$.e = _$setProp(_el$5, "attributes", _v$1, _p$.e));
        _v$10 !== _p$.t && (_p$.t = _$setProp(_el$5, "fg", _v$10, _p$.t));
        return _p$;
      }, {
        e: undefined,
        t: undefined
      });
      return _el$5;
    })(), _el$4);
    _$insert(_el$3, () => props.children, _el$4);
    _$setProp(_el$4, "flexShrink", 0);
    _$setProp(_el$4, "onMouseUp", () => (props.onClose ?? dialog.clear)());
    _$insert(_el$4, () => props.closeLabel ?? "esc");
    _$effect(_p$ => {
      var _v$9 = props.gap,
        _v$0 = theme.text.muted;
      _v$9 !== _p$.e && (_p$.e = _$setProp(_el$3, "gap", _v$9, _p$.e));
      _v$0 !== _p$.t && (_p$.t = _$setProp(_el$4, "fg", _v$0, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$3;
  })();
  return _$createComponent(Show, {
    get when() {
      return _$memo(() => !!newDesigns())() && props.description;
    },
    get fallback() {
      return row();
    },
    get children() {
      var _el$6 = _$createElement("box"),
        _el$7 = _$createElement("text");
      _$insertNode(_el$6, _el$7);
      _$insert(_el$6, row, _el$7);
      _$setProp(_el$7, "wrapMode", "word");
      _$insert(_el$7, () => props.description);
      _$effect(_$p => _$setProp(_el$7, "fg", theme.text.muted, _$p));
      return _el$6;
    }
  });
}

/**
 * Standard dialog layout: header, body and an optional footer, one blank row between
 * each and one blank row at the bottom, with the shared side padding.
 */
export function DialogLayout(props) {
  const inset = () => props.inset ?? DIALOG_INSET;
  const newDesigns = useNewDesigns();
  const footerGap = () => newDesigns() && props.footer && props.buttons === undefined ? props.footerGap ?? 1 : 1;
  return (() => {
    var _el$8 = _$createElement("box"),
      _el$9 = _$createElement("box");
    _$insertNode(_el$8, _el$9);
    _$setProp(_el$8, "paddingBottom", 1);
    _$setProp(_el$8, "gap", 1);
    _$insert(_el$8, () => props.header, _el$9);
    _$insert(_el$9, () => props.children);
    _$insert(_el$8, _$createComponent(Show, {
      get when() {
        return props.buttons === undefined;
      },
      get fallback() {
        return props.buttons;
      },
      get children() {
        return _$createComponent(Show, {
          get when() {
            return newDesigns() || props.legacyFooter === undefined;
          },
          get fallback() {
            return props.legacyFooter;
          },
          get children() {
            return _$createComponent(Show, {
              get when() {
                return props.footer;
              },
              children: footer => _$createComponent(DialogFooter, {
                get actions() {
                  return footer().actions;
                },
                get inset() {
                  return footer().inset;
                },
                get children() {
                  return footer().children;
                }
              })
            });
          }
        });
      }
    }), null);
    _$effect(_p$ => {
      var _v$11 = props.id,
        _v$12 = inset(),
        _v$13 = inset(),
        _v$14 = Math.max(0, footerGap() - 1),
        _v$15 = Math.min(0, footerGap() - 1);
      _v$11 !== _p$.e && (_p$.e = _$setProp(_el$8, "id", _v$11, _p$.e));
      _v$12 !== _p$.t && (_p$.t = _$setProp(_el$8, "paddingLeft", _v$12, _p$.t));
      _v$13 !== _p$.a && (_p$.a = _$setProp(_el$8, "paddingRight", _v$13, _p$.a));
      _v$14 !== _p$.o && (_p$.o = _$setProp(_el$9, "paddingBottom", _v$14, _p$.o));
      _v$15 !== _p$.i && (_p$.i = _$setProp(_el$9, "marginBottom", _v$15, _p$.i));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined
    });
    return _el$8;
  })();
}
/** A right-aligned row of buttons; the active one is highlighted. Arrow keys and Enter are bound by the dialog. */
export function DialogButtons(props) {
  const theme = useTheme().surface("dialog");
  return (() => {
    var _el$0 = _$createElement("box");
    _$setProp(_el$0, "flexDirection", "row");
    _$setProp(_el$0, "justifyContent", "flex-end");
    _$insert(_el$0, _$createComponent(For, {
      get each() {
        return props.buttons;
      },
      children: (button, index) => (() => {
        var _el$1 = _$createElement("box"),
          _el$10 = _$createElement("text");
        _$insertNode(_el$1, _el$10);
        _$setProp(_el$1, "paddingLeft", 1);
        _$setProp(_el$1, "paddingRight", 1);
        _$setProp(_el$1, "onMouseOver", () => props.onActive?.(index()));
        _$setProp(_el$1, "onMouseUp", () => button.run());
        _$insert(_el$10, () => button.label);
        _$effect(_p$ => {
          var _v$16 = props.active === index() ? theme.background.action.primary.focused : undefined,
            _v$17 = props.active === index() ? theme.text.action.primary.focused : theme.text.muted;
          _v$16 !== _p$.e && (_p$.e = _$setProp(_el$1, "backgroundColor", _v$16, _p$.e));
          _v$17 !== _p$.t && (_p$.t = _$setProp(_el$10, "fg", _v$17, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$1;
      })()
    }));
    return _el$0;
  })();
}

/** Stretches a raised band inside a `DialogLayout` across the side padding; its content re-applies `DIALOG_INSET`. */
export function DialogBleed(props) {
  return (() => {
    var _el$11 = _$createElement("box");
    _$setProp(_el$11, "marginLeft", -3);
    _$setProp(_el$11, "marginRight", -3);
    _$insert(_el$11, () => props.children);
    return _el$11;
  })();
}

/**
 * Alignment separates scope: `secondary` holds dialog-level actions on the left, `primary` holds actions
 * on the selected item (or the dialog's main action) on the right.
 */

export function DialogFooter(props) {
  const dimensions = useTerminalDimensions();
  const shortcuts = Keymap.useShortcuts();
  const theme = useTheme().surface("dialog");
  const newDesigns = useNewDesigns();
  const narrow = () => dimensions().width < 60;
  const resolve = (actions = []) => actions.flatMap(action => {
    if (action.key !== undefined || action.command === undefined) return [action];
    const key = shortcuts.get(action.command);
    return key ? [{
      ...action,
      key
    }] : [];
  });
  const secondary = () => resolve(props.actions?.secondary);
  const primary = () => resolve(props.actions?.primary);
  const content = children(() => props.children);
  // The raised band bleeds across the parent's DIALOG_INSET padding and the layout's bottom row,
  // so it spans the dialog edge to edge and sits flush with its bottom.
  const band = () => newDesigns() && (secondary().length > 0 || primary().length > 0 || content.toArray().length > 0);
  // Hoverable actions carry one cell of padding on each side; the band gives that cell back so labels keep their column.
  const bandInset = () => DIALOG_INSET + (props.inset ?? 0) - 1;
  return (() => {
    var _el$12 = _$createElement("box"),
      _el$13 = _$createElement("box"),
      _el$14 = _$createElement("box");
    _$insertNode(_el$12, _el$13);
    _$insertNode(_el$12, _el$14);
    _$setProp(_el$12, "flexDirection", "row");
    _$setProp(_el$12, "justifyContent", "space-between");
    _$setProp(_el$12, "flexShrink", 0);
    _$insert(_el$13, content, null);
    _$insert(_el$13, _$createComponent(For, {
      get each() {
        return secondary();
      },
      children: action => _$createComponent(DialogFooterItem, {
        action: action,
        variant: "secondary"
      })
    }), null);
    _$setProp(_el$14, "flexDirection", "row");
    _$insert(_el$14, _$createComponent(For, {
      get each() {
        return primary();
      },
      children: action => _$createComponent(DialogFooterItem, {
        action: action,
        variant: "primary"
      })
    }));
    _$effect(_p$ => {
      var _v$18 = band() ? -DIALOG_INSET : undefined,
        _v$19 = band() ? -DIALOG_INSET : undefined,
        _v$20 = band() ? -1 : undefined,
        _v$21 = band() ? bandInset() : props.inset,
        _v$22 = band() ? bandInset() : props.inset,
        _v$23 = band() ? 1 : undefined,
        _v$24 = band() ? 1 : undefined,
        _v$25 = band() ? theme.background.raised.high : undefined,
        _v$26 = newDesigns() ? 2 : undefined,
        _v$27 = narrow() ? "column" : "row",
        _v$28 = narrow() || newDesigns() ? 0 : 2,
        _v$29 = newDesigns() && !narrow() ? 1 : undefined,
        _v$30 = newDesigns() ? "wrap" : undefined,
        _v$31 = newDesigns() ? 1 : undefined,
        _v$32 = newDesigns() ? 0 : undefined,
        _v$33 = newDesigns() ? 1 : 2,
        _v$34 = newDesigns() ? 0 : undefined;
      _v$18 !== _p$.e && (_p$.e = _$setProp(_el$12, "marginLeft", _v$18, _p$.e));
      _v$19 !== _p$.t && (_p$.t = _$setProp(_el$12, "marginRight", _v$19, _p$.t));
      _v$20 !== _p$.a && (_p$.a = _$setProp(_el$12, "marginBottom", _v$20, _p$.a));
      _v$21 !== _p$.o && (_p$.o = _$setProp(_el$12, "paddingLeft", _v$21, _p$.o));
      _v$22 !== _p$.i && (_p$.i = _$setProp(_el$12, "paddingRight", _v$22, _p$.i));
      _v$23 !== _p$.n && (_p$.n = _$setProp(_el$12, "paddingTop", _v$23, _p$.n));
      _v$24 !== _p$.s && (_p$.s = _$setProp(_el$12, "paddingBottom", _v$24, _p$.s));
      _v$25 !== _p$.h && (_p$.h = _$setProp(_el$12, "backgroundColor", _v$25, _p$.h));
      _v$26 !== _p$.r && (_p$.r = _$setProp(_el$12, "gap", _v$26, _p$.r));
      _v$27 !== _p$.d && (_p$.d = _$setProp(_el$13, "flexDirection", _v$27, _p$.d));
      _v$28 !== _p$.l && (_p$.l = _$setProp(_el$13, "gap", _v$28, _p$.l));
      _v$29 !== _p$.u && (_p$.u = _$setProp(_el$13, "columnGap", _v$29, _p$.u));
      _v$30 !== _p$.c && (_p$.c = _$setProp(_el$13, "flexWrap", _v$30, _p$.c));
      _v$31 !== _p$.w && (_p$.w = _$setProp(_el$13, "flexShrink", _v$31, _p$.w));
      _v$32 !== _p$.m && (_p$.m = _$setProp(_el$13, "minWidth", _v$32, _p$.m));
      _v$33 !== _p$.f && (_p$.f = _$setProp(_el$14, "gap", _v$33, _p$.f));
      _v$34 !== _p$.y && (_p$.y = _$setProp(_el$14, "flexShrink", _v$34, _p$.y));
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
      y: undefined
    });
    return _el$12;
  })();
}
function DialogFooterItem(props) {
  const theme = useTheme().surface("dialog");
  const newDesigns = useNewDesigns();
  const [hovered, setHovered] = createSignal(false);
  const trigger = () => {
    if (props.action.disabled) return;
    props.action.onTrigger?.();
  };
  const label = key => [(() => {
    var _el$15 = _$createElement("span");
    _$insert(_el$15, () => props.action.title);
    _$effect(_$p => _$setProp(_el$15, "style", {
      fg: props.action.disabled ? theme.text.action.primary.disabled : props.action.color ?? theme.text.base
    }, _$p));
    return _el$15;
  })(), _$createComponent(Show, {
    get when() {
      return props.action.key;
    },
    get children() {
      var _el$16 = _$createElement("span");
      _$insert(_el$16, () => " " + props.action.key);
      _$effect(_$p => _$setProp(_el$16, "style", {
        fg: props.action.disabled ? theme.text.action.primary.disabled : props.action.color ?? key
      }, _$p));
      return _el$16;
    }
  })];
  return _$createComponent(Show, {
    get when() {
      return newDesigns();
    },
    get fallback() {
      return (() => {
        var _el$19 = _$createElement("text");
        _$setProp(_el$19, "onMouseUp", trigger);
        _$insert(_el$19, () => label(theme.text.muted));
        return _el$19;
      })();
    },
    get children() {
      var _el$17 = _$createElement("box"),
        _el$18 = _$createElement("text");
      _$insertNode(_el$17, _el$18);
      _$setProp(_el$17, "paddingLeft", 1);
      _$setProp(_el$17, "paddingRight", 1);
      _$setProp(_el$17, "flexShrink", 0);
      _$setProp(_el$17, "onMouseOver", () => setHovered(true));
      _$setProp(_el$17, "onMouseOut", () => setHovered(false));
      _$setProp(_el$17, "onMouseUp", trigger);
      _$insert(_el$18, () => label(theme.text.muted));
      _$effect(_$p => _$setProp(_el$17, "backgroundColor", hovered() && !props.action.disabled ? theme.background.action[props.variant].hovered : undefined, _$p));
      return _el$17;
    }
  });
}
function init() {
  const [store, setStore] = createStore({
    stack: [],
    size: "medium",
    centered: false
  });
  const renderer = useRenderer();
  const keymap = Keymap.use();
  createEffect(() => {
    if (store.stack.length === 0) return;
    const popMode = keymap.mode.push("modal");
    onCleanup(popMode);
  });
  let focus;
  function refocus() {
    setTimeout(() => {
      if (store.stack.length > 0) return;
      if (!focus) return;
      if (focus.isDestroyed) return;
      function find(item) {
        for (const child of item.getChildren()) {
          if (child === focus) return true;
          if (find(child)) return true;
        }
        return false;
      }
      const found = find(renderer.root);
      if (!found) return;
      focus.focus();
    }, 1);
  }
  Keymap.createLayer(() => ({
    mode: "modal",
    enabled: store.stack.length > 0,
    commands: [{
      bind: "escape",
      title: "Close dialog",
      group: "Dialog",
      run: () => {
        if (renderer.getSelection()) {
          renderer.clearSelection();
          return;
        }
        const current = store.stack.at(-1);
        current?.onClose?.();
        setStore("stack", store.stack.slice(0, -1));
        refocus();
      }
    }, {
      bind: "ctrl+c",
      title: "Close dialog",
      group: "Dialog",
      run: () => {
        if (renderer.getSelection()) {
          renderer.clearSelection();
          return;
        }
        const editor = renderer.currentFocusedEditor;
        if (editor?.plainText) {
          if (editor instanceof InputRenderable) editor.value = "";else editor.setText("");
          return;
        }
        const current = store.stack.at(-1);
        current?.onClose?.();
        setStore("stack", store.stack.slice(0, -1));
        refocus();
      }
    }]
  }));
  return {
    clear() {
      for (const item of store.stack) {
        if (item.onClose) item.onClose();
      }
      batch(() => {
        setStore("size", "medium");
        setStore("centered", false);
        setStore("stack", []);
      });
      refocus();
    },
    replace(input, onClose, options) {
      if (store.stack.length === 0) {
        focus = renderer.currentFocusedRenderable;
        focus?.blur();
      }
      for (const item of store.stack) {
        if (item.onClose) item.onClose();
      }
      batch(() => {
        setStore("size", options?.size ?? "medium");
        setStore("centered", false);
        setStore("stack", [{
          element: input,
          onClose,
          key: options?.key
        }]);
      });
    },
    get stack() {
      return store.stack;
    },
    get size() {
      return store.size;
    },
    get centered() {
      return store.centered;
    },
    get key() {
      return store.stack.at(-1)?.key;
    },
    setSize(size) {
      setStore("size", size);
    },
    setCentered(centered) {
      setStore("centered", centered);
    }
  };
}
const ctx = createContext();
export function DialogProvider(props) {
  const value = init();
  const renderer = useRenderer();
  const toast = useToast();
  const clipboard = useClipboard();
  const config = useConfig();
  const copyOnSelectEnabled = () => (config.data.terminal?.copy ?? (process.platform === "win32" ? "manual" : "select")) === "select";
  return _$createComponent(ctx.Provider, {
    value: value,
    get children() {
      return [_$memo(() => props.children), (() => {
        var _el$20 = _$createElement("box");
        _$setProp(_el$20, "position", "absolute");
        _$setProp(_el$20, "zIndex", 3000);
        _$setProp(_el$20, "onMouseDown", evt => {
          if (copyOnSelectEnabled()) return;
          if (evt.button !== MouseButton.RIGHT) return;
          if (!copy(renderer, toast, clipboard)) return;
          evt.preventDefault();
          evt.stopPropagation();
        });
        _$insert(_el$20, _$createComponent(Show, {
          get when() {
            return value.stack.length;
          },
          get children() {
            return _$createComponent(Dialog, {
              onClose: () => value.clear(),
              get size() {
                return value.size;
              },
              get centered() {
                return value.centered;
              },
              get children() {
                return _$createComponent(Show, {
                  get when() {
                    return value.stack.at(-1);
                  },
                  keyed: true,
                  children: item => item.element()
                });
              }
            });
          }
        }));
        _$effect(_$p => _$setProp(_el$20, "onMouseUp", copyOnSelectEnabled() ? event => copyOnSelectRelease(event, renderer, toast, clipboard) : undefined, _$p));
        return _el$20;
      })()];
    }
  });
}
export function useDialog() {
  const value = useContext(ctx);
  if (!value) {
    throw new Error("useDialog must be used within a DialogProvider");
  }
  return value;
}