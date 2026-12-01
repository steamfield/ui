/**
 * Reads a repo's star count from GitHub's REST API. Runs at build time in Node or in the browser.
 */
import { LibraryError } from "../internal/errors.ts";
import { unknownOption } from "../internal/options.ts";
import { parseRepo } from "./state.ts";

/** Options for {@link fetchStarCount}. */
export interface FetchStarCountOptions {
  /** A GitHub token, raising the unauthenticated limit of 60 requests an hour per IP. */
  readonly token?: string | undefined;
  /** The fetch to use. Default `globalThis.fetch`. */
  readonly fetch?: typeof globalThis.fetch | undefined;
  /** Cancels the request; an aborted request resolves `null`. */
  readonly signal?: AbortSignal | undefined;
}

function checkToken(token: unknown): string | undefined {
  if (token === undefined) return undefined;
  if (typeof token !== "string" || token === "" || /[\r\n]/.test(token)) {
    throw new LibraryError("invalid_option", { field: "token" });
  }
  return token;
}

function starsFrom(body: unknown): number | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const count = (body as { stargazers_count?: unknown }).stargazers_count;
  return typeof count === "number" && Number.isSafeInteger(count) && count >= 0 ? count : null;
}

/**
 * Resolves a public repo's star count, or `null` when GitHub can't be reached or doesn't answer
 * with one (rate limit, missing repo, network error, abort, unexpected body).
 *
 * @throws {LibraryError} `invalid_option` naming `repo`, `token` or an unknown option key.
 */
export async function fetchStarCount(
  repo: string,
  options: FetchStarCountOptions = {},
): Promise<number | null> {
  const unknown = unknownOption(options, ["token", "fetch", "signal"]);
  if (unknown) throw new LibraryError("invalid_option", { field: unknown });
  const path = parseRepo(repo);
  const token = checkToken(options.token);
  const doFetch = options.fetch ?? globalThis.fetch;
  const { signal } = options;
  if (typeof doFetch !== "function" || signal?.aborted) return null;

  const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
  if (token !== undefined) headers.Authorization = `Bearer ${token}`;
  try {
    const response = await doFetch(`https://api.github.com/repos/${path}`, {
      headers,
      ...(signal ? { signal } : {}),
    });
    if (!response.ok) return null;
    return starsFrom(await response.json());
  } catch {
    // Network failure, abort or a body that isn't JSON: the button falls back to no count, so
    // callers get null instead of an error to handle.
    return null;
  }
}
