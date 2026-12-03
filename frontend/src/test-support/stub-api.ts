import { vi } from "vitest";

/** Use as a route's body to make it answer with a 500 server error. */
export const serverError = Symbol("server error");

/**
 * Stubs `fetch` so each API path returns the given JSON body (or a 500 for `serverError`),
 * and any other path a 404.
 */
export function stubApi(routes: Record<string, unknown>) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const path = typeof input === "string" ? input : input.toString();
      if (!(path in routes)) return Response.json({ error: "Not found" }, { status: 404 });
      if (routes[path] === serverError) {
        return Response.json({ error: "Server error" }, { status: 500 });
      }
      return Response.json(routes[path]);
    }),
  );
}
