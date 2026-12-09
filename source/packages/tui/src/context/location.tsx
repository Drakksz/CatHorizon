import { createComponent as _$createComponent } from "@opentui/solid";
import { isLocationNotFoundError } from "@opencode/client";
import { retry } from "@opencode/util/retry";
import { createContext, createMemo, createSignal, onCleanup, useContext } from "solid-js";
import { useClient } from "./client";
import { useData } from "./data";
const context = createContext();
export function LocationProvider(props) {
  const client = useClient();
  const data = useData();
  const [ref, setRef] = createSignal();
  const [error, setError] = createSignal();
  let generation = 0;
  const current = createMemo(() => data.location.info(ref()));
  function sync(location) {
    if (!location) return;
    const attempt = ++generation;
    const defaultLocation = data.location.default();
    const target = location.directory === defaultLocation.directory && location.workspaceID === defaultLocation.workspaceID ? undefined : location;
    setError(undefined);
    // Only the server's typed LocationNotFoundError proves the folder is gone. Other failures, such as
    // plugins still activating after a restart, are retried and never block the composer.
    void retry(() => generation === attempt ? data.location.sync(target) : Promise.resolve(), {
      retryIf: cause => generation === attempt && !isLocationNotFoundError(cause)
    }).catch(cause => {
      const current = ref();
      if (!isLocationNotFoundError(cause) || generation !== attempt || current?.directory !== location.directory || current.workspaceID !== location.workspaceID) return;
      setError({
        location,
        cause
      });
    });
  }
  function set(location) {
    setRef(location);
    if (client.connection.status() === "connected") sync(location);
  }
  onCleanup(client.event.on("server.connected", () => sync(ref())));
  return _$createComponent(context.Provider, {
    value: {
      get current() {
        return current();
      },
      get ref() {
        return ref();
      },
      get error() {
        return error();
      },
      set
    },
    get children() {
      return props.children;
    }
  });
}
export function useLocation() {
  const value = useContext(context);
  if (!value) throw new Error("Location context must be used within a LocationProvider");
  return value;
}