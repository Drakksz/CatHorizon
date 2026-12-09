import { createTextNode as _$createTextNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { spread as _$spread } from "@opentui/solid";
import { mergeProps as _$mergeProps } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { measureEditText } from "@opentui/core";
import { pathToFileURL } from "node:url";
import fuzzysort from "fuzzysort";
import path from "path";
import { firstBy } from "remeda";
import { createMemo, createResource, createEffect, onMount, onCleanup, Index, Show, createSignal } from "solid-js";
import { createStore } from "solid-js/store";
import { useEditorContext } from "../../context/editor";
import { useClient } from "../../context/client";
import { useData } from "../../context/data";
import { getScrollAcceleration } from "../../util/scroll";
import { useTuiPaths } from "../../context/runtime";
import { useConfig, useNewDesigns } from "../../config";
import { useLocation } from "../../context/location";
import { useTheme } from "../../context/theme";
import { SplitBorder } from "../../ui/border";
import { useRenderer, useTerminalDimensions } from "@opentui/solid";
import { Locale } from "../../util/locale";
import { useFrecency } from "../../prompt/frecency";
import { Keymap } from "../../context/keymap";
import { mentionTriggerIndex, slashTriggerIndex } from "../../prompt/display";
import { Skill } from "@opencode/schema/skill";
import { stringWidth } from "../../util/string-width";
import { parseFileLineRange, stripFileLineRange } from "../../prompt/parse";
import { moveSelection, reconcileSelectionWindow, revealSelectionOffset } from "../../ui/select-controller";
import { directoryAutocomplete, slashArgumentAutocomplete } from "../../prompt/directory-completion";
export function Autocomplete(props) {
  const editor = useEditorContext();
  const renderer = useRenderer();
  const client = useClient();
  const data = useData();
  const keymap = Keymap.use();
  const keymapCommands = Keymap.useCommands();
  const theme = useTheme();
  const dimensions = useTerminalDimensions();
  const frecency = useFrecency();
  const config = useConfig().data;
  const newDesigns = useNewDesigns();
  const paths = useTuiPaths();
  const location = useLocation();
  const [store, setStore] = createStore({
    index: 0,
    selected: 0,
    visible: false
  });
  const [positionTick, setPositionTick] = createSignal(0);
  const [dismissedValue, setDismissedValue] = createSignal();
  const [confirming, setConfirming] = createSignal();
  createEffect(() => {
    if (!store.visible) return;
    const popMode = keymap.mode.push("autocomplete");
    onCleanup(popMode);
  });
  createEffect(() => {
    if (store.visible) {
      let lastPos = {
        x: 0,
        y: 0,
        width: 0
      };
      const interval = setInterval(() => {
        const anchor = props.anchor();
        if (anchor.x !== lastPos.x || anchor.y !== lastPos.y || anchor.width !== lastPos.width) {
          lastPos = {
            x: anchor.x,
            y: anchor.y,
            width: anchor.width
          };
          setPositionTick(t => t + 1);
        }
      }, 50);
      onCleanup(() => clearInterval(interval));
    }
  });
  const position = createMemo(() => {
    if (!store.visible) return {
      x: 0,
      y: 0,
      width: 0
    };
    dimensions();
    positionTick();
    const anchor = props.anchor();
    const parent = anchor.parent;
    const parentX = parent?.x ?? 0;
    const parentY = parent?.y ?? 0;
    return {
      x: anchor.x - parentX,
      y: anchor.y - parentY,
      width: anchor.width
    };
  });
  const filter = createMemo(() => {
    if (!store.visible) return;
    // Track props.value to make memo reactive to text changes
    props.value; // <- there surely is a better way to do this, like making .input() reactive

    return props.input().getTextRange(store.visible === "directory" ? store.index : store.index + 1, props.input().cursorOffset);
  });

  // filter() reads reactive props.value plus non-reactive cursor/text state.
  // On keypress those can be briefly out of sync, so filter() may return an empty/partial string.
  // Copy it into search in an effect because effects run after reactive updates have been rendered and painted
  // so the input has settled and all consumers read the same stable value.
  const [search, setSearch] = createSignal("");
  createEffect(() => {
    const next = filter();
    setSearch(next ? next : "");
  });
  function insertPart(text, part) {
    if (part.type === "skill" && props.hasSkill(part.value.id)) return;
    const input = props.input();
    const currentCursorOffset = input.cursorOffset;
    const needsSpace = input.getTextRange(currentCursorOffset, currentCursorOffset + 1) !== " ";
    const prefix = "@";
    const append = prefix + text + (needsSpace ? " " : "");
    input.cursorOffset = store.index;
    const startCursor = input.logicalCursor;
    input.cursorOffset = currentCursorOffset;
    const endCursor = input.logicalCursor;
    input.deleteRange(startCursor.row, startCursor.col, endCursor.row, endCursor.col);
    input.insertText(append);
    const virtualText = prefix + text;
    const extmarkStart = store.index;
    const extmarkEnd = extmarkStart + measureEditText(virtualText, {
      widthMethod: renderer.widthMethod
    });
    const styleId = part.type === "file" ? props.fileStyleId : part.type === "skill" ? props.skillStyleId : props.agentStyleId;
    const extmarkId = input.extmarks.create({
      start: extmarkStart,
      end: extmarkEnd,
      virtual: true,
      styleId,
      typeId: props.promptPartTypeId()
    });
    props.setPrompt(draft => {
      if (part.type === "file") {
        const files = draft.files ??= [];
        const existingIndex = files.findIndex(file => file.uri === part.value.uri);
        if (existingIndex !== -1) {
          const existing = files[existingIndex];
          if (existing?.mention) {
            existing.mention.start = extmarkStart;
            existing.mention.end = extmarkEnd;
            existing.mention.text = virtualText;
          }
          return;
        }
        if (part.value.mention) {
          part.value.mention.start = extmarkStart;
          part.value.mention.end = extmarkEnd;
          part.value.mention.text = virtualText;
        }
        const index = files.length;
        files.push(part.value);
        props.setExtmark({
          type: "file",
          index
        }, extmarkId);
        return;
      }
      if (part.type === "skill") {
        const skills = draft.skills ??= [];
        if (skills.some(skill => skill.id === part.value.id)) return;
        if (part.value.mention) {
          part.value.mention.start = extmarkStart;
          part.value.mention.end = extmarkEnd;
          part.value.mention.text = virtualText;
        }
        const index = skills.length;
        skills.push(part.value);
        props.setExtmark({
          type: "skill",
          index
        }, extmarkId);
        return;
      }
      const agents = draft.agents ??= [];
      if (part.value.mention) {
        part.value.mention.start = extmarkStart;
        part.value.mention.end = extmarkEnd;
        part.value.mention.text = virtualText;
      }
      const index = agents.length;
      agents.push(part.value);
      props.setExtmark({
        type: "agent",
        index
      }, extmarkId);
    });
    if (part.type === "file" && part.path) frecency.updateFrecency(part.path);
  }
  function createFilePart(item, filePath, lineRange) {
    const urlObj = pathToFileURL(filePath);
    const filename = lineRange && item.type !== "directory" ? `${item.path}#${lineRange.startLine}${lineRange.endLine ? `-${lineRange.endLine}` : ""}` : item.path;
    if (lineRange && item.type !== "directory") {
      urlObj.searchParams.set("start", String(lineRange.startLine));
      if (lineRange.endLine !== undefined) {
        urlObj.searchParams.set("end", String(lineRange.endLine));
      }
    }
    return {
      filename,
      part: {
        type: "file",
        path: item.path,
        value: {
          uri: urlObj.href,
          name: filename,
          mention: {
            start: 0,
            end: 0,
            text: ""
          }
        }
      }
    };
  }
  const references = createMemo(() => data.location.reference.list() ?? []);
  const referenceMatch = createMemo(() => {
    if (store.visible !== "reference") return;
    const base = parseFileLineRange(search()).base;
    const slash = base.indexOf("/");
    const alias = slash === -1 ? base : base.slice(0, slash);
    return references().find(item => !item.hidden && item.name === alias);
  });
  function normalizeMentionPath(filePath) {
    const baseDir = location.current?.directory || data.location.info()?.directory || paths.cwd;
    const absolute = path.resolve(filePath);
    const relative = path.relative(baseDir, absolute);
    if (relative && !relative.startsWith("..") && !path.isAbsolute(relative)) {
      return relative.split(path.sep).join("/");
    }
    return absolute.split(path.sep).join("/");
  }
  function insertFileMention(input) {
    const item = normalizeMentionPath(input.filePath);
    const lineRange = {
      startLine: input.lineStart,
      endLine: input.lineEnd > input.lineStart ? input.lineEnd : undefined
    };
    const {
      filename,
      part
    } = createFilePart({
      path: item,
      type: "file"
    }, input.filePath, lineRange);
    const index = store.visible === "reference" ? store.index : props.input().cursorOffset;
    setStore("visible", false);
    setStore("index", index);
    insertPart(filename, part);
  }
  function insertDirectory(directory) {
    const input = props.input();
    const cursorOffset = input.cursorOffset;
    input.cursorOffset = store.index;
    const start = input.logicalCursor;
    input.cursorOffset = cursorOffset;
    const end = input.logicalCursor;
    input.deleteRange(start.row, start.col, end.row, end.col);
    input.insertText(directory);
  }
  const [files] = createResource(() => ({
    query: search(),
    location: location.current,
    visible: store.visible
  }), async (input, info) => {
    if (!input.visible || input.visible === "command") return {
      options: [],
      failed: false,
      mode: input.visible,
      query: input.query,
      resolved: true
    };
    if (referenceMatch()) return {
      options: [],
      failed: false,
      mode: input.visible,
      query: input.query,
      resolved: true
    };
    const {
      lineRange,
      base
    } = parseFileLineRange(input.query ?? "");
    const requestLocation = {
      directory: input.location?.directory
    };
    const width = props.anchor().width - 4;
    if (input.visible === "directory") {
      const result = await directoryAutocomplete(client.api.file, {
        ...requestLocation,
        directory: requestLocation.directory ?? paths.cwd
      }, base, paths.home).catch(() => undefined);
      if (!result) return info.value?.mode === input.visible ? {
        ...info.value,
        failed: true
      } : {
        options: [],
        failed: true,
        mode: input.visible,
        query: input.query,
        resolved: false
      };
      return {
        options: result.map(item => ({
          display: Locale.truncateMiddle(item.value, width),
          value: item.value,
          isDirectory: true,
          path: item.value,
          absolute: item.absolute,
          onSelect: () => insertDirectory(item.value)
        })),
        failed: false,
        mode: input.visible,
        query: input.query,
        resolved: true
      };
    }
    const result = await client.api.file.find({
      query: base,
      limit: 20,
      location: requestLocation
    }).then(result => result, () => undefined);
    if (!result) return info.value?.mode === input.visible ? {
      ...info.value,
      failed: true
    } : {
      options: [],
      failed: true,
      mode: input.visible,
      query: input.query,
      resolved: false
    };
    const options = [];
    options.push(...result.data.map(item => {
      const {
        filename,
        part
      } = createFilePart(item, path.join(result.location.directory, item.path), lineRange);
      return {
        display: Locale.truncateMiddle(filename, width),
        value: filename,
        isDirectory: item.type === "directory",
        path: item.path,
        onSelect: () => {
          insertPart(filename, part);
        }
      };
    }));
    return {
      options,
      failed: false,
      mode: input.visible,
      query: input.query,
      resolved: true
    };
  }, {
    initialValue: {
      options: [],
      failed: false,
      mode: false,
      query: "",
      resolved: false
    }
  });
  const visibleFiles = createMemo(() => {
    const value = files.loading ? files.latest : files();
    if (value?.mode === store.visible) return value;
    return {
      options: [],
      failed: false,
      query: "",
      resolved: false
    };
  });
  const agents = createMemo(() => {
    return (data.location.agent.list() ?? []).filter(agent => !agent.hidden && agent.mode !== "primary").map(agent => ({
      display: "@" + agent.id,
      kind: "agent",
      onSelect: () => {
        insertPart(agent.id, {
          type: "agent",
          value: {
            name: agent.id,
            mention: {
              start: 0,
              end: 0,
              text: ""
            }
          }
        });
      }
    }));
  });
  const skillOptions = createMemo(() => (data.location.skill.list(location.current) ?? []).map(skill => ({
    display: "@" + skill.id,
    description: skill.description,
    kind: "skill",
    onSelect: () => {
      insertPart(skill.id, {
        type: "skill",
        value: {
          id: Skill.ID.make(skill.id),
          mention: {
            start: 0,
            end: 0,
            text: ""
          }
        }
      });
    }
  })));
  const referenceAliases = createMemo(() => references().filter(reference => !reference.hidden).map(reference => ({
    display: "@" + reference.name,
    kind: "reference",
    description: ` ${reference.source.type === "git" ? reference.source.repository : reference.source.path}`,
    onSelect: () => {
      insertPart(reference.name, {
        type: "file",
        path: reference.name,
        value: {
          uri: pathToFileURL(reference.path).href,
          name: reference.name,
          mention: {
            start: 0,
            end: 0,
            text: ""
          }
        }
      });
    }
  })));
  function insertSlash(name) {
    const newText = `/${name} `;
    const cursor = props.input().logicalCursor;
    props.input().deleteRange(0, 0, cursor.row, cursor.col);
    props.input().insertText(newText);
    props.input().cursorOffset = measureEditText(newText, {
      widthMethod: renderer.widthMethod
    });
  }
  const commands = createMemo(() => {
    const results = keymapCommands().flatMap(command => {
      const slash = command.slash;
      if (!slash) return [];
      return [slash.name, ...(slash.aliases ?? [])].map(name => ({
        display: `/${name}`,
        description: command.description ?? command.title,
        onSelect: slash.arguments ? () => insertSlash(name) : command.run
      }));
    });
    const commandNames = new Set();
    for (const serverCommand of data.location.command.list(location.current) ?? []) {
      commandNames.add(serverCommand.name);
      results.push({
        display: "/" + serverCommand.name,
        description: serverCommand.description,
        queueable: true,
        onSelect: () => insertSlash(serverCommand.name)
      });
    }
    results.sort((a, b) => a.display.localeCompare(b.display));
    const max = firstBy(results, [x => x.display.length, "desc"])?.display.length;
    if (!max) return results;
    return results.map(item => ({
      ...item,
      display: item.display.padEnd(max + 2)
    }));
  });
  const supplementalDirectoryOptions = createMemo(() => {
    const results = visibleFiles();
    if (store.visible !== "directory" || !results.resolved) return [];
    const width = props.anchor().width - 4;
    return (props.directoryOptions?.(results.query) ?? []).map(item => {
      const value = item.value;
      return {
        ...item,
        display: Locale.truncateMiddle(item.display, width),
        onSelect: item.onSelect ?? (value ? () => insertDirectory(value) : undefined)
      };
    });
  });
  const options = createMemo(() => {
    const fileSearch = visibleFiles();
    const referenceMatchValue = referenceMatch();
    const agentsValue = agents();
    const referenceAliasesValue = referenceAliases();
    const commandsValue = commands();
    const searchValue = search();
    if (store.visible === "directory") {
      const supplemental = supplementalDirectoryOptions();
      const paths = new Set(supplemental.map(item => item.absolute));
      return [...supplemental, ...fileSearch.options.filter(item => !paths.has(item.absolute))];
    }
    if (store.visible === "reference" && referenceMatchValue) {
      return referenceAliasesValue.filter(item => item.display === `@${referenceMatchValue.name}`);
    }

    // Files come from fff already fuzzy ranked and filtered
    // it shouldn't be additionally sorted by fuzzysort as it will loose the results
    const fileOptions = store.visible === "reference" ? fileSearch.options : [];
    const nonFileOptions = store.visible === "reference" ? [...skillOptions(), ...referenceAliasesValue, ...agentsValue] : store.index === 0 ? [...commandsValue] : [];
    if (!searchValue) {
      return [...nonFileOptions, ...fileOptions];
    }
    const fuzziedNonFiles = fuzzysort.go(stripFileLineRange(searchValue), nonFileOptions, {
      keys: [obj => stripFileLineRange((obj.value ?? obj.display).trimEnd()),
      // Match description for slash commands only; for "@" it surfaced unrelated items.
      ...(store.visible === "command" ? ["description"] : []), obj => obj.aliases?.join(" ") ?? ""],
      threshold: store.visible === "reference" ? 0.5 : 0,
      limit: 10,
      scoreFn: objResults => {
        const displayResult = objResults[0];
        let score = objResults.score;
        const prefix = store.visible === "reference" ? "@" : store.visible === "command" ? "/" : "";
        if (displayResult && displayResult.target.startsWith(prefix + searchValue)) {
          score *= 2;
        }
        const frecencyScore = objResults.obj.path ? frecency.getFrecency(objResults.obj.path) : 0;
        return score * (1 + frecencyScore);
      }
    }).map(arr => arr.obj);
    return [...fuzziedNonFiles, ...fileOptions].slice(0, 10);
  });
  createEffect(() => {
    filter();
    setStore("selected", 0);
    setConfirming(undefined);
  });
  function move(direction) {
    if (!store.visible) return;
    if (!options().length) return;
    moveTo(moveSelection(store.selected, {
      count: options().length,
      delta: direction,
      policy: "wrap"
    }));
  }
  function moveTo(next) {
    if (next !== store.selected) setConfirming(undefined);
    setStore("selected", next);
    if (!scroll) return;
    const offset = revealSelectionOffset(scroll.scrollTop, {
      count: options().length,
      limit: Math.min(height(), options().length),
      selected: next
    });
    if (offset === scroll.scrollTop) return;
    scroll.scrollBy(offset - scroll.scrollTop);
  }
  function syncSelectionWindow() {
    if (!scroll) return;
    const selected = reconcileSelectionWindow(store.selected, {
      count: options().length,
      limit: Math.min(height(), options().length),
      offset: scroll.scrollTop
    });
    if (selected === store.selected) return;
    setConfirming(undefined);
    setStore("selected", selected);
  }
  function select() {
    const selected = options()[store.selected];
    if (!selected) return;
    if (store.visible !== "directory") {
      hide(true);
      selected.onSelect?.();
      return;
    }
    selected.onSelect?.();
    setDismissedValue(props.input().plainText);
    hide(true);
  }
  function triggerDestructive() {
    const action = options()[store.selected]?.destructive;
    if (!action) return false;
    if (confirming() !== action.id) {
      setConfirming(action.id);
      return;
    }
    action.run();
    setStore("selected", Math.max(0, Math.min(store.selected, options().length - 2)));
    setConfirming(undefined);
  }
  function expandDirectory() {
    const selected = options()[store.selected];
    if (!selected) return;
    const input = props.input();
    const currentCursorOffset = input.cursorOffset;
    const displayText = (selected.value ?? selected.display).trimEnd();
    const selectedPath = displayText.startsWith("@") ? displayText.slice(1) : displayText;
    if (store.visible === "directory") {
      insertDirectory(selectedPath.endsWith(path.sep) ? selectedPath : selectedPath + path.sep);
      setStore("selected", 0);
      return;
    }
    input.cursorOffset = store.index;
    const startCursor = input.logicalCursor;
    input.cursorOffset = currentCursorOffset;
    const endCursor = input.logicalCursor;
    input.deleteRange(startCursor.row, startCursor.col, endCursor.row, endCursor.col);
    input.insertText("@" + selectedPath + "/");
    setStore("selected", 0);
  }
  Keymap.createLayer(() => ({
    mode: "autocomplete",
    target: props.input,
    enabled: () => Boolean(store.visible),
    bindings: ["prompt.queue"],
    commands: [{
      id: "prompt.autocomplete.prev",
      title: "Previous autocomplete item",
      group: "Autocomplete",
      run() {
        move(-1);
      }
    }, {
      id: "prompt.autocomplete.next",
      title: "Next autocomplete item",
      group: "Autocomplete",
      run() {
        move(1);
      }
    }, {
      id: "prompt.autocomplete.hide",
      title: "Hide autocomplete",
      group: "Autocomplete",
      run() {
        hide();
      }
    }, {
      id: "prompt.clear",
      title: "Dismiss autocomplete",
      group: "Autocomplete",
      run() {
        hide(true);
      }
    }, {
      id: "prompt.autocomplete.select",
      title: "Select autocomplete item",
      group: "Autocomplete",
      run() {
        select();
      }
    }, {
      id: "prompt.autocomplete.complete",
      title: "Complete autocomplete item",
      group: "Autocomplete",
      run() {
        const selected = options()[store.selected];
        if (selected?.isDirectory) {
          expandDirectory();
          return;
        }
        select();
      }
    }, {
      id: "prompt.autocomplete.destructive",
      title: "Confirm autocomplete action",
      group: "Autocomplete",
      bind: "ctrl+d",
      run: triggerDestructive
    }]
  }));
  function show(mode, index = props.input().cursorOffset) {
    setStore({
      visible: mode,
      index
    });
  }
  function hide(removeToken = false) {
    if (removeToken && store.visible === "command") {
      const input = props.input();
      const cursorOffset = input.cursorOffset;
      input.cursorOffset = store.index;
      const start = input.logicalCursor;
      input.cursorOffset = cursorOffset;
      const end = input.logicalCursor;
      input.deleteRange(start.row, start.col, end.row, end.col);
      // Sync the prompt store immediately since onContentChange is async
      props.setPrompt(draft => {
        draft.text = input.plainText;
      });
    }
    setConfirming(undefined);
    setStore("visible", false);
  }
  onMount(() => {
    const unsubscribeMention = editor.onMention(mention => {
      insertFileMention(mention);
    });
    onCleanup(() => {
      unsubscribeMention();
    });
    props.ref({
      get visible() {
        return store.visible;
      },
      completeQueueableCommand() {
        if (store.visible !== "command" || !options()[store.selected]?.queueable) return false;
        select();
        return true;
      },
      onInput(value) {
        if (dismissedValue() === value) return;
        setDismissedValue(undefined);
        const input = props.input();
        const offset = input.cursorOffset;
        const beforeCursor = input.getTextRange(0, offset);
        const argument = slashArgumentAutocomplete(beforeCursor, renderer.widthMethod, keymapCommands(), props.argumentAutocomplete);
        if (argument?.type === "directory") {
          show("directory", argument.index);
          return;
        }
        if (store.visible) {
          if (
          // Typed text before the trigger
          props.input().cursorOffset <= store.index ||
          // There is a space between the trigger and the cursor
          props.input().getTextRange(store.index, props.input().cursorOffset).match(/\s/)) {
            hide();
          }
          return;
        }

        // Check if autocomplete should reopen (e.g., after backspace deleted a space)
        if (offset === 0) return;
        const slash = slashTriggerIndex(beforeCursor, renderer.widthMethod);
        if (slash === 0) {
          show("command");
          setStore("index", slash);
          return;
        }

        // Check for "@" trigger - find the nearest "@" before cursor with no whitespace between
        const idx = mentionTriggerIndex(beforeCursor, renderer.widthMethod);
        if (idx !== undefined) {
          show("reference");
          setStore("index", idx);
        }
      }
    });
  });
  const height = createMemo(() => {
    const count = options().length || 1;
    if (!store.visible) return Math.min(10, count);
    positionTick();
    return Math.min(10, count, Math.max(1, props.anchor().y));
  });
  let scroll;
  onCleanup(() => scroll?.verticalScrollBar.off("change", syncSelectionWindow));
  const scrollAcceleration = createMemo(() => getScrollAcceleration(config));
  const emptyMessage = createMemo(() => {
    const fileSearch = visibleFiles();
    if (store.visible === "command") return "No matching commands";
    if (store.visible === "directory") {
      if (files.loading) return "Searching…";
      if (fileSearch.failed) return "Could not search directories. Keep typing to try again.";
      return "No matching directories";
    }
    if (files.loading) return "Searching…";
    if (fileSearch.failed) return "Could not search files. Keep typing to try again.";
    return "No matching files, agents, or references";
  });
  const emptyError = createMemo(() => store.visible === "reference" && !files.loading && visibleFiles().failed);
  // The scrollbox paints this under the classic design; new designs paint it per row.
  const rowBackground = () => newDesigns() ? theme.background.raised.high : undefined;
  const labels = {
    skill: "skill",
    agent: "agent",
    reference: "reference"
  };
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("scrollbox");
    _$insertNode(_el$, _el$2);
    _$setProp(_el$, "position", "absolute");
    _$setProp(_el$, "zIndex", 100);
    _$spread(_el$, _$mergeProps({
      get visible() {
        return store.visible !== false;
      },
      get top() {
        return position().y - height();
      },
      get left() {
        return position().x;
      },
      get width() {
        return position().width;
      }
    }, SplitBorder, {
      get border() {
        return _$memo(() => !!newDesigns())() ? ["right"] : SplitBorder.border;
      },
      get borderColor() {
        return theme.border.base;
      }
    }), true);
    _$use(r => {
      scroll?.verticalScrollBar.off("change", syncSelectionWindow);
      scroll = r;
      scroll.verticalScrollBar.on("change", syncSelectionWindow);
    }, _el$2);
    _$setProp(_el$2, "scrollbarOptions", {
      visible: false
    });
    _$insert(_el$2, _$createComponent(Index, {
      get each() {
        return options();
      },
      get fallback() {
        return _$createComponent(AutocompleteRail, {
          get enabled() {
            return newDesigns();
          },
          get children() {
            var _el$3 = _$createElement("box"),
              _el$4 = _$createElement("text");
            _$insertNode(_el$3, _el$4);
            _$setProp(_el$3, "paddingLeft", 1);
            _$setProp(_el$3, "paddingRight", 1);
            _$insert(_el$4, (() => {
              var _c$ = _$memo(() => !!newDesigns());
              return () => _c$() ? Locale.truncate(emptyMessage(), Math.max(1, position().width - 4)) : emptyMessage();
            })());
            _$effect(_p$ => {
              var _v$4 = newDesigns() ? 1 : undefined,
                _v$5 = rowBackground(),
                _v$6 = emptyError() ? theme.text.feedback.error.base : theme.text.muted,
                _v$7 = newDesigns() ? "none" : undefined;
              _v$4 !== _p$.e && (_p$.e = _$setProp(_el$3, "flexGrow", _v$4, _p$.e));
              _v$5 !== _p$.t && (_p$.t = _$setProp(_el$3, "backgroundColor", _v$5, _p$.t));
              _v$6 !== _p$.a && (_p$.a = _$setProp(_el$4, "fg", _v$6, _p$.a));
              _v$7 !== _p$.o && (_p$.o = _$setProp(_el$4, "wrapMode", _v$7, _p$.o));
              return _p$;
            }, {
              e: undefined,
              t: undefined,
              a: undefined,
              o: undefined
            });
            return _el$3;
          }
        });
      },
      children: (option, index) => {
        const destructive = () => option().destructive;
        const label = () => {
          const kind = option().kind;
          return kind ? labels[kind] : undefined;
        };
        const contentWidth = () => {
          const text = label();
          return Math.max(1, position().width - 4 - (text ? stringWidth(text) + 2 : 0));
        };
        const confirmingAction = () => {
          const action = destructive();
          return action !== undefined && action.id === confirming();
        };
        return _$createComponent(AutocompleteRail, {
          get enabled() {
            return newDesigns();
          },
          get color() {
            return _$memo(() => !!confirmingAction())() ? theme.text.feedback.error.base : _$memo(() => index === store.selected)() ? theme.text.formfield.focused : undefined;
          },
          get children() {
            var _el$5 = _$createElement("box"),
              _el$6 = _$createElement("text");
            _$insertNode(_el$5, _el$6);
            _$setProp(_el$5, "paddingLeft", 1);
            _$setProp(_el$5, "paddingRight", 1);
            _$setProp(_el$5, "flexDirection", "row");
            _$setProp(_el$5, "onMouseMove", () => moveTo(index));
            _$setProp(_el$5, "onMouseDown", () => moveTo(index));
            _$setProp(_el$5, "onMouseUp", () => select());
            _$setProp(_el$6, "flexShrink", 0);
            _$setProp(_el$6, "wrapMode", "none");
            _$insert(_el$6, () => Locale.truncateMiddle(confirmingAction() ? destructive()?.confirm ?? "" : option().display, contentWidth()));
            _$insert(_el$5, _$createComponent(Show, {
              get when() {
                return _$memo(() => !!!confirmingAction())() && option().description;
              },
              get children() {
                var _el$7 = _$createElement("text");
                _$setProp(_el$7, "wrapMode", "none");
                _$setProp(_el$7, "flexShrink", 1);
                _$setProp(_el$7, "minWidth", 0);
                _$insert(_el$7, () => " " + option().description?.replace(/\s+/g, " ").trim());
                _$effect(_$p => _$setProp(_el$7, "fg", index === store.selected ? theme.text.action.primary.focused : theme.text.muted, _$p));
                return _el$7;
              }
            }), null);
            _$insert(_el$5, _$createComponent(Show, {
              get when() {
                return _$memo(() => !!!confirmingAction())() && label();
              },
              get children() {
                return [(() => {
                  var _el$8 = _$createElement("box");
                  _$setProp(_el$8, "flexGrow", 1);
                  _$setProp(_el$8, "minWidth", 2);
                  return _el$8;
                })(), (() => {
                  var _el$9 = _$createElement("text");
                  _$setProp(_el$9, "flexShrink", 0);
                  _$insert(_el$9, label);
                  _$effect(_$p => _$setProp(_el$9, "fg", index === store.selected ? theme.text.action.primary.focused : theme.text.muted, _$p));
                  return _el$9;
                })()];
              }
            }), null);
            _$effect(_p$ => {
              var _v$8 = newDesigns() ? 1 : undefined,
                _v$9 = confirmingAction() ? theme.background.action.destructive.focused : index === store.selected ? theme.background.action.primary.focused : rowBackground(),
                _v$0 = confirmingAction() ? theme.text.action.destructive.focused : index === store.selected ? theme.text.action.primary.focused : theme.text.base;
              _v$8 !== _p$.e && (_p$.e = _$setProp(_el$5, "flexGrow", _v$8, _p$.e));
              _v$9 !== _p$.t && (_p$.t = _$setProp(_el$5, "backgroundColor", _v$9, _p$.t));
              _v$0 !== _p$.a && (_p$.a = _$setProp(_el$6, "fg", _v$0, _p$.a));
              return _p$;
            }, {
              e: undefined,
              t: undefined,
              a: undefined
            });
            return _el$5;
          }
        });
      }
    }));
    _$effect(_p$ => {
      var _v$ = newDesigns() ? undefined : theme.background.raised.high,
        _v$2 = height(),
        _v$3 = scrollAcceleration();
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "backgroundColor", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "height", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$2, "scrollAcceleration", _v$3, _p$.a));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined
    });
    return _el$;
  })();
}

// Under new designs the popup's left border is drawn per row, so the selected row's segment
// becomes the selection bar, matching dialog rows. `color` overrides the border color.
function AutocompleteRail(props) {
  const theme = useTheme();
  return _$createComponent(Show, {
    get when() {
      return props.enabled;
    },
    get fallback() {
      return props.children;
    },
    get children() {
      var _el$0 = _$createElement("box"),
        _el$1 = _$createElement("text");
      _$insertNode(_el$0, _el$1);
      _$setProp(_el$0, "flexDirection", "row");
      _$insertNode(_el$1, _$createTextNode(`┃`));
      _$setProp(_el$1, "width", 1);
      _$setProp(_el$1, "flexShrink", 0);
      _$insert(_el$0, () => props.children, null);
      _$effect(_$p => _$setProp(_el$1, "fg", props.color ?? theme.border.base, _$p));
      return _el$0;
    }
  });
}