/**
 * The GitHub star button's rules: which state it shows, how the count reads and where it links.
 * Pure functions shared by the React button and the DOM enhancer, so both apply the same rule.
 */
import { LibraryError } from "../internal/errors.ts";
import { unknownOption } from "../internal/options.ts";

/** `compact` fits a nav row; `split` is GitHub's "Star | 1.2K" shape for footers and content. */
export type StarButtonVariant = "compact" | "split";

/** `counted` shows the number; `uncounted` shows only the label (count unknown or under threshold). */
export type StarButtonState = "counted" | "uncounted";

/** What a star button shows: its state and, when counted, the formatted count. */
export interface StarButtonView {
  readonly state: StarButtonState;
  readonly value: string | null;
}

/** Inputs to {@link starButtonState}. */
export interface StarButtonStateOptions {
  /** The repo's star count; `null` or absent means unknown. */
  readonly stars?: number | null | undefined;
  /** The smallest count worth showing. Default 100: a low count can put people off trying a project. */
  readonly threshold?: number | undefined;
  /** A BCP 47 locale for the compact number. Default "en-US" ("1.2K"). */
  readonly locale?: string | undefined;
}

/** The smallest count shown when no threshold is given. */
export const DEFAULT_STAR_THRESHOLD = 100;
/** The locale used when none is given. */
export const DEFAULT_STAR_LOCALE = "en-US";
/** Every variant name, in documentation order. */
export const STAR_BUTTON_VARIANTS: readonly StarButtonVariant[] = ["compact", "split"];

const REPO_SEGMENT = /^[A-Za-z0-9._-]+$/;

/**
 * Checks an `owner/name` repo and returns it unchanged.
 *
 * @throws {LibraryError} `invalid_option` with field `repo` when it isn't two segments of letters,
 * digits, `.`, `_` or `-`, or a segment is `.` or `..` (which would change the API path).
 */
export function parseRepo(repo: unknown): string {
  const segments = typeof repo === "string" ? repo.split("/") : [];
  const valid =
    segments.length === 2 &&
    segments.every((part) => REPO_SEGMENT.test(part) && part !== "." && part !== "..");
  if (!valid) throw new LibraryError("invalid_option", { field: "repo" });
  return repo as string;
}

/**
 * The repo's GitHub page, where its Star button is. GitHub has no link that stars directly.
 *
 * @throws {LibraryError} `invalid_option` with field `repo`, as {@link parseRepo}.
 */
export function repoUrl(repo: string): string {
  return `https://github.com/${parseRepo(repo)}`;
}

/**
 * A repo's identity for caching and deduping. GitHub treats owner and name case-insensitively.
 *
 * @throws {LibraryError} `invalid_option` with field `repo`, as {@link parseRepo}.
 */
export function repoKey(repo: string): string {
  return parseRepo(repo).toLowerCase();
}

/**
 * Checks a star count: a non-negative integer, or `null`/`undefined` for unknown.
 *
 * @throws {LibraryError} `invalid_option` with field `stars` otherwise.
 */
export function checkStars(stars: unknown): number | null {
  if (stars === null || stars === undefined) return null;
  if (typeof stars !== "number" || !Number.isInteger(stars) || stars < 0) {
    throw new LibraryError("invalid_option", { field: "stars" });
  }
  return stars;
}

/**
 * Checks a threshold: a finite number of zero or more.
 *
 * @throws {LibraryError} `invalid_option` with field `threshold` otherwise.
 */
export function checkThreshold(threshold: unknown): number {
  if (typeof threshold !== "number" || !Number.isFinite(threshold) || threshold < 0) {
    throw new LibraryError("invalid_option", { field: "threshold" });
  }
  return threshold;
}

/**
 * Checks a variant name.
 *
 * @throws {LibraryError} `invalid_option` with field `variant` when it isn't `compact` or `split`.
 */
export function checkVariant(variant: unknown): StarButtonVariant {
  if (!STAR_BUTTON_VARIANTS.includes(variant as StarButtonVariant)) {
    throw new LibraryError("invalid_option", { field: "variant" });
  }
  return variant as StarButtonVariant;
}

/**
 * Formats a count the short way GitHub does: 999, 1.2K, 48.9K, 1.3M (in "en-US").
 *
 * @throws {LibraryError} `invalid_option` with field `stars` when it isn't a non-negative integer,
 * or `locale` when `Intl` rejects the locale.
 */
export function formatStarCount(stars: number, locale: string = DEFAULT_STAR_LOCALE): string {
  if (checkStars(stars) === null) throw new LibraryError("invalid_option", { field: "stars" });
  let format: Intl.NumberFormat;
  try {
    format = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  } catch (cause) {
    throw new LibraryError("invalid_option", { field: "locale", cause });
  }
  return format.format(stars);
}

/**
 * Decides what a star button shows. The count appears only when it is known and at least the
 * threshold; otherwise the button asks for a star without a number.
 *
 * @throws {LibraryError} `invalid_option` naming `stars`, `threshold`, `locale` or an unknown key.
 */
export function starButtonState(options: StarButtonStateOptions): StarButtonView {
  const unknown = unknownOption(options, ["stars", "threshold", "locale"]);
  if (unknown) throw new LibraryError("invalid_option", { field: unknown });
  const stars = checkStars(options.stars);
  const threshold = checkThreshold(options.threshold ?? DEFAULT_STAR_THRESHOLD);
  const locale = options.locale ?? DEFAULT_STAR_LOCALE;
  if (stars === null || stars < threshold) {
    // Still validate the locale, so a bad one fails on every render rather than only once counted.
    formatStarCount(0, locale);
    return { state: "uncounted", value: null };
  }
  return { state: "counted", value: formatStarCount(stars, locale) };
}
