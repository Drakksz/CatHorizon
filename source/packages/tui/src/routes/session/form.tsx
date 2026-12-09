import { use as _$use } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createStore, unwrap } from "solid-js/store";
import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { usePaste, useRenderer, useTerminalDimensions } from "@opentui/solid";
import { decodePasteBytes, stripAnsiSequences, TextAttributes } from "@opentui/core";
import { openUrl } from "@opencode/util/open";
import { useTheme } from "../../context/theme";
import { useData } from "../../context/data";
import { useClipboard } from "../../context/clipboard";
import { SplitBorder } from "../../ui/border";
import { useDialog } from "../../ui/dialog";
import { useToast } from "../../ui/toast";
import { Keymap } from "../../context/keymap";
import { useInteractivity } from "../../context/interactivity";
import { useCursorStyle } from "../../config";
import { errorMessage } from "../../util/error";
import { formCustom, formDisplayValue, formInitialValues, formLabel, formRows, formSelected, formSetMultiselectCustom, formTextual, formToggleMultiselect, formValidateValue, isFormAnswerField } from "../../util/form";
export const FORM_MODE = "form";
function truncate(label, max) {
  return label.length > max ? label.slice(0, max - 1).trimEnd() + "…" : label;
}
// Holds in-progress answers per form across FormPrompt remounts, since the
// session route is keyed by sessionID and unmounts on tab switch. Mirrors
// component/prompt/draft-stash.ts: a draft is consumed on take.
const drafts = new Map();
export function FormPrompt(props) {
  const data = useData();
  const theme = useTheme();
  const renderer = useRenderer();
  const dimensions = useTerminalDimensions();
  const dialog = useDialog();
  const keymap = Keymap.use();
  const enabled = useInteractivity();
  const active = () => enabled() && dialog.stack.length === 0 && keymap.mode.current() === FORM_MODE;
  const cursorStyle = useCursorStyle();
  const clipboard = useClipboard();
  const toast = useToast();
  const configuredFields = props.form.fields.filter(isFormAnswerField);
  const initial = formInitialValues(props.form.fields);
  const draft = drafts.get(props.form.id);
  drafts.delete(props.form.id);
  const [tabHover, setTabHover] = createSignal(null);
  const [reviewContentHeight, setReviewContentHeight] = createSignal(0);
  const [store, setStore] = createStore(draft ?? {
    tab: 0,
    answers: initial.answers,
    custom: initial.custom,
    externalReady: {},
    selected: formSelected(configuredFields[0], configuredFields[0]?.default),
    editing: false,
    error: ""
  });
  let textarea;
  const [inputTarget, setInputTarget] = createSignal();
  let review;
  const message = createMemo(() => {
    const value = props.form.metadata?.["message"];
    return typeof value === "string" ? value : undefined;
  });
  const fields = createMemo(() => {
    const answers = {};
    return props.form.fields.filter(field => {
      if (field.type === "external") return true;
      const active = (field.when ?? []).every(when => {
        const value = answers[when.key];
        if (value === undefined) return false;
        const hit = Array.isArray(value) ? value.some(item => item === when.value) : value === when.value;
        return when.op === "eq" ? hit : !hit;
      });
      if (active) answers[field.key] = store.answers[field.key];
      return active;
    });
  });
  const single = createMemo(() => {
    const list = fields();
    if (list.length !== 1) return false;
    const field = list[0];
    if (field.type === "external") return false;
    return field.type === "boolean" || field.type === "string" && field.options !== undefined;
  });
  const tabs = createMemo(() => single() ? 1 : fields().length + 1);
  const tabbed = createMemo(() => {
    const width = fields().reduce((sum, item) => sum + truncate(formLabel(item), 24).length + 3, "Submit".length + 3);
    return width <= dimensions().width - 8;
  });
  const completed = item => {
    const value = store.answers[item.key];
    if (value === undefined) return false;
    if (item.type === "external") return value === true;
    return formValidateValue(item, value) === undefined;
  };
  const answered = createMemo(() => fields().filter(completed).length);
  const field = createMemo(() => fields()[store.tab]);
  const answerField = createMemo(() => {
    const current = field();
    return current && isFormAnswerField(current) ? current : undefined;
  });
  const externalField = createMemo(() => {
    const current = field();
    return current?.type === "external" ? current : undefined;
  });
  const confirm = createMemo(() => !single() && store.tab >= fields().length);
  const reviewMaxHeight = createMemo(() => Math.max(3, dimensions().height - 14));
  const configuredRows = createMemo(() => {
    const current = answerField();
    return current ? formRows(current) : [];
  });
  const rows = createMemo(() => {
    const current = answerField();
    if (!current) return [];
    const configured = configuredRows();
    const value = store.answers[current.key];
    if (current.type !== "multiselect" || !Array.isArray(value)) return configured;
    const known = new Set(configured.map(row => row.value));
    return [...configured, ...value.filter(item => !known.has(item) && item !== store.custom[current.key]).map(item => ({
      value: item,
      label: item,
      description: undefined
    }))];
  });
  const textual = createMemo(() => {
    if (confirm()) return false;
    return formTextual(answerField());
  });
  const custom = createMemo(() => {
    return formCustom(answerField());
  });
  const multi = createMemo(() => answerField()?.type === "multiselect");
  const placeholder = createMemo(() => {
    const current = answerField();
    if (current?.type === "string") {
      if (current.placeholder) return current.placeholder;
      if (current.format === "email") return "name@example.com";
      if (current.format === "uri") return "https://example.com";
      if (current.format === "date") return "YYYY-MM-DD";
      if (current.format === "date-time") return "YYYY-MM-DDTHH:MM:SSZ";
    }
    if (current?.type === "number" || current?.type === "integer") {
      const minimum = typeof current.minimum === "number" ? current.minimum : undefined;
      const maximum = typeof current.maximum === "number" ? current.maximum : undefined;
      if (minimum !== undefined && maximum !== undefined) return `${minimum}-${maximum}`;
      if (minimum !== undefined) return `at least ${minimum}`;
      if (maximum !== undefined) return `at most ${maximum}`;
    }
    return "Type your answer";
  });
  const other = createMemo(() => custom() && store.selected === rows().length);
  const input = createMemo(() => store.custom[answerField()?.key ?? ""] ?? "");
  const customPicked = createMemo(() => {
    const value = input();
    if (!value) return false;
    const answer = store.answers[answerField()?.key ?? ""];
    if (Array.isArray(answer)) return answer.includes(value);
    return answer === value;
  });
  const customChecked = createMemo(() => customPicked() || multi() && other() && store.editing);
  const actionLabel = createMemo(() => {
    if (confirm()) return "submit";
    const external = externalField();
    if (external) {
      if (store.answers[external.key] === true) return "continue";
      return store.externalReady[external.key] ? "I finished" : "open link";
    }
    if (multi()) {
      if (other() && store.editing) return "done";
      if (other() && !input()) return "edit";
      return "toggle";
    }
    if (single()) return "submit";
    return "confirm";
  });
  onCleanup(() => {
    // A reply or cancel removes the form from data before this unmount runs, so a
    // form still listed here is only hidden by navigation and worth restoring.
    const pending = data.session.form.list(props.form.sessionID, props.form.location)?.some(item => item.id === props.form.id);
    if (!pending) return;
    // Textual answers live in the editor until committed, so capture them here.
    const current = answerField();
    const snapshot = unwrap(store);
    drafts.set(props.form.id, {
      ...snapshot,
      custom: current && textarea && !textarea.isDestroyed ? {
        ...snapshot.custom,
        [current.key]: textarea.plainText
      } : snapshot.custom
    });
  });

  // Refs publish after initialization so burst typing stays with the interceptor until the editor is ready.
  createEffect(() => {
    const target = inputTarget();
    if (!target || target.isDestroyed) return;
    if (!active()) {
      target.blur();
      target.focusable = false;
      return;
    }
    target.focusable = true;
    target.focus();
  });
  onCleanup(keymap.intercept("key", ({
    event,
    consume
  }) => {
    if (!active()) return;
    if (textual() || !other() || store.editing && renderer.currentFocusedEditor === textarea) return;
    if (event.ctrl || event.meta || event.option || event.super || event.hyper) return;
    if (!store.editing && event.sequence === " " || !/^[^\p{C}\p{Zl}\p{Zp}]$/u.test(event.sequence)) return;
    const current = answerField();
    if (!current) return;
    updateCustom(current, input() + event.sequence);
    if (!store.editing) setStore("editing", true);
    consume();
  }));
  function answer(key, value) {
    const field = fields().find(item => item.key === key);
    setStore("answers", key, Array.isArray(value) && value.length === 0 && field?.type === "multiselect" && !field.required ? undefined : value);
    setStore("error", "");
  }
  function reply(answer) {
    void data.session.form.reply({
      sessionID: props.form.sessionID,
      formID: props.form.id,
      answer
    }, props.form.location).catch(showError);
  }
  function replySingle(field, value) {
    reply({
      [field.key]: value
    });
  }
  function pick(value, customValue) {
    const current = answerField();
    if (!current) return;
    const invalid = formValidateValue(current, value);
    if (invalid) {
      setStore("error", invalid);
      return;
    }
    answer(current.key, value);
    if (customValue !== undefined) setStore("custom", current.key, customValue);
    if (single()) {
      replySingle(current, value);
      return;
    }
    selectTab(store.tab + 1);
  }
  function toggle(value) {
    const current = answerField();
    if (!current) return;
    answer(current.key, formToggleMultiselect(store.answers[current.key], value));
  }
  function updateCustom(current, value) {
    const previous = store.custom[current.key];
    if (previous === value) return;
    setStore("custom", current.key, value);
    answer(current.key, current.type === "multiselect" ? formSetMultiselectCustom(store.answers[current.key], previous, value) : value || undefined);
  }
  function selectTab(index) {
    const next = fields()[index];
    setStore("tab", index);
    setStore("selected", next && isFormAnswerField(next) ? formSelected(next, store.answers[next.key]) : 0);
    setStore("editing", false);
    setStore("error", "");
  }
  function selectOption() {
    if (other()) {
      if (!multi()) {
        setStore("editing", true);
        return;
      }
      const value = input();
      if (value && customPicked()) {
        toggle(value);
        return;
      }
      setStore("editing", true);
      return;
    }
    const row = rows()[store.selected];
    if (!row) return;
    if (multi()) {
      toggle(String(row.value));
      return;
    }
    pick(row.value);
  }
  function pasteCustom(value) {
    const current = answerField();
    if (!current || textual() || !custom() || confirm()) return false;
    setStore("selected", rows().length);
    updateCustom(current, input() + value);
    setStore("editing", true);
    return true;
  }
  usePaste(event => {
    if (!active()) return;
    const value = stripAnsiSequences(decodePasteBytes(event.bytes)).replace(/\r\n?/g, "\n");
    if (store.editing && renderer.currentFocusedEditor === textarea) {
      textarea.insertText(value);
      event.preventDefault();
      return;
    }
    if (!pasteCustom(value)) return;
    event.preventDefault();
  });
  function pasteClipboard() {
    return clipboard.read().then(content => {
      if (!active() || content?.mime !== "text/plain") return;
      const value = stripAnsiSequences(content.data).replace(/\r\n?/g, "\n");
      if (store.editing || textual()) {
        textarea?.insertText(value);
        return;
      }
      pasteCustom(value);
    }).catch(toast.error);
  }
  function commitInput(text) {
    const current = answerField();
    if (!current) return false;
    const isTextual = textual();
    const isMulti = multi();
    if (!text) {
      const value = !isTextual && isMulti ? formSetMultiselectCustom(store.answers[current.key], store.custom[current.key], "") : undefined;
      if (isTextual || !isMulti) {
        const invalid = formValidateValue(current, value);
        if (invalid) {
          setStore("error", invalid);
          return false;
        }
      }
      answer(current.key, value);
      setStore("custom", current.key, "");
      setStore("editing", false);
      return true;
    }
    if (isTextual && (current.type === "number" || current.type === "integer")) {
      const value = Number(text);
      const invalid = formValidateValue(current, value);
      if (invalid) {
        setStore("error", invalid);
        return false;
      }
      answer(current.key, value);
    }
    if (isTextual && current.type === "string") {
      const invalid = formValidateValue(current, text);
      if (invalid) {
        setStore("error", invalid);
        return false;
      }
      answer(current.key, text);
    }
    if (!isTextual && isMulti) {
      answer(current.key, formSetMultiselectCustom(store.answers[current.key], store.custom[current.key], text));
    }
    if (!isTextual && !isMulti) {
      const invalid = formValidateValue(current, text);
      if (invalid) {
        setStore("error", invalid);
        return false;
      }
      answer(current.key, text);
    }
    const configured = current.type === "string" && current.options?.some(option => option.value === text);
    setStore("custom", current.key, configured ? "" : text);
    setStore("editing", false);
    return true;
  }
  function submitInput(text, direction = 1) {
    if (!commitInput(text)) {
      if (direction === -1) selectTab((store.tab + direction + tabs()) % tabs());
      return;
    }
    if (!single()) selectTab((store.tab + direction + tabs()) % tabs());
  }
  function selectTabFromMouse(target) {
    const targetIndex = () => {
      const index = target ? fields().findIndex(field => field === target) : fields().length;
      return index === -1 ? fields().length : index;
    };
    const move = () => selectTab(targetIndex());
    if (!textual() && !store.editing) {
      move();
      return;
    }
    if (!commitInput(textarea?.plainText?.trim() ?? "")) {
      if (targetIndex() < store.tab) move();
      return;
    }
    move();
  }
  function cancel() {
    void data.session.form.cancel({
      sessionID: props.form.sessionID,
      formID: props.form.id
    }, props.form.location).catch(showError);
  }
  function showError(error) {
    setStore("error", errorMessage(error));
  }
  function openExternal() {
    const current = externalField();
    if (!current) return;
    setStore("error", "");
    void openUrl(current.url).then(() => setStore("externalReady", {
      ...store.externalReady,
      [current.key]: true
    })).catch(() => setStore("error", "Could not open the browser. Copy the URL and continue manually."));
  }
  function copyExternal() {
    const current = externalField();
    if (!current) return;
    void clipboard.write(current.url).then(() => {
      setStore("externalReady", {
        ...store.externalReady,
        [current.key]: true
      });
      toast.show({
        message: "Copied URL to clipboard",
        variant: "info"
      });
    }).catch(toast.error);
  }
  function acknowledgeExternal() {
    const current = externalField();
    if (!current) return;
    if (store.answers[current.key] === true) {
      selectTab(store.tab + 1);
      return;
    }
    if (!store.externalReady[current.key]) {
      openExternal();
      return;
    }
    answer(current.key, true);
    selectTab(store.tab + 1);
  }
  function submit() {
    const unacknowledged = fields().find(field => field.type === "external" && store.answers[field.key] !== true);
    if (unacknowledged) {
      setStore("error", `External action must be acknowledged: ${formLabel(unacknowledged)}`);
      return;
    }
    const invalid = fields().filter(isFormAnswerField).find(field => formValidateValue(field, store.answers[field.key]));
    if (invalid) {
      setStore("error", formValidateValue(invalid, store.answers[invalid.key]) ?? "Invalid answer");
      return;
    }
    reply(Object.fromEntries(fields().flatMap(field => {
      const value = store.answers[field.key];
      return value === undefined ? [] : [[field.key, value]];
    })));
  }
  onMount(() => onCleanup(keymap.mode.push(FORM_MODE, () => dialog.stack.length === 0)));
  Keymap.createLayer(() => ({
    mode: FORM_MODE,
    enabled: !confirm() && answerField() !== undefined,
    commands: [{
      id: "prompt.paste",
      title: "Paste from clipboard",
      group: "Form",
      run: (_input, event) => {
        event?.preventDefault();
        event?.stopPropagation();
        return pasteClipboard();
      }
    }]
  }));
  Keymap.createLayer(() => ({
    mode: FORM_MODE,
    priority: 1,
    enabled: (store.editing || textual()) && !confirm(),
    commands: [{
      id: "prompt.clear",
      title: "Clear answer edit",
      group: "Form",
      run() {
        const text = textarea?.plainText ?? "";
        if (!text) {
          if (textual()) {
            cancel();
            return;
          }
          setStore("editing", false);
          return;
        }
        textarea?.setText("");
      }
    }, {
      bind: "escape",
      title: textual() ? "Dismiss form" : "Close answer edit",
      group: "Form",
      run: () => {
        if (textual()) {
          cancel();
          return;
        }
        setStore("editing", false);
      }
    }, {
      bind: "tab",
      title: "Next field",
      group: "Form",
      run: () => {
        const text = textarea?.plainText?.trim() ?? "";
        submitInput(text);
      }
    }, {
      bind: "shift+tab",
      title: "Previous field",
      group: "Form",
      run: () => {
        const text = textarea?.plainText?.trim() ?? "";
        submitInput(text, -1);
      }
    }, {
      bind: "up",
      title: "Leave answer edit",
      group: "Form",
      run: () => {
        if (textual() || !textarea || textarea.isDestroyed || store.selected === 0) return false;
        if (textarea.scrollY + textarea.visualCursor.visualRow > 0) return false;
        setStore("editing", false);
        setStore("selected", store.selected - 1);
      }
    }, {
      bind: "return",
      title: "Submit answer edit",
      group: "Form",
      run: () => {
        const text = textarea?.plainText?.trim() ?? "";
        const current = answerField();
        if (!current) return;
        if (textual()) {
          submitInput(text);
          return;
        }
        const wasMulti = multi();
        if (!commitInput(text) || wasMulti || !text) return;
        if (single()) {
          replySingle(current, text);
          return;
        }
        selectTab(store.tab + 1);
      }
    }]
  }));
  Keymap.createLayer(() => {
    const total = rows().length + (custom() ? 1 : 0);
    const max = Math.min(total, 9);
    const external = externalField();
    return {
      mode: FORM_MODE,
      enabled: !store.editing && !textual(),
      commands: [{
        id: "app.exit",
        title: "Dismiss form",
        group: "Form",
        run: cancel
      }, {
        bind: "left",
        title: "Previous field",
        group: "Form",
        run: () => selectTab((store.tab - 1 + tabs()) % tabs())
      }, {
        bind: "h",
        title: "Previous field",
        group: "Form",
        run: () => selectTab((store.tab - 1 + tabs()) % tabs())
      }, {
        bind: "right",
        title: "Next field",
        group: "Form",
        run: () => selectTab((store.tab + 1) % tabs())
      }, {
        bind: "l",
        title: "Next field",
        group: "Form",
        run: () => selectTab((store.tab + 1) % tabs())
      }, {
        bind: "tab",
        title: "Next field",
        group: "Form",
        run: () => selectTab((store.tab + 1) % tabs())
      }, {
        bind: "shift+tab",
        title: "Previous field",
        group: "Form",
        run: () => selectTab((store.tab - 1 + tabs()) % tabs())
      }, ...(external ? [{
        bind: "return",
        title: store.answers[external.key] === true ? "Continue" : store.externalReady[external.key] ? "Confirm completion" : "Open link",
        group: "Form",
        run: acknowledgeExternal
      }, {
        bind: "c",
        title: "Copy link",
        group: "Form",
        run: copyExternal
      }, {
        bind: "escape",
        title: "Dismiss form",
        group: "Form",
        run: cancel
      }] : confirm() ? [{
        bind: "return",
        title: "Submit form",
        group: "Form",
        run: submit
      }, {
        bind: "escape",
        title: "Dismiss form",
        group: "Form",
        run: cancel
      }, {
        bind: "up",
        title: "Scroll review",
        group: "Form",
        run: () => review?.scrollBy(-1)
      }, {
        bind: "k",
        title: "Scroll review",
        group: "Form",
        run: () => review?.scrollBy(-1)
      }, {
        bind: "down",
        title: "Scroll review",
        group: "Form",
        run: () => review?.scrollBy(1)
      }, {
        bind: "j",
        title: "Scroll review",
        group: "Form",
        run: () => review?.scrollBy(1)
      }] : [...Array.from({
        length: max
      }, (_, index) => ({
        bind: String(index + 1),
        title: `Select answer ${index + 1}`,
        group: "Form",
        run: () => {
          setStore("selected", index);
          selectOption();
        }
      })), {
        bind: "up",
        title: "Previous answer",
        group: "Form",
        run: () => setStore("selected", (store.selected - 1 + total) % total)
      }, {
        bind: "k",
        title: "Previous answer",
        group: "Form",
        run: () => setStore("selected", (store.selected - 1 + total) % total)
      }, {
        bind: "down",
        title: "Next answer",
        group: "Form",
        run: () => setStore("selected", (store.selected + 1) % total)
      }, {
        bind: "j",
        title: "Next answer",
        group: "Form",
        run: () => setStore("selected", (store.selected + 1) % total)
      }, {
        bind: "return",
        title: "Select answer",
        group: "Form",
        run: () => selectOption()
      }, ...(multi() ? [{
        bind: "space",
        title: "Toggle answer",
        group: "Form",
        run: () => selectOption()
      }] : []), {
        bind: "escape",
        title: "Dismiss form",
        group: "Form",
        run: cancel
      }])]
    };
  });
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box"),
      _el$3 = _$createElement("box"),
      _el$4 = _$createElement("text"),
      _el$32 = _$createElement("box"),
      _el$33 = _$createElement("box"),
      _el$49 = _$createElement("text"),
      _el$50 = _$createTextNode(`enter `),
      _el$51 = _$createElement("span"),
      _el$56 = _$createElement("text"),
      _el$57 = _$createTextNode(`esc `),
      _el$58 = _$createElement("span");
    _$insertNode(_el$, _el$2);
    _$insertNode(_el$, _el$32);
    _$setProp(_el$, "border", ["left"]);
    _$insertNode(_el$2, _el$3);
    _$setProp(_el$2, "gap", 1);
    _$setProp(_el$2, "paddingLeft", 1);
    _$setProp(_el$2, "paddingRight", 3);
    _$setProp(_el$2, "paddingTop", 1);
    _$setProp(_el$2, "paddingBottom", 1);
    _$insertNode(_el$3, _el$4);
    _$setProp(_el$3, "paddingLeft", 1);
    _$insert(_el$4, () => props.form.title);
    _$insert(_el$2, _$createComponent(Show, {
      get when() {
        return message();
      },
      get children() {
        var _el$5 = _$createElement("box"),
          _el$6 = _$createElement("text");
        _$insertNode(_el$5, _el$6);
        _$setProp(_el$5, "paddingLeft", 1);
        _$insert(_el$6, message);
        _$effect(_$p => _$setProp(_el$6, "fg", theme.text.base, _$p));
        return _el$5;
      }
    }), null);
    _$insert(_el$2, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!!single())() && !tabbed();
      },
      get children() {
        var _el$7 = _$createElement("box"),
          _el$8 = _$createElement("text");
        _$insertNode(_el$7, _el$8);
        _$setProp(_el$7, "flexDirection", "row");
        _$setProp(_el$7, "gap", 3);
        _$setProp(_el$7, "paddingLeft", 1);
        _$insert(_el$8, (() => {
          var _c$ = _$memo(() => !!confirm());
          return () => _c$() ? "Review" : `Field ${Math.min(store.tab, fields().length - 1) + 1} of ${fields().length}`;
        })());
        _$insert(_el$7, _$createComponent(Show, {
          get when() {
            return fields().length > 0;
          },
          get children() {
            var _el$9 = _$createElement("text"),
              _el$0 = _$createTextNode(`· `),
              _el$1 = _$createTextNode(`/`),
              _el$10 = _$createTextNode(` completed`);
            _$insertNode(_el$9, _el$0);
            _$insertNode(_el$9, _el$1);
            _$insertNode(_el$9, _el$10);
            _$insert(_el$9, answered, _el$1);
            _$insert(_el$9, () => fields().length, _el$10);
            _$effect(_$p => _$setProp(_el$9, "fg", theme.text.muted, _$p));
            return _el$9;
          }
        }), null);
        _$effect(_$p => _$setProp(_el$8, "fg", theme.text.muted, _$p));
        return _el$7;
      }
    }), null);
    _$insert(_el$2, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!!single())() && tabbed();
      },
      get children() {
        var _el$11 = _$createElement("box"),
          _el$12 = _$createElement("box"),
          _el$13 = _$createElement("text");
        _$insertNode(_el$11, _el$12);
        _$setProp(_el$11, "flexDirection", "row");
        _$setProp(_el$11, "paddingLeft", 1);
        _$insert(_el$11, _$createComponent(For, {
          get each() {
            return fields();
          },
          children: (item, index) => {
            const isTab = () => index() === store.tab;
            const color = () => isTab() ? theme.text.base : tabHover() === index() ? theme.text.formfield.focused : theme.text.muted;
            return (() => {
              var _el$60 = _$createElement("box"),
                _el$61 = _$createElement("text");
              _$insertNode(_el$60, _el$61);
              _$setProp(_el$60, "paddingRight", 2);
              _$setProp(_el$60, "onMouseOver", () => setTabHover(index()));
              _$setProp(_el$60, "onMouseOut", () => setTabHover(null));
              _$setProp(_el$60, "onMouseUp", () => {
                if (renderer.getSelection()?.getSelectedText()) return;
                selectTabFromMouse(item);
              });
              _$insert(_el$61, () => truncate(formLabel(item), 24));
              _$effect(_p$ => {
                var _v$34 = theme.background.raised.base,
                  _v$35 = color(),
                  _v$36 = isTab() ? TextAttributes.BOLD : undefined;
                _v$34 !== _p$.e && (_p$.e = _$setProp(_el$60, "backgroundColor", _v$34, _p$.e));
                _v$35 !== _p$.t && (_p$.t = _$setProp(_el$61, "fg", _v$35, _p$.t));
                _v$36 !== _p$.a && (_p$.a = _$setProp(_el$61, "attributes", _v$36, _p$.a));
                return _p$;
              }, {
                e: undefined,
                t: undefined,
                a: undefined
              });
              return _el$60;
            })();
          }
        }), _el$12);
        _$insertNode(_el$12, _el$13);
        _$setProp(_el$12, "onMouseOver", () => setTabHover("confirm"));
        _$setProp(_el$12, "onMouseOut", () => setTabHover(null));
        _$setProp(_el$12, "onMouseUp", () => {
          if (renderer.getSelection()?.getSelectedText()) return;
          selectTabFromMouse();
        });
        _$insertNode(_el$13, _$createTextNode(`Submit`));
        _$effect(_p$ => {
          var _v$ = theme.background.raised.base,
            _v$2 = confirm() ? theme.text.base : tabHover() === "confirm" ? theme.text.formfield.focused : theme.text.muted,
            _v$3 = confirm() ? TextAttributes.BOLD : undefined;
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$12, "backgroundColor", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$13, "fg", _v$2, _p$.t));
          _v$3 !== _p$.a && (_p$.a = _$setProp(_el$13, "attributes", _v$3, _p$.a));
          return _p$;
        }, {
          e: undefined,
          t: undefined,
          a: undefined
        });
        return _el$11;
      }
    }), null);
    _$insert(_el$2, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!!confirm())() && externalField();
      },
      children: external => (() => {
        var _el$62 = _$createElement("box"),
          _el$65 = _$createElement("text"),
          _el$66 = _$createElement("text");
        _$insertNode(_el$62, _el$65);
        _$insertNode(_el$62, _el$66);
        _$setProp(_el$62, "paddingLeft", 1);
        _$setProp(_el$62, "gap", 1);
        _$insert(_el$62, _$createComponent(Show, {
          get when() {
            return external().title;
          },
          get children() {
            var _el$63 = _$createElement("text");
            _$insert(_el$63, () => external().title);
            _$effect(_$p => _$setProp(_el$63, "fg", theme.text.base, _$p));
            return _el$63;
          }
        }), _el$65);
        _$insert(_el$62, _$createComponent(Show, {
          get when() {
            return external().description;
          },
          get children() {
            var _el$64 = _$createElement("text");
            _$insert(_el$64, () => external().description);
            _$effect(_$p => _$setProp(_el$64, "fg", theme.text.muted, _$p));
            return _el$64;
          }
        }), _el$65);
        _$setProp(_el$65, "onMouseUp", () => {
          if (renderer.getSelection()?.getSelectedText()) return;
          openExternal();
        });
        _$insert(_el$65, () => external().url);
        _$insert(_el$66, (() => {
          var _c$2 = _$memo(() => store.answers[external().key] === true);
          return () => _c$2() ? "✓ Acknowledged" : store.externalReady[external().key] ? "Complete the external action, then press enter to confirm." : "Open or copy the URL, complete the external action, then confirm.";
        })());
        _$effect(_p$ => {
          var _v$37 = theme.text.action.primary.base,
            _v$38 = store.answers[external().key] === true ? theme.text.feedback.success.base : theme.text.muted;
          _v$37 !== _p$.e && (_p$.e = _$setProp(_el$65, "fg", _v$37, _p$.e));
          _v$38 !== _p$.t && (_p$.t = _$setProp(_el$66, "fg", _v$38, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$62;
      })()
    }), null);
    _$insert(_el$2, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!!confirm())() && answerField();
      },
      get children() {
        var _el$15 = _$createElement("box"),
          _el$16 = _$createElement("box"),
          _el$17 = _$createElement("text");
        _$insertNode(_el$15, _el$16);
        _$setProp(_el$15, "paddingLeft", 1);
        _$setProp(_el$15, "gap", 1);
        _$insertNode(_el$16, _el$17);
        _$insert(_el$17, () => answerField().description ?? formLabel(answerField()));
        _$insert(_el$15, _$createComponent(Show, {
          get when() {
            return _$memo(() => !!textual())() ? answerField().key : undefined;
          },
          keyed: true,
          get children() {
            var _el$18 = _$createElement("box"),
              _el$19 = _$createElement("textarea");
            _$insertNode(_el$18, _el$19);
            _$setProp(_el$18, "paddingLeft", 1);
            _$use(val => {
              textarea = val;
              val.traits = {
                status: "ANSWER"
              };
              queueMicrotask(() => {
                if (val.isDestroyed) return;
                val.gotoLineEnd();
                setInputTarget(val);
              });
            }, _el$19);
            _$setProp(_el$19, "minHeight", 1);
            _$setProp(_el$19, "maxHeight", 6);
            _$effect(_p$ => {
              var _v$4 = cursorStyle(),
                _v$5 = input() || formDisplayValue(answerField(), store.answers[answerField().key], "(none)"),
                _v$6 = placeholder(),
                _v$7 = theme.text.muted,
                _v$8 = theme.text.base,
                _v$9 = theme.text.base,
                _v$0 = theme.text.base;
              _v$4 !== _p$.e && (_p$.e = _$setProp(_el$19, "cursorStyle", _v$4, _p$.e));
              _v$5 !== _p$.t && (_p$.t = _$setProp(_el$19, "initialValue", _v$5, _p$.t));
              _v$6 !== _p$.a && (_p$.a = _$setProp(_el$19, "placeholder", _v$6, _p$.a));
              _v$7 !== _p$.o && (_p$.o = _$setProp(_el$19, "placeholderColor", _v$7, _p$.o));
              _v$8 !== _p$.i && (_p$.i = _$setProp(_el$19, "textColor", _v$8, _p$.i));
              _v$9 !== _p$.n && (_p$.n = _$setProp(_el$19, "focusedTextColor", _v$9, _p$.n));
              _v$0 !== _p$.s && (_p$.s = _$setProp(_el$19, "cursorColor", _v$0, _p$.s));
              return _p$;
            }, {
              e: undefined,
              t: undefined,
              a: undefined,
              o: undefined,
              i: undefined,
              n: undefined,
              s: undefined
            });
            return _el$18;
          }
        }), null);
        _$insert(_el$15, _$createComponent(Show, {
          get when() {
            return !textual();
          },
          get children() {
            var _el$20 = _$createElement("box");
            _$insert(_el$20, _$createComponent(For, {
              get each() {
                return rows();
              },
              children: (row, i) => {
                const active = () => i() === store.selected;
                const picked = () => {
                  const value = store.answers[answerField()?.key ?? ""];
                  if (Array.isArray(value)) return value.includes(String(row.value));
                  return value === row.value;
                };
                return (() => {
                  var _el$67 = _$createElement("box"),
                    _el$68 = _$createElement("box"),
                    _el$69 = _$createElement("box"),
                    _el$70 = _$createElement("text"),
                    _el$71 = _$createElement("box"),
                    _el$75 = _$createElement("text");
                  _$insertNode(_el$67, _el$68);
                  _$setProp(_el$67, "onMouseMove", () => setStore("selected", i()));
                  _$setProp(_el$67, "onMouseDown", () => setStore("selected", i()));
                  _$setProp(_el$67, "onMouseUp", () => {
                    if (renderer.getSelection()?.getSelectedText()) return;
                    selectOption();
                  });
                  _$insertNode(_el$68, _el$69);
                  _$insertNode(_el$68, _el$71);
                  _$setProp(_el$68, "flexDirection", "row");
                  _$insertNode(_el$69, _el$70);
                  _$setProp(_el$69, "paddingRight", 1);
                  _$insert(_el$70, () => `${i() + 1}.`);
                  _$insertNode(_el$71, _el$75);
                  _$setProp(_el$71, "flexDirection", "row");
                  _$insert(_el$71, _$createComponent(Show, {
                    get when() {
                      return multi();
                    },
                    get children() {
                      var _el$72 = _$createElement("text"),
                        _el$73 = _$createTextNode(`[`),
                        _el$74 = _$createTextNode(`]`);
                      _$insertNode(_el$72, _el$73);
                      _$insertNode(_el$72, _el$74);
                      _$setProp(_el$72, "width", 4);
                      _$setProp(_el$72, "flexShrink", 0);
                      _$insert(_el$72, () => picked() ? "✓" : " ", _el$74);
                      _$effect(_$p => _$setProp(_el$72, "fg", active() ? theme.text.formfield.focused : picked() ? theme.text.formfield.selected : theme.text.muted, _$p));
                      return _el$72;
                    }
                  }), _el$75);
                  _$insert(_el$75, () => row.label);
                  _$insert(_el$68, _$createComponent(Show, {
                    get when() {
                      return !multi();
                    },
                    get children() {
                      var _el$76 = _$createElement("text");
                      _$insert(_el$76, () => picked() ? " ✓" : "");
                      _$effect(_$p => _$setProp(_el$76, "fg", theme.text.formfield.selected, _$p));
                      return _el$76;
                    }
                  }), null);
                  _$insert(_el$67, _$createComponent(Show, {
                    get when() {
                      return row.description;
                    },
                    get children() {
                      var _el$77 = _$createElement("box"),
                        _el$78 = _$createElement("text");
                      _$insertNode(_el$77, _el$78);
                      _$insert(_el$78, () => row.description);
                      _$effect(_p$ => {
                        var _v$39 = multi() ? 7 : 3,
                          _v$40 = theme.text.muted;
                        _v$39 !== _p$.e && (_p$.e = _$setProp(_el$77, "paddingLeft", _v$39, _p$.e));
                        _v$40 !== _p$.t && (_p$.t = _$setProp(_el$78, "fg", _v$40, _p$.t));
                        return _p$;
                      }, {
                        e: undefined,
                        t: undefined
                      });
                      return _el$77;
                    }
                  }), null);
                  _$effect(_p$ => {
                    var _v$41 = theme.background.raised.base,
                      _v$42 = active() ? theme.text.formfield.focused : theme.text.muted,
                      _v$43 = theme.background.raised.base,
                      _v$44 = active() ? theme.text.formfield.focused : theme.text.formfield.base;
                    _v$41 !== _p$.e && (_p$.e = _$setProp(_el$69, "backgroundColor", _v$41, _p$.e));
                    _v$42 !== _p$.t && (_p$.t = _$setProp(_el$70, "fg", _v$42, _p$.t));
                    _v$43 !== _p$.a && (_p$.a = _$setProp(_el$71, "backgroundColor", _v$43, _p$.a));
                    _v$44 !== _p$.o && (_p$.o = _$setProp(_el$75, "fg", _v$44, _p$.o));
                    return _p$;
                  }, {
                    e: undefined,
                    t: undefined,
                    a: undefined,
                    o: undefined
                  });
                  return _el$67;
                })();
              }
            }), null);
            _$insert(_el$20, _$createComponent(Show, {
              get when() {
                return custom();
              },
              get children() {
                var _el$21 = _$createElement("box"),
                  _el$22 = _$createElement("box"),
                  _el$23 = _$createElement("box"),
                  _el$24 = _$createElement("text"),
                  _el$25 = _$createElement("box");
                _$insertNode(_el$21, _el$22);
                _$setProp(_el$21, "onMouseMove", () => setStore("selected", rows().length));
                _$setProp(_el$21, "onMouseDown", () => setStore("selected", rows().length));
                _$setProp(_el$21, "onMouseUp", () => {
                  if (renderer.getSelection()?.getSelectedText()) return;
                  selectOption();
                });
                _$insertNode(_el$22, _el$23);
                _$insertNode(_el$22, _el$25);
                _$setProp(_el$22, "flexDirection", "row");
                _$insertNode(_el$23, _el$24);
                _$setProp(_el$23, "paddingRight", 1);
                _$insert(_el$24, () => `${rows().length + 1}.`);
                _$setProp(_el$25, "flexDirection", "row");
                _$setProp(_el$25, "flexGrow", 1);
                _$insert(_el$25, _$createComponent(Show, {
                  get when() {
                    return multi();
                  },
                  get children() {
                    var _el$26 = _$createElement("text"),
                      _el$27 = _$createTextNode(`[`),
                      _el$28 = _$createTextNode(`]`);
                    _$insertNode(_el$26, _el$27);
                    _$insertNode(_el$26, _el$28);
                    _$setProp(_el$26, "width", 4);
                    _$setProp(_el$26, "flexShrink", 0);
                    _$insert(_el$26, () => customChecked() ? "✓" : " ", _el$28);
                    _$effect(_$p => _$setProp(_el$26, "fg", other() ? theme.text.formfield.focused : customChecked() ? theme.text.formfield.selected : theme.text.muted, _$p));
                    return _el$26;
                  }
                }), null);
                _$insert(_el$25, _$createComponent(Show, {
                  get when() {
                    return store.editing;
                  },
                  get fallback() {
                    return [(() => {
                      var _el$79 = _$createElement("text");
                      _$insert(_el$79, () => input() || "Type your own answer");
                      _$effect(_$p => _$setProp(_el$79, "fg", other() ? theme.text.formfield.focused : theme.text.formfield.base, _$p));
                      return _el$79;
                    })(), _$createComponent(Show, {
                      get when() {
                        return _$memo(() => !!!multi())() && customPicked();
                      },
                      get children() {
                        var _el$80 = _$createElement("text");
                        _$insertNode(_el$80, _$createTextNode(`✓`));
                        _$effect(_$p => _$setProp(_el$80, "fg", theme.text.formfield.selected, _$p));
                        return _el$80;
                      }
                    })];
                  },
                  get children() {
                    var _el$29 = _$createElement("textarea");
                    _$use(val => {
                      textarea = val;
                      val.traits = {
                        status: "ANSWER"
                      };
                      queueMicrotask(() => {
                        if (val.isDestroyed) return;
                        val.setText(input());
                        val.gotoLineEnd();
                        setInputTarget(val);
                      });
                    }, _el$29);
                    _$setProp(_el$29, "flexGrow", 1);
                    _$setProp(_el$29, "placeholder", "Type your own answer");
                    _$setProp(_el$29, "minHeight", 1);
                    _$setProp(_el$29, "maxHeight", 6);
                    _$setProp(_el$29, "onContentChange", value => {
                      const current = answerField();
                      if (!current || !textarea || textarea.isDestroyed) return;
                      updateCustom(current, typeof value === "string" ? value : textarea.plainText);
                    });
                    _$effect(_p$ => {
                      var _v$1 = cursorStyle(),
                        _v$10 = input(),
                        _v$11 = theme.text.muted,
                        _v$12 = theme.text.formfield.focused,
                        _v$13 = theme.text.formfield.focused,
                        _v$14 = theme.text.formfield.focused;
                      _v$1 !== _p$.e && (_p$.e = _$setProp(_el$29, "cursorStyle", _v$1, _p$.e));
                      _v$10 !== _p$.t && (_p$.t = _$setProp(_el$29, "initialValue", _v$10, _p$.t));
                      _v$11 !== _p$.a && (_p$.a = _$setProp(_el$29, "placeholderColor", _v$11, _p$.a));
                      _v$12 !== _p$.o && (_p$.o = _$setProp(_el$29, "textColor", _v$12, _p$.o));
                      _v$13 !== _p$.i && (_p$.i = _$setProp(_el$29, "focusedTextColor", _v$13, _p$.i));
                      _v$14 !== _p$.n && (_p$.n = _$setProp(_el$29, "cursorColor", _v$14, _p$.n));
                      return _p$;
                    }, {
                      e: undefined,
                      t: undefined,
                      a: undefined,
                      o: undefined,
                      i: undefined,
                      n: undefined
                    });
                    return _el$29;
                  }
                }), null);
                _$effect(_p$ => {
                  var _v$15 = theme.background.raised.base,
                    _v$16 = other() ? theme.text.formfield.focused : theme.text.muted,
                    _v$17 = theme.background.raised.base;
                  _v$15 !== _p$.e && (_p$.e = _$setProp(_el$23, "backgroundColor", _v$15, _p$.e));
                  _v$16 !== _p$.t && (_p$.t = _$setProp(_el$24, "fg", _v$16, _p$.t));
                  _v$17 !== _p$.a && (_p$.a = _$setProp(_el$25, "backgroundColor", _v$17, _p$.a));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined,
                  a: undefined
                });
                return _el$21;
              }
            }), null);
            return _el$20;
          }
        }), null);
        _$effect(_$p => _$setProp(_el$17, "fg", theme.text.base, _$p));
        return _el$15;
      }
    }), null);
    _$insert(_el$2, _$createComponent(Show, {
      get when() {
        return confirm();
      },
      get children() {
        var _el$30 = _$createElement("scrollbox"),
          _el$31 = _$createElement("box");
        _$insertNode(_el$30, _el$31);
        _$use(r => review = r, _el$30);
        _$setProp(_el$30, "contentOptions", {
          minHeight: 0
        });
        _$setProp(_el$30, "scrollbarOptions", {
          visible: false
        });
        _$setProp(_el$31, "onSizeChange", function () {
          setReviewContentHeight(this.height);
        });
        _$insert(_el$31, _$createComponent(For, {
          get each() {
            return fields();
          },
          children: item => {
            if (item.type === "external") {
              const acknowledged = () => store.answers[item.key] === true;
              return (() => {
                var _el$82 = _$createElement("box"),
                  _el$83 = _$createElement("text"),
                  _el$84 = _$createElement("span"),
                  _el$85 = _$createTextNode(`:`),
                  _el$86 = _$createTextNode(` `),
                  _el$87 = _$createElement("span");
                _$insertNode(_el$82, _el$83);
                _$setProp(_el$82, "paddingLeft", 1);
                _$insertNode(_el$83, _el$84);
                _$insertNode(_el$83, _el$86);
                _$insertNode(_el$83, _el$87);
                _$insertNode(_el$84, _el$85);
                _$insert(_el$84, () => truncate(formLabel(item), 40), _el$85);
                _$insert(_el$87, () => acknowledged() ? "Acknowledged" : "(acknowledgement required)");
                _$effect(_p$ => {
                  var _v$45 = {
                      fg: theme.text.muted
                    },
                    _v$46 = {
                      fg: acknowledged() ? theme.text.feedback.success.base : theme.text.feedback.error.base
                    };
                  _v$45 !== _p$.e && (_p$.e = _$setProp(_el$84, "style", _v$45, _p$.e));
                  _v$46 !== _p$.t && (_p$.t = _$setProp(_el$87, "style", _v$46, _p$.t));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined
                });
                return _el$82;
              })();
            }
            const value = () => formDisplayValue(item, store.answers[item.key], "(none)");
            const answered = () => store.answers[item.key] !== undefined;
            const missing = () => !answered() && item.required === true;
            const invalid = () => formValidateValue(item, store.answers[item.key]);
            return (() => {
              var _el$88 = _$createElement("box"),
                _el$89 = _$createElement("text"),
                _el$90 = _$createElement("span"),
                _el$91 = _$createTextNode(`:`),
                _el$92 = _$createTextNode(` `),
                _el$93 = _$createElement("span");
              _$insertNode(_el$88, _el$89);
              _$setProp(_el$88, "paddingLeft", 1);
              _$insertNode(_el$89, _el$90);
              _$insertNode(_el$89, _el$92);
              _$insertNode(_el$89, _el$93);
              _$insertNode(_el$90, _el$91);
              _$insert(_el$90, () => truncate(formLabel(item), 40), _el$91);
              _$insert(_el$93, () => invalid() ?? (answered() ? value() : missing() ? "(required)" : "(not answered)"));
              _$effect(_p$ => {
                var _v$47 = {
                    fg: theme.text.muted
                  },
                  _v$48 = {
                    fg: invalid() || missing() ? theme.text.feedback.error.base : answered() ? theme.text.base : theme.text.muted
                  };
                _v$47 !== _p$.e && (_p$.e = _$setProp(_el$90, "style", _v$47, _p$.e));
                _v$48 !== _p$.t && (_p$.t = _$setProp(_el$93, "style", _v$48, _p$.t));
                return _p$;
              }, {
                e: undefined,
                t: undefined
              });
              return _el$88;
            })();
          }
        }));
        _$effect(_$p => _$setProp(_el$30, "maxHeight", reviewMaxHeight(), _$p));
        return _el$30;
      }
    }), null);
    _$insertNode(_el$32, _el$33);
    _$setProp(_el$32, "flexDirection", "row");
    _$setProp(_el$32, "flexShrink", 0);
    _$setProp(_el$32, "gap", 1);
    _$setProp(_el$32, "paddingLeft", 2);
    _$setProp(_el$32, "paddingRight", 3);
    _$setProp(_el$32, "paddingBottom", 1);
    _$setProp(_el$32, "justifyContent", "space-between");
    _$insertNode(_el$33, _el$49);
    _$insertNode(_el$33, _el$56);
    _$setProp(_el$33, "flexDirection", "row");
    _$setProp(_el$33, "gap", 2);
    _$insert(_el$33, _$createComponent(Show, {
      get when() {
        return !single();
      },
      get children() {
        var _el$34 = _$createElement("text"),
          _el$35 = _$createTextNode(`⇆ `),
          _el$37 = _$createElement("span");
        _$insertNode(_el$34, _el$35);
        _$insertNode(_el$34, _el$37);
        _$insertNode(_el$37, _$createTextNode(`tab`));
        _$effect(_p$ => {
          var _v$18 = theme.text.base,
            _v$19 = {
              fg: theme.text.muted
            };
          _v$18 !== _p$.e && (_p$.e = _$setProp(_el$34, "fg", _v$18, _p$.e));
          _v$19 !== _p$.t && (_p$.t = _$setProp(_el$37, "style", _v$19, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$34;
      }
    }), _el$49);
    _$insert(_el$33, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!(!confirm() && !textual() && !externalField()))() && !store.editing;
      },
      get children() {
        var _el$39 = _$createElement("text"),
          _el$40 = _$createTextNode(`↑↓ `),
          _el$42 = _$createElement("span");
        _$insertNode(_el$39, _el$40);
        _$insertNode(_el$39, _el$42);
        _$insertNode(_el$42, _$createTextNode(`select`));
        _$effect(_p$ => {
          var _v$20 = theme.text.base,
            _v$21 = {
              fg: theme.text.muted
            };
          _v$20 !== _p$.e && (_p$.e = _$setProp(_el$39, "fg", _v$20, _p$.e));
          _v$21 !== _p$.t && (_p$.t = _$setProp(_el$42, "style", _v$21, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$39;
      }
    }), _el$49);
    _$insert(_el$33, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!confirm())() && reviewContentHeight() > reviewMaxHeight();
      },
      get children() {
        var _el$44 = _$createElement("text"),
          _el$45 = _$createTextNode(`↑↓ `),
          _el$47 = _$createElement("span");
        _$insertNode(_el$44, _el$45);
        _$insertNode(_el$44, _el$47);
        _$insertNode(_el$47, _$createTextNode(`scroll`));
        _$effect(_p$ => {
          var _v$22 = theme.text.base,
            _v$23 = {
              fg: theme.text.muted
            };
          _v$22 !== _p$.e && (_p$.e = _$setProp(_el$44, "fg", _v$22, _p$.e));
          _v$23 !== _p$.t && (_p$.t = _$setProp(_el$47, "style", _v$23, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$44;
      }
    }), _el$49);
    _$insertNode(_el$49, _el$50);
    _$insertNode(_el$49, _el$51);
    _$setProp(_el$49, "onMouseUp", () => {
      if (renderer.getSelection()?.getSelectedText()) return;
      if (confirm()) submit();
      if (externalField()) acknowledgeExternal();
    });
    _$insert(_el$51, actionLabel);
    _$insert(_el$33, _$createComponent(Show, {
      get when() {
        return externalField();
      },
      get children() {
        var _el$52 = _$createElement("text"),
          _el$53 = _$createTextNode(`c `),
          _el$54 = _$createElement("span");
        _$insertNode(_el$52, _el$53);
        _$insertNode(_el$52, _el$54);
        _$setProp(_el$52, "onMouseUp", copyExternal);
        _$insertNode(_el$54, _$createTextNode(`copy`));
        _$effect(_p$ => {
          var _v$24 = theme.text.base,
            _v$25 = {
              fg: theme.text.muted
            };
          _v$24 !== _p$.e && (_p$.e = _$setProp(_el$52, "fg", _v$24, _p$.e));
          _v$25 !== _p$.t && (_p$.t = _$setProp(_el$54, "style", _v$25, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$52;
      }
    }), _el$56);
    _$insertNode(_el$56, _el$57);
    _$insertNode(_el$56, _el$58);
    _$setProp(_el$56, "onMouseUp", cancel);
    _$insert(_el$58, () => store.editing && !textual() ? "close" : "dismiss");
    _$insert(_el$32, _$createComponent(Show, {
      get when() {
        return store.error;
      },
      get children() {
        var _el$59 = _$createElement("text");
        _$insert(_el$59, () => store.error);
        _$effect(_$p => _$setProp(_el$59, "fg", theme.text.feedback.error.base, _$p));
        return _el$59;
      }
    }), null);
    _$effect(_p$ => {
      var _v$26 = theme.background.raised.base,
        _v$27 = theme.background.action.primary.focused,
        _v$28 = SplitBorder.customBorderChars,
        _v$29 = theme.text.muted,
        _v$30 = theme.text.base,
        _v$31 = {
          fg: theme.text.muted
        },
        _v$32 = theme.text.base,
        _v$33 = {
          fg: theme.text.muted
        };
      _v$26 !== _p$.e && (_p$.e = _$setProp(_el$, "backgroundColor", _v$26, _p$.e));
      _v$27 !== _p$.t && (_p$.t = _$setProp(_el$, "borderColor", _v$27, _p$.t));
      _v$28 !== _p$.a && (_p$.a = _$setProp(_el$, "customBorderChars", _v$28, _p$.a));
      _v$29 !== _p$.o && (_p$.o = _$setProp(_el$4, "fg", _v$29, _p$.o));
      _v$30 !== _p$.i && (_p$.i = _$setProp(_el$49, "fg", _v$30, _p$.i));
      _v$31 !== _p$.n && (_p$.n = _$setProp(_el$51, "style", _v$31, _p$.n));
      _v$32 !== _p$.s && (_p$.s = _$setProp(_el$56, "fg", _v$32, _p$.s));
      _v$33 !== _p$.h && (_p$.h = _$setProp(_el$58, "style", _v$33, _p$.h));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined,
      s: undefined,
      h: undefined
    });
    return _el$;
  })();
}