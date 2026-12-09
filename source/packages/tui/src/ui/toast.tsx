import { createTextNode as _$createTextNode } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createContext, createSignal, onCleanup, useContext, Show } from "solid-js";
import { createStore } from "solid-js/store";
import { useTheme } from "../context/theme";
import { useRenderer, useTerminalDimensions } from "@opentui/solid";
import { SplitBorder } from "./border";
import { TextAttributes } from "@opentui/core";
import { errorMessage } from "../util/error";
function ToastSurface(props) {
  const theme = useTheme();
  const dimensions = useTerminalDimensions();
  const renderer = useRenderer();
  const [hovered, setHovered] = createSignal(false);
  const hover = value => {
    setHovered(value);
    props.onHover?.(value);
  };
  const affordance = () => (() => {
    var _el$ = _$createElement("text");
    _$setProp(_el$, "flexShrink", 0);
    _$setProp(_el$, "marginLeft", 2);
    _$setProp(_el$, "wrapMode", "none");
    _$insert(_el$, (() => {
      var _c$ = _$memo(() => !!props.toast.action);
      return () => _c$() ? `› ${props.toast.action.label}` : "x";
    })());
    _$effect(_p$ => {
      var _v$ = hovered() && props.toast.action ? TextAttributes.BOLD : undefined,
        _v$2 = hovered() ? theme.text.action.primary.base : theme.text.muted;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "attributes", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "fg", _v$2, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$;
  })();
  return (() => {
    var _el$2 = _$createElement("box"),
      _el$3 = _$createElement("box");
    _$insertNode(_el$2, _el$3);
    _$setProp(_el$2, "position", "absolute");
    _$setProp(_el$2, "top", 1);
    _$setProp(_el$2, "right", 2);
    _$setProp(_el$2, "justifyContent", "center");
    _$setProp(_el$2, "alignItems", "flex-start");
    _$setProp(_el$2, "border", ["left", "right"]);
    _$setProp(_el$2, "renderAfter", function () {
      // The host terminal draws its cursor above TUI cells, regardless of paint order.
      const cursor = renderer.getCursorState();
      const x = cursor.x - 1;
      const y = cursor.y - 1;
      if (!cursor.visible || x < this.x || x >= this.x + this.width || y < this.y || y >= this.y + this.height) return;
      renderer.setCursorPosition(cursor.x, cursor.y, false);
    });
    _$setProp(_el$2, "onMouseOver", () => hover(true));
    _$setProp(_el$2, "onMouseOut", () => hover(false));
    _$setProp(_el$2, "onMouseUp", () => {
      if (renderer.getSelection()?.getSelectedText()) return;
      props.onActivate();
    });
    _$setProp(_el$3, "width", "100%");
    _$setProp(_el$3, "paddingLeft", 2);
    _$setProp(_el$3, "paddingRight", 2);
    _$setProp(_el$3, "paddingTop", 1);
    _$setProp(_el$3, "paddingBottom", 1);
    _$insert(_el$3, _$createComponent(Show, {
      get when() {
        return props.toast.title;
      },
      get fallback() {
        return (() => {
          var _el$1 = _$createElement("box"),
            _el$10 = _$createElement("text");
          _$insertNode(_el$1, _el$10);
          _$setProp(_el$1, "flexDirection", "row");
          _$setProp(_el$1, "width", "100%");
          _$setProp(_el$10, "wrapMode", "word");
          _$setProp(_el$10, "flexGrow", 1);
          _$insert(_el$10, () => props.toast.message);
          _$insert(_el$1, affordance, null);
          _$effect(_$p => _$setProp(_el$10, "fg", theme.text.base, _$p));
          return _el$1;
        })();
      },
      get children() {
        return [(() => {
          var _el$4 = _$createElement("box"),
            _el$5 = _$createElement("text"),
            _el$6 = _$createElement("box");
          _$insertNode(_el$4, _el$5);
          _$insertNode(_el$4, _el$6);
          _$setProp(_el$4, "flexDirection", "row");
          _$setProp(_el$4, "width", "100%");
          _$setProp(_el$4, "marginBottom", 1);
          _$insert(_el$5, () => props.toast.title);
          _$setProp(_el$6, "flexGrow", 1);
          _$insert(_el$4, affordance, null);
          _$effect(_p$ => {
            var _v$3 = TextAttributes.BOLD,
              _v$4 = theme.text.base;
            _v$3 !== _p$.e && (_p$.e = _$setProp(_el$5, "attributes", _v$3, _p$.e));
            _v$4 !== _p$.t && (_p$.t = _$setProp(_el$5, "fg", _v$4, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$4;
        })(), (() => {
          var _el$7 = _$createElement("text");
          _$setProp(_el$7, "wrapMode", "word");
          _$setProp(_el$7, "width", "100%");
          _$insert(_el$7, () => props.toast.message);
          _$effect(_$p => _$setProp(_el$7, "fg", theme.text.base, _$p));
          return _el$7;
        })()];
      }
    }), null);
    _$insert(_el$3, _$createComponent(Show, {
      get when() {
        return props.pending;
      },
      get children() {
        var _el$8 = _$createElement("text"),
          _el$9 = _$createTextNode(`+`),
          _el$0 = _$createTextNode(` more`);
        _$insertNode(_el$8, _el$9);
        _$insertNode(_el$8, _el$0);
        _$setProp(_el$8, "marginTop", 1);
        _$insert(_el$8, () => props.pending, _el$0);
        _$effect(_$p => _$setProp(_el$8, "fg", theme.text.muted, _$p));
        return _el$8;
      }
    }), null);
    _$effect(_p$ => {
      var _v$5 = Math.min(60, dimensions().width - 6),
        _v$6 = theme.text.feedback[props.toast.variant].base,
        _v$7 = SplitBorder.customBorderChars,
        _v$8 = theme.background.raised.high;
      _v$5 !== _p$.e && (_p$.e = _$setProp(_el$2, "maxWidth", _v$5, _p$.e));
      _v$6 !== _p$.t && (_p$.t = _$setProp(_el$2, "borderColor", _v$6, _p$.t));
      _v$7 !== _p$.a && (_p$.a = _$setProp(_el$2, "customBorderChars", _v$7, _p$.a));
      _v$8 !== _p$.o && (_p$.o = _$setProp(_el$3, "backgroundColor", _v$8, _p$.o));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined
    });
    return _el$2;
  })();
}
export function Toast() {
  const toast = useToast();
  return _$createComponent(Show, {
    get when() {
      return toast.currentToast;
    },
    children: current => _$createComponent(ToastSurface, {
      get toast() {
        return current();
      },
      get pending() {
        return toast.pending;
      },
      onHover: hovered => hovered ? toast.pause() : toast.resume(),
      get onActivate() {
        return toast.activate;
      }
    })
  });
}
function init() {
  const [store, setStore] = createStore({
    currentToast: null,
    queue: []
  });
  let timeoutHandle = null;
  let startedAt = 0;
  let remaining = 0;
  let paused = false;
  const clear = () => {
    if (!timeoutHandle) return;
    clearTimeout(timeoutHandle);
    timeoutHandle = null;
  };
  const start = duration => {
    clear();
    remaining = duration;
    startedAt = Date.now();
    timeoutHandle = setTimeout(() => dismiss(), duration).unref();
  };
  const dismiss = () => {
    clear();
    const next = store.queue[0];
    setStore("queue", queue => queue.slice(1));
    setStore("currentToast", next ?? null);
    if (!next) {
      paused = false;
      return;
    }
    remaining = next.duration;
    if (!paused) start(next.duration);
  };
  const toast = {
    show(options) {
      const toastOptions = {
        ...options,
        duration: options.duration ?? 5000
      };
      if (store.currentToast && (paused || store.queue.length > 0)) {
        setStore("queue", queue => [...queue, toastOptions]);
        return;
      }
      setStore("currentToast", toastOptions);
      start(toastOptions.duration);
    },
    error: err => {
      toast.show({
        variant: "error",
        message: errorMessage(err)
      });
    },
    pause() {
      if (!store.currentToast || paused) return;
      paused = true;
      remaining = Math.max(0, remaining - (Date.now() - startedAt));
      clear();
    },
    resume() {
      if (!store.currentToast || !paused) return;
      paused = false;
      start(remaining);
    },
    dismiss,
    activate() {
      const action = store.currentToast?.action;
      dismiss();
      action?.run();
    },
    get currentToast() {
      return store.currentToast;
    },
    get pending() {
      return store.queue.length;
    }
  };
  onCleanup(clear);
  return toast;
}
const ctx = createContext();
export function ToastProvider(props) {
  const value = init();
  return _$createComponent(ctx.Provider, {
    value: value,
    get children() {
      return props.children;
    }
  });
}
export function useToast() {
  const value = useContext(ctx);
  if (!value) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return value;
}