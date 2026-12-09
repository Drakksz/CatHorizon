import { createData } from "@opencode/client/solid";
import { withMediaRefs } from "@opencode/client";
import { createEffect, on } from "solid-js";
import { createStore } from "solid-js/store";
import { createSimpleContext } from "./helper";
import { useClient } from "./client";
import { useConfig } from "../config";
export { locationKey } from "@opencode/client/solid";
export const {
  use: useData,
  provider: DataProvider
} = createSimpleContext({
  name: "Data",
  init: props => {
    const client = useClient();
    const config = useConfig();
    const data = createData({
      // Only the transcript store reads stored media as `media:<hash>` refs; plugins and other callers keep inline bytes.
      api: () => withMediaRefs(client.api),
      event: client.event,
      connection: client.connection,
      directory: props.directory,
      // Live tool events carry screenshots as inline base64, which open tabs would otherwise hold for the whole run.
      // Read per event, so toggling previews applies to new results without a restart.
      omitToolFileData: () => !config.data.session?.image_preview
    });
    // Turning previews on brings back the screenshots dropped while they were off.
    createEffect(on(() => config.data.session?.image_preview === true, preview => {
      if (preview) void data.session.message.restoreFiles();
    }, {
      defer: true
    }));
    data;
    const [generatingTitles, setGeneratingTitles] = createStore({});
    return {
      ...data,
      location: {
        ...data.location,
        async sync(ref) {
          await data.location.syncInfo(ref);
          await Promise.all([data.location.sync(ref), data.location.config.sync(ref)]);
        }
      },
      session: {
        ...data.session,
        title: {
          pending: sessionID => generatingTitles[sessionID] === true,
          async generate(sessionID) {
            if (generatingTitles[sessionID]) return;
            setGeneratingTitles(sessionID, true);
            await client.api.session.update({
              sessionID,
              title: ""
            }).then(() => {
              // The HTTP response can beat the renamed event. Keep pending until the new title is projected locally.
              data.session.invalidate(sessionID);
              return data.session.sync(sessionID);
            }).finally(() => setGeneratingTitles(sessionID, undefined));
          }
        }
      }
    };
  }
});