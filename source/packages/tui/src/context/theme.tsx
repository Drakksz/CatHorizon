import { createComponent as _$createComponent } from "@opentui/solid";
import { CliRenderEvents } from "@opentui/core";
import { useRenderer } from "@opentui/solid";
import { generateSyntax, resolveThemeDocument, themeModes } from "@opencode/theme/tui";
import { allThemes, getOpenCode2Theme, parseTheme, setCustomThemes, setSystemTheme, subscribeThemes } from "../theme";
import { generateSystem, terminalMode } from "../theme/system";
import { discoverThemes } from "../theme/discovery";
import { createComponentTheme } from "../theme/component";
import { createEffect, createMemo, createSignal, onCleanup, onMount } from "solid-js";
import { createStore, produce } from "solid-js/store";
import { createSimpleContext } from "./helper";
import { useConfig, useNewDesigns } from "../config";
import { useStorageOptional } from "./storage";
import { DevTools } from "../devtools";
import { configDirectories } from "../util/config-directories";
const themePerformance = DevTools.register({
  id: "theme-performance",
  title: "Theme performance"
});
function createThemeErrors() {
  let handler;
  let pending;
  return {
    emit(name, cause) {
      const event = {
        name,
        error: cause instanceof Error ? cause : new Error(String(cause))
      };
      if (handler) {
        handler(event);
        return;
      }
      pending = event;
    },
    onError(next) {
      handler = next;
      if (pending) {
        next(pending);
        pending = undefined;
      }
      return () => {
        if (handler === next) handler = undefined;
      };
    }
  };
}
const themeErrors = createThemeErrors();
export const createThemeSource = config => ({
  async discover() {
    return discoverThemes(configDirectories(config, process.cwd()));
  },
  subscribeRefresh(refresh) {
    process.on("SIGUSR2", refresh);
    return () => process.off("SIGUSR2", refresh);
  }
});
const THEME_REFRESH_DELAYS = [250, 1000];
const [store, setStore] = createStore({
  mode: "dark",
  lock: undefined,
  active: "opencode",
  ready: false
});
const [themeSources, setThemeSources] = createSignal(allThemes());
subscribeThemes(setThemeSources);
const themeContext = createSimpleContext({
  name: "Theme",
  init: props => {
    const renderer = useRenderer();
    const configState = useConfig();
    const newDesigns = useNewDesigns();
    const config = configState.data;
    const themes = props.source;
    const cache = useStorageOptional()?.store("system-theme", {
      initial: {}
    });
    setStore(produce(draft => {
      const lock = config.theme?.mode === "dark" || config.theme?.mode === "light" ? config.theme.mode : undefined;
      const mode = lock ?? renderer.themeMode ?? props.mode;
      draft.mode = mode;
      draft.lock = lock;
      draft.active = config.theme?.name ?? "opencode";
      draft.ready = false;
    }));
    createEffect(() => {
      const theme = config.theme?.name;
      if (!theme) return;
      setStore("active", theme);
      if (theme === "system") refreshPalette();
    });
    createEffect(() => {
      const mode = config.theme?.mode;
      if (mode === "dark" || mode === "light") {
        pin(mode, false);
        return;
      }
      if (mode === "system" && store.lock !== undefined) free(false);
    });
    function syncCustomThemes() {
      return themes.discover().then(themes => {
        setCustomThemes(themes);
      }).catch(() => setStore("active", "opencode"));
    }
    onMount(() => {
      // Terminal palette queries serialize with frame output. First paint uses the cached palette or built-in fallback.
      void syncCustomThemes().finally(() => {
        tokens();
        setStore("ready", true);
      });
    });
    const cachedPalette = cache?.[0].colors;
    let palette = usablePalette(cachedPalette) ? cachedPalette : undefined;
    const applyPalette = () => {
      if (palette) setSystemTheme(generateSystem(palette, store.mode));
    };
    if (palette) {
      const mode = store.lock ?? renderer.themeMode ?? terminalMode(palette) ?? store.mode;
      if (store.mode !== mode) setStore("mode", mode);
      applyPalette();
    } else setSystemTheme(undefined);
    let canProbe = false;
    let probing = false;
    let queued = false;
    let disposed = false;
    function refreshPalette() {
      if (store.active !== "system") return;
      queued = true;
      if (!canProbe || probing || disposed) return;
      queued = false;
      probing = true;
      // Clearing does not cancel a query already owned by the renderer. Share it, then run one fresh query.
      const retry = renderer.paletteDetectionStatus === "detecting";
      renderer.clearPaletteCache();
      void renderer.getPalette({
        size: 16
      }).then(colors => {
        if (disposed || !usablePalette(colors)) return;
        palette = colors;
        const mode = store.lock ?? terminalMode(colors) ?? store.mode;
        if (store.mode !== mode) setStore("mode", mode);
        applyPalette();
        void cache?.[1](draft => {
          draft.colors = colors;
        }).catch(() => {});
      }).catch(() => {}).finally(() => {
        probing = false;
        if (disposed || !retry && !queued) return;
        refreshPalette();
      });
    }
    function afterPaint() {
      canProbe = true;
      refreshPalette();
    }
    function apply(mode) {
      if (store.mode !== mode) {
        setStore("mode", mode);
        applyPalette();
      }
      refreshPalette();
    }
    function pin(mode = store.mode, persist = true) {
      setStore("lock", mode);
      apply(mode);
      if (!persist) return;
      void configState.update(draft => {
        draft.theme = {
          ...draft.theme,
          mode
        };
      }).catch(() => {});
    }
    function free(persist = true) {
      setStore("lock", undefined);
      apply(renderer.themeMode ?? store.mode);
      if (!persist) return;
      void configState.update(draft => {
        draft.theme = {
          ...draft.theme,
          mode: "system"
        };
      }).catch(() => {});
    }
    const handleMode = mode => {
      if (store.lock) return;
      apply(mode);
    };
    renderer.on(CliRenderEvents.THEME_MODE, handleMode);
    const handleThemeNotification = sequence => {
      if (sequence !== "\x1b[?997;1n" && sequence !== "\x1b[?997;2n") return false;
      queueMicrotask(refreshPalette);
      return false;
    };
    renderer.prependInputHandler(handleThemeNotification);
    let themeRefreshTimeouts = [];
    const refreshThemes = () => {
      for (const timeout of themeRefreshTimeouts) clearTimeout(timeout);
      themeRefreshTimeouts = THEME_REFRESH_DELAYS.map(delay => setTimeout(() => {
        refreshPalette();
        if (delay === THEME_REFRESH_DELAYS[THEME_REFRESH_DELAYS.length - 1]) void syncCustomThemes();
      }, delay));
    };
    const unsubscribeRefresh = themes.subscribeRefresh?.(refreshThemes);
    onCleanup(() => {
      disposed = true;
      renderer.off(CliRenderEvents.THEME_MODE, handleMode);
      renderer.removeInputHandler(handleThemeNotification);
      unsubscribeRefresh?.();
      for (const timeout of themeRefreshTimeouts) clearTimeout(timeout);
      themeRefreshTimeouts.length = 0;
    });
    const available = createMemo(() => newDesigns() ? {
      opencode2: getOpenCode2Theme(),
      ...themeSources()
    } : themeSources());
    const has = name => Boolean(name) && available()[name] !== undefined;
    const initStarted = performance.now();
    const selected = createMemo(() => {
      const sources = available();
      const name = sources[store.active] ? store.active : "opencode";
      try {
        return loadTheme(sources[name], name, store.mode, newDesigns());
      } catch (error) {
        if (name === "opencode") throw error;
        themeErrors.emit(name, error);
        setStore("active", "opencode");
        return loadTheme(sources.opencode, "opencode", store.mode, newDesigns());
      }
    });
    const modes = () => selected().modes;
    const mode = () => selected().mode;
    const tokens = () => selected().theme;
    tokens();
    themePerformance.set("Init", `${(performance.now() - initStarted).toFixed(2)} ms`);
    const current = createComponentTheme(tokens);
    createEffect(() => renderer.setBackgroundColor(tokens().background.base));
    const currentSyntax = createSyntaxStyleMemo(() => generateSyntax(tokens(), renderer.nativeScene));
    const service = {
      current,
      currentTokens: tokens,
      currentSyntax,
      get selected() {
        return store.active;
      },
      all: available,
      has,
      mode,
      modes,
      supports: requested => modes().includes(requested),
      locked: () => store.lock !== undefined,
      lock: () => pin(mode()),
      unlock: free,
      setMode(requested = mode(), persist = true) {
        if (!modes().includes(requested)) return false;
        pin(requested, persist);
        return true;
      },
      set(theme) {
        if (!has(theme)) return false;
        setStore("active", theme);
        if (theme === "system") refreshPalette();
        void configState.update(draft => {
          draft.theme = {
            ...draft.theme,
            name: theme
          };
        }).catch(() => {});
        return true;
      },
      afterPaint,
      onError: themeErrors.onError,
      get ready() {
        return store.ready;
      }
    };
    return {
      current,
      themes: service,
      get ready() {
        return service.ready;
      }
    };
  }
});
export function useThemes() {
  return themeContext.use().themes;
}
export function useTheme() {
  return themeContext.use().current;
}
export const ThemeProvider = themeContext.provider;

/** Switches the ambient theme surface without remounting children; undefined inherits the enclosing view. */
export function ThemeContextProvider(props) {
  const value = themeContext.use();
  const current = createComponentTheme(() => {
    const name = props.context;
    return name ? value.themes.currentTokens().surface(name) : value.current;
  });
  return _$createComponent(themeContext.context.Provider, {
    get value() {
      return {
        current,
        themes: value.themes,
        ready: value.ready
      };
    },
    get children() {
      return props.children;
    }
  });
}
function usablePalette(colors) {
  return Boolean(colors && (colors.defaultBackground ?? colors.palette[0]) && (colors.defaultForeground ?? colors.palette[7]));
}
function loadTheme(source, name, requested, newDesigns) {
  const document = parseTheme(source, name, {
    newDesigns
  });
  const modes = themeModes(document);
  const mode = modes.includes(requested) ? requested : modes[0] ?? requested;
  return {
    modes,
    mode,
    theme: resolveThemeDocument(document, mode)
  };
}
export function createSyntaxStyleMemo(factory) {
  const renderer = useRenderer();
  const retained = new Set();
  let current;
  const release = style => {
    retained.add(style);
    void renderer.idle().catch(() => {}).finally(() => {
      if (!retained.delete(style)) return;
      style.destroy();
    });
  };
  onCleanup(() => {
    if (current) release(current);
  });
  return createMemo(() => {
    const previous = current;
    current = factory();
    if (previous) release(previous);
    return current;
  });
}