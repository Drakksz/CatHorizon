import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { TextAttributes } from "@opentui/core";
import { Keymap } from "../../../context/keymap";
import { useSessionTerminals } from "../../../context/session-terminals";
import { useTheme } from "../../../context/theme";
import { useToast } from "../../../ui/toast";
import { useComposerTab } from "./context";
export function TerminalsTab(props) {
  const composer = useComposerTab();
  const terminals = useSessionTerminals();
  const theme = useTheme();
  const toast = useToast();
  const failure = () => toast.show({
    variant: "error",
    message: "Unable to load terminal"
  });
  const [selected, setSelected] = createSignal();
  const session = () => terminals.get(props.sessionID);
  const entries = () => session()?.terminals ?? [];
  onMount(() => {
    const cleanup = composer.register({
      id: "terminals",
      label: "Terminals"
    });
    onCleanup(cleanup);
  });
  createEffect(() => {
    if (!composer.active("terminals")) return;
    const index = entries().findIndex(terminal => terminal.id === props.visibleTerminalID);
    setSelected(index < 0 ? undefined : index);
  });
  const select = () => {
    const index = selected();
    if (index === undefined) return;
    const terminal = entries()[index];
    composer.close();
    if (terminal) {
      void terminals.selectTerminal(props.sessionID, terminal.id).catch(failure);
      return;
    }
    void terminals.newTerminal(props.sessionID).catch(failure);
  };
  Keymap.createLayer(() => ({
    mode: "composer",
    enabled: () => composer.active("terminals"),
    priority: 1,
    commands: [{
      id: "composer.terminal.up",
      title: "Previous terminal",
      group: "Composer",
      run: () => setSelected(index => ((index ?? 0) + entries().length) % (entries().length + 1))
    }, {
      id: "composer.terminal.down",
      title: "Next terminal",
      group: "Composer",
      run: () => setSelected(index => ((index ?? -1) + 1) % (entries().length + 1))
    }, {
      id: "composer.terminal.select",
      title: "Select terminal",
      group: "Composer",
      run: select
    }]
  }));
  return _$createComponent(Show, {
    get when() {
      return composer.active("terminals");
    },
    get children() {
      var _el$ = _$createElement("scrollbox");
      _$setProp(_el$, "scrollbarOptions", {
        visible: false
      });
      _$setProp(_el$, "maxHeight", 5);
      _$insert(_el$, _$createComponent(For, {
        get each() {
          return [...entries(), undefined];
        },
        children: (terminal, index) => {
          const active = createMemo(() => index() === selected());
          const current = () => terminal !== undefined && terminal.id === props.visibleTerminalID;
          return (() => {
            var _el$2 = _$createElement("box"),
              _el$3 = _$createElement("text");
            _$insertNode(_el$2, _el$3);
            _$setProp(_el$2, "flexDirection", "row");
            _$setProp(_el$2, "paddingLeft", 1);
            _$setProp(_el$2, "paddingRight", 1);
            _$setProp(_el$2, "onMouseMove", () => setSelected(index()));
            _$setProp(_el$2, "onMouseUp", () => {
              setSelected(index());
              select();
            });
            _$setProp(_el$3, "wrapMode", "none");
            _$setProp(_el$3, "truncate", true);
            _$insert(_el$3, () => terminal?.foregroundProcess ?? terminal?.title ?? "+ New terminal");
            _$effect(_p$ => {
              var _v$ = active() ? theme.background.action.primary.focused : current() ? theme.background.action.primary.selected : theme.background.action.primary.base,
                _v$2 = active() ? theme.text.action.primary.focused : current() ? theme.text.action.primary.selected : theme.text.action.primary.base,
                _v$3 = active() ? TextAttributes.BOLD : undefined;
              _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "backgroundColor", _v$, _p$.e));
              _v$2 !== _p$.t && (_p$.t = _$setProp(_el$3, "fg", _v$2, _p$.t));
              _v$3 !== _p$.a && (_p$.a = _$setProp(_el$3, "attributes", _v$3, _p$.a));
              return _p$;
            }, {
              e: undefined,
              t: undefined,
              a: undefined
            });
            return _el$2;
          })();
        }
      }));
      return _el$;
    }
  });
}