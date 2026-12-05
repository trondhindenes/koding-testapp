import {
  checkPicture,
  cleanPictureNames,
  type FieldErrors,
  type NewPost,
  PICTURE_EXTENSIONS,
  PICTURES_MAX_COUNT,
  slugFromTitle,
  validateNewPost,
} from "@koding/shared";
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { CreatePostError, createPost } from "./api.ts";

/** Today as the reader's calendar day, "YYYY-MM-DD". */
function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** A picture picked for the Post, with its preview and the alt text typed for it. */
type Picture = { serial: number; file: File; previewUrl: string; alt: string };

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
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [pictureProblems, setPictureProblems] = useState<string[]>([]);
  const [missingAlt, setMissingAlt] = useState<number[]>([]);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const nextId = useRef(0);
  const latestPictures = useRef<Picture[]>([]);
  latestPictures.current = pictures;
  // The previews' object URLs are released when the page is left.
  useEffect(
    () => () => {
      for (const picture of latestPictures.current) URL.revokeObjectURL(picture.previewUrl);
    },
    [],
  );

  const names = cleanPictureNames(pictures.map((picture) => picture.file.name));

  function addPictures(event: ChangeEvent<HTMLInputElement>) {
    const picked = [...(event.target.files ?? [])];
    event.target.value = "";
    const problems: string[] = [];
    const accepted: Picture[] = [];
    for (const file of picked) {
      const problem = checkPicture(file);
      if (problem) problems.push(problem);
      else if (pictures.length + accepted.length >= PICTURES_MAX_COUNT) {
        problems.push(`${file.name} was not added. Add at most ${PICTURES_MAX_COUNT} pictures.`);
      } else {
        accepted.push({
          serial: nextId.current++,
          file,
          previewUrl: URL.createObjectURL(file),
          alt: "",
        });
      }
    }
    setPictureProblems(problems);
    setPictures([...pictures, ...accepted]);
  }

  function removePicture(picture: Picture) {
    URL.revokeObjectURL(picture.previewUrl);
    setPictures(pictures.filter((other) => other.serial !== picture.serial));
    setMissingAlt(missingAlt.filter((id) => id !== picture.serial));
  }

  function insertPicture(index: number) {
    const picture = pictures[index];
    if (!picture) return;
    const alt = picture.alt.trim();
    if (alt === "") {
      setMissingAlt([...new Set([...missingAlt, picture.serial])]);
      document.getElementById(`alt-${picture.serial}`)?.focus();
      return;
    }
    const markdown = `![${alt.replace(/[[\]\\]/g, "\\$&")}](images/${names[index]})`;
    const area = bodyRef.current;
    const start = area?.selectionStart ?? body.length;
    const end = area?.selectionEnd ?? body.length;
    setBody(body.slice(0, start) + markdown + body.slice(end));
    requestAnimationFrame(() => {
      area?.focus();
      area?.setSelectionRange(start + markdown.length, start + markdown.length);
    });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const post: NewPost = { title, slug, date, draft, body, ...(summary ? { summary } : {}) };
    const found = validateNewPost(post);
    const noAlt = pictures
      .filter((picture) => picture.alt.trim() === "")
      .map(({ serial }) => serial);
    setErrors(found);
    setMissingAlt(noAlt);
    if (Object.keys(found).length > 0 || noAlt.length > 0) {
      setFormError("The Post was not saved. Fix the problems below.");
      return;
    }
    setFormError(undefined);
    setSaving(true);
    try {
      const { post: saved } = await createPost(
        post,
        pictures.map((picture) => picture.file),
      );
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
            ref={bodyRef}
            rows={14}
            aria-describedby={describedBy("body")}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
          {fieldError("body")}
        </div>
        <fieldset className="field pictures">
          <legend>Pictures (optional)</legend>
          <label htmlFor="picture-input" className="picture-picker">
            Add pictures
          </label>
          <input
            id="picture-input"
            type="file"
            multiple
            accept={PICTURE_EXTENSIONS.join(",")}
            aria-describedby="picture-hint"
            onChange={addPictures}
          />
          <p className="field-hint" id="picture-hint">
            {PICTURE_EXTENSIONS.join(", ")}; up to 10 MB each.
          </p>
          {[...pictureProblems, ...(errors.pictures ? [errors.pictures] : [])].map((problem) => (
            <p className="field-error" key={problem}>
              {problem}
            </p>
          ))}
          {pictures.length > 0 && (
            <ul className="picture-list">
              {pictures.map((picture, index) => {
                const name = names[index];
                const needsAlt = missingAlt.includes(picture.serial);
                return (
                  <li className="picture-item" key={picture.serial}>
                    <img className="picture-preview" src={picture.previewUrl} alt="" />
                    <div className="picture-fields">
                      <p className="picture-name">{name}</p>
                      <label htmlFor={`alt-${picture.serial}`}>Alt text for {name}</label>
                      <input
                        id={`alt-${picture.serial}`}
                        required
                        aria-required="true"
                        aria-invalid={needsAlt ? true : undefined}
                        aria-describedby={needsAlt ? `alt-${picture.serial}-error` : undefined}
                        value={picture.alt}
                        onChange={(event) =>
                          setPictures(
                            pictures.map((other) =>
                              other.serial === picture.serial
                                ? { ...other, alt: event.target.value }
                                : other,
                            ),
                          )
                        }
                      />
                      {needsAlt && (
                        <p className="field-error" id={`alt-${picture.serial}-error`}>
                          Enter alt text for {name}.
                        </p>
                      )}
                      <div className="picture-actions">
                        <button
                          type="button"
                          className="secondary-button"
                          aria-label={`Insert ${name}`}
                          onClick={() => insertPicture(index)}
                        >
                          Insert
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          aria-label={`Remove ${name}`}
                          onClick={() => removePicture(picture)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </fieldset>
        <button type="submit" className="save-button" disabled={saving}>
          Save
        </button>
      </form>
    </main>
  );
}
