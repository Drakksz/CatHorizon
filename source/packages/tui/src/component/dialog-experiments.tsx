import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createMemo, createSignal } from "solid-js";
import { useConfig, useNewDesigns } from "../config";
import { DIALOG_LIST_INSET } from "../ui/dialog";
import { DialogSelect } from "../ui/dialog-select";
import { useTheme } from "../context/theme";
import { useToast } from "../ui/toast";
// In-flight features anyone can opt into. Each entry is temporary: an
// experiment either graduates (delete the entry, make the behavior
// unconditional) or dies (delete the entry and the branch it gated).
export const experiments = [{
  id: "new-designs",
  title: "New designs",
  description: "Preview the new TUI designs"
}, {
  id: "client-mcp",
  title: "TUI tools",
  description: "Let the agent open terminals in this TUI (requires server support)"
}];
export function DialogExperiments() {
  const config = useConfig();
  const newDesigns = useNewDesigns();
  const theme = useTheme();
  const toast = useToast();
  const [selected, setSelected] = createSignal();
  const [saving, setSaving] = createSignal(false);
  const enabled = experiment => config.data.experimental?.[experiment.id] === true;
  const options = createMemo(() => experiments.map(experiment => ({
    title: experiment.title,
    searchText: experiment.description,
    footer: enabled(experiment) ? "on" : "off",
    value: experiment
  })));

  // All experiments are booleans, so either direction toggles.
  async function change(experiment = selected()) {
    if (saving()) return;
    if (!experiment) return;
    const next = !enabled(experiment);
    setSaving(true);
    await config.update(draft => {
      if (!draft.experimental || typeof draft.experimental !== "object") draft.experimental = {};
      draft.experimental[experiment.id] = next;
    }).catch(toast.error).finally(() => setSaving(false));
  }
  return _$createComponent(DialogSelect, {
    title: "Experiments",
    get options() {
      return options();
    },
    get renderFilter() {
      return experiments.length > 0;
    },
    onMove: option => setSelected(option.value),
    onSelect: option => void change(option.value),
    get emptyView() {
      return (() => {
        var _el$ = _$createElement("box"),
          _el$2 = _$createElement("text");
        _$insertNode(_el$, _el$2);
        _$setProp(_el$, "paddingLeft", DIALOG_LIST_INSET);
        _$setProp(_el$, "paddingRight", DIALOG_LIST_INSET);
        _$insertNode(_el$2, _$createTextNode(`No experiments available`));
        _$effect(_$p => _$setProp(_el$2, "fg", theme.text.muted, _$p));
        return _el$;
      })();
    },
    get footerHints() {
      return experiments.length > 0 && !newDesigns() ? [{
        title: "change",
        label: "←/→"
      }] : [];
    },
    get bindings() {
      return experiments.length > 0 ? [{
        bind: "left",
        title: "Previous value",
        group: "Experiments",
        run: () => void change()
      }, {
        bind: "right",
        title: "Next value",
        group: "Experiments",
        run: () => void change()
      }] : [];
    }
  });
}