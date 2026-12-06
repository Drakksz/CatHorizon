import { h as e, y as t } from "./solid-DqNkeKnl.js";
import { a as n } from "./current-CVmUuhob.js";
import { n as r } from "./dialog-CVhNi0n7.js";
import { B as i, K as a } from "./host-apis-k2WfHA0x.js";
import { i as o } from "./language-B_v-O6-g.js";
import { C as s } from "./health-Dl7rgX9b.js";
import { a as c, i as l, o as u, p as d, t as f } from "./palette-CCdZj4Pv.js";
import { CommandPaletteView as p, t as m } from "./dialog-B7uYZvY0.js";
function h(h) {
  let g = a(),
    _ = r(),
    v = n(),
    y = o(),
    b = () => v.serverCtx(s.key(h.server)),
    x = c(),
    S = d(),
    C = t(() => {
      let e = y.t(`palette.group.commands`);
      return i(g.options).map(t => f(t, e));
    }),
    w = u({
      server: s.key(h.server),
      known: l(b),
      apply: e => b()?.data.session.apply(e) ?? e,
      projects: () => b()?.projects.list() ?? [],
      load: (e, t) => b()?.sdk.api.session.list({
        parentID: null,
        search: e,
        archived: !1,
        limit: 50
      }, {
        signal: t
      }) ?? Promise.resolve({
        data: []
      }),
      get: (e, t) => b()?.sdk.api.session.get({
        sessionID: e
      }, {
        signal: t
      }) ?? Promise.reject(Error(`Server ${s.key(h.server)} is unavailable`)),
      untitled: () => y.t(`command.session.new`),
      category: () => y.t(`command.category.session`),
      recentCategory: () => y.t(`palette.group.recentSessions`)
    });
  return e(p, {
    get placeholder() {
      return y.t(`palette.search.placeholder.home`);
    },
    items: e => e ? [...C().filter(t => m(t, e)), ...w.items(e), ...S.items(e)] : [...C().slice(0, 5), ...w.items(``)],
    get sources() {
      return [w.search];
    },
    get highlight() {
      return x.highlight;
    },
    select: e => {
      if (e) {
        if (x.select(e), _.close(), e.type === `command`) {
          e.option?.onSelect?.(`palette`);
          return;
        }
        e.type === `session` && h.onSelectSession(e), e.type === `setting` && S.select(e);
      }
    },
    close: () => _.close()
  });
}
export { h as HomeCommandPalette };
