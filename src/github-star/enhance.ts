/**
 * Refreshes server-rendered star buttons in the browser, so a count stays current between
 * deploys. A fresh cached count applies at once; otherwise one request per repo goes out when the
 * browser is idle, and its answer is cached and written into every button for that repo.
 */
import { LibraryError } from "../internal/errors.ts";
import { unknownOption } from "../internal/options.ts";
import { readCachedCount, writeCachedCount } from "./cache.ts";
import { fetchStarCount } from "./fetch.ts";
import { STAR_BUTTON_PART, STAR_COUNT_PART, STAR_VALUE_PART } from "./markup.ts";
import {
  checkThreshold,
  DEFAULT_STAR_LOCALE,
  DEFAULT_STAR_THRESHOLD,
  formatStarCount,
  repoKey,
  starButtonState,
} from "./state.ts";

/** Options for {@link enhanceStarButtons}. */
export interface EnhanceStarButtonsOptions {
  /** How long a fetched count is reused, in milliseconds. Default six hours. */
  readonly ttlMs?: number | undefined;
  /** The fetch to use. Default `globalThis.fetch`. */
  readonly fetch?: typeof globalThis.fetch | undefined;
}

const DEFAULT_TTL_MS = 6 * 60 * 60 * 1000;
const BUTTON_SELECTOR = `[data-part="${STAR_BUTTON_PART}"][data-repo]`;
// Idle callbacks can wait indefinitely on a busy page; the count is worth showing within seconds.
const IDLE_TIMEOUT_MS = 2000;

/** One rendered button and the display rules it was rendered with. */
interface StarButtonElement {
  readonly element: HTMLElement;
  readonly threshold: number;
  readonly locale: string;
}

/** Every button for one repo, which share one request and one cache entry. */
interface RepoButtons {
  readonly repo: string;
  readonly buttons: StarButtonElement[];
}

/**
 * Keeps the star counts of every `GitHubStarButton` under `root` current. Buttons for the same
 * repo share one request; a count fetched within `ttlMs` (on any page of the site) is reused
 * without asking GitHub. With the browser's data saver on, only cached counts apply. A failed
 * request leaves the server-rendered markup untouched, and buttons with a missing or invalid
 * `data-repo` are skipped.
 *
 * @returns A cleanup that cancels a pending request; the DOM keeps whatever was already applied.
 * @throws {LibraryError} `invalid_option` naming `ttlMs` (negative or not finite), `options` or an
 * unknown option key.
 */
export function enhanceStarButtons(
  root: ParentNode,
  options: EnhanceStarButtonsOptions = {},
): () => void {
  const unknown = unknownOption(options, ["ttlMs", "fetch"]);
  if (unknown) throw new LibraryError("invalid_option", { field: unknown });
  const ttlMs = checkTtl(options.ttlMs ?? DEFAULT_TTL_MS);

  const now = Date.now();
  const stale: RepoButtons[] = [];
  for (const group of groupByRepo(root)) {
    const cached = readCachedCount(group.repo, now, ttlMs);
    if (cached === null) stale.push(group);
    else applyCount(group, cached);
  }
  if (stale.length === 0 || prefersSavingData()) return () => {};

  const controller = new AbortController();
  const cancelIdle = whenIdle(() => {
    for (const group of stale) void refresh(group, controller.signal, options.fetch);
  });
  return () => {
    cancelIdle();
    controller.abort();
  };
}

function checkTtl(ttlMs: unknown): number {
  if (typeof ttlMs !== "number" || !Number.isFinite(ttlMs) || ttlMs < 0) {
    throw new LibraryError("invalid_option", { field: "ttlMs" });
  }
  return ttlMs;
}

function groupByRepo(root: ParentNode): RepoButtons[] {
  const groups = new Map<string, RepoButtons>();
  for (const element of root.querySelectorAll<HTMLElement>(BUTTON_SELECTOR)) {
    const repo = element.dataset.repo ?? "";
    let key: string;
    try {
      key = repoKey(repo);
    } catch {
      // Markup this module didn't render, or a typo: skipping it leaves that button static.
      continue;
    }
    const group = groups.get(key) ?? { repo, buttons: [] };
    group.buttons.push({
      element,
      threshold: thresholdOf(element),
      locale: localeOf(element),
    });
    groups.set(key, group);
  }
  return [...groups.values()];
}

function thresholdOf(element: HTMLElement): number {
  const raw = element.dataset.threshold;
  if (raw === undefined || raw.trim() === "") return DEFAULT_STAR_THRESHOLD;
  try {
    return checkThreshold(Number(raw));
  } catch {
    // A bad threshold in the markup falls back rather than leaving the count stale.
    return DEFAULT_STAR_THRESHOLD;
  }
}

function localeOf(element: HTMLElement): string {
  const locale = element.dataset.locale;
  if (!locale) return DEFAULT_STAR_LOCALE;
  try {
    formatStarCount(0, locale);
    return locale;
  } catch {
    // An unknown locale in the markup falls back rather than leaving the count stale.
    return DEFAULT_STAR_LOCALE;
  }
}

function prefersSavingData(): boolean {
  const connection = (globalThis.navigator as { connection?: { saveData?: boolean } } | undefined)
    ?.connection;
  return connection?.saveData === true;
}

function whenIdle(run: () => void): () => void {
  if (typeof globalThis.requestIdleCallback === "function") {
    const id = globalThis.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
    return () => globalThis.cancelIdleCallback(id);
  }
  const id = setTimeout(run, 0);
  return () => clearTimeout(id);
}

async function refresh(
  group: RepoButtons,
  signal: AbortSignal,
  fetch: typeof globalThis.fetch | undefined,
): Promise<void> {
  const count = await fetchStarCount(group.repo, fetch ? { fetch, signal } : { signal });
  if (count === null || signal.aborted) return;
  writeCachedCount(group.repo, count, Date.now());
  applyCount(group, count);
}

function applyCount(group: RepoButtons, count: number): void {
  for (const { element, threshold, locale } of group.buttons) {
    const view = starButtonState({ stars: count, threshold, locale });
    element.dataset.state = view.state;
    const countPart = element.querySelector<HTMLElement>(`[data-part="${STAR_COUNT_PART}"]`);
    if (countPart) countPart.hidden = view.state === "uncounted";
    const valuePart = element.querySelector(`[data-part="${STAR_VALUE_PART}"]`);
    if (valuePart) valuePart.textContent = view.value ?? "";
  }
}
