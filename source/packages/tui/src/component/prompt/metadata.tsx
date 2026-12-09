import { insert as _$insert } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { RGBA, TextAttributes } from "@opentui/core";
import { useTerminalDimensions } from "@opentui/solid";
import { createMemo, Show } from "solid-js";
import { useTheme } from "../../context/theme";
import { Locale } from "../../util/locale";
import { stringWidth } from "../../util/string-width";
export function PromptMetadataRow(props) {
  const theme = useTheme();
  const dimensions = useTerminalDimensions();
  const layout = createMemo(() => {
    if (props.mode === "shell") return {
      agent: props.agent ?? "Shell",
      model: ""
    };
    return promptMetadataLayout({
      width: Math.max(0, dimensions().width - (dimensions().width < 44 ? 9 : 13)),
      terminalWidth: dimensions().width,
      agent: props.agent ?? "",
      auto: props.auto,
      model: props.model,
      provider: props.provider,
      variant: props.variant,
      limit: props.limit?.text
    });
  });
  return (() => {
    var _el$ = _$createElement("box");
    _$setProp(_el$, "flexDirection", "row");
    _$setProp(_el$, "gap", 1);
    _$setProp(_el$, "flexGrow", 1);
    _$setProp(_el$, "flexShrink", 1);
    _$setProp(_el$, "minWidth", 0);
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!(props.mode === "shell" || props.agent))() && (layout().agent || layout().model);
      },
      get fallback() {
        return (() => {
          var _el$8 = _$createElement("box");
          _$setProp(_el$8, "height", 1);
          return _el$8;
        })();
      },
      get children() {
        return [_$createComponent(Show, {
          get when() {
            return layout().agent;
          },
          children: agent => (() => {
            var _el$9 = _$createElement("text");
            _$insert(_el$9, agent);
            _$effect(_$p => _$setProp(_el$9, "fg", fade(props.highlight, props.agentAlpha), _$p));
            return _el$9;
          })()
        }), _$createComponent(Show, {
          get when() {
            return _$memo(() => props.mode === "normal")() && layout().auto;
          },
          get children() {
            var _el$2 = _$createElement("text");
            _$insertNode(_el$2, _$createTextNode(`auto`));
            _$effect(_$p => _$setProp(_el$2, "fg", fade(theme.text.muted, props.agentAlpha), _$p));
            return _el$2;
          }
        }), _$createComponent(Show, {
          get when() {
            return _$memo(() => props.mode === "normal")() && layout().model;
          },
          get children() {
            var _el$4 = _$createElement("box"),
              _el$7 = _$createElement("text");
            _$insertNode(_el$4, _el$7);
            _$setProp(_el$4, "flexDirection", "row");
            _$setProp(_el$4, "gap", 1);
            _$setProp(_el$4, "flexGrow", 1);
            _$setProp(_el$4, "flexShrink", 1);
            _$setProp(_el$4, "minWidth", 0);
            _$insert(_el$4, _$createComponent(Show, {
              get when() {
                return layout().agent;
              },
              get children() {
                var _el$5 = _$createElement("text");
                _$insertNode(_el$5, _$createTextNode(`·`));
                _$effect(_$p => _$setProp(_el$5, "fg", fade(theme.text.muted, props.modelAlpha), _$p));
                return _el$5;
              }
            }), _el$7);
            _$setProp(_el$7, "flexShrink", 1);
            _$setProp(_el$7, "minWidth", 0);
            _$setProp(_el$7, "wrapMode", "none");
            _$setProp(_el$7, "truncate", true);
            _$insert(_el$7, () => layout().model);
            _$insert(_el$4, _$createComponent(Show, {
              get when() {
                return layout().provider;
              },
              children: provider => (() => {
                var _el$0 = _$createElement("text");
                _$setProp(_el$0, "flexShrink", 0);
                _$insert(_el$0, provider);
                _$effect(_$p => _$setProp(_el$0, "fg", fade(theme.text.muted, props.modelAlpha), _$p));
                return _el$0;
              })()
            }), null);
            _$insert(_el$4, _$createComponent(Show, {
              get when() {
                return layout().variant;
              },
              children: variant => [(() => {
                var _el$1 = _$createElement("text");
                _$insertNode(_el$1, _$createTextNode(`·`));
                _$effect(_$p => _$setProp(_el$1, "fg", fade(theme.text.muted, props.variantAlpha), _$p));
                return _el$1;
              })(), (() => {
                var _el$11 = _$createElement("text");
                _$insert(_el$11, variant);
                _$effect(_p$ => {
                  var _v$ = fade(theme.text.feedback.warning.base, props.variantAlpha),
                    _v$2 = TextAttributes.BOLD;
                  _v$ !== _p$.e && (_p$.e = _$setProp(_el$11, "fg", _v$, _p$.e));
                  _v$2 !== _p$.t && (_p$.t = _$setProp(_el$11, "attributes", _v$2, _p$.t));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined
                });
                return _el$11;
              })()]
            }), null);
            _$insert(_el$4, _$createComponent(Show, {
              get when() {
                return _$memo(() => !!layout().limit)() ? props.limit : undefined;
              },
              children: limit => (() => {
                var _el$12 = _$createElement("text");
                _$setProp(_el$12, "flexShrink", 0);
                _$setProp(_el$12, "marginLeft", 1);
                _$setProp(_el$12, "wrapMode", "none");
                _$insert(_el$12, () => limit().text);
                _$effect(_$p => _$setProp(_el$12, "fg", fade(limit().danger ? theme.text.feedback.error.base : theme.text.muted, props.modelAlpha), _$p));
                return _el$12;
              })()
            }), null);
            _$effect(_$p => _$setProp(_el$7, "fg", fade(props.muted ? theme.text.muted : theme.text.base, props.modelAlpha), _$p));
            return _el$4;
          }
        })];
      }
    }));
    return _el$;
  })();
}
function fade(color, alpha) {
  return RGBA.fromValues(color.r, color.g, color.b, color.a * alpha);
}
function promptMetadataLayout(input) {
  const agent = input.terminalWidth < 44 ? undefined : input.agent;
  const provider = input.terminalWidth < 44 ? "" : input.provider;
  const limit = input.limit;
  const candidates = [{
    agent,
    auto: input.auto,
    model: input.model,
    provider,
    variant: input.variant,
    limit
  }, {
    agent,
    model: input.model,
    provider,
    variant: input.variant,
    limit
  }, {
    agent,
    model: input.model,
    provider: provider.split(" / ").at(-1) ?? provider,
    variant: input.variant,
    limit
  }, {
    agent,
    model: input.model,
    variant: input.variant,
    limit
  }];
  const fit = candidates.find(candidate => stringWidth(text(candidate)) <= input.width);
  if (fit) return fit;
  const prefix = agent ? `${agent} · ` : "";
  const suffix = `${input.variant ? ` · ${input.variant}` : ""}${limit ? `  ${limit}` : ""}`;
  return {
    agent,
    model: Locale.truncateWidth(input.model, Math.max(9, input.width - stringWidth(prefix) - stringWidth(suffix))).replace(/\s+…$/, "…"),
    variant: input.variant,
    limit
  };
}
function text(input) {
  return [...(input.agent ? [input.agent] : []), ...(input.auto ? ["auto"] : []), ...(input.model ? [...(input.agent ? ["·"] : []), input.model] : []), ...(input.provider ? [input.provider] : []), ...(input.variant ? ["·", input.variant] : []), ...(input.limit ? [` ${input.limit}`] : [])].join(" ");
}