import { h as e, y as t } from "./solid-DqNkeKnl.js";
import { n } from "./dialog-CVhNi0n7.js";
import { B as r, K as i, L as a } from "./host-apis-k2WfHA0x.js";
import { i as o } from "./language-B_v-O6-g.js";
import { a as s, t as c } from "./palette-CCdZj4Pv.js";
import { CommandPaletteView as l, t as u } from "./dialog-B7uYZvY0.js";
function d() {
  let d = i(),
    f = n(),
    p = o(),
    m = s(),
    h = t(() => {
      let e = p.t(`palette.group.commands`);
      return r(d.options).filter(e => e.id !== a).map(t => c(t, e));
    });
  return e(l, {
    get placeholder() {
      return p.t(`command.commands.search`);
    },
    items: e => h().filter(t => u(t, e)),
    sources: [],
    get highlight() {
      return m.highlight;
    },
    select: e => {
      e && (m.select(e), f.close(), e.option?.onSelect?.(`palette`));
    },
    close: () => f.close()
  });
}
export { d as DialogCommandSearch };
