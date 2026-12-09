import { mergeProps } from "solid-js";
import { createSimpleContext } from "./helper";
export const {
  use: useArgs,
  provider: ArgsProvider
} = createSimpleContext({
  name: "Args",
  init: props => {
    // The first new session created from home takes this ID; later ones mint their own.
    let pending = props.newSessionID;
    return mergeProps(props, {
      takeNewSessionID() {
        const id = pending;
        pending = undefined;
        return id;
      },
      restoreNewSessionID(id) {
        pending ??= id;
      }
    });
  }
});