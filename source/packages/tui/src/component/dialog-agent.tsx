import { createComponent as _$createComponent } from "@opentui/solid";
import { createMemo } from "solid-js";
import { useLocal } from "../context/local";
import { DialogSelect } from "../ui/dialog-select";
import { useDialog } from "../ui/dialog";
export function DialogAgent() {
  const local = useLocal();
  const dialog = useDialog();
  const options = createMemo(() => local.agent.list().map(item => {
    return {
      value: item.id,
      title: item.id,
      description: item.description
    };
  }));
  return _$createComponent(DialogSelect, {
    title: "Select agent",
    searchInTitle: true,
    titlePlaceholder: "Search agents",
    get current() {
      return local.agent.current()?.id;
    },
    get options() {
      return options();
    },
    onSelect: option => {
      local.agent.set(option.value);
      dialog.clear();
    }
  });
}