import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderRoute } from "./test-support/render-route.tsx";
import { stubApi } from "./test-support/stub-api.ts";

afterEach(() => vi.unstubAllGlobals());

function stubSave(status: number, body: unknown) {
  stubApi({ "/api/posts": { posts: [] }, "/posts/x": {} });
  const base = fetch;
  const save = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
    init?.method === "POST" ? Response.json(body, { status }) : base(input, init),
  );
  vi.stubGlobal("fetch", save);
  return save;
}

describe("the New post page", () => {
  it("is linked from every page", async () => {
    stubApi({});
    renderRoute("/nope");
    expect(await screen.findByRole("link", { name: "New post" })).toHaveAttribute("href", "/new");
  });

  it("fills the slug from the title until the slug is edited", async () => {
    stubApi({});
    const user = userEvent.setup();
    renderRoute("/new");

    await user.type(screen.getByLabelText("Title"), "Hello, world!");
    expect(screen.getByLabelText("Slug")).toHaveValue("hello-world");
    await user.clear(screen.getByLabelText("Slug"));
    await user.type(screen.getByLabelText("Slug"), "mine");
    await user.type(screen.getByLabelText("Title"), " again");
    expect(screen.getByLabelText("Slug")).toHaveValue("mine");
    expect(screen.getByLabelText("Date")).toHaveValue(new Date().toLocaleDateString("sv-SE"));
  });

  it("refuses an empty form without sending, and announces the errors", async () => {
    const save = stubSave(201, {});
    const user = userEvent.setup();
    renderRoute("/new");

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("not saved");
    expect(screen.getByText("Enter a title.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true");
    expect(save.mock.calls.filter(([, init]) => init?.method === "POST")).toEqual([]);
  });

  it("shows a taken Slug and keeps what was typed", async () => {
    stubSave(409, {
      error: "That slug is already taken. Choose another.",
      fields: { slug: "That slug is already taken. Choose another." },
    });
    const user = userEvent.setup();
    renderRoute("/new");

    await user.type(screen.getByLabelText("Title"), "Hi");
    await user.type(screen.getByLabelText("Body (markdown)"), "Some text");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText(/already taken/, { selector: ".field-error" })).toBeVisible();
    expect(screen.getByLabelText("Title")).toHaveValue("Hi");
    expect(screen.getByLabelText("Body (markdown)")).toHaveValue("Some text");
  });

  it("says so and keeps the form when the backend fails", async () => {
    stubSave(500, "oops");
    const user = userEvent.setup();
    renderRoute("/new");

    await user.type(screen.getByLabelText("Title"), "Hi");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("not saved");
    expect(screen.getByLabelText("Title")).toHaveValue("Hi");
  });

  it("goes back to the listing with a message after saving a Draft", async () => {
    stubSave(201, { post: { slug: "hi", title: "Hi", date: "2026-12-05" } });
    const user = userEvent.setup();
    renderRoute("/new");

    await user.type(screen.getByLabelText("Title"), "Hi");
    await user.click(screen.getByLabelText(/Draft/));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/Draft saved/));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("koding-testapp");
  });
});
