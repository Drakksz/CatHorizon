import { createComponent as _$createComponent } from "@opentui/solid";
import { createMemo, createSignal, onMount, Show } from "solid-js";
import { useData } from "../../context/data";
import { useRoute } from "../../context/route";
import { useClient } from "../../context/client";
import { Spinner } from "../../component/spinner";
import { DialogSelect } from "../../ui/dialog-select";
import { DIALOG_LIST_INSET, DialogHeader, DialogLayout, useDialog } from "../../ui/dialog";
import { useToast } from "../../ui/toast";
import { errorMessage } from "../../util/error";
import { Locale } from "../../util/locale";
import { usePromptRestore } from "../../prompt/restore";
export function DialogFork(props) {
  const data = useData();
  const dialog = useDialog();
  const client = useClient();
  const route = useRoute();
  const toast = useToast();
  const restorePrompt = usePromptRestore();
  const [pending, setPending] = createSignal(!!props.messageID);
  const fork = async messageID => {
    setPending(true);
    const message = messageID ? data.session.message.get(props.sessionID, messageID) : undefined;
    const prompt = message?.type === "user" ? await restorePrompt(message, {
      allowMissing: false
    }).catch(error => {
      toast.show({
        message: errorMessage(error),
        variant: "error",
        duration: 5000
      });
      return null;
    }) : undefined;
    if (prompt === null) return dialog.clear();
    const result = await client.api.session.fork({
      sessionID: props.sessionID,
      before: messageID
    }).catch(error => {
      toast.show({
        message: errorMessage(error),
        variant: "error",
        duration: 5000
      });
      return undefined;
    });
    if (!result) return dialog.clear();
    route.navigate({
      sessionID: result.id,
      type: "session",
      prompt: prompt && {
        ...prompt,
        agents: prompt.agents ?? []
      }
    });
    dialog.clear();
    toast.show({
      message: "Forked session",
      variant: "success",
      duration: 4000
    });
  };
  onMount(() => {
    dialog.setSize("large");
    if (props.messageID) void fork(props.messageID);
  });
  const options = createMemo(() => [{
    title: "Full session",
    value: undefined,
    onSelect: () => fork()
  }, ...data.session.message.list(props.sessionID).filter(message => message.type === "user").toReversed().map(message => ({
    title: message.text.replace(/\n/g, " "),
    value: message.id,
    footer: Locale.time(message.time.created),
    onSelect: () => fork(message.id)
  }))]);
  return _$createComponent(Show, {
    get when() {
      return !pending();
    },
    get fallback() {
      return _$createComponent(DialogLayout, {
        inset: DIALOG_LIST_INSET,
        get header() {
          return _$createComponent(DialogHeader, {
            title: "Fork session"
          });
        },
        get children() {
          return _$createComponent(Spinner, {
            children: "Forking session\u2026"
          });
        }
      });
    },
    get children() {
      return _$createComponent(DialogSelect, {
        onMove: option => props.onMove?.(option.value),
        title: "Fork session",
        get options() {
          return options();
        }
      });
    }
  });
}