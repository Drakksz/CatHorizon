import { createComponent as _$createComponent } from "@opentui/solid";
import { useRenderer } from "@opentui/solid";
import { createContext, onCleanup, useContext } from "solid-js";
import { createTuiAttention } from "../attention";
import { useConfig } from "../config";
const AttentionContext = createContext();
export function AttentionProvider(props) {
  const config = useConfig();
  const attention = createTuiAttention({
    renderer: useRenderer(),
    config: config.data
  });
  onCleanup(() => attention.dispose());
  return _$createComponent(AttentionContext.Provider, {
    value: attention,
    get children() {
      return props.children;
    }
  });
}
export function useAttention() {
  const attention = useContext(AttentionContext);
  if (!attention) throw new Error("AttentionProvider is missing");
  return attention;
}