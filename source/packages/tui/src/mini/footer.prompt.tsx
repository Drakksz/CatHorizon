import { use as _$use } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
// Prompt composer and its state machine for direct interactive mode.
//
// createPromptState() wires keymap command layers, history navigation, and
// `@` autocomplete for files, subagents, and project references.
// It produces a PromptState that RunPromptBody renders as a slim single-line
// composer while the footer view renders any active menus below it.
/** @jsxImportSource @opentui/solid */
import { StyledText, decodePasteBytes, fg, measureEditText, stripAnsiSequences } from "@opentui/core";
import { useRenderer, useTerminalDimensions } from "@opentui/solid";
import { normalizePromptContent } from "../prompt/content";
import { deduplicatePromptImages, promptAttachmentLabel } from "../prompt/attachment";
import { resolvePastedAttachments } from "../component/prompt/local-attachment";
import { createTuiClipboard } from "../clipboard";
import fuzzysort from "fuzzysort";
import path from "path";
import { pathToFileURL } from "node:url";
import { For, Show, createEffect, createMemo, createResource, createSignal, onCleanup, onMount } from "solid-js";
import { stringWidth } from "../util/string-width";
import { errorMessage } from "../util/error";
import { createPromptHistory, EXIT_COMMANDS, isExitCommand, isCompactCommand, mentionTriggerIndex, slashTriggerIndex, isNewCommand, movePromptHistory, promptCopy, pushPromptHistory } from "./prompt.shared";
import { parseFileLineRange, parseSlashHead, stripFileLineRange } from "../prompt/parse";
import { Keymap } from "../context/keymap";
import { realignEditorPromptParts, resolveEditorSlashValue } from "./prompt.editor";
import { FOOTER_COMPACT_WIDTH, FOOTER_MENU_ROWS, createFooterMenuState } from "./footer.menu";
import { EmptyBorder } from "../ui/border";
const AUTOCOMPLETE_ROWS = FOOTER_MENU_ROWS;
export const TEXTAREA_MIN_ROWS = 1;
const TEXTAREA_MAX_ROWS = 6;
export const PROMPT_MAX_ROWS = TEXTAREA_MAX_ROWS + AUTOCOMPLETE_ROWS;
export function footerPromptLayout(height, lines = TEXTAREA_MIN_ROWS, options = 0, statusRows = 1, images = false) {
  const padding = height >= PROMPT_MAX_ROWS + 4 ? 1 : 0;
  // Reserve status and, where possible, one transcript row.
  const available = Math.max(1, height - 1 - statusRows - padding * 2);
  const preview = images && options === 0 ? Math.min(4, available - Math.min(TEXTAREA_MAX_ROWS, Math.max(1, lines))) : 0;
  const imageRows = preview >= 3 ? preview : 0;
  const textarea = Math.max(1, Math.min(TEXTAREA_MAX_ROWS, available - imageRows - (options > 0 ? 1 : 0)));
  const rows = Math.min(textarea, Math.max(1, lines));
  const menu = options > 0 ? Math.max(1, Math.min(AUTOCOMPLETE_ROWS, options, available - rows)) : 0;
  return {
    padding,
    textarea,
    menu,
    images: imageRows,
    rows: rows + menu + imageRows
  };
}
function emptyPrompt(shell) {
  return shell ? {
    text: "",
    parts: [],
    mode: "shell"
  } : {
    text: "",
    parts: []
  };
}
function parseSlashCommand(text, commands) {
  const head = parseSlashHead(text);
  if (!head || head.name.length === 0) {
    return {
      type: "none"
    };
  }
  if (!commands) {
    return {
      type: "pending"
    };
  }
  const item = commands.find(entry => entry.name === head.name);
  if (!item) {
    return {
      type: "none"
    };
  }
  return {
    type: "command",
    command: {
      name: head.name,
      arguments: head.arguments,
      ...(item.source ? {
        source: item.source
      } : {})
    }
  };
}
export function selectedCommand(text, command) {
  if (!command) {
    return;
  }
  const head = parseSlashHead(text);
  if (!head || head.name !== command.name) {
    return;
  }
  return {
    name: command.name,
    arguments: head.arguments,
    ...(command.source ? {
      source: command.source
    } : {})
  };
}
export function RunPromptBody(props) {
  const renderer = useRenderer();
  let area;
  let pasteTick;
  const refreshPasteLayout = () => {
    if (pasteTick) {
      clearTimeout(pasteTick);
    }
    pasteTick = setTimeout(() => {
      pasteTick = undefined;
      if (!area || area.isDestroyed) {
        return;
      }

      // Paste can leave the textarea layout stale until the next edit.
      area.invalidateIntrinsicSize();
      renderer.requestRender();
      void renderer.idle().then(() => {
        if (!area || area.isDestroyed) {
          return;
        }
        props.onContentChange();
      }).catch(() => {});
    }, 0);
  };
  onMount(() => {
    props.bind(area);
  });
  onCleanup(() => {
    if (pasteTick) {
      clearTimeout(pasteTick);
    }
    props.bind(undefined);
  });
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box"),
      _el$7 = _$createElement("textarea");
    _$insertNode(_el$, _el$2);
    _$setProp(_el$, "width", "100%");
    _$insertNode(_el$2, _el$7);
    _$setProp(_el$2, "border", ["left"]);
    _$setProp(_el$2, "paddingLeft", 1);
    _$setProp(_el$2, "paddingRight", 2);
    _$insert(_el$2, _$createComponent(Show, {
      get when() {
        return props.layout().images > 0;
      },
      get children() {
        var _el$3 = _$createElement("box");
        _$setProp(_el$3, "width", "100%");
        _$setProp(_el$3, "flexDirection", "row");
        _$setProp(_el$3, "gap", 1);
        _$insert(_el$3, _$createComponent(For, {
          get each() {
            return props.images().slice(0, 3).map(image => image.uri);
          },
          children: (image, index) => {
            const [failed, setFailed] = createSignal(false);
            return (() => {
              var _el$8 = _$createElement("box");
              _$setProp(_el$8, "height", "100%");
              _$setProp(_el$8, "flexShrink", 1);
              _$insert(_el$8, _$createComponent(Show, {
                get when() {
                  return !failed();
                },
                get fallback() {
                  return (() => {
                    var _el$0 = _$createElement("text");
                    _$insertNode(_el$0, _$createTextNode(`No preview`));
                    _$effect(_$p => _$setProp(_el$0, "fg", props.theme().muted, _$p));
                    return _el$0;
                  })();
                },
                get children() {
                  var _el$9 = _$createElement("image");
                  _$setProp(_el$9, "source", image);
                  _$setProp(_el$9, "fit", "fit");
                  _$setProp(_el$9, "protocol", "auto");
                  _$setProp(_el$9, "width", "100%");
                  _$setProp(_el$9, "height", "100%");
                  _$setProp(_el$9, "onError", () => setFailed(true));
                  _$effect(_$p => _$setProp(_el$9, "id", `mini-prompt-image-${index()}`, _$p));
                  return _el$9;
                }
              }));
              _$effect(_$p => _$setProp(_el$8, "width", props.layout().images * 2, _$p));
              return _el$8;
            })();
          }
        }), null);
        _$insert(_el$3, _$createComponent(Show, {
          get when() {
            return props.images().length > 3;
          },
          get children() {
            var _el$4 = _$createElement("text"),
              _el$5 = _$createTextNode(`+`),
              _el$6 = _$createTextNode(` more`);
            _$insertNode(_el$4, _el$5);
            _$insertNode(_el$4, _el$6);
            _$setProp(_el$4, "wrapMode", "none");
            _$setProp(_el$4, "truncate", true);
            _$insert(_el$4, () => props.images().length - 3, _el$6);
            _$effect(_$p => _$setProp(_el$4, "fg", props.theme().muted, _$p));
            return _el$4;
          }
        }), null);
        _$effect(_$p => _$setProp(_el$3, "height", props.layout().images, _$p));
        return _el$3;
      }
    }), _el$7);
    _$use(next => {
      area = next;
    }, _el$7);
    _$setProp(_el$7, "width", "100%");
    _$setProp(_el$7, "minHeight", 1);
    _$setProp(_el$7, "wrapMode", "word");
    _$setProp(_el$7, "onPaste", event => {
      void props.onPaste(event).finally(refreshPasteLayout);
    });
    _$effect(_p$ => {
      var _v$ = props.layout().padding,
        _v$2 = props.layout().padding,
        _v$3 = props.rail(),
        _v$4 = {
          ...EmptyBorder,
          vertical: props.mono ? "|" : "┃"
        },
        _v$5 = props.onSizeChange,
        _v$6 = props.layout().textarea,
        _v$7 = props.placeholder(),
        _v$8 = props.theme().muted,
        _v$9 = props.theme().text,
        _v$0 = props.theme().text,
        _v$1 = props.background(),
        _v$10 = props.background(),
        _v$11 = props.theme().text,
        _v$12 = props.cursorStyle,
        _v$13 = props.onSubmit,
        _v$14 = props.onKeyDown,
        _v$15 = props.onContentChange;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "paddingTop", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "paddingBottom", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$2, "borderColor", _v$3, _p$.a));
      _v$4 !== _p$.o && (_p$.o = _$setProp(_el$2, "customBorderChars", _v$4, _p$.o));
      _v$5 !== _p$.i && (_p$.i = _$setProp(_el$2, "onSizeChange", _v$5, _p$.i));
      _v$6 !== _p$.n && (_p$.n = _$setProp(_el$7, "maxHeight", _v$6, _p$.n));
      _v$7 !== _p$.s && (_p$.s = _$setProp(_el$7, "placeholder", _v$7, _p$.s));
      _v$8 !== _p$.h && (_p$.h = _$setProp(_el$7, "placeholderColor", _v$8, _p$.h));
      _v$9 !== _p$.r && (_p$.r = _$setProp(_el$7, "textColor", _v$9, _p$.r));
      _v$0 !== _p$.d && (_p$.d = _$setProp(_el$7, "focusedTextColor", _v$0, _p$.d));
      _v$1 !== _p$.l && (_p$.l = _$setProp(_el$7, "backgroundColor", _v$1, _p$.l));
      _v$10 !== _p$.u && (_p$.u = _$setProp(_el$7, "focusedBackgroundColor", _v$10, _p$.u));
      _v$11 !== _p$.c && (_p$.c = _$setProp(_el$7, "cursorColor", _v$11, _p$.c));
      _v$12 !== _p$.w && (_p$.w = _$setProp(_el$7, "cursorStyle", _v$12, _p$.w));
      _v$13 !== _p$.m && (_p$.m = _$setProp(_el$7, "onSubmit", _v$13, _p$.m));
      _v$14 !== _p$.f && (_p$.f = _$setProp(_el$7, "onKeyDown", _v$14, _p$.f));
      _v$15 !== _p$.y && (_p$.y = _$setProp(_el$7, "onContentChange", _v$15, _p$.y));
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
      y: undefined
    });
    return _el$;
  })();
}
export function createPromptState(input) {
  const renderer = useRenderer();
  const term = useTerminalDimensions();
  const [lines, setLines] = createSignal(TEXTAREA_MIN_ROWS);
  const [statusRows, setStatusRows] = createSignal(1);
  const [shell, setShell] = createSignal(false);
  const placeholder = createMemo(() => {
    if (shell()) {
      return new StyledText([fg(input.theme().muted)('Run a command… "git status"')]);
    }
    if (!input.state().first) {
      return "";
    }
    return new StyledText([fg(input.theme().muted)(`Ask anything, / for commands, @ for context${input.mono() ? "..." : "…"}`)]);
  });
  let history = createPromptHistory(input.history?.());
  createEffect(() => {
    history = createPromptHistory(input.history?.());
  });
  let draft = {
    text: "",
    parts: []
  };
  let draftCursor = 0;
  let stash = {
    text: "",
    parts: []
  };
  let area;
  const measure = text => measureEditText(text, {
    widthMethod: renderer.widthMethod
  });
  let tick = false;
  let prev = input.view();
  let type = 0;
  let parts = [];
  let marks = new Map();
  const [draftParts, setDraftParts] = createSignal([]);
  const attachments = createMemo(() => draftParts().flatMap(part => part.type === "file" ? [{
    uri: part.url,
    name: part.filename,
    description: part.description,
    mention: part.source?.text ? {
      start: part.source.text.start,
      end: part.source.text.end,
      text: part.source.text.value
    } : undefined
  }] : []));
  const images = createMemo(() => (deduplicatePromptImages(attachments()) ?? []).filter(file => file.uri.startsWith("data:image/")));
  let clipboard;
  let pasteQueue;
  let applyingPaste = false;
  let disposed = false;
  let revision = 0;
  const [mode, setMode] = createSignal(false);
  const [at, setAt] = createSignal(0);
  const [query, setQuery] = createSignal("");
  const visible = createMemo(() => mode() !== false);
  const setShellMode = value => {
    revision += 1;
    setShell(value);
    draft = value ? {
      ...draft,
      mode: "shell"
    } : {
      text: draft.text,
      parts: structuredClone(draft.parts)
    };
  };
  const width = createMemo(() => Math.max(0, input.width() - (input.width() < FOOTER_COMPACT_WIDTH ? 2 : 4)));
  const agents = createMemo(() => {
    return input.agents().filter(item => !item.hidden && item.mode !== "primary").map(item => ({
      kind: "mention",
      display: "@" + item.name,
      value: item.id,
      part: {
        type: "agent",
        name: item.id,
        source: {
          start: 0,
          end: 0,
          value: ""
        }
      }
    }));
  });
  const references = createMemo(() => {
    return input.references().map(item => ({
      kind: "mention",
      display: "@" + item.name,
      value: item.name,
      description: item.description ?? (item.source.type === "git" ? item.source.repository : item.source.path),
      part: {
        type: "file",
        mime: "application/x-directory",
        filename: item.name,
        url: pathToFileURL(item.path).href,
        source: {
          type: "file",
          path: item.name,
          text: {
            start: 0,
            end: 0,
            value: ""
          }
        }
      }
    }));
  });
  const [fileResults] = createResource(query, async value => {
    if (!visible() || mode() !== "mention") {
      return [];
    }
    const next = parseFileLineRange(value);
    const list = await input.findFiles(next.base);
    return list.map(item => {
      const url = pathToFileURL(path.resolve(input.directory(), item));
      let filename = item;
      if (next.lineRange && !item.endsWith("/")) {
        filename = `${item}#${next.lineRange.startLine}${next.lineRange.endLine ? `-${next.lineRange.endLine}` : ""}`;
        url.searchParams.set("start", String(next.lineRange.startLine));
        if (next.lineRange.endLine !== undefined) {
          url.searchParams.set("end", String(next.lineRange.endLine));
        }
      }
      return {
        kind: "mention",
        display: "@" + filename,
        value: filename,
        directory: item.endsWith("/"),
        part: {
          type: "file",
          mime: item.endsWith("/") ? "application/x-directory" : "text/plain",
          filename,
          url: url.href,
          source: {
            type: "file",
            path: item,
            text: {
              start: 0,
              end: 0,
              value: ""
            }
          }
        }
      };
    });
  }, {
    initialValue: []
  });
  const files = createMemo(() => fileResults().map(item => {
    const parts = item.value.split("/");
    const paths = parts.slice(0, item.directory ? -1 : undefined).map((_, index) => "@" + parts.slice(index).join("/"));
    return {
      ...item,
      display: paths.find(value => stringWidth(value) <= width()) ?? paths.at(-1) ?? item.display
    };
  }));
  const mentionOptions = createMemo(() => [...agents(), ...files(), ...references()]);
  const slashOptions = createMemo(() => {
    const builtins = [{
      kind: "slash",
      action: "editor",
      name: "editor",
      display: "/editor",
      description: "compose in your external editor"
    }, {
      kind: "slash",
      action: "settings",
      name: "settings",
      display: "/settings",
      description: "configure Mini transcript output"
    }, {
      kind: "slash",
      name: "new",
      display: "/new",
      description: "start a new session"
    }, {
      kind: "slash",
      name: "compact",
      display: "/compact",
      description: "compact older session context to free space"
    }, ...EXIT_COMMANDS.map(name => ({
      kind: "slash",
      name,
      display: `/${name}`,
      description: "close CatHorizon"
    }))];
    const hidden = new Set(builtins.map(item => item.name));
    return [...(input.commands() ?? []).filter(item => !hidden.has(item.name)).map(item => ({
      kind: "slash",
      name: item.name,
      display: `/${item.name}${item.source === "mcp" ? ":mcp" : ""}`,
      description: item.description
    })), ...builtins].sort((a, b) => a.display.localeCompare(b.display));
  });
  const options = createMemo(() => {
    const mixed = mode() === "slash" ? slashOptions() : mentionOptions();
    if (!query()) {
      return mixed;
    }
    const next = stripFileLineRange(query());
    if (mode() === "mention") {
      return [...fuzzysort.go(next, agents(), {
        keys: ["value", "display", "description"]
      }).map(item => item.obj), ...files(), ...fuzzysort.go(next, references(), {
        keys: ["value", "display", "description"]
      }).map(item => item.obj)];
    }
    return fuzzysort.go(next, mixed, {
      keys: [item => (item.kind === "mention" ? item.value : item.name).trimEnd(), "display", "description"]
    }).map(item => item.obj);
  });
  const layout = createMemo(() => {
    term();
    return footerPromptLayout(renderer.terminalHeight, lines(), visible() ? Math.max(1, options().length) : 0, statusRows(), input.imagePreview === true && !input.mono() && !shell() && images().length > 0);
  });
  const menu = createFooterMenuState({
    count: () => options().length,
    limit: () => Math.max(1, layout().menu)
  });
  const hide = () => {
    setMode(false);
    setQuery("");
    menu.reset();
  };
  const syncRows = () => {
    if (!area || area.isDestroyed) {
      return;
    }
    setLines(Math.max(area.lineCount, area.virtualLineCount));
    input.onRows(layout().rows);
  };
  const scheduleRows = () => {
    if (tick) {
      return;
    }
    tick = true;
    queueMicrotask(() => {
      tick = false;
      syncRows();
    });
  };
  const syncParts = () => {
    if (!area || area.isDestroyed || type === 0) {
      return;
    }
    const next = parts.map(part => part.type === "file" && !part.source?.text ? part : undefined);
    let tracked = 0;
    for (const item of area.extmarks.getAllForTypeId(type)) {
      const idx = marks.get(item.id);
      if (idx === undefined) {
        continue;
      }
      const part = parts[idx];
      if (!part) {
        continue;
      }
      const text = area.getTextRange(item.start, item.end);
      const prev = part.type === "agent" ? part.source?.value ?? "@" + part.name : part.type === "skill" ? part.source?.value ?? "/" + part.id : part.source?.text.value ?? "@" + (part.filename ?? "");
      if (text !== prev) {
        continue;
      }
      const copy = structuredClone(part);
      if (copy.type === "agent" || copy.type === "skill") {
        copy.source = {
          start: item.start,
          end: item.end,
          value: text
        };
      }
      if (copy.type === "file" && copy.source?.text) {
        copy.source.text.start = item.start;
        copy.source.text.end = item.end;
        copy.source.text.value = text;
      }
      tracked += 1;
      next[idx] = copy;
    }
    const retained = next.filter(part => part !== undefined);
    const stale = tracked !== marks.size || retained.length !== parts.length;
    parts = retained;
    if (stale) {
      restoreParts(retained);
    }
  };
  const clearParts = () => {
    if (area && !area.isDestroyed) {
      area.extmarks.clear();
    }
    parts = [];
    marks = new Map();
    setDraftParts([]);
  };
  const restoreParts = value => {
    clearParts();
    parts = value.filter(item => item.type === "file" || item.type === "agent" || item.type === "skill").map(item => structuredClone(item));
    setDraftParts(parts);
    if (!area || area.isDestroyed || type === 0) {
      return;
    }
    const box = area;
    parts.forEach((item, idx) => {
      const start = item.type === "file" ? item.source?.text.start : item.source?.start;
      const end = item.type === "file" ? item.source?.text.end : item.source?.end;
      if (start === undefined || end === undefined) {
        return;
      }
      const id = box.extmarks.create({
        start,
        end,
        virtual: true,
        typeId: type
      });
      marks.set(id, idx);
    });
  };
  const restore = (value, cursor = Infinity) => {
    revision += 1;
    draft = promptCopy(value);
    draftCursor = cursor;
    setShell(value.mode === "shell");
    if (!area || area.isDestroyed) {
      return;
    }
    hide();
    area.setText(value.text);
    restoreParts(value.parts);
    area.cursorOffset = Math.min(cursor, measure(value.text));
    scheduleRows();
    area.focus();
  };
  const resetDraft = () => {
    revision += 1;
    if (area && !area.isDestroyed) {
      area.setText("");
    }
    clearParts();
    hide();
    draft = emptyPrompt(shell());
    draftCursor = 0;
    if (!area || area.isDestroyed) {
      return;
    }
    scheduleRows();
    area.focus();
  };
  const refresh = () => {
    if (!area || area.isDestroyed) {
      return;
    }
    const cursor = area.cursorOffset;
    const beforeCursor = area.getTextRange(0, cursor);
    const slashAt = slashTriggerIndex(beforeCursor, renderer.widthMethod);
    const slash = slashAt === undefined ? undefined : {
      at: slashAt,
      value: area.getTextRange(slashAt + 1, cursor)
    };
    if (mode() === "slash") {
      if (slash === undefined) {
        hide();
        return;
      }
      setAt(slash.at);
      setQuery(slash.value);
      return;
    }
    if (slash !== undefined) {
      setAt(slash.at);
      menu.reset();
      setMode("slash");
      setQuery(slash.value);
      return;
    }
    if (visible() && mode() === "mention") {
      const query = area.getTextRange(at(), cursor);
      if (cursor <= at() || /\s/.test(query)) {
        hide();
        return;
      }
      setQuery(area.getTextRange(at() + 1, cursor));
      return;
    }
    if (cursor === 0) {
      return;
    }
    const idx = mentionTriggerIndex(beforeCursor, renderer.widthMethod);
    if (idx !== undefined) {
      setAt(idx);
      menu.reset();
      setMode("mention");
      setQuery(area.getTextRange(idx + 1, cursor));
    }
  };
  const bind = next => {
    if (area === next) {
      return;
    }
    if (area && !area.isDestroyed) {
      draftCursor = area.cursorOffset;
      area.off("line-info-change", scheduleRows);
    }
    area = next;
    if (!area || area.isDestroyed) {
      return;
    }
    if (type === 0) {
      type = area.extmarks.registerType("run-direct-prompt-part");
    }
    area.on("line-info-change", scheduleRows);
    queueMicrotask(() => {
      if (!area || area.isDestroyed || !input.prompt()) {
        return;
      }
      restore(draft, draftCursor);
      refresh();
    });
  };
  const syncDraft = () => {
    if (!area || area.isDestroyed) {
      return;
    }
    syncParts();
    setDraftParts(parts);
    const command = shell() ? undefined : selectedCommand(area.plainText, draft.command);
    draft = shell() ? {
      text: area.plainText,
      parts: structuredClone(parts),
      mode: "shell"
    } : {
      text: area.plainText,
      parts: structuredClone(parts),
      ...(command ? {
        command
      } : {})
    };
  };
  const pasteAttachment = file => {
    if (!area || area.isDestroyed) return;
    syncDraft();
    const value = promptAttachmentLabel(attachments(), {
      uri: file.uri,
      name: file.filename
    });
    area.insertText(value + " ");
    const end = area.cursorOffset - 1;
    const start = end - measure(value);
    const id = area.extmarks.create({
      start,
      end,
      virtual: true,
      typeId: type
    });
    marks.set(id, parts.length);
    parts.push({
      type: "file",
      url: file.uri,
      filename: file.filename,
      mime: file.uri.slice(5, file.uri.indexOf(";")),
      source: {
        type: "file",
        text: {
          start,
          end,
          value
        }
      }
    });
    syncDraft();
  };
  const paste = text => {
    const next = (pasteQueue ?? Promise.resolve()).then(async () => {
      const target = area;
      if (disposed || !target || target.isDestroyed || !input.prompt()) return;
      const before = revision;
      const changed = () => disposed || area !== target || target.isDestroyed || revision !== before || !input.prompt();
      const content = text === undefined ? await (input.clipboard ?? (clipboard ??= createTuiClipboard(renderer))).read() : {
        mime: "text/plain",
        data: text
      };
      if (!content || changed()) return;
      const image = content.mime.startsWith("image/");
      if (image && shell()) {
        input.onStatus("image attachments are unavailable in shell mode");
        return;
      }
      if (!image && content.mime !== "text/plain") return;
      const normalized = image ? content.data : stripAnsiSequences(content.data).replace(/\r\n?/g, "\n");
      const files = image ? [{
        type: "file",
        uri: `data:${content.mime};base64,${content.data}`,
        filename: "clipboard"
      }] : shell() ? undefined : await resolvePastedAttachments(normalized, process.platform);
      if (changed()) return;
      // A paste's own text edits must not cancel a submit waiting on that paste.
      applyingPaste = true;
      try {
        files?.forEach(file => {
          if (file.type === "file") {
            pasteAttachment(file);
            return;
          }
          target.insertText(file.content);
        });
        if (!files) target.insertText(normalized);
      } finally {
        applyingPaste = false;
      }
      hide();
      syncDraft();
      target.invalidateIntrinsicSize();
      renderer.requestRender();
      scheduleRows();
    }).catch(error => {
      revision += 1;
      if (!disposed) input.onStatus(errorMessage(error));
    }).finally(() => {
      if (pasteQueue === next) pasteQueue = undefined;
    });
    pasteQueue = next;
    return next;
  };
  const onPaste = event => {
    event.preventDefault();
    return paste(event.bytes.length ? decodePasteBytes(event.bytes) : undefined);
  };
  const push = value => {
    history = pushPromptHistory(history, value);
  };
  const move = (dir, event) => {
    if (!area || area.isDestroyed) {
      return false;
    }
    if (history.index === null && dir === -1) {
      stash = promptCopy(draft);
    }
    const next = movePromptHistory(history, dir, area.plainText, area.cursorOffset, renderer.widthMethod);
    if (!next.apply || next.text === undefined || next.cursor === undefined) {
      return false;
    }
    history = next.state;
    const value = next.state.index === null ? stash : next.state.items[next.state.index] ?? {
      text: next.text,
      parts: []
    };
    restore(value, next.cursor);
    event.preventDefault();
    return true;
  };
  const historyCommand = (dir, event) => {
    if (move(dir, event)) return;
    if (!area || area.isDestroyed) return false;
    const endOffset = measure(area.plainText);
    if (dir === -1) {
      if (area.cursorOffset === 0) return false;
      if (area.visualCursor.visualRow === 0) {
        area.cursorOffset = 0;
        return;
      }
      area.moveCursorUp();
      return;
    }
    const end = typeof area.height === "number" && Number.isFinite(area.height) && area.height > 0 ? area.height - 1 : Math.max(0, (area.virtualLineCount ?? 1) - 1);
    if (area.cursorOffset === endOffset) return false;
    if (area.visualCursor.visualRow === end) {
      area.cursorOffset = endOffset;
      return;
    }
    area.moveCursorDown();
  };
  const requestExit = () => {
    const text = area && !area.isDestroyed ? area.plainText : draft.text;
    revision += 1;
    if (input.prompt() && (text.length > 0 || draft.parts.some(part => part.type === "file"))) {
      input.onInputClear();
      resetDraft();
      return true;
    }
    return input.onExitRequest ? input.onExitRequest() : (input.onExit(), true);
  };
  const cancelAutocomplete = () => {
    if (!area || area.isDestroyed) {
      return;
    }
    const cursor = area.cursorOffset;
    const startOffset = at();
    area.cursorOffset = startOffset;
    const start = area.logicalCursor;
    area.cursorOffset = cursor;
    const end = area.logicalCursor;
    area.deleteRange(start.row, start.col, end.row, end.col);
    area.cursorOffset = startOffset;
    hide();
    syncDraft();
    scheduleRows();
    area.focus();
  };
  const openEditor = async inputValue => {
    input.onInputClear();
    syncDraft();
    hide();
    const current = promptCopy(draft);
    try {
      const content = await input.onEditorOpen({
        value: inputValue?.value ?? current.text
      });
      if (content === undefined) {
        return;
      }
      const normalized = normalizePromptContent(content);
      restore({
        text: normalized,
        parts: realignEditorPromptParts(normalized, current.parts, renderer.widthMethod),
        ...(current.mode ? {
          mode: current.mode
        } : {}),
        ...(current.command ? {
          command: current.command
        } : {})
      });
    } catch {
      restore(current);
      input.onStatus("failed to open editor");
    }
  };
  const select = (item, delivery = "steer") => {
    const next = item ?? options()[menu.selected()];
    if (!next || !area || area.isDestroyed) {
      return;
    }
    if (next.kind === "slash") {
      if (next.action === "editor") {
        void openEditor({
          value: resolveEditorSlashValue(area.plainText)
        });
        return;
      }
      if (next.action === "settings" && !shell()) {
        cancelAutocomplete();
        input.onSettings();
        return;
      }
      const cursor = area.cursorOffset;
      const head = parseSlashHead(area.plainText);
      const local = !shell() && (next.name === "new" || isExitCommand(`/${next.name}`));
      const separator = !shell() && !local && head && /\s/.test(area.plainText[head.end] ?? "") ? "" : " ";
      const text = `/${next.name}${separator}`;
      area.cursorOffset = 0;
      const start = area.logicalCursor;
      area.cursorOffset = shell() || !head ? cursor : measure(local ? area.plainText : area.plainText.slice(0, head.end));
      const end = area.logicalCursor;
      area.deleteRange(start.row, start.col, end.row, end.col);
      area.insertText(text);
      area.cursorOffset = measure(text);
      hide();
      syncDraft();
      if (!shell()) {
        submitPrompt(promptCopy(draft), delivery);
        return;
      }
      scheduleRows();
      area.focus();
      return;
    }
    const cursor = area.cursorOffset;
    const append = "@" + next.value + (area.getTextRange(cursor, cursor + 1) === " " ? "" : " ");
    area.cursorOffset = at();
    const start = area.logicalCursor;
    area.cursorOffset = cursor;
    const end = area.logicalCursor;
    area.deleteRange(start.row, start.col, end.row, end.col);
    area.insertText(append);
    const text = "@" + next.value;
    const startOffset = at();
    const endOffset = startOffset + measure(text);
    const part = structuredClone(next.part);
    if (part.type === "agent") {
      part.source = {
        start: startOffset,
        end: endOffset,
        value: text
      };
    }
    if (part.type === "file" && part.source?.text) {
      part.source.text.start = startOffset;
      part.source.text.end = endOffset;
      part.source.text.value = text;
    }
    if (part.type === "file") {
      const prev = parts.findIndex(item => item.type === "file" && item.url === part.url);
      if (prev !== -1) {
        const mark = [...marks.entries()].find(item => item[1] === prev)?.[0];
        if (mark !== undefined) {
          area.extmarks.delete(mark);
        }
        parts = parts.filter((_, idx) => idx !== prev);
        marks = new Map([...marks.entries()].filter(item => item[0] !== mark).map(item => [item[0], item[1] > prev ? item[1] - 1 : item[1]]));
      }
    }
    const id = area.extmarks.create({
      start: startOffset,
      end: endOffset,
      virtual: true,
      typeId: type
    });
    marks.set(id, parts.length);
    parts.push(part);
    hide();
    syncDraft();
    scheduleRows();
    area.focus();
  };
  const expand = () => {
    const next = options()[menu.selected()];
    if (!next || next.kind !== "mention" || !next.directory || !area || area.isDestroyed) {
      return;
    }
    const cursor = area.cursorOffset;
    area.cursorOffset = at();
    const start = area.logicalCursor;
    area.cursorOffset = cursor;
    const end = area.logicalCursor;
    area.deleteRange(start.row, start.col, end.row, end.col);
    area.insertText("@" + next.value);
    syncDraft();
    refresh();
  };
  const baseBindingsEnabled = () => {
    const current = input.view();
    if (current === "command") return false;
    if (current === "skill") return false;
    if (current === "model") return false;
    if (current === "variant") return false;
    if (current === "settings") return false;
    if (current === "queued-menu") return false;
    if (current === "subagent-menu") return false;
    return true;
  };
  Keymap.createLayer(() => ({
    enabled: baseBindingsEnabled(),
    commands: [{
      id: "prompt.clear",
      title: "Clear prompt or exit",
      group: "Prompt",
      run() {
        if (requestExit()) return;
        return false;
      }
    }]
  }));
  Keymap.createLayer(() => ({
    enabled: input.prompt(),
    commands: [{
      id: "prompt.paste",
      title: "Paste",
      group: "Prompt",
      run: () => paste()
    }, {
      id: "session.interrupt",
      title: "Interrupt session",
      group: "Session",
      run() {
        if (input.onInterrupt()) return;
        return false;
      }
    }]
  }));
  Keymap.createLayer(() => ({
    priority: 1,
    enabled: input.prompt() && (!visible() || mode() === "slash"),
    commands: [{
      id: "prompt.queue",
      title: "Queue prompt",
      group: "Prompt",
      palette: true,
      run() {
        onSubmit("queue");
      }
    }]
  }));
  Keymap.createLayer(() => ({
    priority: 1,
    enabled: input.prompt() && !visible(),
    commands: [{
      id: "prompt.editor",
      title: "Open editor",
      group: "Prompt",
      run() {
        void openEditor();
      }
    }]
  }));
  Keymap.createLayer(() => ({
    priority: 1,
    enabled: input.prompt() && !visible(),
    commands: [{
      id: "prompt.history.previous",
      title: "Previous prompt history",
      group: "Prompt",
      run(_input, event) {
        if (!event) return false;
        return historyCommand(-1, event);
      }
    }, {
      id: "prompt.history.next",
      title: "Next prompt history",
      group: "Prompt",
      run(_input, event) {
        if (!event) return false;
        return historyCommand(1, event);
      }
    }]
  }));
  Keymap.createLayer(() => ({
    enabled: input.prompt() && !visible(),
    commands: [{
      bind: "!",
      title: "Shell mode",
      group: "Prompt",
      run() {
        if (shell()) return false;
        if (!area || area.isDestroyed) return false;
        if (area.cursorOffset !== 0) return false;
        setShellMode(true);
      }
    }]
  }));
  Keymap.createLayer(() => ({
    enabled: input.prompt() && shell() && !visible(),
    commands: [{
      bind: "escape",
      title: "Exit shell mode",
      group: "Prompt",
      run: () => setShellMode(false)
    }, {
      bind: "backspace",
      title: "Exit shell mode",
      group: "Prompt",
      run() {
        if (!area || area.isDestroyed) return false;
        if (area.cursorOffset !== 0) return false;
        setShellMode(false);
      }
    }]
  }));
  Keymap.createLayer(() => ({
    enabled: input.prompt() && visible(),
    commands: [{
      id: "prompt.autocomplete.prev",
      title: "Previous autocomplete item",
      group: "Autocomplete",
      run: () => menu.move(-1)
    }, {
      id: "prompt.autocomplete.next",
      title: "Next autocomplete item",
      group: "Autocomplete",
      run: () => menu.move(1)
    }, {
      id: "prompt.autocomplete.hide",
      title: "Hide autocomplete",
      group: "Autocomplete",
      run: cancelAutocomplete
    }, {
      id: "prompt.autocomplete.select",
      title: "Select autocomplete item",
      group: "Autocomplete",
      run() {
        if (mode() === "slash" && options().length === 0) {
          hide();
          return;
        }
        select();
      }
    }, {
      id: "prompt.autocomplete.complete",
      title: "Complete autocomplete item",
      group: "Autocomplete",
      run() {
        if (mode() === "slash" && options().length === 0) {
          hide();
          return;
        }
        const item = options()[menu.selected()];
        if (item?.kind === "mention" && item.directory) {
          expand();
          return;
        }
        select();
      }
    }]
  }));
  const onKeyDown = event => {
    if (input.state().phase === "idle" && event.name.toLowerCase() === "escape") {
      input.onInputClear();
    }
  };
  let submitting = false;
  const submitPrompt = (next, delivery = "steer") => {
    if (!area || area.isDestroyed) {
      draft = promptCopy(next);
      draftCursor = Infinity;
    }
    if (visible()) {
      if (mode() !== "slash" || options().length > 0) {
        select(undefined, delivery);
        return;
      }
      hide();
    }
    if (submitting) return;
    if (!next.text.trim() && !next.parts.some(part => part.type === "file")) {
      const queued = delivery === "steer" ? input.queuedPrompts()[0] : undefined;
      if (queued) {
        submitting = true;
        void input.onQueuedPromptSteer(queued.messageID).finally(() => {
          submitting = false;
        });
        return;
      }
      input.onStatus(input.state().phase === "running" ? "waiting for current response" : "empty prompt ignored");
      return;
    }
    const command = next.mode === "shell" ? undefined : selectedCommand(next.text, next.command);
    if (delivery === "queue" && (next.mode === "shell" || isNewCommand(next.text) || isCompactCommand(next.text) || isExitCommand(next.text) || next.text.trim().toLowerCase() === "/settings")) {
      input.onStatus("this prompt cannot be queued");
      return;
    }
    if (!command && next.mode !== "shell" && isExitCommand(next.text)) {
      input.onExit();
      return;
    }
    if (!command && next.mode !== "shell" && next.text.trim().toLowerCase() === "/settings") {
      resetDraft();
      input.onSettings();
      return;
    }
    const parsed = command || next.parts.some(part => part.type === "skill") || next.mode === "shell" || isNewCommand(next.text) ? undefined : parseSlashCommand(next.text, input.commands());
    if (parsed?.type === "pending") {
      input.onStatus("loading commands");
      return;
    }
    const submit = command ? {
      ...next,
      command,
      delivery
    } : parsed?.type === "command" ? {
      ...next,
      command: parsed.command,
      delivery
    } : {
      ...next,
      delivery
    };
    const shellMode = next.mode === "shell";
    submitting = true;
    resetDraft();
    queueMicrotask(async () => {
      try {
        if (await input.onSubmit(submit)) {
          push(next);
          if (shellMode) {
            setShellMode(false);
            draft = emptyPrompt(false);
          }
          return;
        }
        restore(next);
      } finally {
        submitting = false;
      }
    });
  };
  const onSubmit = (delivery = "steer") => {
    if (pasteQueue) {
      const before = revision;
      void pasteQueue.then(() => {
        if (revision === before) onSubmit(delivery);
      });
      return;
    }
    if (disposed || !input.prompt()) return;
    syncDraft();
    submitPrompt(promptCopy(draft), delivery);
  };
  const submitText = text => {
    submitPrompt({
      text,
      parts: []
    });
  };
  onCleanup(() => {
    disposed = true;
    void clipboard?.dispose().catch(() => {});
    if (area && !area.isDestroyed) {
      area.off("line-info-change", scheduleRows);
    }
  });
  createEffect(() => {
    setStatusRows(input.statusRows());
  });
  createEffect(() => {
    input.width();
    layout();
    if (input.prompt()) {
      scheduleRows();
    }
  });
  createEffect(() => {
    query();
    menu.reset();
  });
  createEffect(() => {
    input.state().phase;
    if (!input.prompt() || !area || area.isDestroyed || input.state().phase !== "idle") {
      return;
    }
    queueMicrotask(() => {
      if (!area || area.isDestroyed) {
        return;
      }
      area.focus();
    });
  });
  createEffect(() => {
    const kind = input.view();
    if (kind === prev) {
      return;
    }
    if (prev === "prompt") {
      syncDraft();
    }
    hide();
    prev = kind;
  });
  return {
    placeholder,
    shell,
    visible,
    options,
    selected: menu.selected,
    offset: menu.offset,
    rows: menu.rows,
    images,
    layout,
    requestExit,
    onSubmit: () => onSubmit(),
    submitText,
    openEditor,
    onKeyDown,
    onPaste,
    onContentChange: () => {
      if (!applyingPaste && area && area.plainText !== draft.text) revision += 1;
      input.onInputClear();
      syncDraft();
      refresh();
      scheduleRows();
    },
    onSizeChange: scheduleRows,
    current: () => {
      syncDraft();
      return promptCopy(draft);
    },
    replacePrompt: restore,
    bind
  };
}
