export type Theme = "day" | "night";

export const THEME_KEY = "theme";

/** The saved mode, or day when nothing (valid) is saved or storage is unavailable. */
export function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "night" : "day";
  } catch {
    return "day";
  }
}

/** Shows the mode on the page and remembers it in the browser. */
export function applyTheme(theme: Theme) {
  if (theme === "night") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  try {
    localStorage.setItem(THEME_KEY, theme === "night" ? "dark" : "light");
  } catch {
    // Storage blocked: the mode still applies for this visit.
  }
}
