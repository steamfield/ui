import type { AnchorHTMLAttributes, ReactElement, ReactNode } from "react";
import { STAR_BUTTON_PART, STAR_COUNT_PART, STAR_VALUE_PART } from "../../github-star/markup.ts";
import {
  checkVariant,
  DEFAULT_STAR_LOCALE,
  DEFAULT_STAR_THRESHOLD,
  repoUrl,
  type StarButtonVariant,
  starButtonState,
} from "../../github-star/state.ts";
import { GitHubMark } from "./mark.tsx";

const DEFAULT_LABELS = { star: "Star", unit: "stars" } as const;

/** Visible and announced words. Defaults: "Star" and "stars". */
export interface GitHubStarButtonLabels {
  readonly star?: string;
  readonly unit?: string;
}

/** Props for {@link GitHubStarButton}; other anchor attributes pass through to the link. */
export interface GitHubStarButtonProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children" | "href"> {
  /** The repo as `owner/name`. */
  readonly repo: string;
  /** The star count, usually fetched at build time. `null` or absent shows the button without one. */
  readonly stars?: number | null | undefined;
  /** The smallest count worth showing. Default 100. */
  readonly threshold?: number | undefined;
  /** Default "compact". */
  readonly variant?: StarButtonVariant | undefined;
  /** The visible label and the announced unit after the count. */
  readonly labels?: GitHubStarButtonLabels | undefined;
  /** One line shown beside the button, outside the link, for content bodies. */
  readonly note?: ReactNode;
  /** Replaces the GitHub mark; `null` renders no icon. */
  readonly icon?: ReactNode;
  /** Overrides the link, which defaults to the repo page. */
  readonly href?: string | undefined;
  /** Locale for the compact count. Default "en-US". */
  readonly locale?: string | undefined;
}

/**
 * A link to a GitHub repo that asks for a star and shows the count once it is worth showing.
 * Renders static markup with no effects, so it works server-rendered with no JavaScript;
 * `enhanceStarButtons()` can refresh the count in the browser.
 *
 * @throws {LibraryError} `invalid_option` naming `repo`, `stars`, `threshold`, `variant` or `locale`.
 */
export function GitHubStarButton({
  repo,
  stars,
  threshold = DEFAULT_STAR_THRESHOLD,
  variant = "compact",
  labels,
  note,
  icon,
  href,
  locale = DEFAULT_STAR_LOCALE,
  ...anchorProps
}: GitHubStarButtonProps): ReactElement {
  const defaultHref = repoUrl(repo);
  const checkedVariant = checkVariant(variant);
  const view = starButtonState({ stars, threshold, locale });
  const starLabel = labels?.star ?? DEFAULT_LABELS.star;
  const unitLabel = labels?.unit ?? DEFAULT_LABELS.unit;
  const showIcon = icon !== null && icon !== false;

  const link = (
    <a
      {...anchorProps}
      href={href ?? defaultHref}
      data-part={STAR_BUTTON_PART}
      data-variant={checkedVariant}
      data-state={view.state}
      data-repo={repo}
      data-threshold={threshold}
      data-locale={locale}
    >
      {showIcon ? (
        <span data-part="github-star-icon" aria-hidden="true">
          {icon === undefined ? <GitHubMark /> : icon}
        </span>
      ) : null}
      <span data-part="github-star-label">{starLabel}</span>{" "}
      <span data-part={STAR_COUNT_PART} hidden={view.state === "uncounted"}>
        <span data-part={STAR_VALUE_PART}>{view.value ?? ""}</span>
        <span data-part="github-star-unit"> {unitLabel}</span>
      </span>
    </a>
  );
  if (note === undefined || note === null || note === false) return link;
  return (
    <span data-part="github-star-group">
      {link} <span data-part="github-star-note">{note}</span>
    </span>
  );
}
