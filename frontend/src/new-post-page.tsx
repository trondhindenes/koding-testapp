import { type FieldErrors, type NewPost, slugFromTitle, validateNewPost } from "@koding/shared";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";
import { CreatePostError, createPost } from "./api.ts";

/** Today as the reader's calendar day, "YYYY-MM-DD". */
function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const DRAFT_SAVED_NOTICE = "Draft saved. It is not shown to readers.";

export function NewPostPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  // Once the slug is edited by hand, it stops following the title.
  const [slugEdited, setSlugEdited] = useState(false);
  const [date, setDate] = useState(today);
  const [summary, setSummary] = useState("");
  const [draft, setDraft] = useState(false);
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    const post: NewPost = { title, slug, date, draft, body, ...(summary ? { summary } : {}) };
    const found = validateNewPost(post);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError("The Post was not saved. Fix the problems below.");
      return;
    }
    setFormError(undefined);
    setSaving(true);
    try {
      const { post: saved } = await createPost(post);
      if (draft) navigate("/", { state: { notice: DRAFT_SAVED_NOTICE } });
      else navigate(`/posts/${encodeURIComponent(saved.slug)}`);
    } catch (error) {
      const failure = error instanceof CreatePostError ? error : undefined;
      setErrors(failure?.fields ?? {});
      setFormError(failure?.message ?? "Something went wrong. Your Post was not saved. Try again.");
      setSaving(false);
    }
  }

  const describedBy = (field: keyof FieldErrors, hint?: string) =>
    [hint, errors[field] ? `${field}-error` : undefined].filter(Boolean).join(" ") || undefined;
  const fieldError = (field: keyof FieldErrors) =>
    errors[field] && (
      <p className="field-error" id={`${field}-error`}>
        {errors[field]}
      </p>
    );

  return (
    <main className="page">
      <h1 className="form-title">New post</h1>
      <div role="alert" className="form-alert-region">
        {formError && <p className="form-alert">{formError}</p>}
      </div>
      <form className="post-form" onSubmit={save} noValidate>
        <div className="field">
          <label htmlFor="title">Title</label>
          <input
            id="title"
            required
            aria-required="true"
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={describedBy("title")}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (!slugEdited) setSlug(slugFromTitle(event.target.value));
            }}
          />
          {fieldError("title")}
        </div>
        <div className="field">
          <label htmlFor="slug">Slug</label>
          <input
            id="slug"
            required
            aria-required="true"
            aria-invalid={errors.slug ? true : undefined}
            aria-describedby={describedBy("slug", "slug-hint")}
            value={slug}
            onChange={(event) => {
              setSlug(event.target.value);
              setSlugEdited(true);
            }}
          />
          <p className="field-hint" id="slug-hint">
            Lowercase letters, digits and single hyphens. It becomes the address of the Post.
          </p>
          {fieldError("slug")}
        </div>
        <div className="field">
          <label htmlFor="date">Date</label>
          <input
            id="date"
            required
            aria-required="true"
            inputMode="numeric"
            aria-invalid={errors.date ? true : undefined}
            aria-describedby={describedBy("date", "date-hint")}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
          <p className="field-hint" id="date-hint">
            In the form YYYY-MM-DD.
          </p>
          {fieldError("date")}
        </div>
        <div className="field">
          <label htmlFor="summary">Summary (optional)</label>
          <input
            id="summary"
            aria-describedby={describedBy("summary")}
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
          />
          {fieldError("summary")}
        </div>
        <div className="field field-check">
          <input
            id="draft"
            type="checkbox"
            checked={draft}
            onChange={(event) => setDraft(event.target.checked)}
          />
          <label htmlFor="draft">Draft (not shown to readers)</label>
        </div>
        <div className="field">
          <label htmlFor="body">Body (markdown)</label>
          <textarea
            id="body"
            rows={14}
            aria-describedby={describedBy("body")}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
          {fieldError("body")}
        </div>
        <button type="submit" className="save-button" disabled={saving}>
          Save
        </button>
      </form>
    </main>
  );
}
