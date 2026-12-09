import { memo as _$memo } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Plugin } from "@opencode/plugin/tui";
import { activityCalendar } from "@opencode/util/activity-calendar";
import { TextAttributes } from "@opentui/core";
import { useTerminalDimensions } from "@opentui/solid";
import { createMemo, createResource, createSignal, For, Show } from "solid-js";
import { Logo } from "../../component/logo";
import { useTheme } from "../../context/theme";
import { tint } from "../../theme/color";
import { statsMetrics, statsNumber } from "./stats-data";
const digits = {
  "0": ["111", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["111", "001", "111", "100", "111"],
  "3": ["111", "001", "111", "001", "111"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "111", "001", "111"],
  "6": ["111", "100", "111", "101", "111"],
  "7": ["111", "001", "010", "010", "010"],
  "8": ["111", "101", "111", "101", "111"],
  "9": ["111", "101", "111", "001", "111"],
  ".": ["0", "0", "0", "0", "1"],
  K: ["101", "110", "100", "110", "101"],
  M: ["10001", "11011", "10101", "10001", "10001"],
  B: ["110", "101", "110", "101", "110"],
  T: ["111", "010", "010", "010", "010"]
};
export function StatsPoster(props) {
  const dimensions = useTerminalDimensions();
  const theme = useTheme();
  const width = () => Math.max(12, Math.min(110, dimensions().width - 8));
  const compact = () => dimensions().height < 38;
  const metrics = createMemo(() => statsMetrics(props.stats));
  const number = () => statsNumber(metrics()[0].value);
  const dates = createMemo(() => new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric"
  }).formatRange(new Date(props.stats.range.from), new Date(Math.max(props.stats.range.from, props.stats.range.to - 1))));
  const letters = createMemo(() => Array.from(number()).map(char => digits[char]));
  const large = () => letters().every(Boolean) && letters().reduce((sum, char) => sum + char[0].length * 2 + 2, -2) <= width();
  const calendar = createMemo(() => activityCalendar({
    activity: props.stats.activity,
    from: props.stats.range.from,
    to: props.stats.range.to,
    maxWeeks: Math.floor((width() - 4) / 2)
  }));
  const shades = createMemo(() => [theme.text.muted, ...[0.3, 0.5, 0.75, 1].map(alpha => tint(theme.background.base, theme.categorical[0][200], alpha))]);
  return (() => {
    var _el$ = _$createElement("box"),
      _el$2 = _$createElement("box"),
      _el$3 = _$createElement("text"),
      _el$5 = _$createElement("text"),
      _el$6 = _$createElement("box"),
      _el$8 = _$createElement("text"),
      _el$0 = _$createElement("box"),
      _el$1 = _$createElement("text"),
      _el$13 = _$createElement("box"),
      _el$14 = _$createElement("box"),
      _el$15 = _$createElement("text");
    _$insertNode(_el$, _el$2);
    _$insertNode(_el$, _el$6);
    _$insertNode(_el$, _el$0);
    _$insertNode(_el$, _el$13);
    _$insertNode(_el$, _el$14);
    _$setProp(_el$, "flexDirection", "column");
    _$setProp(_el$, "alignItems", "center");
    _$setProp(_el$, "flexShrink", 0);
    _$insertNode(_el$2, _el$3);
    _$insertNode(_el$2, _el$5);
    _$setProp(_el$2, "width", "100%");
    _$setProp(_el$2, "justifyContent", "space-between");
    _$insertNode(_el$3, _$createTextNode(`opencode / stats`));
    _$insert(_el$5, dates);
    _$insert(_el$, _$createComponent(Show, {
      get when() {
        return !compact();
      },
      get children() {
        return _$createComponent(Logo, {});
      }
    }), _el$6);
    _$insertNode(_el$6, _el$8);
    _$setProp(_el$6, "alignItems", "center");
    _$setProp(_el$6, "gap", 1);
    _$insert(_el$6, _$createComponent(Show, {
      get when() {
        return large();
      },
      get fallback() {
        return (() => {
          var _el$17 = _$createElement("text");
          _$insert(_el$17, number);
          _$effect(_p$ => {
            var _v$0 = theme.text.base,
              _v$1 = TextAttributes.BOLD;
            _v$0 !== _p$.e && (_p$.e = _$setProp(_el$17, "fg", _v$0, _p$.e));
            _v$1 !== _p$.t && (_p$.t = _$setProp(_el$17, "attributes", _v$1, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$17;
        })();
      },
      get children() {
        var _el$7 = _$createElement("box");
        _$insert(_el$7, _$createComponent(For, {
          each: [0, 1, 2, 3, 4],
          children: row => (() => {
            var _el$18 = _$createElement("text");
            _$setProp(_el$18, "selectable", false);
            _$insert(_el$18, () => letters().map(char => char[row].replaceAll("1", "\u2588\u2588").replaceAll("0", "  ")).join("  "));
            _$effect(_$p => _$setProp(_el$18, "fg", theme.text.base, _$p));
            return _el$18;
          })()
        }));
        return _el$7;
      }
    }), _el$8);
    _$insertNode(_el$8, _$createTextNode(`TOKENS`));
    _$insertNode(_el$0, _el$1);
    _$setProp(_el$0, "alignItems", "center");
    _$insert(_el$1, () => "    " + calendar().months.map(month => (month.label.length <= month.span * 2 ? month.label : "").padEnd(month.span * 2)).join(""));
    _$insert(_el$0, _$createComponent(For, {
      each: ["M", "T", "W", "T", "F", "S", "S"],
      children: (day, index) => (() => {
        var _el$19 = _$createElement("box"),
          _el$20 = _$createElement("text");
        _$insertNode(_el$19, _el$20);
        _$setProp(_el$19, "flexDirection", "row");
        _$setProp(_el$19, "height", 1);
        _$insert(_el$20, day + "   ");
        _$insert(_el$19, _$createComponent(For, {
          get each() {
            return calendar().weeks;
          },
          children: week => (() => {
            var _el$21 = _$createElement("text");
            _$setProp(_el$21, "selectable", false);
            _$insert(_el$21, (() => {
              var _c$ = _$memo(() => week[index()].level < 0);
              return () => _c$() ? "  " : week[index()].level === 0 ? "\u00b7 " : "\u25a0 ";
            })());
            _$effect(_$p => _$setProp(_el$21, "fg", shades()[Math.max(0, week[index()].level)], _$p));
            return _el$21;
          })()
        }), null);
        _$effect(_$p => _$setProp(_el$20, "fg", theme.text.muted, _$p));
        return _el$19;
      })()
    }), null);
    _$insert(_el$0, _$createComponent(Show, {
      get when() {
        return calendar().clipped;
      },
      get children() {
        var _el$10 = _$createElement("text"),
          _el$11 = _$createTextNode(`Your last `),
          _el$12 = _$createTextNode(` weeks`);
        _$insertNode(_el$10, _el$11);
        _$insertNode(_el$10, _el$12);
        _$insert(_el$10, () => calendar().weeks.length, _el$12);
        _$effect(_$p => _$setProp(_el$10, "fg", theme.text.muted, _$p));
        return _el$10;
      }
    }), null);
    _$setProp(_el$13, "width", "100%");
    _$setProp(_el$13, "flexDirection", "row");
    _$setProp(_el$13, "justifyContent", "space-around");
    _$insert(_el$13, _$createComponent(For, {
      get each() {
        return metrics().slice(1);
      },
      children: metric => (() => {
        var _el$22 = _$createElement("box"),
          _el$23 = _$createElement("text"),
          _el$24 = _$createElement("text");
        _$insertNode(_el$22, _el$23);
        _$insertNode(_el$22, _el$24);
        _$setProp(_el$22, "alignItems", "center");
        _$insert(_el$23, () => statsNumber(metric.value), null);
        _$insert(_el$23, () => metric.label === "best streak" ? " days" : "", null);
        _$insert(_el$24, () => metric.label);
        _$effect(_p$ => {
          var _v$10 = theme.text.base,
            _v$11 = TextAttributes.BOLD,
            _v$12 = theme.text.muted;
          _v$10 !== _p$.e && (_p$.e = _$setProp(_el$23, "fg", _v$10, _p$.e));
          _v$11 !== _p$.t && (_p$.t = _$setProp(_el$23, "attributes", _v$11, _p$.t));
          _v$12 !== _p$.a && (_p$.a = _$setProp(_el$24, "fg", _v$12, _p$.a));
          return _p$;
        }, {
          e: undefined,
          t: undefined,
          a: undefined
        });
        return _el$22;
      })()
    }));
    _$insertNode(_el$14, _el$15);
    _$setProp(_el$14, "width", "100%");
    _$setProp(_el$14, "flexDirection", "row");
    _$setProp(_el$14, "justifyContent", "flex-end");
    _$insertNode(_el$15, _$createTextNode(`CatHorizon`));
    _$effect(_p$ => {
      var _v$ = width(),
        _v$2 = compact() ? 1 : 2,
        _v$3 = width() < 44 ? "column" : "row",
        _v$4 = theme.text.base,
        _v$5 = TextAttributes.BOLD,
        _v$6 = theme.text.muted,
        _v$7 = theme.text.muted,
        _v$8 = theme.text.muted,
        _v$9 = theme.text.base;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "width", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "gap", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$2, "flexDirection", _v$3, _p$.a));
      _v$4 !== _p$.o && (_p$.o = _$setProp(_el$3, "fg", _v$4, _p$.o));
      _v$5 !== _p$.i && (_p$.i = _$setProp(_el$3, "attributes", _v$5, _p$.i));
      _v$6 !== _p$.n && (_p$.n = _$setProp(_el$5, "fg", _v$6, _p$.n));
      _v$7 !== _p$.s && (_p$.s = _$setProp(_el$8, "fg", _v$7, _p$.s));
      _v$8 !== _p$.h && (_p$.h = _$setProp(_el$1, "fg", _v$8, _p$.h));
      _v$9 !== _p$.r && (_p$.r = _$setProp(_el$15, "fg", _v$9, _p$.r));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined,
      s: undefined,
      h: undefined,
      r: undefined
    });
    return _el$;
  })();
}
function StatsPage(props) {
  const [result] = createResource(() => {
    const now = new Date();
    return props.context.client.experimental.session.stats({
      from: new Date(now.getFullYear(), 0, 1).getTime(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      tools: "none"
    });
  });
  const theme = useTheme();
  props.context.keymap.layer(() => ({
    commands: [{
      bind: "escape",
      title: "back",
      run: props.onClose
    }]
  }));
  return (() => {
    var _el$25 = _$createElement("box"),
      _el$26 = _$createElement("scrollbox");
    _$insertNode(_el$25, _el$26);
    _$setProp(_el$25, "width", "100%");
    _$setProp(_el$25, "height", "100%");
    _$setProp(_el$26, "flexGrow", 1);
    _$setProp(_el$26, "contentOptions", {
      alignItems: "center",
      justifyContent: "center",
      minHeight: "100%",
      paddingTop: 1,
      paddingBottom: 1
    });
    _$insert(_el$26, _$createComponent(Show, {
      get when() {
        return !result.error;
      },
      get fallback() {
        return (() => {
          var _el$27 = _$createElement("text");
          _$insertNode(_el$27, _$createTextNode(`Could not load stats. Reopen /stats to try again.`));
          _$effect(_$p => _$setProp(_el$27, "fg", theme.text.feedback.error.base, _$p));
          return _el$27;
        })();
      },
      get children() {
        return _$createComponent(Show, {
          get when() {
            return result();
          },
          get fallback() {
            return (() => {
              var _el$29 = _$createElement("text");
              _$insertNode(_el$29, _$createTextNode(`Gathering your stats…`));
              _$effect(_$p => _$setProp(_el$29, "fg", theme.text.muted, _$p));
              return _el$29;
            })();
          },
          children: value => _$createComponent(StatsPoster, {
            get stats() {
              return value();
            }
          })
        });
      }
    }));
    _$effect(_$p => _$setProp(_el$25, "backgroundColor", theme.background.base, _$p));
    return _el$25;
  })();
}
export default Plugin.define({
  id: "opencode.stats",
  setup(context) {
    const [previous, setPrevious] = createSignal({
      ...context.ui.router.current()
    });
    context.ui.router.register({
      name: "stats",
      render: () => _$createComponent(StatsPage, {
        context: context,
        onClose: () => context.ui.router.navigate(previous())
      })
    });
    context.ui.slot({
      append: "app",
      render() {
        context.keymap.layer(() => ({
          mode: "global",
          commands: [{
            id: "stats.open",
            title: "Usage statistics",
            group: "System",
            slash: {
              name: "stats"
            },
            palette: true,
            run() {
              const current = context.ui.router.current();
              if (current.type === "plugin" && current.name === "stats") return;
              // The router exposes a mutable store; retain the route before navigating.
              setPrevious({
                ...current
              });
              context.ui.dialog.clear();
              context.ui.router.navigate({
                type: "plugin",
                name: "stats"
              });
            }
          }]
        }));
        return null;
      }
    });
  }
});
