import { createStore, reconcile } from "solid-js/store";
import { createSimpleContext } from "./helper";
import { useTuiStartup } from "./runtime";
export const {
  use: useRoute,
  provider: RouteProvider
} = createSimpleContext({
  name: "Route",
  init: props => {
    const startup = useTuiStartup();
    const [store, setStore] = createStore(props.initialRoute ?? initialRoute(startup.initialRoute) ?? {
      type: "home"
    });
    return {
      get data() {
        return store;
      },
      navigate(route) {
        setStore(reconcile(route));
      }
    };
  }
});
function initialRoute(value) {
  if (!value || typeof value !== "object" || !("type" in value)) return;
  if (value.type === "home") return {
    type: "home"
  };
  if (value.type === "session" && "sessionID" in value && typeof value.sessionID === "string") {
    return {
      type: "session",
      sessionID: value.sessionID
    };
  }
  if (value.type === "plugin" && "id" in value && typeof value.id === "string" && "name" in value && typeof value.name === "string") {
    const data = "data" in value && typeof value.data === "object" && value.data !== null && !Array.isArray(value.data) ? value.data : undefined;
    if (data) return {
      type: "plugin",
      id: value.id,
      name: value.name,
      data
    };
    return {
      type: "plugin",
      id: value.id,
      name: value.name
    };
  }
}
export function useRouteData(type) {
  const route = useRoute();
  return route.data;
}