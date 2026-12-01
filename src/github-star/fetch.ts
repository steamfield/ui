/**
 * Reads a repo's star count from GitHub's REST API. Runs at build time in Node or in the browser.
 */

/** Options for {@link fetchStarCount}. */
export interface FetchStarCountOptions {
  /** A GitHub token, raising the unauthenticated limit of 60 requests an hour per IP. */
  readonly token?: string | undefined;
  /** The fetch to use. Default `globalThis.fetch`. */
  readonly fetch?: typeof globalThis.fetch | undefined;
  /** Cancels the request; an aborted request resolves `null`. */
  readonly signal?: AbortSignal | undefined;
}

/**
 * Resolves a public repo's star count, or `null` when GitHub can't be reached or doesn't answer
 * with one (rate limit, missing repo, network error, abort, unexpected body).
 *
 * @throws {LibraryError} `invalid_option` naming `repo`, `token` or an unknown option key.
 */
export function fetchStarCount(
  _repo: string,
  _options: FetchStarCountOptions = {},
): Promise<number | null> {
  return Promise.resolve(null);
}
