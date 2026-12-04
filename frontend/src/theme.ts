export type Theme = "day" | "night" | "auto";

export const THEME_KEY = "theme";

const DARK_QUERY = "(prefers-color-scheme: dark)";

const STORED: Record<Theme, string> = { day: "light", night: "dark", auto: "auto" };

/** The saved mode, or auto when nothing (valid) is saved or storage is unavailable. */
export function readTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark") return "night";
    if (saved === "light") return "day";
  } catch {
    // Storage blocked: fall through to auto.
  }
  return "auto";
}

function browserPrefersDark(): boolean {
  return typeof matchMedia === "function" && matchMedia(DARK_QUERY).matches;
}

function show(dark: boolean) {
  if (dark) document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
}

let stopFollowing: (() => void) | undefined;

/** Shows the mode on the page and remembers it in the browser. Auto follows the browser live. */
export function applyTheme(theme: Theme) {
  stopFollowing?.();
  stopFollowing = undefined;
  if (theme === "auto") {
    show(browserPrefersDark());
    if (typeof matchMedia === "function") {
      const query = matchMedia(DARK_QUERY);
      const onChange = (event: MediaQueryListEvent) => show(event.matches);
      query.addEventListener("change", onChange);
      stopFollowing = () => query.removeEventListener("change", onChange);
    }
  } else {
    show(theme === "night");
  }
  try {
    localStorage.setItem(THEME_KEY, STORED[theme]);
  } catch {
    // Storage blocked: the mode still applies for this visit.
  }
}
