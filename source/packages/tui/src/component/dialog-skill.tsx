import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { TextAttributes } from "@opentui/core";
import { DialogSelect } from "../ui/dialog-select";
import { createResource, createMemo, createSignal, Match, Switch } from "solid-js";
import { DIALOG_LIST_INSET, useDialog } from "../ui/dialog";
import { useTheme } from "../context/theme";
import { errorMessage } from "../util/error";
import { useData } from "../context/data";
export function DialogSkill(props) {
  const dialog = useDialog();
  const data = useData();
  const theme = useTheme();
  dialog.setSize("large");
  const [loadError, setLoadError] = createSignal();
  const [skills] = createResource(() => Promise.resolve().then(async () => {
    const current = data.location.skill.list(props.location);
    if (current) return current;
    await data.location.skill.sync(props.location);
    return data.location.skill.list(props.location) ?? [];
  })
  // Catch so the rejected resource never reaches the memo below: reading
  // skills() in an errored state re-throws and tears down the dialog.
  .catch(error => {
    setLoadError(error);
    return undefined;
  }));
  const showError = createMemo(() => Boolean(loadError()));
  const options = createMemo(() => {
    if (showError()) return [];
    const list = skills() ?? [];
    const maxWidth = Math.max(0, ...list.map(s => s.name.length));
    return list.map(skill => ({
      title: skill.name.padEnd(maxWidth),
      description: skill.description?.replace(/\s+/g, " ").trim(),
      value: skill.id,
      onSelect: () => {
        props.onSelect(skill.id);
        dialog.clear();
      }
    }));
  });
  return _$createComponent(DialogSelect, {
    title: "Skills",
    get options() {
      return options();
    },
    get renderFilter() {
      return _$memo(() => !!!showError())() && !skills.loading;
    },
    get locked() {
      return showError() || skills.loading;
    },
    get emptyView() {
      return _$createComponent(Switch, {
        get fallback() {
          return (() => {
            var _el$0 = _$createElement("box"),
              _el$1 = _$createElement("text");
            _$insertNode(_el$0, _el$1);
            _$setProp(_el$0, "paddingLeft", DIALOG_LIST_INSET);
            _$setProp(_el$0, "paddingRight", DIALOG_LIST_INSET);
            _$insertNode(_el$1, _$createTextNode(`No skills available`));
            _$effect(_$p => _$setProp(_el$1, "fg", theme.text.muted, _$p));
            return _el$0;
          })();
        },
        get children() {
          return [_$createComponent(Match, {
            get when() {
              return showError();
            },
            get children() {
              var _el$ = _$createElement("box"),
                _el$2 = _$createElement("text"),
                _el$4 = _$createElement("text"),
                _el$5 = _$createElement("text");
              _$insertNode(_el$, _el$2);
              _$insertNode(_el$, _el$4);
              _$insertNode(_el$, _el$5);
              _$setProp(_el$, "paddingLeft", DIALOG_LIST_INSET);
              _$setProp(_el$, "paddingRight", DIALOG_LIST_INSET);
              _$insertNode(_el$2, _$createTextNode(`Could not load skills`));
              _$insert(_el$4, () => errorMessage(loadError()));
              _$insertNode(_el$5, _$createTextNode(`Close and reopen Skills to try again.`));
              _$effect(_p$ => {
                var _v$ = theme.text.feedback.error.base,
                  _v$2 = TextAttributes.BOLD,
                  _v$3 = theme.text.muted,
                  _v$4 = theme.text.muted;
                _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "fg", _v$, _p$.e));
                _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "attributes", _v$2, _p$.t));
                _v$3 !== _p$.a && (_p$.a = _$setProp(_el$4, "fg", _v$3, _p$.a));
                _v$4 !== _p$.o && (_p$.o = _$setProp(_el$5, "fg", _v$4, _p$.o));
                return _p$;
              }, {
                e: undefined,
                t: undefined,
                a: undefined,
                o: undefined
              });
              return _el$;
            }
          }), _$createComponent(Match, {
            get when() {
              return skills.loading;
            },
            get children() {
              var _el$7 = _$createElement("box"),
                _el$8 = _$createElement("text");
              _$insertNode(_el$7, _el$8);
              _$setProp(_el$7, "paddingLeft", DIALOG_LIST_INSET);
              _$setProp(_el$7, "paddingRight", DIALOG_LIST_INSET);
              _$insertNode(_el$8, _$createTextNode(`Loading skills…`));
              _$effect(_$p => _$setProp(_el$8, "fg", theme.text.muted, _$p));
              return _el$7;
            }
          })];
        }
      });
    },
    get noMatchView() {
      return (() => {
        var _el$11 = _$createElement("box"),
          _el$12 = _$createElement("text");
        _$insertNode(_el$11, _el$12);
        _$setProp(_el$11, "paddingLeft", DIALOG_LIST_INSET);
        _$setProp(_el$11, "paddingRight", DIALOG_LIST_INSET);
        _$insertNode(_el$12, _$createTextNode(`No skills found`));
        _$effect(_$p => _$setProp(_el$12, "fg", theme.text.muted, _$p));
        return _el$11;
      })();
    }
  });
}