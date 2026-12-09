import { createComponent as _$createComponent } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createMemo } from "solid-js";
import { useLocal } from "../context/local";
import { DialogSelect } from "../ui/dialog-select";
import { useDialog } from "../ui/dialog";
import { useNewDesigns } from "../config";
export function DialogVariant() {
  const local = useLocal();
  const dialog = useDialog();
  const newDesigns = useNewDesigns();
  const options = createMemo(() => [{
    value: "default",
    title: "Default",
    onSelect: () => {
      dialog.clear();
      local.model.variant.set(undefined);
    }
  }, ...local.model.variant.list().filter(variant => variant !== "default").map(variant => ({
    value: variant,
    title: variant,
    onSelect: () => {
      dialog.clear();
      local.model.variant.set(variant);
    }
  }))]);
  return _$createComponent(DialogSelect, {
    get options() {
      return options();
    },
    title: "Select variant",
    get renderFilter() {
      return !newDesigns();
    },
    get current() {
      return local.model.variant.current() ?? "default";
    },
    flat: true
  });
}