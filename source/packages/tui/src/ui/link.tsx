import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { openUrl } from "@opencode/util/open";
/**
 * Link component that renders clickable hyperlinks.
 * Clicking anywhere on the link text opens the URL in the default browser.
 */
export function Link(props) {
  const displayText = props.children ?? props.href;
  return (() => {
    var _el$ = _$createElement("text"),
      _el$2 = _$createElement("a");
    _$insertNode(_el$, _el$2);
    _$setProp(_el$, "onMouseUp", () => {
      openUrl(props.href).catch(() => {});
    });
    _$insert(_el$2, displayText);
    _$effect(_p$ => {
      var _v$ = props.fg,
        _v$2 = props.bg,
        _v$3 = props.width,
        _v$4 = props.wrapMode,
        _v$5 = props.href;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "fg", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "bg", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$, "width", _v$3, _p$.a));
      _v$4 !== _p$.o && (_p$.o = _$setProp(_el$, "wrapMode", _v$4, _p$.o));
      _v$5 !== _p$.i && (_p$.i = _$setProp(_el$2, "href", _v$5, _p$.i));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined
    });
    return _el$;
  })();
}

/**
 * Returns the hyperlink under a plain left click. opentui marks the release that ends a selection gesture with
 * `isDragging`, and a fresh "cell" selection means the pointer never moved; other releases, such as the end of a drag
 * that started outside text, are not clicks. Each rendered cell stores its full URL, so a click on any row of a wrapped
 * link resolves the whole link. Modified clicks are left to the terminal's own hyperlink handling.
 */
export function clickedLink(renderer, event) {
  if (!plainClick(renderer, event)) return;
  return renderer.getLinkAt(event.x, event.y) ?? undefined;
}
export function plainClick(renderer, event) {
  if (!event.isDragging || event.modifiers.ctrl || event.modifiers.alt || event.modifiers.shift) return false;
  const selection = renderer.getSelection();
  return selection?.isStart === true && selection.behavior === "cell";
}