import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { createMemo, For, Show, createEffect, onMount, onCleanup } from "solid-js";
import { createStore } from "solid-js/store";
import { TextAttributes } from "@opentui/core";
import { useData } from "../../../context/data";
import { useClient } from "../../../context/client";
import { useTheme } from "../../../context/theme";
import { Keymap } from "../../../context/keymap";
import { useComposerTab } from "./context";
import { useDialog } from "../../../ui/dialog";
import { DialogShellOutput } from "../../../component/dialog-shell-output";
export function ShellTab(props) {
  const data = useData();
  const client = useClient();
  const theme = useTheme();
  const composer = useComposerTab();
  const shortcuts = Keymap.useShortcuts();
  const dialog = useDialog();
  const entries = createMemo(() => data.shell.listBySession(props.sessionID).filter(shell => shell.status === "running"));
  const [store, setStore] = createStore({
    selected: 0
  });
  let scroll;
  const selectedEntry = createMemo(() => entries()[store.selected]);
  const open = () => {
    const entry = selectedEntry();
    if (entry) dialog.replace(() => _$createComponent(DialogShellOutput, {
      shell: entry,
      get location() {
        return entry.location;
      }
    }));
  };
  createEffect(() => {
    if (store.selected >= entries().length) setStore("selected", Math.max(0, entries().length - 1));
  });
  createEffect(() => {
    if (!scroll) return;
    const target = scroll.getChildren()[store.selected];
    if (!target) return;
    const y = target.y - scroll.y;
    if (y >= scroll.height || y < 0) {
      const center = Math.floor(scroll.height / 2);
      scroll.scrollBy(y - center);
    }
  });
  onMount(() => {
    const cleanup = composer.register({
      id: "shell",
      label: "Shell",
      hints: () => selectedEntry() ? [{
        label: "output",
        shortcut: shortcuts.get("composer.shell.select") ?? ""
      }, {
        label: "kill",
        shortcut: shortcuts.get("composer.shell.kill") ?? ""
      }] : []
    });
    onCleanup(cleanup);
  });
  Keymap.createLayer(() => ({
    mode: "composer",
    enabled: () => composer.active("shell"),
    priority: 1,
    commands: [{
      id: "composer.shell.up",
      title: "Previous shell",
      group: "Composer",
      run() {
        if (store.selected === 0) {
          composer.close();
          return;
        }
        setStore("selected", prev => prev - 1);
      }
    }, {
      id: "composer.shell.down",
      title: "Next shell",
      group: "Composer",
      run() {
        const list = entries();
        if (list.length === 0) return;
        setStore("selected", prev => (prev + 1) % list.length);
      }
    }, {
      id: "composer.shell.select",
      title: "View shell output",
      group: "Composer",
      run: open
    }, {
      id: "composer.shell.kill",
      title: "Kill shell command",
      group: "Composer",
      run() {
        const entry = selectedEntry();
        if (!entry) return;
        void client.api.shell.remove({
          id: entry.id,
          location: {
            directory: entry.location.directory
          }
        });
      }
    }]
  }));
  return _$createComponent(Show, {
    get when() {
      return composer.active("shell");
    },
    get children() {
      var _el$ = _$createElement("scrollbox");
      _$use(r => scroll = r, _el$);
      _$setProp(_el$, "scrollbarOptions", {
        visible: false
      });
      _$setProp(_el$, "maxHeight", 5);
      _$insert(_el$, _$createComponent(Show, {
        get when() {
          return entries().length > 0;
        },
        get fallback() {
          return (() => {
            var _el$2 = _$createElement("text");
            _$insertNode(_el$2, _$createTextNode(` No shell commands`));
            _$effect(_$p => _$setProp(_el$2, "fg", theme.text.muted, _$p));
            return _el$2;
          })();
        },
        get children() {
          return _$createComponent(For, {
            get each() {
              return entries();
            },
            children: (shell, index) => {
              const active = createMemo(() => index() === store.selected);
              return (() => {
                var _el$4 = _$createElement("box"),
                  _el$5 = _$createElement("text");
                _$insertNode(_el$4, _el$5);
                _$setProp(_el$4, "flexDirection", "row");
                _$setProp(_el$4, "paddingLeft", 1);
                _$setProp(_el$4, "paddingRight", 1);
                _$setProp(_el$4, "onMouseMove", () => setStore("selected", index()));
                _$setProp(_el$4, "onMouseUp", () => {
                  setStore("selected", index());
                  open();
                });
                _$setProp(_el$5, "wrapMode", "none");
                _$insert(_el$5, () => shell.command.split("\n", 1)[0]);
                _$effect(_p$ => {
                  var _v$ = active() ? theme.background.action.primary.focused : theme.background.action.primary.base,
                    _v$2 = active() ? theme.text.action.primary.focused : theme.text.action.primary.base,
                    _v$3 = active() ? TextAttributes.BOLD : undefined;
                  _v$ !== _p$.e && (_p$.e = _$setProp(_el$4, "backgroundColor", _v$, _p$.e));
                  _v$2 !== _p$.t && (_p$.t = _$setProp(_el$5, "fg", _v$2, _p$.t));
                  _v$3 !== _p$.a && (_p$.a = _$setProp(_el$5, "attributes", _v$3, _p$.a));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined,
                  a: undefined
                });
                return _el$4;
              })();
            }
          });
        }
      }));
      return _el$;
    }
  });
}