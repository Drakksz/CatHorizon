import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createEffect, createSignal, onCleanup } from "solid-js";
import { entryRef } from "./anchors";
import { use } from "./render-context";
export function visitEntries(nodes, visit) {
  nodes.forEach(node => {
    if (node.type === "entry") visit(node.entry);
    if (node.type === "group") visitEntries(node.children, visit);
  });
}
export function useEntryAnchor(props) {
  const ctx = use();
  createEffect(() => {
    const entry = props.entry();
    const node = props.node();
    const ref = entry && entryRef(entry);
    if (!ref || !node) return;
    onCleanup(ctx.anchors.register({
      target: {
        type: "part",
        ref
      },
      node
    }));
  });
}
export function EntryAnchor(props) {
  const [node, setNode] = createSignal();
  useEntryAnchor({
    entry: () => props.entry,
    node
  });
  return (() => {
    var _el$ = _$createElement("box");
    _$use(setNode, _el$);
    _$setProp(_el$, "flexShrink", 0);
    _$insert(_el$, () => props.children);
    _$effect(_$p => _$setProp(_el$, "marginTop", props.marginTop, _$p));
    return _el$;
  })();
}
export function GroupAnchor(props) {
  const ctx = use();
  const [node, setNode] = createSignal();
  createEffect(() => {
    const target = node();
    const groupID = props.groupID;
    if (!target || !groupID || !props.active) return;
    onCleanup(ctx.anchors.register({
      target: {
        type: "group",
        groupID
      },
      node: target
    }));
  });
  return (() => {
    var _el$2 = _$createElement("box");
    _$use(setNode, _el$2);
    _$setProp(_el$2, "flexDirection", "column");
    _$setProp(_el$2, "flexShrink", 0);
    _$insert(_el$2, () => props.children);
    return _el$2;
  })();
}