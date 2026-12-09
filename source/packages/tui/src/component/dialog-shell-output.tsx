import { memo as _$memo } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { TextAttributes } from "@opentui/core";
import { useTerminalDimensions } from "@opentui/solid";
import { isShellNotFoundError } from "@opencode/client";
import { createEffect, createMemo, createSignal, onCleanup, Show, untrack } from "solid-js";
import stripAnsi from "strip-ansi";
import { useNewDesigns } from "../config";
import { useClient } from "../context/client";
import { useClipboard } from "../context/clipboard";
import { Keymap } from "../context/keymap";
import { useTheme } from "../context/theme";
import { DialogFooter, DialogHeader, DialogLayout, useDialog } from "../ui/dialog";
import { useToast } from "../ui/toast";
const PAGE_BYTES = 64 * 1024;
export function DialogShellOutput(props) {
  const client = useClient();
  const dialog = useDialog();
  const theme = useTheme().surface("dialog");
  const dimensions = useTerminalDimensions();
  const clipboard = useClipboard();
  const toast = useToast();
  const newDesigns = useNewDesigns();
  const [copied, setCopied] = createSignal();
  const [info, setInfo] = createSignal(props.shell);
  const [output, setOutput] = createSignal();
  const [omitted, setOmitted] = createSignal(false);
  const [error, setError] = createSignal("");
  const text = createMemo(() => stripAnsi(output() ?? "").replace(/\r\n?/g, "\n"));
  const height = () => Math.max(3, Math.floor(dimensions().height * 0.6) - 6);
  let scroll;
  dialog.setSize("xlarge");
  dialog.setCentered(true);
  createEffect(() => {
    // The running-shell inventory drops exited commands. Keep this view tied to
    // the opened ID and its original Location, not the list's current selection.
    const id = props.shell.id;
    const location = {
      directory: props.location.directory
    };
    let cursor;
    let disposed = false;
    let missing = false;
    let timer;
    const load = async () => {
      if (untrack(info).status === "running") {
        const current = await client.api.shell.get({
          id,
          location
        });
        if (disposed) return false;
        setInfo(current.data);
      }
      if (cursor === undefined) {
        const head = await client.api.shell.output({
          id,
          location,
          cursor: Number.MAX_SAFE_INTEGER
        });
        if (disposed) return false;
        cursor = Math.max(0, head.data.size - PAGE_BYTES);
        setOmitted(cursor > 0);
      }
      const page = await client.api.shell.output({
        id,
        location,
        cursor,
        limit: PAGE_BYTES
      });
      if (disposed) return false;
      cursor = page.data.cursor;
      setOutput(previous => {
        const next = (previous ?? "") + page.data.output;
        if (next.length > PAGE_BYTES) setOmitted(true);
        return next.slice(-PAGE_BYTES);
      });
      setError("");
      return cursor < page.data.size;
    };
    const poll = () => {
      void load().catch(cause => {
        if (disposed) return;
        missing = isShellNotFoundError(cause);
        setError(missing ? "Shell output is no longer available." : "Unable to read shell output. Retrying…");
      }).then(more => {
        // Poll only while the viewer is open, including after exit so the final
        // file flush is observed. Never overlap reads or reload earlier pages.
        if (!disposed && !missing) timer = setTimeout(poll, more ? 0 : 1_000);
      });
    };
    poll();
    onCleanup(() => {
      disposed = true;
      clearTimeout(timer);
    });
  });
  const status = () => {
    if (info().status === "running") return "Running";
    if (info().status === "timeout") return "Timed out";
    if (info().status === "killed") return "Killed";
    return info().exit === undefined ? "Exited" : `Exited · code ${info().exit}`;
  };
  const copy = kind => {
    const value = kind === "command" ? props.shell.command : text();
    if (!value) return;
    void clipboard.write(value).then(() => setCopied(kind)).catch(toast.error);
  };
  const copyAction = (kind, key) => copied() === kind ? {
    title: "✓ copied",
    color: theme.text.feedback.success.base,
    onTrigger: () => copy(kind)
  } : {
    title: `copy ${kind}`,
    key,
    onTrigger: () => copy(kind)
  };
  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [...(newDesigns() ? [{
      bind: "c",
      title: "Copy command",
      group: "Shell",
      run: () => copy("command")
    }, {
      bind: "o",
      title: "Copy output",
      group: "Shell",
      run: () => copy("output")
    }] : []), {
      bind: "up",
      title: "Scroll output up",
      group: "Shell",
      run: () => scroll?.scrollBy(-1)
    }, {
      bind: "down",
      title: "Scroll output down",
      group: "Shell",
      run: () => scroll?.scrollBy(1)
    }, {
      bind: "pageup",
      title: "Previous output page",
      group: "Shell",
      run: () => scroll?.scrollBy(-height())
    }, {
      bind: "pagedown",
      title: "Next output page",
      group: "Shell",
      run: () => scroll?.scrollBy(height())
    }, {
      bind: "home",
      title: "First loaded output",
      group: "Shell",
      run: () => scroll?.scrollTo(0)
    }, {
      bind: "end",
      title: "Follow shell output",
      group: "Shell",
      run: () => scroll?.scrollTo(Infinity)
    }]
  }));
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        get gap() {
          return dimensions().width < 60 ? 1 : 2;
        },
        get titleView() {
          return (() => {
            var _el$9 = _$createElement("text");
            _$insertNode(_el$9, _$createTextNode(`Shell output`));
            _$setProp(_el$9, "flexGrow", 1);
            _$effect(_p$ => {
              var _v$4 = theme.text.base,
                _v$5 = TextAttributes.BOLD;
              _v$4 !== _p$.e && (_p$.e = _$setProp(_el$9, "fg", _v$4, _p$.e));
              _v$5 !== _p$.t && (_p$.t = _$setProp(_el$9, "attributes", _v$5, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$9;
          })();
        },
        get children() {
          var _el$8 = _$createElement("text");
          _$insert(_el$8, status);
          _$effect(_$p => _$setProp(_el$8, "fg", theme.text.muted, _$p));
          return _el$8;
        }
      });
    },
    get footer() {
      return {
        actions: {
          primary: [{
            title: "follow",
            key: "end",
            onTrigger: () => scroll?.scrollTo(Infinity)
          }, copyAction("command", "c"), copyAction("output", "o")]
        }
      };
    },
    get legacyFooter() {
      return _$createComponent(DialogFooter, {
        actions: {
          secondary: [{
            title: "scroll",
            key: "↑/↓"
          }, {
            title: "follow",
            key: "end"
          }, {
            title: "back",
            key: "esc"
          }]
        }
      });
    },
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("text"),
        _el$5 = _$createElement("scrollbox"),
        _el$6 = _$createElement("text");
      _$insertNode(_el$, _el$2);
      _$insertNode(_el$, _el$5);
      _$setProp(_el$, "gap", 1);
      _$setProp(_el$2, "maxHeight", 3);
      _$setProp(_el$2, "wrapMode", "word");
      _$insert(_el$2, () => props.shell.command);
      _$insert(_el$, _$createComponent(Show, {
        get when() {
          return omitted();
        },
        get children() {
          var _el$3 = _$createElement("text");
          _$insertNode(_el$3, _$createTextNode(`Earlier output omitted · showing recent output`));
          _$effect(_$p => _$setProp(_el$3, "fg", theme.text.muted, _$p));
          return _el$3;
        }
      }), _el$5);
      _$insertNode(_el$5, _el$6);
      _$use(value => scroll = value, _el$5);
      _$setProp(_el$5, "id", "shell-output-scroll");
      _$setProp(_el$5, "stickyScroll", true);
      _$setProp(_el$5, "stickyStart", "bottom");
      _$setProp(_el$5, "scrollbarOptions", {
        visible: false
      });
      _$setProp(_el$6, "wrapMode", "word");
      _$insert(_el$6, () => text() || (output() === undefined ? "Loading output…" : "No captured output. Output redirected to files is not shown here."));
      _$insert(_el$, _$createComponent(Show, {
        get when() {
          return error();
        },
        get children() {
          var _el$7 = _$createElement("text");
          _$insert(_el$7, error);
          _$effect(_$p => _$setProp(_el$7, "fg", theme.text.feedback.error.base, _$p));
          return _el$7;
        }
      }), null);
      _$effect(_p$ => {
        var _v$ = theme.text.muted,
          _v$2 = height(),
          _v$3 = theme.text.base;
        _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "fg", _v$, _p$.e));
        _v$2 !== _p$.t && (_p$.t = _$setProp(_el$5, "height", _v$2, _p$.t));
        _v$3 !== _p$.a && (_p$.a = _$setProp(_el$6, "fg", _v$3, _p$.a));
        return _p$;
      }, {
        e: undefined,
        t: undefined,
        a: undefined
      });
      return _el$;
    }
  });
}