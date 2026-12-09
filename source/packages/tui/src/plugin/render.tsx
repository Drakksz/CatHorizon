import { memo as _$memo } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { createComponent, createContext, createMemo, For, mergeProps, onCleanup, Show, useContext } from "solid-js";
import { isShallowEqual } from "remeda";
import { PluginBoundary } from "./api";
import { contains, emptySlotted } from "./structure";
import { useRoute } from "../context/route";
import { usePlugin } from "./context";
export function PluginRoute(props) {
  const plugins = usePlugin();
  const route = useRoute();
  const current = createMemo(() => {
    if (route.data.type !== "plugin") return;
    return {
      id: route.data.id,
      name: route.data.name,
      render: plugins.route(route.data.id, route.data.name),
      data: route.data.data
    };
  });
  return (// Keyed so navigation or a hot reload recreates the boundary; otherwise
    // one crash would latch every future plugin route into the fallback.
    _$createComponent(Show, {
      keyed: true,
      get when() {
        return current();
      },
      children: item => _$createComponent(PluginBoundary, {
        get id() {
          return item.id;
        },
        where: "route",
        get children() {
          return _$memo(() => !!item.render)() ? createComponent(item.render, {
            data: item.data
          }) : props.fallback(item.id, item.name);
        }
      })
    })
  );
}

// The nearest enclosing slot's path. Root slots mount outside any provider.
const SlotParent = createContext();

// `input` is required exactly when the path publishes a non-empty input.

// One named boundary of the host UI's slot tree. The host's own content are
// the children; every active plugin claim targeting this path resolves into
// siblings around it, contributions inside it, or one takeover of it.
// Placement policy lives in resolveSlots; this component only renders its
// own path's buckets.
export function Slot(props) {
  const plugins = usePlugin();
  // A slot's path is its identity for the whole mount; instances are
  // reference-counted so the same path may be mounted several times (one
  // composer footer per session tab).
  const path = props.path;
  // Paths are declared, not inferred: nesting under the wrong parent would
  // silently publish a mislocated public path, so containment fails loudly
  // at mount. Only host code can trip this — plugins cannot mount slots.
  const parent = useContext(SlotParent);
  if (parent !== undefined && !contains(parent, path)) {
    throw new Error(`Slot "${path}" is mounted inside "${parent}" but its path does not extend it`);
  }
  onCleanup(plugins.slots.register(path));
  const input = () => props.input ?? {};
  const slotted = createMemo(() => plugins.slots.resolved().slotted.get(path) ?? emptySlotted(), emptySlotted(),
  // Claim objects are reference-stable across resolutions, so a bucketwise
  // comparison makes a claim change elsewhere in the tree a no-op here.
  {
    equals: (a, b) => isShallowEqual(a.before, b.before) && isShallowEqual(a.prepend, b.prepend) && isShallowEqual(a.append, b.append) && isShallowEqual(a.after, b.after) && a.replace === b.replace
  });
  // Component semantics: the render body runs once and untracked, so state
  // created inside is stable while the slot input stays reactive through the
  // merged getter.
  const contribution = claim => _$createComponent(PluginBoundary, {
    get id() {
      return claim.plugin;
    },
    where: `slot ${path}`,
    get children() {
      return createComponent(claim.render, mergeProps(input));
    }
  });
  return [_$createComponent(For, {
    get each() {
      return slotted().before;
    },
    children: contribution
  }), _$createComponent(SlotParent.Provider, {
    value: path,
    get children() {
      return _$createComponent(Show, {
        keyed: true,
        get when() {
          return slotted().replace;
        },
        get fallback() {
          return [_$createComponent(For, {
            get each() {
              return slotted().prepend;
            },
            children: contribution
          }), _$memo(() => props.children), _$createComponent(For, {
            get each() {
              return slotted().append;
            },
            children: contribution
          })];
        },
        children: contribution
      });
    }
  }), _$createComponent(For, {
    get each() {
      return slotted().after;
    },
    children: contribution
  })];
}