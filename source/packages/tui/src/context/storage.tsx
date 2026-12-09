import { createComponent as _$createComponent } from "@opentui/solid";
import { batch, createContext, onCleanup, useContext } from "solid-js";
import { createStore, produce, reconcile } from "solid-js/store";
import path from "path";
import { mkdirSync, readFileSync } from "fs";
import { Flock } from "@opencode/util/flock";
import { writeJsonAtomic } from "../util/persistence";
import { safeWatch } from "../util/watch";
import { useTuiApp, useTuiPaths } from "./runtime";
function clone(value) {
  const json = JSON.stringify(value);
  if (json === undefined) throw new TypeError("Storage values must be JSON-compatible objects");
  const result = JSON.parse(json);
  if (typeof result !== "object" || result === null) throw new TypeError("Storage values must be objects");
  return result;
}
function segment(value) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(value) || value === "." || value === "..") throw new TypeError(`Invalid storage segment: ${value}`);
  return value;
}
export function createStorage(root, channel) {
  const entries = new Map();
  const memories = new Map();
  const pending = new Set();
  const directory = path.join(root, segment(channel), "tui");
  const locks = path.join(root, segment(channel), "locks");
  mkdirSync(directory, {
    recursive: true
  });
  const storage = {
    store(key, options) {
      const file = path.join(directory, segment(key) + ".json");
      const existing = entries.get(file);
      if (existing) return existing.value;
      const load = () => {
        try {
          return clone(JSON.parse(readFileSync(file, "utf8")));
        } catch {
          return clone(options.initial);
        }
      };
      const [store, setStore] = createStore(load());
      const merge = next => reconcile(next, {
        key: options.key
      });
      const reload = () => batch(() => setStore(merge(load())));
      const update = mutation => {
        const operation = Flock.withLock(file, async () => {
          const draft = load();
          mutation(draft);
          const next = clone(draft);
          await writeJsonAtomic(file, next);
          batch(() => setStore(merge(next)));
        }, {
          dir: locks
        });
        pending.add(operation);
        operation.then(() => pending.delete(operation), () => pending.delete(operation));
        return operation;
      };
      const entry = [store, update];
      entries.set(file, {
        value: entry,
        reload
      });
      return entry;
    },
    memory(key, options) {
      const existing = memories.get(key);
      if (existing) return existing;
      const [store, setStore] = createStore(options.initial);
      const entry = [store, mutation => setStore(produce(mutation))];
      memories.set(key, entry);
      return entry;
    },
    async flush() {
      const failures = [];
      while (pending.size > 0) {
        const results = await Promise.allSettled(pending);
        failures.push(...results.filter(result => result.status === "rejected").map(result => result.reason));
      }
      if (failures.length === 1) throw failures[0];
      if (failures.length > 1) throw new AggregateError(failures, "Storage writes failed");
    }
  };
  let reloadTimer;
  let watcher = safeWatch(directory, () => {
    clearTimeout(reloadTimer);
    // Atomic writes notify for the temporary file before its final rename, and some
    // platforms coalesce the rename event. Reload after the event burst has settled.
    reloadTimer = setTimeout(() => entries.forEach(entry => entry.reload()), 50);
  });
  watcher?.on("error", () => {
    clearTimeout(reloadTimer);
    watcher = undefined;
  });
  return {
    storage,
    close: () => {
      clearTimeout(reloadTimer);
      watcher?.close();
    }
  };
}
const Context = createContext();
export function StorageProvider(props) {
  const result = createStorage(useTuiPaths().state, useTuiApp().channel);
  onCleanup(result.close);
  return _$createComponent(Context.Provider, {
    get value() {
      return result.storage;
    },
    get children() {
      return props.children;
    }
  });
}
export function useStorage() {
  const storage = useContext(Context);
  if (!storage) throw new Error("StorageProvider is missing");
  return storage;
}
export function useStorageOptional() {
  return useContext(Context);
}