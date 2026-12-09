import { use as _$use } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { decodePasteBytes, measureEditText, stripAnsiSequences } from "@opentui/core";
import { createEffect, createMemo, onMount, createSignal, onCleanup, on, Show, Switch, Match, For } from "solid-js";
import path from "path";
import { useLocal } from "../../context/local";
import { useTheme, useThemes } from "../../context/theme";
import { tint } from "../../theme/color";
import { createAnimatable, tween } from "../../ui/animation";
import { EmptyBorder, SplitBorder } from "../../ui/border";
import { useTuiPaths, useTuiTerminalEnvironment } from "../../context/runtime";
import { useClipboard } from "../../context/clipboard";
import { Spinner } from "../spinner";
import { useClient } from "../../context/client";
import { useRoute } from "../../context/route";
import { usePromptRef } from "../../context/prompt";
import { useSessionTabs } from "../../context/session-tabs";
import { useEvent } from "../../context/event";
import { editorSelectionKey, useEditorContext } from "../../context/editor";
import { normalizePromptContent, openEditor } from "../../editor";
import { useExit } from "../../context/exit";
import { expandPromptInputPastedText, realignPromptInputMentions } from "../../prompt/mention";
import { parseSlashHead } from "../../prompt/parse";
import { createStore, produce, unwrap } from "solid-js/store";
import { emptyPrompt, usePromptHistory } from "../../prompt/history";
import { registerComposer, saveDraft, takeDraft } from "./draft-stash";
import { Skill } from "@opencode/schema/skill";
import { computePromptTraits } from "../../prompt/traits";
import { expandPastedTextPlaceholders, expandTrackedPastedText } from "../../prompt/part";
import { usePromptStash } from "../../prompt/stash";
import { DialogStash } from "../dialog-stash";
import { Autocomplete } from "./autocomplete";
import { useRenderer, useTerminalDimensions } from "@opentui/solid";
import { Locale } from "../../util/locale";
import { errorMessage } from "../../util/error";
import { createColors, createFrames } from "../../ui/spinner";
import { useDialog } from "../../ui/dialog";
import { DialogIntegration } from "../dialog-integration";
import { DialogCredentialImport } from "../dialog-credential-import";
import { useToast } from "../../ui/toast";
import { createFadeIn } from "../../util/signal";
import { DialogSkill } from "../dialog-skill";
import { useConfig, useCursorStyle, useNewDesigns } from "../../config";
import { usePromptMove } from "./move";
import { promptFilesForServer, resolvePastedAttachments } from "./local-attachment";
import { locationKey, useData } from "../../context/data";
import { useLocation } from "../../context/location";
import { useArgs } from "../../context/args";
import { Keymap } from "../../context/keymap";
import { useInteractivity } from "../../context/interactivity";
import { abbreviateHome } from "../../runtime";
import { Slot } from "../../plugin/render";
import { deduplicatePromptImages, preserveMentionlessPromptAttachments, promptAttachmentLabel } from "../../prompt/attachment";
import { DialogImagePreview } from "../dialog-image-preview";
import { useDirectoryRecents } from "../../prompt/directory-recents";
import { directoryRecentValue } from "../../prompt/directory-completion";
import { useWorkingDirectoryActions } from "../../ui/working-directory-actions";
import { truncateFilePath } from "../../ui/file-path";
import { PromptMetadataRow } from "./metadata";
import { limitLabel, useUsageLimits } from "../usage";
import { missingModelCredentials } from "../../util/model-credentials";
import { listOpenCodeCredentials } from "../../util/opencode-import";
const DRAFT_RETENTION_MIN_CHARS = 20;
const revealedPromptMetadata = new WeakSet();
function randomIndex(count) {
  if (count <= 0) return 0;
  return Math.floor(Math.random() * count);
}
export function PromptInterruptStatus(props) {
  const ignition = createAnimatable({
    level: 0
  }, {
    enabled: () => props.animations ?? false,
    transition: tween({
      duration: 0.22
    })
  });
  createEffect(on(() => props.armed, armed => {
    if (!armed || !props.animations) return ignition.jump({
      level: 0
    });
    ignition.jump({
      level: 0.75
    });
    ignition.animate({
      level: 0
    });
  }, {
    defer: true
  }));
  const armedColor = createMemo(() => {
    const level = ignition.value().level;
    if (level === 0 || !props.flash) return props.warning;
    return tint(props.warning, props.flash, level);
  });
  return (() => {
    var _el$ = _$createElement("text"),
      _el$2 = _$createTextNode(`esc `),
      _el$4 = _$createElement("span");
    _$insertNode(_el$, _el$2);
    _$insertNode(_el$, _el$4);
    _$setProp(_el$, "wrapMode", "none");
    _$setProp(_el$, "truncate", true);
    _$setProp(_el$, "flexShrink", 1);
    _$insert(_el$4, () => props.armed ? "again to interrupt" : "interrupt");
    _$effect(_p$ => {
      var _v$ = props.armed ? armedColor() : props.text,
        _v$2 = {
          fg: props.armed ? armedColor() : props.subdued
        };
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "fg", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$4, "style", _v$2, _p$.t));
      return _p$;
    }, {
      e: undefined,
      t: undefined
    });
    return _el$;
  })();
}
function hasEditorRangeSelection(selection) {
  return selection.selection.start.line !== selection.selection.end.line || selection.selection.start.character !== selection.selection.end.character;
}
function getEditorRangeLabel(selection) {
  if (!hasEditorRangeSelection(selection)) return;
  if (selection.selection.start.line === selection.selection.end.line) return `#${selection.selection.start.line}`;
  return `#${selection.selection.start.line}-${selection.selection.end.line}`;
}
function formatEditorContext(selection) {
  const selected = selection.ranges.filter(hasEditorRangeSelection);
  if (selected.length === 0) return `<system-reminder>Note: The user opened the file "${selection.filePath}". This may or may not be relevant to the current task.</system-reminder>\n`;
  const ranges = selected.map((range, index) => {
    const prefix = selected.length > 1 ? `Selection ${index + 1}: ` : "";
    return `Note: The user selected ${prefix}${getEditorRangeLabel(range)} from "${selection.filePath}". \`\`\`${range.text}\`\`\`\n\n`;
  });
  return `<system-reminder>${ranges.join("\n")} This may or may not be relevant to the current task.</system-reminder>\n`;
}
function argumentSlash(input, commands) {
  const head = parseSlashHead(input, /\s/);
  if (!head) return;
  const command = commands.find(command => command.slash?.arguments && (command.slash.name === head.name || command.slash.aliases?.includes(head.name) === true));
  if (!command) return;
  return {
    command,
    input: head.arguments
  };
}
export function Prompt(props) {
  let input;
  let anchor;
  const [inputTarget, setInputTarget] = createSignal();
  const enabled = useInteractivity();
  const disabled = () => props.disabled || !enabled();
  const leader = Keymap.useLeaderActive();
  const muted = () => leader() || props.muted;
  const local = useLocal();
  const paths = useTuiPaths();
  const terminalEnvironment = useTuiTerminalEnvironment();
  const clipboard = useClipboard();
  const client = useClient();
  const editor = useEditorContext();
  const route = useRoute();
  const promptRef = usePromptRef();
  const sessionTabs = useSessionTabs();
  const data = useData();
  const directoryRecents = useDirectoryRecents();
  const keymapCommands = Keymap.useCommands();
  const currentLocation = useLocation();
  const args = useArgs();
  const config = useConfig().data;
  const cursorStyle = useCursorStyle();
  const dialog = useDialog();
  const toast = useToast();
  const status = createMemo(() => data.session.status(props.sessionID ?? ""));
  const stash = usePromptStash();
  const keymap = Keymap.use();
  const renderer = useRenderer();
  const measure = text => measureEditText(text, {
    widthMethod: renderer.widthMethod
  });
  const exit = useExit();
  const dimensions = useTerminalDimensions();
  const theme = useTheme();
  const newDesigns = useNewDesigns();
  const {
    currentSyntax: syntax
  } = useThemes();
  const animationsEnabled = createMemo(() => config.animations ?? true);
  const list = createMemo(() => props.placeholders?.normal ?? []);
  const shell = createMemo(() => props.placeholders?.shell ?? []);
  const fileContextEnabled = createMemo(() => config.prompt?.editor ?? true);
  const [dismissedEditorSelectionKey, setDismissedEditorSelectionKey] = createSignal();
  const editorContext = createMemo(() => {
    const selection = fileContextEnabled() ? editor.selection() : undefined;
    if (!selection) return;
    return editorSelectionKey(selection) === dismissedEditorSelectionKey() ? undefined : selection;
  });
  const editorPath = createMemo(() => editorContext()?.filePath);
  const editorSelectionLabel = createMemo(() => {
    const ranges = editorContext()?.ranges;
    if (!ranges) return;
    const first = ranges.find(hasEditorRangeSelection) ?? ranges[0];
    if (!first) return;
    return [getEditorRangeLabel(first), ranges.length > 1 ? `+${ranges.length - 1}` : undefined].filter(Boolean).join(" ");
  });
  const editorFileLabel = createMemo(() => {
    const value = editorPath();
    if (!value) return;
    const filename = path.basename(value);
    const file = /^index\.[^./]+$/.test(filename) ? [path.basename(path.dirname(value)), filename].filter(Boolean).join("/") : filename;
    return `${file.split(path.sep).join("/")}${editorSelectionLabel() ?? ""}`;
  });
  const editorFileLabelDisplay = createMemo(() => {
    const file = editorFileLabel();
    if (!file) return;
    return Locale.truncateMiddle(file, Math.max(12, Math.min(48, Math.floor(dimensions().width / 3))));
  });
  const editorContextLabelState = createMemo(() => editor.labelState());
  const [auto, setAuto] = createSignal();
  const move = usePromptMove({
    projectID: () => (props.sessionID ? data.session.get(props.sessionID)?.projectID : undefined) ?? data.location.info()?.project.id,
    sessionID: () => props.sessionID
  });
  const [pendingDirectory, setPendingDirectory] = createSignal();
  Keymap.createLayer(() => ({
    mode: "global",
    enabled: !disabled(),
    commands: [{
      id: "session.cd",
      title: "Change working directory",
      slash: {
        name: "cd",
        arguments: true
      },
      run: async input => {
        if (!input?.trim()) {
          toast.show({
            message: "Directory is required",
            variant: "error"
          });
          return;
        }
        const sessionID = props.sessionID;
        const session = sessionID ? data.session.get(sessionID) : undefined;
        const sourceProjectID = session?.projectID ?? data.location.info()?.project.id;
        const value = input.trim();
        const expanded = value === "~" ? paths.home : value.startsWith("~/") ? path.join(paths.home, value.slice(2)) : value;
        const directory = path.resolve(session?.location.directory ?? currentLocation.current?.directory ?? data.location.default().directory, expanded);
        if (!sessionID) {
          setPendingDirectory(directory);
          const location = await client.api.location.get({
            location: {
              directory
            }
          }).catch(error => {
            toast.show({
              title: "Failed to change directory",
              message: errorMessage(error),
              variant: "error"
            });
            return undefined;
          });
          if (!location) {
            setPendingDirectory(undefined);
            return;
          }
          if (sourceProjectID) directoryRecents.touch(sourceProjectID, location.directory);
          currentLocation.set(location);
          setPendingDirectory(undefined);
          return;
        }
        const error = await client.api.session.move({
          sessionID,
          directory: input
        }).then(() => undefined, error => error);
        if (error) {
          toast.show({
            title: "Failed to change directory",
            message: errorMessage(error),
            variant: "error"
          });
          return;
        }
        if (sourceProjectID) directoryRecents.touch(sourceProjectID, directory);
      }
    }]
  }));
  const [cursorVersion, setCursorVersion] = createSignal(0);
  function promptModelWarning(message = "Connect an integration to send prompts", integrationID) {
    toast.show({
      variant: "warning",
      message,
      duration: 5000
    });
    const source = listOpenCodeCredentials({
      home: paths.home
    });
    // A matching OpenCode sign-in can fix the selected model even when nothing is connected here yet.
    const credentials = integrationID ? source.credentials.filter(credential => credential.integrationID === integrationID) : source.credentials;
    if (credentials.length > 0) {
      dialog.replace(() => _$createComponent(DialogCredentialImport, {
        get list() {
          return {
            ...source,
            credentials
          };
        },
        integrationID: integrationID
      }));
      return;
    }
    dialog.replace(() => _$createComponent(DialogIntegration, {
      integrationID: integrationID
    }));
  }
  function dismissEditorContext() {
    setDismissedEditorSelectionKey(editorSelectionKey(editorContext()));
    editor.clearSelection();
  }
  const fileStyleId = syntax().getStyleId("extmark.file");
  const agentStyleId = syntax().getStyleId("extmark.agent");
  const skillStyleId = syntax().getStyleId("extmark.skill");
  const pasteStyleId = syntax().getStyleId("extmark.paste");
  let promptPartTypeId = 0;
  const event = useEvent();
  event.on("tui.prompt.append", (evt, {
    directory
  }) => {
    if (directory !== (currentLocation.current?.directory ?? data.location.default().directory)) return;
    if (!input || input.isDestroyed) return;
    input.insertText(evt.data.text);
    setTimeout(() => {
      // setTimeout is a workaround and needs to be addressed properly
      if (!input || input.isDestroyed) return;
      input.invalidateIntrinsicSize();
      input.gotoBufferEnd();
      renderer.requestRender();
    }, 0);
  });
  createEffect(() => {
    if (!input || input.isDestroyed) return;
    input.cursorColor = disabled() ? theme.background.raised.base : theme.text.base;
  });
  const [store, setStore] = createStore({
    placeholder: randomIndex(list().length),
    prompt: emptyPrompt(),
    mode: "normal",
    extmarkToPart: new Map(),
    interrupt: 0
  });
  const history = usePromptHistory(() => ({
    ...unwrap(store.prompt),
    mode: store.mode
  }));
  let disposed = false;
  let pasteQueue = Promise.resolve();
  function enqueuePaste(run) {
    pasteQueue = pasteQueue.then(async () => {
      if (disposed || input.isDestroyed || disabled()) return;
      const before = {
        sessionID: props.sessionID,
        mode: store.mode,
        text: input.plainText
      };
      await run(() => disposed || input.isDestroyed || disabled() || props.sessionID !== before.sessionID || store.mode !== before.mode || input.plainText !== before.text);
    }).catch(error => {
      if (!disposed) toast.error(error);
    });
    return pasteQueue;
  }
  const imageAttachments = createMemo(() => (deduplicatePromptImages(store.prompt.files) ?? []).filter(file => file.uri.startsWith("data:image/")));
  const imagePreviewHeight = createMemo(() => Math.max(4, Math.min(8, Math.floor(dimensions().height / 4))));
  const imagePreviewWidth = createMemo(() => imagePreviewHeight() * 2);
  const visibleImageAttachments = createMemo(() => imageAttachments().slice(0, 3));
  function openImagePreview(initial) {
    const images = imageAttachments();
    if (images.length === 0) return;
    dialog.replace(() => _$createComponent(DialogImagePreview, {
      images: images,
      initial: initial
    }));
  }
  createEffect(on(() => props.sessionID, () => {
    setStore("placeholder", randomIndex(list().length));
  }, {
    defer: true
  }));
  const promptCommands = createMemo(() => [{
    title: "Clear prompt",
    name: "prompt.clear",
    category: "Prompt",
    palette: undefined,
    run: () => {
      clearPrompt();
      dialog.clear();
    }
  }, {
    title: "Submit prompt",
    name: "prompt.submit",
    category: "Prompt",
    palette: undefined,
    run: async (_input, event) => {
      event?.preventDefault();
      event?.stopPropagation();
      if (!input.focused) return;
      const handled = await submit();
      if (!handled) return;
      dialog.clear();
    }
  }, {
    title: "Queue prompt",
    name: "prompt.queue",
    category: "Prompt",
    run: async (_input, event) => {
      event?.preventDefault();
      event?.stopPropagation();
      if (!input.focused) return;
      if (auto()?.visible && !auto()?.completeQueueableCommand()) return;
      const handled = await submit("queue");
      if (!handled) return;
      dialog.clear();
    }
  }, {
    title: "Remove editor context",
    name: "prompt.editor_context.clear",
    category: "Prompt",
    enabled: Boolean(editorContext()),
    run: () => {
      dismissEditorContext();
      dialog.clear();
    }
  }, {
    title: "Paste",
    name: "prompt.paste",
    category: "Prompt",
    palette: undefined,
    run: (_input, event) => {
      event?.preventDefault();
      event?.stopPropagation();
      return enqueuePaste(async changed => {
        const content = await clipboard.read();
        if (changed()) return;
        if (content?.mime.startsWith("image/")) {
          pasteAttachment({
            filename: "clipboard",
            uri: `data:${content.mime};base64,${content.data}`
          });
          return;
        }
        if (content?.mime === "text/plain") {
          await pasteInputText(content.data, changed);
        }
      });
    }
  }, {
    title: "View image attachments",
    name: "prompt.images.view",
    category: "Prompt",
    enabled: imageAttachments().length > 0,
    run: () => openImagePreview(0)
  }, {
    title: "Interrupt session",
    name: "session.interrupt",
    category: "Session",
    palette: undefined,
    enabled: status() === "running",
    run: () => {
      if (auto()?.visible) return;
      if (!input.focused) return;
      // TODO: this should be its own command
      if (store.mode === "shell") {
        setStore("mode", "normal");
        return;
      }
      if (!props.sessionID) return;
      setStore("interrupt", store.interrupt + 1);
      setTimeout(() => {
        setStore("interrupt", 0);
      }, 5000);
      if (store.interrupt >= 2) {
        void client.api.session.interrupt({
          sessionID: props.sessionID,
          resume: true
        });
        setStore("interrupt", 0);
      }
      dialog.clear();
    }
  }, {
    title: "Background blocking tools",
    name: "session.background",
    category: "Session",
    palette: undefined,
    enabled: status() === "running",
    run: () => {
      if (auto()?.visible) return;
      if (!input.focused) return;
      if (!props.sessionID) return;
      void client.api.session.background({
        sessionID: props.sessionID
      });
      dialog.clear();
    }
  }, {
    title: "Open editor",
    category: "Session",
    name: "prompt.editor",
    slash: {
      name: "editor"
    },
    run: async () => {
      dialog.clear();
      const editorPrompt = expandPromptInputPastedText(store.prompt, store.prompt.pasted, renderer.widthMethod);
      const value = editorPrompt.text;
      const content = await openEditor({
        renderer,
        value,
        cwd: (data.location.info()?.project.directory === "/" ? undefined : data.location.info()?.project.directory) || data.location.default().directory || paths.cwd
      }).catch(error => {
        toast.show({
          title: "Failed to open editor",
          message: errorMessage(error),
          variant: "error"
        });
      });
      if (!content) return;
      const normalized = normalizePromptContent(content);
      input.setText(normalized);
      setStore("prompt", {
        ...realignPromptInputMentions(normalized, editorPrompt, renderer.widthMethod),
        pasted: []
      });
      restoreExtmarksFromPrompt(store.prompt);
      input.cursorOffset = measure(normalized);
    }
  }, {
    title: "Skills",
    name: "prompt.skills",
    category: "Prompt",
    slash: {
      name: "skills"
    },
    run: () => {
      dialog.replace(() => _$createComponent(DialogSkill, {
        get location() {
          return currentLocation.ref;
        },
        onSelect: skill => {
          if (store.prompt.skills?.some(item => item.id === skill)) return;
          const text = `@${skill}`;
          const start = input.cursorOffset;
          const end = start + measure(text);
          input.insertText(text + " ");
          const extmarkId = input.extmarks.create({
            start,
            end,
            virtual: true,
            styleId: skillStyleId,
            typeId: promptPartTypeId
          });
          setStore(produce(draft => {
            draft.prompt.text = input.plainText;
            const skills = draft.prompt.skills ??= [];
            const index = skills.length;
            skills.push({
              id: Skill.ID.make(skill),
              mention: {
                start,
                end,
                text
              }
            });
            draft.extmarkToPart.set(extmarkId, {
              type: "skill",
              index
            });
          }));
        }
      }));
    }
  }, {
    title: "Manage workspaces",
    desc: "Manage workspaces",
    name: "session.move",
    category: "Session",
    slash: {
      name: "worktrees"
    },
    run: () => {
      move.open();
    }
  }].map(({
    name,
    category,
    ...command
  }) => ({
    id: name,
    group: category,
    bind: false,
    palette: true,
    ...command
  })));
  Keymap.createLayer(() => ({
    mode: "global",
    enabled: !disabled(),
    commands: promptCommands()
  }));
  Keymap.createLayer(() => ({
    priority: 1,
    enabled: !disabled(),
    bindings: ["prompt.queue"]
  }));
  Keymap.createLayer(() => ({
    enabled: !disabled(),
    bindings: ["prompt.submit", "prompt.editor", "prompt.editor_context.clear", "prompt.images.view", "prompt.stash", "prompt.stash.pop", "prompt.stash.list", "prompt.skills", "session.interrupt", "session.background", "session.move"]
  }));
  const ref = {
    get focused() {
      return !disabled() && input.focused;
    },
    get current() {
      return store.prompt;
    },
    get mode() {
      return store.mode;
    },
    focus() {
      if (disabled()) return;
      input.focus();
    },
    blur() {
      input.blur();
    },
    setMode(mode) {
      setStore("mode", mode);
    },
    set(prompt) {
      history.reset();
      input.setText(prompt.text);
      setStore("prompt", prompt);
      restoreExtmarksFromPrompt(prompt);
      input.gotoBufferEnd();
    },
    reset() {
      resetComposer();
    },
    submit() {
      void submit();
    }
  };
  function resetComposer() {
    history.reset();
    input.extmarks.clear();
    setStore("prompt", emptyPrompt());
    setStore("extmarkToPart", new Map());
    input.clear();
  }

  // Captured once: the session route is keyed by sessionID, so this Prompt
  // instance belongs to exactly one tab. Reading props.sessionID lazily would
  // observe the *next* route during onCleanup and stash under the wrong tab.
  const stashSessionID = props.sessionID;
  onMount(() => {
    onCleanup(registerComposer(stashSessionID, ref));
    const saved = takeDraft(stashSessionID);
    if (store.prompt.text) return;
    if (saved && saved.prompt.text) {
      input.setText(saved.prompt.text);
      setStore("prompt", saved.prompt);
      restoreExtmarksFromPrompt(saved.prompt);
      input.cursorOffset = Math.min(saved.cursor, measure(saved.prompt.text));
    }
  });
  onCleanup(() => {
    disposed = true;
    if (store.prompt.text) {
      saveDraft(stashSessionID, {
        prompt: unwrap(store.prompt),
        cursor: input.cursorOffset
      });
    }
    setInputTarget(undefined);
    props.ref?.(undefined);
  });
  createEffect(() => {
    if (!input || input.isDestroyed) return;
    if (props.visible === false || disabled() || dialog.stack.length > 0) {
      if (input.focused) input.blur();
      input.focusable = false;
      return;
    }
    input.focusable = true;
    // Slot/plugin updates can remount the background prompt while a dialog is open.
    // Keep focus with the dialog and let the prompt reclaim it after the dialog closes.
    if (!input.focused) input.focus();
  });
  createEffect(() => {
    if (!input || input.isDestroyed) return;
    input.traits = {
      ...input.traits,
      ...computePromptTraits({
        mode: store.mode,
        autocompleteVisible: !!auto()?.visible
      })
    };
  });
  function restoreExtmarksFromPrompt(prompt) {
    input.extmarks.clear();
    setStore("extmarkToPart", new Map());
    const parts = [...(prompt.files ?? []).map((part, index) => ({
      mention: part.mention,
      ref: {
        type: "file",
        index
      },
      styleId: fileStyleId
    })), ...(prompt.agents ?? []).map((part, index) => ({
      mention: part.mention,
      ref: {
        type: "agent",
        index
      },
      styleId: agentStyleId
    })), ...(prompt.skills ?? []).map((part, index) => ({
      mention: part.mention,
      ref: {
        type: "skill",
        index
      },
      styleId: skillStyleId
    })), ...prompt.pasted.map((part, index) => ({
      mention: part.source,
      ref: {
        type: "pasted",
        index
      },
      styleId: pasteStyleId
    }))];
    parts.forEach(({
      mention,
      ref,
      styleId
    }) => {
      if (mention?.text) {
        const extmarkId = input.extmarks.create({
          start: mention.start,
          end: mention.end,
          virtual: true,
          styleId,
          typeId: promptPartTypeId,
          data: ref.type === "pasted" ? {
            pasted: prompt.pasted[ref.index].text,
            label: mention.text
          } : undefined
        });
        setStore("extmarkToPart", map => {
          const newMap = new Map(map);
          newMap.set(extmarkId, ref);
          return newMap;
        });
      }
    });
  }
  function syncExtmarksWithPromptParts() {
    const allExtmarks = input.extmarks.getAllForTypeId(promptPartTypeId);
    setStore(produce(draft => {
      const newMap = new Map();
      const fileExtmarks = new Map();
      const files = [];
      const agents = [];
      const skills = [];
      const pasted = [];
      for (const extmark of allExtmarks) {
        // Undo restores the extmark after its entry in the live prompt has been removed.
        if (typeof extmark.data?.pasted === "string" && typeof extmark.data?.label === "string") {
          if (input.getTextRange(extmark.start, extmark.end) !== extmark.data.label) {
            input.extmarks.delete(extmark.id);
            continue;
          }
          newMap.set(extmark.id, {
            type: "pasted",
            index: pasted.length
          });
          pasted.push({
            text: extmark.data.pasted,
            source: {
              start: extmark.start,
              end: extmark.end,
              text: extmark.data.label
            }
          });
          continue;
        }
        const ref = draft.extmarkToPart.get(extmark.id);
        if (!ref) continue;
        if (ref.type === "file") {
          const part = draft.prompt.files?.[ref.index];
          if (!part?.mention) continue;
          part.mention.start = extmark.start;
          part.mention.end = extmark.end;
          files.push(part);
          fileExtmarks.set(extmark.id, part);
          continue;
        }
        if (ref.type === "agent") {
          const part = draft.prompt.agents?.[ref.index];
          if (!part?.mention) continue;
          part.mention.start = extmark.start;
          part.mention.end = extmark.end;
          const index = agents.length;
          agents.push(part);
          newMap.set(extmark.id, {
            type: "agent",
            index
          });
          continue;
        }
        if (ref.type === "skill") {
          const part = draft.prompt.skills?.[ref.index];
          if (!part?.mention) continue;
          part.mention.start = extmark.start;
          part.mention.end = extmark.end;
          const index = skills.length;
          skills.push(part);
          newMap.set(extmark.id, {
            type: "skill",
            index
          });
        }
      }
      const nextFiles = preserveMentionlessPromptAttachments(draft.prompt.files, files);
      const fileIndices = new Map(nextFiles.map((file, index) => [file, index]));
      for (const [extmark, file] of fileExtmarks) {
        const index = fileIndices.get(file);
        if (index !== undefined) newMap.set(extmark, {
          type: "file",
          index
        });
      }
      draft.extmarkToPart = newMap;
      if (nextFiles.length !== draft.prompt.files?.length || nextFiles.some((file, index) => file !== draft.prompt.files?.[index])) draft.prompt.files = nextFiles;
      draft.prompt.agents = agents;
      draft.prompt.skills = skills;
      draft.prompt.pasted = pasted;
    }));
  }
  const stashCommands = createMemo(() => [{
    title: "Stash prompt",
    name: "prompt.stash",
    category: "Prompt",
    enabled: !!store.prompt.text,
    run: () => {
      if (!store.prompt.text) return;
      stash.push({
        prompt: store.prompt
      });
      resetComposer();
      dialog.clear();
    }
  }, {
    title: "Stash pop",
    name: "prompt.stash.pop",
    category: "Prompt",
    enabled: stash.list().length > 0,
    run: () => {
      const entry = stash.pop();
      if (entry) ref.set(entry.prompt);
      dialog.clear();
    }
  }, {
    title: "Stash list",
    name: "prompt.stash.list",
    category: "Prompt",
    enabled: stash.list().length > 0,
    run: () => {
      dialog.replace(() => _$createComponent(DialogStash, {
        onSelect: entry => ref.set(entry.prompt)
      }));
    }
  }].map(({
    name,
    category,
    ...command
  }) => ({
    id: name,
    group: category,
    bind: false,
    palette: true,
    ...command
  })));
  Keymap.createLayer(() => ({
    mode: "global",
    enabled: !disabled(),
    commands: stashCommands()
  }));
  Keymap.createLayer(() => {
    return {
      target: inputTarget,
      enabled: inputTarget() !== undefined && !disabled(),
      bindings: ["prompt.paste"]
    };
  });
  Keymap.createLayer(() => {
    return {
      target: inputTarget,
      enabled: inputTarget() !== undefined && !disabled() && store.prompt.text !== "",
      bindings: ["prompt.clear"]
    };
  });
  Keymap.createLayer(() => {
    return {
      target: inputTarget,
      enabled: (() => {
        cursorVersion();
        return inputTarget() !== undefined && !disabled() && store.mode === "normal" && !auto()?.visible && input?.visualCursor.offset === 0;
      })(),
      commands: [{
        bind: "!",
        title: "Shell mode",
        group: "Prompt",
        run: () => {
          setStore("placeholder", randomIndex(shell().length));
          setStore("mode", "shell");
        }
      }]
    };
  });
  Keymap.createLayer(() => {
    return {
      priority: 1,
      target: inputTarget,
      enabled: inputTarget() !== undefined && !disabled() && store.mode === "shell",
      commands: [{
        bind: "escape",
        title: "Exit shell mode",
        group: "Prompt",
        run: () => setStore("mode", "normal")
      }, {
        bind: "ctrl+c",
        title: "Exit shell mode",
        group: "Prompt",
        enabled: () => store.prompt.text === "",
        run: () => setStore("mode", "normal")
      }]
    };
  });
  Keymap.createLayer(() => {
    return {
      target: inputTarget,
      enabled: (() => {
        cursorVersion();
        return inputTarget() !== undefined && !disabled() && store.mode === "shell" && input?.visualCursor.offset === 0;
      })(),
      commands: [{
        bind: "backspace",
        title: "Exit shell mode",
        group: "Prompt",
        run: () => setStore("mode", "normal")
      }]
    };
  });
  Keymap.createLayer(() => {
    return {
      priority: 1,
      target: inputTarget,
      enabled: (() => {
        cursorVersion();
        return inputTarget() !== undefined && !disabled() && !auto()?.visible && input !== undefined;
      })(),
      commands: [{
        id: "prompt.history.previous",
        title: "Previous prompt history",
        group: "Prompt",
        run() {
          if (input.cursorOffset !== 0) {
            if (input.scrollY + input.visualCursor.visualRow === 0) {
              input.cursorOffset = 0;
              return;
            }
            input.moveCursorUp();
            return;
          }
          const item = history.move(-1, input.plainText);
          if (!item) return false;
          input.setText(item.text);
          setStore("prompt", item);
          setStore("mode", item.mode ?? "normal");
          restoreExtmarksFromPrompt(item);
          input.cursorOffset = 0;
        }
      }]
    };
  });
  Keymap.createLayer(() => {
    return {
      priority: 1,
      target: inputTarget,
      enabled: (() => {
        cursorVersion();
        return inputTarget() !== undefined && !disabled() && !auto()?.visible && input !== undefined;
      })(),
      commands: [{
        id: "prompt.history.next",
        title: "Next prompt history",
        group: "Prompt",
        run() {
          const end = measure(input.plainText);
          if (input.cursorOffset !== end) {
            if (input.scrollY + input.visualCursor.visualRow === Math.max(0, input.editorView.getTotalVirtualLineCount() - 1)) {
              input.cursorOffset = end;
              return;
            }
            input.moveCursorDown();
            return;
          }
          const item = history.move(1, input.plainText);
          if (!item) return false;
          input.setText(item.text);
          setStore("prompt", item);
          setStore("mode", item.mode ?? "normal");
          restoreExtmarksFromPrompt(item);
          input.cursorOffset = measure(item.text);
        }
      }]
    };
  });
  let submitting = false;
  async function submit(delivery = "steer") {
    if (disabled()) return false;
    // Prevent overlapping invocations (e.g. a double-pressed Enter, or the
    // input's native onSubmit racing another dispatch). Without this guard,
    // a second call slips past the empty-input check before the first call
    // clears `store.prompt.text`, then awaits its own `session.create` and
    // ultimately reads the now-empty store — sending a phantom empty prompt
    // to a freshly created session.
    if (submitting) return false;
    submitting = true;
    try {
      return await submitInner(delivery);
    } finally {
      submitting = false;
    }
  }
  async function submitInner(delivery) {
    // IME: double-defer may fire before onContentChange flushes the last
    // composed character (e.g. Korean hangul) to the store, so read
    // plainText directly and sync before any downstream reads.
    if (input && !input.isDestroyed && input.plainText !== store.prompt.text) {
      setStore("prompt", "text", input.plainText);
      syncExtmarksWithPromptParts();
    }
    if (move.creating()) return false;
    if (auto()?.visible) return false;
    const trimmed = store.prompt.text.trim();
    if (!trimmed && (!props.sessionID || store.mode === "shell" || delivery === "queue")) return delivery === "steer" ? (await props.onEmptySubmit?.()) === true : false;
    const exitWord = trimmed === "exit" || trimmed === "quit" || trimmed === ":q";
    const inputText = expandTrackedPastedText(store.prompt.text, input.extmarks.getAllForTypeId(promptPartTypeId).flatMap(extmark => {
      const ref = store.extmarkToPart.get(extmark.id);
      if (ref?.type !== "pasted") return [];
      const part = store.prompt.pasted[ref.index];
      if (!part) return [];
      return [{
        start: extmark.start,
        end: extmark.end,
        text: part.text
      }];
    }), renderer.widthMethod);
    const slash = argumentSlash(inputText, keymapCommands());
    if (delivery === "queue" && (store.mode === "shell" || exitWord || slash)) {
      toast.show({
        message: "This prompt cannot be queued",
        variant: "warning"
      });
      return false;
    }
    if (exitWord) {
      void exit();
      return true;
    }
    if (slash) {
      clearPrompt();
      await slash.command.run(slash.input);
      return true;
    }
    const slashHead = parseSlashHead(inputText, /\s/);
    const isCommand = slashHead !== undefined && (data.location.command.list(currentLocation.ref) ?? []).some(command => command.name === slashHead.name);
    const editorSelection = editorContext();
    const pendingEditorSelection = editorSelection && editor.labelState() === "pending" ? editorSelection : undefined;
    if (delivery === "queue" && pendingEditorSelection) {
      toast.show({
        message: "Editor context cannot be queued",
        variant: "warning"
      });
      return false;
    }
    const agent = local.agent.current();
    if (!agent) return false;
    const selection = local.model.selection();
    if (!selection) {
      void promptModelWarning();
      return false;
    }
    const usesModel = !props.sessionID || store.mode !== "shell";
    if (usesModel && !local.model.available(selection)) {
      toast.show({
        title: "Model unavailable",
        message: `${selection.providerID}/${selection.modelID} is not available in this session's location`,
        variant: "warning"
      });
      return false;
    }
    if (usesModel) {
      const location = currentLocation.ref ?? data.location.default();
      const model = (data.location.model.list(location) ?? []).find(item => item.providerID === selection.providerID && item.id === selection.modelID);
      const provider = (data.location.provider.list(location) ?? []).find(item => item.id === selection.providerID);
      const integration = provider?.integrationID ? (data.location.integration.list(location) ?? []).find(item => item.id === provider.integrationID) : undefined;
      if (model && missingModelCredentials({
        model,
        provider,
        integration
      })) {
        void promptModelWarning(`${model.name} will not work because no credentials are configured. Import your OpenCode sign-ins or connect an integration.`, provider?.integrationID);
        return false;
      }
    }

    // Snapshot the composer and clear it synchronously, before the first await.
    // Everything below reads the snapshot: text typed while a request is in
    // flight lands in the already-empty composer and survives, and prompt
    // history records exactly what was submitted instead of the live store
    // (which may have absorbed mid-flight typing). Failure paths restore the
    // snapshot unless the user has started typing something new.
    const currentMode = store.mode;
    const entry = {
      ...store.prompt,
      mode: currentMode
    };
    if (trimmed) {
      resetComposer();
      props.onSubmit?.();
    }
    const restoreEntry = () => {
      if (disposed || input.isDestroyed || input.plainText !== "") return;
      input.setText(entry.text);
      setStore("prompt", entry);
      setStore("mode", entry.mode ?? "normal");
      restoreExtmarksFromPrompt(entry);
      input.cursorOffset = measure(entry.text);
    };
    const fail = (title, error) => {
      toast.show({
        title,
        message: errorMessage(error),
        variant: "error"
      });
      restoreEntry();
    };
    const attempt = async (title, run) => {
      return run().then(() => true, error => {
        fail(title, error);
        return false;
      });
    };
    const variant = selection.variant;
    let sessionID = props.sessionID;
    let session = sessionID ? data.session.get(sessionID) : undefined;
    let finishMoveProgress = false;
    // New-session sends wait for creation and environment setup.
    let newSession;
    if (sessionID == null) {
      const directory = await move.getDirectory();
      if (move.pending() && !directory) {
        restoreEntry();
        return false;
      }
      finishMoveProgress = Boolean(move.progress());
      // The location context is where the next session is created: seeded by the home
      // route (launch cwd, inherited session location, or picked project) and updated
      // by /cd before a session exists.
      const location = currentLocation.ref ?? data.location.default();

      // Optimistic create: the data layer mints the ID client-side and admits
      // a local session record synchronously, so the navigation below happens
      // immediately — enter feels sent even while the create round-trip is in
      // flight. Sends against the new session gate on the request.
      const newSessionID = args.takeNewSessionID();
      const created = data.session.create({
        id: newSessionID,
        location: directory ? {
          directory
        } : location,
        agent: agent.id,
        model: {
          providerID: selection.providerID,
          id: selection.modelID,
          variant
        }
      });
      if (newSessionID !== undefined) created.request.catch(() => args.restoreNewSessionID(newSessionID));
      sessionID = created.id;
      session = data.session.get(created.id);
      newSession = {
        gate: created.request.then(async info => {
          if (terminalEnvironment.variables !== undefined) {
            await client.api.session.environment({
              sessionID: created.id,
              variables: terminalEnvironment.variables
            });
          }
        }),
        recover: error => {
          toast.show({
            title: data.session.get(created.id) ? "Failed to set up session" : "Creating a session failed",
            message: errorMessage(error),
            variant: "error"
          });
          const active = route.data.type === "session" && route.data.sessionID === created.id ? promptRef.current : undefined;
          const current = active?.current;
          const draft = current?.text ? {
            prompt: {
              ...unwrap(current)
            },
            cursor: Infinity
          } : takeDraft(created.id) ?? {
            prompt: entry,
            cursor: Infinity
          };
          saveDraft(undefined, draft);
          active?.reset();
          if (sessionTabs.enabled()) {
            sessionTabs.close(created.id);
          } else if (route.data.type === "session" && route.data.sessionID === created.id) {
            route.navigate({
              type: "home"
            });
          }
        }
      };
    }
    const target = sessionID;
    const prepareAgent = async () => {
      if (!session) {
        await data.session.sync(target);
        session = data.session.get(target);
      }
      if (session?.agent !== agent.id) {
        await client.api.session.switchAgent({
          sessionID: target,
          agent: agent.id
        });
      }
    };
    const commitModel = () => {
      const model = {
        providerID: selection.providerID,
        id: selection.modelID,
        variant
      };
      const cancelCommit = local.model.trackSessionCommit(target, model, agent.id);
      return client.api.session.switchModel({
        sessionID: target,
        model
      }).catch(error => {
        cancelCommit();
        throw new Error(`Failed to switch model: ${errorMessage(error)}`, {
          cause: error
        });
      });
    };
    const commitSelection = async () => {
      await prepareAgent();
      await commitModel();
    };
    if (!trimmed) {
      // Blank Enter in an existing session commits the composer's agent and
      // model selection, then hands off to the route (queued prompt promotion).
      await attempt("Failed to prepare session", async () => {
        await commitSelection();
        await props.onEmptySubmit?.();
      });
      return true;
    }
    history.append(entry);
    if (currentMode === "shell") {
      move.startSubmit();
      const send = () => client.api.session.shell({
        sessionID: target,
        command: inputText
      });
      void (newSession ? newSession.gate.then(send) : send()).catch(error => newSession ? newSession.recover(error) : fail("Failed to run shell command", error));
      setStore("mode", "normal");
    } else if (slashHead && isCommand) {
      const send = async () => {
        // Commands inherit the composer selection; command-specific overrides
        // remain server-owned and run after this preparation.
        await commitSelection();
        return client.api.session.command({
          sessionID: target,
          name: slashHead.name,
          text: slashHead.arguments,
          files: promptFilesForServer(entry.files, terminalEnvironment.localServer === true),
          agents: entry.agents,
          skills: entry.skills?.length ? entry.skills : undefined,
          delivery
        });
      };
      void (newSession ? newSession.gate.then(send) : send()).catch(error => newSession ? newSession.recover(error) : fail("Failed to run command", error));
    } else {
      move.startSubmit();
      if (!(await attempt("Failed to prepare session", prepareAgent))) return true;
      // Revert must settle before optimistic admission: its committed echo
      // splices every local row at or after the boundary, which would include
      // a freshly admitted prompt.
      if (session?.revert && !(await attempt("Failed to commit revert", () => client.api.session.revert.commit({
        sessionID: target
      })))) return false;
      if (pendingEditorSelection) {
        // Keep editor context hidden while admitting it before the corresponding user prompt.
        const send = () => client.api.session.synthetic({
          sessionID: target,
          text: formatEditorContext(pendingEditorSelection),
          resume: false
        });
        // Fold into the setup gate so the context still admits before the
        // user prompt once the session exists.
        if (newSession) newSession.gate = newSession.gate.then(send);else if (!(await attempt("Failed to send editor context", send))) return false;
      }
      // The data layer admits optimistically: the prompt renders immediately
      // and rolls back if the server rejects it, so submission does not wait
      // on the network. On rejection the row is already rolled back; restore
      // the composer unless the user has started typing something new.
      data.session.prompt({
        sessionID: target,
        text: inputText,
        files: promptFilesForServer(entry.files, terminalEnvironment.localServer === true),
        agents: entry.agents,
        skills: entry.skills?.length ? entry.skills : undefined,
        delivery,
        gate: newSession?.gate,
        // Commit the captured selection after earlier admissions, including
        // compaction setup. Cached state may still precede their SSE echoes;
        // the server makes an unchanged selection a no-op.
        prepare: commitModel
      }).catch(error => newSession ? newSession.recover(error) : fail("Failed to send prompt", error));
      if (pendingEditorSelection) editor.markSelectionSent();
    }

    // Optimistic admission puts the message in the store synchronously, so
    // the session view renders it on arrival.
    if (!props.sessionID) {
      if (pendingEditorSelection) editor.preserveSelectionFromNewSession();
      // Text typed while session creation was in flight lives in this (home)
      // prompt, which unmounts on navigation and would stash it under the
      // home key. Re-stash it under the new session so that composer restores
      // it, and clear it here so onCleanup does not also stash it for home.
      if (!disposed && !input.isDestroyed && store.prompt.text) {
        // Copy before clearing: unwrap returns the live store target, and the
        // resetComposer store write merges into that same object.
        saveDraft(sessionID, {
          prompt: {
            ...unwrap(store.prompt)
          },
          cursor: input.cursorOffset
        });
        resetComposer();
      }
      route.navigate({
        type: "session",
        sessionID
      });
    }
    if (finishMoveProgress) move.finishSubmit();
    return true;
  }
  function pasteText(text, virtualText) {
    const currentOffset = input.cursorOffset;
    const extmarkStart = currentOffset;
    const extmarkEnd = extmarkStart + measure(virtualText);
    input.insertText(virtualText + " ");
    const extmarkId = input.extmarks.create({
      start: extmarkStart,
      end: extmarkEnd,
      virtual: true,
      styleId: pasteStyleId,
      typeId: promptPartTypeId,
      data: {
        pasted: text,
        label: virtualText
      }
    });
    setStore(produce(draft => {
      const index = draft.prompt.pasted.length;
      draft.prompt.pasted.push({
        text,
        source: {
          start: extmarkStart,
          end: extmarkEnd,
          text: virtualText
        }
      });
      draft.extmarkToPart.set(extmarkId, {
        type: "pasted",
        index
      });
    }));
  }
  function expandPastedText(extmarkId) {
    const extmark = input.extmarks.get(extmarkId);
    const ref = store.extmarkToPart.get(extmarkId);
    if (!extmark || ref?.type !== "pasted") return false;
    const part = store.prompt.pasted[ref.index];
    if (!part) return false;
    input.setSelection(extmark.start, extmark.end);
    input.insertText(part.text);
    return true;
  }
  async function pasteInputText(text, changed) {
    const normalizedText = stripAnsiSequences(text).replace(/\r\n?/g, "\n");
    const pastedContent = normalizedText.trim();
    const attachments = await resolvePastedAttachments(pastedContent, terminalEnvironment.platform);
    if (changed()) return;
    if (attachments) {
      attachments.forEach(attachment => {
        if (attachment.type === "text") {
          pasteText(attachment.content, `[SVG: ${attachment.filename || "image"}]`);
          return;
        }
        pasteAttachment(attachment);
      });
      return;
    }
    const lineCount = (pastedContent.match(/\n/g)?.length ?? 0) + 1;
    if ((lineCount >= 3 || pastedContent.length > 150) && config.prompt?.paste !== "full") {
      const extmark = input.extmarks.getAllForTypeId(promptPartTypeId).find(extmark => {
        const ref = store.extmarkToPart.get(extmark.id);
        return (extmark.end === input.cursorOffset || extmark.end + 1 === input.cursorOffset) && ref?.type === "pasted" && store.prompt.pasted[ref.index]?.text === pastedContent;
      });
      if (extmark && expandPastedText(extmark.id)) return;
      pasteText(pastedContent, `[Pasted ~${lineCount} lines]`);
      return;
    }
    input.insertText(normalizedText);
    setTimeout(() => {
      if (!input || input.isDestroyed) return;
      input.invalidateIntrinsicSize();
      renderer.requestRender();
    }, 0);
  }
  function pasteAttachment(file) {
    const currentOffset = input.cursorOffset;
    const extmarkStart = currentOffset;
    const virtualText = promptAttachmentLabel(store.prompt.files, {
      uri: file.uri,
      name: file.filename
    });
    const extmarkEnd = extmarkStart + virtualText.length;
    const textToInsert = virtualText + " ";
    input.insertText(textToInsert);
    const extmarkId = input.extmarks.create({
      start: extmarkStart,
      end: extmarkEnd,
      virtual: true,
      styleId: pasteStyleId,
      typeId: promptPartTypeId
    });
    const part = {
      uri: file.uri,
      name: file.filename,
      path: file.path,
      mention: {
        start: extmarkStart,
        end: extmarkEnd,
        text: virtualText
      }
    };
    setStore(produce(draft => {
      const files = draft.prompt.files ??= [];
      const index = files.length;
      files.push(part);
      draft.extmarkToPart.set(extmarkId, {
        type: "file",
        index
      });
    }));
  }
  function clearPrompt() {
    if (store.prompt.text.trim().length >= DRAFT_RETENTION_MIN_CHARS || store.prompt.pasted.length > 0 || (store.prompt.files?.length ?? 0) > 0 || (store.prompt.agents?.length ?? 0) > 0) {
      history.append({
        ...store.prompt,
        mode: store.mode
      });
    }
    resetComposer();
  }

  // Keep the last resolved prompt display visible while destination catalogs load;
  // availability and submission still use the live location-scoped catalog.
  const promptDisplay = createMemo(previous => {
    const location = currentLocation.ref ?? data.location.default();
    const sessionLocation = props.sessionID ? data.session.get(props.sessionID)?.location : location;
    if (!sessionLocation || locationKey(sessionLocation) !== locationKey(location)) return previous;
    const loading = data.location.agent.list(location) === undefined || !local.model.catalogReady;
    const error = currentLocation.error;
    const failed = error && locationKey(error.location) === locationKey(location);
    if (loading && !failed) return previous;
    const agent = local.agent.current();
    const model = local.model.parsed();
    return {
      agentLabel: agent ? Locale.titlecase(agent.id) : undefined,
      agentColor: agent ? local.agent.color(agent.id) : undefined,
      modelLabel: model.model,
      providerLabel: model.provider,
      variant: local.model.variant.current()
    };
  }, {
    agentLabel: undefined,
    agentColor: undefined,
    modelLabel: local.model.parsed().model,
    providerLabel: local.model.parsed().provider,
    variant: undefined
  });
  // What the workspace's limits leave for the selected model, once it is running low. Only OpenCode Console limits
  // models, so only a model it serves loads them.
  const limits = useUsageLimits();
  createEffect(() => {
    const selected = local.model.current();
    if (selected && limits.served(selected.providerID) && limits.info() === undefined) limits.load();
  });
  const limit = createMemo(() => {
    const selected = local.model.current();
    const model = limits.models().find(item => item.providerID === selected?.providerID && item.id === selected?.modelID);
    return model ? limitLabel(limits.usage(model), model) : undefined;
  });
  const highlight = createMemo(() => {
    if (muted()) return theme.border.base;
    if (store.mode === "shell")
      // The new designs' interactive color matches the first agent's, so shell takes the second categorical color.
      return newDesigns() ? (theme.categorical[1] ?? theme.categorical[0])[400] : theme.text.action.primary.selected;
    return promptDisplay().agentColor ?? theme.border.base;
  });
  const agentLabel = createMemo(() => store.mode === "shell" ? "Shell" : promptDisplay().agentLabel);
  const animateMetadata = !revealedPromptMetadata.has(local);
  const metadataAnimationsEnabled = () => animationsEnabled() && animateMetadata;
  const agentMetaAlpha = createFadeIn(() => !!agentLabel(), metadataAnimationsEnabled);
  const modelMetaAlpha = createFadeIn(() => !!promptDisplay().agentLabel && store.mode === "normal", metadataAnimationsEnabled);
  const variantMetaAlpha = createFadeIn(() => !!promptDisplay().agentLabel && store.mode === "normal" && !!promptDisplay().variant, metadataAnimationsEnabled);
  createEffect(() => {
    if (agentLabel()) revealedPromptMetadata.add(local);
  });
  const borderHighlight = createMemo(() => tint(theme.border.base, highlight(), agentMetaAlpha()));
  const footerInput = () => ({
    sessionID: props.sessionID,
    mode: store.mode,
    showDetails: store.interrupt === 0 || dimensions().width >= 80
  });
  const placeholderText = createMemo(() => {
    const value = (() => {
      if (store.mode === "shell") {
        if (!shell().length) return undefined;
        return `Run a command… "${shell()[store.placeholder % shell().length]}"`;
      }
      if (!list().length) return undefined;
      return `Ask anything… "${list()[store.placeholder % list().length]}"`;
    })();
    if (!value) return undefined;
    const width = dimensions().width < 44 ? dimensions().width - 5 : Math.min(75, dimensions().width - 4) - 5;
    return Locale.takeWidth(value, Math.max(1, width)).trimEnd();
  });
  const footerLocation = createMemo(() => {
    if (!props.sessionID) {
      // No session yet: show where the next session will be created.
      return currentLocation.ref ?? data.location.default();
    }
    if (status() !== "idle") return;
    return data.session.get(props.sessionID)?.location;
  });
  const locationLabel = createMemo(() => {
    const pending = pendingDirectory();
    const location = pending ? {
      directory: pending
    } : footerLocation();
    if (!location) return;
    const directory = abbreviateHome(location.directory, paths.home);
    const branch = data.location.vcs.info(location)?.branch.current;
    return branch ? `${directory}:${branch}` : directory;
  });
  const [locationWidth, setLocationWidth] = createSignal(dimensions().width);
  const locationLabelDisplay = createMemo(() => {
    const label = locationLabel();
    if (!label) return;
    return truncateFilePath(label, locationWidth());
  });
  const locationActions = useWorkingDirectoryActions({
    directory: () => footerLocation()?.directory,
    onMove: () => void move.open()
  });
  const spinnerDef = createMemo(() => {
    const color = promptDisplay().agentColor ?? theme.border.base;
    return {
      frames: createFrames({
        color,
        style: "blocks",
        inactiveFactor: 0.6,
        // enableFading: false,
        minAlpha: 0.3
      }),
      color: createColors({
        color,
        style: "blocks",
        inactiveFactor: 0.6,
        // enableFading: false,
        minAlpha: 0.3
      })
    };
  });
  const maxHeight = createMemo(() => Math.max(6, Math.floor(dimensions().height / 3)));
  const promptBg = createMemo(() => theme.decrease(theme.background.raised.base));
  return [(() => {
    var _el$5 = _$createElement("box"),
      _el$6 = _$createElement("box"),
      _el$7 = _$createElement("box"),
      _el$11 = _$createElement("textarea"),
      _el$12 = _$createElement("box"),
      _el$13 = _$createElement("box"),
      _el$14 = _$createElement("box"),
      _el$15 = _$createElement("box");
    _$insertNode(_el$5, _el$6);
    _$insertNode(_el$5, _el$13);
    _$insertNode(_el$5, _el$15);
    _$use(r => anchor = r, _el$5);
    _$setProp(_el$5, "width", "100%");
    _$insertNode(_el$6, _el$7);
    _$setProp(_el$6, "width", "100%");
    _$setProp(_el$6, "border", ["left"]);
    _$insertNode(_el$7, _el$11);
    _$insertNode(_el$7, _el$12);
    _$setProp(_el$7, "paddingTop", 1);
    _$setProp(_el$7, "flexShrink", 0);
    _$setProp(_el$7, "flexGrow", 1);
    _$setProp(_el$7, "width", "100%");
    _$insert(_el$7, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!config.prompt?.image_preview)() && visibleImageAttachments().length > 0;
      },
      get children() {
        var _el$8 = _$createElement("box");
        _$setProp(_el$8, "width", "100%");
        _$setProp(_el$8, "flexDirection", "row");
        _$setProp(_el$8, "flexShrink", 0);
        _$setProp(_el$8, "justifyContent", "flex-start");
        _$setProp(_el$8, "gap", 1);
        _$setProp(_el$8, "paddingBottom", 1);
        _$insert(_el$8, _$createComponent(For, {
          get each() {
            return visibleImageAttachments();
          },
          children: (file, index) => {
            const [failed, setFailed] = createSignal(false);
            return (() => {
              var _el$23 = _$createElement("box");
              _$setProp(_el$23, "flexShrink", 1);
              _$setProp(_el$23, "onMouseUp", event => {
                if (event.button !== 0) return;
                event.stopPropagation();
                openImagePreview(index());
              });
              _$insert(_el$23, _$createComponent(Show, {
                get when() {
                  return !failed();
                },
                get fallback() {
                  return (() => {
                    var _el$25 = _$createElement("box"),
                      _el$26 = _$createElement("text");
                    _$insertNode(_el$25, _el$26);
                    _$setProp(_el$25, "width", "100%");
                    _$setProp(_el$25, "height", "100%");
                    _$setProp(_el$25, "alignItems", "center");
                    _$setProp(_el$25, "justifyContent", "center");
                    _$insertNode(_el$26, _$createTextNode(`No preview`));
                    _$effect(_$p => _$setProp(_el$26, "fg", theme.text.muted, _$p));
                    return _el$25;
                  })();
                },
                get children() {
                  var _el$24 = _$createElement("image");
                  _$setProp(_el$24, "fit", "cover");
                  _$setProp(_el$24, "protocol", "auto");
                  _$setProp(_el$24, "width", "100%");
                  _$setProp(_el$24, "height", "100%");
                  _$setProp(_el$24, "onError", () => setFailed(true));
                  _$effect(_p$ => {
                    var _v$23 = `prompt-image-preview-${index()}`,
                      _v$24 = file.uri;
                    _v$23 !== _p$.e && (_p$.e = _$setProp(_el$24, "id", _v$23, _p$.e));
                    _v$24 !== _p$.t && (_p$.t = _$setProp(_el$24, "source", _v$24, _p$.t));
                    return _p$;
                  }, {
                    e: undefined,
                    t: undefined
                  });
                  return _el$24;
                }
              }));
              _$effect(_p$ => {
                var _v$25 = imagePreviewWidth(),
                  _v$26 = imagePreviewHeight(),
                  _v$27 = imagePreviewWidth();
                _v$25 !== _p$.e && (_p$.e = _$setProp(_el$23, "width", _v$25, _p$.e));
                _v$26 !== _p$.t && (_p$.t = _$setProp(_el$23, "height", _v$26, _p$.t));
                _v$27 !== _p$.a && (_p$.a = _$setProp(_el$23, "flexBasis", _v$27, _p$.a));
                return _p$;
              }, {
                e: undefined,
                t: undefined,
                a: undefined
              });
              return _el$23;
            })();
          }
        }), null);
        _$insert(_el$8, _$createComponent(Show, {
          get when() {
            return imageAttachments().length > visibleImageAttachments().length;
          },
          get children() {
            var _el$9 = _$createElement("box"),
              _el$0 = _$createElement("text"),
              _el$1 = _$createTextNode(`+`),
              _el$10 = _$createTextNode(` more`);
            _$insertNode(_el$9, _el$0);
            _$setProp(_el$9, "width", 8);
            _$setProp(_el$9, "flexBasis", 8);
            _$setProp(_el$9, "flexShrink", 1);
            _$setProp(_el$9, "alignItems", "center");
            _$setProp(_el$9, "justifyContent", "center");
            _$setProp(_el$9, "onMouseUp", event => {
              if (event.button !== 0) return;
              event.stopPropagation();
              openImagePreview(visibleImageAttachments().length);
            });
            _$insertNode(_el$0, _el$1);
            _$insertNode(_el$0, _el$10);
            _$setProp(_el$0, "wrapMode", "none");
            _$setProp(_el$0, "truncate", true);
            _$insert(_el$0, () => imageAttachments().length - visibleImageAttachments().length, _el$10);
            _$effect(_p$ => {
              var _v$3 = imagePreviewHeight(),
                _v$4 = theme.text.muted;
              _v$3 !== _p$.e && (_p$.e = _$setProp(_el$9, "height", _v$3, _p$.e));
              _v$4 !== _p$.t && (_p$.t = _$setProp(_el$0, "fg", _v$4, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$9;
          }
        }), null);
        _$effect(_$p => _$setProp(_el$8, "height", imagePreviewHeight() + 1, _$p));
        return _el$8;
      }
    }), _el$11);
    _$use(r => {
      input = r;
      Object.assign(r, {
        getClipboardText: text => {
          const range = r.getSelection();
          // A selection spanning other renderables is not indexed relative to this textarea.
          if (!range || text !== r.getSelectedText()) {
            return expandPastedTextPlaceholders(text, store.prompt.pasted);
          }
          const parts = store.prompt.pasted.flatMap(({
            source,
            text
          }) => {
            if (source.start < range.start || source.end > range.end) return [];
            return [{
              start: source.start - range.start,
              end: source.end - range.start,
              text
            }];
          });
          return expandTrackedPastedText(text, parts, renderer.widthMethod);
        }
      });
      setInputTarget(r);
      if (promptPartTypeId === 0) {
        promptPartTypeId = input.extmarks.registerType("prompt-part");
      }
      props.ref?.(ref);
      setTimeout(() => {
        // setTimeout is a workaround and needs to be addressed properly
        if (!input || input.isDestroyed) return;
        input.cursorColor = disabled() ? theme.background.raised.base : theme.text.base;
      }, 0);
    }, _el$11);
    _$setProp(_el$11, "width", "100%");
    _$setProp(_el$11, "minHeight", 1);
    _$setProp(_el$11, "onContentChange", () => {
      const value = input.plainText;
      setStore("prompt", "text", value);
      auto()?.onInput(value);
      syncExtmarksWithPromptParts();
      setCursorVersion(value => value + 1);
    });
    _$setProp(_el$11, "onCursorChange", () => setCursorVersion(value => value + 1));
    _$setProp(_el$11, "onKeyDown", e => {
      if (disabled()) {
        e.preventDefault();
        return;
      }
    });
    _$setProp(_el$11, "onSubmit", () => {
      if (disabled()) return;
      // IME: double-defer so the last composed character (e.g. Korean
      // hangul) is flushed to plainText before we read it for submission.
      setTimeout(() => setTimeout(() => submit(), 0), 0);
    });
    _$setProp(_el$11, "onPaste", event => {
      if (disabled()) {
        event.preventDefault();
        return;
      }

      // Normalize line endings at the boundary
      // Windows ConPTY/Terminal often sends CR-only newlines in bracketed paste
      // Replace CRLF first, then any remaining CR
      const normalizedText = decodePasteBytes(event.bytes).replace(/\r\n/g, "\n").replace(/\r/g, "\n");

      // Windows Terminal <1.25 can surface image-only clipboard as an
      // empty bracketed paste. Windows Terminal 1.25+ does not.
      if (event.bytes.byteLength === 0) {
        keymap.dispatch("prompt.paste");
        return;
      }

      // Once we cross an async boundary below, the terminal may perform its
      // default paste unless we suppress it first and handle insertion ourselves.
      event.preventDefault();
      void enqueuePaste(changed => pasteInputText(normalizedText, changed));
    });
    _$setProp(_el$11, "onMouseDown", r => {
      if (disabled()) {
        r.preventDefault();
        return;
      }
      if (r.button !== 0) return;
      r.target?.focus();
      const extmark = input.extmarks.getAtOffset(input.cursorOffset).find(item => store.extmarkToPart.get(item.id)?.type === "pasted");
      if (!extmark || !expandPastedText(extmark.id)) return;
      r.preventDefault();
      r.stopPropagation();
    });
    _$setProp(_el$11, "focusedBackgroundColor", "transparent");
    _$setProp(_el$12, "flexDirection", "row");
    _$setProp(_el$12, "flexShrink", 0);
    _$setProp(_el$12, "paddingTop", 1);
    _$setProp(_el$12, "gap", 1);
    _$setProp(_el$12, "justifyContent", "space-between");
    _$insert(_el$12, _$createComponent(PromptMetadataRow, {
      get mode() {
        return store.mode;
      },
      get agent() {
        return agentLabel();
      },
      get auto() {
        return local.permission.mode === "autoaccept";
      },
      get model() {
        return promptDisplay().modelLabel;
      },
      get provider() {
        return promptDisplay().providerLabel;
      },
      get variant() {
        return promptDisplay().variant;
      },
      get limit() {
        return limit();
      },
      get muted() {
        return !!muted();
      },
      get highlight() {
        return highlight();
      },
      get agentAlpha() {
        return agentMetaAlpha();
      },
      get modelAlpha() {
        return modelMetaAlpha();
      },
      get variantAlpha() {
        return variantMetaAlpha();
      }
    }));
    _$insertNode(_el$13, _el$14);
    _$setProp(_el$13, "height", 1);
    _$setProp(_el$13, "border", ["left"]);
    _$setProp(_el$14, "height", 1);
    _$setProp(_el$14, "border", ["bottom"]);
    _$setProp(_el$15, "width", "100%");
    _$setProp(_el$15, "flexDirection", "row");
    _$setProp(_el$15, "justifyContent", "space-between");
    _$setProp(_el$15, "gap", 2);
    _$insert(_el$15, _$createComponent(Slot, {
      path: "prompt.footer",
      get input() {
        return footerInput();
      },
      get children() {
        return [_$createComponent(Slot, {
          path: "prompt.footer.status",
          get input() {
            return footerInput();
          },
          get children() {
            var _el$16 = _$createElement("box");
            _$setProp(_el$16, "flexGrow", 1);
            _$setProp(_el$16, "flexShrink", 1);
            _$setProp(_el$16, "minWidth", 0);
            _$setProp(_el$16, "onSizeChange", function () {
              const width = this.width;
              queueMicrotask(() => setLocationWidth(width));
            });
            _$insert(_el$16, _$createComponent(Switch, {
              get children() {
                return [_$createComponent(Match, {
                  get when() {
                    return status() === "running";
                  },
                  get children() {
                    var _el$17 = _$createElement("box"),
                      _el$18 = _$createElement("box");
                    _$insertNode(_el$17, _el$18);
                    _$setProp(_el$17, "flexDirection", "row");
                    _$setProp(_el$17, "gap", 1);
                    _$setProp(_el$17, "flexGrow", 1);
                    _$setProp(_el$17, "justifyContent", "flex-start");
                    _$setProp(_el$18, "marginLeft", 1);
                    _$insert(_el$18, _$createComponent(Show, {
                      get when() {
                        return config.animations ?? true;
                      },
                      get fallback() {
                        return (() => {
                          var _el$28 = _$createElement("text");
                          _$insertNode(_el$28, _$createTextNode(`[⋯]`));
                          _$effect(_$p => _$setProp(_el$28, "fg", theme.text.muted, _$p));
                          return _el$28;
                        })();
                      },
                      get children() {
                        var _el$19 = _$createElement("spinner");
                        _$setProp(_el$19, "interval", 40);
                        _$effect(_p$ => {
                          var _v$5 = spinnerDef().color,
                            _v$6 = spinnerDef().frames;
                          _v$5 !== _p$.e && (_p$.e = _$setProp(_el$19, "color", _v$5, _p$.e));
                          _v$6 !== _p$.t && (_p$.t = _$setProp(_el$19, "frames", _v$6, _p$.t));
                          return _p$;
                        }, {
                          e: undefined,
                          t: undefined
                        });
                        return _el$19;
                      }
                    }));
                    _$insert(_el$17, _$createComponent(PromptInterruptStatus, {
                      get armed() {
                        return store.interrupt > 0;
                      },
                      get animations() {
                        return animationsEnabled();
                      },
                      get text() {
                        return theme.text.base;
                      },
                      get subdued() {
                        return theme.text.muted;
                      },
                      get warning() {
                        return theme.text.feedback.warning.base;
                      },
                      get flash() {
                        return theme.decrease(theme.text.feedback.warning.base, 2);
                      }
                    }), null);
                    return _el$17;
                  }
                }), _$createComponent(Match, {
                  get when() {
                    return move.progress();
                  },
                  children: progress => (() => {
                    var _el$30 = _$createElement("box");
                    _$setProp(_el$30, "paddingLeft", 3);
                    _$setProp(_el$30, "height", 1);
                    _$setProp(_el$30, "minHeight", 0);
                    _$setProp(_el$30, "flexShrink", 1);
                    _$insert(_el$30, _$createComponent(Spinner, {
                      get color() {
                        return theme.hue.accent[500];
                      },
                      get children() {
                        return [_$memo(() => progress()), (() => {
                          var _el$31 = _$createElement("span");
                          _$insert(_el$31, () => ".".repeat(move.creatingDots()));
                          _$effect(_$p => _$setProp(_el$31, "style", {
                            fg: theme.text.muted
                          }, _$p));
                          return _el$31;
                        })()];
                      }
                    }));
                    return _el$30;
                  })()
                }), _$createComponent(Match, {
                  get when() {
                    return move.pendingNew();
                  },
                  get children() {
                    var _el$20 = _$createElement("box"),
                      _el$21 = _$createElement("text");
                    _$insertNode(_el$20, _el$21);
                    _$setProp(_el$20, "paddingLeft", 3);
                    _$setProp(_el$20, "height", 1);
                    _$setProp(_el$20, "minHeight", 0);
                    _$setProp(_el$20, "flexShrink", 1);
                    _$insertNode(_el$21, _$createTextNode(`(new worktree)`));
                    _$setProp(_el$21, "wrapMode", "none");
                    _$setProp(_el$21, "truncate", true);
                    _$effect(_$p => _$setProp(_el$21, "fg", theme.hue.accent[500], _$p));
                    return _el$20;
                  }
                }), _$createComponent(Match, {
                  when: true,
                  get children() {
                    return _$createComponent(Show, {
                      get when() {
                        return locationLabelDisplay();
                      },
                      get fallback() {
                        return _$createElement("text");
                      },
                      children: location => (() => {
                        var _el$33 = _$createElement("text");
                        _$setProp(_el$33, "id", "prompt.footer.location");
                        _$setProp(_el$33, "wrapMode", "none");
                        _$setProp(_el$33, "truncate", true);
                        _$setProp(_el$33, "flexGrow", 1);
                        _$setProp(_el$33, "flexShrink", 1);
                        _$insert(_el$33, location);
                        _$effect(_p$ => {
                          var _v$28 = locationActions.hovered() ? theme.text.base : theme.text.muted,
                            _v$29 = locationActions.onMouseOver,
                            _v$30 = locationActions.onMouseOut,
                            _v$31 = locationActions.onMouseUp;
                          _v$28 !== _p$.e && (_p$.e = _$setProp(_el$33, "fg", _v$28, _p$.e));
                          _v$29 !== _p$.t && (_p$.t = _$setProp(_el$33, "onMouseOver", _v$29, _p$.t));
                          _v$30 !== _p$.a && (_p$.a = _$setProp(_el$33, "onMouseOut", _v$30, _p$.a));
                          _v$31 !== _p$.o && (_p$.o = _$setProp(_el$33, "onMouseUp", _v$31, _p$.o));
                          return _p$;
                        }, {
                          e: undefined,
                          t: undefined,
                          a: undefined,
                          o: undefined
                        });
                        return _el$33;
                      })()
                    });
                  }
                })];
              }
            }));
            return _el$16;
          }
        }), _$createComponent(Slot, {
          path: "prompt.footer.file",
          get input() {
            return footerInput();
          },
          get children() {
            return _$createComponent(Show, {
              get when() {
                return _$memo(() => editorContextLabelState() !== "none")() ? editorFileLabelDisplay() : undefined;
              },
              children: file => (() => {
                var _el$34 = _$createElement("text");
                _$setProp(_el$34, "wrapMode", "none");
                _$setProp(_el$34, "truncate", true);
                _$setProp(_el$34, "flexShrink", 1);
                _$insert(_el$34, file);
                _$effect(_$p => _$setProp(_el$34, "fg", editorContextLabelState() === "pending" ? theme.hue.accent[500] : theme.text.muted, _$p));
                return _el$34;
              })()
            });
          }
        })];
      }
    }));
    _$effect(_p$ => {
      var _v$7 = props.visible !== false,
        _v$8 = borderHighlight(),
        _v$9 = {
          ...SplitBorder.customBorderChars,
          bottomLeft: "╹"
        },
        _v$0 = dimensions().width < 44 ? 1 : 2,
        _v$1 = dimensions().width < 44 ? 1 : 2,
        _v$10 = promptBg(),
        _v$11 = placeholderText(),
        _v$12 = theme.text.muted,
        _v$13 = muted() ? theme.text.muted : theme.text.base,
        _v$14 = muted() ? theme.text.muted : theme.text.base,
        _v$15 = maxHeight(),
        _v$16 = cursorStyle(),
        _v$17 = disabled() ? theme.background.raised.base : theme.text.base,
        _v$18 = syntax(),
        _v$19 = borderHighlight(),
        _v$20 = {
          ...EmptyBorder,
          vertical: promptBg().a !== 0 ? "╹" : " "
        },
        _v$21 = promptBg(),
        _v$22 = promptBg().a !== 0 ? {
          ...EmptyBorder,
          horizontal: "▀"
        } : {
          ...EmptyBorder,
          horizontal: " "
        };
      _v$7 !== _p$.e && (_p$.e = _$setProp(_el$5, "visible", _v$7, _p$.e));
      _v$8 !== _p$.t && (_p$.t = _$setProp(_el$6, "borderColor", _v$8, _p$.t));
      _v$9 !== _p$.a && (_p$.a = _$setProp(_el$6, "customBorderChars", _v$9, _p$.a));
      _v$0 !== _p$.o && (_p$.o = _$setProp(_el$7, "paddingLeft", _v$0, _p$.o));
      _v$1 !== _p$.i && (_p$.i = _$setProp(_el$7, "paddingRight", _v$1, _p$.i));
      _v$10 !== _p$.n && (_p$.n = _$setProp(_el$7, "backgroundColor", _v$10, _p$.n));
      _v$11 !== _p$.s && (_p$.s = _$setProp(_el$11, "placeholder", _v$11, _p$.s));
      _v$12 !== _p$.h && (_p$.h = _$setProp(_el$11, "placeholderColor", _v$12, _p$.h));
      _v$13 !== _p$.r && (_p$.r = _$setProp(_el$11, "textColor", _v$13, _p$.r));
      _v$14 !== _p$.d && (_p$.d = _$setProp(_el$11, "focusedTextColor", _v$14, _p$.d));
      _v$15 !== _p$.l && (_p$.l = _$setProp(_el$11, "maxHeight", _v$15, _p$.l));
      _v$16 !== _p$.u && (_p$.u = _$setProp(_el$11, "cursorStyle", _v$16, _p$.u));
      _v$17 !== _p$.c && (_p$.c = _$setProp(_el$11, "cursorColor", _v$17, _p$.c));
      _v$18 !== _p$.w && (_p$.w = _$setProp(_el$11, "syntaxStyle", _v$18, _p$.w));
      _v$19 !== _p$.m && (_p$.m = _$setProp(_el$13, "borderColor", _v$19, _p$.m));
      _v$20 !== _p$.f && (_p$.f = _$setProp(_el$13, "customBorderChars", _v$20, _p$.f));
      _v$21 !== _p$.y && (_p$.y = _$setProp(_el$14, "borderColor", _v$21, _p$.y));
      _v$22 !== _p$.g && (_p$.g = _$setProp(_el$14, "customBorderChars", _v$22, _p$.g));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined,
      s: undefined,
      h: undefined,
      r: undefined,
      d: undefined,
      l: undefined,
      u: undefined,
      c: undefined,
      w: undefined,
      m: undefined,
      f: undefined,
      y: undefined,
      g: undefined
    });
    return _el$5;
  })(), _$createComponent(Autocomplete, {
    get sessionID() {
      return props.sessionID;
    },
    argumentAutocomplete: command => command.id === "session.cd" ? "directory" : undefined,
    directoryOptions: query => {
      if (query !== "") return [];
      const projectID = (props.sessionID ? data.session.get(props.sessionID)?.projectID : undefined) ?? data.location.info()?.project.id;
      if (!projectID) return [];
      return directoryRecents.list(projectID).map(item => {
        const value = directoryRecentValue(item.directory, paths.home);
        return {
          display: value,
          value,
          description: "recent",
          isDirectory: true,
          path: value,
          absolute: item.directory,
          destructive: {
            id: item.directory,
            confirm: "Press ctrl+d to confirm",
            run: () => directoryRecents.remove(projectID, item.directory)
          }
        };
      });
    },
    ref: r => {
      setAuto(() => r);
    },
    anchor: () => anchor,
    input: () => input,
    setPrompt: cb => {
      setStore("prompt", produce(cb));
    },
    setExtmark: (part, extmarkId) => {
      setStore("extmarkToPart", map => {
        const newMap = new Map(map);
        newMap.set(extmarkId, part);
        return newMap;
      });
    },
    get value() {
      return store.prompt.text;
    },
    fileStyleId: fileStyleId,
    agentStyleId: agentStyleId,
    skillStyleId: skillStyleId,
    hasSkill: id => store.prompt.skills?.some(skill => skill.id === id) ?? false,
    promptPartTypeId: () => promptPartTypeId
  })];
}