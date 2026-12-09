import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Plugin } from "@opencode/plugin/tui";
import { createMemo, For, Show } from "solid-js";
import { TodoItem } from "../../component/todo-item";
import { sessionTodos } from "../../util/todo";
export function SidebarTodo(props) {
  const [view, updateView] = props.context.storage.store("view", {
    initial: {
      open: true
    }
  });
  const theme = props.context.theme;
  const list = createMemo(() => sessionTodos(props.context.data.session.message.list(props.sessionID), props.context.data.session.get(props.sessionID)?.revert?.messageID));
  const remaining = createMemo(() => list().filter(item => item.status === "pending" || item.status === "in_progress").length);
  return _$createComponent(Show, {
    get when() {
      return list().length > 0;
    },
    get children() {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("box"),
        _el$4 = _$createElement("text"),
        _el$5 = _$createElement("b");
      _$insertNode(_el$, _el$2);
      _$insertNode(_el$2, _el$4);
      _$setProp(_el$2, "flexDirection", "row");
      _$setProp(_el$2, "gap", 1);
      _$setProp(_el$2, "onMouseDown", () => {
        if (list().length <= 2) return;
        void updateView(draft => {
          draft.open = !draft.open;
        }).catch(error => console.error("Failed to persist todo sidebar state", error));
      });
      _$insert(_el$2, _$createComponent(Show, {
        get when() {
          return list().length > 2;
        },
        get children() {
          var _el$3 = _$createElement("text");
          _$insert(_el$3, () => view.open ? "▼" : "▶");
          _$effect(_$p => _$setProp(_el$3, "fg", theme.text.base, _$p));
          return _el$3;
        }
      }), _el$4);
      _$insertNode(_el$4, _el$5);
      _$insertNode(_el$5, _$createTextNode(`Todo`));
      _$insert(_el$4, _$createComponent(Show, {
        get when() {
          return _$memo(() => list().length > 2)() && !view.open;
        },
        get children() {
          var _el$7 = _$createElement("span"),
            _el$8 = _$createTextNode(` (`),
            _el$9 = _$createTextNode(` remaining)`);
          _$insertNode(_el$7, _el$8);
          _$insertNode(_el$7, _el$9);
          _$insert(_el$7, remaining, _el$9);
          _$effect(_$p => _$setProp(_el$7, "style", {
            fg: theme.text.muted
          }, _$p));
          return _el$7;
        }
      }), null);
      _$insert(_el$, _$createComponent(Show, {
        get when() {
          return list().length <= 2 || view.open;
        },
        get children() {
          return _$createComponent(For, {
            get each() {
              return list();
            },
            children: item => _$createComponent(TodoItem, {
              theme: theme,
              todo: item
            })
          });
        }
      }), null);
      _$effect(_$p => _$setProp(_el$4, "fg", theme.text.base, _$p));
      return _el$;
    }
  });
}
export default Plugin.define({
  id: "opencode.sidebar.todo",
  setup(context) {
    context.ui.slot({
      append: "sidebar.content",
      render: props => _$createComponent(SidebarTodo, {
        context: context,
        get sessionID() {
          return props.sessionID;
        }
      })
    });
  }
});