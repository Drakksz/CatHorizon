import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { createSignal, onCleanup, onMount, Show } from "solid-js";
import { useClient } from "../context/client";
import { useTheme } from "../context/theme";
import { SplitBorder } from "../ui/border";
import { useToast } from "../ui/toast";
import { errorMessage } from "../util/error";
import { Spinner } from "./spinner";
export function MigrationOverlay() {
  const client = useClient();
  const toast = useToast();
  const theme = useTheme();
  const [progress, setProgress] = createSignal();
  const abort = new AbortController();
  onMount(async () => {
    await Bun.sleep(1_000);
    void (async () => {
      while (true) {
        const status = await client.api.experimental.migration.v1.status({
          signal: abort.signal
        });
        setProgress(status.status === "running" ? status.progress : undefined);
        if (status.status === "completed") return;
        if (status.status === "error") throw new Error(status.error);
        await Bun.sleep(1_000);
      }
    })().catch(error => {
      if (abort.signal.aborted) return;
      setProgress(undefined);
      toast.show({
        variant: "error",
        title: "Data migration failed",
        message: errorMessage(error),
        duration: 10_000
      });
    });
  });
  onCleanup(() => abort.abort());
  const count = value => {
    if (value.numerator === undefined) return "";
    if (value.denominator === undefined) return ` ${value.numerator}`;
    return ` ${value.numerator}/${value.denominator}`;
  };
  return _$createComponent(Show, {
    get when() {
      return progress();
    },
    children: value => (() => {
      var _el$ = _$createElement("box");
      _$setProp(_el$, "position", "absolute");
      _$setProp(_el$, "zIndex", 10_000);
      _$setProp(_el$, "top", 1);
      _$setProp(_el$, "right", 2);
      _$setProp(_el$, "flexDirection", "row");
      _$setProp(_el$, "border", ["left"]);
      _$setProp(_el$, "paddingLeft", 2);
      _$setProp(_el$, "paddingRight", 2);
      _$setProp(_el$, "paddingTop", 1);
      _$setProp(_el$, "paddingBottom", 1);
      _$insert(_el$, _$createComponent(Spinner, {
        get color() {
          return theme.text.feedback.info.base;
        },
        get children() {
          return [_$memo(() => value().label), _$memo(() => count(value()))];
        }
      }));
      _$effect(_p$ => {
        var _v$ = theme.background.raised.high,
          _v$2 = theme.text.feedback.info.base,
          _v$3 = SplitBorder.customBorderChars;
        _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "backgroundColor", _v$, _p$.e));
        _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "borderColor", _v$2, _p$.t));
        _v$3 !== _p$.a && (_p$.a = _$setProp(_el$, "customBorderChars", _v$3, _p$.a));
        return _p$;
      }, {
        e: undefined,
        t: undefined,
        a: undefined
      });
      return _el$;
    })()
  });
}