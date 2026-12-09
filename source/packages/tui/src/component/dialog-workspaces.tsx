import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { mergeProps as _$mergeProps } from "@opentui/solid";
import { useTerminalDimensions } from "@opentui/solid";
import { TextAttributes } from "@opentui/core";
import { createEffect, createMemo, createResource, createSignal, onCleanup, onMount, Show } from "solid-js";
import path from "path";
import { DialogSelect, dialogSelectContentWidth } from "../ui/dialog-select";
import { DIALOG_LIST_INSET, dialogWidth, useDialog } from "../ui/dialog";
import { useClient } from "../context/client";
import { Keymap } from "../context/keymap";
import { useTheme } from "../context/theme";
import { useData } from "../context/data";
import { abbreviateHome } from "../runtime";
import { useTuiPaths } from "../context/runtime";
import { Locale } from "../util/locale";
import { errorMessage } from "../util/error";
import { isRecord } from "../util/record";
import { useToast } from "../ui/toast";
import { Spinner } from "./spinner";
import { DialogWorkspaceFileChanges } from "./dialog-workspace-file-changes";
import { useRoute } from "../context/route";
import { DialogWorktreeName } from "./dialog-worktree-name";
export function DialogWorkspaces(props) {
  const dialog = useDialog();
  const client = useClient();
  const dimensions = useTerminalDimensions();
  const theme = useTheme().surface("dialog");
  const sessionData = useData();
  const route = useRoute();
  const toast = useToast();
  const paths = useTuiPaths();
  const shortcuts = Keymap.useShortcuts();
  const location = createMemo(() => sessionData.location.info(props.location));
  const [working, setWorking] = createSignal(Boolean(props.initialRemoving));
  const [toDelete, setToDelete] = createSignal();
  const [removing, setRemoving] = createSignal(props.initialRemoving);
  const [replacementCurrent, setReplacementCurrent] = createSignal();
  const [loadError, setLoadError] = createSignal();
  onMount(() => dialog.setSize("xlarge"));
  function reopen(initialRemoving) {
    dialog.replace(() => _$createComponent(DialogWorkspaces, _$mergeProps(props, {
      get initialDirectories() {
        return directoryData();
      },
      initialRemoving: initialRemoving
    })));
  }

  // A failed current-checkout lookup only affects which row is highlighted, so
  // swallow it and let the directory list render without a current marker.
  // Once the current project is known, a mismatch is a guaranteed miss.
  const [loadedProject] = createResource(() => location()?.project.id === props.projectID ? undefined : props.projectID, projectID => client.api.location.get({
    location: {
      directory: location()?.directory || paths.cwd
    }
  }).then(result => result.project.id === projectID ? result.project.directory : undefined).catch(() => undefined));
  const currentCheckout = createMemo(() => {
    if (location()?.project.id === props.projectID) return location()?.project.directory;
    return loadedProject();
  });
  const [directories, {
    refetch
  }] = createResource(() => props.fixture || props.initialRemoving ? undefined : props.projectID, async (projectID, info) => {
    try {
      const directories = await client.api.worktree.list({
        projectID
      });
      setLoadError(undefined);
      return directories;
    } catch (error) {
      setLoadError(error);
      // An initial load with no data surfaces the inline error view below. A
      // failed refresh intentionally stays quiet and keeps the already-shown
      // list interactive; reopening the dialog retries the load.
      return info.value;
    }
  });
  let refreshed = false;
  createEffect(() => {
    if (props.fixture || props.initialRemoving || directories.latest === undefined || refreshed) return;
    refreshed = true;
    void refresh().catch(() => undefined);
  });
  onCleanup(client.event.on("worktree.updated", event => {
    if (event.data.projectID === props.projectID) void refetch();
  }));
  function refresh() {
    return client.api.worktree.refresh({
      projectID: props.projectID
    });
  }
  const directoryData = createMemo(() => directories.latest ?? props.initialDirectories);
  // Show the locked error view only when we have nothing to display. A refresh
  // that fails after the list rendered keeps the list and its actions.
  const showError = createMemo(() => Boolean(loadError()) && !directoryData());
  const currentDirectory = createMemo(() => replacementCurrent() ?? (props.current?.type === "directory" ? props.current.directory : currentCheckout()));
  const currentRoot = createMemo(() => {
    if (showError()) return;
    const directory = currentDirectory();
    if (!directory) return;
    return directoryData()?.filter(root => contains(root.directory, directory)).toSorted((a, b) => b.directory.length - a.directory.length)[0];
  });
  const options = createMemo(() => {
    if (showError()) return [];
    const data = directoryData();
    const current = currentRoot()?.directory;
    if (directories.loading && !data && !current) return [];
    const roots = [...(data ?? [])];
    roots.sort((a, b) => {
      if (a.directory === current) return -1;
      if (b.directory === current) return 1;
      if (Boolean(a.strategy) !== Boolean(b.strategy)) return a.strategy ? 1 : -1;
      if (!a.strategy && !b.strategy) return a.directory.length - b.directory.length;
      return 0;
    });
    if (roots.length === 0) return [];
    const subdirectories = sessionData.session.list().filter(session => session.projectID === props.projectID && session.subpath && ![".", "/"].includes(session.subpath)).map(session => session.location.directory).filter(directory => currentRoot() || directory !== currentDirectory()).filter(directory => !roots.some(root => root.directory === directory)).filter((directory, index, directories) => directories.indexOf(directory) === index).map(location => ({
      location,
      root: roots.filter(root => contains(root.directory, location)).toSorted((a, b) => b.directory.length - a.directory.length)[0]
    })).filter(item => item.root !== undefined);
    const list = [...roots.map(root => ({
      location: root.directory,
      root
    })), ...subdirectories].toSorted((a, b) => {
      const root = roots.indexOf(a.root) - roots.indexOf(b.root);
      if (root !== 0) return root;
      if (a.location === a.root.directory) return -1;
      if (b.location === b.root.directory) return 1;
      return a.location.localeCompare(b.location);
    });
    const titleWidth = Math.max(1, dialogSelectContentWidth(Math.min(dialogWidth("xlarge"), dimensions().width - 2)));
    return list.map(item => {
      const title = abbreviateHome(item.location, paths.home);
      const suffix = item.location === item.root.directory ? undefined : path.sep + path.relative(item.root.directory, item.location);
      const visible = Locale.truncateLeft(title, titleWidth);
      const split = suffix ? Math.max(0, visible.length - suffix.length) : visible.length;
      const deleting = toDelete() === item.location;
      const isRemoving = removing() === item.location;
      return {
        title,
        titleView: isRemoving ? (() => {
          var _el$ = _$createElement("span"),
            _el$2 = _$createTextNode(`Deleting `);
          _$insertNode(_el$, _el$2);
          _$insert(_el$, () => item.location, null);
          _$effect(_$p => _$setProp(_el$, "style", {
            fg: theme.text.feedback.error.base
          }, _$p));
          return _el$;
        })() : deleting ? (() => {
          var _el$3 = _$createElement("span"),
            _el$4 = _$createTextNode(`Press `),
            _el$5 = _$createTextNode(` again to confirm`);
          _$insertNode(_el$3, _el$4);
          _$insertNode(_el$3, _el$5);
          _$insert(_el$3, () => shortcuts.get("dialog.move_session.delete"), _el$5);
          _$effect(_$p => _$setProp(_el$3, "style", {
            fg: theme.text.action.destructive.base
          }, _$p));
          return _el$3;
        })() : suffix ? [_$memo(() => visible.slice(0, split)), (() => {
          var _el$6 = _$createElement("span");
          _$insert(_el$6, () => visible.slice(split));
          _$effect(_$p => _$setProp(_el$6, "style", {
            fg: theme.text.muted
          }, _$p));
          return _el$6;
        })()] : undefined,
        bg: deleting ? theme.background.action.destructive.base : undefined,
        value: {
          type: "directory",
          directory: item.location,
          subdirectory: item.location !== item.root.directory
        },
        category: item.root.directory === current ? "Current" : "Other",
        titleWidth,
        truncateTitle: "left"
      };
    });
  });
  const current = createMemo(() => {
    if (directories.loading || loadedProject.loading) return;
    const replacement = replacementCurrent();
    if (replacement) return {
      type: "directory",
      directory: replacement,
      subdirectory: false
    };
    return props.current;
  });
  async function removedCurrent(current) {
    if (!current) return false;
    const fallback = directoryData()?.findLast(item => item.strategy === undefined)?.directory;
    if (fallback) setReplacementCurrent(fallback);
    if (route.data.type === "session") {
      route.navigate({
        type: "home"
      });
      dialog.clear();
      return true;
    }
    if (fallback) {
      props.onCurrentChange?.({
        type: "directory",
        directory: fallback,
        subdirectory: false
      });
      return true;
    }
    dialog.clear();
    return true;
  }
  async function remove(option) {
    if (!option.value || option.value.type !== "directory" || option.value.subdirectory || removing()) return;
    const data = directoryData();
    const selected = option.value;
    const root = data?.find(item => item.directory === selected.directory);
    if (!root?.strategy) return;
    const deletingCurrent = selected.directory === currentRoot()?.directory;
    if (toDelete() !== selected.directory) {
      setToDelete(selected.directory);
      return;
    }
    setToDelete(undefined);
    setRemoving(selected.directory);
    setWorking(true);
    const request = {
      directory: selected.directory,
      projectID: props.projectID
    };
    const error = await client.api.worktree.remove({
      ...request,
      force: false
    }).then(() => undefined, error => error);
    if (error) {
      setRemoving(undefined);
      setWorking(false);
      if (isRecord(error) && isRecord(error.data) && error.data.forceRequired === true) {
        const status = await client.api.vcs.status({
          location: {
            directory: selected.directory
          }
        }).catch(() => undefined);
        const choice = await DialogWorkspaceFileChanges.show(dialog, status?.data ?? [], {
          title: "Delete worktree?",
          message: "This worktree has file changes. Do you want to delete it anyway?",
          confirm: {
            title: "delete",
            key: "d"
          }
        });
        if (choice !== "yes") {
          reopen();
          return;
        }
        reopen(selected.directory);
        const forcedError = await client.api.worktree.remove({
          ...request,
          force: true
        }).then(() => undefined, error => error);
        if (forcedError) {
          toast.show({
            variant: "error",
            title: "Failed to delete worktree",
            message: errorMessage(forcedError)
          });
          reopen();
          return;
        }
        setRemoving(undefined);
        setWorking(false);
        if (await removedCurrent(deletingCurrent)) return;
        reopen();
        return;
      }
      toast.show({
        variant: "error",
        title: "Failed to delete worktree",
        message: errorMessage(error)
      });
      return;
    }
    await refetch();
    setRemoving(undefined);
    setWorking(false);
    if (await removedCurrent(deletingCurrent)) return;
  }
  async function create() {
    const name = await DialogWorktreeName.show(dialog);
    if (name === null) return;
    props.onSelect({
      type: "new",
      name
    });
  }
  async function move(option) {
    if (route.data.type !== "session" || option.value?.type !== "directory") return;
    const sessionID = route.data.sessionID;
    const directory = option.value.directory;
    dialog.clear();
    await client.api.session.move({
      sessionID,
      directory
    }).catch(toast.error);
  }
  const fullHeight = createMemo(() => Math.max(8, Math.min(16, dimensions().height - Math.floor(dimensions().height / 4) - 2)));
  return (() => {
    var _el$7 = _$createElement("box");
    _$insert(_el$7, _$createComponent(DialogSelect, {
      title: "Worktrees",
      get titleView() {
        return (() => {
          var _el$8 = _$createElement("box"),
            _el$9 = _$createElement("text");
          _$insertNode(_el$8, _el$9);
          _$setProp(_el$8, "flexDirection", "row");
          _$setProp(_el$8, "gap", 1);
          _$insertNode(_el$9, _$createTextNode(`Worktrees`));
          _$insert(_el$8, _$createComponent(Show, {
            get when() {
              return working() || directories.loading || loadedProject.loading;
            },
            get children() {
              return _$createComponent(Spinner, {});
            }
          }), null);
          _$effect(_p$ => {
            var _v$ = theme.text.base,
              _v$2 = TextAttributes.BOLD;
            _v$ !== _p$.e && (_p$.e = _$setProp(_el$9, "fg", _v$, _p$.e));
            _v$2 !== _p$.t && (_p$.t = _$setProp(_el$9, "attributes", _v$2, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$8;
        })();
      },
      get renderFilter() {
        return !showError();
      },
      flat: true,
      get options() {
        return options();
      },
      get emptyView() {
        return _$memo(() => !!showError())() ? (() => {
          var _el$1 = _$createElement("box"),
            _el$10 = _$createElement("text"),
            _el$12 = _$createElement("text"),
            _el$13 = _$createElement("text");
          _$insertNode(_el$1, _el$10);
          _$insertNode(_el$1, _el$12);
          _$insertNode(_el$1, _el$13);
          _$setProp(_el$1, "paddingLeft", DIALOG_LIST_INSET);
          _$setProp(_el$1, "paddingRight", DIALOG_LIST_INSET);
          _$insertNode(_el$10, _$createTextNode(`Could not load worktrees`));
          _$insert(_el$12, () => errorMessage(loadError()));
          _$insertNode(_el$13, _$createTextNode(`Close and reopen Worktrees to try again.`));
          _$effect(_p$ => {
            var _v$3 = theme.text.feedback.error.base,
              _v$4 = TextAttributes.BOLD,
              _v$5 = theme.text.muted,
              _v$6 = theme.text.muted;
            _v$3 !== _p$.e && (_p$.e = _$setProp(_el$10, "fg", _v$3, _p$.e));
            _v$4 !== _p$.t && (_p$.t = _$setProp(_el$10, "attributes", _v$4, _p$.t));
            _v$5 !== _p$.a && (_p$.a = _$setProp(_el$12, "fg", _v$5, _p$.a));
            _v$6 !== _p$.o && (_p$.o = _$setProp(_el$13, "fg", _v$6, _p$.o));
            return _p$;
          }, {
            e: undefined,
            t: undefined,
            a: undefined,
            o: undefined
          });
          return _el$1;
        })() : _$memo(() => !!(directories.loading || loadedProject.loading))() ? (() => {
          var _el$15 = _$createElement("box"),
            _el$16 = _$createElement("text");
          _$insertNode(_el$15, _el$16);
          _$setProp(_el$15, "paddingLeft", DIALOG_LIST_INSET);
          _$setProp(_el$15, "paddingRight", DIALOG_LIST_INSET);
          _$insertNode(_el$16, _$createTextNode(`Loading worktrees…`));
          _$effect(_$p => _$setProp(_el$16, "fg", theme.text.muted, _$p));
          return _el$15;
        })() : (() => {
          var _el$18 = _$createElement("box"),
            _el$19 = _$createElement("text");
          _$insertNode(_el$18, _el$19);
          _$setProp(_el$18, "paddingLeft", DIALOG_LIST_INSET);
          _$setProp(_el$18, "paddingRight", DIALOG_LIST_INSET);
          _$insertNode(_el$19, _$createTextNode(`No worktrees available`));
          _$effect(_$p => _$setProp(_el$19, "fg", theme.text.muted, _$p));
          return _el$18;
        })();
      },
      get noMatchView() {
        return (() => {
          var _el$21 = _$createElement("box"),
            _el$22 = _$createElement("text");
          _$insertNode(_el$21, _el$22);
          _$setProp(_el$21, "paddingLeft", DIALOG_LIST_INSET);
          _$setProp(_el$21, "paddingRight", DIALOG_LIST_INSET);
          _$insertNode(_el$22, _$createTextNode(`No worktrees found`));
          _$effect(_$p => _$setProp(_el$22, "fg", theme.text.muted, _$p));
          return _el$21;
        })();
      },
      get locked() {
        return showError() || directories.loading || loadedProject.loading || Boolean(removing());
      },
      get current() {
        return current();
      },
      onSelect: option => {
        if (option.value) props.onSelect(option.value);
      },
      onMove: () => setToDelete(undefined),
      get actions() {
        return _$memo(() => !!(showError() || props.fixture))() ? [] : [...(route.data.type === "session" ? [{
          command: "dialog.move_session.move",
          title: "move",
          onTrigger: move
        }] : []), {
          command: "dialog.move_session.new",
          title: "new",
          selection: "none",
          onTrigger: () => void create()
        }, {
          command: "dialog.move_session.delete",
          title: "delete",
          disabled: option => {
            const value = option?.value;
            if (!value || value.type !== "directory" || value.subdirectory) return true;
            return !directoryData()?.find(item => item.directory === value.directory)?.strategy;
          },
          onTrigger: remove
        }, {
          command: "dialog.move_session.refresh",
          title: "refresh",
          selection: "none",
          onTrigger: () => void refresh().catch(toast.error)
        }];
      }
    }));
    _$effect(_$p => _$setProp(_el$7, "minHeight", showError() ? 5 : fullHeight(), _$p));
    return _el$7;
  })();
}
function contains(root, directory) {
  if (root === directory) return true;
  const relative = path.relative(root, directory);
  return relative && relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative);
}