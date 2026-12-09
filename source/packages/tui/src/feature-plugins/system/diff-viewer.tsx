import { spread as _$spread } from "@opentui/solid";
import { mergeProps as _$mergeProps } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
/** @jsxImportSource @opentui/solid */

import { Plugin } from "@opencode/plugin/tui";
import { MouseButton, TextAttributes } from "@opentui/core";
import { filetype } from "../../util/filetype";
import { useRenderer, useTerminalDimensions } from "@opentui/solid";
import { createEffect, createMemo, createResource, createSignal, For, Match, onCleanup, Show, Switch } from "solid-js";
import { DiffViewerFileTree } from "./diff-viewer-file-tree";
import { DiffFileMenu } from "./diff-viewer-file-menu";
import { DiffViewerImage, isDiffImageFile } from "./diff-viewer-image";
import { DIALOG_LIST_INSET, DialogHeader, DialogLayout } from "../../ui/dialog";
import { DialogSelect } from "../../ui/dialog-select";
import { EmptyBorder } from "../../ui/border";
import { SESSION_PANEL_SPLIT_MIN_WIDTH } from "../../ui/layout";
import { FilePath } from "../../ui/file-path";
import { getScrollAcceleration } from "../../util/scroll";
import { createDebouncedSignal } from "../../util/signal";
import { useConfig } from "../../config";
import { locationKey } from "../../context/data";
import { useTheme, useThemes } from "../../context/theme";
import { PatchDiff } from "../../component/patch-diff";
import { allExpandedFileTreeDirectories, buildFileTree, fileTreeFileSelection, flattenFileTree, movePatchFileIndex, orderedPatchFileIndexes, showDiffViewerFileTree, singlePatchFileIndex, toggleFileTreeDirectory } from "./diff-viewer-file-tree-utils";
const ROUTE = "diff";
const MIN_SPLIT_WIDTH = 100;
const FILE_TREE_MIN_WIDTH = 30;
const FILE_TREE_MAX_WIDTH = 40;
const FULL_INSET = 2;
// The full layout keeps its file tree and inset cards only while its patches stay as wide as the narrowest docked
// panel, an equal split at the host's split threshold. Narrower full screens use the compact panel layout.
const FULL_LAYOUT_MIN_WIDTH = FILE_TREE_MIN_WIDTH + FULL_INSET * 2 + Math.floor(SESSION_PANEL_SPLIT_MIN_WIDTH / 2);
const FILE_HEADER_HEIGHT = 2;
const VCS_DIFF_CONTEXT_LINES = 12;
const normalizeDiffs = diffs => diffs.map(item => ({
  file: item.file,
  patch: item.patch,
  additions: item.additions,
  deletions: item.deletions,
  status: item.status
}));
function storedView(value) {
  if (value === "split" || value === "unified") return value;
}
const DIFF_SOURCES = {
  branch: {
    label: "All",
    description: "Branch + local changes"
  },
  committed: {
    label: "Committed",
    description: "Branch commits only"
  },
  working: {
    label: "Uncommitted",
    description: "Local changes only"
  },
  turn: {
    label: "Last turn",
    description: "Latest session turn"
  }
};
const VCS_SOURCES = ["branch", "committed", "working"];
const needsBase = mode => mode === "branch" || mode === "committed";
function DiffViewer(props) {
  const config = useConfig();
  const [memory, updateMemory] = props.context.storage.memory("review", {
    initial: {
      bases: {}
    }
  });
  const sessionID = () => props.sessionID;
  const sources = () => sessionID() ? [...VCS_SOURCES, "turn"] : VCS_SOURCES;
  const initialMode = props.initialMode ?? memory.source ?? config.data.diffs?.source ?? "branch";
  const [mode, setMode] = createSignal(sources().includes(initialMode) ? initialMode : "branch");
  const location = createMemo(() => {
    const id = sessionID();
    return id ? props.context.data.session.get(id)?.location ?? props.context.data.location.default() : props.context.data.location.default();
  }, undefined, {
    equals: (a, b) => a.directory === b.directory
  });
  const baseKey = createMemo(() => JSON.stringify([locationKey(location()), props.context.data.location.vcs.info(location())?.branch.current]));
  const selectedBase = () => memory.bases[baseKey()];
  // Mode changes share the same lazy base lookup until this viewer is closed.
  const bases = new Map();
  const [reportedBases, setReportedBases] = createSignal(new Map());
  const loadBase = (location, key) => {
    const cached = bases.get(key);
    if (cached) return cached;
    const pending = props.context.client.vcs.base({
      location
    }).then(result => {
      setReportedBases(known => new Map(known).set(key, result.data));
      return result;
    });
    bases.set(key, pending);
    return pending;
  };
  const diffInput = createMemo(() => {
    const current = mode();
    const id = sessionID();
    if (current === "turn" && id) return {
      mode: current,
      sessionID: id
    };
    const vcs = current === "turn" ? "branch" : current;
    return {
      mode: vcs,
      location: location(),
      key: baseKey(),
      selected: needsBase(vcs) ? selectedBase() : undefined
    };
  });
  const [diff, {
    refetch
  }] = createResource(diffInput, async input => {
    if (input.mode === "turn") {
      return {
        base: null,
        files: normalizeDiffs(await props.context.client.session.diff({
          sessionID: input.sessionID,
          context: VCS_DIFF_CONTEXT_LINES
        }))
      };
    }
    const base = !needsBase(input.mode) ? undefined : input.selected ? {
      name: input.selected,
      ref: input.selected
    } : (await loadBase(input.location, input.key)).data;
    if (input !== diffInput() || input.mode === "committed" && !base) {
      return {
        base: null,
        files: []
      };
    }
    const result = await props.context.client.vcs.diff({
      location: input.location,
      mode: input.mode,
      ...(base ? {
        base: base.ref
      } : {}),
      context: VCS_DIFF_CONTEXT_LINES
    });
    return {
      base,
      files: normalizeDiffs(result.data ?? [])
    };
  });
  // Each completed turn replaces the last one.
  createEffect(previous => {
    if (mode() !== "turn") return undefined;
    const id = sessionID();
    const status = id ? props.context.data.session.status(id) : undefined;
    if (previous === "running" && status === "idle") void refetch();
    return status;
  });
  const sourceBase = () => {
    const ref = selectedBase();
    return ref ? {
      name: ref,
      ref
    } : reportedBases().get(baseKey());
  };
  const result = () => diff.error || diff.loading ? undefined : diff();
  const sourceDetail = () => {
    if (mode() === "turn") return diff.error ? "Diff unavailable" : undefined;
    if (mode() === "working") return "vs HEAD";
    if (diff.error) return "Base or diff unavailable";
    if (!result()) return "Resolving diff…";
    const base = result()?.base;
    if (!base) return "Base not reported";
    return `vs ${base.name}`;
  };
  return _$createComponent(DiffViewerContent, {
    get context() {
      return props.context;
    },
    get files() {
      return result()?.files ?? [];
    },
    get loading() {
      return diff.loading;
    },
    get error() {
      return diff.error;
    },
    get mode() {
      return mode();
    },
    get sources() {
      return sources();
    },
    get sourceDetail() {
      return sourceDetail();
    },
    get sourceBase() {
      return sourceBase();
    },
    get unavailable() {
      return _$memo(() => !!(mode() === "committed" && !!result()))() && !result()?.base;
    },
    get preferences() {
      return config.data.diffs;
    },
    get panel() {
      return props.panel;
    },
    loadImage: (file, signal) => props.context.client.file.read({
      path: file,
      location: location()
    }, {
      signal
    }),
    onPreferencesChange: value => {
      void config.update(draft => {
        draft.diffs = {
          ...draft.diffs,
          ...value
        };
      }).catch(() => {});
    },
    get onClose() {
      return props.onClose;
    },
    onSwitchSource: mode => {
      updateMemory(draft => {
        draft.source = mode;
      });
      setMode(mode);
    },
    onChooseBase: () => {
      const target = {
        ...location()
      };
      const key = baseKey();
      if (!memory.bases[key]) void loadBase(target, key).catch(() => {});
      props.context.ui.dialog.show(() => _$createComponent(DiffBaseDialog, {
        get context() {
          return props.context;
        },
        location: target,
        get current() {
          return memory.bases[key] ?? reportedBases().get(key)?.ref;
        },
        onSelect: ref => updateMemory(draft => {
          draft.bases[key] = ref;
        })
      }));
    }
  });
}
function DiffRoute(props) {
  const dimensions = useTerminalDimensions();
  return (() => {
    var _el$ = _$createElement("box");
    _$setProp(_el$, "position", "absolute");
    _$setProp(_el$, "zIndex", 2500);
    _$setProp(_el$, "left", 0);
    _$setProp(_el$, "top", 0);
    _$insert(_el$, _$createComponent(DiffViewer, {
      get context() {
        return props.context;
      },
      get sessionID() {
        return props.data?.sessionID;
      },
      get initialMode() {
        return props.data?.mode;
      },
      onClose: () => props.context.ui.router.navigate(props.data?.returnRoute ?? {
        type: "home"
      })
    }));
    _$effect(_p$ => {
      var _v$ = dimensions().width,
        _v$2 = dimensions().height;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "width", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "height", _v$2, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$;
  })();
}
function DiffBaseDialog(props) {
  const theme = props.context.theme.surface("dialog");
  const [search, setSearch] = createDebouncedSignal("", 150);
  const [branches] = createResource(search, search => props.context.client.vcs.branch.list({
    location: props.location,
    search,
    limit: 100
  }));
  const Empty = () => (() => {
    var _el$2 = _$createElement("box"),
      _el$3 = _$createElement("text");
    _$insertNode(_el$2, _el$3);
    _$setProp(_el$2, "paddingLeft", DIALOG_LIST_INSET);
    _$setProp(_el$2, "paddingRight", DIALOG_LIST_INSET);
    _$insert(_el$3, (() => {
      var _c$ = _$memo(() => !!branches.loading);
      return () => _c$() ? "Loading branches…" : branches.error ? "Could not load branches. Reopen the picker to try again." : "No branches found";
    })());
    _$effect(_$p => _$setProp(_el$3, "fg", branches.error ? theme.text.feedback.error.base : theme.text.muted, _$p));
    return _el$2;
  })();
  return _$createComponent(DialogSelect, {
    title: "Base branch",
    placeholder: "Search local and remote branches",
    skipFilter: true,
    get current() {
      return props.current?.replace(/^refs\/(heads|remotes)\//, "");
    },
    onFilter: setSearch,
    get emptyView() {
      return _$createComponent(Empty, {});
    },
    get noMatchView() {
      return _$createComponent(Empty, {});
    },
    get footer() {
      return (() => {
        var _el$4 = _$createElement("text");
        _$insertNode(_el$4, _$createTextNode(`Remembered until the TUI exits`));
        _$effect(_$p => _$setProp(_el$4, "fg", theme.text.muted, _$p));
        return _el$4;
      })();
    },
    get options() {
      return (branches.loading || branches.error ? [] : branches()?.data ?? []).map(name => ({
        title: name,
        value: name,
        onSelect() {
          props.onSelect(name);
          props.context.ui.dialog.clear();
        }
      }));
    }
  });
}
export function DiffViewerContent(props) {
  const renderer = useRenderer();
  const dimensions = useTerminalDimensions();
  const config = useConfig();
  const dialog = props.context.ui.dialog;
  const theme = useTheme();
  const currentSyntax = useThemes().currentSyntax;
  const files = () => props.files;
  const docked = () => props.panel?.presentation === "panel";
  const width = () => props.panel?.width ?? dimensions().width;
  // Docked panels and narrow full screens share the compact layout: no file tree, flush cards, and a footer.
  const compact = () => docked() || width() < FULL_LAYOUT_MIN_WIDTH;
  // Full screen has no pane beside it to focus, and is always the active input scope.
  const focused = () => !docked() || props.panel?.focused === true;
  // The side panel sits on the slot's raised surface; full screen keeps the base background.
  const surface = () => docked() ? theme.background.raised.base : theme.background.base;
  // Cards are inset from the pane edges; the gaps between them run edge to edge.
  const inset = () => compact() ? 0 : FULL_INSET;
  const mode = () => props.mode;
  const [fileTreeEnabled, setFileTreeEnabled] = createSignal(props.preferences?.tree ?? true);
  const showFileTree = createMemo(() => !compact() && showDiffViewerFileTree(fileTreeEnabled(), files().length));
  const [singlePatch, setSinglePatch] = createSignal(props.preferences?.single ?? false);
  const fileTreeWidth = createMemo(() => Math.max(FILE_TREE_MIN_WIDTH, Math.min(FILE_TREE_MAX_WIDTH, Math.floor(width() / 4))));
  const patchPaneWidth = createMemo(() => width() - (showFileTree() ? fileTreeWidth() : 0) - inset() * 2);
  const splitAvailable = createMemo(() => patchPaneWidth() >= MIN_SPLIT_WIDTH);
  const [viewOverride, setViewOverride] = createSignal(storedView(props.preferences?.view));
  const view = createMemo(() => splitAvailable() ? viewOverride() ?? storedView(props.preferences?.view) ?? "split" : "unified");
  const fileTree = createMemo(() => buildFileTree(files()));
  const [expandedFileNodes, setExpandedFileNodes] = createSignal(new Set());
  const [selectedFileIndex, setSelectedFileIndex] = createSignal();
  const [reviewedFileNames, setReviewedFileNames] = createSignal(new Set());
  const [exhaustedFileIndex, setExhaustedFileIndex] = createSignal();
  const [fileMenu, setFileMenu] = createSignal();
  const patchScrollAcceleration = createMemo(() => getScrollAcceleration(config.data));
  const patchFileIndexes = createMemo(() => orderedPatchFileIndexes(flattenFileTree(fileTree())));
  const helpShortcut = () => props.context.keymap.shortcuts("diff.help")[0];
  let scroll;
  const patchNodeByFileIndex = new Map();
  const patchDiffByFileIndex = new Map();
  const [selectedHunk, setSelectedHunk] = createSignal();
  const [pendingPatchScrollFileIndex, setPendingPatchScrollFileIndex] = createSignal();
  createEffect(() => {
    setExpandedFileNodes(allExpandedFileTreeDirectories(fileTree()));
    setSelectedFileIndex(undefined);
    setSelectedHunk(undefined);
    setReviewedFileNames(new Set());
    setExhaustedFileIndex(undefined);
    setFileMenu(undefined);
  });
  const clearPatchSelection = () => {
    setPendingPatchScrollFileIndex(undefined);
    setSelectedHunk(undefined);
    if (!singlePatch()) setSelectedFileIndex(undefined);
  };
  const scrollPage = (direction, divisor) => {
    clearPatchSelection();
    if (scroll) scroll.scrollBy(direction * Math.max(1, Math.floor(scroll.viewport.height / divisor)));
  };
  const scrollPatchNodeToTop = (patchNode, offset) => {
    if (!scroll || patchNode.isDestroyed) return;
    const contentY = patchNode.y - scroll.content.y;
    // The fixed pane edge replaces the leading separator when jumping to a later file.
    scroll.scrollTo(contentY + (offset ?? (contentY > 0 ? 1 : 0)));
  };
  const revealFileTreeFile = fileIndex => {
    const selection = fileTreeFileSelection(fileTree(), fileIndex);
    if (!selection) return;
    setExpandedFileNodes(expanded => {
      if ([...selection.expandedNodes].every(node => expanded.has(node))) return expanded;
      const next = new Set(expanded);
      selection.expandedNodes.forEach(node => next.add(node));
      return next;
    });
  };
  const selectPatchFile = fileIndex => {
    setPendingPatchScrollFileIndex(undefined);
    setExhaustedFileIndex(undefined);
    revealFileTreeFile(fileIndex);
    setSelectedFileIndex(fileIndex);
  };
  const scrollToFileIndex = fileIndex => {
    if (fileIndex === undefined) return;
    selectPatchFile(fileIndex);
    const patchNode = patchNodeByFileIndex.get(fileIndex);
    if (patchNode) scrollPatchNodeToTop(patchNode);
  };
  const jumpToFileIndex = fileIndex => {
    if (fileIndex === undefined) return;
    setSelectedHunk(undefined);
    scrollToFileIndex(fileIndex);
    if (singlePatch()) scrollSinglePatchToTop();
  };
  const currentPatchFileIndex = () => {
    if (!scroll) return undefined;
    const viewportContentY = scroll.scrollTop + 1;
    const entries = patchFileIndexes().map(fileIndex => ({
      fileIndex,
      node: patchNodeByFileIndex.get(fileIndex)
    })).filter(entry => Boolean(entry.node)).map(entry => ({
      ...entry,
      contentY: scroll.scrollTop + entry.node.y - scroll.viewport.y
    })).sort((left, right) => left.contentY - right.contentY);
    return entries.findLast(entry => entry.contentY <= viewportContentY)?.fileIndex ?? entries[0]?.fileIndex;
  };
  const jumpRelativePatchFile = offset => {
    setSelectedHunk(undefined);
    const next = movePatchFileIndex(patchFileIndexes(), selectedFileIndex() ?? currentPatchFileIndex(), offset);
    if (singlePatch()) {
      if (next === undefined) return;
      selectPatchFile(next);
      scrollSinglePatchToTop();
      return;
    }
    scrollToFileIndex(next);
  };
  const jumpRelativeHunk = offset => {
    const patchScroll = scroll;
    if (!patchScroll) return;
    const hunks = visiblePatchFiles().flatMap(entry => {
      return patchDiffByFileIndex.get(entry.fileIndex)?.hunks().map((node, hunkIndex) => ({
        fileIndex: entry.fileIndex,
        hunkIndex,
        contentY: patchScroll.scrollTop + node.y - patchScroll.viewport.y - (hunkIndex > 0 ? 1 : 0)
      })) ?? [];
    }).sort((left, right) => left.contentY - right.contentY);
    const selected = selectedHunk();
    const selectedIndex = selected?.scrollTop === patchScroll.scrollTop ? hunks.findIndex(hunk => hunk.fileIndex === selected.fileIndex && hunk.hunkIndex === selected.hunkIndex) : -1;
    const contentTop = patchScroll.scrollTop + FILE_HEADER_HEIGHT;
    const next = selectedIndex !== -1 ? hunks[selectedIndex + offset] : offset === 1 ? hunks.find(hunk => hunk.contentY > contentTop) : hunks.findLast(hunk => hunk.contentY < contentTop);
    if (!next) return;
    selectPatchFile(next.fileIndex);
    patchScroll.scrollTo(Math.max(0, next.contentY - FILE_HEADER_HEIGHT));
    setSelectedHunk({
      fileIndex: next.fileIndex,
      hunkIndex: next.hunkIndex,
      scrollTop: patchScroll.scrollTop
    });
  };
  const firstPatchFileIndex = () => patchFileIndexes()[0];
  const visiblePatchFiles = createMemo(() => {
    if (!singlePatch()) {
      return patchFileIndexes().flatMap(fileIndex => {
        const file = files()[fileIndex];
        return file ? [{
          file,
          fileIndex
        }] : [];
      });
    }
    const fileIndex = singlePatchFileIndex(selectedFileIndex(), currentPatchFileIndex(), firstPatchFileIndex());
    const file = fileIndex === undefined ? undefined : files()[fileIndex];
    return file && fileIndex !== undefined ? [{
      file,
      fileIndex
    }] : [];
  });
  const ensureHighlightedPatchFile = () => {
    const fileIndex = currentPatchFileIndex() ?? selectedFileIndex() ?? firstPatchFileIndex();
    if (fileIndex === undefined) return;
    selectPatchFile(fileIndex);
  };
  const scrollToPatchFileIndexAfterRender = (fileIndex, offset) => {
    setPendingPatchScrollFileIndex(fileIndex);
    renderer.requestAnimationFrame(() => {
      if (pendingPatchScrollFileIndex() !== fileIndex) return;
      const patchNode = patchNodeByFileIndex.get(fileIndex);
      if (patchNode) scrollPatchNodeToTop(patchNode, offset);
      renderer.requestAnimationFrame(() => {
        if (pendingPatchScrollFileIndex() !== fileIndex) return;
        const patchNode = patchNodeByFileIndex.get(fileIndex);
        if (patchNode) scrollPatchNodeToTop(patchNode, offset);
        setPendingPatchScrollFileIndex(undefined);
      });
    });
  };
  const scrollSinglePatchToTop = () => {
    renderer.requestAnimationFrame(() => {
      scroll?.scrollTo(0);
      renderer.requestAnimationFrame(() => scroll?.scrollTo(0));
    });
  };
  const registerPatchNode = (fileIndex, element) => {
    patchNodeByFileIndex.set(fileIndex, element);
    if (pendingPatchScrollFileIndex() !== fileIndex) return;
    scrollToPatchFileIndexAfterRender(fileIndex);
  };
  const clickFileTreeRow = row => {
    if (row.fileIndex !== undefined) {
      jumpToFileIndex(row.fileIndex);
      return;
    }
    setExpandedFileNodes(expanded => toggleFileTreeDirectory(fileTree(), expanded, row.id));
  };
  const toggleFileReviewed = fileIndex => {
    if (fileIndex === undefined) return;
    const file = files()[fileIndex]?.file;
    if (!file) return;
    const current = selectedFileIndex() ?? currentPatchFileIndex();
    const anchor = current === undefined ? undefined : patchNodeByFileIndex.get(current);
    const offset = anchor && scroll ? scroll.viewport.y - anchor.y : undefined;
    const reviewed = reviewedFileNames().has(file);
    setReviewedFileNames(reviewed => {
      const next = new Set(reviewed);
      if (next.has(file)) next.delete(file);else next.add(file);
      return next;
    });
    // Completing another file from its menu must not navigate away from the current file.
    if (fileIndex !== current) {
      if (current !== undefined && offset !== undefined && !singlePatch()) scrollToPatchFileIndexAfterRender(current, offset);
      return;
    }
    const nextFileIndex = singlePatch() && !reviewed ? movePatchFileIndex(patchFileIndexes(), fileIndex, 1) ?? fileIndex : fileIndex;
    selectPatchFile(nextFileIndex);
    if (singlePatch() && !reviewed && nextFileIndex === fileIndex) setExhaustedFileIndex(fileIndex);
    setSelectedHunk(undefined);
    scrollToPatchFileIndexAfterRender(nextFileIndex);
  };
  const openFileMenu = (fileIndex, event) => {
    if (event.button !== MouseButton.RIGHT) return;
    event.preventDefault();
    event.stopPropagation();
    props.panel?.focus();
    setFileMenu({
      fileIndex,
      x: event.x,
      y: event.y
    });
  };
  const close = () => {
    dialog.clear();
    props.onClose();
  };
  const commands = [{
    id: "diff.close",
    title: "Close diff viewer",
    group: "VCS",
    run: close
  }, {
    id: "diff.down",
    title: "Move diff viewer down",
    group: "VCS",
    run() {
      clearPatchSelection();
      scroll?.scrollBy(1);
    }
  }, {
    id: "diff.up",
    title: "Move diff viewer up",
    group: "VCS",
    run() {
      clearPatchSelection();
      scroll?.scrollBy(-1);
    }
  }, {
    id: "diff.page.down",
    title: "Page diff viewer down",
    group: "VCS",
    run: () => scrollPage(1, 1)
  }, {
    id: "diff.page.up",
    title: "Page diff viewer up",
    group: "VCS",
    run: () => scrollPage(-1, 1)
  }, {
    id: "diff.half_page.down",
    title: "Scroll down half a page",
    group: "VCS",
    run: () => scrollPage(1, 2)
  }, {
    id: "diff.half_page.up",
    title: "Scroll up half a page",
    group: "VCS",
    run: () => scrollPage(-1, 2)
  }, {
    id: "diff.first",
    title: "Go to the start of the diff",
    group: "VCS",
    run() {
      clearPatchSelection();
      scroll?.scrollTo(0);
    }
  }, {
    id: "diff.last",
    title: "Go to the end of the diff",
    group: "VCS",
    run() {
      clearPatchSelection();
      if (scroll) scroll.scrollTo(scroll.scrollHeight);
    }
  }, {
    id: "diff.next_hunk",
    title: "Jump to next diff hunk",
    group: "VCS",
    run() {
      jumpRelativeHunk(1);
    }
  }, {
    id: "diff.previous_hunk",
    title: "Jump to previous diff hunk",
    group: "VCS",
    run() {
      jumpRelativeHunk(-1);
    }
  }, {
    id: "diff.next_file",
    title: "Jump to next diff file",
    group: "VCS",
    run() {
      jumpRelativePatchFile(1);
    }
  }, {
    id: "diff.previous_file",
    title: "Jump to previous diff file",
    group: "VCS",
    run() {
      jumpRelativePatchFile(-1);
    }
  }, {
    id: "diff.mark_reviewed",
    title: "Toggle selected diff file reviewed",
    group: "VCS",
    run() {
      const fileIndex = selectedFileIndex() ?? currentPatchFileIndex();
      if (fileIndex !== undefined && fileIndex === exhaustedFileIndex()) return;
      toggleFileReviewed(fileIndex);
    }
  }, {
    id: "diff.toggle_file_tree",
    title: "Toggle diff viewer file tree",
    group: "VCS",
    enabled: () => !compact(),
    run() {
      if (compact()) return;
      const next = !fileTreeEnabled();
      setFileTreeEnabled(next);
      props.onPreferencesChange?.({
        tree: next
      });
    }
  }, {
    id: "diff.single_patch",
    title: "Toggle single patch view",
    group: "VCS",
    run() {
      setSelectedHunk(undefined);
      if (!singlePatch()) {
        ensureHighlightedPatchFile();
        setSinglePatch(true);
        props.onPreferencesChange?.({
          single: true
        });
        scrollSinglePatchToTop();
        return;
      }
      const fileIndex = visiblePatchFiles()[0]?.fileIndex ?? singlePatchFileIndex(selectedFileIndex(), currentPatchFileIndex(), firstPatchFileIndex());
      if (fileIndex !== undefined) selectPatchFile(fileIndex);
      setSinglePatch(false);
      props.onPreferencesChange?.({
        single: false
      });
      if (fileIndex !== undefined) scrollToPatchFileIndexAfterRender(fileIndex);
    }
  }, {
    id: "diff.switch_source",
    title: "Switch diff viewer source",
    group: "VCS",
    run() {
      openSwitchDiffDialog();
    }
  }, {
    id: "diff.toggle_view",
    title: "Toggle diff viewer split or unified view",
    group: "VCS",
    run() {
      if (!splitAvailable()) return;
      setSelectedHunk(undefined);
      const next = view() === "split" ? "unified" : "split";
      setViewOverride(next);
      props.onPreferencesChange?.({
        view: next
      });
    }
  }, {
    id: "diff.toggle_fullscreen",
    title: "Toggle diff viewer full screen",
    group: "VCS",
    enabled: () => props.panel !== undefined,
    run: () => {
      const panel = props.panel;
      if (!panel) return;
      const before = panel.presentation;
      panel.toggleFullscreen();
      // A narrow terminal forces full screen and ignores the toggle; only a real toggle is remembered.
      if (panel.presentation === before) return;
      props.onPreferencesChange?.({
        fullscreen: panel.presentation === "fullscreen"
      });
    }
  }, {
    id: "diff.help",
    title: "Show more diff viewer shortcuts",
    group: "VCS",
    run() {
      openHelpDialog();
    }
  },
  // Specific diff bindings take precedence over app.exit's Ctrl+D binding.
  {
    id: "app.exit",
    title: "Close diff viewer",
    group: "VCS",
    run: close
  }];
  const openSwitchDiffDialog = () => {
    dialog.show(() => _$createComponent(DialogSelect, {
      title: "Diff source",
      skipFilter: true,
      renderFilter: false,
      get current() {
        return mode();
      },
      get options() {
        return [...props.sources.map(source => ({
          value: source,
          title: DIFF_SOURCES[source].label,
          titleView: DIFF_SOURCES[source].label.padEnd(11),
          description: DIFF_SOURCES[source].description,
          onSelect() {
            dialog.clear();
            props.onSwitchSource(source);
          }
        })), ...(props.onChooseBase ? [{
          title: "Base",
          titleView: "Base".padEnd(11),
          value: "base",
          description: props.sourceBase?.name ?? "Choose…",
          onSelect: props.onChooseBase
        }] : [])];
      }
    }));
  };
  const openHelpDialog = () => {
    dialog.show(() => _$createComponent(DiffViewerHelpDialog, {
      get context() {
        return props.context;
      },
      get single() {
        return singlePatch();
      },
      get fullscreen() {
        return props.panel !== undefined;
      },
      get tree() {
        return !compact();
      }
    }));
    dialog.set({
      size: "medium",
      centered: true
    });
  };
  const HelpShortcut = props => _$createComponent(Show, {
    get when() {
      return helpShortcut();
    },
    children: shortcut => (() => {
      var _el$6 = _$createElement("text");
      _$setProp(_el$6, "id", "diff-help-shortcut");
      _$setProp(_el$6, "selectable", false);
      _$setProp(_el$6, "flexShrink", 0);
      _$setProp(_el$6, "wrapMode", "none");
      _$setProp(_el$6, "onMouseUp", event => {
        if (event.button !== MouseButton.LEFT) return;
        event.stopPropagation();
        openHelpDialog();
      });
      _$insert(_el$6, (() => {
        var _c$2 = _$memo(() => !!props.compact);
        return () => _c$2() ? "?" : shortcut();
      })(), null);
      _$insert(_el$6, _$createComponent(Show, {
        get when() {
          return !props.compact;
        },
        get children() {
          var _el$7 = _$createElement("span"),
            _el$8 = _$createTextNode(` `);
          _$insertNode(_el$7, _el$8);
          _$insert(_el$7, () => props.label ?? "help", null);
          _$effect(_$p => _$setProp(_el$7, "style", props.muted ? {} : {
            fg: theme.text.muted
          }, _$p));
          return _el$7;
        }
      }), null);
      _$effect(_p$ => {
        var _v$3 = props.muted ? theme.text.action.primary.disabled : theme.text.base,
          _v$4 = props.muted ? TextAttributes.DIM : 0;
        _v$3 !== _p$.e && (_p$.e = _$setProp(_el$6, "fg", _v$3, _p$.e));
        _v$4 !== _p$.t && (_p$.t = _$setProp(_el$6, "attributes", _v$4, _p$.t));
        return _p$;
      }, {
        e: undefined,
        t: undefined
      });
      return _el$6;
    })()
  });
  props.context.keymap.layer(() => ({
    commands
  }));
  return (() => {
    var _el$9 = _$createElement("box"),
      _el$14 = _$createElement("box");
    _$insertNode(_el$9, _el$14);
    _$setProp(_el$9, "width", "100%");
    _$setProp(_el$9, "height", "100%");
    _$insert(_el$9, _$createComponent(Show, {
      get when() {
        return !showFileTree();
      },
      get children() {
        var _el$0 = _$createElement("box"),
          _el$1 = _$createElement("box"),
          _el$10 = _$createElement("text"),
          _el$12 = _$createElement("text"),
          _el$13 = _$createTextNode(`/`);
        _$insertNode(_el$0, _el$1);
        _$insertNode(_el$0, _el$12);
        _$setProp(_el$0, "id", "diff-source-header");
        _$setProp(_el$0, "paddingLeft", 2);
        _$setProp(_el$0, "flexShrink", 0);
        _$setProp(_el$0, "flexDirection", "row");
        _$setProp(_el$0, "gap", 1);
        _$insertNode(_el$1, _el$10);
        _$setProp(_el$1, "id", "diff-source-switch");
        _$setProp(_el$1, "flexDirection", "row");
        _$setProp(_el$1, "flexGrow", 1);
        _$setProp(_el$1, "minWidth", 0);
        _$setProp(_el$1, "onMouseUp", event => {
          if (event.button !== MouseButton.LEFT) return;
          event.stopPropagation();
          openSwitchDiffDialog();
        });
        _$setProp(_el$10, "selectable", false);
        _$setProp(_el$10, "flexShrink", 0);
        _$setProp(_el$10, "wrapMode", "none");
        _$insert(_el$10, () => DIFF_SOURCES[mode()].label);
        _$insert(_el$1, _$createComponent(Show, {
          get when() {
            return props.sourceDetail;
          },
          get children() {
            var _el$11 = _$createElement("text");
            _$setProp(_el$11, "selectable", false);
            _$setProp(_el$11, "flexGrow", 1);
            _$setProp(_el$11, "minWidth", 0);
            _$setProp(_el$11, "wrapMode", "none");
            _$setProp(_el$11, "truncate", true);
            _$insert(_el$11, () => ` · ${props.sourceDetail}`);
            _$effect(_$p => _$setProp(_el$11, "fg", theme.text.muted, _$p));
            return _el$11;
          }
        }), null);
        _$insertNode(_el$12, _el$13);
        _$setProp(_el$12, "id", "diff-review-count");
        _$setProp(_el$12, "flexShrink", 0);
        _$setProp(_el$12, "wrapMode", "none");
        _$insert(_el$12, () => files().filter(file => reviewedFileNames().has(file.file)).length, _el$13);
        _$insert(_el$12, () => files().length, null);
        _$effect(_p$ => {
          var _v$5 = compact() ? 1 : 2,
            _v$6 = docked() ? 1 : 0,
            _v$7 = docked() ? 2 : 1,
            _v$8 = theme.text.action.secondary.base,
            _v$9 = TextAttributes.BOLD,
            _v$0 = theme.text.muted;
          _v$5 !== _p$.e && (_p$.e = _$setProp(_el$0, "paddingRight", _v$5, _p$.e));
          _v$6 !== _p$.t && (_p$.t = _$setProp(_el$0, "paddingTop", _v$6, _p$.t));
          _v$7 !== _p$.a && (_p$.a = _$setProp(_el$0, "height", _v$7, _p$.a));
          _v$8 !== _p$.o && (_p$.o = _$setProp(_el$10, "fg", _v$8, _p$.o));
          _v$9 !== _p$.i && (_p$.i = _$setProp(_el$10, "attributes", _v$9, _p$.i));
          _v$0 !== _p$.n && (_p$.n = _$setProp(_el$12, "fg", _v$0, _p$.n));
          return _p$;
        }, {
          e: undefined,
          t: undefined,
          a: undefined,
          o: undefined,
          i: undefined,
          n: undefined
        });
        return _el$0;
      }
    }), _el$14);
    _$setProp(_el$14, "flexGrow", 1);
    _$setProp(_el$14, "minHeight", 0);
    _$insert(_el$14, _$createComponent(Switch, {
      get children() {
        return [_$createComponent(Match, {
          get when() {
            return props.loading;
          },
          get children() {
            var _el$15 = _$createElement("box"),
              _el$16 = _$createElement("text");
            _$insertNode(_el$15, _el$16);
            _$setProp(_el$15, "flexGrow", 1);
            _$setProp(_el$15, "padding", 2);
            _$insertNode(_el$16, _$createTextNode(`Loading diff…`));
            _$effect(_p$ => {
              var _v$1 = compact() ? 1 : 2,
                _v$10 = theme.text.muted;
              _v$1 !== _p$.e && (_p$.e = _$setProp(_el$15, "paddingTop", _v$1, _p$.e));
              _v$10 !== _p$.t && (_p$.t = _$setProp(_el$16, "fg", _v$10, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$15;
          }
        }), _$createComponent(Match, {
          get when() {
            return _$memo(() => !!!props.loading)() && props.error;
          },
          get children() {
            var _el$18 = _$createElement("box"),
              _el$19 = _$createElement("text");
            _$insertNode(_el$18, _el$19);
            _$setProp(_el$18, "flexGrow", 1);
            _$setProp(_el$18, "padding", 2);
            _$insert(_el$19, () => !props.sourceBase && needsBase(mode()) ? "Could not load diff. Choose a base branch from Diff source, or select Uncommitted." : "Could not load diff. Reopen the diff viewer to try again.");
            _$effect(_p$ => {
              var _v$11 = compact() ? 1 : 2,
                _v$12 = theme.text.feedback.error.base;
              _v$11 !== _p$.e && (_p$.e = _$setProp(_el$18, "paddingTop", _v$11, _p$.e));
              _v$12 !== _p$.t && (_p$.t = _$setProp(_el$19, "fg", _v$12, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$18;
          }
        }), _$createComponent(Match, {
          get when() {
            return _$memo(() => !!!props.loading)() && props.unavailable;
          },
          get children() {
            var _el$20 = _$createElement("box"),
              _el$21 = _$createElement("text");
            _$insertNode(_el$20, _el$21);
            _$setProp(_el$20, "flexGrow", 1);
            _$setProp(_el$20, "padding", 2);
            _$insertNode(_el$21, _$createTextNode(`Committed comparison unavailable without base metadata. Choose a base branch from Diff source.`));
            _$effect(_p$ => {
              var _v$13 = compact() ? 1 : 2,
                _v$14 = theme.text.muted;
              _v$13 !== _p$.e && (_p$.e = _$setProp(_el$20, "paddingTop", _v$13, _p$.e));
              _v$14 !== _p$.t && (_p$.t = _$setProp(_el$21, "fg", _v$14, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$20;
          }
        }), _$createComponent(Match, {
          get when() {
            return _$memo(() => !!!props.loading)() && files().length === 0;
          },
          get children() {
            var _el$23 = _$createElement("box"),
              _el$24 = _$createElement("text");
            _$insertNode(_el$23, _el$24);
            _$setProp(_el$23, "flexGrow", 1);
            _$setProp(_el$23, "padding", 2);
            _$insertNode(_el$24, _$createTextNode(`No changes to show`));
            _$effect(_p$ => {
              var _v$15 = compact() ? 1 : 2,
                _v$16 = theme.text.muted;
              _v$15 !== _p$.e && (_p$.e = _$setProp(_el$23, "paddingTop", _v$15, _p$.e));
              _v$16 !== _p$.t && (_p$.t = _$setProp(_el$24, "fg", _v$16, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$23;
          }
        }), _$createComponent(Match, {
          get when() {
            return !props.loading;
          },
          get children() {
            var _el$26 = _$createElement("box"),
              _el$27 = _$createElement("box"),
              _el$28 = _$createElement("box"),
              _el$29 = _$createElement("scrollbox");
            _$insertNode(_el$26, _el$27);
            _$setProp(_el$26, "flexDirection", "row");
            _$setProp(_el$26, "flexGrow", 1);
            _$setProp(_el$26, "minHeight", 0);
            _$insert(_el$26, _$createComponent(Show, {
              get when() {
                return showFileTree();
              },
              get children() {
                return _$createComponent(DiffViewerFileTree, {
                  get files() {
                    return files();
                  },
                  get loading() {
                    return props.loading ?? false;
                  },
                  get error() {
                    return props.error;
                  },
                  get width() {
                    return fileTreeWidth();
                  },
                  get selectedFileIndex() {
                    return selectedFileIndex() ?? (singlePatch() ? visiblePatchFiles()[0]?.fileIndex : undefined);
                  },
                  get reviewedFileNames() {
                    return reviewedFileNames();
                  },
                  get expandedNodes() {
                    return expandedFileNodes();
                  },
                  onRowClick: clickFileTreeRow,
                  onFileContextMenu: openFileMenu,
                  get source() {
                    return DIFF_SOURCES[mode()].label;
                  },
                  get sourceDetail() {
                    return props.sourceDetail;
                  },
                  onSwitchSource: openSwitchDiffDialog,
                  get footer() {
                    return _$createComponent(HelpShortcut, {});
                  }
                });
              }
            }), _el$27);
            _$insertNode(_el$27, _el$28);
            _$insertNode(_el$27, _el$29);
            _$setProp(_el$27, "flexGrow", 1);
            _$setProp(_el$27, "minWidth", 0);
            _$setProp(_el$27, "minHeight", 0);
            _$use(edge => {
              // The fixed edge belongs to the visible card, not the tree selection.
              edge.onLifecyclePass = () => {
                if (!scroll) return;
                const entry = visiblePatchFiles().findLast(entry => (patchNodeByFileIndex.get(entry.fileIndex)?.y ?? Infinity) <= scroll.viewport.y);
                edge.backgroundColor = entry && reviewedFileNames().has(entry.file.file) ? theme.background.raised.high : theme.diff.background.context;
              };
              renderer.registerLifecyclePass(edge);
              onCleanup(() => renderer.unregisterLifecyclePass(edge));
            }, _el$28);
            _$setProp(_el$28, "id", "diff-patch-top-edge");
            _$setProp(_el$28, "height", 1);
            _$setProp(_el$28, "flexShrink", 0);
            _$use(element => scroll = element, _el$29);
            _$setProp(_el$29, "id", "diff-patches");
            _$setProp(_el$29, "flexGrow", 1);
            _$setProp(_el$29, "minHeight", 0);
            _$setProp(_el$29, "onMouseScroll", clearPatchSelection);
            _$setProp(_el$29, "verticalScrollbarOptions", {
              visible: false
            });
            _$setProp(_el$29, "horizontalScrollbarOptions", {
              visible: false
            });
            _$insert(_el$29, _$createComponent(For, {
              get each() {
                return visiblePatchFiles();
              },
              children: (entry, index) => {
                const reviewed = () => reviewedFileNames().has(entry.file.file);
                const background = () => reviewed() ? theme.background.raised.high : theme.diff.background.context;
                const image = () => isDiffImageFile(entry.file.file);
                const countsWidth = () => (image() ? 6 : String(entry.file.additions).length + String(entry.file.deletions).length + 5) + (reviewed() ? 2 : 0);
                return (() => {
                  var _el$39 = _$createElement("box"),
                    _el$40 = _$createElement("box"),
                    _el$41 = _$createElement("box"),
                    _el$42 = _$createElement("box");
                  _$insertNode(_el$39, _el$40);
                  _$use(element => registerPatchNode(entry.fileIndex, element), _el$39);
                  _$insert(_el$39, _$createComponent(Show, {
                    get when() {
                      return index() > 0;
                    },
                    get children() {
                      return _$createComponent(CardGap, {
                        glyph: "\u2584",
                        get card() {
                          return background();
                        },
                        get surface() {
                          return surface();
                        },
                        get inset() {
                          return inset();
                        }
                      });
                    }
                  }), _el$40);
                  _$insertNode(_el$40, _el$41);
                  _$insertNode(_el$41, _el$42);
                  _$use(header => {
                    // Move the original title without changing flow, bounded by its own card.
                    header.onLifecyclePass = () => {
                      if (!scroll || !header.parent) return;
                      header.translateY = Math.max(0, Math.min(scroll.scrollTop - (header.parent.y - scroll.content.y), header.parent.height - header.height));
                    };
                    renderer.registerLifecyclePass(header);
                    onCleanup(() => renderer.unregisterLifecyclePass(header));
                  }, _el$41);
                  _$setProp(_el$41, "onMouseDown", event => openFileMenu(entry.fileIndex, event));
                  _$setProp(_el$41, "flexDirection", "row");
                  _$setProp(_el$41, "gap", 1);
                  _$setProp(_el$41, "flexShrink", 0);
                  _$setProp(_el$41, "height", 2);
                  _$setProp(_el$41, "zIndex", 1);
                  _$setProp(_el$41, "paddingRight", 1);
                  _$setProp(_el$41, "paddingBottom", 1);
                  _$setProp(_el$42, "flexGrow", 1);
                  _$setProp(_el$42, "minWidth", 0);
                  _$insert(_el$42, _$createComponent(FilePath, {
                    get value() {
                      return entry.file.file;
                    },
                    get maxWidth() {
                      return Math.max(1, patchPaneWidth() - countsWidth() - 2);
                    },
                    get fg() {
                      return theme.text.muted;
                    },
                    get basenameFg() {
                      return _$memo(() => !!reviewed())() ? theme.text.muted : theme.text.base;
                    }
                  }));
                  _$insert(_el$41, _$createComponent(Show, {
                    get when() {
                      return reviewed();
                    },
                    get children() {
                      var _el$43 = _$createElement("text");
                      _$insertNode(_el$43, _$createTextNode(`✓`));
                      _$setProp(_el$43, "flexShrink", 0);
                      _$effect(_$p => _$setProp(_el$43, "fg", theme.text.muted, _$p));
                      return _el$43;
                    }
                  }), null);
                  _$insert(_el$41, _$createComponent(Show, {
                    get when() {
                      return !image();
                    },
                    get fallback() {
                      return (() => {
                        var _el$50 = _$createElement("text");
                        _$insertNode(_el$50, _$createTextNode(`Image`));
                        _$effect(_$p => _$setProp(_el$50, "fg", theme.text.muted, _$p));
                        return _el$50;
                      })();
                    },
                    get children() {
                      return [(() => {
                        var _el$45 = _$createElement("text"),
                          _el$46 = _$createTextNode(`+`);
                        _$insertNode(_el$45, _el$46);
                        _$setProp(_el$45, "flexShrink", 0);
                        _$insert(_el$45, () => entry.file.additions, null);
                        _$effect(_$p => _$setProp(_el$45, "fg", reviewed() ? theme.text.muted : theme.diff.text.added, _$p));
                        return _el$45;
                      })(), (() => {
                        var _el$47 = _$createElement("text"),
                          _el$48 = _$createTextNode(`-`);
                        _$insertNode(_el$47, _el$48);
                        _$setProp(_el$47, "flexShrink", 0);
                        _$insert(_el$47, () => entry.file.deletions, null);
                        _$effect(_$p => _$setProp(_el$47, "fg", reviewed() ? theme.text.muted : theme.diff.text.removed, _$p));
                        return _el$47;
                      })()];
                    }
                  }), null);
                  _$insert(_el$41, _$createComponent(Show, {
                    get when() {
                      return reviewed();
                    },
                    get children() {
                      var _el$49 = _$createElement("box");
                      _$setProp(_el$49, "position", "absolute");
                      _$setProp(_el$49, "bottom", 0);
                      _$setProp(_el$49, "height", 1);
                      _$insert(_el$49, _$createComponent(CardGap, {
                        glyph: "\u2580",
                        get card() {
                          return background();
                        },
                        get surface() {
                          return surface();
                        },
                        get inset() {
                          return inset();
                        }
                      }));
                      _$effect(_p$ => {
                        var _v$28 = -inset(),
                          _v$29 = -inset();
                        _v$28 !== _p$.e && (_p$.e = _$setProp(_el$49, "left", _v$28, _p$.e));
                        _v$29 !== _p$.t && (_p$.t = _$setProp(_el$49, "right", _v$29, _p$.t));
                        return _p$;
                      }, {
                        e: undefined,
                        t: undefined
                      });
                      return _el$49;
                    }
                  }), null);
                  _$insert(_el$40, _$createComponent(Show, {
                    get when() {
                      return !reviewed();
                    },
                    get children() {
                      return _$createComponent(Switch, {
                        get fallback() {
                          return (() => {
                            var _el$52 = _$createElement("box"),
                              _el$53 = _$createElement("text");
                            _$insertNode(_el$52, _el$53);
                            _$setProp(_el$52, "width", "100%");
                            _$setProp(_el$52, "flexShrink", 0);
                            _$setProp(_el$52, "paddingRight", 1);
                            _$setProp(_el$52, "paddingBottom", 1);
                            _$insert(_el$53, (() => {
                              var _c$3 = _$memo(() => !!(mode() === "committed" && image()));
                              return () => _c$3() ? "Committed image preview unavailable. The working-tree image is not shown." : entry.file.status === "deleted" && image() ? "Deleted image. The previous revision is not available for preview." : "No patch available for this file.";
                            })());
                            _$effect(_p$ => {
                              var _v$36 = compact() ? 2 : 1,
                                _v$37 = theme.text.muted;
                              _v$36 !== _p$.e && (_p$.e = _$setProp(_el$52, "paddingLeft", _v$36, _p$.e));
                              _v$37 !== _p$.t && (_p$.t = _$setProp(_el$53, "fg", _v$37, _p$.t));
                              return _p$;
                            }, {
                              e: undefined,
                              t: undefined
                            });
                            return _el$52;
                          })();
                        },
                        get children() {
                          return [_$createComponent(Match, {
                            get when() {
                              return _$memo(() => !!(mode() !== "committed" && entry.file.status !== "deleted" && image()))() && props.loadImage;
                            },
                            children: load => _$createComponent(DiffViewerImage, {
                              get file() {
                                return entry.file.file;
                              },
                              get load() {
                                return load();
                              }
                            })
                          }), _$createComponent(Match, {
                            get when() {
                              return _$memo(() => !!!(mode() === "committed" && image()))() && entry.file.patch;
                            },
                            children: patch => _$createComponent(PatchDiff, {
                              ref: component => {
                                patchDiffByFileIndex.set(entry.fileIndex, component);
                                onCleanup(() => patchDiffByFileIndex.delete(entry.fileIndex));
                              },
                              get diff() {
                                return patch();
                              },
                              scroll: () => scroll,
                              get hunkFg() {
                                return theme.diff.text.hunkHeader;
                              },
                              get view() {
                                return _$memo(() => entry.file.status === "modified")() ? view() : "unified";
                              },
                              get filetype() {
                                return filetype(entry.file.file);
                              },
                              get syntaxStyle() {
                                return currentSyntax();
                              },
                              showLineNumbers: true,
                              get gutterPadding() {
                                return compact() ? 1 : 0;
                              },
                              width: "100%",
                              wrapMode: "char",
                              get fg() {
                                return theme.text.base;
                              },
                              get addedBg() {
                                return theme.diff.background.added;
                              },
                              get removedBg() {
                                return theme.diff.background.removed;
                              },
                              get contextBg() {
                                return theme.diff.background.context;
                              },
                              get addedSignColor() {
                                return theme.diff.highlight.added;
                              },
                              get removedSignColor() {
                                return theme.diff.highlight.removed;
                              },
                              get lineNumberFg() {
                                return theme.diff.lineNumber.text;
                              },
                              get lineNumberBg() {
                                return theme.diff.background.context;
                              },
                              get addedLineNumberBg() {
                                return theme.diff.lineNumber.background.added;
                              },
                              get removedLineNumberBg() {
                                return theme.diff.lineNumber.background.removed;
                              }
                            })
                          })];
                        }
                      });
                    }
                  }), null);
                  _$effect(_p$ => {
                    var _v$30 = background(),
                      _v$31 = inset(),
                      _v$32 = inset(),
                      _v$33 = `diff-file-header-${entry.fileIndex}`,
                      _v$34 = background(),
                      _v$35 = compact() ? 2 : 1;
                    _v$30 !== _p$.e && (_p$.e = _$setProp(_el$40, "backgroundColor", _v$30, _p$.e));
                    _v$31 !== _p$.t && (_p$.t = _$setProp(_el$40, "marginLeft", _v$31, _p$.t));
                    _v$32 !== _p$.a && (_p$.a = _$setProp(_el$40, "marginRight", _v$32, _p$.a));
                    _v$33 !== _p$.o && (_p$.o = _$setProp(_el$41, "id", _v$33, _p$.o));
                    _v$34 !== _p$.i && (_p$.i = _$setProp(_el$41, "backgroundColor", _v$34, _p$.i));
                    _v$35 !== _p$.n && (_p$.n = _$setProp(_el$41, "paddingLeft", _v$35, _p$.n));
                    return _p$;
                  }, {
                    e: undefined,
                    t: undefined,
                    a: undefined,
                    o: undefined,
                    i: undefined,
                    n: undefined
                  });
                  return _el$39;
                })();
              }
            }));
            _$effect(_p$ => {
              var _v$17 = inset(),
                _v$18 = inset(),
                _v$19 = theme.diff.background.context,
                _v$20 = patchScrollAcceleration();
              _v$17 !== _p$.e && (_p$.e = _$setProp(_el$28, "marginLeft", _v$17, _p$.e));
              _v$18 !== _p$.t && (_p$.t = _$setProp(_el$28, "marginRight", _v$18, _p$.t));
              _v$19 !== _p$.a && (_p$.a = _$setProp(_el$28, "backgroundColor", _v$19, _p$.a));
              _v$20 !== _p$.o && (_p$.o = _$setProp(_el$29, "scrollAcceleration", _v$20, _p$.o));
              return _p$;
            }, {
              e: undefined,
              t: undefined,
              a: undefined,
              o: undefined
            });
            return _el$26;
          }
        })];
      }
    }));
    _$insert(_el$9, _$createComponent(Show, {
      get when() {
        return compact();
      },
      get children() {
        var _el$30 = _$createElement("box"),
          _el$32 = _$createElement("box"),
          _el$33 = _$createElement("text"),
          _el$34 = _$createElement("span"),
          _el$35 = _$createElement("span"),
          _el$36 = _$createElement("box");
        _$insertNode(_el$30, _el$32);
        _$setProp(_el$30, "id", "diff-footer");
        _$setProp(_el$30, "flexShrink", 0);
        _$insert(_el$30, _$createComponent(Show, {
          get when() {
            return docked();
          },
          get children() {
            var _el$31 = _$createElement("box");
            _$setProp(_el$31, "height", 1);
            _$setProp(_el$31, "flexShrink", 0);
            _$setProp(_el$31, "border", ["bottom"]);
            _$effect(_p$ => {
              var _v$21 = surface(),
                _v$22 = theme.background.base,
                _v$23 = {
                  ...EmptyBorder,
                  horizontal: "▀"
                };
              _v$21 !== _p$.e && (_p$.e = _$setProp(_el$31, "borderColor", _v$21, _p$.e));
              _v$22 !== _p$.t && (_p$.t = _$setProp(_el$31, "backgroundColor", _v$22, _p$.t));
              _v$23 !== _p$.a && (_p$.a = _$setProp(_el$31, "customBorderChars", _v$23, _p$.a));
              return _p$;
            }, {
              e: undefined,
              t: undefined,
              a: undefined
            });
            return _el$31;
          }
        }), _el$32);
        _$insertNode(_el$32, _el$33);
        _$insertNode(_el$32, _el$36);
        _$setProp(_el$32, "height", 1);
        _$setProp(_el$32, "flexShrink", 0);
        _$setProp(_el$32, "flexDirection", "row");
        _$setProp(_el$32, "paddingLeft", 2);
        _$setProp(_el$32, "paddingRight", 1);
        _$insertNode(_el$33, _el$34);
        _$insertNode(_el$33, _el$35);
        _$setProp(_el$33, "flexGrow", 1);
        _$setProp(_el$33, "minWidth", 0);
        _$setProp(_el$33, "wrapMode", "none");
        _$setProp(_el$33, "truncate", true);
        _$setProp(_el$33, "selectable", false);
        _$setProp(_el$33, "onMouseUp", event => {
          if (event.button !== MouseButton.LEFT) return;
          if (!docked()) return close();
          if (!props.panel?.focused) props.panel?.focus();
        });
        _$insert(_el$34, () => props.context.keymap.shortcuts(docked() ? "pane.focus.left" : "diff.close")[0] ?? "");
        _$insert(_el$35, () => docked() ? " focus prompt" : " close");
        _$setProp(_el$36, "flexShrink", 0);
        _$insert(_el$36, _$createComponent(HelpShortcut, {
          label: "see all",
          get muted() {
            return !focused();
          }
        }));
        _$insert(_el$30, _$createComponent(Show, {
          get when() {
            return docked();
          },
          get children() {
            var _el$37 = _$createElement("box");
            _$setProp(_el$37, "height", 1);
            _$setProp(_el$37, "flexShrink", 0);
            return _el$37;
          }
        }), null);
        _$effect(_p$ => {
          var _v$24 = theme.background.base,
            _v$25 = focused() ? theme.background.action.primary.focused : theme.text.action.primary.disabled,
            _v$26 = focused() ? 0 : TextAttributes.DIM,
            _v$27 = focused() ? {
              fg: theme.text.muted
            } : {};
          _v$24 !== _p$.e && (_p$.e = _$setProp(_el$30, "backgroundColor", _v$24, _p$.e));
          _v$25 !== _p$.t && (_p$.t = _$setProp(_el$33, "fg", _v$25, _p$.t));
          _v$26 !== _p$.a && (_p$.a = _$setProp(_el$33, "attributes", _v$26, _p$.a));
          _v$27 !== _p$.o && (_p$.o = _$setProp(_el$35, "style", _v$27, _p$.o));
          return _p$;
        }, {
          e: undefined,
          t: undefined,
          a: undefined,
          o: undefined
        });
        return _el$30;
      }
    }), null);
    _$insert(_el$9, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!!showFileTree())() && !compact();
      },
      get children() {
        var _el$38 = _$createElement("box");
        _$setProp(_el$38, "position", "absolute");
        _$setProp(_el$38, "top", 0);
        _$setProp(_el$38, "right", 0);
        _$setProp(_el$38, "width", 1);
        _$setProp(_el$38, "height", 1);
        _$insert(_el$38, _$createComponent(HelpShortcut, {
          compact: true
        }));
        return _el$38;
      }
    }), null);
    _$insert(_el$9, _$createComponent(Show, {
      get when() {
        return fileMenu();
      },
      keyed: true,
      children: state => _$createComponent(DiffFileMenu, {
        get context() {
          return props.context;
        },
        state: state,
        get reviewed() {
          return reviewedFileNames().has(files()[state.fileIndex]?.file ?? "");
        },
        onToggle: () => toggleFileReviewed(state.fileIndex),
        onClose: () => setFileMenu(undefined)
      })
    }), null);
    _$effect(_$p => _$setProp(_el$9, "backgroundColor", surface(), _$p));
    return _el$9;
  })();
}

/** A half-row of base background between cards: the card's color over its width, the pane surface in the insets. */
function CardGap(props) {
  const theme = useTheme();
  const half = (color, width) => (() => {
    var _el$54 = _$createElement("box");
    _$setProp(_el$54, "height", 1);
    _$setProp(_el$54, "flexShrink", 0);
    _$spread(_el$54, _$mergeProps(width === undefined ? {
      flexGrow: 1
    } : {
      width
    }, {
      get border() {
        return [props.glyph === "▄" ? "top" : "bottom"];
      },
      "borderColor": color,
      get backgroundColor() {
        return theme.background.base;
      },
      get customBorderChars() {
        return {
          ...EmptyBorder,
          horizontal: props.glyph
        };
      }
    }), false);
    return _el$54;
  })();
  return (() => {
    var _el$55 = _$createElement("box");
    _$setProp(_el$55, "height", 1);
    _$setProp(_el$55, "flexShrink", 0);
    _$setProp(_el$55, "flexDirection", "row");
    _$insert(_el$55, _$createComponent(Show, {
      get when() {
        return props.inset > 0;
      },
      get children() {
        return half(props.surface, props.inset);
      }
    }), null);
    _$insert(_el$55, () => half(props.card), null);
    _$insert(_el$55, _$createComponent(Show, {
      get when() {
        return props.inset > 0;
      },
      get children() {
        return half(props.surface, props.inset);
      }
    }), null);
    return _el$55;
  })();
}
function DiffViewerHelpDialog(props) {
  const dimensions = useTerminalDimensions();
  const theme = props.context.theme.surface("dialog");
  const shortcut = (...ids) => () => ids.map(id => props.context.keymap.shortcuts(id)[0]).filter(Boolean).join(" / ");
  const groups = [{
    title: "Review",
    rows: [{
      shortcut: () => props.context.keymap.shortcuts("diff.next_file").join(" / "),
      label: "Next file"
    }, {
      shortcut: () => props.context.keymap.shortcuts("diff.previous_file").join(" / "),
      label: "Previous file"
    }, {
      shortcut: shortcut("diff.mark_reviewed"),
      label: props.single ? "Review + next / reopen" : "Review + collapse / reopen"
    }, {
      shortcut: shortcut("diff.next_hunk", "diff.previous_hunk"),
      label: "Next / previous change"
    }, {
      shortcut: () => "right-click",
      label: "File menu (heading or tree)"
    }]
  }, {
    title: "Scroll",
    rows: [{
      shortcut: shortcut("diff.down", "diff.up"),
      label: "Down / up"
    }, {
      shortcut: shortcut("diff.half_page.down", "diff.half_page.up"),
      label: "Half page down / up"
    }, {
      shortcut: shortcut("diff.page.down", "diff.page.up"),
      label: "Page down / up"
    }, {
      shortcut: shortcut("diff.first", "diff.last"),
      label: "First / last"
    }]
  }, {
    title: "View",
    rows: [{
      shortcut: shortcut("diff.toggle_view"),
      label: "Split / unified"
    }, {
      shortcut: shortcut("diff.single_patch"),
      label: "All files / single file"
    }, ...(props.tree ? [{
      shortcut: shortcut("diff.toggle_file_tree"),
      label: "Show / hide file tree"
    }] : []), {
      shortcut: shortcut("diff.switch_source"),
      label: "Switch diff source"
    }, ...(props.fullscreen ? [{
      shortcut: shortcut("diff.toggle_fullscreen"),
      label: "Full screen / split view"
    }] : []), {
      shortcut: () => props.context.keymap.shortcuts("diff.close").join(" / "),
      label: "Close diff viewer"
    }]
  }];
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        title: "Diff shortcuts",
        closeLabel: "esc close",
        onClose: () => props.context.ui.dialog.clear()
      });
    },
    get children() {
      var _el$56 = _$createElement("scrollbox"),
        _el$57 = _$createElement("box");
      _$insertNode(_el$56, _el$57);
      _$setProp(_el$56, "id", "diff-help-scroll");
      _$setProp(_el$56, "focused", true);
      _$setProp(_el$56, "horizontalScrollbarOptions", {
        visible: false
      });
      _$setProp(_el$56, "verticalScrollbarOptions", {
        visible: false
      });
      _$setProp(_el$57, "gap", 1);
      _$insert(_el$57, _$createComponent(For, {
        each: groups,
        children: group => (() => {
          var _el$58 = _$createElement("box"),
            _el$59 = _$createElement("text");
          _$insertNode(_el$58, _el$59);
          _$setProp(_el$58, "flexShrink", 0);
          _$insert(_el$59, () => group.title);
          _$insert(_el$58, _$createComponent(For, {
            get each() {
              return group.rows;
            },
            children: row => (() => {
              var _el$60 = _$createElement("box"),
                _el$61 = _$createElement("text"),
                _el$62 = _$createElement("text");
              _$insertNode(_el$60, _el$61);
              _$insertNode(_el$60, _el$62);
              _$setProp(_el$60, "flexDirection", "row");
              _$setProp(_el$60, "gap", 2);
              _$setProp(_el$61, "width", 17);
              _$setProp(_el$61, "flexShrink", 0);
              _$insert(_el$61, () => row.shortcut() || "unbound");
              _$setProp(_el$62, "flexGrow", 1);
              _$setProp(_el$62, "minWidth", 0);
              _$insert(_el$62, () => row.label);
              _$effect(_p$ => {
                var _v$40 = theme.text.base,
                  _v$41 = theme.text.muted;
                _v$40 !== _p$.e && (_p$.e = _$setProp(_el$61, "fg", _v$40, _p$.e));
                _v$41 !== _p$.t && (_p$.t = _$setProp(_el$62, "fg", _v$41, _p$.t));
                return _p$;
              }, {
                e: undefined,
                t: undefined
              });
              return _el$60;
            })()
          }), null);
          _$effect(_p$ => {
            var _v$38 = theme.text.base,
              _v$39 = TextAttributes.BOLD;
            _v$38 !== _p$.e && (_p$.e = _$setProp(_el$59, "fg", _v$38, _p$.e));
            _v$39 !== _p$.t && (_p$.t = _$setProp(_el$59, "attributes", _v$39, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$58;
        })()
      }));
      _$effect(_$p => _$setProp(_el$56, "height", Math.max(1, Math.min(dimensions().height - 6, groups.reduce((height, group) => height + group.rows.length + 2, -1))), _$p));
      return _el$56;
    }
  });
}
function Commands(props) {
  const config = useConfig();
  props.context.keymap.layer(() => ({
    mode: "global",
    commands: [{
      id: "diff.open",
      title: "Open diff viewer",
      slash: {
        name: "diff"
      },
      group: "VCS",
      palette: true,
      run() {
        const route = props.context.ui.router.current();
        props.context.ui.dialog.clear();
        const current = props.context.ui.panel.current();
        if (route.type === "session" && current?.sessionID === route.sessionID && current.name === ROUTE) {
          props.context.ui.panel.close();
          return;
        }
        // Outside a session there is no panel slot, so /diff falls back to the full-screen route.
        if (props.context.ui.panel.open(ROUTE, {
          presentation: config.data.diffs?.fullscreen === true ? "fullscreen" : "panel"
        })) return;
        const returnRoute = route.type === "home" ? {
          type: "home"
        } : route.type === "session" ? {
          type: "session",
          sessionID: route.sessionID
        } : {
          type: "plugin",
          id: route.id,
          name: route.name,
          ...(route.data ? {
            data: {
              ...route.data
            }
          } : {})
        };
        props.context.ui.router.navigate({
          type: "plugin",
          name: ROUTE,
          data: {
            sessionID: route.type === "session" ? route.sessionID : undefined,
            returnRoute
          }
        });
      }
    }]
  }));
  return null;
}
export default Plugin.define({
  id: "opencode.diffs",
  setup(context) {
    context.ui.slot({
      append: "session.panel",
      render: panel => _$createComponent(Show, {
        get when() {
          return panel.name === ROUTE;
        },
        get children() {
          return _$createComponent(DiffViewer, {
            context: context,
            get sessionID() {
              return panel.sessionID;
            },
            panel: panel,
            get onClose() {
              return panel.close;
            }
          });
        }
      })
    });
    context.ui.router.register({
      name: ROUTE,
      render: ({
        data
      }) => _$createComponent(DiffRoute, {
        context: context,
        data: data
      })
    });
    context.ui.slot({
      append: "app",
      render: () => _$createComponent(Commands, {
        context: context
      })
    });
  }
});