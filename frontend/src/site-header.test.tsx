import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { renderRoute } from "./test-support/render-route.tsx";
import { stubApi } from "./test-support/stub-api.ts";

describe("the day/night switch", () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    stubApi({});
  });

  it("starts in day mode when nothing is saved", async () => {
    renderRoute("/nope");

    expect(await screen.findByRole("button", { name: "Night mode" })).toBeVisible();
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it("switches to night mode and back", async () => {
    const user = userEvent.setup();
    renderRoute("/nope");

    await user.click(await screen.findByRole("button", { name: "Night mode" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    await user.click(screen.getByRole("button", { name: "Day mode" }));
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(screen.getByRole("button", { name: "Night mode" })).toBeVisible();
  });

  it("remembers the mode across a reload", async () => {
    const user = userEvent.setup();
    const first = renderRoute("/nope");
    await user.click(await screen.findByRole("button", { name: "Night mode" }));
    first.unmount();

    renderRoute("/nope");

    expect(await screen.findByRole("button", { name: "Day mode" })).toBeVisible();
  });
});
