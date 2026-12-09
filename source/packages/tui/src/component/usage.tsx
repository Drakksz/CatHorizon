import { memo as _$memo } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { TextAttributes } from "@opentui/core";
import { createEffect, createMemo, createSignal, For, Match, onCleanup, onMount, Show, Switch } from "solid-js";
import { useData } from "../context/data";
import { Keymap } from "../context/keymap";
import { useLocal } from "../context/local";
import { useLocation } from "../context/location";
import { useTheme } from "../context/theme";
import { SplitBorder } from "../ui/border";
import { Link } from "../ui/link";
import { DIALOG_LIST_INSET, DialogHeader, DialogLayout, useDialog } from "../ui/dialog";
import { DialogSelect } from "../ui/dialog-select";
import { useToast } from "../ui/toast";
import { formatDollars, formatReset, limitScope, modelUsage, goLimitLink, goLimitName, refusalReset, retryReset, servedByConsole, usageLevel } from "../util/usage-limits";

/**
 * The OpenCode Console limits on this location's models. Limits load once; `refresh` reloads them, since spend moves
 * with every request, and keeps showing the ones already loaded meanwhile.
 */
export function useUsageLimits() {
  const data = useData();
  const location = useLocation();
  const ref = () => location.ref ?? data.location.default();
  const providers = createMemo(() => new Map((data.location.provider.list(ref()) ?? []).map(item => [item.id, item])));
  const info = () => data.location.usage.limits(ref());
  const usage = model => {
    const value = info();
    return value ? modelUsage(value, model, providers().get(model.providerID)) : undefined;
  };
  return {
    /** Undefined until loaded, and null when the location isn't signed in to OpenCode Console. */
    info,
    load: (refresh = false) => {
      if (refresh) data.location.usage.invalidate(ref());
      void data.location.usage.sync(ref()).catch(() => undefined);
    },
    models: () => data.location.model.list(ref()) ?? [],
    usage,
    served: providerID => servedByConsole(providers().get(providerID)),
    /** A paid model OpenCode Console serves without any limit on it. */
    unlimited: model => Boolean(info()) && servedByConsole(providers().get(model.providerID)) && !model.cost.every(cost => cost.input === 0) && usage(model) === undefined
  };
}

/** How a model's limits read where they are short on space: nothing while there's plenty left. */
export function limitLabel(usage, model) {
  if (!usage) return undefined;
  const level = usageLevel(usage, model);
  if (level === "plenty") return undefined;
  if (level === "reached") return {
    text: "Limit reached",
    danger: true
  };
  return {
    text: `${formatDollars(usage.left)} left`,
    danger: level === "out"
  };
}

/** `/usage`: the models the workspace limits, with what each has left. */
export function DialogUsage() {
  const limits = useUsageLimits();
  const dialog = useDialog();
  const theme = useTheme().surface("dialog");
  onMount(() => limits.load(true));
  const key = model => `${model.providerID}/${model.id}`;
  const rows = createMemo(() => limits.models().flatMap(model => {
    const usage = limits.usage(model);
    return usage ? [{
      model,
      usage,
      level: usageLevel(usage, model)
    }] : [];
  }).toSorted((a, b) => a.model.name.localeCompare(b.model.name)));
  // Spend shared between models would look counted twice on every row, so only the selected one shows it.
  const [active, setActive] = createSignal();
  const selected = () => active() ?? (rows()[0] ? key(rows()[0].model) : undefined);
  const resets = () => Math.min(...rows().map(row => row.usage.resetsAt));
  return _$createComponent(Switch, {
    get children() {
      return [_$createComponent(Match, {
        get when() {
          return limits.info();
        },
        children: info => _$createComponent(DialogSelect, {
          title: "Usage",
          get description() {
            return [info().workspace.name ? `Workspace: ${info().workspace.name}` : undefined, rows().length > 0 ? `Resets ${formatReset(resets())}` : undefined].filter(Boolean).join(" · ");
          },
          placeholder: "Search models",
          get options() {
            return rows().map(row => ({
              title: row.model.name,
              value: key(row.model),
              footer: selected() === key(row.model) ? `${formatDollars(row.usage.left)} left` : undefined,
              footerColor: row.level === "out" || row.level === "reached" ? theme.text.feedback.error.base : undefined,
              onSelect: () => dialog.replace(() => _$createComponent(DialogUsageModel, {
                get model() {
                  return row.model;
                }
              }))
            }));
          },
          onMove: option => setActive(option.value),
          get emptyView() {
            return (() => {
              var _el$5 = _$createElement("box"),
                _el$6 = _$createElement("text");
              _$insertNode(_el$5, _el$6);
              _$setProp(_el$5, "paddingLeft", DIALOG_LIST_INSET);
              _$setProp(_el$5, "paddingRight", DIALOG_LIST_INSET);
              _$insertNode(_el$6, _$createTextNode(`No limits apply to your models. Paid models stop only if the workspace runs out of credits.`));
              _$setProp(_el$6, "wrapMode", "word");
              _$effect(_$p => _$setProp(_el$6, "fg", theme.text.muted, _$p));
              return _el$5;
            })();
          }
        })
      }), _$createComponent(Match, {
        get when() {
          return limits.info() === null;
        },
        get children() {
          return _$createComponent(DialogLayout, {
            get header() {
              return _$createComponent(DialogHeader, {
                title: "Usage"
              });
            },
            get children() {
              var _el$ = _$createElement("text");
              _$insertNode(_el$, _$createTextNode(`Sign in to OpenCode Console with /connect to see your workspace's usage limits.`));
              _$setProp(_el$, "wrapMode", "word");
              _$effect(_$p => _$setProp(_el$, "fg", theme.text.muted, _$p));
              return _el$;
            }
          });
        }
      }), _$createComponent(Match, {
        when: true,
        get children() {
          return _$createComponent(DialogLayout, {
            get header() {
              return _$createComponent(DialogHeader, {
                title: "Usage"
              });
            },
            get children() {
              var _el$3 = _$createElement("text");
              _$insertNode(_el$3, _$createTextNode(`Loading…`));
              _$effect(_$p => _$setProp(_el$3, "fg", theme.text.muted, _$p));
              return _el$3;
            }
          });
        }
      })];
    }
  });
}

/** Every limit on one model, the one setting what's left marked. */
export function DialogUsageModel(props) {
  const limits = useUsageLimits();
  const theme = useTheme().surface("dialog");
  const usage = () => limits.usage(props.model);
  const short = () => {
    const value = usage();
    if (!value) return false;
    const level = usageLevel(value, props.model);
    return level === "out" || level === "reached";
  };
  const workspace = () => limits.info()?.workspace.name;
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        get titleView() {
          return (() => {
            var _el$8 = _$createElement("text"),
              _el$9 = _$createElement("span");
            _$insertNode(_el$8, _el$9);
            _$insertNode(_el$9, _$createTextNode(`Usage › `));
            _$insert(_el$8, () => props.model.name, null);
            _$effect(_p$ => {
              var _v$ = theme.text.base,
                _v$2 = {
                  fg: theme.text.muted
                };
              _v$ !== _p$.e && (_p$.e = _$setProp(_el$8, "fg", _v$, _p$.e));
              _v$2 !== _p$.t && (_p$.t = _$setProp(_el$9, "style", _v$2, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$8;
          })();
        }
      });
    },
    get children() {
      return _$createComponent(Show, {
        get when() {
          return usage();
        },
        get fallback() {
          return (() => {
            var _el$1 = _$createElement("text"),
              _el$10 = _$createTextNode(`No limits apply to `),
              _el$11 = _$createTextNode(`.`);
            _$insertNode(_el$1, _el$10);
            _$insertNode(_el$1, _el$11);
            _$insert(_el$1, () => props.model.name, _el$11);
            _$effect(_$p => _$setProp(_el$1, "fg", theme.text.muted, _$p));
            return _el$1;
          })();
        },
        children: value => (() => {
          var _el$12 = _$createElement("box"),
            _el$13 = _$createElement("box"),
            _el$14 = _$createElement("text"),
            _el$15 = _$createTextNode(` remaining`),
            _el$16 = _$createElement("text"),
            _el$17 = _$createTextNode(`Resets `),
            _el$18 = _$createElement("box"),
            _el$19 = _$createElement("text");
          _$insertNode(_el$12, _el$13);
          _$insertNode(_el$12, _el$18);
          _$setProp(_el$12, "gap", 1);
          _$insertNode(_el$13, _el$14);
          _$insertNode(_el$13, _el$16);
          _$insertNode(_el$14, _el$15);
          _$insert(_el$14, () => formatDollars(value().left), _el$15);
          _$insertNode(_el$16, _el$17);
          _$insert(_el$16, () => formatReset(value().resetsAt), null);
          _$insertNode(_el$18, _el$19);
          _$insertNode(_el$19, _$createTextNode(`Limits`));
          _$insert(_el$18, _$createComponent(For, {
            get each() {
              return value().limits;
            },
            children: (item, index) => (() => {
              var _el$21 = _$createElement("box"),
                _el$22 = _$createElement("text"),
                _el$23 = _$createElement("span"),
                _el$24 = _$createTextNode(` `),
                _el$25 = _$createTextNode(` used of `),
                _el$26 = _$createElement("box"),
                _el$27 = _$createElement("text");
              _$insertNode(_el$21, _el$22);
              _$insertNode(_el$21, _el$26);
              _$insertNode(_el$22, _el$23);
              _$insertNode(_el$22, _el$25);
              _$insertNode(_el$23, _el$24);
              _$insert(_el$23, () => index() === 0 ? "•" : "-", _el$24);
              _$insert(_el$22, () => formatDollars(item.spent), _el$25);
              _$insert(_el$22, () => formatDollars(item.budget.limit), null);
              _$insertNode(_el$26, _el$27);
              _$setProp(_el$26, "paddingLeft", 2);
              _$setProp(_el$27, "wrapMode", "word");
              _$insert(_el$27, () => limitScope(item.budget, workspace()));
              _$effect(_p$ => {
                var _v$7 = theme.text.base,
                  _v$8 = {
                    fg: index() > 0 ? theme.text.muted : value().reached ? theme.text.feedback.error.base : theme.text.feedback.warning.base
                  },
                  _v$9 = theme.text.muted;
                _v$7 !== _p$.e && (_p$.e = _$setProp(_el$22, "fg", _v$7, _p$.e));
                _v$8 !== _p$.t && (_p$.t = _$setProp(_el$23, "style", _v$8, _p$.t));
                _v$9 !== _p$.a && (_p$.a = _$setProp(_el$27, "fg", _v$9, _p$.a));
                return _p$;
              }, {
                e: undefined,
                t: undefined,
                a: undefined
              });
              return _el$21;
            })()
          }), null);
          _$effect(_p$ => {
            var _v$3 = short() ? theme.text.feedback.error.base : theme.text.base,
              _v$4 = TextAttributes.BOLD,
              _v$5 = theme.text.muted,
              _v$6 = theme.text.muted;
            _v$3 !== _p$.e && (_p$.e = _$setProp(_el$14, "fg", _v$3, _p$.e));
            _v$4 !== _p$.t && (_p$.t = _$setProp(_el$14, "attributes", _v$4, _p$.t));
            _v$5 !== _p$.a && (_p$.a = _$setProp(_el$16, "fg", _v$5, _p$.a));
            _v$6 !== _p$.o && (_p$.o = _$setProp(_el$19, "fg", _v$6, _p$.o));
            return _p$;
          }, {
            e: undefined,
            t: undefined,
            a: undefined,
            o: undefined
          });
          return _el$12;
        })()
      });
    }
  });
}

// Each warning shows once per model while OpenCode runs, however many sessions use the model.
const warned = new Set();

/** Reloads limits as the session's turns end, and warns once as the selected model runs low and once at its limit. */
export function useUsageAlerts(sessionID) {
  const data = useData();
  const local = useLocal();
  const toast = useToast();
  const keymap = Keymap.use();
  const limits = useUsageLimits();
  onCleanup(data.on("session.execution.succeeded", event => {
    if (event.data.sessionID === sessionID() && limits.info()) limits.load(true);
  }));
  createEffect(() => {
    const selected = local.model.current();
    const model = limits.models().find(item => item.providerID === selected?.providerID && item.id === selected?.modelID);
    const usage = model && limits.usage(model);
    if (!model || !usage) return;
    const level = usageLevel(usage, model);
    if (level === "plenty") return;
    const key = `${model.providerID}/${model.id}:${level === "reached" ? "reached" : "low"}`;
    if (warned.has(key)) return;
    warned.add(key);
    if (level === "reached") {
      toast.show({
        title: `${model.name} limit reached`,
        message: `Resets ${formatReset(usage.resetsAt)}`,
        variant: "error",
        action: {
          label: "Switch model",
          run: () => keymap.dispatch("model.list")
        }
      });
      return;
    }
    toast.show({
      title: `Running low on ${model.name}`,
      message: `${formatDollars(usage.left)} left · resets ${formatReset(usage.resetsAt)}`,
      variant: "warning",
      action: {
        label: "View usage",
        run: () => keymap.dispatch("usage.show")
      }
    });
  });
}

/** Why a turn stopped at a usage limit or for lack of credits, and how to keep going; nothing for other errors. */
export function useLimitNotice(message) {
  const limits = useUsageLimits();
  const shortcut = Keymap.useShortcut("model.list");
  return createMemo(() => {
    const value = message();
    const error = value.error;
    if (!error) return;
    const reset = refusalReset(error) ?? retryReset(error, value.time.completed ?? value.time.created);
    const resets = reset === undefined ? "" : `Resets ${formatReset(reset)}. `;
    const name = limits.models().find(item => item.providerID === value.model.providerID && item.id === value.model.id)?.name ?? value.model.id;
    if (error.type === "provider.go-limit") return {
      title: `OpenCode Go ${[goLimitName(error), "usage limit reached"].filter(Boolean).join(" ")}`,
      body: `${resets}Switch to a free model with`,
      key: shortcut() ?? "/models",
      link: {
        label: "Or turn on Extra Usage on your Go page to keep going now:",
        href: goLimitLink(error)
      }
    };
    if (error.type === "provider.model-budget-limit") return {
      title: `${name} usage limit reached`,
      body: `${resets}Switch model with`,
      key: shortcut() ?? "/models"
    };
    if (error.type === "provider.budget-limit") return {
      title: "Usage limit reached",
      body: `${resets}Paid models are paused. Switch to a free model with`,
      key: shortcut() ?? "/models"
    };
    if (error.status === 402 && limits.served(value.model.providerID)) return {
      title: `${limits.info()?.workspace.name ?? "Your workspace"} is out of credits`,
      body: "Paid models are paused until an admin adds credits in OpenCode Console."
    };
    return undefined;
  });
}
export function UsageLimitNotice(props) {
  const theme = useTheme();
  return (() => {
    var _el$28 = _$createElement("box"),
      _el$29 = _$createElement("text"),
      _el$30 = _$createElement("text");
    _$insertNode(_el$28, _el$29);
    _$insertNode(_el$28, _el$30);
    _$setProp(_el$28, "marginLeft", 2);
    _$setProp(_el$28, "border", ["left"]);
    _$setProp(_el$28, "paddingLeft", 1);
    _$setProp(_el$28, "paddingTop", 1);
    _$setProp(_el$28, "paddingBottom", 1);
    _$insert(_el$29, () => props.notice.title);
    _$setProp(_el$30, "wrapMode", "word");
    _$insert(_el$30, () => props.notice.body, null);
    _$insert(_el$30, _$createComponent(Show, {
      get when() {
        return props.notice.key;
      },
      children: key => [" ", (() => {
        var _el$31 = _$createElement("span");
        _$insert(_el$31, key);
        _$effect(_$p => _$setProp(_el$31, "style", {
          fg: theme.text.base
        }, _$p));
        return _el$31;
      })(), " to continue."]
    }), null);
    _$insert(_el$28, _$createComponent(Show, {
      get when() {
        return props.notice.link;
      },
      children: link => (() => {
        var _el$32 = _$createElement("box"),
          _el$33 = _$createElement("text");
        _$insertNode(_el$32, _el$33);
        _$setProp(_el$32, "paddingTop", 1);
        _$setProp(_el$33, "wrapMode", "word");
        _$insert(_el$33, () => link().label);
        _$insert(_el$32, _$createComponent(Link, {
          get href() {
            return link().href;
          },
          get fg() {
            return theme.text.base;
          }
        }), null);
        _$effect(_$p => _$setProp(_el$33, "fg", theme.text.muted, _$p));
        return _el$32;
      })()
    }), null);
    _$effect(_p$ => {
      var _v$0 = SplitBorder.customBorderChars,
        _v$1 = theme.border.base,
        _v$10 = theme.text.base,
        _v$11 = theme.text.muted;
      _v$0 !== _p$.e && (_p$.e = _$setProp(_el$28, "customBorderChars", _v$0, _p$.e));
      _v$1 !== _p$.t && (_p$.t = _$setProp(_el$28, "borderColor", _v$1, _p$.t));
      _v$10 !== _p$.a && (_p$.a = _$setProp(_el$29, "fg", _v$10, _p$.a));
      _v$11 !== _p$.o && (_p$.o = _$setProp(_el$30, "fg", _v$11, _p$.o));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined
    });
    return _el$28;
  })();
}