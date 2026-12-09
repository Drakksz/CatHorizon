import { createComponent as _$createComponent } from "@opentui/solid";
import { DialogPrompt } from "../ui/dialog-prompt";
import { useDialog } from "../ui/dialog";
import { useClient } from "../context/client";
import { useToast } from "../ui/toast";
import { errorMessage } from "../util/error";
export function DialogSessionRename(props) {
  const dialog = useDialog();
  const client = useClient();
  const toast = useToast();
  return _$createComponent(DialogPrompt, {
    title: "Rename session",
    placeholder: "Session title",
    get value() {
      return props.currentTitle;
    },
    onConfirm: value => {
      const title = value.trim();
      if (!title) return;
      void client.api.session.update({
        sessionID: props.sessionID,
        title
      }).then(() => dialog.clear()).catch(error => toast.show({
        message: `Failed to rename session: ${errorMessage(error)}`,
        variant: "error",
        duration: 5000
      }));
    },
    onCancel: () => dialog.clear()
  });
}
DialogSessionRename.show = (dialog, sessionID, currentTitle) => dialog.replace(() => _$createComponent(DialogSessionRename, {
  sessionID: sessionID,
  currentTitle: currentTitle
}));