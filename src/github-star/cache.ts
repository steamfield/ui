/**
 * Keeps fetched star counts in localStorage for a while, so a reader moving between pages asks
 * GitHub once per repo per TTL. Storage that is missing, full or blocked is treated as empty.
 */

/**
 * The cached count for a repo, or `null` when there is none, it is older than `ttlMs`, it was
 * stored in the future (clock skew), or it can't be read.
 */
export function readCachedCount(_repo: string, _now: number, _ttlMs: number): number | null {
  return null;
}

/** Stores a repo's count with the time it was read. Storage failures are ignored. */
export function writeCachedCount(_repo: string, _count: number, _now: number): void {
  // Stub: lane 1c implements it.
}
