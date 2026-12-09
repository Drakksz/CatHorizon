import { createComponent as _$createComponent } from "@opentui/solid";
import { createContext, useContext } from "solid-js";
const ClipboardContext = createContext();
export function ClipboardProvider(props) {
  return _$createComponent(ClipboardContext.Provider, {
    get value() {
      return props.value;
    },
    get children() {
      return props.children;
    }
  });
}
export function useClipboard() {
  const value = useContext(ClipboardContext);
  if (!value) throw new Error("useClipboard must be used within a ClipboardProvider");
  return value;
}