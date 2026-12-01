/**
 * Keeps fetched star counts in localStorage for a while, so a reader moving between pages asks
 * GitHub once per repo per TTL. Storage that is missing, full or blocked is treated as empty.
 */
import { repoKey } from "./state.ts";

function storageKey(repo: string): string {
  return `sf-github-star:v1:${repoKey(repo)}`;
}

function getStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    // Blocked storage can throw from the property getter itself. Caching is optional, so a
    // reader without storage just asks GitHub again.
    return null;
  }
}

/**
 * The cached count for a repo, or `null` when there is none, it is older than `ttlMs`, it was
 * stored in the future (clock skew), or it can't be read.
 *
 * @throws {LibraryError} `invalid_option` with field `repo` when it isn't an `owner/name` repo.
 */
export function readCachedCount(repo: string, now: number, ttlMs: number): number | null {
  const key = storageKey(repo);
  const storage = getStorage();
  if (!storage) return null;
  let stored: unknown;
  try {
    stored = JSON.parse(storage.getItem(key) ?? "null");
  } catch {
    // A blocked read or an entry that isn't JSON is the same as no entry.
    return null;
  }
  if (typeof stored !== "object" || stored === null || Array.isArray(stored)) return null;
  const { count, at } = stored as { count?: unknown; at?: unknown };
  if (typeof count !== "number" || !Number.isInteger(count) || count < 0) return null;
  if (typeof at !== "number" || !Number.isFinite(at)) return null;
  const age = now - at;
  return age >= 0 && age < ttlMs ? count : null;
}

/**
 * Stores a repo's count with the time it was read. Storage failures are ignored.
 *
 * @throws {LibraryError} `invalid_option` with field `repo` when it isn't an `owner/name` repo.
 */
export function writeCachedCount(repo: string, count: number, now: number): void {
  const key = storageKey(repo);
  try {
    getStorage()?.setItem(key, JSON.stringify({ count, at: now }));
  } catch {
    // A full or blocked store only costs a refetch on the next page.
  }
}
