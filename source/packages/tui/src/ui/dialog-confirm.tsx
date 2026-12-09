import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Keymap } from "../context/keymap";
import { useTheme } from "../context/theme";
import { useNewDesigns } from "../config";
import { DialogButtons, DialogHeader, DialogLayout, useDialog } from "./dialog";
import { createStore } from "solid-js/store";
import { Locale } from "../util/locale";
const keys = ["cancel", "confirm"];
export function DialogConfirm(props) {
  const dialog = useDialog();
  const theme = useTheme().surface("dialog");
  const newDesigns = useNewDesigns();
  const [store, setStore] = createStore({
    active: "confirm"
  });
  const choose = key => {
    if (key === "confirm") props.onConfirm?.();
    if (key === "cancel") props.onCancel?.();
    dialog.clear();
  };
  const toggle = () => setStore("active", store.active === "confirm" ? "cancel" : "confirm");
  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [{
      bind: "return",
      title: "Confirm dialog selection",
      group: "Dialog",
      run: () => choose(store.active)
    }, {
      bind: "left",
      title: "Previous dialog option",
      group: "Dialog",
      run: toggle
    }, {
      bind: "right",
      title: "Next dialog option",
      group: "Dialog",
      run: toggle
    }, {
      bind: "tab",
      title: "Next dialog option",
      group: "Dialog",
      run: toggle
    }, {
      bind: "shift+tab",
      title: "Previous dialog option",
      group: "Dialog",
      run: toggle
    }, ...(newDesigns() ? [{
      bind: "escape",
      title: "Cancel",
      group: "Dialog",
      run: () => choose("cancel")
    }] : [])]
  }));
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        get title() {
          return props.title;
        }
      });
    },
    get buttons() {
      return _$createComponent(DialogButtons, {
        get buttons() {
          return keys.map(key => ({
            label: Locale.titlecase(props.label?.[key] ?? key),
            run: () => choose(key)
          }));
        },
        get active() {
          return keys.indexOf(store.active);
        },
        onActive: index => setStore("active", keys[index])
      });
    },
    get children() {
      var _el$ = _$createElement("text");
      _$insert(_el$, () => props.message);
      _$effect(_$p => _$setProp(_el$, "fg", theme.text.muted, _$p));
      return _el$;
    }
  });
}