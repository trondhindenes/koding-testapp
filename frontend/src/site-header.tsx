import { useState } from "react";
import { applyTheme, readTheme, type Theme } from "./theme.ts";

export function SiteHeader() {
  const [theme, setTheme] = useState<Theme>(readTheme);

  function toggle() {
    const next = theme === "day" ? "night" : "day";
    applyTheme(next);
    setTheme(next);
  }

  return (
    <header className="site-header">
      <button type="button" className="theme-toggle" onClick={toggle}>
        {theme === "day" ? "Night mode" : "Day mode"}
      </button>
    </header>
  );
}
