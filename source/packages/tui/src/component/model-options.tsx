import { memo as _$memo } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { For, Show } from "solid-js";
import { useTheme } from "../context/theme";
import { modelPreferenceKey } from "../model-preference";
export function prioritizeFavorites(options, favorites) {
  return options.toSorted((a, b) => Number(favorites.has(modelPreferenceKey(b.value))) - Number(favorites.has(modelPreferenceKey(a.value))));
}

// The server owns model order (`Model.available()`: preferred free models first when signed out, newest first
// otherwise). This only applies the picker's grouping and keeps the server's order for everything else.
export function sortModelOptions(options, grouped = true) {
  return options.toSorted((a, b) => {
    const provider = grouped ? Number(b.providerID === "opencode-go") - Number(a.providerID === "opencode-go") || Number(b.providerID === "opencode") - Number(a.providerID === "opencode") : 0;
    if (provider !== 0) return provider;
    const name = grouped ? (a.providerName ?? "").localeCompare(b.providerName ?? "") : 0;
    if (name !== 0) return name;
    return Number(b.free === true) - Number(a.free === true);
  });
}
export function isFreeModel(model) {
  return model.cost.length > 0 && model.cost.every(cost => cost.input === 0);
}

/** The favorite marker. A styled span keeps its color on the highlighted row, where plain trailing text turns secondary. */
export function FavoriteMarker() {
  const theme = useTheme().surface("dialog");
  return (() => {
    var _el$ = _$createElement("span");
    _$insertNode(_el$, _$createTextNode(`*`));
    _$effect(_$p => _$setProp(_el$, "style", {
      fg: theme.text.formfield.selected
    }, _$p));
    return _el$;
  })();
}

/**
 * Price, input modalities, context window and reasoning support for the selected model, after what its usage limits
 * leave when `usage` says so.
 */
export function ModelDetail(props) {
  const theme = useTheme().surface("dialog");
  const price = () => {
    if (isFreeModel(props.model)) return "Free";
    const cost = props.model.cost[0];
    if (!cost) return "";
    return `$${dollars(cost.input)}/$${dollars(cost.output)}`;
  };
  const facts = () => [props.model.capabilities.input.map(modality).join(", "), tokens(props.model.limit.context), ...(props.model.variants.length > 0 ? ["Reasoning"] : [])].filter(Boolean);
  const list = items => (() => {
    var _el$3 = _$createElement("text");
    _$setProp(_el$3, "wrapMode", "none");
    _$setProp(_el$3, "flexShrink", 0);
    _$insert(_el$3, _$createComponent(For, {
      each: items,
      children: (fact, index) => [_$memo(() => _$memo(() => index() > 0)() && (() => {
        var _el$4 = _$createElement("span");
        _$insertNode(_el$4, _$createTextNode(` · `));
        _$effect(_$p => _$setProp(_el$4, "style", {
          fg: theme.hue.neutral[400]
        }, _$p));
        return _el$4;
      })()), fact]
    }));
    _$effect(_$p => _$setProp(_el$3, "fg", theme.text.muted, _$p));
    return _el$3;
  })();
  return _$createComponent(Show, {
    get when() {
      return props.usage;
    },
    get fallback() {
      return (() => {
        var _el$6 = _$createElement("box");
        _$setProp(_el$6, "flexDirection", "row");
        _$setProp(_el$6, "gap", 2);
        _$insert(_el$6, _$createComponent(Show, {
          get when() {
            return props.price !== false;
          },
          get children() {
            var _el$7 = _$createElement("text");
            _$setProp(_el$7, "wrapMode", "none");
            _$insert(_el$7, price);
            _$effect(_$p => _$setProp(_el$7, "fg", theme.text.muted, _$p));
            return _el$7;
          }
        }), null);
        _$insert(_el$6, () => list(facts()), null);
        _$effect(_$p => _$setProp(_el$6, "justifyContent", props.price === false ? "flex-start" : "space-between", _$p));
        return _el$6;
      })();
    },
    children: usage => (() => {
      var _el$8 = _$createElement("box"),
        _el$9 = _$createElement("text");
      _$insertNode(_el$8, _el$9);
      _$setProp(_el$8, "flexDirection", "row");
      _$setProp(_el$8, "justifyContent", "space-between");
      _$setProp(_el$8, "gap", 2);
      _$setProp(_el$9, "wrapMode", "none");
      _$insert(_el$9, () => usage().text);
      _$insert(_el$8, () => list([...(price() && price() !== "Free" ? [`${price()} per 1M`] : [price()]), ...facts()].filter(Boolean)), null);
      _$effect(_$p => _$setProp(_el$9, "fg", usage().danger ? theme.text.feedback.error.base : theme.text.muted, _$p));
      return _el$8;
    })()
  });
}
function dollars(value) {
  return String(Number(value.toFixed(2)));
}
function modality(value) {
  if (value === "pdf") return "PDF";
  return value.charAt(0).toUpperCase() + value.slice(1);
}
function tokens(value) {
  if (value >= 1_000_000) return `${Number((value / 1_000_000).toFixed(1))}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(value);
}