import { describe, expect, it } from "vitest";
import { formatPostDate } from "./index.ts";

describe("formatPostDate", () => {
  it("shows a Post's date as day, full month name and year", () => {
    expect(formatPostDate("2026-12-03")).toBe("3 December 2026");
  });

  it("keeps the calendar day whatever the local timezone", () => {
    // Midnight UTC on the 1st is still the previous day west of UTC.
    expect(formatPostDate("2026-01-01")).toBe("1 January 2026");
    expect(formatPostDate("2026-12-31")).toBe("31 December 2026");
  });
});
