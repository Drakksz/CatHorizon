/* Restore engine UI preferences before evaluating modules that cache local defaults. */
import { startUiPreferencesSync, uiPreferencesConnection } from "./cathorizon-client-integrations.js";
import { startWorkspace } from "./cathorizon-workspace.js";

const ENTRIES = new Set(["/_assets/index-DwT3m3xH.js", "/_assets/index-DQ8o4doe.js"]);
const ENHANCEMENTS = [
  "./cathorizon-studio.js", "./cathorizon-access.js", "./cathorizon-jb-library.js",
  "./cathorizon-usage.js", "./cathorizon-onboarding.js",
];
let startup;

function preloadTheme() {
  try {
    const key = "opencode-theme-id";
    const themeId = localStorage.getItem(key) || "oc-2";
    const scheme = localStorage.getItem("opencode-color-scheme") || "system";
    const isDark = scheme === "dark" || (scheme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    const mode = isDark ? "dark" : "light";
    document.documentElement.dataset.theme = themeId;
    document.documentElement.dataset.colorScheme = mode;
    // The Clear kit runs in a transparent window; an opaque boot background
    // would hide the desktop behind it until the theme stylesheet catches up.
    document.documentElement.style.backgroundColor = themeId === "larpcode-clear" ? "transparent" : isDark ? "#080808" : "#fafafa";
    // Update theme-color meta tag to match app color scheme
    const meta = document.querySelector("meta[name='theme-color']");
    if (meta) meta.setAttribute("content", isDark ? "#080808" : "#fafafa");
    if (themeId === "oc-2") return;
    const css = localStorage.getItem("opencode-theme-css-" + mode);
    if (css) {
      const style = document.createElement("style");
      style.id = "lc-theme-preload";
      style.textContent = ":root{color-scheme:" + mode + ";--text-mix-blend-mode:" + (isDark ? "plus-lighter" : "multiply") + ";" + css + "}";
      document.head.appendChild(style);
    }
  } catch { /* A browser that denies localStorage still mounts the application. */ }
}

export function bootstrapUi() {
  if (startup) return startup;
  startup = (async () => {
    const entry = document.querySelector("script[data-cathorizon-entry]")?.dataset.cathorizonEntry;
    if (!ENTRIES.has(entry)) throw Error("Unknown CatHorizon UI entry.");
    let sync;
    try { sync = startUiPreferencesSync(); }
    catch { /* Local desktop recovery works independently of HTTP preferences. */ }
    // Both have a 1400 ms deadline. Never send defaults after a failed read.
    await Promise.allSettled([sync?.ready, startWorkspace(sync)]);
    // The server turns an authenticated auth_token document navigation into an
    // HttpOnly session cookie. Legacy modules still Base64-encode Latin-1 strings;
    // let that same-origin cookie authenticate them when the password needs UTF-8.
    const connection = uiPreferencesConnection();
    if (typeof connection.password === "string" && /[^\x00-\xff]/.test(connection.password)) {
      const url = new URL(window.location.href);
      url.searchParams.delete("auth_token");
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    }
    preloadTheme();
    await import(entry);
    await Promise.all(ENHANCEMENTS.map(file => import(file)));
  })();
  return startup;
}

void bootstrapUi();
