import { createSimpleContext } from "./helper";
export const {
  use: useExit,
  provider: ExitProvider
} = createSimpleContext({
  name: "Exit",
  init: input => input.exit
});