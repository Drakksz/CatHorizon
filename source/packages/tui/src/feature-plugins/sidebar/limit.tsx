import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { Plugin } from "@opencode/plugin/tui";
import { createMemo, Show } from "solid-js";
import { useUsageLimits } from "../../component/usage";
import { useLocal } from "../../context/local";
import { formatDollars, usageLevel } from "../../util/usage-limits";

/** What the workspace's limits leave for the selected model; hidden when no limit applies to it. */
export function SidebarLimit(props) {
  const theme = props.context.theme;
  const local = useLocal();
  const limits = useUsageLimits();
  const state = createMemo(() => {
    const selected = local.model.current();
    const model = limits.models().find(item => item.providerID === selected?.providerID && item.id === selected?.modelID);
    const usage = model && limits.usage(model);
    if (!model || !usage) return;
    const level = usageLevel(usage, model);
    return {
      left: usage.left,
      danger: level === "out" || level === "reached"
    };
  });
  return _$createComponent(Show, {
    get when() {
      return state();
    },
    children: value => (() => {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("text"),
        _el$3 = _$createElement("b"),
        _el$5 = _$createElement("text"),
        _el$6 = _$createTextNode(` remaining`);
      _$insertNode(_el$, _el$2);
      _$insertNode(_el$, _el$5);
      _$insertNode(_el$2, _el$3);
      _$insertNode(_el$3, _$createTextNode(`Limit`));
      _$insertNode(_el$5, _el$6);
      _$insert(_el$5, () => formatDollars(value().left), _el$6);
      _$effect(_p$ => {
        var _v$ = theme.text.base,
          _v$2 = value().danger ? theme.text.feedback.error.base : theme.text.muted;
        _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "fg", _v$, _p$.e));
        _v$2 !== _p$.t && (_p$.t = _$setProp(_el$5, "fg", _v$2, _p$.t));
        return _p$;
      }, {
        e: undefined,
        t: undefined
      });
      return _el$;
    })()
  });
}
export default Plugin.define({
  id: "opencode.sidebar.limit",
  setup(context) {
    context.ui.slot({
      append: "sidebar.content",
      render: () => _$createComponent(SidebarLimit, {
        context: context
      })
    });
  }
});