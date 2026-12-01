import type { AnchorHTMLAttributes, ReactElement, ReactNode } from "react";
import type { StarButtonVariant } from "../../github-star/state.ts";

/** Visible and announced words. Defaults: "Star" and "stars". */
export interface GitHubStarButtonLabels {
  readonly star?: string;
  readonly unit?: string;
}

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
export function GitHubStarButton(_props: GitHubStarButtonProps): ReactElement {
  return <a href="#stub">stub</a>;
}
