import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderRoute } from "./test-support/render-route.tsx";
import { stubApi } from "./test-support/stub-api.ts";

/** A controllable stand-in for the browser's prefers-color-scheme. */
function stubBrowserScheme(initialDark: boolean) {
  let dark = initialDark;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return dark;
    },
    addEventListener: (_: string, fn: (event: MediaQueryListEvent) => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: (event: MediaQueryListEvent) => void) =>
      listeners.delete(fn),
  }));
  return (next: boolean) => {
    dark = next;
    for (const fn of listeners) fn({ matches: next } as MediaQueryListEvent);
  };
}

const modeSelect = () => screen.findByRole("combobox", { name: "Colour mode" });

describe("the day/night/auto switch", () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    stubApi({});
  });
  afterEach(() => vi.unstubAllGlobals());

  it("offers Day, Night and Auto, defaulting to Auto", async () => {
    stubBrowserScheme(false);
    renderRoute("/nope");

    const select = await modeSelect();
    expect(select).toHaveValue("auto");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Day",
      "Night",
      "Auto",
    ]);
  });

  it("auto shows day mode when the browser is light", async () => {
    stubBrowserScheme(false);
    renderRoute("/nope");
    await modeSelect();

    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it("auto shows night mode when the browser is dark", async () => {
    stubBrowserScheme(true);
    renderRoute("/nope");
    await modeSelect();

    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("auto changes along with the browser without a reload", async () => {
    const setBrowserDark = stubBrowserScheme(false);
    renderRoute("/nope");
    await modeSelect();

    act(() => setBrowserDark(true));
    expect(document.documentElement.dataset.theme).toBe("dark");
    act(() => setBrowserDark(false));
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it("day and night ignore the browser's setting", async () => {
    const user = userEvent.setup();
    const setBrowserDark = stubBrowserScheme(true);
    renderRoute("/nope");

    await user.selectOptions(await modeSelect(), "day");
    expect(document.documentElement.dataset.theme).toBeUndefined();
    act(() => setBrowserDark(true));
    expect(document.documentElement.dataset.theme).toBeUndefined();

    await user.selectOptions(screen.getByRole("combobox"), "night");
    setBrowserDark(false);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it.each(["day", "night", "auto"])("remembers %s across a reload", async (choice) => {
    const user = userEvent.setup();
    stubBrowserScheme(false);
    const first = renderRoute("/nope");
    await user.selectOptions(await modeSelect(), choice);
    first.unmount();

    renderRoute("/nope");

    expect(await modeSelect()).toHaveValue(choice);
  });

  it("keeps a saved Night choice over a light browser", async () => {
    stubBrowserScheme(false);
    localStorage.setItem("theme", "dark");
    renderRoute("/nope");

    expect(await modeSelect()).toHaveValue("night");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});
