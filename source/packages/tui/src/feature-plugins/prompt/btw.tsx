import { createTextNode as _$createTextNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Plugin } from "@opencode/plugin/tui";
import { TextAttributes } from "@opentui/core";
import { useKeyboard, useTerminalDimensions } from "@opentui/solid";
import { createMemo, createSignal, Show } from "solid-js";
import { Spinner } from "../../component/spinner";
import { useConfig } from "../../config";
import { useClipboard } from "../../context/clipboard";
import { Keymap } from "../../context/keymap";
import { useTheme, useThemes } from "../../context/theme";
import { usePlugin } from "../../plugin/context";
import { DIALOG_INSET, DialogBleed, DialogFooter, DialogHeader, DialogLayout } from "../../ui/dialog";
import { useSessionLinks } from "../../ui/session-link";
import { useToast } from "../../ui/toast";
import { getScrollAcceleration } from "../../util/scroll";

// session.generate exposes the session's tools but runs no tool loop, so a
// tool call would surface as an empty answer.
const instructions = ["The user is asking a quick side question about the conversation so far.", "Answer directly and concisely in markdown from what you already know.", "Do not call any tools and do not take any actions."].join(" ");
export default Plugin.define({
  id: "opencode.btw",
  setup(context) {
    const [pending, setPending] = createSignal(0);
    context.ui.slot({
      append: "prompt.footer.status",
      render: () => {
        const theme = useTheme();
        return _$createComponent(Show, {
          get when() {
            return pending() > 0;
          },
          get children() {
            var _el$ = _$createElement("box");
            _$setProp(_el$, "flexShrink", 0);
            _$insert(_el$, _$createComponent(Spinner, {
              get color() {
                return theme.hue.interactive[200];
              },
              children: "/btw"
            }));
            return _el$;
          }
        });
      }
    });
    context.ui.slot({
      append: "app",
      render() {
        const toast = useToast();
        // Dialogs render beside PluginProvider, so Answer cannot call usePlugin().
        const plugins = usePlugin();
        context.keymap.layer(() => ({
          mode: "global",
          commands: [{
            id: "session.aside",
            title: "Ask a side question",
            description: "One-shot answer from the session's context without adding to the conversation",
            group: "Session",
            palette: true,
            slash: {
              name: "btw",
              arguments: true
            },
            async run(input) {
              const route = context.ui.router.current();
              if (route.type !== "session") {
                toast.show({
                  message: "Open a session first",
                  variant: "warning"
                });
                return;
              }
              const question = input?.trim() || (await context.ui.dialog.prompt({
                title: "/btw",
                placeholder: "Ask anything"
              }));
              if (!question) return;
              setPending(count => count + 1);
              await context.client.session.generate({
                sessionID: route.sessionID,
                prompt: [instructions, question].join("\n\n")
              }).then(result => {
                context.ui.dialog.show(() => _$createComponent(Answer, {
                  question: question,
                  get answer() {
                    return result.text.trim();
                  },
                  get markdown() {
                    return plugins.markdown;
                  }
                }));
                context.ui.dialog.set({
                  size: "large",
                  centered: true
                });
              }).catch(cause => toast.error(cause)).finally(() => setPending(count => count - 1));
            }
          }]
        }));
        return null;
      }
    });
  }
});
export function Answer(props) {
  const toast = useToast();
  const clipboard = useClipboard();
  const theme = useTheme().surface("dialog");
  const overlay = useTheme();
  const syntax = useThemes().currentSyntax;
  const config = useConfig().data;
  const dimensions = useTerminalDimensions();
  const maxHeight = createMemo(() => Math.max(8, Math.floor(dimensions().height * 0.6)));
  const [copied, setCopied] = createSignal(false);
  let scroll;
  const copy = () => {
    void clipboard.write(props.answer).then(() => setCopied(true)).catch(toast.error);
  };
  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [{
      bind: "c",
      title: "Copy answer",
      group: "Dialog",
      run: copy
    }]
  }));
  useKeyboard(event => {
    if (!scroll) return;
    if (event.name === "up" || event.name === "k") return scroll.scrollBy(-1);
    if (event.name === "down" || event.name === "j") return scroll.scrollBy(1);
    if (event.name === "pageup") return scroll.scrollBy(-maxHeight());
    if (event.name === "pagedown") return scroll.scrollBy(maxHeight());
    if (event.name === "home") return scroll.scrollTo(0);
    if (event.name === "end") return scroll.scrollTo(scroll.scrollHeight);
  });
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        gap: 2,
        get titleView() {
          return (() => {
            var _el$6 = _$createElement("text");
            _$insertNode(_el$6, _$createTextNode(`/btw`));
            _$setProp(_el$6, "flexShrink", 0);
            _$effect(_p$ => {
              var _v$9 = TextAttributes.BOLD,
                _v$0 = theme.text.base;
              _v$9 !== _p$.e && (_p$.e = _$setProp(_el$6, "attributes", _v$9, _p$.e));
              _v$0 !== _p$.t && (_p$.t = _$setProp(_el$6, "fg", _v$0, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$6;
          })();
        },
        get children() {
          var _el$5 = _$createElement("text");
          _$setProp(_el$5, "wrapMode", "none");
          _$setProp(_el$5, "flexGrow", 1);
          _$setProp(_el$5, "truncate", true);
          _$insert(_el$5, () => props.question.replace(/\s+/g, " "));
          _$effect(_$p => _$setProp(_el$5, "fg", theme.text.muted, _$p));
          return _el$5;
        }
      });
    },
    get footer() {
      return {
        actions: {
          primary: [copied() ? {
            title: "✓ copied",
            color: theme.text.feedback.success.base,
            onTrigger: copy
          } : {
            title: "copy response",
            key: "c",
            onTrigger: copy
          }]
        }
      };
    },
    get legacyFooter() {
      return _$createComponent(DialogFooter, {
        get actions() {
          return {
            secondary: [copied() ? {
              title: "✓ copied",
              color: theme.text.feedback.success.base,
              onTrigger: copy
            } : {
              title: "copy",
              key: "c",
              onTrigger: copy
            }, {
              title: "scroll",
              key: "j/k ↑/↓"
            }]
          };
        }
      });
    },
    get children() {
      return _$createComponent(DialogBleed, {
        get children() {
          var _el$2 = _$createElement("scrollbox"),
            _el$3 = _$createElement("box"),
            _el$4 = _$createElement("markdown");
          _$insertNode(_el$2, _el$3);
          _$use(element => scroll = element, _el$2);
          _$setProp(_el$2, "contentOptions", {
            minHeight: 0
          });
          _$setProp(_el$2, "scrollbarOptions", {
            visible: false
          });
          _$insertNode(_el$3, _el$4);
          _$setProp(_el$3, "paddingLeft", DIALOG_INSET);
          _$setProp(_el$3, "paddingRight", DIALOG_INSET);
          _$setProp(_el$3, "paddingTop", 1);
          _$setProp(_el$3, "paddingBottom", 1);
          var _ref$ = useSessionLinks();
          typeof _ref$ === "function" && _$use(_ref$, _el$4);
          _$setProp(_el$4, "conceal", true);
          _$setProp(_el$4, "internalBlockMode", "top-level");
          _$setProp(_el$4, "tableOptions", {
            style: "grid",
            cellPaddingX: 1
          });
          _$effect(_p$ => {
            var _v$ = maxHeight(),
              _v$2 = overlay.background.raised.high,
              _v$3 = getScrollAcceleration(config),
              _v$4 = syntax(),
              _v$5 = props.markdown(),
              _v$6 = props.answer,
              _v$7 = overlay.markdown.text,
              _v$8 = overlay.background.raised.high;
            _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "maxHeight", _v$, _p$.e));
            _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "backgroundColor", _v$2, _p$.t));
            _v$3 !== _p$.a && (_p$.a = _$setProp(_el$2, "scrollAcceleration", _v$3, _p$.a));
            _v$4 !== _p$.o && (_p$.o = _$setProp(_el$4, "syntaxStyle", _v$4, _p$.o));
            _v$5 !== _p$.i && (_p$.i = _$setProp(_el$4, "renderNode", _v$5, _p$.i));
            _v$6 !== _p$.n && (_p$.n = _$setProp(_el$4, "content", _v$6, _p$.n));
            _v$7 !== _p$.s && (_p$.s = _$setProp(_el$4, "fg", _v$7, _p$.s));
            _v$8 !== _p$.h && (_p$.h = _$setProp(_el$4, "bg", _v$8, _p$.h));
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
          return _el$2;
        }
      });
    }
  });
}