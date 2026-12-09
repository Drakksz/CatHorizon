import { createContext, useContext } from "solid-js";
export const context = createContext();
export function use() {
  const ctx = useContext(context);
  if (!ctx) throw new Error("useContext must be used within a Session component");
  return ctx;
}