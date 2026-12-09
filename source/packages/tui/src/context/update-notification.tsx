import { createComponent as _$createComponent } from "@opentui/solid";
import { createSignal, onCleanup, onMount } from "solid-js";
import { createSimpleContext } from "./helper";
import { useLog } from "./log";
import { useStorage } from "./storage";
import { useEvent } from "./event";
import { errorMessage } from "../util/error";
import { useExit } from "./exit";
import { useEpilogue } from "./epilogue";
import { useDialog } from "../ui/dialog";
import { DialogUpdate } from "../component/dialog-update";
export const {
  use: useUpdateNotification,
  provider: UpdateNotificationProvider
} = createSimpleContext({
  name: "UpdateNotification",
  init: props => {
    const event = useEvent();
    const exit = useExit();
    const epilogue = useEpilogue();
    const dialog = useDialog();
    const log = useLog({
      component: "update-notification"
    });
    const [state, setState] = createSignal();
    const [notification, setNotification] = createSignal();
    const [notifications, markNotification] = useStorage().store("update-notifications", {
      initial: {
        versions: []
      }
    });
    const notify = notice => {
      if (!props.updater) return;
      // Every way out of the TUI after a local install tells the user to start the new version.
      if (notice.type === "installed" && !(notice.source === "server" && notice.remote)) epilogue.updatedVersion(notice.version);
      if (notifications.versions.includes(`${notice.source}:${notice.version}`) || notice.source === "client" && notifications.versions.includes(notice.version)) return;
      setNotification(current => {
        if (notice.source === "server" && current?.source === "client") return current;
        return notice;
      });
    };
    const dismiss = () => {
      const current = notification();
      if (!current) return;
      setNotification(undefined);
      // Only interactions with the automatic notification update its history.
      void markNotification(draft => {
        draft.versions = [...draft.versions, `${current.source}:${current.version}`].slice(-100);
      }).catch(error => log.error("failed to persist update notification", {
        error
      }));
    };
    const install = async () => {
      const updater = props.updater;
      const current = state();
      if (!updater || !current || current.type !== "available") return;
      setState({
        type: "installing",
        version: current.version
      });
      await updater.apply(current.version).then(() => {
        epilogue.updatedVersion(current.version);
        setState({
          type: "installed",
          version: current.version
        });
      }, error => setState({
        type: "failed",
        message: errorMessage(error)
      }));
    };
    const check = async signal => {
      const updater = props.updater;
      if (!updater || state()?.type === "installing") return;
      const result = await updater.check(signal, version => {
        if (!signal.aborted) setState({
          type: "installing",
          version
        });
      }).finally(() => {
        if (state()?.type === "installing") setState(undefined);
      });
      if (signal.aborted) return;
      if (result?.type === "unavailable") return result.message;
      if (result?.type === "installed") epilogue.updatedVersion(result.version);
      setState(result);
    };
    const restart = () => {
      const current = state();
      if (current?.type !== "installed") return;
      exit();
    };
    const open = origin => {
      if (!props.updater) return;
      const current = notification();
      const known = current && (current.source === "client" || !current.remote) ? current : undefined;
      if (origin === "notification" && !known) return;
      const active = state();
      // The notification can predate an installation through /update.
      if (known && active?.type !== "installing" && !(active?.type === "installed" && active.version === known.version)) setState({
        type: known.type,
        version: known.version
      });
      const status = state()?.type;
      dialog.replace(() => _$createComponent(DialogUpdate, {
        check: status === undefined || status === "failed" ? check : undefined,
        state: state,
        skip: dismiss,
        install: install,
        restart: restart
      }));
    };
    onMount(() => {
      if (!props.updater) return;
      onCleanup(props.updater.subscribe(notice => notify({
        ...notice,
        source: "client"
      })));
    });
    onCleanup(event.on("installation.update-available", event => notify({
      source: "server",
      remote: props.updater?.remote ?? false,
      type: "available",
      version: event.data.version
    })));
    onCleanup(event.on("installation.updated", event => notify({
      source: "server",
      remote: props.updater?.remote ?? false,
      type: "installed",
      version: event.data.version
    })));
    return {
      notification,
      dismiss,
      open: props.updater ? open : undefined
    };
  }
});