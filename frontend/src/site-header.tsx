import { useEffect, useState } from "react";
import { applyTheme, readTheme, type Theme } from "./theme.ts";

export function SiteHeader() {
  const [theme, setTheme] = useState<Theme>(readTheme);

  // Applies the mode on load too, so auto keeps following the browser.
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  return (
    <header className="site-header">
      <select
        className="theme-toggle"
        aria-label="Colour mode"
        value={theme}
        onChange={(event) => setTheme(event.target.value as Theme)}
      >
        <option value="day">Day</option>
        <option value="night">Night</option>
        <option value="auto">Auto</option>
      </select>
    </header>
  );
}
