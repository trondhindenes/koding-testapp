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

  describe("pictures", () => {
    const pick = (name: string, type = "image/png", size = 4) =>
      new File([new Uint8Array(size)], name, { type });

    function stubUrls() {
      const create = vi.fn((file: Blob) => `blob:${(file as File).name}`);
      const revoke = vi.fn();
      URL.createObjectURL = create;
      URL.revokeObjectURL = revoke;
      return { create, revoke };
    }

    it("lists each picture with a preview, cleaned name and alt text field", async () => {
      stubUrls();
      stubApi({});
      const user = userEvent.setup();
      renderRoute("/new");

      await user.upload(screen.getByLabelText(/Add pictures/), [
        pick("My Photo.PNG"),
        pick("my photo.png"),
      ]);

      expect(screen.getByLabelText("Alt text for my-photo.png")).toBeInTheDocument();
      expect(screen.getByLabelText("Alt text for my-photo-2.png")).toBeInTheDocument();
      expect(document.querySelectorAll(".picture-preview")).toHaveLength(2);
    });

    it("refuses a picture of the wrong type or size, naming the file", async () => {
      stubUrls();
      stubApi({});
      const user = userEvent.setup({ applyAccept: false });
      renderRoute("/new");

      await user.upload(screen.getByLabelText(/Add pictures/), [
        pick("notes.txt", "text/plain"),
        pick("big.png", "image/png", 10 * 1024 * 1024 + 1),
      ]);

      expect(screen.getByText(/notes\.txt/, { selector: ".field-error" })).toBeVisible();
      expect(screen.getByText(/big\.png/, { selector: ".field-error" })).toBeVisible();
      expect(screen.queryByRole("button", { name: /Insert/ })).not.toBeInTheDocument();
    });

    it("inserts the picture at the cursor, and revokes the preview when it is removed", async () => {
      const { revoke } = stubUrls();
      stubApi({});
      const user = userEvent.setup();
      renderRoute("/new");
      await user.type(screen.getByLabelText("Body (markdown)"), "ab");
      await user.keyboard("{ArrowLeft}");
      await user.upload(screen.getByLabelText(/Add pictures/), pick("Cat Pic.png"));

      await user.click(screen.getByRole("button", { name: "Insert cat-pic.png" }));
      expect(screen.getByText("Enter alt text for cat-pic.png.")).toBeVisible();

      await user.type(screen.getByLabelText("Alt text for cat-pic.png"), "A cat");
      await user.click(screen.getByRole("button", { name: "Insert cat-pic.png" }));
      expect(screen.getByLabelText("Body (markdown)")).toHaveValue(
        "a![A cat](images/cat-pic.png)b",
      );

      await user.click(screen.getByRole("button", { name: "Remove cat-pic.png" }));
      expect(revoke).toHaveBeenCalledWith("blob:Cat Pic.png");
      expect(screen.queryByLabelText("Alt text for cat-pic.png")).not.toBeInTheDocument();
    });

    it("won't save a picture without alt text, and says which one", async () => {
      stubUrls();
      const save = stubSave(201, {});
      const user = userEvent.setup();
      renderRoute("/new");
      await user.type(screen.getByLabelText("Title"), "Hi");
      await user.upload(screen.getByLabelText(/Add pictures/), pick("a.png"));

      await user.click(screen.getByRole("button", { name: "Save" }));

      expect(await screen.findByText("Enter alt text for a.png.")).toBeVisible();
      expect(save.mock.calls.filter(([, init]) => init?.method === "POST")).toEqual([]);
    });

    it("sends the Post and its pictures in one form", async () => {
      stubUrls();
      const save = stubSave(201, { post: { slug: "hi", title: "Hi", date: "2026-12-05" } });
      const user = userEvent.setup();
      renderRoute("/new");
      await user.type(screen.getByLabelText("Title"), "Hi");
      await user.upload(screen.getByLabelText(/Add pictures/), pick("a.png"));
      await user.type(screen.getByLabelText("Alt text for a.png"), "A");

      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument());
      const [, init] = save.mock.calls.find(([, init]) => init?.method === "POST") ?? [];
      const form = init?.body as FormData;
      expect(form.get("slug")).toBe("hi");
      expect((form.getAll("pictures") as File[]).map((file) => file.name)).toEqual(["a.png"]);
    });
  });
});
