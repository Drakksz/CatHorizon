import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { createMemo } from "solid-js";
import { useTuiPaths } from "../../context/runtime";
import { useTheme } from "../../context/theme";
import { Locale } from "../../util/locale";
import { abbreviateHome } from "../../util/path-format";
import { SessionQuestion } from "./permission";
import { useDialog } from "../../ui/dialog";
import { useClient } from "../../context/client";
import { useToast } from "../../ui/toast";
import { errorMessage } from "../../util/error";
import { DialogWorkspaces } from "../../component/dialog-workspaces";
import { useData } from "../../context/data";
export function SessionLocationMissing(props) {
  const dialog = useDialog();
  const client = useClient();
  const toast = useToast();
  const data = useData();
  function open() {
    dialog.replace(() => _$createComponent(DialogWorkspaces, {
      get projectID() {
        return props.projectID;
      },
      get location() {
        return {
          directory: props.directory
        };
      },
      get current() {
        return {
          type: "directory",
          directory: props.directory,
          subdirectory: !!data.session.get(props.sessionID)?.subpath
        };
      },
      onSelect: selection => void select(selection)
    }));
  }
  async function select(selection) {
    dialog.clear();
    const directory = selection.type === "directory" ? selection.directory : await client.api.worktree.create({
      projectID: props.projectID,
      name: selection.name
    }).then(result => {
      if (!result.directory) throw new Error("No worktree directory returned");
      return result.directory;
    }).catch(error => {
      toast.show({
        title: "Creating workspace failed",
        message: errorMessage(error),
        variant: "error"
      });
      return undefined;
    });
    if (!directory) return;
    await client.api.session.move({
      sessionID: props.sessionID,
      directory
    }).catch(error => {
      toast.show({
        title: "Failed to move session",
        message: errorMessage(error),
        variant: "error"
      });
    });
  }
  return _$createComponent(SessionLocationUnavailable, {
    get directory() {
      return props.directory;
    },
    onMove: open
  });
}
export function SessionLocationUnavailable(props) {
  const paths = useTuiPaths();
  const theme = useTheme();
  const directory = createMemo(() => Locale.truncateMiddle(abbreviateHome(props.directory, paths.home), 72));
  return _$createComponent(SessionQuestion, {
    id: "session.location-missing",
    group: "Session recovery",
    choicesLabel: "Recovery actions",
    get instance() {
      return props.directory;
    },
    title: "Session location unavailable",
    get body() {
      return (() => {
        var _el$ = _$createElement("box"),
          _el$2 = _$createElement("text"),
          _el$3 = _$createElement("text");
        _$insertNode(_el$, _el$2);
        _$insertNode(_el$, _el$3);
        _$setProp(_el$, "paddingLeft", 1);
        _$setProp(_el$, "gap", 1);
        _$insert(_el$2, directory);
        _$insertNode(_el$3, _$createTextNode(`Choose another directory to continue this session.`));
        _$effect(_p$ => {
          var _v$ = theme.text.muted,
            _v$2 = theme.text.base;
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "fg", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$3, "fg", _v$2, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$;
      })();
    },
    options: {
      move: "Choose directory"
    },
    get onSelect() {
      return props.onMove;
    }
  });
}