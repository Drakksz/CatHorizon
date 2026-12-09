import { createComponent, createContext, useContext } from "solid-js";
const PathsContext = createContext();
const AppContext = createContext();
const TerminalEnvironmentContext = createContext();
const StartupContext = createContext();
const LifecycleContext = createContext();
function provider(context, value, children) {
  return createComponent(context.Provider, {
    value: Object.freeze({
      ...value
    }),
    get children() {
      return children();
    }
  });
}
export function TuiPathsProvider(props) {
  return provider(PathsContext, props.value, () => props.children);
}
export function TuiAppProvider(props) {
  return provider(AppContext, props.value, () => props.children);
}
export function TuiTerminalEnvironmentProvider(props) {
  return provider(TerminalEnvironmentContext, props.value, () => props.children);
}
export function TuiStartupProvider(props) {
  return provider(StartupContext, props.value, () => props.children);
}
export function TuiLifecycleProvider(props) {
  return provider(LifecycleContext, props.value, () => props.children);
}
function required(context, name) {
  const value = useContext(context);
  if (!value) throw new Error(`${name} is missing`);
  return value;
}
export function useTuiPaths() {
  return required(PathsContext, "TuiPathsProvider");
}
export function useTuiApp() {
  return required(AppContext, "TuiAppProvider");
}
export function useTuiTerminalEnvironment() {
  return required(TerminalEnvironmentContext, "TuiTerminalEnvironmentProvider");
}
export function useTuiStartup() {
  return required(StartupContext, "TuiStartupProvider");
}
export function useTuiLifecycle() {
  return required(LifecycleContext, "TuiLifecycleProvider");
}