import { an as e, in as t, ln as n, sn as r, un as i } from "./current-CVmUuhob.js";
import { $ as a, Pt as o, St as s, V as c, dt as l, et as u, ft as d, oa as f, ra as p, sn as m, ua as h, xt as g } from "./dist-ChKk3hqX.js";
import { t as _ } from "./uuid-DhWL7h7D.js";
import { _ as v, f as y, y as b } from "./language-B_v-O6-g.js";
var x = b({
    type: m(a(`file`)),
    path: l,
    selection: v(i),
    comment: l,
    preview: v(l),
    origin: v(u([`review`, `file`]))
  }),
  S = b({
    name: l,
    mime: l,
    path: l
  }),
  C = o(d({
    displayText: l,
    comments: c(s),
    attachments: y(S)
  })),
  w = o(g([e, r, t, x]));
function T(e) {
  return p(f(C(e), e => ({
    displayText: e.displayText,
    attachments: e.attachments,
    comments: e.comments.flatMap(e => h(w(e)))
  })));
}
function E(e) {
  return `Attached file: \`${e.path}\``;
}
function D(e) {
  return e.comment.trim() ? `The user made the following comment regarding ${e.live?.subject ?? e.subject}: ${e.comment}` : `The user referenced ${e.live?.subject ?? e.subject}.`;
}
function O(e) {
  let t = `The user quoted the following from ${e.source?.subject ?? `earlier in the conversation`}:\n${e.text.split(`
`).map(e => `> ${e}`).join(`
`)}`;
  return e.comment ? `${t}\n\nThe user made the following comment regarding this quote: ${e.comment}` : t;
}
function k(e) {
  return e.type === `note` ? {
    ...n(e),
    commentID: _()
  } : e.type === `quote` ? {
    ...e,
    commentID: _()
  } : {
    type: `file`,
    path: e.path,
    selection: e.selection,
    comment: e.comment,
    preview: e.preview,
    commentOrigin: e.origin
  };
}
function A(e) {
  let t = e.selection ? Math.min(e.selection.startLine, e.selection.endLine) : void 0,
    n = e.selection ? Math.max(e.selection.startLine, e.selection.endLine) : void 0;
  return `The user made the following comment regarding ${t === void 0 || n === void 0 ? `this file` : t === n ? `line ${t}` : `lines ${t} through ${n}`} of ${e.path}: ${e.comment}`;
}
function j(e) {
  let t = e.match(/^The user made the following comment regarding (this file|line (\d+)|lines (\d+) through (\d+)) of (.+?): ([\s\S]+)$/);
  if (!t) return;
  let n = t[2] ? Number(t[2]) : t[3] ? Number(t[3]) : void 0,
    r = t[2] ? Number(t[2]) : t[4] ? Number(t[4]) : void 0;
  return {
    path: t[5],
    selection: n !== void 0 && r !== void 0 ? {
      startLine: n,
      startChar: 0,
      endLine: r,
      endChar: 0
    } : void 0,
    comment: t[6]
  };
}
export { O as a, D as i, E as n, j as o, A as r, T as s, k as t };
