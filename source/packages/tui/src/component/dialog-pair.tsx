import { effect as _$effect } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { TextAttributes } from "@opentui/core";
import { useTerminalDimensions } from "@opentui/solid";
import { createMemo, createResource, createSignal, For, Show } from "solid-js";
import { renderUnicodeCompact } from "@opencode/util/qr";
import { useClient } from "../context/client";
import { useTheme } from "../context/theme";
import { DialogHeader, DialogLayout, useDialog } from "../ui/dialog";
import { Link } from "../ui/link";
import { errorMessage } from "../util/error";
export function DialogPair() {
  const client = useClient();
  const dialog = useDialog();
  const dimensions = useTerminalDimensions();
  const theme = useTheme().surface("dialog");
  const [loadError, setLoadError] = createSignal();
  dialog.setSize("large");
  dialog.setCentered(true);
  const [info] = createResource(() => Promise.all([client.api.server.info(), client.api.server.pair()]).then(([server, pairing]) => {
    const link = url => new URL(`/auth/connect/${pairing.code}`, url).href;
    const local = server.urls[0] ? new URL(server.urls[0]) : undefined;
    if (local) local.hostname = "localhost";
    return {
      links: server.urls.map(link),
      localhost: local ? link(local.href) : undefined,
      minutes: Math.round(pairing.expires_in / 60),
      loopback: server.urls.some(url => ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname))
    };
  }).catch(error => {
    setLoadError(error);
    return undefined;
  }));
  const horizontal = createMemo(() => dimensions().width >= 96);
  const content = () => {
    const value = info();
    if (!value) return;
    return (() => {
      var _el$ = _$createElement("box"),
        _el$2 = _$createElement("box"),
        _el$3 = _$createElement("text"),
        _el$4 = _$createTextNode(`Open a link to connect. Links work once and expire in `),
        _el$5 = _$createTextNode(` minutes.`),
        _el$6 = _$createElement("box"),
        _el$7 = _$createElement("text"),
        _el$1 = _$createElement("box");
      _$insertNode(_el$, _el$2);
      _$insertNode(_el$, _el$1);
      _$setProp(_el$, "gap", 2);
      _$insertNode(_el$2, _el$3);
      _$insertNode(_el$2, _el$6);
      _$setProp(_el$2, "flexShrink", 0);
      _$setProp(_el$2, "gap", 1);
      _$insertNode(_el$3, _el$4);
      _$insertNode(_el$3, _el$5);
      _$setProp(_el$3, "wrapMode", "word");
      _$insert(_el$3, () => value.minutes, _el$5);
      _$insert(_el$2, _$createComponent(Show, {
        get when() {
          return value.localhost;
        },
        children: url => (() => {
          var _el$10 = _$createElement("box"),
            _el$11 = _$createElement("text");
          _$insertNode(_el$10, _el$11);
          _$insertNode(_el$11, _$createTextNode(`This device`));
          _$insert(_el$10, _$createComponent(Link, {
            get href() {
              return url();
            },
            get fg() {
              return theme.text.base;
            },
            get children() {
              return url();
            }
          }), null);
          _$effect(_$p => _$setProp(_el$11, "fg", theme.text.muted, _$p));
          return _el$10;
        })()
      }), _el$6);
      _$insertNode(_el$6, _el$7);
      _$insertNode(_el$7, _$createTextNode(`Links`));
      _$insert(_el$6, _$createComponent(For, {
        get each() {
          return value.links;
        },
        children: url => _$createComponent(Link, {
          href: url,
          get fg() {
            return theme.text.base;
          },
          children: url
        })
      }), null);
      _$insert(_el$2, _$createComponent(Show, {
        get when() {
          return value.loopback;
        },
        get children() {
          var _el$9 = _$createElement("text");
          _$insertNode(_el$9, _$createTextNode(`Run \`larpcode service set hostname 0.0.0.0\` to access the service remotely.`));
          _$setProp(_el$9, "wrapMode", "word");
          _$effect(_$p => _$setProp(_el$9, "fg", theme.text.muted, _$p));
          return _el$9;
        }
      }), null);
      _$setProp(_el$1, "flexShrink", 0);
      _$insert(_el$1, _$createComponent(Show, {
        get when() {
          return value.links[0];
        },
        children: url => (() => {
          var _el$13 = _$createElement("text");
          _$insert(_el$13, () => renderUnicodeCompact(url(), {
            border: 1
          }));
          _$effect(_$p => _$setProp(_el$13, "fg", theme.text.base, _$p));
          return _el$13;
        })()
      }));
      _$effect(_p$ => {
        var _v$ = horizontal() ? "row" : "column",
          _v$2 = horizontal() ? "flex-start" : "center",
          _v$3 = horizontal() ? 29 : "100%",
          _v$4 = theme.text.muted,
          _v$5 = theme.text.muted,
          _v$6 = horizontal() ? undefined : "100%",
          _v$7 = horizontal() ? 1 : 0,
          _v$8 = horizontal() ? "flex-end" : "center";
        _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "flexDirection", _v$, _p$.e));
        _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "alignItems", _v$2, _p$.t));
        _v$3 !== _p$.a && (_p$.a = _$setProp(_el$2, "width", _v$3, _p$.a));
        _v$4 !== _p$.o && (_p$.o = _$setProp(_el$3, "fg", _v$4, _p$.o));
        _v$5 !== _p$.i && (_p$.i = _$setProp(_el$7, "fg", _v$5, _p$.i));
        _v$6 !== _p$.n && (_p$.n = _$setProp(_el$1, "width", _v$6, _p$.n));
        _v$7 !== _p$.s && (_p$.s = _$setProp(_el$1, "flexGrow", _v$7, _p$.s));
        _v$8 !== _p$.h && (_p$.h = _$setProp(_el$1, "alignItems", _v$8, _p$.h));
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
      return _el$;
    })();
  };
  return _$createComponent(DialogLayout, {
    get header() {
      return _$createComponent(DialogHeader, {
        title: "Pair"
      });
    },
    get children() {
      return _$createComponent(Show, {
        get when() {
          return loadError();
        },
        get fallback() {
          return _$createComponent(Show, {
            get when() {
              return info();
            },
            get fallback() {
              return (() => {
                var _el$14 = _$createElement("text");
                _$insertNode(_el$14, _$createTextNode(`Loading server information…`));
                _$effect(_$p => _$setProp(_el$14, "fg", theme.text.muted, _$p));
                return _el$14;
              })();
            },
            get children() {
              return _$createComponent(Show, {
                get when() {
                  return dimensions().height >= 36;
                },
                get fallback() {
                  return (() => {
                    var _el$16 = _$createElement("scrollbox");
                    _$setProp(_el$16, "scrollbarOptions", {
                      visible: false
                    });
                    _$insert(_el$16, content);
                    _$effect(_$p => _$setProp(_el$16, "height", Math.max(8, dimensions().height - Math.floor(dimensions().height / 4) - 6), _$p));
                    return _el$16;
                  })();
                },
                get children() {
                  return content();
                }
              });
            }
          });
        },
        children: error => (() => {
          var _el$17 = _$createElement("box"),
            _el$18 = _$createElement("text"),
            _el$20 = _$createElement("text"),
            _el$21 = _$createElement("text");
          _$insertNode(_el$17, _el$18);
          _$insertNode(_el$17, _el$20);
          _$insertNode(_el$17, _el$21);
          _$insertNode(_el$18, _$createTextNode(`Could not load server information`));
          _$insert(_el$20, () => errorMessage(error()));
          _$insertNode(_el$21, _$createTextNode(`Close and reopen Pair to try again.`));
          _$effect(_p$ => {
            var _v$9 = theme.text.feedback.error.base,
              _v$0 = TextAttributes.BOLD,
              _v$1 = theme.text.muted,
              _v$10 = theme.text.muted;
            _v$9 !== _p$.e && (_p$.e = _$setProp(_el$18, "fg", _v$9, _p$.e));
            _v$0 !== _p$.t && (_p$.t = _$setProp(_el$18, "attributes", _v$0, _p$.t));
            _v$1 !== _p$.a && (_p$.a = _$setProp(_el$20, "fg", _v$1, _p$.a));
            _v$10 !== _p$.o && (_p$.o = _$setProp(_el$21, "fg", _v$10, _p$.o));
            return _p$;
          }, {
            e: undefined,
            t: undefined,
            a: undefined,
            o: undefined
          });
          return _el$17;
        })()
      });
    }
  });
}