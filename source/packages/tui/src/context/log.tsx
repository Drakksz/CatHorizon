import { createComponent as _$createComponent } from "@opentui/solid";
import { createContext, useContext } from "solid-js";
const LogContext = createContext();
export function LogProvider(props) {
  return _$createComponent(LogContext.Provider, {
    get value() {
      return props.log;
    },
    get children() {
      return props.children;
    }
  });
}
export function useLog(tags = {}) {
  const sink = useContext(LogContext);
  if (!sink) throw new Error("Log context must be used within a LogProvider");
  const write = (level, message, extra = {}) => sink(level, message, {
    ...tags,
    ...extra
  });
  return {
    debug: (message, extra) => write("debug", message, extra),
    info: (message, extra) => write("info", message, extra),
    warn: (message, extra) => write("warn", message, extra),
    error: (message, extra) => write("error", message, extra)
  };
}