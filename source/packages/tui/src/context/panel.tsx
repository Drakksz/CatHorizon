import { createComponent as _$createComponent } from "@opentui/solid";
import { batch, createContext, createMemo, createSignal, useContext } from "solid-js";
import { SESSION_PANEL_SPLIT_MIN_WIDTH } from "../ui/layout";
export function createPanelState() {
  const [current, setCurrent] = createSignal();
  const [requested, setRequested] = createSignal("panel");
  const [width, setWidth] = createSignal(0);
  const canSplit = () => width() >= SESSION_PANEL_SPLIT_MIN_WIDTH;
  const presentation = createMemo(() => canSplit() ? requested() : "fullscreen");
  return {
    current,
    width,
    canSplit,
    presentation,
    setWidth,
    open(target, presentation = "panel") {
      batch(() => {
        setRequested(presentation);
        setCurrent(current => current?.plugin === target.plugin && current.name === target.name && current.sessionID === target.sessionID ? current : target);
      });
    },
    close: () => setCurrent(),
    release(plugin) {
      if (current()?.plugin !== plugin) return;
      setCurrent();
    },
    toggleFullscreen() {
      if (!canSplit()) return;
      setRequested(current => current === "panel" ? "fullscreen" : "panel");
    }
  };
}
const Context = createContext();
export function PanelProvider(props) {
  return _$createComponent(Context.Provider, {
    get value() {
      return createPanelState();
    },
    get children() {
      return props.children;
    }
  });
}
export function usePanel() {
  const value = useContext(Context);
  if (!value) throw new Error("usePanel must be used within a PanelProvider");
  return value;
}
export function useOptionalPanel() {
  return useContext(Context);
}