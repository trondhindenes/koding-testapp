import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute } from "./test-support/render-route.tsx";
import { stubApi } from "./test-support/stub-api.ts";

describe("the site footer", () => {
  it("shows the copyright on every page", async () => {
    stubApi({});

    renderRoute("/nope");

    const footer = await screen.findByRole("contentinfo");
    expect(footer).toHaveTextContent(/©\s*\d{4} Trond Hindenes/);
  });
});
