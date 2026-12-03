import { vi } from "vitest";

/** Stubs `fetch` so each API path returns the given JSON body, and anything else a 404. */
export function stubApi(routes: Record<string, unknown>) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const path = typeof input === "string" ? input : input.toString();
      return path in routes
        ? Response.json(routes[path])
        : Response.json({ error: "Not found" }, { status: 404 });
    }),
  );
}
