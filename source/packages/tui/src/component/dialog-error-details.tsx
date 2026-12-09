import { createComponent as _$createComponent } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { TextAttributes } from "@opentui/core";
import { useKeyboard, useTerminalDimensions } from "@opentui/solid";
import { createSignal, Show } from "solid-js";
import { useConfig } from "../config";
import { useClipboard } from "../context/clipboard";
import { Keymap } from "../context/keymap";
import { useLocation } from "../context/location";
import { useRoute } from "../context/route";
import { getScrollAcceleration } from "../util/scroll";
import { useTheme } from "../context/theme";
import { emptyPrompt } from "../prompt/history";
import { DIALOG_INSET, DialogFooter, DialogHeader, DialogLayout, dialogWidth, useDialog } from "../ui/dialog";
import { FilePath } from "../ui/file-path";
import { useToast } from "../ui/toast";
import { errorDetails } from "../util/error-details";
export function DialogErrorDetails(props) {
  const clipboard = useClipboard();
  const dialog = useDialog();
  const location = useLocation();
  const route = useRoute();
  const toast = useToast();
  const theme = useTheme().surface("dialog");
  const dimensions = useTerminalDimensions();
  const config = useConfig().data;
  const [copied, setCopied] = createSignal(false);
  let scroll;
  const copy = () => {
    void clipboard.write(errorDetails(props).text).then(() => setCopied(true)).catch(toast.error);
  };
  const investigate = () => {
    route.navigate({
      type: "home",
      location: location.ref,
      prompt: {
        ...emptyPrompt(),
        text: errorDetails(props).prompt
      }
    });
    dialog.clear();
  };
  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [{
      bind: "escape",
      title: "Back",
      group: "Dialog",
      run: props.onBack
    }, {
      bind: "c",
      title: "Copy details",
      group: "Dialog",
      run: copy
    }, {
      bind: "i",
      title: "Investigate error",
      group: "Dialog",
      run: investigate
    }]
  }));
  const actions = () => [{
    title: "investigate",
    key: "i",
    onTrigger: investigate
  }, copied() ? {
    title: "✓ copied",
    color: theme.text.feedback.success.base,
    onTrigger: copy
  } : {
    title: "copy details",
    key: "c",
    onTrigger: copy
  }];
  useKeyboard(event => {
    if (event.name === "up") return scroll?.scrollBy(-1);
    if (event.name === "down") return scroll?.scrollBy(1);
    if (event.name === "pageup") return scroll?.scrollBy(-20);
    if (event.name === "pagedown") return scroll?.scrollBy(20);
    if (event.name === "home") return scroll?.scrollTo(0);
    if (event.name === "end" && scroll) return scroll.scrollTo(scroll.scrollHeight);
  });
  return _$createComponent(DialogLayout, {
    get header() {
      return (() => {
        var _el$5 = _$createElement("box");
        _$insert(_el$5, _$createComponent(DialogHeader, {
          gap: 2,
          get onClose() {
            return props.onBack;
          },
          get titleView() {
            return (() => {
              var _el$6 = _$createElement("text");
              _$setProp(_el$6, "flexGrow", 1);
              _$setProp(_el$6, "minWidth", 0);
              _$setProp(_el$6, "wrapMode", "none");
              _$setProp(_el$6, "truncate", true);
              _$insert(_el$6, () => props.title);
              _$effect(_p$ => {
                var _v$3 = TextAttributes.BOLD,
                  _v$4 = theme.text.base;
                _v$3 !== _p$.e && (_p$.e = _$setProp(_el$6, "attributes", _v$3, _p$.e));
                _v$4 !== _p$.t && (_p$.t = _$setProp(_el$6, "fg", _v$4, _p$.t));
                return _p$;
              }, {
                e: undefined,
                t: undefined
              });
              return _el$6;
            })();
          }
        }), null);
        _$insert(_el$5, _$createComponent(Show, {
          get when() {
            return props.source;
          },
          children: source => _$createComponent(FilePath, {
            get value() {
              return source();
            },
            get maxWidth() {
              return Math.min(dialogWidth(dialog.size), dimensions().width - 2) - DIALOG_INSET * 2;
            },
            get fg() {
              return theme.text.muted;
            }
          })
        }), null);
        return _el$5;
      })();
    },
    get footer() {
      return {
        actions: {
          primary: actions()
        }
      };
    },
    get legacyFooter() {
      return _$createComponent(DialogFooter, {
        get actions() {
          return {
            secondary: actions(),
            primary: [{
              title: "scroll",
              key: "↑/↓"
            }]
          };
        }
      });
    },
    get children() {
      return [(() => {
        var _el$ = _$createElement("scrollbox"),
          _el$2 = _$createElement("text");
        _$insertNode(_el$, _el$2);
        _$use(element => scroll = element, _el$);
        _$setProp(_el$, "maxHeight", 20);
        _$setProp(_el$, "contentOptions", {
          minHeight: 0
        });
        _$setProp(_el$, "scrollbarOptions", {
          visible: false
        });
        _$setProp(_el$2, "wrapMode", "word");
        _$insert(_el$2, () => props.error);
        _$effect(_p$ => {
          var _v$ = getScrollAcceleration(config),
            _v$2 = theme.text.base;
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "scrollAcceleration", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "fg", _v$2, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$;
      })(), _$createComponent(Show, {
        get when() {
          return props.diagnosticRef;
        },
        get children() {
          var _el$3 = _$createElement("text"),
            _el$4 = _$createTextNode(`Reference: `);
          _$insertNode(_el$3, _el$4);
          _$insert(_el$3, () => props.diagnosticRef, null);
          _$effect(_$p => _$setProp(_el$3, "fg", theme.text.muted, _$p));
          return _el$3;
        }
      })];
    }
  });
}