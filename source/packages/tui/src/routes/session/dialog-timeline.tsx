import { createComponent as _$createComponent } from "@opentui/solid";
import { createMemo, onMount } from "solid-js";
import { useData } from "../../context/data";
import { DialogSelect } from "../../ui/dialog-select";
import { Locale } from "../../util/locale";
import { DialogMessage } from "./dialog-message";
import { useDialog } from "../../ui/dialog";
export function DialogTimeline(props) {
  const data = useData();
  const dialog = useDialog();
  onMount(() => {
    dialog.setSize("large");
  });
  const options = createMemo(() => {
    const messages = data.session.message.list(props.sessionID);
    const result = [];
    for (const message of messages) {
      if (message.type !== "user") continue;
      result.push({
        title: message.text.replace(/\n/g, " "),
        value: message.id,
        footer: Locale.time(message.time.created),
        onSelect: dialog => {
          dialog.replace(() => _$createComponent(DialogMessage, {
            get messageID() {
              return message.id;
            },
            get sessionID() {
              return props.sessionID;
            }
          }));
        }
      });
    }
    result.reverse();
    return result;
  });
  return _$createComponent(DialogSelect, {
    onMove: option => props.onMove(option.value),
    title: "Timeline",
    searchInTitle: true,
    titlePlaceholder: "Search timeline",
    get options() {
      return options();
    }
  });
}