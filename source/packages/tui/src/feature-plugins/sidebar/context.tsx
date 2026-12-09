import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { Plugin } from "@opencode/plugin/tui";
import { createMemo, Show } from "solid-js";
import { contextUsage } from "../../util/session";
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD"
});
export function SidebarContext(props) {
  const theme = props.context.theme;
  const msg = createMemo(() => props.context.data.session.message.list(props.sessionID));
  const session = createMemo(() => props.context.data.session.get(props.sessionID));
  const cost = createMemo(() => props.context.data.session.cost(props.sessionID));
  const state = createMemo(() => contextUsage(msg(), props.context.data.location.model.list(session()?.location), session()?.revert?.messageID));
  return _$createComponent(Show, {
    get when() {
      return state() || cost() > 0;
    },
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("text"),
        _el$3 = _$createElement("b");
      _$insertNode(_el$, _el$2);
      _$insertNode(_el$2, _el$3);
      _$insertNode(_el$3, _$createTextNode(`Context`));
      _$insert(_el$, _$createComponent(Show, {
        get when() {
          return state();
        },
        children: value => [(() => {
          var _el$7 = _$createElement("text"),
            _el$8 = _$createTextNode(` tokens`);
          _$insertNode(_el$7, _el$8);
          _$insert(_el$7, () => value().tokens.toLocaleString(), _el$8);
          _$effect(_$p => _$setProp(_el$7, "fg", theme.text.muted, _$p));
          return _el$7;
        })(), _$createComponent(Show, {
          get when() {
            return value().percent !== undefined;
          },
          get children() {
            var _el$9 = _$createElement("text"),
              _el$0 = _$createTextNode(`% used`);
            _$insertNode(_el$9, _el$0);
            _$insert(_el$9, () => value().percent, _el$0);
            _$effect(_$p => _$setProp(_el$9, "fg", theme.text.muted, _$p));
            return _el$9;
          }
        })]
      }), null);
      _$insert(_el$, _$createComponent(Show, {
        get when() {
          return cost() > 0;
        },
        get children() {
          var _el$5 = _$createElement("text"),
            _el$6 = _$createTextNode(` spent`);
          _$insertNode(_el$5, _el$6);
          _$insert(_el$5, () => money.format(cost()), _el$6);
          _$effect(_$p => _$setProp(_el$5, "fg", theme.text.muted, _$p));
          return _el$5;
        }
      }), null);
      _$effect(_$p => _$setProp(_el$2, "fg", theme.text.base, _$p));
      return _el$;
    }
  });
}
export default Plugin.define({
  id: "opencode.sidebar.context",
  setup(context) {
    context.ui.slot({
      append: "sidebar.content",
      render: props => _$createComponent(SidebarContext, {
        context: context,
        get sessionID() {
          return props.sessionID;
        }
      })
    });
  }
});