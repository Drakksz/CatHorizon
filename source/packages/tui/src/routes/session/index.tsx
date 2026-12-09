import { createTextNode as _$createTextNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { batch, createEffect, createMemo, createSignal, For, Index, Match, on, onCleanup, Show, Switch } from "solid-js";
import path from "node:path";
import { EOL } from "node:os";
import { mkdir, writeFile } from "node:fs/promises";
import { useRoute, useRouteData } from "../../context/route";
import { createStore } from "solid-js/store";
import { useData } from "../../context/data";
import { SplitBorder } from "../../ui/border";
import { useSessionLinks } from "../../ui/session-link";
import { useTuiPaths, useTuiTerminalEnvironment } from "../../context/runtime";
import { Spinner, SPINNER_FRAMES } from "../../component/spinner";
import { PatchDiff } from "../../component/patch-diff";
import { useTheme, useThemes } from "../../context/theme";
import { addDefaultParsers, TextAttributes } from "@opentui/core";
import { Prompt } from "../../component/prompt";
import { mediaHashFromUri } from "@opencode/client";
import { useLocal } from "../../context/local";
import { Locale } from "../../util/locale";
import { FilePath } from "../../ui/file-path";
import { canonicalToolName, executeCalls, executeCallSummary, finiteNumber, primitiveInputSummary, toolDisplayContent, toolDisplayMetadata } from "../../util/tool-display";
import { DialogExecute } from "./dialog-execute";
import { RetryProvider } from "../../component/retry-provider";
import { useRenderer, useTerminalDimensions } from "@opentui/solid";
import { useClient } from "../../context/client";
import { useEditorContext } from "../../context/editor";
import { useDialog } from "../../ui/dialog";
import { DialogSelect } from "../../ui/dialog-select";
import { DialogSessionRename } from "../../component/dialog-session-rename";
import { TodoItem } from "../../component/todo-item";
import { DialogImagePreview } from "../../component/dialog-image-preview";
import { createMediaSource } from "../../component/media-source";
import { statusLabel } from "../../component/dialog-workspace-file-changes";
import { DialogMessage } from "./dialog-message";
import { DialogFork } from "./dialog-fork";
import { DialogTimeline } from "./dialog-timeline";
import { UsageLimitNotice, useLimitNotice, useUsageAlerts } from "../../component/usage";
import { Composer } from "./composer";
import { filetype } from "../../util/filetype";
import parsers from "../../parsers-config";
import { errorMessage } from "../../util/error";
import { useToast } from "../../ui/toast";
import stripAnsi from "strip-ansi";
import { usePromptRef } from "../../context/prompt";
import { usePromptRestore } from "../../prompt/restore";
import { appendToSessionPrompt } from "../../component/prompt/draft-stash";
import { deduplicateVisibleImages } from "../../prompt/attachment";
import { useEpilogue } from "../../context/epilogue";
import { normalizePath } from "../../util/path";
import { PermissionPrompt } from "./permission";
import { FormPrompt } from "./form";
import { DialogExportOptions } from "../../ui/dialog-export-options";
import { DialogExportResult } from "../../ui/dialog-export-result";
import { useConfig, useNewDesigns } from "../../config";
import { useClipboard } from "../../context/clipboard";
import { nextThinkingMode } from "../../context/thinking";
import { getScrollAcceleration } from "../../util/scroll";
import { collapseShellOutput, collapseToolOutput } from "../../util/collapse-tool-output";
import { Keymap } from "../../context/keymap";
import { usePathFormatter } from "../../context/path-format";
import { useLocation } from "../../context/location";
import { Slot } from "../../plugin/render";
import { usePlugin } from "../../plugin/context";
import { cacheReuseDrop, completeGroupBoundary, createSessionRows, messageBoundaryIDs, resolvePart, sessionRowID } from "./rows";
import { switchLabel } from "../../util/model";
import { findMessageBoundary, messageNavigationSlack } from "./message-navigation";
import { stringWidth } from "../../util/string-width";
import { useArgs } from "../../context/args";
import { withTimestampedFallback } from "@opencode/util/session-title-fallback";
import { SessionTurn } from "@opencode/util/session-turn";
import { useSessionTabs } from "../../context/session-tabs";
import { createSingleFlight } from "../../util/single-flight";
import { createDelayedPresence } from "../../util/delayed-presence";
import { SessionLocationMissing } from "./location-missing";
import { isRecord } from "../../util/record";
import { parseTodos } from "../../util/todo";
import { createHistoryPrepend } from "./history";
import { context, use } from "./render-context";
import { INLINE_TOOL_ICON_WIDTH, InlineToolRow, ReasoningPart, TextPart, toolDisplay } from "./message-parts";
import { defaultVerbosity } from "./grouping/session";
import { SessionGroupView } from "./group-view";
import { useEntryAnchor } from "./anchor-view";
import { containsAnchor, createTimelineAnchors, groupID } from "./anchors";
import { rowsAfter, rowsBefore, rowWeight } from "./mount-budget";
export { InlineToolRow } from "./message-parts";
export { toolDisplay } from "./message-parts";
addDefaultParsers(parsers.parsers);

// Exclude temporary bottom space when measuring the real transcript height.
const NAVIGATION_SLACK_ID = "session-navigation-slack";
const BACKGROUND_TOOL_HINT_DELAY = 3_000;

// Budgets count rendered entries (see mount-budget.ts); a collapsed group costs one.
// The tail comfortably overfills a tall viewport; older rows mount as the reader approaches them.
const TRANSCRIPT_TAIL_ROWS = 40;
const TRANSCRIPT_BACKFILL_CHUNK = 60;
export function Session(props) {
  const epilogue = useEpilogue();
  const clipboard = useClipboard();
  const paths = useTuiPaths();
  const writeExport = async (file, content) => {
    await mkdir(path.dirname(file), {
      recursive: true
    });
    await writeFile(file, content);
  };
  const route = useRouteData("session");
  const sessionID = route.sessionID;
  const {
    navigate
  } = useRoute();
  const data = useData();
  const local = useLocal();
  const args = useArgs();
  const configState = useConfig();
  const config = configState.data;
  const theme = useTheme();
  const promptRef = usePromptRef();
  const session = createMemo(() => data.session.get(route.sessionID));
  const messages = () => data.session.message.list(route.sessionID);
  const messageIndexes = createMemo(() => new Map(messages().map((message, index) => [message.id, index])));
  const legacy = createMemo(() => SessionTurn.legacy(messages()));
  const messagesBeforeRevert = () => {
    const messageID = session()?.revert?.messageID;
    if (!messageID) return messages();
    const index = messages().findIndex(message => message.id === messageID);
    return index === -1 ? messages() : messages().slice(0, index);
  };
  const messagesFromRevert = () => {
    const messageID = session()?.revert?.messageID;
    if (!messageID) return [];
    const index = messages().findIndex(message => message.id === messageID);
    return index === -1 ? [] : messages().slice(index);
  };
  const currentLocation = useLocation();
  const location = createMemo(() => session()?.location ?? currentLocation.ref);
  createEffect(() => currentLocation.set(location()));
  createEffect(() => {
    const title = Locale.truncate(session()?.title ?? "", 50);
    epilogue.session({
      title,
      sessionID: session()?.id
    });
  });
  onCleanup(() => epilogue.session());
  const descendantSessionIDs = createMemo(() => {
    if (session()?.parentID) return [];
    return data.session.family(route.sessionID).filter(id => id !== route.sessionID);
  });
  const permissions = createMemo(() => {
    if (session()?.parentID) return [];
    return [route.sessionID, ...descendantSessionIDs()].flatMap(sessionID => data.session.permission.list(sessionID) ?? []);
  });
  const promptedPermissions = createMemo(() => local.permission.mode === "autoaccept" ? [] : permissions());
  const forms = createMemo(() => {
    const global = data.session.form.list("global", location()) ?? [];
    if (session()?.parentID) return global;
    return [route.sessionID, ...descendantSessionIDs()].flatMap(sessionID => data.session.form.list(sessionID) ?? []).concat(global);
  });
  const pendingUsers = createMemo(() => data.session.pending.list(route.sessionID).flatMap(item => item.type === "user" ? [item] : []));
  const pendingDeliveries = createMemo(() => new Map(pendingUsers().map(item => [item.id, item.delivery])));
  const queuedPrompts = createMemo(() => pendingUsers().flatMap(item => item.delivery === "queue" ? [{
    id: item.id,
    text: item.payload.text,
    payload: item.payload
  }] : []));
  const [composer, setComposer] = createStore({
    open: false,
    tab: undefined
  });
  props.onTerminalPicker?.(() => setComposer({
    open: true,
    tab: "terminals"
  }));
  onCleanup(() => props.onTerminalPicker?.(undefined));
  createEffect(() => {
    if (props.promptMuted && composer.open) setComposer("open", false);
  });
  const disabled = createMemo(() => promptedPermissions().length > 0 || forms().length > 0);
  const renderer = useRenderer();
  const dimensions = useTerminalDimensions();
  const thinkingMode = createMemo(() => config.session?.thinking ?? "hide");
  const showScrollbar = createMemo(() => config.session?.scrollbar ?? false);
  const markdownMode = createMemo(() => config.session?.markdown ?? "rendered");
  const diffWrapMode = createMemo(() => config.diffs?.wrap ?? "word");
  const groupExploration = createMemo(() => config.session?.grouping !== "none");
  const verbosity = createMemo(() => config.session?.verbosity ?? defaultVerbosity);
  // High opens exploration and instruction summaries by default; everything else starts collapsed.
  const groupExpanded = (groupID, kind) => sessionTabs.groupExpanded(sessionID, groupID) ?? (verbosity() === "high" && (kind === "exploration" || kind === "instructions"));
  const groupedKind = kind => kind === "reasoning" ? thinkingMode() === "hide" : kind === "exploration" ? groupExploration() : true;
  Keymap.createLayer(() => ({
    priority: 10,
    enabled: () => props.sidebarVisible && dimensions().width - props.verticalTabsWidth <= 120 && !disabled(),
    commands: [{
      bind: "escape,ctrl+c",
      title: "Close sidebar",
      group: "Session",
      run: props.onToggleSidebar
    }]
  }));
  const contentWidth = createMemo(() => (props.width ?? dimensions().width - props.verticalTabsWidth) - 4);
  const models = createMemo(() => data.location.model.list(location()) ?? []);
  const scrollAcceleration = createMemo(() => getScrollAcceleration(config));
  const toast = useToast();
  const restorePrompt = usePromptRestore();
  const client = useClient();
  const autoApproved = new Set();
  createEffect(() => {
    if (local.permission.mode !== "autoaccept") return;
    permissions().forEach(request => {
      if (autoApproved.has(request.id)) return;
      autoApproved.add(request.id);
      void data.session.permission.reply({
        sessionID: request.sessionID,
        decision: "once",
        requestID: request.id
      }).catch(error => {
        autoApproved.delete(request.id);
        toast.error(error);
      });
    });
  });
  const editor = useEditorContext();
  const [rowsSynced, setRowsSynced] = createSignal(false);
  const rows = createSessionRows(() => route.sessionID, id => {
    if (id === sessionID) setRowsSynced(true);
  },
  // A scroll-triggered history load joins this boundary load instead of publishing its own page.
  () => pinAbove());
  const boundaries = createMemo(() => messageBoundaryIDs(rows, messages()));
  const anchors = createTimelineAnchors();
  const [navigationMessage, setNavigationMessage] = createSignal();
  const [navigationSlack, setNavigationSlack] = createSignal(0);
  const [firstJump, setFirstJump] = createSignal();
  const [synced, setSynced] = createSignal(false);
  const sessionTabs = useSessionTabs();
  const [awayFromBottom, setAwayFromBottom] = createSignal(false);
  const [latestHovered, setLatestHovered] = createSignal(false);
  let ensureAllRowsPending;
  createEffect(() => {
    if (!awayFromBottom()) setLatestHovered(false);
  });
  const clearMessageNavigation = () => {
    ensureAllRowsPending?.splice(0);
    prependHistory.cancel();
    firstJump()?.();
    setFirstJump(undefined);
    setNavigationSlack(0);
    setNavigationMessage(undefined);
  };
  createEffect(on(() => [dimensions().width, dimensions().height, props.verticalTabsWidth], (_, previous) => {
    if (!previous) return;
    clearMessageNavigation();
    if (scroll && !scroll.isDestroyed) updateAwayFromBottom();
  }));
  createEffect(on([descendantSessionIDs, () => client.connection.status()], ([sessionIDs, status]) => {
    if (status !== "connected") return;
    void Promise.allSettled(sessionIDs.flatMap(sessionID => [data.session.permission.sync(sessionID), data.session.form.sync(sessionID)]));
  }));
  createEffect(() => {
    if (client.connection.status() !== "connected") return;
    setSynced(false);
    const sessionID = route.sessionID;
    void (async () => {
      await Promise.all([data.session.sync(sessionID, {
        children: true
      }), data.session.permission.sync(sessionID).catch(() => undefined), data.session.form.sync(sessionID).catch(() => undefined)]);
      const info = data.session.get(sessionID);
      if (!info) {
        toast.show({
          message: `Session not found: ${sessionID}`,
          variant: "error",
          duration: 5000
        });
        sessionTabs.enabled() ? sessionTabs.close(sessionID) : navigate({
          type: "home"
        });
        return;
      }
      editor.reconnect(info.location.directory);
      setSynced(true);
    })().catch(error => {
      if (route.sessionID !== sessionID) return;
      toast.show({
        message: errorMessage(error),
        variant: "error",
        duration: 5000
      });
      sessionTabs.enabled() ? sessionTabs.close(sessionID) : navigate({
        type: "home"
      });
    });
  });
  let seeded = false;
  let sent = false;
  let restored = false;
  let scroll;
  createEffect(() => {
    if (restored || !synced() || !rowsSynced() || !scroll || scroll.isDestroyed) return;
    restored = true;
    // Initial synchronization can finish after the reader has already navigated.
    if (!isAwayFromBottom()) restoreScrollPosition();
  });
  let awayTimer;
  onCleanup(() => {
    if (awayTimer) clearTimeout(awayTimer);
    props.scrollRef?.(undefined);
    prependHistory.cancel();
    firstJump()?.();
    if (!scroll || scroll.isDestroyed) return;
    scroll.verticalScrollBar.off("change", updateAwayFromBottom);
    saveScrollAnchor(true);
  });
  const [prompt, setPrompt] = createSignal();
  const bind = r => {
    setPrompt(r);
    promptRef.set(r);
    if (seeded || !route.prompt || !r) return;
    seeded = true;
    r.set(route.prompt);
  };

  /** Runs after the next frame's layout and before it paints, unless the transcript was torn down. */
  const afterLayout = continuation => {
    if (!scroll || scroll.isDestroyed) return;
    scroll.afterLayout(() => {
      if (!scroll.isDestroyed) continuation();
    });
  };

  // Pin an existing row before publication. Total height also counts streamed output below the
  // reader, which must not move their viewport when it arrives alongside the older rows.
  const pinAbove = () => {
    if (!scroll || scroll.isDestroyed) return;
    if (scroll.stickyScroll && scroll.scrollTop >= scroll.scrollHeight - scroll.viewport.height) return;
    const node = scroll.getChildren().find(node => node.height > 0 && node.y + node.height > scroll.viewport.y);
    if (node) afterLayout(scroll.anchor(node));
  };

  // Tail-first transcript mounting: only the newest rows mount when the session opens. Older rows
  // mount on demand near the top, keeping inactive tabs cheap to tear down. While the reader stays
  // at the bottom the hidden span follows appends; leaving the bottom pins it to preserve the viewport.
  const [hiddenRows, setHiddenRows] = createSignal();
  const [visibleRowsEnd, setVisibleRowsEnd] = createSignal();
  const weights = createMemo(() => rows.map(row => rowWeight(row, {
    expanded: groupExpanded,
    grouped: groupedKind
  })));
  const hidden = createMemo(() => Math.min(hiddenRows() ?? Infinity, rowsBefore(weights(), rows.length, TRANSCRIPT_TAIL_ROWS)));
  const visibleEnd = createMemo(() => Math.max(hidden(), Math.min(visibleRowsEnd() ?? rows.length, rows.length)));
  const visibleRows = createMemo(() => rows.slice(hidden(), visibleEnd()));
  const prependHistory = createHistoryPrepend({
    sessionID: () => route.sessionID,
    more: id => data.session.message.more(id),
    loadMore: async id => {
      const beforePublish = () => {
        if (route.sessionID === id) pinAbove();
      };
      await data.session.message.loadMore(id, {
        beforePublish
      });
      await completeGroupBoundary({
        rows,
        messages: () => data.session.message.list(id).length,
        more: () => data.session.message.more(id),
        loadMore: () => data.session.message.loadMore(id, {
          beforePublish
        }),
        active: () => route.sessionID === id
      });
    },
    afterLayout,
    active: id => route.sessionID === id && Boolean(scroll && !scroll.isDestroyed),
    scrollBy: amount => {
      scroll.scrollBy(amount);
      updateAwayFromBottom();
    }
  });
  let revealingOlderRows = false;
  const revealOlderRows = (scrollBy = 0) => {
    const current = hidden();
    if (revealingOlderRows || !scroll || scroll.isDestroyed || scroll.scrollTop > scroll.viewport.height) return false;
    if (current === 0) return prependHistory(scrollBy);
    revealingOlderRows = true;
    scroll.stickyScroll = false;
    pinAbove();
    setHiddenRows(rowsBefore(weights(), current, TRANSCRIPT_BACKFILL_CHUNK));
    afterLayout(() => {
      scroll.scrollBy(scrollBy);
      scroll.stickyScroll = !navigationMessage();
      revealingOlderRows = false;
    });
    return true;
  };
  let revealingNewerRows = false;
  const revealNewerRows = (scrollBy = 0) => {
    const current = visibleEnd();
    if (revealingNewerRows || current === rows.length || !scroll || scroll.isDestroyed || scroll.scrollTop + scroll.viewport.height < scroll.scrollHeight - scroll.viewport.height) return false;
    revealingNewerRows = true;
    const next = rowsAfter(weights(), current, TRANSCRIPT_BACKFILL_CHUNK);
    setVisibleRowsEnd(next === rows.length ? undefined : next);
    afterLayout(() => {
      revealingNewerRows = false;
      scroll.scrollBy(scrollBy);
      updateAwayFromBottom();
    });
    return true;
  };
  /** Message navigation needs the full transcript mounted before walking or jumping. */
  const ensureAllRows = continuation => {
    if (firstJump()) clearMessageNavigation();
    if (!ensureAllRowsPending && hidden() === 0 && visibleEnd() === rows.length) return continuation();
    if (ensureAllRowsPending) {
      ensureAllRowsPending.push(continuation);
      return;
    }
    const pending = [continuation];
    ensureAllRowsPending = pending;
    setHiddenRows(0);
    setVisibleRowsEnd(undefined);
    afterLayout(() => {
      if (ensureAllRowsPending === pending) ensureAllRowsPending = undefined;
      pending.forEach(continuation => continuation());
      updateAwayFromBottom();
    });
  };
  function isAwayFromBottom() {
    if (revealingOlderRows || revealingNewerRows || ensureAllRowsPending || navigationMessage() || navigationSlack() || firstJump()) return true;
    if (visibleEnd() < rows.length) return true;
    return scroll.scrollTop < Math.max(0, scroll.scrollHeight - scroll.viewport.height);
  }
  function updateAwayFromBottom() {
    const preserveWindow = revealingOlderRows || revealingNewerRows || !!ensureAllRowsPending || !!firstJump();
    if (isAwayFromBottom()) setHiddenRows(current => current ?? hidden());
    if (awayTimer) clearTimeout(awayTimer);
    awayTimer = setTimeout(() => {
      awayTimer = undefined;
      if (!scroll || scroll.isDestroyed) return;
      const away = preserveWindow || isAwayFromBottom();
      setAwayFromBottom(away);
      if (!away) {
        if (!renderer.getSelection()) setHiddenRows(undefined);
        scroll.stickyScroll = true;
      }
      saveScrollAnchor();
    });
  }
  function saveScrollAnchor(unmounting = false) {
    // Initial layout must not overwrite the saved position before synchronization restores it.
    if (!restored) return;
    const mounted = anchors.list();
    // Solid disposes child registrations before the route's cleanup. Keep the
    // last scroll-event anchor once those children have gone away.
    if (unmounting && !mounted.length) return;
    if (!isAwayFromBottom()) {
      sessionTabs.setScrollAnchor(sessionID, undefined);
      return;
    }
    let first;
    let anchor;
    for (const child of mounted) {
      const item = {
        target: child.target,
        screenY: child.node.y - scroll.viewport.y
      };
      first ??= item;
      const inset = item.target.type === "group" || data.session.message.get(sessionID, item.target.ref.messageID)?.type === "assistant" ? 1 : 0;
      if (item.screenY <= inset && (!anchor || item.screenY > anchor.screenY)) anchor = item;
    }
    anchor ??= first;
    if (anchor) sessionTabs.setScrollAnchor(sessionID, anchor);else sessionTabs.setScrollAnchor(sessionID, undefined);
  }
  function restoreScrollPosition() {
    const anchor = sessionTabs.scrollAnchor(sessionID);
    const index = anchor ? rows.findIndex(row => containsAnchor(row, anchor.target)) : -1;
    if (!anchor || index === -1) {
      scroll.scrollTo(scroll.scrollHeight);
      setAwayFromBottom(false);
      return;
    }
    setHiddenRows(rowsBefore(weights(), index, TRANSCRIPT_BACKFILL_CHUNK));
    const end = rowsAfter(weights(), index, TRANSCRIPT_BACKFILL_CHUNK);
    setVisibleRowsEnd(end === rows.length ? undefined : end);
    scroll.stickyScroll = false;
    const restore = () => afterLayout(() => {
      const boundary = anchors.get(anchor.target);
      if (!boundary) {
        sessionTabs.setScrollAnchor(sessionID, undefined);
        scroll.stickyScroll = true;
        scroll.scrollTo(scroll.scrollHeight);
        setAwayFromBottom(false);
        return;
      }
      const contentY = scroll.scrollTop + boundary.node.y - scroll.viewport.y;
      const target = contentY - anchor.screenY;
      const maximum = Math.max(0, scroll.scrollHeight - scroll.viewport.height);
      if (target > maximum && visibleEnd() < rows.length) {
        const next = rowsAfter(weights(), visibleEnd(), TRANSCRIPT_BACKFILL_CHUNK);
        setVisibleRowsEnd(next === rows.length ? undefined : next);
        restore();
        return;
      }
      if (target > maximum) {
        setNavigationSlack(messageNavigationSlack({
          top: target,
          viewportHeight: scroll.viewport.height,
          scrollHeight: scroll.scrollHeight,
          currentSlack: scroll.getRenderable(NAVIGATION_SLACK_ID)?.height ?? 0
        }));
        restore();
        return;
      }
      scroll.scrollTo(target);
      updateAwayFromBottom();
    });
    restore();
  }
  createEffect(() => {
    const current = prompt();
    if (sent || !current || !synced() || !local.model.ready || !local.model.catalogReady) return;
    if (!local.agent.current() || !local.model.current()) return;
    if (!args.prompt || route.prompt?.text !== args.prompt || current.current.text !== args.prompt) return;
    sent = true;
    current.submit();
  });
  const dialog = useDialog();
  const handledLimits = new Set();
  useUsageAlerts(() => route.sessionID);
  let sessionDisposed = false;
  onCleanup(() => {
    sessionDisposed = true;
  });
  // Restore the prompt when a usage limit stops it, so a retry does not need the text to be typed again.
  onCleanup(data.on("session.step.failed", async event => {
    const type = event.data.error.type;
    if (event.data.sessionID !== route.sessionID) return;
    if (type !== "provider.free-limit" && type !== "provider.go-limit") return;
    if (handledLimits.has(event.data.assistantMessageID)) return;
    handledLimits.add(event.data.assistantMessageID);
    const empty = ref => !!ref && !ref.current.text.trim() && !ref.current.files?.length && !ref.current.agents?.length && !ref.current.skills?.length && !ref.current.pasted.length;
    if (!empty(prompt())) return;
    const list = messages();
    const end = list.findIndex(item => item.id === event.data.assistantMessageID);
    let recalled;
    for (let i = end - 1; i >= 0 && !recalled; i--) {
      const item = list[i];
      if (!item || item.type === "shell" || item.type === "idle") break;
      if (item.type === "user" && !data.session.input.has(route.sessionID, item.id)) recalled = item;
    }
    const restored = recalled ? await restorePrompt(recalled).catch(error => {
      toast.show({
        message: errorMessage(error),
        variant: "error",
        duration: 5000
      });
      return null;
    }) : undefined;
    // Media refs load before the prompt comes back; typing or a shell command meanwhile keeps it and skips the offer.
    if (restored === null || sessionDisposed || route.sessionID !== event.data.sessionID) return;
    const current = prompt();
    if (!empty(current) || current.mode !== "normal") return;
    if (restored) current.set(restored);
  }));
  const runPendingAction = createSingleFlight();
  // Uses the captured sessionID: after an await, route.sessionID may already name another tab, or none.
  const requestPending = async (action, inboxID, failureLabel) => {
    const request = action === "steer" ? client.api.session.inbox.update({
      sessionID,
      inboxID,
      delivery: "steer"
    }) : action === "queue" ? client.api.session.inbox.update({
      sessionID,
      inboxID,
      delivery: "queue"
    }) : client.api.session.inbox.cancel({
      sessionID,
      inboxID
    });
    const error = await request.then(() => undefined, error => error);
    if (!error) return true;
    const label = failureLabel ?? (action === "cancel" ? "delete" : action);
    toast.show({
      title: `Failed to ${label} pending prompt`,
      message: errorMessage(error),
      variant: "error"
    });
    return false;
  };
  const mutatePending = async (action, inboxID) => (await runPendingAction(inboxID, () => requestPending(action, inboxID))) ?? false;
  // The cancel releases blobs nothing else references, so media refs load into the draft first. Resolves with the
  // composer it wrote to, if any, once the prompt is back; undefined if the cancel failed or was already running.
  const undoPending = (inboxID, message, failureLabel) => runPendingAction(inboxID, async () => {
    const restored = await restorePrompt(message);
    if (!(await requestPending("cancel", inboxID, failureLabel))) return;
    return {
      composer: appendToSessionPrompt(sessionID, restored, renderer.widthMethod)
    };
  });
  const openQueuedPrompts = () => dialog.replace(() => _$createComponent(DialogSelect, {
    title: "Queued prompts",
    searchInTitle: true,
    titlePlaceholder: "Search queued prompts",
    get options() {
      return queuedPrompts().map((prompt, index) => ({
        title: prompt.text,
        value: prompt.id,
        footer: `${index + 1} of ${queuedPrompts().length}`
      }));
    },
    onSelect: option => {
      void mutatePending("steer", option.value).then(steered => {
        if (steered) dialog.clear();
      });
    },
    actions: [{
      command: "queued_prompt.delete",
      title: "delete",
      onTrigger: option => {
        const last = queuedPrompts().length === 1;
        void mutatePending("cancel", option.value).then(cancelled => {
          if (cancelled && last) dialog.clear();
        });
      }
    }, {
      command: "queued_prompt.undo",
      title: "undo",
      onTrigger: option => {
        const target = prompt();
        const queued = queuedPrompts().find(item => item.id === option.value);
        if (!target || !queued) return;
        if (target.mode === "shell" && target.current.text) {
          toast.show({
            message: "Leave shell mode before undoing a queued prompt",
            variant: "error"
          });
          return;
        }
        void undoPending(queued.id, queued.payload, "undo").then(undone => {
          if (!undone || sessionDisposed) return;
          dialog.clear();
          undone.composer?.focus();
        }).catch(error => toast.show({
          title: "Failed to undo pending prompt",
          message: errorMessage(error),
          variant: "error"
        }));
      }
    }],
    footerHints: [{
      title: "steer",
      label: "enter",
      group: "primary"
    }]
  }));
  const alignMessage = (messageID, top) => {
    scroll.stickyScroll = false;
    setNavigationMessage(messageID);
    updateAwayFromBottom();
    setNavigationSlack(messageNavigationSlack({
      top,
      viewportHeight: scroll.viewport.height,
      scrollHeight: scroll.scrollHeight,
      currentSlack: scroll.getRenderable(NAVIGATION_SLACK_ID)?.height ?? 0
    }));
    afterLayout(() => {
      if (navigationMessage() !== messageID) return;
      scroll.scrollTo(top);
    });
  };
  const scrollToMessage = (direction, dialog, userOnly = false) => ensureAllRows(() => {
    const target = findMessageBoundary({
      direction,
      children: anchors.messagePositions(),
      messages: messages(),
      scrollTop: scroll.scrollTop,
      viewportY: scroll.viewport.y,
      currentID: navigationMessage(),
      userOnly
    });
    if (target) {
      jumpToMessage(target.id);
      dialog.clear();
      return;
    }
    if (direction === "prev" && data.session.message.more(route.sessionID)) {
      prependHistory(0, () => scrollToMessage(direction, dialog, userOnly));
      return;
    }
    dialog.clear();
  });
  const jumpToMessage = messageID => ensureAllRows(() => {
    const child = anchors.forMessage(messageID);
    if (!child) return;
    const y = scroll.scrollTop + child.node.y - scroll.viewport.y;
    const message = data.session.message.get(route.sessionID, messageID);
    alignMessage(messageID, Math.max(0, y - (message?.type === "assistant" ? 1 : 0)));
  });
  function toBottom() {
    clearMessageNavigation();
    ensureAllRowsPending = undefined;
    if (awayTimer) clearTimeout(awayTimer);
    awayTimer = undefined;
    setAwayFromBottom(false);
    sessionTabs.setScrollAnchor(route.sessionID, undefined);
    setHiddenRows(undefined);
    setVisibleRowsEnd(undefined);
    setTimeout(() => {
      if (!scroll || scroll.isDestroyed) return;
      scroll.stickyScroll = true;
      scroll.scrollTo(scroll.scrollHeight);
    }, 50);
  }
  function moveTranscript(delta) {
    clearMessageNavigation();
    if (delta < 0 && revealOlderRows(delta)) {
      dialog.clear();
      return;
    }
    if (delta > 0 && revealNewerRows(delta)) {
      dialog.clear();
      return;
    }
    scroll.scrollBy(delta);
    updateAwayFromBottom();
    dialog.clear();
  }
  const globalCommands = [{
    id: "session.page.up",
    title: "Page up",
    group: "Session",
    palette: undefined,
    run: () => moveTranscript(-scroll.height / 2)
  }, {
    id: "session.page.down",
    title: "Page down",
    group: "Session",
    palette: undefined,
    run: () => moveTranscript(scroll.height / 2)
  }, {
    id: "session.line.up",
    title: "Line up",
    group: "Session",
    palette: undefined,
    run: () => moveTranscript(-1)
  }, {
    id: "session.line.down",
    title: "Line down",
    group: "Session",
    palette: undefined,
    run: () => moveTranscript(1)
  }, {
    id: "session.half.page.up",
    title: "Half page up",
    group: "Session",
    palette: undefined,
    run: () => moveTranscript(-scroll.height / 4)
  }, {
    id: "session.half.page.down",
    title: "Half page down",
    group: "Session",
    palette: undefined,
    run: () => moveTranscript(scroll.height / 4)
  }];
  const baseAndUnfocusedCommands = [{
    id: "session.first",
    title: "First message",
    group: "Session",
    palette: undefined,
    run: () => {
      if (firstJump()) return;
      clearMessageNavigation();
      const request = new AbortController();
      const cancel = () => request.abort();
      setFirstJump(() => cancel);
      const start = () => {
        if (firstJump() !== cancel || scroll.isDestroyed) return;
        if (revealingOlderRows || revealingNewerRows || ensureAllRowsPending) return afterLayout(start);
        const previous = {
          start: hiddenRows(),
          end: visibleRowsEnd()
        };
        const restore = () => {
          cancel();
          batch(() => {
            setHiddenRows(previous.start);
            setVisibleRowsEnd(previous.end);
          });
        };
        const commit = () => {
          if (firstJump() !== restore || scroll.isDestroyed) return;
          scroll.stickyScroll = false;
          batch(() => {
            setHiddenRows(0);
            setVisibleRowsEnd(TRANSCRIPT_BACKFILL_CHUNK);
            setFirstJump(() => cancel);
          });
        };
        // Pin both ends until the head budget commits in the same batch as history.
        batch(() => {
          setFirstJump(() => restore);
          setHiddenRows(hidden());
          setVisibleRowsEnd(visibleEnd());
        });
        void data.session.message.loadMore(route.sessionID, {
          all: true,
          signal: request.signal,
          beforePublish: commit
        }).then(() => {
          commit();
          if (firstJump() !== cancel || scroll.isDestroyed) return;
          if (rows.length <= TRANSCRIPT_BACKFILL_CHUNK) setVisibleRowsEnd(undefined);
          scroll.scrollTo(0);
          afterLayout(() => {
            if (firstJump() !== cancel) return;
            scroll.scrollTo(0);
            setFirstJump(undefined);
            updateAwayFromBottom();
          });
        }, error => {
          if (firstJump() !== restore || scroll.isDestroyed) return;
          clearMessageNavigation();
          toast.error(error);
          updateAwayFromBottom();
        });
      };
      prependHistory.after(start);
      dialog.clear();
    }
  }, {
    id: "session.last",
    title: "Last message",
    group: "Session",
    palette: undefined,
    run: () => {
      toBottom();
      dialog.clear();
    }
  }];
  const baseCommands = createMemo(() => [{
    title: "Rename session",
    id: "session.rename",
    group: "Session",
    slash: {
      name: "rename",
      arguments: true
    },
    run: input => {
      if (input === undefined) return DialogSessionRename.show(dialog, route.sessionID, session()?.title);
      const title = input.trim();
      void (title ? client.api.session.update({
        sessionID: route.sessionID,
        title
      }) : data.session.title.generate(route.sessionID)).catch(error => toast.error(error));
    }
  }, {
    title: "Jump to message",
    id: "session.timeline",
    group: "Session",
    slash: {
      name: "timeline"
    },
    run: () => {
      dialog.replace(() => _$createComponent(DialogTimeline, {
        get sessionID() {
          return route.sessionID;
        },
        onMove: jumpToMessage
      }));
    }
  }, {
    title: "Fork session",
    id: "session.fork",
    group: "Session",
    slash: {
      name: "fork"
    },
    run: () => {
      dialog.replace(() => _$createComponent(DialogFork, {
        get sessionID() {
          return route.sessionID;
        },
        onMove: messageID => {
          if (!messageID) return;
          jumpToMessage(messageID);
        }
      }));
    }
  }, {
    title: "Compact session",
    id: "session.compact",
    group: "Session",
    slash: {
      name: "compact"
    },
    run: () => {
      const selection = local.model.current();
      void data.session.compact({
        sessionID: route.sessionID,
        model: selection ? {
          providerID: selection.providerID,
          id: selection.modelID,
          variant: local.model.variant.current()
        } : undefined
      }).catch(error => toast.show({
        message: errorMessage(error),
        variant: "error"
      }));
      dialog.clear();
    }
  }, {
    title: "Undo previous message",
    id: "session.undo",
    group: "Session",
    slash: {
      name: "undo"
    },
    run: () => {
      const message = messagesBeforeRevert().findLast(message => message.type === "user" && !!message.text.trim());
      if (!message) {
        toast.show({
          message: "Nothing to undo",
          variant: "error",
          duration: 3000
        });
        dialog.clear();
        return;
      }
      const undo = pendingDeliveries().has(message.id) ? undoPending(message.id, message) : (async () => {
        const restored = await restorePrompt(message);
        await client.api.session.interrupt({
          sessionID
        });
        await client.api.experimental.session.wait({
          sessionID
        });
        await client.api.session.revert.stage({
          sessionID,
          messageID: message.id
        });
        appendToSessionPrompt(sessionID, restored, renderer.widthMethod);
      })();
      void undo.catch(error => toast.show({
        message: errorMessage(error),
        variant: "error",
        duration: 5000
      }));
      dialog.clear();
    }
  }, {
    title: "Redo",
    id: "session.redo",
    group: "Session",
    enabled: !!session()?.revert?.messageID,
    slash: {
      name: "redo"
    },
    run: () => {
      void (async () => {
        const error = await client.api.session.revert.clear({
          sessionID: route.sessionID
        }).then(() => undefined, error => error);
        if (error) toast.show({
          message: errorMessage(error),
          variant: "error",
          duration: 5000
        });
        dialog.clear();
      })();
    }
  }, {
    title: (() => {
      const next = nextThinkingMode(thinkingMode());
      if (next === "hide") return "Collapse thinking";
      return "Expand thinking";
    })(),
    id: "session.toggle.thinking",
    group: "Session",
    palette: undefined,
    run: () => {
      void configState.update(draft => {
        draft.session = {
          ...draft.session,
          thinking: nextThinkingMode(thinkingMode())
        };
      }).catch(toast.error);
      dialog.clear();
    }
  }, {
    title: "Toggle session scrollbar",
    id: "session.toggle.scrollbar",
    group: "Session",
    palette: undefined,
    run: () => {
      void configState.update(draft => {
        draft.session = {
          ...draft.session,
          scrollbar: !showScrollbar()
        };
      }).catch(toast.error);
      dialog.clear();
    }
  }, {
    title: groupExploration() ? "Show tool calls individually" : "Group related tool calls",
    id: "session.toggle.exploration_grouping",
    group: "Session",
    palette: undefined,
    run: () => {
      void configState.update(draft => {
        draft.session = {
          ...draft.session,
          grouping: groupExploration() ? "none" : "auto"
        };
      }).catch(toast.error);
      dialog.clear();
    }
  }, {
    title: `Verbosity: ${Locale.titlecase(verbosity())}`,
    id: "session.verbosity.cycle",
    group: "Session",
    run: () => {
      const levels = ["low", "medium", "high"];
      const next = levels[(levels.indexOf(verbosity()) + 1) % levels.length];
      void configState.update(draft => {
        draft.session = {
          ...draft.session,
          verbosity: next
        };
      }).catch(toast.error);
      dialog.clear();
    }
  }, {
    title: "Jump to last user message",
    id: "session.messages_last_user",
    group: "Session",
    palette: undefined,
    run: () => {
      const messages = data.session.message.list(route.sessionID);
      if (!messages || !messages.length) return;

      // Find the most recent user message with non-ignored, non-synthetic text parts
      for (let i = messages.length - 1; i >= 0; i--) {
        const message = messages[i];
        if (!message || message.type !== "user" || !message.text.trim()) continue;
        {
          jumpToMessage(message.id);
          break;
        }
      }
    }
  }, {
    title: "Next message",
    id: "session.message.next",
    group: "Session",
    palette: undefined,
    run: () => scrollToMessage("next", dialog)
  }, {
    title: "Previous message",
    id: "session.message.previous",
    group: "Session",
    palette: undefined,
    run: () => scrollToMessage("prev", dialog)
  }, {
    title: "Next user message",
    id: "session.message.user.next",
    group: "Session",
    palette: undefined,
    run: () => scrollToMessage("next", dialog, true)
  }, {
    title: "Previous user message",
    id: "session.message.user.previous",
    group: "Session",
    palette: undefined,
    run: () => scrollToMessage("prev", dialog, true)
  }, {
    title: "Copy last assistant message",
    id: "messages.copy",
    group: "Session",
    slash: {
      name: "copy"
    },
    run: () => {
      const lastAssistantMessage = messagesBeforeRevert().findLast(msg => msg.type === "assistant" || msg.type === "compaction" && msg.status === "completed" && msg.summary.trim() !== "");
      if (!lastAssistantMessage) {
        toast.show({
          message: "No assistant messages found",
          variant: "error"
        });
        dialog.clear();
        return;
      }
      const text = lastAssistantMessage.type === "assistant" ? lastAssistantMessage.content.filter(part => part.type === "text").map(part => part.text).join("\n").trim() : lastAssistantMessage.type === "compaction" && lastAssistantMessage.status === "completed" ? lastAssistantMessage.summary.trim() : "";
      if (!text) {
        toast.show({
          message: "No text content found in last assistant message",
          variant: "error"
        });
        dialog.clear();
        return;
      }
      clipboard.write(text).then(() => toast.show({
        message: "Message copied to clipboard!",
        variant: "success"
      })).catch(() => toast.show({
        message: "Failed to copy to clipboard",
        variant: "error"
      }));
      dialog.clear();
    }
  }, {
    title: "Copy session ID",
    id: "session.copy.id",
    group: "Session",
    run: () => {
      clipboard.write(route.sessionID).then(() => toast.show({
        message: "Session ID copied to clipboard!",
        variant: "success"
      })).catch(() => toast.show({
        message: "Failed to copy session ID",
        variant: "error"
      }));
      dialog.clear();
    }
  }, {
    title: "Copy session transcript",
    id: "session.copy",
    group: "Session",
    run: async () => {
      try {
        const sessionData = session();
        if (!sessionData) return;
        const transcript = await client.api.experimental.session.export({
          sessionID: sessionData.id
        });
        const content = formatSessionTranscript(transcript.info, transcript.messages, true);
        await clipboard.write(content);
        toast.show({
          message: "Session transcript copied to clipboard!",
          variant: "success"
        });
      } catch {
        toast.show({
          message: "Failed to copy session transcript",
          variant: "error"
        });
      }
      dialog.clear();
    }
  }, {
    title: "Export session transcript",
    id: "session.export",
    group: "Session",
    slash: {
      name: "export"
    },
    run: async () => {
      try {
        const sessionData = session();
        if (!sessionData) return;
        const options = await DialogExportOptions.show(dialog, true);
        if (options === null) return;
        const transcript = await client.api.experimental.session.export({
          sessionID: sessionData.id,
          sanitize: options.format === "json" ? options.sanitize : undefined
        });
        const content = options.format === "markdown" ? formatSessionTranscript(transcript.info, transcript.messages, options.thinking, options.tools) : JSON.stringify(transcript, null, 2) + EOL;
        if (options.action === "copy") {
          await clipboard.write(content);
          dialog.clear();
          toast.show({
            message: "Copied to clipboard",
            variant: "success"
          });
          return;
        }
        const filepath = path.join(paths.cwd, `session-${crypto.randomUUID()}.${options.format === "markdown" ? "md" : "json"}`);
        await writeExport(filepath, content);
        await DialogExportResult.show(dialog, filepath);
      } catch {
        toast.show({
          message: "Failed to export session",
          variant: "error"
        });
      }
      dialog.clear();
    }
  }, {
    title: "Background blocking tools",
    id: "session.background",
    group: "Session",
    palette: undefined,
    run: () => {
      void client.api.session.background({
        sessionID: route.sessionID
      });
      dialog.clear();
    }
  }, {
    title: "Toggle subagent picker",
    id: "session.child.first",
    group: "Session",
    run: tab => {
      if (tab === "shell" || tab === "subagents") setComposer({
        open: true,
        tab
      });else if (composer.open || session()?.parentID) setComposer("open", false);else setComposer({
        open: true,
        tab: "subagents"
      });
      dialog.clear();
    }
  }, {
    title: "View queued prompts",
    id: "session.queued_prompts",
    group: "Prompt",
    enabled: queuedPrompts().length > 0,
    run: openQueuedPrompts
  }, {
    title: "Go to parent session",
    id: "session.parent",
    group: "Session",
    palette: undefined,
    enabled: !!session()?.parentID,
    run: () => {
      const parentID = session()?.parentID;
      if (parentID) {
        navigate({
          type: "session",
          sessionID: parentID
        });
      }
      dialog.clear();
    }
  }]);
  const commands = createMemo(() => [...globalCommands, ...baseAndUnfocusedCommands, ...baseCommands()].map(command => ({
    bind: false,
    palette: true,
    ...command
  })));
  Keymap.createLayer(() => ({
    mode: "global",
    commands: commands(),
    bindings: globalCommands.map(command => command.id)
  }));
  Keymap.createLayer(() => ({
    mode: "composer",
    enabled: () => renderer.currentFocusedEditor === null,
    bindings: baseAndUnfocusedCommands.map(command => command.id)
  }));
  Keymap.createLayer(() => ({
    bindings: [...baseAndUnfocusedCommands, ...baseCommands()].map(command => command.id)
  }));
  createEffect(on(() => route.sessionID, () => {
    setComposer("open", false);
    clearMessageNavigation();
  }));

  // Memoized per axis so width readers do not re-run on height-only resizes
  // (dimensions() is one object signal with identity equality) and vice versa.
  const terminalWidth = createMemo(() => dimensions().width);
  const terminalHeight = createMemo(() => dimensions().height);
  return _$createComponent(context.Provider, {
    get value() {
      return {
        anchors,
        groupExpanded,
        setGroupExpanded: (id, expanded, anchor) => {
          // A group that ends the transcript would open off screen while the reader follows the bottom.
          const last = rows.findLast(row => row.type !== "assistant-footer" && row.type !== "turn-usage");
          const ending = last?.type === "group" && groupID(last, 0) === id;
          // Keeps the toggled disclosure's header on its viewport row through the next layout.
          if (anchor && !(ending && !isAwayFromBottom())) afterLayout(scroll.anchor(anchor));
          sessionTabs.setGroupExpanded(sessionID, id, expanded);
          afterLayout(saveScrollAnchor);
        },
        get width() {
          return contentWidth();
        },
        terminal: {
          get width() {
            return terminalWidth();
          },
          get height() {
            return terminalHeight();
          }
        },
        sessionID: route.sessionID,
        thinkingMode,
        markdownMode,
        groupExploration,
        diffWrapMode,
        models,
        messageIndex: messageID => messageIndexes().get(messageID),
        legacyTurns: legacy,
        config,
        mutatePending,
        pendingDelivery: inboxID => pendingDeliveries().get(inboxID)
      };
    },
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("box");
      _$insertNode(_el$, _el$2);
      _$setProp(_el$, "flexDirection", "row");
      _$setProp(_el$, "flexGrow", 1);
      _$setProp(_el$, "minHeight", 0);
      _$setProp(_el$2, "flexGrow", 1);
      _$setProp(_el$2, "minHeight", 0);
      _$setProp(_el$2, "paddingBottom", 1);
      _$insert(_el$2, _$createComponent(Show, {
        get when() {
          return session();
        },
        get children() {
          return [(() => {
            var _el$3 = _$createElement("box"),
              _el$4 = _$createElement("scrollbox");
            _$insertNode(_el$3, _el$4);
            _$setProp(_el$3, "flexGrow", 1);
            _$setProp(_el$3, "minHeight", 0);
            _$setProp(_el$3, "position", "relative");
            _$use(r => {
              scroll = r;
              props.scrollRef?.(r);
              scroll.verticalScrollBar.on("change", updateAwayFromBottom);
            }, _el$4);
            _$setProp(_el$4, "stickyStart", "bottom");
            _$setProp(_el$4, "flexGrow", 1);
            _$setProp(_el$4, "onMouseScroll", event => {
              if (firstJump()) clearMessageNavigation();
              if (event.scroll?.direction === "up" && revealOlderRows()) return;
              if (event.scroll?.direction === "down" && revealNewerRows()) return;
              updateAwayFromBottom();
            });
            _$insert(_el$4, _$createComponent(For, {
              get each() {
                return visibleRows();
              },
              children: (row, index) => _$createComponent(SessionRowView, {
                row: row,
                message: messageID => data.session.message.get(route.sessionID, messageID),
                get boundaryID() {
                  return boundaries()[index() + hidden()];
                }
              })
            }), null);
            _$insert(_el$4, _$createComponent(BackgroundToolHint, {
              get messages() {
                return messages();
              }
            }), null);
            _$insert(_el$4, _$createComponent(Show, {
              get when() {
                return session()?.revert?.messageID;
              },
              get children() {
                return _$createComponent(RevertMessage, {
                  get count() {
                    return messagesFromRevert().filter(message => message.type === "user").length;
                  },
                  get files() {
                    return session().revert.files ?? [];
                  }
                });
              }
            }), null);
            _$insert(_el$4, _$createComponent(Show, {
              get when() {
                return navigationSlack();
              },
              children: height => (() => {
                var _el$10 = _$createElement("box");
                _$setProp(_el$10, "id", "session-navigation-slack");
                _$setProp(_el$10, "flexShrink", 0);
                _$effect(_$p => _$setProp(_el$10, "height", height(), _$p));
                return _el$10;
              })()
            }), null);
            _$effect(_p$ => {
              var _v$ = {
                  paddingRight: showScrollbar() ? 1 : 0
                },
                _v$2 = {
                  paddingLeft: 1,
                  visible: showScrollbar(),
                  trackOptions: {
                    backgroundColor: theme.decrease(theme.background.raised.base),
                    foregroundColor: theme.border.base
                  }
                },
                _v$3 = !navigationMessage() && !navigationSlack(),
                _v$4 = scrollAcceleration();
              _v$ !== _p$.e && (_p$.e = _$setProp(_el$4, "viewportOptions", _v$, _p$.e));
              _v$2 !== _p$.t && (_p$.t = _$setProp(_el$4, "verticalScrollbarOptions", _v$2, _p$.t));
              _v$3 !== _p$.a && (_p$.a = _$setProp(_el$4, "stickyScroll", _v$3, _p$.a));
              _v$4 !== _p$.o && (_p$.o = _$setProp(_el$4, "scrollAcceleration", _v$4, _p$.o));
              return _p$;
            }, {
              e: undefined,
              t: undefined,
              a: undefined,
              o: undefined
            });
            return _el$3;
          })(), (() => {
            var _el$5 = _$createElement("box");
            _$setProp(_el$5, "height", 1);
            _$setProp(_el$5, "flexShrink", 0);
            _$setProp(_el$5, "flexDirection", "row");
            _$setProp(_el$5, "justifyContent", "flex-end");
            _$insert(_el$5, _$createComponent(Show, {
              get when() {
                return firstJump();
              },
              get children() {
                var _el$6 = _$createElement("text");
                _$insertNode(_el$6, _$createTextNode(`Loading session history…`));
                _$effect(_$p => _$setProp(_el$6, "fg", theme.text.feedback.info.base, _$p));
                return _el$6;
              }
            }), null);
            _$insert(_el$5, _$createComponent(Show, {
              get when() {
                return _$memo(() => !!!firstJump())() && awayFromBottom();
              },
              get children() {
                var _el$8 = _$createElement("box"),
                  _el$9 = _$createElement("text");
                _$insertNode(_el$8, _el$9);
                _$setProp(_el$8, "id", "session-jump-to-latest");
                _$setProp(_el$8, "paddingLeft", 1);
                _$setProp(_el$8, "onMouseOver", () => setLatestHovered(true));
                _$setProp(_el$8, "onMouseOut", () => setLatestHovered(false));
                _$setProp(_el$8, "onMouseUp", toBottom);
                _$insertNode(_el$9, _$createTextNode(`Jump to latest ↓`));
                _$effect(_$p => _$setProp(_el$9, "fg", latestHovered() ? theme.text.action.secondary.hovered : theme.text.action.secondary.base, _$p));
                return _el$8;
              }
            }), null);
            return _el$5;
          })(), (() => {
            var _el$1 = _$createElement("box");
            _$setProp(_el$1, "flexShrink", 0);
            _$insert(_el$1, _$createComponent(Show, {
              get when() {
                return _$memo(() => !!(!composer.open && !disabled()))() && queuedPrompts().length > 0;
              },
              get children() {
                return _$createComponent(QueuedPromptDock, {
                  get prompts() {
                    return queuedPrompts();
                  },
                  onOpen: openQueuedPrompts
                });
              }
            }), null);
            _$insert(_el$1, _$createComponent(Slot, {
              path: "session.composer.top",
              get input() {
                return {
                  sessionID: route.sessionID
                };
              }
            }), null);
            _$insert(_el$1, _$createComponent(Composer, {
              get sessionID() {
                return route.sessionID;
              },
              get open() {
                return composer.open || !!session()?.parentID && forms().length === 0;
              },
              get defaultTab() {
                return composer.tab ?? (session()?.parentID ? "subagents" : undefined);
              },
              onClose: () => {
                const parent = session()?.parentID;
                if (parent) {
                  navigate({
                    type: "session",
                    sessionID: parent
                  });
                  return;
                }
                setComposer("open", false);
              },
              get terminals() {
                return props.terminals;
              },
              get visibleTerminalID() {
                return props.visibleTerminalID;
              }
            }), null);
            _$insert(_el$1, _$createComponent(Switch, {
              get children() {
                return [_$createComponent(Match, {
                  get when() {
                    return composer.open || !!session()?.parentID && forms().length === 0;
                  },
                  children: null
                }), _$createComponent(Match, {
                  get when() {
                    return promptedPermissions().length > 0;
                  },
                  get children() {
                    return _$createComponent(Show, {
                      get when() {
                        return promptedPermissions()[0]?.id;
                      },
                      keyed: true,
                      children: _ => {
                        const request = promptedPermissions()[0];
                        return request ? _$createComponent(PermissionPrompt, {
                          request: request,
                          get directory() {
                            return session()?.location.directory;
                          }
                        }) : null;
                      }
                    });
                  }
                }), _$createComponent(Match, {
                  get when() {
                    return forms().length > 0;
                  },
                  get children() {
                    return _$createComponent(Show, {
                      get when() {
                        return forms()[0]?.id;
                      },
                      keyed: true,
                      children: _ => {
                        const form = forms()[0];
                        return form ? _$createComponent(FormPrompt, {
                          form: form
                        }) : null;
                      }
                    });
                  }
                }), _$createComponent(Match, {
                  get when() {
                    return _$memo(() => !!session())() && currentLocation.error?.location.directory === session().location.directory;
                  },
                  get children() {
                    return _$createComponent(SessionLocationMissing, {
                      get directory() {
                        return session().location.directory;
                      },
                      get projectID() {
                        return session().projectID;
                      },
                      get sessionID() {
                        return route.sessionID;
                      }
                    });
                  }
                }), _$createComponent(Match, {
                  get when() {
                    return !disabled();
                  },
                  get children() {
                    return _$createComponent(Prompt, {
                      visible: true,
                      ref: bind,
                      get muted() {
                        return props.promptMuted;
                      },
                      onSubmit: () => {
                        if (config.session?.submit_scroll !== "keep") toBottom();
                      },
                      onEmptySubmit: async () => {
                        const next = queuedPrompts()[0];
                        if (!next) return false;
                        return mutatePending("steer", next.id);
                      },
                      get sessionID() {
                        return route.sessionID;
                      }
                    });
                  }
                })];
              }
            }), null);
            return _el$1;
          })()];
        }
      }));
      _$effect(_p$ => {
        var _v$5 = dimensions().width < 44 ? 1 : 2,
          _v$6 = dimensions().width < 44 ? 1 : 2;
        _v$5 !== _p$.e && (_p$.e = _$setProp(_el$2, "paddingLeft", _v$5, _p$.e));
        _v$6 !== _p$.t && (_p$.t = _$setProp(_el$2, "paddingRight", _v$6, _p$.t));
        return _p$;
      }, {
        e: undefined,
        t: undefined
      });
      return _el$;
    }
  });
}
function SessionRowView(props) {
  const [target, setTarget] = createSignal();
  useEntryAnchor({
    entry: () => props.row.type === "group" ? undefined : props.row,
    node: target
  });
  return (() => {
    var _el$11 = _$createElement("box");
    _$use(setTarget, _el$11);
    _$setProp(_el$11, "marginTop", 1);
    _$setProp(_el$11, "flexShrink", 0);
    _$insert(_el$11, _$createComponent(Switch, {
      get children() {
        return [_$createComponent(Match, {
          get when() {
            return _$memo(() => props.row.type === "group")() ? props.row : undefined;
          },
          children: row => _$createComponent(SessionGroupView, {
            get row() {
              return row();
            },
            get message() {
              return props.message;
            },
            entry: (entry, images) => _$createComponent(SessionEntryView, {
              row: entry,
              get message() {
                return props.message;
              },
              images: images
            }),
            images: parts => _$createComponent(ToolImages, {
              parts: parts
            })
          })
        }), _$createComponent(Match, {
          get when() {
            return _$memo(() => props.row.type !== "group")() ? props.row : undefined;
          },
          children: row => _$createComponent(SessionEntryView, {
            get row() {
              return row();
            },
            get message() {
              return props.message;
            }
          })
        })];
      }
    }));
    _$effect(_$p => _$setProp(_el$11, "id", sessionRowID(props.row, props.boundaryID), _$p));
    return _el$11;
  })();
}
function SessionEntryView(props) {
  return _$createComponent(Switch, {
    get children() {
      return [_$createComponent(Match, {
        get when() {
          return _$memo(() => props.row.type === "message")() ? props.row : undefined;
        },
        children: row => _$createComponent(Show, {
          get when() {
            return props.message(row().messageID);
          },
          children: message => _$createComponent(SessionMessageView, {
            get message() {
              return message();
            }
          })
        })
      }), _$createComponent(Match, {
        get when() {
          return props.row.type === "compaction-queued";
        },
        get children() {
          return _$createComponent(CompactionQueued, {});
        }
      }), _$createComponent(Match, {
        get when() {
          return _$memo(() => props.row.type === "part")() ? props.row : undefined;
        },
        children: row => _$createComponent(SessionPartView, {
          get partRef() {
            return row().ref;
          },
          get message() {
            return props.message;
          },
          get images() {
            return props.images;
          }
        })
      }), _$createComponent(Match, {
        get when() {
          return _$memo(() => props.row.type === "assistant-footer")() ? props.row : undefined;
        },
        children: row => _$createComponent(Show, {
          get when() {
            return props.message(row().messageID);
          },
          children: message => _$createComponent(Show, {
            get when() {
              return message().type === "assistant";
            },
            get children() {
              return _$createComponent(AssistantFooter, {
                get message() {
                  return message();
                }
              });
            }
          })
        })
      }), _$createComponent(Match, {
        get when() {
          return _$memo(() => props.row.type === "turn-usage")() ? props.row : undefined;
        },
        children: row => _$createComponent(TurnTokenUsage, {
          get messageIDs() {
            return row().messageIDs;
          },
          get previousCache() {
            return row().previousCache;
          },
          get message() {
            return props.message;
          }
        })
      })];
    }
  });
}
function TurnTokenUsage(props) {
  const config = useConfig();
  const theme = useTheme();
  const renderer = useRenderer();
  // Collapsed by default: one summary line for the whole turn. Click to
  // open the full per-step table, click again to close.
  const [expanded, setExpanded] = createSignal(false);
  const [hover, setHover] = createSignal(false);
  const verbose = () => config.data.debug?.turn_tokens === "verbose";
  const steps = createMemo(() => {
    let previousCache = props.previousCache;
    return props.messageIDs.flatMap(messageID => {
      const message = props.message(messageID);
      if (message?.type !== "assistant" || !message.tokens) return [];
      const total = message.tokens.input + message.tokens.output + message.tokens.reasoning + message.tokens.cache.read + message.tokens.cache.write;
      if (total === 0) return [];
      const newTokens = total - message.tokens.cache.read;
      const currentCache = {
        read: message.tokens.cache.read,
        model: message.model
      };
      const reuseDrop = cacheReuseDrop(previousCache, currentCache);
      previousCache = currentCache;
      return [{
        finish: message.finish === "tool-calls" ? "tool-call" : message.finish ?? "unknown",
        tools: verbose() ? message.content.filter(part => part.type === "tool") : [],
        newTokens,
        cached: message.tokens.cache.read,
        total,
        reuseDrop
      }];
    });
  });
  const columns = createMemo(() => ({
    step: Math.max("Step".length, ...steps().map(item => item.finish.length)),
    newTokens: Math.max("New".length, ...steps().map(item => item.newTokens.toLocaleString().length)),
    cached: Math.max("Cached".length, ...steps().map(item => item.cached.toLocaleString().length)),
    total: Math.max("Total".length, ...steps().map(item => item.total.toLocaleString().length))
  }));
  const summary = createMemo(() => {
    const items = steps();
    const latest = items.at(-1);
    return {
      count: items.length,
      latestNewTokens: latest?.newTokens ?? 0,
      latestCached: latest?.cached ?? 0,
      latestTotal: latest?.total ?? 0,
      reuseDrops: items.filter(item => item.reuseDrop !== undefined).length
    };
  });
  return _$createComponent(Show, {
    get when() {
      return _$memo(() => !!Boolean(config.data.debug?.turn_tokens))() && steps().length > 0;
    },
    get children() {
      var _el$12 = _$createElement("box"),
        _el$13 = _$createElement("box"),
        _el$14 = _$createElement("text"),
        _el$15 = _$createElement("span"),
        _el$16 = _$createElement("span"),
        _el$18 = _$createElement("span"),
        _el$19 = _$createTextNode(`: `),
        _el$20 = _$createTextNode(` `),
        _el$21 = _$createTextNode(` · latest: `),
        _el$23 = _$createTextNode(` new · `),
        _el$24 = _$createTextNode(` cached · `),
        _el$26 = _$createTextNode(` total`);
      _$insertNode(_el$12, _el$13);
      _$setProp(_el$12, "paddingLeft", 3);
      _$setProp(_el$12, "flexDirection", "column");
      _$insertNode(_el$13, _el$14);
      _$setProp(_el$13, "flexDirection", "row");
      _$setProp(_el$13, "onMouseOver", () => setHover(true));
      _$setProp(_el$13, "onMouseOut", () => setHover(false));
      _$setProp(_el$13, "onMouseUp", () => {
        if (renderer.getSelection()?.getSelectedText()) return;
        setExpanded(value => !value);
      });
      _$insertNode(_el$14, _el$15);
      _$insertNode(_el$14, _el$16);
      _$insertNode(_el$14, _el$18);
      _$setProp(_el$14, "wrapMode", "none");
      _$insert(_el$15, () => expanded() ? "- " : "+ ");
      _$insertNode(_el$16, _$createTextNode(`Tokens`));
      _$insertNode(_el$18, _el$19);
      _$insertNode(_el$18, _el$20);
      _$insertNode(_el$18, _el$21);
      _$insertNode(_el$18, _el$23);
      _$insertNode(_el$18, _el$24);
      _$insertNode(_el$18, _el$26);
      _$insert(_el$18, () => summary().count, _el$20);
      _$insert(_el$18, () => summary().count === 1 ? "step" : "steps", _el$21);
      _$insert(_el$18, () => summary().latestNewTokens.toLocaleString(), _el$23);
      _$insert(_el$18, () => summary().latestCached.toLocaleString(), _el$24);
      _$insert(_el$18, () => summary().latestTotal.toLocaleString(), _el$26);
      _$insert(_el$14, _$createComponent(Show, {
        get when() {
          return summary().reuseDrops > 0;
        },
        get children() {
          var _el$27 = _$createElement("span"),
            _el$28 = _$createTextNode(` · ! `),
            _el$30 = _$createTextNode(` likely cache `);
          _$insertNode(_el$27, _el$28);
          _$insertNode(_el$27, _el$30);
          _$insert(_el$27, () => summary().reuseDrops, _el$30);
          _$insert(_el$27, () => summary().reuseDrops === 1 ? "bust" : "busts", null);
          _$effect(_$p => _$setProp(_el$27, "style", {
            fg: theme.text.feedback.warning.base
          }, _$p));
          return _el$27;
        }
      }), null);
      _$insert(_el$12, _$createComponent(Show, {
        get when() {
          return expanded();
        },
        get children() {
          return [(() => {
            var _el$31 = _$createElement("box"),
              _el$32 = _$createElement("text"),
              _el$33 = _$createTextNode(`  `),
              _el$34 = _$createTextNode(`  `);
            _$insertNode(_el$31, _el$32);
            _$setProp(_el$31, "paddingLeft", INLINE_TOOL_ICON_WIDTH);
            _$insertNode(_el$32, _el$33);
            _$insertNode(_el$32, _el$34);
            _$insert(_el$32, () => "Step".padEnd(columns().step + 2), _el$33);
            _$insert(_el$32, () => "New".padStart(columns().newTokens), _el$33);
            _$insert(_el$32, () => "Cached".padStart(columns().cached), _el$34);
            _$insert(_el$32, () => "Total".padStart(columns().total), null);
            _$effect(_p$ => {
              var _v$7 = theme.text.muted,
                _v$8 = TextAttributes.ITALIC;
              _v$7 !== _p$.e && (_p$.e = _$setProp(_el$32, "fg", _v$7, _p$.e));
              _v$8 !== _p$.t && (_p$.t = _$setProp(_el$32, "attributes", _v$8, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$31;
          })(), _$createComponent(For, {
            get each() {
              return steps();
            },
            children: item => (() => {
              var _el$35 = _$createElement("box"),
                _el$36 = _$createElement("text"),
                _el$37 = _$createElement("span"),
                _el$38 = _$createTextNode(`  `),
                _el$39 = _$createTextNode(`  `);
              _$insertNode(_el$35, _el$36);
              _$setProp(_el$35, "paddingLeft", INLINE_TOOL_ICON_WIDTH);
              _$setProp(_el$35, "flexDirection", "column");
              _$insertNode(_el$36, _el$37);
              _$insertNode(_el$36, _el$38);
              _$insertNode(_el$36, _el$39);
              _$insert(_el$36, () => item.finish.padEnd(columns().step + 2), _el$37);
              _$insert(_el$37, () => item.newTokens.toLocaleString().padStart(columns().newTokens));
              _$insert(_el$36, () => item.cached.toLocaleString().padStart(columns().cached), _el$39);
              _$insert(_el$36, () => item.total.toLocaleString().padStart(columns().total), null);
              _$insert(_el$35, _$createComponent(TurnTokenToolCalls, {
                get tools() {
                  return item.tools;
                }
              }), null);
              _$insert(_el$35, _$createComponent(Show, {
                get when() {
                  return item.reuseDrop !== undefined;
                },
                get children() {
                  var _el$40 = _$createElement("text"),
                    _el$41 = _$createTextNode(`! Likely cache bust: `),
                    _el$42 = _$createTextNode(` fewer cached tokens than the previous step`);
                  _$insertNode(_el$40, _el$41);
                  _$insertNode(_el$40, _el$42);
                  _$insert(_el$40, () => item.reuseDrop?.toLocaleString(), _el$42);
                  _$effect(_$p => _$setProp(_el$40, "fg", theme.text.feedback.warning.base, _$p));
                  return _el$40;
                }
              }), null);
              _$effect(_p$ => {
                var _v$1 = verbose() && item.finish === "tool-call" ? undefined : theme.text.muted,
                  _v$10 = {
                    attributes: TextAttributes.BOLD
                  };
                _v$1 !== _p$.e && (_p$.e = _$setProp(_el$36, "fg", _v$1, _p$.e));
                _v$10 !== _p$.t && (_p$.t = _$setProp(_el$37, "style", _v$10, _p$.t));
                return _p$;
              }, {
                e: undefined,
                t: undefined
              });
              return _el$35;
            })()
          })];
        }
      }), null);
      _$effect(_p$ => {
        var _v$9 = hover() ? theme.text.base : theme.text.muted,
          _v$0 = {
            attributes: TextAttributes.BOLD
          };
        _v$9 !== _p$.e && (_p$.e = _$setProp(_el$14, "fg", _v$9, _p$.e));
        _v$0 !== _p$.t && (_p$.t = _$setProp(_el$16, "style", _v$0, _p$.t));
        return _p$;
      }, {
        e: undefined,
        t: undefined
      });
      return _el$12;
    }
  });
}
function TurnTokenToolCalls(props) {
  const theme = useTheme();
  const nameWidth = () => Math.max(0, ...props.tools.map(tool => tool.name.length)) + 2;
  return _$createComponent(Show, {
    get when() {
      return props.tools.length > 0;
    },
    get children() {
      var _el$43 = _$createElement("box");
      _$setProp(_el$43, "paddingLeft", 2);
      _$setProp(_el$43, "flexDirection", "column");
      _$insert(_el$43, _$createComponent(For, {
        get each() {
          return props.tools;
        },
        children: tool => (() => {
          var _el$44 = _$createElement("box"),
            _el$45 = _$createElement("text"),
            _el$46 = _$createElement("text");
          _$insertNode(_el$44, _el$45);
          _$insertNode(_el$44, _el$46);
          _$setProp(_el$44, "flexDirection", "row");
          _$setProp(_el$45, "flexShrink", 0);
          _$insert(_el$45, () => tool.name);
          _$setProp(_el$46, "wrapMode", "word");
          _$setProp(_el$46, "flexGrow", 1);
          _$setProp(_el$46, "minWidth", 0);
          _$insert(_el$46, () => turnTokenToolSummary(tool));
          _$effect(_p$ => {
            var _v$11 = nameWidth(),
              _v$12 = theme.text.muted,
              _v$13 = TextAttributes.BOLD,
              _v$14 = theme.text.muted,
              _v$15 = TextAttributes.DIM;
            _v$11 !== _p$.e && (_p$.e = _$setProp(_el$45, "width", _v$11, _p$.e));
            _v$12 !== _p$.t && (_p$.t = _$setProp(_el$45, "fg", _v$12, _p$.t));
            _v$13 !== _p$.a && (_p$.a = _$setProp(_el$45, "attributes", _v$13, _p$.a));
            _v$14 !== _p$.o && (_p$.o = _$setProp(_el$46, "fg", _v$14, _p$.o));
            _v$15 !== _p$.i && (_p$.i = _$setProp(_el$46, "attributes", _v$15, _p$.i));
            return _p$;
          }, {
            e: undefined,
            t: undefined,
            a: undefined,
            o: undefined,
            i: undefined
          });
          return _el$44;
        })()
      }));
      return _el$43;
    }
  });
}
function turnTokenToolSummary(tool) {
  const data = tool.state.input;
  if (typeof data === "string") return data;
  const primaryKey = ["command", "id", "pattern", "url", "query", "path", "description", "code"].find(key => key in data);
  const input = Object.entries(data).filter(([, value]) => ["string", "number", "boolean"].includes(typeof value));
  const primary = input.find(([key]) => key === primaryKey)?.[1];
  const details = input.filter(([key]) => key !== primaryKey).map(([key, value]) => `${key}: ${String(value)}`);
  return [primary === undefined ? "" : String(primary), ...details].filter(Boolean).join("  ");
}
function BackgroundToolHint(props) {
  const theme = useTheme();
  const shortcut = Keymap.useShortcut("session.background");
  const running = createMemo(() => {
    if (!shortcut()) return;
    const current = props.messages.findLast(message => message.type === "assistant" && !message.time.completed);
    const part = current?.content.find(part => {
      if (part.type !== "tool" || part.state.status !== "running") return false;
      return canonicalToolName(part.name) === "shell";
    });
    if (!current || !part) return;
    return {
      key: `${current.id}:${part.id}`,
      started: part.time.ran ?? part.time.created
    };
  });
  const visible = createDelayedPresence(running, tool => Math.max(0, BACKGROUND_TOOL_HINT_DELAY - (Date.now() - tool.started)), (previous, next) => previous.key === next.key && previous.started === next.started);
  return _$createComponent(Show, {
    get when() {
      return _$memo(() => !!visible())() && shortcut();
    },
    children: value => (() => {
      var _el$47 = _$createElement("box"),
        _el$48 = _$createElement("text"),
        _el$49 = _$createTextNode(`Press `),
        _el$50 = _$createElement("span"),
        _el$51 = _$createTextNode(` to move running work to the background`);
      _$insertNode(_el$47, _el$48);
      _$setProp(_el$47, "marginTop", 1);
      _$setProp(_el$47, "paddingLeft", 3);
      _$setProp(_el$47, "flexShrink", 0);
      _$insertNode(_el$48, _el$49);
      _$insertNode(_el$48, _el$50);
      _$insertNode(_el$48, _el$51);
      _$insert(_el$50, value);
      _$effect(_p$ => {
        var _v$16 = theme.text.muted,
          _v$17 = {
            fg: theme.text.base
          };
        _v$16 !== _p$.e && (_p$.e = _$setProp(_el$48, "fg", _v$16, _p$.e));
        _v$17 !== _p$.t && (_p$.t = _$setProp(_el$50, "style", _v$17, _p$.t));
        return _p$;
      }, {
        e: undefined,
        t: undefined
      });
      return _el$47;
    })()
  });
}
function SessionMessageView(props) {
  return _$createComponent(Switch, {
    get children() {
      return [_$createComponent(Match, {
        get when() {
          return props.message.type === "user";
        },
        get children() {
          return _$createComponent(UserMessage, {
            get message() {
              return props.message;
            }
          });
        }
      }), _$createComponent(Match, {
        get when() {
          return props.message.type === "shell";
        },
        get children() {
          return _$createComponent(ShellMessage, {
            get message() {
              return props.message;
            }
          });
        }
      }), _$createComponent(Match, {
        get when() {
          return props.message.type === "agent-switched" || props.message.type === "model-switched" || props.message.type === "location-switched";
        },
        get children() {
          return _$createComponent(SessionSwitchMessageV2, {
            get message() {
              return props.message;
            }
          });
        }
      }), _$createComponent(Match, {
        get when() {
          return props.message.type === "system" || props.message.type === "synthetic" || props.message.type === "skill";
        },
        get children() {
          return _$createComponent(Show, {
            get when() {
              return props.message.type === "skill";
            },
            get fallback() {
              return _$createComponent(SessionNoticeMessageV2, {
                get message() {
                  return props.message;
                }
              });
            },
            get children() {
              return _$createComponent(SessionSkillMessage, {
                get message() {
                  return props.message;
                }
              });
            }
          });
        }
      }), _$createComponent(Match, {
        get when() {
          return props.message.type === "compaction";
        },
        get children() {
          return _$createComponent(CompactionMessage, {
            get message() {
              return props.message;
            }
          });
        }
      }), _$createComponent(Match, {
        get when() {
          return _$memo(() => props.message.type === "idle")() ? props.message.error : undefined;
        },
        children: error => _$createComponent(ExecutionError, {
          get error() {
            return error();
          }
        })
      })];
    }
  });
}
function ExecutionError(props) {
  const theme = useTheme();
  return (() => {
    var _el$52 = _$createElement("box"),
      _el$53 = _$createElement("text"),
      _el$54 = _$createTextNode(`Error: `);
    _$insertNode(_el$52, _el$53);
    _$setProp(_el$52, "paddingLeft", 3);
    _$insertNode(_el$53, _el$54);
    _$insert(_el$53, () => errorMessage(props.error), null);
    _$effect(_$p => _$setProp(_el$53, "fg", theme.text.feedback.error.base, _$p));
    return _el$52;
  })();
}
function SessionPartView(props) {
  const message = createMemo(() => props.message(props.partRef.messageID));
  const part = createMemo(() => {
    const item = message();
    if (item?.type !== "assistant") return;
    return resolvePart(item, props.partRef.partID);
  });
  return _$createComponent(Show, {
    get when() {
      return part();
    },
    children: item => _$createComponent(Switch, {
      get children() {
        return [_$createComponent(Match, {
          get when() {
            return item().type === "text";
          },
          get children() {
            return _$createComponent(TextPart, {
              get part() {
                return item();
              },
              get message() {
                return message();
              },
              last: false
            });
          }
        }), _$createComponent(Match, {
          get when() {
            return item().type === "reasoning";
          },
          get children() {
            return _$createComponent(ReasoningPart, {
              get part() {
                return item();
              },
              get message() {
                return message();
              },
              last: false
            });
          }
        }), _$createComponent(Match, {
          get when() {
            return item().type === "tool";
          },
          get children() {
            return _$createComponent(ToolPart, {
              get part() {
                return item();
              },
              get images() {
                return props.images;
              }
            });
          }
        })];
      }
    })
  });
}
function AssistantFooter(props) {
  const ctx = use();
  const config = useConfig();
  const data = useData();
  const local = useLocal();
  const theme = useTheme();
  const model = createMemo(() => ctx.models().find(model => model.providerID === props.message.model.providerID && model.id === props.message.model.id)?.name ?? `${props.message.model.providerID}/${props.message.model.id}`);
  const messages = createMemo(() => data.session.message.list(ctx.sessionID));
  const turn = () => ({
    index: ctx.messageIndex(props.message.id),
    legacy: ctx.legacyTurns()
  });
  const duration = createMemo(() => SessionTurn.duration(messages(), props.message, turn()));
  const tokensPerSecond = createMemo(() => SessionTurn.tokensPerSecond(messages(), props.message, turn()));
  const timeToFirstToken = createMemo(() => SessionTurn.timeToFirstToken(messages(), props.message, turn()));
  const interrupted = createMemo(() => props.message.error?.message === "Step interrupted");
  const freeLimit = createMemo(() => props.message.error?.type === "provider.free-limit");
  const limitNotice = useLimitNotice(() => props.message);
  return [_$createComponent(Show, {
    get when() {
      return _$memo(() => !!(props.message.error && !interrupted()))() && !props.message.retry;
    },
    get children() {
      return _$createComponent(Switch, {
        get fallback() {
          return (() => {
            var _el$64 = _$createElement("box"),
              _el$65 = _$createElement("text"),
              _el$66 = _$createTextNode(`Error: `);
            _$insertNode(_el$64, _el$65);
            _$setProp(_el$64, "paddingLeft", 3);
            _$insertNode(_el$65, _el$66);
            _$insert(_el$65, () => errorMessage(props.message.error), null);
            _$effect(_$p => _$setProp(_el$65, "fg", theme.text.feedback.error.base, _$p));
            return _el$64;
          })();
        },
        get children() {
          return [_$createComponent(Match, {
            get when() {
              return freeLimit();
            },
            get children() {
              return _$createComponent(FreeLimitNotice, {
                get message() {
                  return props.message;
                }
              });
            }
          }), _$createComponent(Match, {
            get when() {
              return limitNotice();
            },
            children: notice => _$createComponent(UsageLimitNotice, {
              get notice() {
                return notice();
              }
            })
          })];
        }
      });
    }
  }), _$createComponent(AssistantRetry, {
    get retry() {
      return props.message.retry;
    }
  }), (() => {
    var _el$55 = _$createElement("box"),
      _el$56 = _$createElement("text"),
      _el$57 = _$createElement("span");
    _$insertNode(_el$55, _el$56);
    _$setProp(_el$55, "paddingLeft", 3);
    _$insertNode(_el$56, _el$57);
    _$insert(_el$57, () => Locale.titlecase(props.message.agent));
    _$insert(_el$56, _$createComponent(Show, {
      get when() {
        return ctx.terminal.width >= 28;
      },
      get children() {
        var _el$58 = _$createElement("span"),
          _el$59 = _$createTextNode(` · `);
        _$insertNode(_el$58, _el$59);
        _$insert(_el$58, model, null);
        _$effect(_$p => _$setProp(_el$58, "style", {
          fg: theme.text.muted
        }, _$p));
        return _el$58;
      }
    }), null);
    _$insert(_el$56, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!duration())() && (ctx.terminal.width < 28 || ctx.terminal.width >= 36);
      },
      get children() {
        var _el$60 = _$createElement("span"),
          _el$61 = _$createTextNode(` · `);
        _$insertNode(_el$60, _el$61);
        _$insert(_el$60, () => Locale.duration(duration()), null);
        _$effect(_$p => _$setProp(_el$60, "style", {
          fg: theme.text.muted
        }, _$p));
        return _el$60;
      }
    }), null);
    _$insert(_el$56, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!config.data.session.tps)() && tokensPerSecond();
      },
      children: value => (() => {
        var _el$67 = _$createElement("span"),
          _el$68 = _$createTextNode(` · `),
          _el$69 = _$createTextNode(` tok/s`);
        _$insertNode(_el$67, _el$68);
        _$insertNode(_el$67, _el$69);
        _$insert(_el$67, () => value().toFixed(1), _el$69);
        _$effect(_$p => _$setProp(_el$67, "style", {
          fg: theme.text.muted
        }, _$p));
        return _el$67;
      })()
    }), null);
    _$insert(_el$56, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!(config.data.session.tps && ctx.terminal.width >= 36))() && timeToFirstToken();
      },
      children: value => (() => {
        var _el$70 = _$createElement("span"),
          _el$71 = _$createTextNode(` · `),
          _el$72 = _$createTextNode(` ttft`);
        _$insertNode(_el$70, _el$71);
        _$insertNode(_el$70, _el$72);
        _$insert(_el$70, () => Locale.duration(value()), _el$72);
        _$effect(_$p => _$setProp(_el$70, "style", {
          fg: theme.text.muted
        }, _$p));
        return _el$70;
      })()
    }), null);
    _$insert(_el$56, _$createComponent(Show, {
      get when() {
        return interrupted();
      },
      get children() {
        var _el$62 = _$createElement("span");
        _$insertNode(_el$62, _$createTextNode(` · interrupted`));
        _$effect(_$p => _$setProp(_el$62, "style", {
          fg: theme.text.muted
        }, _$p));
        return _el$62;
      }
    }), null);
    _$effect(_p$ => {
      var _v$18 = props.message.retry || props.message.error && !interrupted() ? 1 : 0,
        _v$19 = {
          fg: props.message.error ? theme.text.muted : local.agent.color(props.message.agent)
        };
      _v$18 !== _p$.e && (_p$.e = _$setProp(_el$55, "marginTop", _v$18, _p$.e));
      _v$19 !== _p$.t && (_p$.t = _$setProp(_el$57, "style", _v$19, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$55;
  })()];
}
function SessionSwitchMessageV2(props) {
  const ctx = use();
  const theme = useTheme();
  if (props.message.type === "location-switched") return (() => {
    var _el$73 = _$createElement("box"),
      _el$74 = _$createElement("text"),
      _el$75 = _$createElement("span"),
      _el$77 = _$createElement("span");
    _$insertNode(_el$73, _el$74);
    _$setProp(_el$73, "paddingLeft", 3);
    _$insertNode(_el$74, _el$75);
    _$insertNode(_el$74, _el$77);
    _$insertNode(_el$75, _$createTextNode(`↳ Moved to `));
    _$insert(_el$77, () => props.message.location.directory);
    _$effect(_p$ => {
      var _v$20 = {
          fg: theme.text.muted
        },
        _v$21 = {
          fg: theme.text.feedback.info.base
        };
      _v$20 !== _p$.e && (_p$.e = _$setProp(_el$75, "style", _v$20, _p$.e));
      _v$21 !== _p$.t && (_p$.t = _$setProp(_el$77, "style", _v$21, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$73;
  })();
  const text = () => {
    if (props.message.type === "agent-switched") {
      const agent = Locale.titlecase(props.message.agent);
      if (props.message.previous && props.message.previous !== props.message.agent) return `Switched agent from ${Locale.titlecase(props.message.previous)} to ${agent}`;
      return `Switched agent to ${agent}`;
    }
    if (props.message.type === "model-switched") return switchLabel(props.message.model, ctx.models(), props.message.previous);
    return "";
  };
  return (() => {
    var _el$78 = _$createElement("box"),
      _el$79 = _$createElement("text");
    _$insertNode(_el$78, _el$79);
    _$setProp(_el$78, "paddingLeft", 3);
    _$insert(_el$79, text);
    _$effect(_$p => _$setProp(_el$79, "fg", theme.text.muted, _$p));
    return _el$78;
  })();
}
function SessionNoticeMessageV2(props) {
  const ctx = use();
  const theme = useTheme();
  const renderer = useRenderer();
  const {
    navigate
  } = useRoute();
  const [hover, setHover] = createSignal(false);
  const metadata = () => props.message.type === "synthetic" ? props.message.metadata : undefined;
  const source = () => stringValue(metadata()?.source);
  const completion = () => source() === "subagent" || source() === "shell";
  const childID = () => source() === "subagent" ? stringValue(metadata()?.childID) : undefined;
  const state = () => stringValue(metadata()?.state);
  const actor = () => source() === "shell" ? "Shell" : Locale.titlecase(stringValue(metadata()?.agent) ?? "Subagent");
  const text = () => {
    if (props.message.type === "system") return props.message.description ?? "Instructions updated";
    if (props.message.type === "synthetic") return props.message.description ?? "";
    return "";
  };
  const description = () => source() === "shell" ? text().replace(/\s+/g, " ").trim() : text();
  const status = () => {
    if (state() === "completed") return "finished";
    if (state() === "error") return "failed";
    return state() ?? "finished";
  };
  const heading = () => `${state() === "completed" ? "↳" : "!"} ${actor()} ${status()}`;
  const suffix = () => Locale.truncateWidth(` · ${description()}`, Math.max(0, ctx.width - 3 - stringWidth(heading())));
  const color = () => {
    if (state() === "error") return theme.text.feedback.error.base;
    if (state() === "cancelled") return theme.text.feedback.warning.base;
    if (hover() && childID()) return theme.text.base;
    return theme.text.feedback.info.base;
  };
  return _$createComponent(Show, {
    get when() {
      return completion();
    },
    get fallback() {
      return _$createComponent(InlineToolRow, {
        get icon() {
          return source() === "goal" ? "◎" : "◈";
        },
        get color() {
          return theme.text.muted;
        },
        pending: "Notice",
        complete: true,
        get children() {
          return text();
        }
      });
    },
    get children() {
      var _el$80 = _$createElement("box"),
        _el$81 = _$createElement("text"),
        _el$82 = _$createElement("span"),
        _el$83 = _$createElement("span");
      _$insertNode(_el$80, _el$81);
      _$setProp(_el$80, "marginLeft", 3);
      _$setProp(_el$80, "onMouseOver", () => childID() && setHover(true));
      _$setProp(_el$80, "onMouseOut", () => setHover(false));
      _$setProp(_el$80, "onMouseUp", () => {
        if (renderer.getSelection()?.getSelectedText()) return;
        const id = childID();
        if (id) navigate({
          type: "session",
          sessionID: id
        });
      });
      _$insertNode(_el$81, _el$82);
      _$insertNode(_el$81, _el$83);
      _$setProp(_el$81, "wrapMode", "none");
      _$insert(_el$82, heading);
      _$insert(_el$83, suffix);
      _$effect(_p$ => {
        var _v$22 = {
            fg: color()
          },
          _v$23 = {
            fg: theme.text.muted
          };
        _v$22 !== _p$.e && (_p$.e = _$setProp(_el$82, "style", _v$22, _p$.e));
        _v$23 !== _p$.t && (_p$.t = _$setProp(_el$83, "style", _v$23, _p$.t));
        return _p$;
      }, {
        e: undefined,
        t: undefined
      });
      return _el$80;
    }
  });
}
function SessionSkillMessage(props) {
  const theme = useTheme();
  return _$createComponent(InlineToolRow, {
    icon: "\u2192",
    get color() {
      return theme.text.muted;
    },
    pending: "Skill",
    complete: true,
    get children() {
      return ["Skill ", _$memo(() => props.message.name)];
    }
  });
}
function CompactionMessage(props) {
  const ctx = use();
  const theme = useTheme();
  const {
    currentSyntax: syntax
  } = useThemes();
  const plugins = usePlugin();
  const status = () => props.message.status;
  const cancelled = () => props.message.status === "failed" && props.message.error.type === "aborted";
  const text = () => props.message.status === "failed" ? cancelled() ? "" : props.message.error.message : props.message.summary;
  const content = createMemo(() => text().trim());
  const color = () => status() === "failed" && !cancelled() ? theme.text.feedback.error.base : theme.text.muted;
  // Usage of the compaction request itself; the resulting context size only shows on the next assistant step.
  const usage = () => {
    if (props.message.status === "running" || !props.message.tokens) return;
    const tokens = props.message.tokens;
    const input = tokens.input + tokens.cache.read + tokens.cache.write;
    const output = tokens.output + tokens.reasoning;
    if (input + output <= 0) return;
    return `${Locale.number(input)} in · ${Locale.number(output)} out`;
  };
  return (() => {
    var _el$84 = _$createElement("box"),
      _el$85 = _$createElement("box"),
      _el$86 = _$createElement("box"),
      _el$87 = _$createElement("box"),
      _el$91 = _$createElement("text"),
      _el$96 = _$createElement("box");
    _$insertNode(_el$84, _el$85);
    _$insertNode(_el$85, _el$86);
    _$insertNode(_el$85, _el$87);
    _$insertNode(_el$85, _el$96);
    _$setProp(_el$85, "flexDirection", "row");
    _$setProp(_el$85, "alignItems", "center");
    _$setProp(_el$86, "border", ["top"]);
    _$setProp(_el$86, "flexGrow", 1);
    _$insertNode(_el$87, _el$91);
    _$setProp(_el$87, "flexDirection", "row");
    _$setProp(_el$87, "gap", 1);
    _$setProp(_el$87, "paddingLeft", 1);
    _$setProp(_el$87, "paddingRight", 1);
    _$insert(_el$87, _$createComponent(Switch, {
      get children() {
        return [_$createComponent(Match, {
          get when() {
            return status() === "running";
          },
          get children() {
            return _$createComponent(Show, {
              get when() {
                return ctx.config.animations ?? true;
              },
              get fallback() {
                return (() => {
                  var _el$99 = _$createElement("text");
                  _$insertNode(_el$99, _$createTextNode(`⋯`));
                  _$effect(_$p => _$setProp(_el$99, "fg", color(), _$p));
                  return _el$99;
                })();
              },
              get children() {
                var _el$88 = _$createElement("spinner");
                _$setProp(_el$88, "frames", SPINNER_FRAMES);
                _$setProp(_el$88, "interval", 80);
                _$effect(_$p => _$setProp(_el$88, "color", color(), _$p));
                return _el$88;
              }
            });
          }
        }), _$createComponent(Match, {
          get when() {
            return _$memo(() => status() === "failed")() && !cancelled();
          },
          get children() {
            var _el$89 = _$createElement("text");
            _$insertNode(_el$89, _$createTextNode(`✗`));
            _$effect(_$p => _$setProp(_el$89, "fg", color(), _$p));
            return _el$89;
          }
        })];
      }
    }), _el$91);
    _$insert(_el$91, () => props.message.status === "completed" && props.message.native?.messages ? "Provider compaction" : "Compaction");
    _$insert(_el$87, _$createComponent(Show, {
      get when() {
        return cancelled();
      },
      get children() {
        var _el$92 = _$createElement("text");
        _$insertNode(_el$92, _$createTextNode(`· cancelled`));
        _$effect(_$p => _$setProp(_el$92, "fg", color(), _$p));
        return _el$92;
      }
    }), null);
    _$insert(_el$87, _$createComponent(Show, {
      get when() {
        return usage();
      },
      get children() {
        var _el$94 = _$createElement("text"),
          _el$95 = _$createTextNode(`· `);
        _$insertNode(_el$94, _el$95);
        _$insert(_el$94, usage, null);
        _$effect(_$p => _$setProp(_el$94, "fg", color(), _$p));
        return _el$94;
      }
    }), null);
    _$setProp(_el$96, "border", ["top"]);
    _$setProp(_el$96, "flexGrow", 1);
    _$insert(_el$84, _$createComponent(Show, {
      get when() {
        return content();
      },
      get children() {
        var _el$97 = _$createElement("box"),
          _el$98 = _$createElement("markdown");
        _$insertNode(_el$97, _el$98);
        _$setProp(_el$97, "paddingTop", 1);
        _$setProp(_el$97, "paddingLeft", 3);
        var _ref$ = useSessionLinks();
        typeof _ref$ === "function" && _$use(_ref$, _el$98);
        _$setProp(_el$98, "streaming", true);
        _$setProp(_el$98, "internalBlockMode", "top-level");
        _$setProp(_el$98, "tableOptions", {
          style: "grid",
          cellPaddingX: 1
        });
        _$effect(_p$ => {
          var _v$24 = syntax(),
            _v$25 = plugins.markdown(),
            _v$26 = content(),
            _v$27 = ctx.markdownMode() === "rendered",
            _v$28 = theme.markdown.text,
            _v$29 = theme.background.base;
          _v$24 !== _p$.e && (_p$.e = _$setProp(_el$98, "syntaxStyle", _v$24, _p$.e));
          _v$25 !== _p$.t && (_p$.t = _$setProp(_el$98, "renderNode", _v$25, _p$.t));
          _v$26 !== _p$.a && (_p$.a = _$setProp(_el$98, "content", _v$26, _p$.a));
          _v$27 !== _p$.o && (_p$.o = _$setProp(_el$98, "conceal", _v$27, _p$.o));
          _v$28 !== _p$.i && (_p$.i = _$setProp(_el$98, "fg", _v$28, _p$.i));
          _v$29 !== _p$.n && (_p$.n = _$setProp(_el$98, "bg", _v$29, _p$.n));
          return _p$;
        }, {
          e: undefined,
          t: undefined,
          a: undefined,
          o: undefined,
          i: undefined,
          n: undefined
        });
        return _el$97;
      }
    }), null);
    _$effect(_p$ => {
      var _v$30 = color(),
        _v$31 = color(),
        _v$32 = color();
      _v$30 !== _p$.e && (_p$.e = _$setProp(_el$86, "borderColor", _v$30, _p$.e));
      _v$31 !== _p$.t && (_p$.t = _$setProp(_el$91, "fg", _v$31, _p$.t));
      _v$32 !== _p$.a && (_p$.a = _$setProp(_el$96, "borderColor", _v$32, _p$.a));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined
    });
    return _el$84;
  })();
}
function CompactionQueued() {
  const theme = useTheme();
  return (() => {
    var _el$101 = _$createElement("box"),
      _el$102 = _$createElement("box"),
      _el$103 = _$createElement("box"),
      _el$104 = _$createElement("text"),
      _el$106 = _$createElement("text"),
      _el$108 = _$createElement("box");
    _$insertNode(_el$101, _el$102);
    _$insertNode(_el$101, _el$103);
    _$insertNode(_el$101, _el$108);
    _$setProp(_el$101, "flexDirection", "row");
    _$setProp(_el$101, "alignItems", "center");
    _$setProp(_el$102, "border", ["top"]);
    _$setProp(_el$102, "flexGrow", 1);
    _$insertNode(_el$103, _el$104);
    _$insertNode(_el$103, _el$106);
    _$setProp(_el$103, "flexDirection", "row");
    _$setProp(_el$103, "gap", 1);
    _$setProp(_el$103, "paddingLeft", 1);
    _$setProp(_el$103, "paddingRight", 1);
    _$insertNode(_el$104, _$createTextNode(`◇`));
    _$insertNode(_el$106, _$createTextNode(`Compaction queued`));
    _$setProp(_el$108, "border", ["top"]);
    _$setProp(_el$108, "flexGrow", 1);
    _$effect(_p$ => {
      var _v$33 = theme.border.base,
        _v$34 = theme.text.muted,
        _v$35 = theme.text.muted,
        _v$36 = theme.border.base;
      _v$33 !== _p$.e && (_p$.e = _$setProp(_el$102, "borderColor", _v$33, _p$.e));
      _v$34 !== _p$.t && (_p$.t = _$setProp(_el$104, "fg", _v$34, _p$.t));
      _v$35 !== _p$.a && (_p$.a = _$setProp(_el$106, "fg", _v$35, _p$.a));
      _v$36 !== _p$.o && (_p$.o = _$setProp(_el$108, "borderColor", _v$36, _p$.o));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined
    });
    return _el$101;
  })();
}
function RevertMessage(props) {
  const ctx = use();
  const theme = useTheme();
  const route = useRouteData("session");
  const client = useClient();
  const toast = useToast();
  const renderer = useRenderer();
  const [hover, setHover] = createSignal(false);
  const redoKey = Keymap.useShortcut("session.redo");
  return (() => {
    var _el$109 = _$createElement("box"),
      _el$110 = _$createElement("box"),
      _el$111 = _$createElement("text"),
      _el$112 = _$createTextNode(` message`),
      _el$113 = _$createTextNode(` reverted`),
      _el$115 = _$createElement("text"),
      _el$116 = _$createElement("span"),
      _el$117 = _$createTextNode(` or /redo to restore`);
    _$insertNode(_el$109, _el$110);
    _$setProp(_el$109, "onMouseOver", () => setHover(true));
    _$setProp(_el$109, "onMouseOut", () => setHover(false));
    _$setProp(_el$109, "onMouseUp", () => {
      if (renderer.getSelection()?.getSelectedText()) return;
      void (async () => {
        const error = await client.api.session.revert.clear({
          sessionID: route.sessionID
        }).then(() => undefined, error => error);
        if (error) toast.show({
          message: errorMessage(error),
          variant: "error",
          duration: 5000
        });
      })();
    });
    _$setProp(_el$109, "flexShrink", 0);
    _$setProp(_el$109, "marginTop", 1);
    _$setProp(_el$109, "border", ["left"]);
    _$insertNode(_el$110, _el$111);
    _$insertNode(_el$110, _el$115);
    _$setProp(_el$110, "paddingTop", 1);
    _$setProp(_el$110, "paddingBottom", 1);
    _$setProp(_el$110, "paddingLeft", 2);
    _$setProp(_el$110, "paddingRight", 2);
    _$insertNode(_el$111, _el$112);
    _$insertNode(_el$111, _el$113);
    _$insert(_el$111, () => props.count, _el$112);
    _$insert(_el$111, () => props.count === 1 ? "" : "s", _el$113);
    _$insert(_el$110, _$createComponent(Show, {
      get when() {
        return props.files.length > 0;
      },
      get children() {
        var _el$114 = _$createElement("box");
        _$setProp(_el$114, "paddingTop", 1);
        _$setProp(_el$114, "paddingBottom", 1);
        _$setProp(_el$114, "flexDirection", "column");
        _$insert(_el$114, _$createComponent(For, {
          get each() {
            return props.files;
          },
          children: file => (() => {
            var _el$118 = _$createElement("box"),
              _el$119 = _$createElement("text");
            _$insertNode(_el$118, _el$119);
            _$setProp(_el$118, "flexDirection", "row");
            _$setProp(_el$118, "gap", 1);
            _$setProp(_el$118, "flexShrink", 0);
            _$insert(_el$119, () => statusLabel(file.status));
            _$insert(_el$118, _$createComponent(FilePath, {
              get value() {
                return file.file;
              },
              get maxWidth() {
                return Math.max(2, ctx.width - 7 - (file.additions > 0 ? stringWidth(`+${file.additions}`) + 1 : 0) - (file.deletions > 0 ? stringWidth(`-${file.deletions}`) + 1 : 0));
              },
              get fg() {
                return theme.text.base;
              }
            }), null);
            _$insert(_el$118, _$createComponent(Show, {
              get when() {
                return file.additions > 0;
              },
              get children() {
                var _el$120 = _$createElement("text"),
                  _el$121 = _$createTextNode(`+`);
                _$insertNode(_el$120, _el$121);
                _$insert(_el$120, () => file.additions, null);
                _$effect(_$p => _$setProp(_el$120, "fg", theme.diff.text.added, _$p));
                return _el$120;
              }
            }), null);
            _$insert(_el$118, _$createComponent(Show, {
              get when() {
                return file.deletions > 0;
              },
              get children() {
                var _el$122 = _$createElement("text"),
                  _el$123 = _$createTextNode(`-`);
                _$insertNode(_el$122, _el$123);
                _$insert(_el$122, () => file.deletions, null);
                _$effect(_$p => _$setProp(_el$122, "fg", theme.diff.text.removed, _$p));
                return _el$122;
              }
            }), null);
            _$effect(_$p => _$setProp(_el$119, "fg", theme.text.muted, _$p));
            return _el$118;
          })()
        }));
        return _el$114;
      }
    }), _el$115);
    _$insertNode(_el$115, _el$116);
    _$insertNode(_el$115, _el$117);
    _$insert(_el$116, redoKey);
    _$effect(_p$ => {
      var _v$37 = SplitBorder.customBorderChars,
        _v$38 = theme.background.raised.base,
        _v$39 = hover() ? theme.decrease(theme.background.raised.base) : theme.background.raised.base,
        _v$40 = theme.text.muted,
        _v$41 = theme.text.muted,
        _v$42 = {
          fg: theme.text.base
        };
      _v$37 !== _p$.e && (_p$.e = _$setProp(_el$109, "customBorderChars", _v$37, _p$.e));
      _v$38 !== _p$.t && (_p$.t = _$setProp(_el$109, "borderColor", _v$38, _p$.t));
      _v$39 !== _p$.a && (_p$.a = _$setProp(_el$110, "backgroundColor", _v$39, _p$.a));
      _v$40 !== _p$.o && (_p$.o = _$setProp(_el$111, "fg", _v$40, _p$.o));
      _v$41 !== _p$.i && (_p$.i = _$setProp(_el$115, "fg", _v$41, _p$.i));
      _v$42 !== _p$.n && (_p$.n = _$setProp(_el$116, "style", _v$42, _p$.n));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined
    });
    return _el$109;
  })();
}
function ShellMessage(props) {
  const error = createMemo(() => {
    if (props.message.status === "killed") return "Command cancelled";
    if (props.message.status === "timeout") return "Command timed out";
    if (props.message.exit !== undefined && props.message.exit !== 0) return `Command exited with code ${props.message.exit}`;
  });
  return _$createComponent(ShellDisplay, {
    get shellID() {
      return props.message.shellID;
    },
    get command() {
      return props.message.command;
    },
    get status() {
      return props.message.status === "running" ? "running" : "completed";
    },
    get output() {
      return props.message.output?.output;
    },
    get error() {
      return error();
    }
  });
}
function UserMessage(props) {
  const ctx = use();
  const newDesigns = useNewDesigns();
  const data = useData();
  const local = useLocal();
  // Opted-in reads leave stored files as `media:` refs, a PromptAttachment variant the generated message type omits.
  const files = createMemo(() => deduplicateVisibleImages(props.message.files ?? []));
  const skills = createMemo(() => props.message.skills ?? []);
  const images = createMemo(() => files().flatMap(file => file.mime.startsWith("image/") ? [{
    uri: "uri" in file ? file.uri : `data:${file.mime};base64,${file.data}`
  }] : []));
  const themes = useThemes();
  const theme = useTheme();
  const mode = themes.mode;
  const [hover, setHover] = createSignal(false);
  const color = createMemo(() => local.agent.color(data.session.get(ctx.sessionID)?.agent ?? "build"));
  const delivery = createMemo(() => ctx.pendingDelivery(props.message.id));
  const dialog = useDialog();
  const renderer = useRenderer();
  const updatePendingSteer = async action => {
    if (await ctx.mutatePending(action, props.message.id)) dialog.clear();
  };
  return _$createComponent(Show, {
    get when() {
      return props.message.text.trim() || files().length || skills().length;
    },
    get children() {
      var _el$124 = _$createElement("box"),
        _el$125 = _$createElement("box"),
        _el$126 = _$createElement("text");
      _$insertNode(_el$124, _el$125);
      _$setProp(_el$124, "border", ["left"]);
      _$insert(_el$124, _$createComponent(SessionImages, {
        get images() {
          return images();
        },
        paddingLeft: 2
      }), _el$125);
      _$insertNode(_el$125, _el$126);
      _$setProp(_el$125, "onMouseOver", () => {
        setHover(true);
      });
      _$setProp(_el$125, "onMouseOut", () => {
        setHover(false);
      });
      _$setProp(_el$125, "onMouseUp", () => {
        if (renderer.getSelection()?.getSelectedText()) return;
        if (delivery() === "steer") {
          dialog.replace(() => _$createComponent(DialogSelect, {
            title: "Pending steer",
            get renderFilter() {
              return !newDesigns();
            },
            options: [{
              title: "Move to queue",
              value: "queue"
            }, {
              title: "Delete",
              value: "cancel"
            }],
            onSelect: option => {
              void updatePendingSteer(option.value);
            }
          }));
          return;
        }
        // The dialog outlives this row, whose props go stale when a resync drops the message.
        const messageID = props.message.id;
        dialog.replace(() => _$createComponent(DialogMessage, {
          messageID: messageID,
          get sessionID() {
            return ctx.sessionID;
          }
        }));
      });
      _$setProp(_el$125, "paddingTop", 1);
      _$setProp(_el$125, "paddingBottom", 1);
      _$setProp(_el$125, "paddingLeft", 2);
      _$setProp(_el$125, "paddingRight", 2);
      _$setProp(_el$125, "flexShrink", 0);
      _$insert(_el$126, () => props.message.text);
      _$insert(_el$125, _$createComponent(Show, {
        get when() {
          return skills().length;
        },
        get children() {
          var _el$127 = _$createElement("box");
          _$setProp(_el$127, "flexDirection", "row");
          _$setProp(_el$127, "paddingTop", 1);
          _$setProp(_el$127, "gap", 1);
          _$setProp(_el$127, "flexWrap", "wrap");
          _$insert(_el$127, _$createComponent(For, {
            get each() {
              return skills();
            },
            children: skill => (() => {
              var _el$129 = _$createElement("text"),
                _el$130 = _$createElement("span"),
                _el$132 = _$createElement("span");
              _$insertNode(_el$129, _el$130);
              _$insertNode(_el$129, _el$132);
              _$insertNode(_el$130, _$createTextNode(` skill `));
              _$insert(_el$132, () => ` ${skill.name} `);
              _$effect(_p$ => {
                var _v$48 = theme.text.base,
                  _v$49 = {
                    bg: theme.hue.accent[mode() === "light" ? 300 : 200],
                    fg: theme.background.raised.base,
                    bold: true
                  },
                  _v$50 = {
                    bg: theme.decrease(theme.background.raised.base),
                    fg: theme.text.muted
                  };
                _v$48 !== _p$.e && (_p$.e = _$setProp(_el$129, "fg", _v$48, _p$.e));
                _v$49 !== _p$.t && (_p$.t = _$setProp(_el$130, "style", _v$49, _p$.t));
                _v$50 !== _p$.a && (_p$.a = _$setProp(_el$132, "style", _v$50, _p$.a));
                return _p$;
              }, {
                e: undefined,
                t: undefined,
                a: undefined
              });
              return _el$129;
            })()
          }));
          return _el$127;
        }
      }), null);
      _$insert(_el$125, _$createComponent(Show, {
        get when() {
          return files().length;
        },
        get children() {
          var _el$128 = _$createElement("box");
          _$setProp(_el$128, "flexDirection", "row");
          _$setProp(_el$128, "paddingTop", 1);
          _$setProp(_el$128, "gap", 1);
          _$setProp(_el$128, "flexWrap", "wrap");
          _$insert(_el$128, _$createComponent(For, {
            get each() {
              return files();
            },
            children: file => {
              const label = file.mime === "application/x-directory" ? "dir" : "file";
              return (() => {
                var _el$133 = _$createElement("text"),
                  _el$134 = _$createElement("span"),
                  _el$135 = _$createElement("span"),
                  _el$136 = _$createTextNode(` `),
                  _el$137 = _$createTextNode(` `);
                _$insertNode(_el$133, _el$134);
                _$insertNode(_el$133, _el$135);
                _$insert(_el$134, ` ${label} `);
                _$insertNode(_el$135, _el$136);
                _$insertNode(_el$135, _el$137);
                _$insert(_el$135, () => file.name ?? (file.source.type === "uri" ? file.source.uri : "attachment"), _el$137);
                _$effect(_p$ => {
                  var _v$51 = theme.text.base,
                    _v$52 = {
                      bg: theme.hue.accent[mode() === "light" ? 300 : 200],
                      fg: theme.background.raised.base,
                      bold: true
                    },
                    _v$53 = {
                      bg: theme.decrease(theme.background.raised.base),
                      fg: theme.text.muted
                    };
                  _v$51 !== _p$.e && (_p$.e = _$setProp(_el$133, "fg", _v$51, _p$.e));
                  _v$52 !== _p$.t && (_p$.t = _$setProp(_el$134, "style", _v$52, _p$.t));
                  _v$53 !== _p$.a && (_p$.a = _$setProp(_el$135, "style", _v$53, _p$.a));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined,
                  a: undefined
                });
                return _el$133;
              })();
            }
          }));
          return _el$128;
        }
      }), null);
      _$effect(_p$ => {
        var _v$43 = delivery() ? theme.border.base : color(),
          _v$44 = SplitBorder.customBorderChars,
          _v$45 = theme.background.raised.base,
          _v$46 = hover() ? theme.decrease(theme.background.raised.base) : theme.background.raised.base,
          _v$47 = theme.text.base;
        _v$43 !== _p$.e && (_p$.e = _$setProp(_el$124, "borderColor", _v$43, _p$.e));
        _v$44 !== _p$.t && (_p$.t = _$setProp(_el$124, "customBorderChars", _v$44, _p$.t));
        _v$45 !== _p$.a && (_p$.a = _$setProp(_el$124, "backgroundColor", _v$45, _p$.a));
        _v$46 !== _p$.o && (_p$.o = _$setProp(_el$125, "backgroundColor", _v$46, _p$.o));
        _v$47 !== _p$.i && (_p$.i = _$setProp(_el$126, "fg", _v$47, _p$.i));
        return _p$;
      }, {
        e: undefined,
        t: undefined,
        a: undefined,
        o: undefined,
        i: undefined
      });
      return _el$124;
    }
  });
}
function QueuedPromptDock(props) {
  const theme = useTheme();
  const [hover, setHover] = createSignal(false);
  const next = createMemo(() => props.prompts[0]?.text.replaceAll("\n", " "));
  return (() => {
    var _el$138 = _$createElement("box"),
      _el$139 = _$createElement("box"),
      _el$140 = _$createElement("text"),
      _el$141 = _$createElement("span"),
      _el$142 = _$createTextNode(` queued`);
    _$insertNode(_el$138, _el$139);
    _$setProp(_el$138, "marginBottom", 1);
    _$setProp(_el$138, "border", ["left"]);
    _$setProp(_el$138, "onMouseOver", () => setHover(true));
    _$setProp(_el$138, "onMouseOut", () => setHover(false));
    _$insertNode(_el$139, _el$140);
    _$setProp(_el$139, "width", "100%");
    _$setProp(_el$139, "paddingTop", 1);
    _$setProp(_el$139, "paddingBottom", 1);
    _$setProp(_el$139, "paddingLeft", 2);
    _$setProp(_el$139, "paddingRight", 2);
    _$setProp(_el$139, "flexDirection", "row");
    _$insertNode(_el$140, _el$141);
    _$setProp(_el$140, "wrapMode", "none");
    _$setProp(_el$140, "truncate", true);
    _$setProp(_el$140, "flexGrow", 1);
    _$setProp(_el$140, "flexShrink", 1);
    _$setProp(_el$140, "minWidth", 0);
    _$insertNode(_el$141, _el$142);
    _$insert(_el$141, () => props.prompts.length, _el$142);
    _$insert(_el$140, _$createComponent(Show, {
      get when() {
        return next();
      },
      children: text => [" \xB7 ", _$memo(text)]
    }), null);
    _$effect(_p$ => {
      var _v$54 = theme.border.base,
        _v$55 = SplitBorder.customBorderChars,
        _v$56 = props.onOpen,
        _v$57 = hover() ? theme.decrease(theme.background.raised.base) : theme.background.raised.base,
        _v$58 = theme.text.muted,
        _v$59 = {
          fg: theme.text.base
        };
      _v$54 !== _p$.e && (_p$.e = _$setProp(_el$138, "borderColor", _v$54, _p$.e));
      _v$55 !== _p$.t && (_p$.t = _$setProp(_el$138, "customBorderChars", _v$55, _p$.t));
      _v$56 !== _p$.a && (_p$.a = _$setProp(_el$138, "onMouseUp", _v$56, _p$.a));
      _v$57 !== _p$.o && (_p$.o = _$setProp(_el$139, "backgroundColor", _v$57, _p$.o));
      _v$58 !== _p$.i && (_p$.i = _$setProp(_el$140, "fg", _v$58, _p$.i));
      _v$59 !== _p$.n && (_p$.n = _$setProp(_el$141, "style", _v$59, _p$.n));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined
    });
    return _el$138;
  })();
}
function freeLimitReset(delay, base) {
  if (delay === undefined || !Number.isFinite(delay) || delay < 0 || delay > 7 * 86_400_000 || !Number.isFinite(base)) return;
  const at = base + delay;
  if (Number.isNaN(new Date(at).getTime())) return;
  const now = Date.now();
  return new Date(at).toDateString() === new Date(now).toDateString() && at - now < 86_400_000 ? Locale.time(at) : Locale.datetime(at);
}
function FreeLimitNotice(props) {
  const theme = useTheme();
  const reset = createMemo(() => freeLimitReset(props.message.error?.retryAfterMs, props.message.time.completed ?? props.message.time.created));
  return (() => {
    var _el$143 = _$createElement("box"),
      _el$144 = _$createElement("text"),
      _el$145 = _$createTextNode(`opencode.ai's shared free pool is refusing requests`),
      _el$146 = _$createTextNode(`. This is not your local usage. Enable Free fallback in CatHorizon settings, or press Enter to retry.`),
      _el$147 = _$createElement("text"),
      _el$148 = _$createTextNode(`Switch model → `),
      _el$149 = _$createElement("span");
    _$insertNode(_el$143, _el$144);
    _$insertNode(_el$143, _el$147);
    _$setProp(_el$143, "paddingLeft", 3);
    _$setProp(_el$143, "flexDirection", "column");
    _$insertNode(_el$144, _el$145);
    _$insertNode(_el$144, _el$146);
    _$insert(_el$144, (() => {
      var _c$ = _$memo(() => !!reset());
      return () => _c$() ? ` until ${reset()}` : "";
    })(), _el$146);
    _$insertNode(_el$147, _el$148);
    _$insertNode(_el$147, _el$149);
    _$insertNode(_el$149, _$createTextNode(`/models`));
    _$effect(_p$ => {
      var _v$60 = theme.text.muted,
        _v$61 = theme.text.muted,
        _v$62 = {
          fg: theme.text.base
        };
      _v$60 !== _p$.e && (_p$.e = _$setProp(_el$144, "fg", _v$60, _p$.e));
      _v$61 !== _p$.t && (_p$.t = _$setProp(_el$147, "fg", _v$61, _p$.t));
      _v$62 !== _p$.a && (_p$.a = _$setProp(_el$149, "style", _v$62, _p$.a));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined
    });
    return _el$143;
  })();
}
function AssistantRetry(props) {
  const theme = useTheme();
  const [seconds, setSeconds] = createSignal(0);
  createEffect(() => {
    const at = props.retry?.at;
    if (at === undefined) return;
    const update = () => setSeconds(Math.max(0, Math.ceil((at - Date.now()) / 1_000)));
    if (update() === 0) return;
    const timer = setInterval(() => {
      if (update() === 0) clearInterval(timer);
    }, 1_000);
    onCleanup(() => clearInterval(timer));
  });
  return _$createComponent(Show, {
    get when() {
      return props.retry;
    },
    children: retry => (() => {
      var _el$151 = _$createElement("box"),
        _el$152 = _$createElement("text"),
        _el$153 = _$createTextNode(`⚠ `),
        _el$154 = _$createTextNode(` · attempt `),
        _el$155 = _$createTextNode(` · `);
      _$insertNode(_el$151, _el$152);
      _$setProp(_el$151, "paddingLeft", 3);
      _$insertNode(_el$152, _el$153);
      _$insertNode(_el$152, _el$154);
      _$insertNode(_el$152, _el$155);
      _$insert(_el$152, (() => {
        var _c$2 = _$memo(() => seconds() > 0);
        return () => _c$2() ? `Retrying in ${seconds()}s` : "Retry due";
      })(), _el$154);
      _$insert(_el$152, () => retry().attempt, _el$155);
      _$insert(_el$152, () => retry().error.message, null);
      _$effect(_$p => _$setProp(_el$152, "fg", theme.text.feedback.warning.base, _$p));
      return _el$151;
    })()
  });
}

// Pending messages moved to individual tool pending functions

function ToolPart(props) {
  const display = createMemo(() => toolDisplay(props.part.name));
  const toolprops = {
    get metadata() {
      return toolDisplayMetadata(props.part.state);
    },
    get input() {
      return typeof props.part.state.input === "string" ? {} : props.part.state.input;
    },
    get output() {
      if (props.part.state.status === "streaming") return undefined;
      return toolDisplayContent(props.part.state).flatMap(content => content.type === "text" ? [content.text] : [content.name ?? content.uri]).join("\n");
    },
    get tool() {
      return props.part.name;
    },
    get part() {
      return props.part;
    }
  };
  const content = _$createComponent(Switch, {
    get children() {
      return [_$createComponent(Match, {
        get when() {
          return display() === "shell";
        },
        get children() {
          return _$createComponent(Shell, toolprops);
        }
      }), _$createComponent(Match, {
        get when() {
          return display() === "glob";
        },
        get children() {
          return _$createComponent(Glob, toolprops);
        }
      }), _$createComponent(Match, {
        get when() {
          return display() === "read";
        },
        get children() {
          return _$createComponent(Read, toolprops);
        }
      }), _$createComponent(Match, {
        get when() {
          return display() === "grep";
        },
        get children() {
          return _$createComponent(Grep, toolprops);
        }
      }), _$createComponent(Match, {
        get when() {
          return display() === "webfetch";
        },
        get children() {
          return _$createComponent(WebFetch, toolprops);
        }
      }), _$createComponent(Match, {
        get when() {
          return display() === "websearch";
        },
        get children() {
          return _$createComponent(WebSearch, toolprops);
        }
      }), _$createComponent(Match, {
        get when() {
          return display() === "write";
        },
        get children() {
          return _$createComponent(Write, toolprops);
        }
      }), _$createComponent(Match, {
        get when() {
          return display() === "edit";
        },
        get children() {
          return _$createComponent(Edit, toolprops);
        }
      }), _$createComponent(Match, {
        get when() {
          return display() === "subagent";
        },
        get children() {
          return _$createComponent(Subagent, toolprops);
        }
      }), _$createComponent(Match, {
        get when() {
          return display() === "execute";
        },
        get children() {
          return _$createComponent(Execute, toolprops);
        }
      }), _$createComponent(Match, {
        get when() {
          return display() === "patch";
        },
        get children() {
          return _$createComponent(ApplyPatch, toolprops);
        }
      }), _$createComponent(Match, {
        get when() {
          return display() === "todowrite";
        },
        get children() {
          return _$createComponent(TodoWrite, toolprops);
        }
      }), _$createComponent(Match, {
        get when() {
          return display() === "question";
        },
        get children() {
          return _$createComponent(Question, toolprops);
        }
      }), _$createComponent(Match, {
        get when() {
          return display() === "skill";
        },
        get children() {
          return _$createComponent(Skill, toolprops);
        }
      }), _$createComponent(Match, {
        when: true,
        get children() {
          return _$createComponent(GenericTool, toolprops);
        }
      })];
    }
  });
  return [content, _$createComponent(Show, {
    get when() {
      return props.images !== false;
    },
    get children() {
      return _$createComponent(ToolImages, {
        get parts() {
          return [props.part];
        }
      });
    }
  })];
}
function ToolImages(props) {
  const images = createMemo(() => props.parts.flatMap(inlineToolImages));
  return _$createComponent(SessionImages, {
    get images() {
      return images();
    }
  });
}
function SessionImages(props) {
  const ctx = use();
  const dialog = useDialog();
  const images = createMemo(() => ctx.config.session?.image_preview ? props.images : []);
  const height = createMemo(() => Math.max(4, Math.min(8, Math.floor(ctx.terminal.height / 4))));
  const visible = createMemo(() => images().slice(0, 3));
  return _$createComponent(Show, {
    get when() {
      return visible().length > 0;
    },
    get children() {
      var _el$157 = _$createElement("box");
      _$setProp(_el$157, "flexDirection", "row");
      _$setProp(_el$157, "flexShrink", 0);
      _$setProp(_el$157, "paddingTop", 1);
      _$setProp(_el$157, "paddingRight", 2);
      _$setProp(_el$157, "paddingBottom", 1);
      _$setProp(_el$157, "gap", 1);
      _$insert(_el$157, _$createComponent(For, {
        get each() {
          return visible();
        },
        children: (image, index) => {
          const media = createMediaSource(() => image.uri);
          return (() => {
            var _el$162 = _$createElement("box");
            _$setProp(_el$162, "flexShrink", 1);
            _$setProp(_el$162, "alignItems", "center");
            _$setProp(_el$162, "justifyContent", "center");
            _$setProp(_el$162, "onMouseUp", event => {
              if (event.button !== 0) return;
              event.stopPropagation();
              dialog.replace(() => _$createComponent(DialogImagePreview, {
                get images() {
                  return images();
                },
                get initial() {
                  return index();
                }
              }));
            });
            _$insert(_el$162, _$createComponent(Show, {
              get when() {
                return !media.failed();
              },
              get fallback() {
                return (() => {
                  var _el$164 = _$createElement("text");
                  _$insertNode(_el$164, _$createTextNode(`No preview`));
                  return _el$164;
                })();
              },
              get children() {
                var _el$163 = _$createElement("image");
                _$setProp(_el$163, "fit", "cover");
                _$setProp(_el$163, "protocol", "auto");
                _$setProp(_el$163, "width", "100%");
                _$setProp(_el$163, "height", "100%");
                _$effect(_p$ => {
                  var _v$63 = media.source(),
                    _v$64 = media.onError;
                  _v$63 !== _p$.e && (_p$.e = _$setProp(_el$163, "source", _v$63, _p$.e));
                  _v$64 !== _p$.t && (_p$.t = _$setProp(_el$163, "onError", _v$64, _p$.t));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined
                });
                return _el$163;
              }
            }));
            _$effect(_p$ => {
              var _v$65 = height() * 2,
                _v$66 = height(),
                _v$67 = height() * 2;
              _v$65 !== _p$.e && (_p$.e = _$setProp(_el$162, "width", _v$65, _p$.e));
              _v$66 !== _p$.t && (_p$.t = _$setProp(_el$162, "height", _v$66, _p$.t));
              _v$67 !== _p$.a && (_p$.a = _$setProp(_el$162, "flexBasis", _v$67, _p$.a));
              return _p$;
            }, {
              e: undefined,
              t: undefined,
              a: undefined
            });
            return _el$162;
          })();
        }
      }), null);
      _$insert(_el$157, _$createComponent(Show, {
        get when() {
          return images().length > visible().length;
        },
        get children() {
          var _el$158 = _$createElement("box"),
            _el$159 = _$createElement("text"),
            _el$160 = _$createTextNode(`+`),
            _el$161 = _$createTextNode(` more`);
          _$insertNode(_el$158, _el$159);
          _$setProp(_el$158, "width", 8);
          _$setProp(_el$158, "flexShrink", 1);
          _$setProp(_el$158, "alignItems", "center");
          _$setProp(_el$158, "justifyContent", "center");
          _$insertNode(_el$159, _el$160);
          _$insertNode(_el$159, _el$161);
          _$setProp(_el$159, "wrapMode", "none");
          _$setProp(_el$159, "truncate", true);
          _$insert(_el$159, () => images().length - visible().length, _el$161);
          _$effect(_$p => _$setProp(_el$158, "height", height(), _$p));
          return _el$158;
        }
      }), null);
      _$effect(_$p => _$setProp(_el$157, "paddingLeft", props.paddingLeft ?? 3, _$p));
      return _el$157;
    }
  });
}
function inlineToolImages(part) {
  return toolDisplayContent(part.state).flatMap(content => content.type === "file" && content.mime.startsWith("image/") && (
  // An emptied `data:` URI is a payload the store dropped while previews were off.
  content.uri.startsWith("data:image/") && !content.uri.endsWith(",") || mediaHashFromUri(content.uri)) ? [{
    uri: content.uri
  }] : []);
}
function GenericTool(props) {
  const theme = useTheme();
  const output = createMemo(() => stripAnsi(props.output?.trim() ?? ""));
  const input = createMemo(() => Object.entries(props.input));
  const [expanded, setExpanded] = createSignal(false);
  const expandable = createMemo(() => input().length > 0 || output().length > 0);
  const loading = createMemo(() => props.part.state.status === "streaming" || props.part.state.status === "running");
  return [_$createComponent(InlineTool, {
    get icon() {
      return props.part.state.status === "error" ? "✗" : "✓";
    },
    get complete() {
      return props.part.state.status === "completed";
    },
    get pending() {
      return props.tool;
    },
    get spinner() {
      return loading();
    },
    get part() {
      return props.part;
    },
    get onClick() {
      return expandable() ? () => setExpanded(value => !value) : undefined;
    },
    get children() {
      return genericToolSummary(props.tool, props.input);
    }
  }), _$createComponent(Show, {
    get when() {
      return expanded();
    },
    get children() {
      var _el$166 = _$createElement("box");
      _$setProp(_el$166, "paddingLeft", 3 + INLINE_TOOL_ICON_WIDTH);
      _$insert(_el$166, _$createComponent(For, {
        get each() {
          return input();
        },
        children: ([key, value]) => (() => {
          var _el$167 = _$createElement("box"),
            _el$168 = _$createElement("text"),
            _el$169 = _$createTextNode(`: `),
            _el$171 = _$createElement("text");
          _$insertNode(_el$167, _el$168);
          _$insertNode(_el$167, _el$171);
          _$setProp(_el$167, "flexDirection", "row");
          _$insertNode(_el$168, _el$169);
          _$setProp(_el$168, "flexShrink", 0);
          _$insert(_el$168, key, _el$169);
          _$setProp(_el$171, "flexGrow", 1);
          _$setProp(_el$171, "wrapMode", "word");
          _$insert(_el$171, () => typeof value === "string" ? value : JSON.stringify(value, null, 2));
          _$effect(_p$ => {
            var _v$68 = theme.text.muted,
              _v$69 = theme.text.base;
            _v$68 !== _p$.e && (_p$.e = _$setProp(_el$168, "fg", _v$68, _p$.e));
            _v$69 !== _p$.t && (_p$.t = _$setProp(_el$171, "fg", _v$69, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$167;
        })()
      }), null);
      _$insert(_el$166, _$createComponent(Show, {
        get when() {
          return output();
        },
        children: value => (() => {
          var _el$172 = _$createElement("box"),
            _el$173 = _$createElement("text"),
            _el$174 = _$createTextNode(`output: `),
            _el$176 = _$createElement("text");
          _$insertNode(_el$172, _el$173);
          _$insertNode(_el$172, _el$176);
          _$setProp(_el$172, "flexDirection", "row");
          _$insertNode(_el$173, _el$174);
          _$setProp(_el$173, "flexShrink", 0);
          _$setProp(_el$176, "flexGrow", 1);
          _$setProp(_el$176, "wrapMode", "word");
          _$insert(_el$176, value);
          _$effect(_p$ => {
            var _v$70 = theme.text.muted,
              _v$71 = theme.text.base;
            _v$70 !== _p$.e && (_p$.e = _$setProp(_el$173, "fg", _v$70, _p$.e));
            _v$71 !== _p$.t && (_p$.t = _$setProp(_el$176, "fg", _v$71, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$172;
        })()
      }), null);
      return _el$166;
    }
  })];
}
export function genericToolSummary(tool, input) {
  const args = primitiveInputSummary(input).replace(/\s+/g, " ");
  return `${tool}${args ? ` ${args}` : ""}`;
}
function useToolPermission(part) {
  const ctx = use();
  const data = useData();
  const local = useLocal();
  return createMemo(() => {
    if (local.permission.mode === "autoaccept") return false;
    const request = data.session.permission.list(ctx.sessionID)?.[0];
    return request?.source?.type === "tool" && request.source.id === part()?.id;
  });
}
function InlineTool(props) {
  const theme = useTheme();
  const renderer = useRenderer();
  const [hover, setHover] = createSignal(false);
  const [errorExpanded, setErrorExpanded] = createSignal(false);
  const permission = useToolPermission(() => props.part);
  const error = createMemo(() => !props.running && props.part.state.status === "error" ? stripAnsi(props.part.state.error.message) : undefined);
  const denied = createMemo(() => error()?.includes("QuestionRejectedError") || error()?.includes("rejected permission") || error()?.includes("specified a rule") || error()?.includes("user dismissed"));
  const failed = createMemo(() => Boolean(error() && !denied()));
  const clickable = createMemo(() => Boolean(props.onClick || failed()));
  const fg = createMemo(() => {
    if (props.color) return props.color;
    if (permission()) return theme.text.feedback.warning.base;
    if (failed()) return theme.text.feedback.error.base;
    if (hover() && props.onClick) return theme.text.base;
    return theme.text.muted;
  });
  return _$createComponent(InlineToolRow, {
    get icon() {
      return props.icon;
    },
    get color() {
      return fg();
    },
    get errorColor() {
      return theme.text.feedback.error.base;
    },
    get failed() {
      return failed();
    },
    get denied() {
      return Boolean(denied());
    },
    get error() {
      return error();
    },
    get errorExpanded() {
      return errorExpanded();
    },
    get complete() {
      return props.complete;
    },
    get pending() {
      return props.pending;
    },
    get spinner() {
      return props.spinner;
    },
    get status() {
      return props.status;
    },
    onMouseOver: () => clickable() && setHover(true),
    onMouseOut: () => setHover(false),
    onMouseUp: () => {
      if (renderer.getSelection()?.getSelectedText()) return;
      if (failed()) {
        if (props.onErrorClick) return props.onErrorClick();
        setErrorExpanded(value => !value);
        return;
      }
      props.onClick?.();
    },
    get children() {
      return props.children;
    }
  });
}
function StatusBadge(props) {
  const theme = useTheme();
  const background = () => props.raised ? theme.background.raised.base : theme.background.base;
  return (() => {
    var _el$177 = _$createElement("text"),
      _el$178 = _$createTextNode(` `),
      _el$179 = _$createTextNode(` `);
    _$insertNode(_el$177, _el$178);
    _$insertNode(_el$177, _el$179);
    _$setProp(_el$177, "flexShrink", 0);
    _$insert(_el$177, () => props.children, _el$179);
    _$effect(_p$ => {
      var _v$72 = theme.decrease(background()),
        _v$73 = theme.text.muted;
      _v$72 !== _p$.e && (_p$.e = _$setProp(_el$177, "bg", _v$72, _p$.e));
      _v$73 !== _p$.t && (_p$.t = _$setProp(_el$177, "fg", _v$73, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$177;
  })();
}
function BlockTool(props) {
  const theme = useTheme();
  const background = () => theme.background.raised.base;
  const ctx = use();
  const renderer = useRenderer();
  const [hover, setHover] = createSignal(false);
  const error = createMemo(() => stripAnsi(props.error ?? (props.part?.state.status === "error" ? props.part.state.error.message : "")));
  const permission = useToolPermission(() => props.part);
  return (() => {
    var _el$180 = _$createElement("box");
    _$setProp(_el$180, "border", ["left"]);
    _$setProp(_el$180, "flexShrink", 0);
    _$setProp(_el$180, "paddingTop", 1);
    _$setProp(_el$180, "paddingBottom", 1);
    _$setProp(_el$180, "paddingLeft", 2);
    _$setProp(_el$180, "paddingRight", 2);
    _$setProp(_el$180, "gap", 1);
    _$setProp(_el$180, "onMouseOver", () => props.onClick && setHover(true));
    _$setProp(_el$180, "onMouseOut", () => setHover(false));
    _$setProp(_el$180, "onMouseUp", () => {
      if (renderer.getSelection()?.getSelectedText()) return;
      props.onClick?.();
    });
    _$insert(_el$180, _$createComponent(Show, {
      get when() {
        return props.path;
      },
      get fallback() {
        return _$createComponent(Show, {
          get when() {
            return props.title;
          },
          children: title => _$createComponent(Show, {
            get when() {
              return props.spinner;
            },
            get fallback() {
              return (() => {
                var _el$182 = _$createElement("text");
                _$insert(_el$182, title);
                _$effect(_$p => _$setProp(_el$182, "fg", permission() ? theme.text.feedback.warning.base : props.headerColor ?? theme.text.muted, _$p));
                return _el$182;
              })();
            },
            get children() {
              return _$createComponent(Spinner, {
                get color() {
                  return _$memo(() => !!permission())() ? theme.text.feedback.warning.base : theme.text.muted;
                },
                get children() {
                  return title().replace(/^# /, "");
                }
              });
            }
          })
        });
      },
      children: path => (() => {
        var _el$183 = _$createElement("box");
        _$setProp(_el$183, "flexDirection", "row");
        _$setProp(_el$183, "gap", 1);
        _$setProp(_el$183, "minWidth", 0);
        _$insert(_el$183, _$createComponent(Show, {
          get when() {
            return props.spinner;
          },
          get fallback() {
            return (() => {
              var _el$184 = _$createElement("text");
              _$setProp(_el$184, "flexShrink", 0);
              _$insert(_el$184, () => path().label);
              _$effect(_$p => _$setProp(_el$184, "fg", permission() ? theme.text.feedback.warning.base : props.headerColor ?? theme.text.muted, _$p));
              return _el$184;
            })();
          },
          get children() {
            return _$createComponent(Spinner, {
              get color() {
                return _$memo(() => !!permission())() ? theme.text.feedback.warning.base : theme.text.muted;
              },
              get children() {
                return path().label.replace(/^# /, "");
              }
            });
          }
        }), null);
        _$insert(_el$183, _$createComponent(FilePath, {
          get value() {
            return path().value;
          },
          get maxWidth() {
            return Math.max(2, ctx.width - 6 - stringWidth(path().label) - (props.spinner ? 2 : 0));
          },
          get fg() {
            return _$memo(() => !!permission())() ? theme.text.feedback.warning.base : props.headerColor ?? theme.text.muted;
          }
        }), null);
        return _el$183;
      })()
    }), null);
    _$insert(_el$180, () => props.children, null);
    _$insert(_el$180, _$createComponent(Show, {
      get when() {
        return error();
      },
      get children() {
        var _el$181 = _$createElement("text");
        _$insert(_el$181, error);
        _$effect(_$p => _$setProp(_el$181, "fg", props.errorColor ?? theme.text.feedback.error.base, _$p));
        return _el$181;
      }
    }), null);
    _$effect(_p$ => {
      var _v$74 = hover() ? theme.decrease(background()) : background(),
        _v$75 = SplitBorder.customBorderChars,
        _v$76 = theme.background.base;
      _v$74 !== _p$.e && (_p$.e = _$setProp(_el$180, "backgroundColor", _v$74, _p$.e));
      _v$75 !== _p$.t && (_p$.t = _$setProp(_el$180, "customBorderChars", _v$75, _p$.t));
      _v$76 !== _p$.a && (_p$.a = _$setProp(_el$180, "borderColor", _v$76, _p$.a));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined
    });
    return _el$180;
  })();
}
const SHELL_DISPLAY_LIMIT = 1024 * 1024;
function Shell(props) {
  const stopped = createMemo(() => stoppedShell(props.part, props.metadata));
  return _$createComponent(ShellDisplay, {
    get part() {
      return props.part;
    },
    get shellID() {
      return stringValue(props.metadata.shellID);
    },
    get command() {
      return stringValue(props.input.command);
    },
    get workdir() {
      return stringValue(props.input.workdir);
    },
    get status() {
      return props.part.state.status;
    },
    get background() {
      return _$memo(() => props.part.state.status === "completed")() && props.metadata.status === "running";
    },
    get output() {
      return stopped()?.output ?? (stringValue(props.metadata.shellID) ? undefined : props.output);
    },
    get error() {
      return stopped()?.notice;
    }
  });
}

// A call the user stopped fails with its output followed by a notice, which its metadata names. Its output shows like
// a finished call's and only the notice as the error. A plugin that rewrote the error gets it shown as is.
function stoppedShell(part, metadata) {
  if (part.state.status !== "error" || metadata.interrupted !== true) return;
  const notice = stringValue(metadata.notice);
  const message = part.state.error.message;
  if (!notice || !message.endsWith(notice)) return;
  return {
    output: message.slice(0, -notice.length).replace(/\n+$/, ""),
    notice
  };
}
function ShellDisplay(props) {
  const theme = useTheme();
  const ctx = use();
  const client = useClient();
  const data = useData();
  const pathFormatter = usePathFormatter();
  // A Session can move while its shell is still running in the original Location.
  const location = data.shell.get(props.shellID ?? "")?.location ?? data.session.get(ctx.sessionID)?.location;
  const permission = useToolPermission(() => props.part);
  const color = createMemo(() => permission() ? theme.text.feedback.warning.base : theme.text.base);
  const backgroundRunning = createMemo(() => {
    const id = props.shellID;
    return Boolean(id && data.shell.get(id));
  });
  const isRunning = createMemo(() => props.status === "running" || backgroundRunning());
  const workdir = createMemo(() => pathFormatter.format(props.workdir));
  const [expanded, setExpanded] = createSignal(false);
  const [backgroundOutput, setBackgroundOutput] = createSignal("");
  const [outputTruncated, setOutputTruncated] = createSignal(false);
  let loading = false;
  let drainRequested = false;
  let cursor = 0;
  let wasRunning = false;
  const loadBackgroundOutput = async (drain = false) => {
    if (props.status === "completed" && props.output !== undefined) return;
    const id = props.shellID;
    if (!id) return;
    if (loading) {
      if (drain) drainRequested = true;
      return;
    }
    loading = true;
    do {
      const response = await client.api.shell.output({
        id,
        cursor,
        limit: SHELL_DISPLAY_LIMIT,
        location: location ? {
          directory: location.directory
        } : undefined
      }).catch(() => undefined);
      if (!response) break;
      if (response.data.output) setBackgroundOutput(output => {
        const next = stripAnsi(output + response.data.output);
        if (next.length <= SHELL_DISPLAY_LIMIT) return next;
        setOutputTruncated(true);
        return next.slice(-SHELL_DISPLAY_LIMIT);
      });
      if (response.data.cursor <= cursor) break;
      cursor = response.data.cursor;
      if (!drain || cursor >= response.data.size) break;
      const tail = Math.max(cursor, response.data.size - SHELL_DISPLAY_LIMIT);
      if (tail > cursor) {
        cursor = tail;
        setOutputTruncated(true);
      }
    } while (true);
    loading = false;
    if (drainRequested) {
      drainRequested = false;
      void loadBackgroundOutput(true);
    }
  };
  createEffect(() => {
    const running = backgroundRunning();
    if (!running) {
      if (wasRunning) void loadBackgroundOutput(true);
      wasRunning = false;
      return;
    }
    wasRunning = true;
    if (props.background && !expanded()) return;
    void loadBackgroundOutput();
    const interval = setInterval(() => void loadBackgroundOutput(), 1_000);
    onCleanup(() => clearInterval(interval));
  });
  const output = createMemo(() => {
    if (props.status === "streaming") return "";
    if (props.shellID) {
      if (props.background && !expanded()) return "";
      if (props.status === "completed" && props.output !== undefined) return stripAnsi(props.output.trim());
      const text = stripAnsi((backgroundOutput() || props.output || "").trim());
      return outputTruncated() ? `[earlier output omitted]\n${text}` : text;
    }
    return stripAnsi(props.output?.trim() ?? "");
  });
  const maxLines = 10;
  const maxChars = createMemo(() => maxLines * Math.max(20, ctx.width - 8 - (isRunning() ? 2 : 0)));
  const prefix = createMemo(() => workdir() && workdir() !== "." ? `cd ${workdir()} && ` : "");
  const input = createMemo(() => props.command ? `${isRunning() ? "" : "$ "}${prefix()}${props.command}` : "");
  const collapsed = createMemo(() => collapseShellOutput(input(), output(), maxLines, maxChars()));
  const limitedInput = createMemo(() => expanded() ? input() : collapsed().input);
  const limitedOutput = createMemo(() => expanded() ? output() : collapsed().output);
  const expandable = createMemo(() => Boolean(props.shellID) || collapsed().overflow);
  const toggle = () => {
    const next = !expanded();
    setExpanded(next);
    if (next) void loadBackgroundOutput(!backgroundRunning());
  };
  return _$createComponent(BlockTool, {
    get part() {
      return props.part;
    },
    get error() {
      return props.error;
    },
    get onClick() {
      return expandable() ? toggle : undefined;
    },
    get children() {
      var _el$185 = _$createElement("box");
      _$setProp(_el$185, "gap", 1);
      _$insert(_el$185, _$createComponent(Show, {
        get when() {
          return props.command;
        },
        get fallback() {
          return _$memo(() => !!(isRunning() || props.status === "streaming"))() ? _$createComponent(Spinner, {
            get color() {
              return color();
            },
            children: "Writing command\u2026"
          }) : (() => {
            var _el$189 = _$createElement("text");
            _$insertNode(_el$189, _$createTextNode(`Writing command…`));
            _$effect(_$p => _$setProp(_el$189, "fg", theme.text.muted, _$p));
            return _el$189;
          })();
        },
        get children() {
          return [_$createComponent(Show, {
            get when() {
              return isRunning();
            },
            get fallback() {
              return (() => {
                var _el$191 = _$createElement("text");
                _$insert(_el$191, limitedInput);
                _$effect(_p$ => {
                  var _v$80 = theme.text.base,
                    _v$81 = expanded() ? "word" : "char",
                    _v$82 = expanded() ? undefined : 2;
                  _v$80 !== _p$.e && (_p$.e = _$setProp(_el$191, "fg", _v$80, _p$.e));
                  _v$81 !== _p$.t && (_p$.t = _$setProp(_el$191, "wrapMode", _v$81, _p$.t));
                  _v$82 !== _p$.a && (_p$.a = _$setProp(_el$191, "maxHeight", _v$82, _p$.a));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined,
                  a: undefined
                });
                return _el$191;
              })();
            },
            get children() {
              var _el$186 = _$createElement("box"),
                _el$187 = _$createElement("text");
              _$insertNode(_el$186, _el$187);
              _$setProp(_el$186, "flexDirection", "row");
              _$setProp(_el$186, "gap", 1);
              _$insert(_el$186, _$createComponent(Spinner, {
                get color() {
                  return color();
                }
              }), _el$187);
              _$setProp(_el$187, "flexGrow", 1);
              _$setProp(_el$187, "minWidth", 0);
              _$insert(_el$187, limitedInput);
              _$effect(_p$ => {
                var _v$77 = color(),
                  _v$78 = expanded() ? "word" : "char",
                  _v$79 = expanded() ? undefined : 2;
                _v$77 !== _p$.e && (_p$.e = _$setProp(_el$187, "fg", _v$77, _p$.e));
                _v$78 !== _p$.t && (_p$.t = _$setProp(_el$187, "wrapMode", _v$78, _p$.t));
                _v$79 !== _p$.a && (_p$.a = _$setProp(_el$187, "maxHeight", _v$79, _p$.a));
                return _p$;
              }, {
                e: undefined,
                t: undefined,
                a: undefined
              });
              return _el$186;
            }
          }), _$createComponent(Show, {
            get when() {
              return limitedOutput();
            },
            get children() {
              var _el$188 = _$createElement("text");
              _$insert(_el$188, limitedOutput);
              _$effect(_$p => _$setProp(_el$188, "fg", theme.text.muted, _$p));
              return _el$188;
            }
          })];
        }
      }), null);
      _$insert(_el$185, _$createComponent(Show, {
        get when() {
          return props.background;
        },
        get children() {
          return _$createComponent(StatusBadge, {
            raised: true,
            children: "Background"
          });
        }
      }), null);
      return _el$185;
    }
  });
}
function Write(props) {
  const theme = useTheme();
  const {
    currentSyntax: syntax
  } = useThemes();
  const pathFormatter = usePathFormatter();
  const code = createMemo(() => {
    return stringValue(props.input.content) ?? "";
  });
  return _$createComponent(Switch, {
    get children() {
      return [_$createComponent(Match, {
        get when() {
          return props.part.state.status === "completed";
        },
        get children() {
          return _$createComponent(BlockTool, {
            get path() {
              return {
                label: "# Wrote",
                value: pathFormatter.format(stringValue(props.input.path))
              };
            },
            get part() {
              return props.part;
            },
            get children() {
              return [(() => {
                var _el$192 = _$createElement("line_number"),
                  _el$193 = _$createElement("code");
                _$insertNode(_el$192, _el$193);
                _$setProp(_el$192, "minWidth", 3);
                _$setProp(_el$192, "paddingRight", 1);
                _$setProp(_el$193, "conceal", false);
                _$effect(_p$ => {
                  var _v$83 = theme.text.muted,
                    _v$84 = theme.text.base,
                    _v$85 = filetype(stringValue(props.input.path)),
                    _v$86 = syntax(),
                    _v$87 = code();
                  _v$83 !== _p$.e && (_p$.e = _$setProp(_el$192, "fg", _v$83, _p$.e));
                  _v$84 !== _p$.t && (_p$.t = _$setProp(_el$193, "fg", _v$84, _p$.t));
                  _v$85 !== _p$.a && (_p$.a = _$setProp(_el$193, "filetype", _v$85, _p$.a));
                  _v$86 !== _p$.o && (_p$.o = _$setProp(_el$193, "syntaxStyle", _v$86, _p$.o));
                  _v$87 !== _p$.i && (_p$.i = _$setProp(_el$193, "content", _v$87, _p$.i));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined,
                  a: undefined,
                  o: undefined,
                  i: undefined
                });
                return _el$192;
              })(), _$createComponent(Diagnostics, {
                get diagnostics() {
                  return props.metadata.diagnostics;
                },
                get filePath() {
                  return stringValue(props.input.path) ?? "";
                }
              })];
            }
          });
        }
      }), _$createComponent(Match, {
        when: true,
        get children() {
          return _$createComponent(InlineTool, {
            icon: "\u2190",
            pending: "Preparing write\u2026",
            get complete() {
              return stringValue(props.input.path);
            },
            get part() {
              return props.part;
            },
            get children() {
              return ["Write ", _$memo(() => pathFormatter.format(stringValue(props.input.path)))];
            }
          });
        }
      })];
    }
  });
}
function Glob(props) {
  const pathFormatter = usePathFormatter();
  return _$createComponent(InlineTool, {
    icon: "\u2731",
    pending: "Finding files\u2026",
    get complete() {
      return stringValue(props.input.pattern);
    },
    get part() {
      return props.part;
    },
    get children() {
      return ["Glob \"", _$memo(() => stringValue(props.input.pattern)), "\"", " ", _$createComponent(Show, {
        get when() {
          return stringValue(props.input.path);
        },
        get children() {
          return ["in ", _$memo(() => pathFormatter.format(stringValue(props.input.path))), " "];
        }
      }), _$createComponent(Show, {
        get when() {
          return finiteNumber(props.metadata.count);
        },
        get children() {
          return ["(", _$memo(() => finiteNumber(props.metadata.count)), " ", _$memo(() => finiteNumber(props.metadata.count) === 1 ? "match" : "matches"), ")"];
        }
      })];
    }
  });
}
function Read(props) {
  const theme = useTheme();
  const pathFormatter = usePathFormatter();
  const isRunning = createMemo(() => props.part.state.status === "running");
  const loaded = createMemo(() => {
    if (props.part.state.status !== "completed") return [];
    const value = props.metadata.loaded;
    if (!value || !Array.isArray(value)) return [];
    return value.filter(p => typeof p === "string");
  });
  return [_$createComponent(InlineTool, {
    icon: "\u2192",
    pending: "Reading file\u2026",
    get complete() {
      return stringValue(props.input.path);
    },
    get spinner() {
      return isRunning();
    },
    get part() {
      return props.part;
    },
    get children() {
      return ["Read ", _$memo(() => pathFormatter.format(stringValue(props.input.path))), _$createComponent(Show, {
        get when() {
          return props.input.offset !== undefined || props.input.limit !== undefined;
        },
        get children() {
          return [":", _$memo(() => finiteNumber(props.input.offset) || 1), "-", _$memo(() => _$memo(() => !!props.input.limit)() ? (finiteNumber(props.input.offset) || 1) + (finiteNumber(props.input.limit) || 0) - 1 : "")];
        }
      })];
    }
  }), _$createComponent(For, {
    get each() {
      return loaded();
    },
    children: filepath => (() => {
      var _el$194 = _$createElement("box"),
        _el$195 = _$createElement("text"),
        _el$196 = _$createTextNode(`↳ Loaded `);
      _$insertNode(_el$194, _el$195);
      _$setProp(_el$194, "paddingLeft", 3);
      _$insertNode(_el$195, _el$196);
      _$setProp(_el$195, "paddingLeft", 3);
      _$insert(_el$195, () => pathFormatter.format(filepath), null);
      _$effect(_$p => _$setProp(_el$195, "fg", theme.text.muted, _$p));
      return _el$194;
    })()
  })];
}
function Grep(props) {
  const pathFormatter = usePathFormatter();
  return _$createComponent(InlineTool, {
    icon: "\u2731",
    pending: "Searching content\u2026",
    get complete() {
      return stringValue(props.input.pattern);
    },
    get part() {
      return props.part;
    },
    get children() {
      return ["Grep \"", _$memo(() => stringValue(props.input.pattern)), "\"", " ", _$createComponent(Show, {
        get when() {
          return stringValue(props.input.path);
        },
        get children() {
          return ["in ", _$memo(() => pathFormatter.format(stringValue(props.input.path))), " "];
        }
      }), _$createComponent(Show, {
        get when() {
          return finiteNumber(props.metadata.matches);
        },
        get children() {
          return ["(", _$memo(() => finiteNumber(props.metadata.matches)), " ", _$memo(() => finiteNumber(props.metadata.matches) === 1 ? "match" : "matches"), ")"];
        }
      })];
    }
  });
}
function WebFetch(props) {
  return _$createComponent(InlineTool, {
    icon: "%",
    pending: "Fetching from the web\u2026",
    get complete() {
      return stringValue(props.input.url);
    },
    get part() {
      return props.part;
    },
    get children() {
      return ["WebFetch ", _$memo(() => stringValue(props.input.url))];
    }
  });
}
function WebSearch(props) {
  const ctx = use();
  const provider = createMemo(() => stringValue(props.metadata.provider));
  return _$createComponent(InlineTool, {
    icon: "\u25C8",
    pending: "Searching web\u2026",
    get complete() {
      return stringValue(props.input.query);
    },
    get part() {
      return props.part;
    },
    get children() {
      return [_$createComponent(Show, {
        get when() {
          return provider();
        },
        fallback: "Web Search",
        children: value => ["Web Search via", " ", _$createComponent(RetryProvider, {
          get value() {
            return {
              id: `${ctx.sessionID}:${props.part.time.created}:${props.part.id}`,
              provider: value(),
              running: props.part.state.status === "running"
            };
          },
          get enabled() {
            return ctx.config.animations ?? true;
          }
        })]
      }), " ", "\"", _$memo(() => stringValue(props.input.query)), "\""];
    }
  });
}
function Subagent(props) {
  const {
    navigate
  } = useRoute();
  const data = useData();
  const sessionID = createMemo(() => stringValue(props.metadata.sessionID) ?? stringValue(props.metadata.sessionId) ?? (
  // A failed continuation may name an unrelated session, such as the parent itself.
  props.part.state.status === "error" ? undefined : stringValue(props.input.sessionID)));
  const description = createMemo(() => stringValue(props.input.description));
  const continuation = createMemo(() => Boolean(stringValue(props.input.sessionID)));
  const model = createMemo(() => subagentModelLabel(stringValue(props.input.model), data.location.model.list()));
  const isRunning = createMemo(() => {
    const id = sessionID();
    return props.part.state.status === "running" || Boolean(id && data.session.status(id) === "running");
  });
  return _$createComponent(InlineTool, {
    get icon() {
      return _$memo(() => !!isRunning())() ? "│" : _$memo(() => !!continuation())() ? "↳" : props.part.state.status === "completed" ? "✓" : "│";
    },
    get spinner() {
      return isRunning();
    },
    get running() {
      return isRunning();
    },
    get complete() {
      return description();
    },
    pending: "Delegating\u2026",
    get part() {
      return props.part;
    },
    onClick: () => {
      const id = sessionID();
      if (id) navigate({
        type: "session",
        sessionID: id
      });
    },
    get children() {
      return `${continuation() ? "Continue subagent" : `${Locale.titlecase(stringValue(props.input.agent) ?? stringValue(props.input.subagent_type) ?? "General")} Subagent`} — ${description() ?? "Subagent"}${model() ? ` · ${model()}` : ""}`;
    }
  });
}
export function subagentModelLabel(value, models) {
  if (!value) return;
  const [reference, variant] = value.split("#");
  const separator = reference.indexOf("/");
  const providerID = separator === -1 ? "" : reference.slice(0, separator);
  const modelID = separator === -1 ? reference : reference.slice(separator + 1);
  const name = models?.find(item => item.providerID === providerID && item.id === modelID)?.name;
  return `${name ?? reference}${variant ? ` (${variant})` : ""}`;
}
export { executeCallSummary };
function ExecuteCallView(props) {
  const theme = useTheme();
  const renderer = useRenderer();
  const [expanded, setExpanded] = createSignal(false);
  const [hover, setHover] = createSignal(false);
  const input = createMemo(() => Object.entries(props.call().input ?? {}));
  const expandable = createMemo(() => input().length > 0);
  const expandedColor = createMemo(() => theme.decrease(theme.text.muted));
  const color = createMemo(() => {
    if (props.call().status === "error") return theme.text.feedback.error.base;
    if (hover()) return theme.text.base;
    return expanded() ? expandedColor() : theme.text.muted;
  });
  return (() => {
    var _el$197 = _$createElement("box"),
      _el$198 = _$createElement("box"),
      _el$199 = _$createElement("box"),
      _el$200 = _$createElement("text"),
      _el$201 = _$createElement("text");
    _$insertNode(_el$197, _el$198);
    _$setProp(_el$197, "paddingLeft", 3);
    _$setProp(_el$197, "onMouseOver", () => expandable() && setHover(true));
    _$setProp(_el$197, "onMouseOut", () => setHover(false));
    _$setProp(_el$197, "onMouseUp", () => {
      if (!expandable() || renderer.getSelection()?.getSelectedText()) return;
      setExpanded(value => !value);
    });
    _$insertNode(_el$198, _el$199);
    _$insertNode(_el$198, _el$201);
    _$setProp(_el$198, "flexDirection", "row");
    _$insertNode(_el$199, _el$200);
    _$setProp(_el$199, "width", INLINE_TOOL_ICON_WIDTH);
    _$setProp(_el$199, "flexShrink", 0);
    _$insert(_el$200, () => props.call().status === "error" ? "✗" : "›");
    _$setProp(_el$201, "flexGrow", 1);
    _$setProp(_el$201, "wrapMode", "none");
    _$setProp(_el$201, "truncate", true);
    _$insert(_el$201, (() => {
      var _c$3 = _$memo(() => !!expanded());
      return () => _c$3() ? props.call().tool : executeCallSummary(props.call());
    })());
    _$insert(_el$197, _$createComponent(Show, {
      get when() {
        return expanded();
      },
      get children() {
        var _el$202 = _$createElement("box");
        _$setProp(_el$202, "paddingLeft", 1);
        _$setProp(_el$202, "border", ["left"]);
        _$insert(_el$202, _$createComponent(For, {
          get each() {
            return input();
          },
          children: ([key, value]) => (() => {
            var _el$203 = _$createElement("box"),
              _el$204 = _$createElement("text"),
              _el$205 = _$createTextNode(`: `),
              _el$207 = _$createElement("text");
            _$insertNode(_el$203, _el$204);
            _$insertNode(_el$203, _el$207);
            _$setProp(_el$203, "flexDirection", "row");
            _$insertNode(_el$204, _el$205);
            _$setProp(_el$204, "flexShrink", 0);
            _$insert(_el$204, key, _el$205);
            _$setProp(_el$207, "flexGrow", 1);
            _$setProp(_el$207, "wrapMode", "word");
            _$insert(_el$207, () => typeof value === "string" ? value : JSON.stringify(value, null, 2));
            _$effect(_p$ => {
              var _v$90 = theme.text.muted,
                _v$91 = theme.text.base;
              _v$90 !== _p$.e && (_p$.e = _$setProp(_el$204, "fg", _v$90, _p$.e));
              _v$91 !== _p$.t && (_p$.t = _$setProp(_el$207, "fg", _v$91, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$203;
          })()
        }));
        _$effect(_$p => _$setProp(_el$202, "borderColor", expandedColor(), _$p));
        return _el$202;
      }
    }), null);
    _$effect(_p$ => {
      var _v$88 = color(),
        _v$89 = color();
      _v$88 !== _p$.e && (_p$.e = _$setProp(_el$200, "fg", _v$88, _p$.e));
      _v$89 !== _p$.t && (_p$.t = _$setProp(_el$201, "fg", _v$89, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$197;
  })();
}

// The `execute` tool streams child tool calls through metadata, not a child session like Task.
function Execute(props) {
  const ctx = use();
  const theme = useTheme();
  const dialog = useDialog();
  const isLoading = createMemo(() => props.part.state.status === "streaming" || props.part.state.status === "running");
  const calls = createMemo(() => executeCalls(props.metadata.toolCalls));
  const output = createMemo(() => stripAnsi(props.output?.trim() ?? ""));
  const hasRuntimeError = createMemo(() => props.metadata.error === true || props.part.state.status === "error");
  const outputPreview = createMemo(() => collapseToolOutput(output(), 4, 4 * Math.max(20, ctx.width - 6)).output);
  const showOutput = createMemo(() => output() && hasRuntimeError());
  const openDetails = () => {
    // The dialog outlives this row, whose props go stale when a resync drops the message.
    const part = props.part;
    dialog.replace(() => _$createComponent(DialogExecute, {
      part: part
    }));
  };
  return [_$createComponent(InlineTool, {
    get icon() {
      return _$memo(() => !!hasRuntimeError())() ? "✗" : props.part.state.status === "completed" ? "✓" : "│";
    },
    get color() {
      return _$memo(() => !!hasRuntimeError())() ? theme.text.feedback.error.base : undefined;
    },
    get spinner() {
      return isLoading();
    },
    pending: "execute",
    complete: true,
    get part() {
      return props.part;
    },
    onClick: openDetails,
    onErrorClick: openDetails,
    children: "execute"
  }), _$createComponent(Index, {
    get each() {
      return calls();
    },
    children: call => _$createComponent(ExecuteCallView, {
      call: call
    })
  }), _$createComponent(Show, {
    get when() {
      return showOutput();
    },
    get children() {
      var _el$208 = _$createElement("box");
      _$setProp(_el$208, "paddingLeft", 3);
      _$insert(_el$208, _$createComponent(For, {
        get each() {
          return outputPreview().split("\n");
        },
        children: (line, index) => (() => {
          var _el$209 = _$createElement("text");
          _$setProp(_el$209, "paddingLeft", 3);
          _$insert(_el$209, () => index() === 0 ? "↳ " : "  ", null);
          _$insert(_el$209, line, null);
          _$effect(_$p => _$setProp(_el$209, "fg", theme.text.feedback.error.base, _$p));
          return _el$209;
        })()
      }));
      return _el$208;
    }
  })];
}
function Edit(props) {
  const ctx = use();
  const theme = useTheme();
  const {
    currentSyntax: syntax
  } = useThemes();
  const pathFormatter = usePathFormatter();
  const view = createMemo(() => {
    const diffView = ctx.config.diffs?.view;
    if (diffView === "unified") return "unified";
    if (diffView === "split") return "split";
    // Default to "auto" behavior
    return ctx.width > 120 ? "split" : "unified";
  });
  const file = createMemo(() => parseApplyPatchFiles(props.metadata.files)[0]);
  const path = createMemo(() => file()?.relativePath ?? stringValue(props.input.path));
  return _$createComponent(Switch, {
    get children() {
      return [_$createComponent(Match, {
        get when() {
          return file();
        },
        children: item => _$createComponent(BlockTool, {
          get path() {
            return {
              label: "← Edit",
              value: pathFormatter.format(path())
            };
          },
          get part() {
            return props.part;
          },
          get children() {
            return [(() => {
              var _el$210 = _$createElement("box");
              _$setProp(_el$210, "paddingLeft", 1);
              _$setProp(_el$210, "paddingRight", 1);
              _$insert(_el$210, _$createComponent(PatchDiff, {
                get diff() {
                  return item().patch;
                },
                get hunkFg() {
                  return theme.diff.text.hunkHeader;
                },
                get view() {
                  return view();
                },
                get filetype() {
                  return filetype(path());
                },
                get syntaxStyle() {
                  return syntax();
                },
                showLineNumbers: true,
                width: "100%",
                get wrapMode() {
                  return ctx.diffWrapMode();
                },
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
              }));
              return _el$210;
            })(), _$createComponent(Diagnostics, {
              get diagnostics() {
                return props.metadata.diagnostics;
              },
              get filePath() {
                return stringValue(props.input.path) ?? "";
              }
            })];
          }
        })
      }), _$createComponent(Match, {
        when: true,
        get children() {
          return _$createComponent(BlockTool, {
            get path() {
              return _$memo(() => !!stringValue(props.input.path))() ? {
                label: "← Edit",
                value: pathFormatter.format(stringValue(props.input.path))
              } : undefined;
            },
            get title() {
              return stringValue(props.input.path) ? undefined : "# Preparing edit…";
            },
            get part() {
              return props.part;
            },
            get spinner() {
              return props.part.state.status === "streaming";
            }
          });
        }
      })];
    }
  });
}
function ApplyPatch(props) {
  const ctx = use();
  const theme = useTheme();
  const {
    currentSyntax: syntax
  } = useThemes();
  const pathFormatter = usePathFormatter();
  const files = createMemo(() => parseApplyPatchFiles(props.metadata.files));
  const targets = createMemo(() => {
    const patch = stringValue(props.input.patchText);
    if (!patch) return [];
    return [...patch.matchAll(/\*\*\* (?:Add|Update|Delete) File: ([^\r\n]+)/g)].map(match => match[1].trim());
  });
  const applied = createMemo(() => {
    const applied = props.metadata.applied;
    if (!Array.isArray(applied)) return [];
    return applied.flatMap(value => {
      const item = recordValue(value);
      const type = stringValue(item?.type);
      const resource = stringValue(item?.resource);
      return type && resource ? [{
        type,
        resource
      }] : [];
    });
  });
  const view = createMemo(() => {
    if (ctx.config.diffs?.view === "unified") return "unified";
    if (ctx.config.diffs?.view === "split") return "split";
    return ctx.width > 120 ? "split" : "unified";
  });
  return _$createComponent(Switch, {
    get children() {
      return [_$createComponent(Match, {
        get when() {
          return files().length > 0;
        },
        get children() {
          var _el$211 = _$createElement("box");
          _$setProp(_el$211, "flexDirection", "column");
          _$setProp(_el$211, "gap", 1);
          _$insert(_el$211, _$createComponent(For, {
            get each() {
              return files();
            },
            children: file => _$createComponent(BlockTool, {
              get path() {
                return {
                  label: file.type === "add" ? "# Created" : file.type === "delete" ? "# Deleted" : "← Patched",
                  value: pathFormatter.format(file.relativePath)
                };
              },
              get part() {
                return props.part;
              },
              get children() {
                return _$createComponent(Show, {
                  get when() {
                    return file.type !== "delete";
                  },
                  get fallback() {
                    return (() => {
                      var _el$214 = _$createElement("text"),
                        _el$215 = _$createTextNode(`-`),
                        _el$216 = _$createTextNode(` line`);
                      _$insertNode(_el$214, _el$215);
                      _$insertNode(_el$214, _el$216);
                      _$insert(_el$214, () => file.deletions, _el$216);
                      _$insert(_el$214, () => file.deletions !== 1 ? "s" : "", null);
                      _$effect(_$p => _$setProp(_el$214, "fg", theme.diff.text.removed, _$p));
                      return _el$214;
                    })();
                  },
                  get children() {
                    var _el$213 = _$createElement("box");
                    _$setProp(_el$213, "paddingLeft", 1);
                    _$setProp(_el$213, "paddingRight", 1);
                    _$insert(_el$213, _$createComponent(PatchDiff, {
                      get diff() {
                        return file.patch;
                      },
                      get hunkFg() {
                        return theme.diff.text.hunkHeader;
                      },
                      get view() {
                        return view();
                      },
                      get filetype() {
                        return filetype(file.relativePath);
                      },
                      get syntaxStyle() {
                        return syntax();
                      },
                      showLineNumbers: true,
                      width: "100%",
                      get wrapMode() {
                        return ctx.diffWrapMode();
                      },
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
                    }));
                    return _el$213;
                  }
                });
              }
            })
          }));
          return _el$211;
        }
      }), _$createComponent(Match, {
        get when() {
          return applied().length > 0;
        },
        get children() {
          var _el$212 = _$createElement("box");
          _$setProp(_el$212, "flexDirection", "column");
          _$setProp(_el$212, "gap", 1);
          _$insert(_el$212, _$createComponent(For, {
            get each() {
              return applied();
            },
            children: file => _$createComponent(BlockTool, {
              get path() {
                return {
                  label: file.type === "add" ? "# Created" : file.type === "delete" ? "# Deleted" : "← Patched",
                  value: pathFormatter.format(file.resource)
                };
              },
              get part() {
                return props.part;
              },
              get children() {
                return _$createComponent(FilePath, {
                  get value() {
                    return file.resource;
                  },
                  get maxWidth() {
                    return Math.max(2, ctx.width - 5);
                  },
                  get fg() {
                    return _$memo(() => file.type === "delete")() ? theme.diff.text.removed : theme.text.muted;
                  }
                });
              }
            })
          }));
          return _el$212;
        }
      }), _$createComponent(Match, {
        when: true,
        get children() {
          return _$createComponent(BlockTool, {
            get path() {
              return _$memo(() => targets().length === 1)() ? {
                label: props.part.state.status === "error" ? "# Patch failed" : "Patching",
                value: pathFormatter.format(targets()[0])
              } : undefined;
            },
            get title() {
              return _$memo(() => targets().length === 1)() ? undefined : props.part.state.status === "error" ? "# Patch failed" : "Patching";
            },
            get part() {
              return props.part;
            },
            get spinner() {
              return props.part.state.status === "streaming" || props.part.state.status === "running";
            },
            get headerColor() {
              return _$memo(() => props.part.state.status === "error")() ? theme.text.feedback.error.base : undefined;
            },
            get errorColor() {
              return _$memo(() => props.part.state.status === "error")() ? theme.text.muted : undefined;
            }
          });
        }
      })];
    }
  });
}
function TodoWrite(props) {
  const theme = useTheme();
  const todos = createMemo(() => parseTodos(props.input.todos));
  return _$createComponent(Switch, {
    get children() {
      return [_$createComponent(Match, {
        get when() {
          return _$memo(() => props.part.state.status === "completed")() && todos().length > 0;
        },
        get children() {
          return _$createComponent(BlockTool, {
            title: "# Todos",
            get part() {
              return props.part;
            },
            get children() {
              var _el$217 = _$createElement("box");
              _$insert(_el$217, _$createComponent(For, {
                get each() {
                  return todos();
                },
                children: todo => _$createComponent(TodoItem, {
                  theme: theme,
                  todo: todo
                })
              }));
              return _el$217;
            }
          });
        }
      }), _$createComponent(Match, {
        when: true,
        get children() {
          return _$createComponent(InlineTool, {
            icon: "\u2699",
            pending: "Updating todos\u2026",
            get complete() {
              return props.part.state.status === "completed" || props.part.state.status === "error";
            },
            get part() {
              return props.part;
            },
            get children() {
              return props.part.state.status === "error" ? "Todo update failed" : "Cleared todos";
            }
          });
        }
      })];
    }
  });
}
function Question(props) {
  const theme = useTheme();
  const questions = createMemo(() => parseQuestions(props.input.questions));
  const answers = createMemo(() => parseQuestionAnswers(props.metadata.answers));
  const count = createMemo(() => questions().length);
  function format(answer) {
    if (!answer?.length) return "(no answer)";
    return answer.join(", ");
  }
  return _$createComponent(Switch, {
    get children() {
      return [_$createComponent(Match, {
        get when() {
          return answers();
        },
        get children() {
          return _$createComponent(BlockTool, {
            title: "# Questions",
            get part() {
              return props.part;
            },
            get children() {
              var _el$218 = _$createElement("box");
              _$setProp(_el$218, "gap", 1);
              _$insert(_el$218, _$createComponent(For, {
                get each() {
                  return questions();
                },
                children: (q, i) => (() => {
                  var _el$219 = _$createElement("box"),
                    _el$220 = _$createElement("text"),
                    _el$221 = _$createElement("text");
                  _$insertNode(_el$219, _el$220);
                  _$insertNode(_el$219, _el$221);
                  _$setProp(_el$219, "flexDirection", "column");
                  _$insert(_el$220, () => q.question);
                  _$insert(_el$221, () => format(answers()?.[i()]));
                  _$effect(_p$ => {
                    var _v$92 = theme.text.muted,
                      _v$93 = theme.text.base;
                    _v$92 !== _p$.e && (_p$.e = _$setProp(_el$220, "fg", _v$92, _p$.e));
                    _v$93 !== _p$.t && (_p$.t = _$setProp(_el$221, "fg", _v$93, _p$.t));
                    return _p$;
                  }, {
                    e: undefined,
                    t: undefined
                  });
                  return _el$219;
                })()
              }));
              return _el$218;
            }
          });
        }
      }), _$createComponent(Match, {
        when: true,
        get children() {
          return _$createComponent(InlineTool, {
            icon: "\u2192",
            pending: "Asking questions\u2026",
            get complete() {
              return count();
            },
            get part() {
              return props.part;
            },
            get children() {
              return ["Asked ", _$memo(() => count()), " question", _$memo(() => count() !== 1 ? "s" : "")];
            }
          });
        }
      })];
    }
  });
}
function Skill(props) {
  const name = createMemo(() => stringValue(props.metadata.name) ?? stringValue(props.input.id));
  return _$createComponent(InlineTool, {
    icon: "\u2192",
    pending: "Loading skill\u2026",
    get complete() {
      return name();
    },
    get part() {
      return props.part;
    },
    get children() {
      return ["Skill \"", _$memo(() => name()), "\""];
    }
  });
}
function Diagnostics(props) {
  const theme = useTheme();
  const terminalEnvironment = useTuiTerminalEnvironment();
  const errors = createMemo(() => {
    const normalized = normalizePath(typeof props.filePath === "string" ? props.filePath : "", terminalEnvironment.platform);
    return parseDiagnostics(props.diagnostics, normalized);
  });
  return _$createComponent(Show, {
    get when() {
      return errors().length;
    },
    get children() {
      var _el$222 = _$createElement("box");
      _$insert(_el$222, _$createComponent(For, {
        get each() {
          return errors();
        },
        children: diagnostic => (() => {
          var _el$223 = _$createElement("text"),
            _el$224 = _$createTextNode(`Error [`),
            _el$225 = _$createTextNode(`:`),
            _el$226 = _$createTextNode(`] `);
          _$insertNode(_el$223, _el$224);
          _$insertNode(_el$223, _el$225);
          _$insertNode(_el$223, _el$226);
          _$insert(_el$223, () => diagnostic.range.start.line + 1, _el$225);
          _$insert(_el$223, () => diagnostic.range.start.character + 1, _el$226);
          _$insert(_el$223, () => diagnostic.message, null);
          _$effect(_$p => _$setProp(_el$223, "fg", theme.text.feedback.error.base, _$p));
          return _el$223;
        })()
      }));
      return _el$222;
    }
  });
}
function stringValue(value) {
  return typeof value === "string" ? value : undefined;
}
function recordValue(value) {
  return isRecord(value) ? value : undefined;
}
function formatSessionTranscript(session, messages, thinking, tools = true) {
  const body = messages.flatMap(message => {
    if (message.type === "user") return [`## User\n\n${message.text}`];
    if (message.type === "shell") return [`## Shell\n\n\`\`\`\n$ ${message.command}\n${message.output?.output ?? ""}\n\`\`\``];
    if (message.type !== "assistant") return [];
    const content = message.content.flatMap(item => {
      if (item.type === "text") return [item.text];
      if (item.type === "reasoning") return thinking ? [`_Thinking:_\n\n${item.text}`] : [];
      if (!tools) return [];
      const input = typeof item.state.input === "string" ? item.state.input : JSON.stringify(item.state.input, null, 2);
      const output = item.state.status === "error" ? item.state.error.message : item.state.status === "streaming" ? "" : toolDisplayContent(item.state).flatMap(entry => entry.type === "text" ? [entry.text] : [entry.name ?? entry.uri]).join("\n");
      return [`**Tool: ${item.name}**\n\n**Input:**\n\`\`\`json\n${input}\n\`\`\`\n\n${output}`];
    });
    if (content.length === 0) return [];
    return [`## Assistant\n\n${content.join("\n\n")}`];
  });
  return `# ${withTimestampedFallback(session)}\n\n**Session ID:** ${session.id}\n**Created:** ${new Date(session.time.created).toLocaleString()}\n**Updated:** ${new Date(session.time.updated).toLocaleString()}\n\n---\n\n${body.join("\n\n---\n\n")}\n`;
}
export function parseApplyPatchFiles(value) {
  if (!Array.isArray(value)) return [];
  return value.flatMap(item => {
    const file = recordValue(item);
    if (!file) return [];
    const status = stringValue(file.status);
    const type = stringValue(file.type) ?? (status === "added" ? "add" : status === "deleted" ? "delete" : status === "modified" ? "update" : undefined);
    const relativePath = stringValue(file.file) ?? stringValue(file.relativePath);
    const filePath = stringValue(file.filePath) ?? relativePath;
    const patch = stringValue(file.patch);
    const additions = finiteNumber(file.additions);
    const deletions = finiteNumber(file.deletions);
    if (!type || !relativePath || !filePath || patch === undefined || additions === undefined || deletions === undefined) return [];
    return [{
      type,
      relativePath,
      filePath,
      patch,
      additions,
      deletions,
      movePath: stringValue(file.movePath)
    }];
  });
}
export function parseQuestions(value) {
  if (!Array.isArray(value)) return [];
  return value.flatMap(item => {
    const question = stringValue(recordValue(item)?.question);
    return question ? [{
      question
    }] : [];
  });
}
export function parseQuestionAnswers(value) {
  if (!Array.isArray(value)) return;
  return value.map(answer => Array.isArray(answer) ? answer.filter(item => typeof item === "string") : []);
}
export function parseDiagnostics(value, filePath) {
  const diagnostics = recordValue(value)?.[filePath];
  if (!Array.isArray(diagnostics)) return [];
  return diagnostics.flatMap(item => {
    const diagnostic = recordValue(item);
    const start = recordValue(recordValue(diagnostic?.range)?.start);
    const line = finiteNumber(start?.line);
    const character = finiteNumber(start?.character);
    const message = stringValue(diagnostic?.message);
    if (diagnostic?.severity !== 1 || line === undefined || character === undefined || !message) return [];
    return [{
      range: {
        start: {
          line,
          character
        }
      },
      message
    }];
  }).slice(0, 3);
}
