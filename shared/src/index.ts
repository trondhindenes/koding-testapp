export type {
  CreatePostErrorResponse,
  CreatePostRequest,
  CreatePostResponse,
  FieldErrors,
  NewPost,
  NewPostField,
  Post,
  PostResponse,
  PostSummary,
  PostsResponse,
} from "./posts.ts";
export {
  checkPicture,
  cleanPictureNames,
  PICTURE_EXTENSIONS,
  PICTURE_MAX_BYTES,
  PICTURES_MAX_COUNT,
  SLUG_MAX_LENGTH,
  SLUG_PATTERN,
  slugFromTitle,
  toCalendarDay,
  validateNewPost,
} from "./posts.ts";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/**
 * Formats a Post's date, a plain calendar day such as "2026-12-03", as "3 December 2026".
 * The string is parsed directly instead of through `Date`, so no timezone can shift the day.
 */
export function formatPostDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return `${day} ${MONTHS[(month ?? 1) - 1]} ${year}`;
}
