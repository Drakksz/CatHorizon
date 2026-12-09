import { createComponent as _$createComponent } from "@opentui/solid";
import { createContext, createMemo, getOwner, useContext } from "solid-js";
const Context = createContext(() => true);

/** Disabling a subtree also disables every nested interactivity provider. */
export function InteractivityProvider(props) {
  const parent = useInteractivity();
  const enabled = createMemo(() => parent() && props.enabled);
  return _$createComponent(Context.Provider, {
    value: enabled,
    get children() {
      return props.children;
    }
  });
}

/** Shared by keymap consumers and native input/focus handlers. Defaults to enabled. */
export function useInteractivity() {
  return useContext(Context);
}

/** Forwarded APIs use the calling component's context, or their captured context outside a Solid owner. */
export function resolveInteractivity(fallback) {
  return getOwner() ? useInteractivity() : fallback;
}