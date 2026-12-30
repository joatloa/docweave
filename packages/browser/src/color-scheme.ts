import { fadePage } from "./motion.js";

const KEY = "docweave-color-scheme";

/** Applies the reader's saved choice and handles the light and dark button. */
export function enableColorScheme(root: HTMLElement): void {
  const { style } = document.documentElement;
  const saved = read();
  if (saved === "light" || saved === "dark") style.colorScheme = saved;

  root.addEventListener("click", ({ target }) => {
    if (!(target instanceof Element) || !target.closest("[data-theme-toggle]")) return;
    const isDark = style.colorScheme ? style.colorScheme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    const scheme = isDark ? "light" : "dark";
    fadePage(() => {
      style.colorScheme = scheme;
    });
    try {
      localStorage.setItem(KEY, scheme);
    } catch {
      // Storage can be blocked. The choice then lasts until the page reloads.
    }
  });
}

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
