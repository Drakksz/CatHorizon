import { createSimpleContext } from "./helper";

// What the banner printed after the TUI closes should mention.

export const {
  use: useEpilogue,
  provider: EpilogueProvider
} = createSimpleContext({
  name: "Epilogue",
  init: props => props.value
});