import { createComponent as _$createComponent } from "@opentui/solid";
import { InputRenderable, TextareaRenderable } from "@opentui/core";
import { stringifyKeyStroke } from "@opentui/keymap";
import { registerBackspacePopsPendingSequence, registerBaseLayoutFallback, registerCommaBindings, registerEscapeClearsPendingSequence, registerManagedTextareaLayer, registerTimedLeader } from "@opentui/keymap/addons/opentui";
import { formatCommandBindings, formatKeySequence } from "@opentui/keymap/extras";
import { createDefaultOpenTuiKeymap } from "@opentui/keymap/opentui";
import { KeymapProvider, useBindings, useKeymapSelector } from "@opentui/keymap/solid";
import { useRenderer } from "@opentui/solid";
import { createComputed, createContext, createMemo, createSignal, onCleanup, useContext } from "solid-js";
import { useConfig } from "../config";
import { TuiKeybind } from "../config/keybind";
import { resolveInteractivity, useInteractivity } from "./interactivity";
const MODE = {
  key: "opencode.mode",
  base: "base"
};
export const COMMAND_PALETTE_COMMAND = "command.palette.show";
const Context = createContext();
function Provider(props) {
  const renderer = useRenderer();
  const config = props.config ?? useConfig().data;
  const keymap = createDefaultOpenTuiKeymap(renderer);
  const mode = createMode(keymap);
  let invocation;
  const dispatch = (id, input) => {
    const previous = invocation;
    invocation = {
      id,
      input
    };
    try {
      keymap.dispatchCommand(id);
    } finally {
      invocation = previous;
    }
  };
  const dispose = [registerCommaBindings(keymap), keymap.appendBindingExpander(context => {
    const key = Object.entries({
      enter: "return",
      esc: "escape",
      pgdown: "pagedown",
      pgup: "pageup"
    }).reduce((result, [alias, value]) => result.replace(new RegExp(`(^|[+,\\s>])${alias}(?=$|[+,\\s<])`, "gi"), `$1${value}`), context.input);
    if (key === context.input) return;
    return [{
      key,
      displays: context.displays
    }];
  }), registerBaseLayoutFallback(keymap), registerEscapeClearsPendingSequence(keymap), registerBackspacePopsPendingSequence(keymap), registerManagedTextareaLayer(keymap, renderer, {
    enabled: () => {
      const editor = renderer.currentFocusedEditor;
      return editor instanceof TextareaRenderable && !(editor instanceof InputRenderable);
    },
    bindings: ["input.move.left", "input.move.right", "input.move.up", "input.move.down", "input.select.left", "input.select.right", "input.select.up", "input.select.down", "input.line.home", "input.line.end", "input.select.line.home", "input.select.line.end", "input.visual.line.home", "input.visual.line.end", "input.select.visual.line.home", "input.select.visual.line.end", "input.buffer.home", "input.buffer.end", "input.select.buffer.home", "input.select.buffer.end", "input.delete.line", "input.delete.to.line.end", "input.delete.to.line.start", "input.backspace", "input.delete", "input.newline", "input.undo", "input.redo", "input.word.forward", "input.word.backward", "input.select.word.forward", "input.select.word.backward", "input.delete.word.forward", "input.delete.word.backward", "input.select.all", "input.submit"].flatMap(command => config.keybinds.get(command))
  })];
  const leader = config.keybinds.get("leader")?.[0]?.key;
  if (leader) {
    dispose.push(registerTimedLeader(keymap, {
      trigger: leader,
      name: "leader",
      timeoutMs: config.leader?.timeout ?? ("leader_timeout" in config ? config.leader_timeout : undefined) ?? 2000
    }));
  }
  onCleanup(() => {
    dispose.reverse().forEach(item => item());
    mode.dispose();
  });
  return _$createComponent(KeymapProvider, {
    keymap: keymap,
    get children() {
      return _$createComponent(Context.Provider, {
        value: {
          keymap,
          config,
          mode,
          dispatch,
          input: id => invocation?.id === id ? invocation.input : undefined
        },
        get children() {
          return props.children;
        }
      });
    }
  });
}
function use() {
  const value = useValue();
  const enabled = useInteractivity();
  const leader = value.config.keybinds.get("leader")?.[0]?.key;
  const isLeader = leader ? value.keymap.createKeyMatcher(leader) : () => false;
  return {
    dispatch(id, input) {
      value.dispatch(id, input);
    },
    mode: {
      current: value.mode.current,
      push: (mode, active) => {
        const interactive = resolveInteractivity(enabled);
        return value.mode.push(mode, active ? () => interactive() && active() : interactive);
      }
    },
    intercept: value.keymap.intercept.bind(value.keymap),
    isLeader
  };
}
function createLayer(input) {
  const value = useValue();
  const enabled = useInteractivity();
  // The keymap rebuilds a re-registered layer when a command's `opencode` object is new,
  // so each command keeps one object while its data is unchanged.
  const stable = new Map();
  useBindings(() => {
    const layer = input();
    const {
      commands,
      bindings,
      mode,
      ...options
    } = layer;
    const grouped = groupCommands(commands);
    return {
      ...options,
      enabled: enabled() ? options.enabled : false,
      ...(mode === "global" ? {} : {
        mode: mode ?? MODE.base
      }),
      commands: grouped.named.map(command => {
        const previous = stable.get(command.id);
        if (previous && sameData(previous, command)) Object.assign(previous, Object.fromEntries(Object.entries(command).filter(([, value]) => typeof value === "function")));else stable.set(command.id, command);
        const kept = stable.get(command.id);
        const {
          id,
          description,
          group,
          palette,
          bind,
          run,
          ...definition
        } = kept;
        return {
          ...definition,
          name: id,
          opencode: kept,
          run: context => run(value.input(id), context.event),
          ...(description === undefined ? {} : {
            desc: description
          }),
          ...(group === undefined ? {} : {
            category: group
          }),
          ...(palette === undefined ? {} : {
            namespace: "palette"
          })
        };
      }),
      bindings: [...grouped.inline.map(command => ({
        key: command.bind,
        cmd: () => {
          if (command.enabled === false) return false;
          if (typeof command.enabled === "function" && !command.enabled()) return false;
          return command.run();
        },
        ...(command.title === undefined && command.description === undefined ? {} : {
          desc: command.title ?? command.description
        }),
        ...(command.group === undefined ? {} : {
          group: command.group
        })
      })), ...grouped.named.flatMap(command => {
        if (command.bind === false) return [];
        const configured = value.config.keybinds.get(command.id);
        if (configured.length) return configured;
        if (typeof command.bind !== "string") return [];
        return [{
          key: command.bind,
          cmd: command.id
        }];
      }), ...(bindings ?? []).flatMap(id => value.config.keybinds.get(id))]
    };
  });
}

// Compares data fields only; functions are new closures on every run and take the latest by assignment.
function sameData(previous, next) {
  const keys = Object.keys(next);
  return keys.length === Object.keys(previous).length && keys.every(key => typeof next[key] === "function" ? typeof previous[key] === "function" : Object.hasOwn(previous, key) && sameValue(previous[key], next[key]));
}

// Layers write `slash` inline, so its objects and arrays compare by their fields.
function sameValue(previous, next) {
  if (Object.is(previous, next)) return true;
  if (typeof previous !== "object" || typeof next !== "object" || previous === null || next === null) return false;
  if (Array.isArray(previous) !== Array.isArray(next)) return false;
  const before = previous;
  const after = next;
  const keys = Object.keys(after);
  return keys.length === Object.keys(before).length && keys.every(key => Object.hasOwn(before, key) && sameValue(before[key], after[key]));
}
function groupCommands(commands = []) {
  return commands.reduce((result, command) => {
    if (command.id !== undefined) {
      if (!command.id) throw new Error("Keymap command IDs cannot be empty");
      if (typeof command.bind === "string" && !command.bind) throw new Error("Keymap command bindings cannot be empty");
      result.named.push({
        ...command,
        id: command.id
      });
      return result;
    }
    if (command.palette) throw new Error("Palette commands require an ID");
    if (command.slash) throw new Error("Slash commands require an ID");
    if (typeof command.bind !== "string") throw new Error("Inline keymap commands require bind");
    if (!command.bind) throw new Error("Keymap command bindings cannot be empty");
    result.inline.push({
      ...command,
      id: undefined,
      bind: command.bind
    });
    return result;
  }, {
    named: [],
    inline: []
  });
}
function useShortcuts() {
  const value = useValue();
  const shortcuts = useKeymapSelector(keymap => {
    const commands = keymap.getCommands({
      visibility: "registered"
    }).map(command => command.name);
    const bindings = keymap.getCommandBindings({
      visibility: "registered",
      commands
    });
    return new Map(commands.map(id => {
      const current = bindings.get(id) ?? [];
      return [id, {
        first: formatKeySequence(current[0]?.sequence, formatOptions(value.config)),
        all: formatCommandBindings(current, formatOptions(value.config)),
        list: current.map(binding => formatKeySequence(binding.sequence, formatOptions(value.config))).filter(shortcut => shortcut !== undefined)
      }];
    }));
  });
  return {
    get(id) {
      return shortcuts().get(id)?.first;
    },
    all(id) {
      return shortcuts().get(id)?.all;
    },
    list(id) {
      return shortcuts().get(id)?.list ?? [];
    }
  };
}
function useShortcut(id) {
  const shortcuts = useShortcuts();
  return () => shortcuts.get(id);
}
function useLeaderActive() {
  const pending = usePendingSequence();
  return () => pending()[0]?.tokenName === "leader";
}
function useCommands() {
  const value = useValue();
  return useKeymapSelector(keymap => keymap.getCommandEntries({
    visibility: "reachable"
  }).map(entry => {
    const command = entry.command.opencode ?? {
      id: entry.command.name,
      title: typeof entry.command.title === "string" ? entry.command.title : undefined,
      description: typeof entry.command.desc === "string" ? entry.command.desc : undefined,
      group: typeof entry.command.category === "string" ? entry.command.category : undefined,
      enabled: typeof entry.command.enabled === "boolean" || typeof entry.command.enabled === "function" ? entry.command.enabled : undefined,
      palette: entry.command.namespace === "palette" ? true : undefined,
      slash: entry.command.slash,
      suggested: typeof entry.command.suggested === "boolean" || typeof entry.command.suggested === "function" ? entry.command.suggested : undefined
    };
    return {
      ...command,
      run: input => {
        value.dispatch(entry.command.name, input);
      }
    };
  }));
}
function usePendingSequence() {
  useValue();
  return useKeymapSelector(keymap => keymap.getPendingSequence());
}
function useActiveKeys() {
  useValue();
  return useKeymapSelector(keymap => keymap.getActiveKeys({
    includeMetadata: true
  }));
}
function useState() {
  const value = useValue();
  const commands = useCommands();
  const pending = usePendingSequence();
  const active = useActiveKeys();
  return {
    commands,
    pending: () => pending().map(item => ({
      key: formatKeySequence([item], formatOptions(value.config)) ?? "",
      ...(item.tokenName ? {
        token: item.tokenName
      } : {})
    })),
    active: () => active().map(item => ({
      key: formatKeySequence([{
        stroke: item.stroke,
        display: item.display,
        tokenName: item.tokenName
      }], formatOptions(value.config)) ?? "",
      ...(typeof item.commandAttrs?.title === "string" ? {
        title: item.commandAttrs.title
      } : {}),
      ...(typeof item.bindingAttrs?.desc === "string" ? {
        description: item.bindingAttrs.desc
      } : typeof item.commandAttrs?.desc === "string" ? {
        description: item.commandAttrs.desc
      } : {}),
      ...(typeof item.commandAttrs?.category === "string" ? {
        group: item.commandAttrs.category
      } : typeof item.bindingAttrs?.group === "string" ? {
        group: item.bindingAttrs.group
      } : {}),
      continues: item.continues
    }))
  };
}
function useValue() {
  const value = useContext(Context);
  if (!value) throw new Error("Keymap.Provider is missing");
  return value;
}
export const Keymap = {
  Provider,
  use,
  createLayer,
  validateCommands: commands => void groupCommands(commands),
  useShortcuts,
  useShortcut,
  useLeaderActive,
  useCommands,
  usePendingSequence,
  useActiveKeys,
  useState
};
function createMode(keymap) {
  const [stack, setStack] = createSignal([]);
  const current = createMemo(() => stack().findLast(item => item.enabled())?.mode ?? MODE.base);
  // Publish mode changes before another command can be dispatched in the same callback.
  createComputed(() => keymap.setData(MODE.key, current()));
  const unregister = keymap.registerLayerFields({
    mode(value, context) {
      context.require(MODE.key, value);
    }
  });
  let disposed = false;
  return {
    current,
    push(mode, enabled) {
      if (disposed) return () => {};
      const id = Symbol(mode);
      // Inactive scopes retain their stack position beneath any newer modes.
      setStack(items => [...items, {
        id,
        mode,
        enabled
      }]);
      return () => {
        setStack(items => items.filter(item => item.id !== id));
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      setStack([]);
      unregister();
      keymap.setData(MODE.key, undefined);
    }
  };
}
function formatOptions(config) {
  const leader = config.keybinds.get("leader")?.[0]?.key;
  return {
    tokenDisplay: {
      leader: leader ? typeof leader === "string" ? leader : stringifyKeyStroke(leader) : TuiKeybind.LeaderDefault
    },
    keyNameAliases: {
      up: "↑",
      down: "↓",
      left: "←",
      right: "→",
      pageup: "pgup",
      pagedown: "pgdn",
      delete: "del"
    },
    modifierAliases: {
      meta: "alt"
    }
  };
}