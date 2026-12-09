import { memo as _$memo } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { batch, createEffect, createMemo, createResource, createSignal, onCleanup, Show } from "solid-js";
import path from "path";
import { useTerminalDimensions } from "@opentui/solid";
import { DIALOG_LIST_INSET, dialogWidth, useDialog } from "../ui/dialog";
import { DialogSelect, dialogSelectContentWidth } from "../ui/dialog-select";
import { DialogPrompt } from "../ui/dialog-prompt";
import { useRoute } from "../context/route";
import { useData } from "../context/data";
import { useClient } from "../context/client";
import { useLocation } from "../context/location";
import { useSessionTabs } from "../context/session-tabs";
import { useTheme } from "../context/theme";
import { Keymap } from "../context/keymap";
import { Locale } from "../util/locale";
import { abbreviateHome } from "../runtime";
import { useTuiPaths } from "../context/runtime";
import { truncateFilePath } from "../ui/file-path";
import { useToast } from "../ui/toast";
import { errorMessage } from "../util/error";
import { stringWidth } from "../util/string-width";
import { withTimestampedFallback } from "@opencode/util/session-title-fallback";
import { sessionStatusGutter } from "./dialog-session-list";
import { Spinner } from "./spinner";
import { projectName } from "../util/project";
const RECENT_LIMIT = 8;
export const DialogOpenKey = Symbol("DialogOpen");
export function DialogOpen(props) {
  const dialog = useDialog();
  const route = useRoute();
  const data = useData();
  const client = useClient();
  const location = useLocation();
  const sessionTabs = useSessionTabs();
  const toast = useToast();
  const theme = useTheme().surface("dialog");
  const paths = useTuiPaths();
  const dimensions = useTerminalDimensions();
  const shortcuts = Keymap.useShortcuts();
  const [filter, setFilter] = createSignal("");
  const [selectionMoved, setSelectionMoved] = createSignal(false);
  let closed = false;
  onCleanup(() => {
    closed = true;
  });
  const [recent] = createResource(() => {
    // A late read must not overwrite deletion or placement facts observed in flight.
    const changed = new Map();
    const unsubscribe = client.event.listen(message => {
      const event = message.details;
      if (event.type === "session.deleted" || event.type === "session.moved") changed.set(event.data.sessionID, event);
    });
    onCleanup(unsubscribe);
    return client.api.session.list({
      limit: 50,
      order: "desc",
      parentID: null,
      archived: false
    }).then(response => {
      if (!closed) props.onLoad(response.data.flatMap(session => {
        const event = changed.get(session.id);
        if (!event) return [session];
        if (event.type === "session.deleted") return [];
        return [moveOpenSession(props.sessions.find(entry => entry.id === session.id) ?? session, event)];
      }));
      return true;
    }).catch(() => false).finally(unsubscribe);
  });
  const [projects] = createResource(() => data.project.sync().then(() => true, () => false));
  const [view, setView] = createSignal({
    type: "projects"
  });
  const projectID = () => {
    const current = view();
    return current.type === "worktrees" ? current.projectID : undefined;
  };
  const [focus, setFocus] = createSignal();
  const [creation, setCreation] = createSignal();
  const [creating, setCreating] = createSignal(false);
  let projectsSelection;
  let select;
  let pending;
  function snapshot() {
    return {
      view: view(),
      filter: select?.filter ?? "",
      selected: select?.selected?.value
    };
  }
  function restore(next) {
    batch(() => {
      setView(next.view);
      setSelectionMoved(false);
      setFocus(next.selected);
      select?.setFilter(next.filter);
    });
    if (next.selected) select?.moveTo(next.selected);
  }
  function back() {
    if (projectsSelection) restore(projectsSelection);
  }
  function newWorktree() {
    if (!projectID()) return;
    setCreation(snapshot());
  }
  function cancelCreation() {
    pending = creation();
    setCreation(undefined);
  }
  const [worktrees, worktreeActions] = createResource(projectID, projectID => client.api.worktree.list({
    projectID
  }).catch(error => {
    toast.show({
      title: "Loading worktrees failed",
      message: errorMessage(error),
      variant: "error"
    });
    return [];
  }));
  const refreshed = new Set();
  createEffect(() => {
    const id = projectID();
    if (!id || worktrees.latest === undefined || refreshed.has(id)) return;
    refreshed.add(id);
    void client.api.worktree.refresh({
      projectID: id
    }).catch(() => undefined);
  });
  onCleanup(client.event.on("worktree.updated", event => {
    if (event.data.projectID === projectID()) void worktreeActions.refetch();
  }));
  const [matched] = createResource(() => {
    const value = filter().trim();
    return /^ses_[0-9A-Za-z]{26}$/.test(value) ? value : undefined;
  }, sessionID => client.api.session.get({
    sessionID
  }).then(session => session.id === sessionID ? session : undefined).catch(() => undefined));
  const openTabs = createMemo(() => new Set(sessionTabs.enabled() ? sessionTabs.tabs().map(tab => tab.sessionID) : []));
  const currentSessionID = createMemo(() => route.data.type === "session" ? data.session.root(route.data.sessionID) : undefined);
  const attention = sessionID => sessionTabs.status(sessionID).attention;
  const sessions = createMemo(() => {
    const seen = new Set();
    const match = matched();
    const list = [...data.session.list(), ...props.sessions, ...(match ? [match] : [])].filter(session => {
      if (session.parentID && session.id !== match?.id || seen.has(session.id)) return false;
      if (session.time.archived !== undefined && session.id !== match?.id) return false;
      seen.add(session.id);
      return true;
    });
    const attentionByID = new Map(list.map(session => [session.id, Boolean(attention(session.id))]));
    return list.toSorted((a, b) => {
      const attentionA = attentionByID.get(a.id) ?? false;
      const attentionB = attentionByID.get(b.id) ?? false;
      if (attentionA !== attentionB) return attentionA ? -1 : 1;
      return b.time.updated - a.time.updated;
    });
  });
  createEffect(() => {
    const knownRoots = new Set(props.sessions.map(session => session.id));
    const active = data.session.active();
    active.forEach(id => {
      void data.session.permission.sync(id).catch(() => undefined);
      void data.session.form.sync(id).catch(() => undefined);
    });
    new Set([...data.session.permission.sessions(), ...data.session.form.sessions(), ...(recent() === true ? active : [])].map(id => data.session.root(id))).forEach(rootID => {
      if (!knownRoots.has(rootID) && !data.session.get(rootID)) {
        void data.session.sync(rootID).catch(() => undefined);
      }
    });
  });
  const options = createMemo(() => {
    const tabs = openTabs();
    const currentID = currentSessionID();
    // With an empty query the menu shows what is not already one keystroke away: open tabs are
    // visible in the strip, so recents exclude them unless a background session is awaiting input.
    // Typing widens the pool to every session so matching a loaded tab by name still switches to it.
    const candidates = sessions().filter(session => !tabs.has(session.id) || attention(session.id) && session.id !== currentID);
    const attentionCount = candidates.filter(session => attention(session.id)).length;
    const recent = filter().trim() ? sessions() : candidates.slice(0, Math.max(RECENT_LIMIT, attentionCount));
    const sessionOptions = recent.map(session => {
      const project = data.project.get(session.projectID);
      const name = projectName(project);
      const basename = path.basename(session.location.directory);
      const label = name && session.location.directory !== project?.canonical && name.toLowerCase() !== basename.toLowerCase() ? `${name} · ${basename}` : name || basename;
      const state = attention(session.id);
      const running = !state && (data.session.status(session.id) === "running" || data.session.family(session.id).some(id => data.session.status(id) === "running"));
      return {
        title: withTimestampedFallback(session),
        searchText: `${session.id} ${session.location.directory}`,
        value: {
          type: "session",
          sessionID: session.id
        },
        category: "Sessions",
        footer: `${label ? `${Locale.truncate(label, 30)} · ` : ""}${timeAgo(session.time.updated)}`,
        onSelect: () => location.set(session.location),
        gutter: sessionStatusGutter(theme, state, running, tabs.has(session.id) ? () => (() => {
          var _el$ = _$createElement("text");
          _$insertNode(_el$, _$createTextNode(`▪`));
          _$effect(_$p => _$setProp(_el$, "fg", theme.hue.accent[200], _$p));
          return _el$;
        })() : undefined)
      };
    });
    const current = location.ref ?? data.location.default();
    const projectOptions = data.project.list().filter(project => project.canonical !== "/")
    // Historical project identities can share a checkout. The list is newest-active first.
    .filter((project, index, projects) => projects.findIndex(item => item.canonical === project.canonical) === index).map(project => ({
      directory: project.canonical,
      project
    })).map(item => {
      const title = item.directory === item.project?.canonical ? projectName(item.project) ?? path.basename(item.directory) : path.basename(item.directory);
      const footer = abbreviateHome(item.directory, paths.home);
      const git = item.project?.vcs === "git";
      const width = dialogSelectContentWidth(Math.min(dialogWidth("large"), dimensions().width - 2)) - stringWidth(title) - (git ? 2 : 0);
      return {
        title,
        footer: `${truncateFilePath(footer, width)}${git ? " →" : ""}`,
        searchText: `${footer} ${projectName(item.project) ?? ""}`,
        value: {
          type: "project",
          directory: item.directory,
          ...(git ? {
            projectID: item.project.id
          } : {})
        },
        category: "Projects",
        gutter: item.directory === current.directory || item.directory === location.current?.project.canonical ? () => (() => {
          var _el$3 = _$createElement("text");
          _$insertNode(_el$3, _$createTextNode(`●`));
          _$effect(_$p => _$setProp(_el$3, "fg", theme.text.formfield.selected, _$p));
          return _el$3;
        })() : undefined
      };
    });
    return [...sessionOptions, ...projectOptions];
  });
  const worktreeOptions = createMemo(() => {
    const id = projectID();
    if (!id) return [];
    const project = data.project.get(id);
    if (!project) return [];
    const current = location.ref ?? data.location.default();
    const directories = [project.canonical, ...(worktrees.loading ? [] : worktrees() ?? []).map(worktree => worktree.directory)];
    const width = Math.max(0, dialogSelectContentWidth(Math.min(dialogWidth("large"), dimensions().width - 2)) - Math.max(...directories.map(directory => stringWidth(directory === project.canonical ? projectName(project) ?? path.basename(directory) : path.basename(directory)))));
    return directories.filter((directory, index) => directories.indexOf(directory) === index).toSorted((a, b) => {
      if (a === project.canonical) return -1;
      if (b === project.canonical) return 1;
      if (a === current.directory) return -1;
      if (b === current.directory) return 1;
      return 0;
    }).map(directory => {
      const title = directory === project.canonical ? projectName(project) ?? path.basename(directory) : path.basename(directory);
      const footer = truncateFilePath(abbreviateHome(directory, paths.home), width);
      return {
        title,
        footer: footer + " ".repeat(Math.max(0, width - stringWidth(footer))),
        value: {
          type: "project",
          directory
        },
        gutter: directory === current.directory ? () => (() => {
          var _el$5 = _$createElement("text");
          _$insertNode(_el$5, _$createTextNode(`●`));
          _$effect(_$p => _$setProp(_el$5, "fg", theme.text.formfield.selected, _$p));
          return _el$5;
        })() : undefined
      };
    });
  });
  return (() => {
    var _el$7 = _$createElement("box");
    _$insert(_el$7, _$createComponent(Show, {
      get when() {
        return creation();
      },
      get fallback() {
        return _$createComponent(DialogSelect, {
          ref: value => {
            select = value;
            dialog.setSize("large");
            if (!pending) return;
            const previous = pending;
            pending = undefined;
            restore(previous);
          },
          get title() {
            return _$memo(() => !!projectID())() ? `${projectName(data.project.get(projectID())) ?? "Project"} / Worktrees` : "Open";
          },
          get placeholder() {
            return projectID() ? "Search worktrees…" : "Search sessions and projects…";
          },
          get options() {
            return _$memo(() => !!projectID())() ? worktreeOptions() : options();
          },
          get current() {
            return _$memo(() => !!currentSessionID())() ? {
              type: "session",
              sessionID: currentSessionID()
            } : undefined;
          },
          get focusTarget() {
            return focus();
          },
          get focusCurrent() {
            return focus() !== undefined;
          },
          sectionNavigation: true,
          get preserveSelection() {
            return selectionMoved();
          },
          onMove: () => {
            setSelectionMoved(true);
          },
          get onCancel() {
            return view().type === "projects" ? undefined : back;
          },
          onFilter: setFilter,
          get emptyView() {
            return _$createComponent(Show, {
              get when() {
                return _$memo(() => !!!recent.loading)() && !projects.loading;
              },
              get children() {
                var _el$8 = _$createElement("box"),
                  _el$9 = _$createElement("text");
                _$insertNode(_el$8, _el$9);
                _$setProp(_el$8, "paddingLeft", DIALOG_LIST_INSET);
                _$setProp(_el$8, "paddingRight", DIALOG_LIST_INSET);
                _$insertNode(_el$9, _$createTextNode(`No recent sessions or projects`));
                _$effect(_$p => _$setProp(_el$9, "fg", theme.text.muted, _$p));
                return _el$8;
              }
            });
          },
          get footer() {
            return _$createComponent(Show, {
              get when() {
                return _$memo(() => !!projectID())() ? worktrees.loading : recent.loading || projects.loading || recent() === false || projects() === false;
              },
              get children() {
                var _el$1 = _$createElement("box");
                _$insert(_el$1, _$createComponent(Show, {
                  get when() {
                    return _$memo(() => !!projectID())() && worktrees.loading;
                  },
                  get children() {
                    return _$createComponent(Spinner, {
                      get color() {
                        return theme.text.muted;
                      },
                      children: "Loading worktrees\u2026"
                    });
                  }
                }), null);
                _$insert(_el$1, _$createComponent(Show, {
                  get when() {
                    return _$memo(() => !!!projectID())() && (recent.loading || projects.loading);
                  },
                  get children() {
                    return _$createComponent(Spinner, {
                      get color() {
                        return theme.text.muted;
                      },
                      children: "Refreshing sessions and projects\u2026"
                    });
                  }
                }), null);
                _$insert(_el$1, _$createComponent(Show, {
                  get when() {
                    return _$memo(() => !!!projectID())() && (recent() === false || projects() === false);
                  },
                  get children() {
                    var _el$10 = _$createElement("text"),
                      _el$11 = _$createTextNode(`Could not refresh `),
                      _el$13 = _$createTextNode(`.`);
                    _$insertNode(_el$10, _el$11);
                    _$insertNode(_el$10, _el$13);
                    _$insert(_el$10, (() => {
                      var _c$ = _$memo(() => recent() === false);
                      return () => _c$() ? projects() === false ? "sessions and projects" : "sessions" : "projects";
                    })(), _el$13);
                    _$effect(_$p => _$setProp(_el$10, "fg", theme.text.feedback.error.base, _$p));
                    return _el$10;
                  }
                }), null);
                return _el$1;
              }
            });
          },
          get bindings() {
            return [...(!projectID() ? [{
              bind: "right",
              title: "Show project worktrees",
              group: "Dialog",
              run: () => {
                const target = select?.selected?.value;
                if (target?.type !== "project" || !target.projectID) return;
                projectsSelection = snapshot();
                restore({
                  view: {
                    type: "worktrees",
                    projectID: target.projectID
                  },
                  filter: "",
                  selected: {
                    type: "project",
                    directory: target.directory
                  }
                });
              }
            }] : []), ...(projectID() ? [{
              bind: "left",
              title: "Return to projects",
              group: "Dialog",
              run: back
            }, {
              bind: "ctrl+n",
              title: "New worktree",
              group: "Dialog",
              run: newWorktree
            }] : [])];
          },
          get footerHints() {
            return [...(projectID() ? [{
              title: "new worktree",
              label: "ctrl+n"
            }] : [])];
          },
          get noMatchView() {
            return (() => {
              var _el$14 = _$createElement("box"),
                _el$15 = _$createElement("text");
              _$insertNode(_el$14, _el$15);
              _$setProp(_el$14, "paddingLeft", DIALOG_LIST_INSET);
              _$setProp(_el$14, "paddingRight", DIALOG_LIST_INSET);
              _$insert(_el$15, (() => {
                var _c$2 = _$memo(() => !!projectID());
                return () => _c$2() ? worktrees.loading ? "Loading worktrees…" : "No matching worktrees" : _$memo(() => !!(recent.loading || projects.loading || matched.loading))() ? "Searching sessions and projects…" : _$memo(() => !!shortcuts.get("session.list"))() ? `No matches · search all sessions with ${shortcuts.get("session.list")}` : "No matches";
              })());
              _$effect(_$p => _$setProp(_el$15, "fg", theme.text.muted, _$p));
              return _el$14;
            })();
          },
          onSelect: option => {
            dialog.clear();
            if (option.value.type === "session") {
              route.navigate({
                type: "session",
                sessionID: option.value.sessionID
              });
              return;
            }
            const target = {
              directory: option.value.directory
            };
            route.navigate({
              type: "home",
              location: target
            });
            location.set(target);
          }
        });
      },
      get children() {
        return _$createComponent(DialogPrompt, {
          size: "large",
          get title() {
            return `${projectName(data.project.get(projectID())) ?? "Project"} / New worktree`;
          },
          placeholder: "Worktree name (optional)",
          description: () => (() => {
            var _el$16 = _$createElement("text");
            _$insertNode(_el$16, _$createTextNode(`Leave blank for a random name.`));
            _$effect(_$p => _$setProp(_el$16, "fg", theme.text.muted, _$p));
            return _el$16;
          })(),
          get busy() {
            return creating();
          },
          busyText: "Creating worktree\u2026",
          onCancel: cancelCreation,
          onConfirm: value => {
            const id = projectID();
            const previous = creation();
            setCreating(true);
            void client.api.worktree.create({
              projectID: id,
              ...(value.trim() ? {
                name: value.trim()
              } : {})
            }).then(created => {
              if (closed || creation() !== previous) return;
              const target = {
                directory: created.directory
              };
              dialog.clear();
              route.navigate({
                type: "home",
                location: target
              });
              location.set(target);
            }).catch(error => toast.show({
              title: "Creating worktree failed",
              message: errorMessage(error),
              variant: "error"
            })).finally(() => setCreating(false));
          }
        });
      }
    }));
    return _el$7;
  })();
}
export function moveOpenSession(session, event) {
  return {
    ...session,
    location: event.data.location,
    projectID: event.data.projectID ?? session.projectID,
    subpath: event.data.subpath,
    time: {
      ...session.time,
      updated: Math.max(session.time.updated, event.created)
    }
  };
}
function timeAgo(timestamp) {
  const minutes = Math.floor((Date.now() - timestamp) / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo`;
  return `${Math.floor(days / 365)}y`;
}