import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createSignal } from "solid-js";
import { useLarpcode } from "../context/larpcode";
import { useTheme } from "../context/theme";
import { useDialog } from "../ui/dialog";
import { DialogLarpcodeSettings } from "./dialog-larpcode-settings";

/** Cells reserved at the right end of the horizontal tab strip. */
export const LARPCODE_BUTTON_WIDTH = 4;
export function LarpcodeButton() {
  const larpcode = useLarpcode();
  const dialog = useDialog();
  const theme = useTheme();
  const [hovered, setHovered] = createSignal(false);
  const warning = () => larpcode.missing() > 0;
  return (() => {
    var _el$ = _$createElement("text");
    _$setProp(_el$, "width", 4);
    _$setProp(_el$, "flexShrink", 0);
    _$setProp(_el$, "selectable", false);
    _$setProp(_el$, "onMouseOver", () => setHovered(true));
    _$setProp(_el$, "onMouseOut", () => setHovered(false));
    _$setProp(_el$, "onMouseUp", event => {
      event.preventDefault();
      event.stopPropagation();
      dialog.replace(() => _$createComponent(DialogLarpcodeSettings, {}));
    });
    _$insert(_el$, () => warning() ? " ⚙! " : " ⚙  ");
    _$effect(_p$ => {
      var _v$ = warning() ? theme.text.feedback.warning.base : hovered() ? theme.text.base : theme.text.muted,
        _v$2 = hovered() ? theme.background.action.primary.hovered : undefined;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "fg", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "bg", _v$2, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$;
  })();
}