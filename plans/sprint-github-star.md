# Plan: github-star

Skill: sprint. Profile: sprint. On resume, re-read shared/lane-dag.md before anything else.
plan_graph: /Users/riley/.claude/plugins/cache/claude-essentials/ce/6.0.11/shared/scripts/plan_graph.py
Started: 1796140836 (2026-12-01). Timebox: none. Landing branch: sprint/github-star (steamfield-ui, worktree at `~/Projects/steamfield-ui/.claude/worktrees/github-star`).
Gate: `bun run check && bun run test:a11y` (check takes 18s; lanes may run it). Filtered tests: `bunx vitest run <file>`. Typecheck: `bun run typecheck`.
Runner: plain commands.
Worktree setup: `bun install --frozen-lockfile`.

On execution this file is copied to `plans/sprint-github-star.md` in the landing worktree and that path is used from then on.

## Context

Riley wants more GitHub stars on the Steamfield repos. None of the nine sites that use `@steamfield/ui` has a star button today: most have a plain "GitHub" text link (statglass has an octocat link), and nothing fetches counts. All consuming sites are static Astro with `@astrojs/react` (opendata/frontend is React Router SSR), so a React component rendered server-side ships zero JS, and an opt-in DOM enhancer can refresh the count in the browser. No site's `_headers` restricts `connect-src`.

## Spec

A `github-star` subpath in `@steamfield/ui`: a link to a GitHub repo showing the GitHub mark, a "Star" label and the star count, in two compact shapes for navs, footers and content bodies. Sites render it at build time with a count they fetched, and can call one enhancer to keep the count fresh between deploys. After 0.7.0 is published, every site gets it in nav and footer, and steamfield.io gets one per product block.

In scope (from the grill):
- Count comes from a `stars` prop; core exports `fetchStarCount(repo, {token?, fetch?, signal?})` resolving `number | null`, never throwing on runtime failures.
- Browser refresh: `enhanceStarButtons(root, options)` fetches on idle, caches per repo in localStorage (6h TTL), updates the number in place; failure keeps the server value.
- Threshold default 100, configurable. Below it (or with no count) the button shows icon + "Star", no number.
- Variants: `compact` (nav: mark + count, or mark + "Star" when uncounted) and `split` (GitHub's "Star | 1.2k" shape for footer and content), with an optional `note` for one line of content-body copy.
- Library first, then pause for Riley to publish 0.7.0, then roll out to all sites on `feat/github-star` branches.
- Org-linked sites: steamfield.io gets a split button per product block with a public repo (OpenChart, StatGlass, Stacks, rr, foreman), nav keeps the org link. opendata/blog and opendata/frontend star `tryopendata/openchart` in the footer.

Out of scope: a Vue binding, a shared count Worker, scheduled rebuilds, star history/charts, any popup or nag prompt, animated count-up.

Assumptions (override any):
- Link goes to the repo root (`https://github.com/<owner>/<name>`), where GitHub's own Star button is; GitHub has no deep link that stars. `href` is overridable.
- No `target` by default; sites pass `target`/`rel` through rest props if they want a new tab.
- Count format: `Intl.NumberFormat(locale, {notation: "compact", maximumFractionDigits: 1})`, default locale `"en-US"` (1234 -> "1.2K", 999 -> "999"). `tabular-nums`.
- Accessible name is the visible text plus a visually hidden unit: "Star 1.2K stars"; the label stays in the DOM (visually hidden) in compact counted state.
- Default icon is the MIT-licensed Octicons `mark-github` path inline in the React component, replaceable through `icon`. This is the one brand glyph in the library; it is the subject of the component, not product copy.
- Enhancer skips fetching when `navigator.connection.saveData` is true, dedupes one fetch per repo across buttons, and aborts in-flight fetches on cleanup.
- Click tracking relies on each site's existing PostHog autocapture; no new event in the catalog.
- Each site's `/privacy` text gains a line that the page asks api.github.com for public star counts (steamfield's `/privacy` covers the six Steamfield sites; check opendata's separately).
- steamfield keeps its no-network build rule: counts live in a checked-in `src/data/stars.json` refreshed by a hand-run `scripts/data/stars.mjs`. Other sites call `fetchStarCount` in Astro frontmatter with optional `GITHUB_TOKEN`, rendering uncounted on null.

Error model: invalid arguments throw `LibraryError("invalid_option", {field})` (`fetchStarCount` rejects with it instead) with field `repo` (not two `[A-Za-z0-9._-]+` segments, or a `.`/`..` segment), `token` (empty or containing CR/LF), `locale` (rejected by Intl), `stars` (negative, non-integer or non-finite; `null`/`undefined` mean unknown), `threshold` (negative or non-finite), `variant` (not `compact`/`split`), `ttlMs` (negative or non-finite), or an unknown options key (field is the key's name, from `unknownOption`). Cache keys and dedupe use the lowercased repo (`repoKey`). `fetchStarCount` resolves `null` for network errors, non-2xx, aborted, or a body without a non-negative integer `stargazers_count`. The enhancer never throws for runtime conditions: elements with a missing or invalid `data-repo` are skipped, storage errors are ignored, a failed fetch leaves the DOM as rendered.

## Contracts (scaffold commit)

Markup contract (public API like exports), rendered by React and read by the enhancer:

```html
<a data-part="github-star" data-variant="compact|split" data-state="counted|uncounted"
   data-repo="owner/name" data-threshold="100" data-locale="en-US" href="https://github.com/owner/name">
  <span data-part="github-star-icon" aria-hidden="true"><svg .../></span>
  <span data-part="github-star-label">Star</span>
  <span data-part="github-star-count" hidden?>
    <span data-part="github-star-value">1.2K</span><span data-part="github-star-unit"> stars</span>
  </span>
</a>
<!-- with note: wrapped in <span data-part="github-star-group"> ... <span data-part="github-star-note">…</span></span> -->
```

Layout:

    src/github-star/
      index.ts         exports only; wiring
      state.ts         starButtonState({stars, threshold, locale}) -> {state, value}; formatStarCount; repoUrl; parseRepo; option validation. Pure
      fetch.ts         fetchStarCount: one GET to api.github.com/repos/<repo>, resolves number | null
      cache.ts         readCachedCount / writeCachedCount: localStorage under `sf-github-star:v1:<repo>` with TTL; storage-failure tolerant
      enhance.ts       enhanceStarButtons(root, {ttlMs?, fetch?, token?}) -> cleanup; finds buttons, schedules on idle, applies state.ts rules to the DOM
      styles.css       @layer sf, :where(), --sf-github-star-* tokens falling back to --sf-*
    src/react/github-star/
      index.ts         exports GitHubStarButton and re-exports core types
      github-star-button.tsx   adapts state.ts to the markup contract; no rules of its own
      mark.tsx         default Octicons mark-github SVG

Types (in `state.ts`): `StarButtonVariant = "compact" | "split"`, `StarButtonState = "counted" | "uncounted"`, `StarButtonView {state; value: string | null}`. Options types `FetchStarCountOptions`, `EnhanceStarButtonsOptions`. React: `GitHubStarButtonProps extends Omit<AnchorHTMLAttributes, "children">` with `repo`, `stars?`, `threshold? = 100`, `variant? = "compact"`, `labels?: {star?: string; unit?: string}` (defaults "Star", "stars"), `note?: ReactNode`, `icon?: ReactNode`, `href?`, `locale?`.

Scaffold implements `state.ts` fully (S: small pure rules every lane needs), stubs `fetch.ts`, `cache.ts`, the React component (stubs return inert values: the repo's Biome plugin rejects non-LibraryError throws), and does all registration once: `package.json` exports (`./github-star`, `./github-star/styles.css`, `./react/github-star`), `tests/public-api.test.ts` pins, `ALLOWED` (`"github-star": []`, `"react/github-star": ["github-star"]`), `.size-limit.json` budgets, tree-shake fixture + case, consumer and no-peers fixtures, playground route + `main.tsx` entry with an empty page, AGENTS.md architecture map line, changeset. `enhance.ts`, its export, pins, consumer lines and a `stubIdleCallback` helper come in phase 2's scaffold, so no uncovered stub trips the coverage threshold. Phase 2 tests are not committed until then.

## Phases

### Phase 1: static star button (MVP)

Scaffold: c3f73ba6b916f7413ac1488991e8e38abbd5d034
Tag: github-star-phase-1
Demo: `bun run playground`, open the github-star page: compact and split buttons at 0, 99, 100, 1234 and 48,900 stars, with and without a note, in light and dark.
Test cases:
- state: 99 at threshold 100 -> uncounted, value null; 100 -> counted "100"; 1234 -> "1.2K"; 48900 -> "48.9K"; 1_250_000 -> "1.3M"; null/undefined -> uncounted; threshold 0 and stars 0 -> counted "0"; locale "de-DE" 1234 -> "1234" style per Intl.
- invalid: repo "owner", "owner/name/extra", "", "a b/c" -> invalid_option repo; stars -1, 1.5, NaN, Infinity -> stars; threshold -1, NaN -> threshold; variant "big" -> variant; unknown option key -> its name.
- React: renders the markup contract exactly (data-part, data-state, data-repo, data-threshold, href from repo); uncounted hides the count part with `hidden`; accessible name "Star 1.2K stars" counted and "Star" uncounted; custom labels and icon replace defaults; `href` override wins; rest props (target, rel, className, onClick) reach the anchor; note wraps in group; `renderToStaticMarkup` output is stable for SSR; re-render with new `stars` updates state and value.
- fetch: 200 with `{stargazers_count: 1234}` -> 1234; sends `Accept: application/vnd.github+json` and `Authorization: Bearer <token>` only when a token is given; 403, 404, 500, network reject, bad JSON, missing or negative count -> null; aborted signal -> null; invalid repo throws.
- cache: write then read within TTL returns count; past TTL returns null; malformed stored JSON -> null; localStorage throwing on get/set -> null and no throw; missing localStorage -> null.
- a11y: playground page passes axe in light, dark and reduced motion.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | src/react/github-star/github-star-button.tsx, src/react/github-star/mark.tsx, src/react/github-star/github-star-regressions.test.tsx | contracts, src/github-star/state.ts, src/react/copy/copy-command.tsx | src/react/github-star/github-star-button.test.tsx | sonnet | merged | sprint/github-star-1a | component tests pass, typecheck clean |
| b | M | src/github-star/styles.css, playground/pages/github-star.tsx, README.md | contracts, src/copy/styles.css, src/consent/styles.css | tests/stylesheets.test.ts, tests/browser/a11y.spec.ts | opus | merged | sprint/github-star-1b | stylesheet contract and a11y pass; playground page reviewed against ce:design |
| c | S | src/github-star/fetch.ts, src/github-star/cache.ts, src/github-star/fetch-regressions.test.ts | contracts, src/copy/copy-text.ts | src/github-star/fetch.test.ts, src/github-star/cache.test.ts | sonnet | merged | sprint/github-star-1c | fetch and cache tests pass |

#### Lane a brief
- Goal: `GitHubStarButton` renders the markup contract from `starButtonState`, server-side safe.
- Interface: props as in Contracts; calls `starButtonState`, `repoUrl`, `parseRepo` from `src/github-star/state.ts`; exported by the scaffold's `src/react/github-star/index.ts`.
- Behavior: the test-case list's React lines. `data-threshold` and `data-locale` always written so the enhancer can recompute. Label span always present; CSS decides its visibility.
- Entry points: initial render, re-render with changed `stars`/`threshold`/`variant`/`labels`, SSR via `renderToStaticMarkup`.
- Invalid inputs: invalid props throw the `LibraryError` from state.ts during render (same as other components); no try/catch.
- Mutations: count shown below threshold; `hidden` missing on uncounted; rest props dropped; re-render keeps the old value.
- Decisions already made: no client state or effects, no fetching in the component. `icon` undefined renders `GitHubMark` in the icon part; `null`/`false` omits the icon part. A `{" "}` text node sits between label and count so the accessible name reads "Star 1.2K stars". `GitHubMark` is `<svg viewBox="0 0 16 16" width="1em" height="1em" fill="currentColor" aria-hidden="true" focusable="false"><path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"/></svg>`.
- Out of scope: CSS, enhancer, tooltips, star glyph next to the count.
- Done when: `bunx vitest run src/react/github-star` and `bun run typecheck` pass.

#### Lane b brief
- Goal: styles for both variants and the playground page that demos them.
- Interface: the data-part/data-state/data-variant contract; tokens `--sf-github-star-fg`, `-bg`, `-border`, `-hover-bg`, `-count-bg`, `-radius`, `-gap`, `-font-size`, each falling back to `--sf-fg`, `--sf-bg`, `--sf-border`, `--sf-muted`, `--sf-radius`, documented in a header comment.
- Behavior: compact uncounted shows mark + label; compact counted visually hides the label (clip pattern, still read) and shows mark + value; split shows mark + label, then a divided count segment when counted. Unit is always visually hidden. `inline-flex`, `white-space: nowrap`, `tabular-nums`, one line at 320px. Height fits a nav row (about 28px at 13px text). Hover and focus-visible states; focus ring from `--sf-focus` fallback `Highlight`. Transitions only under `prefers-reduced-motion: no-preference`, 150ms. Borders over shadows. `[hidden]` respected.
- Playground page: grid of the demo cases, dark and light, a nav-bar mock and a footer mock to judge fit, plus a content-body example with a note.
- README: `## github-star` and `## react/github-star` sections (props, markup contract, tokens, threshold rationale, placement guidance: nav top-right compact, footer split, content body split + note after a success moment such as an install command), plus rows in the peers and stylesheet tables.
- Out of scope: enhancer docs beyond a stub heading (phase 2 fills it).
- Done when: `bunx vitest run tests/stylesheets.test.ts` and `bun run lint` pass. The page renders stubs until lane a lands; the screenshot and axe run happen at phase landing.

#### Lane c brief
- Goal: `fetchStarCount` and the localStorage cache.
- Interface: `async fetchStarCount(repo: string, options?: FetchStarCountOptions): Promise<number | null>` with `{token?, fetch?, signal?}`, GET `https://api.github.com/repos/<repo>` with `Accept: application/vnd.github+json` and `Authorization: Bearer <token>` when given; `readCachedCount(repo, now, ttlMs): number | null`, `writeCachedCount(repo, count, now): void` (internal to the subpath, not exported from index), key `sf-github-star:v1:${repoKey(repo)}`. Use `parseRepo`, `repoKey`, `checkStars`-style validation from state.ts; `unknownOption` from src/internal/options.ts.
- Behavior: the fetch and cache test-case lines. `fetch` option defaults to `globalThis.fetch`; when neither exists resolve null. An already aborted signal resolves null without calling fetch. Only a non-negative safe integer `stargazers_count` counts. Stored value `{count, at}`; valid when `0 <= now - at < ttlMs` and count is a non-negative integer. Reading `globalThis.localStorage` itself may throw (blocked storage): treat as absent.
- Invalid inputs: invalid repo, a token that is empty or contains CR/LF, and an unknown option key reject with invalid_option (field `repo`, `token`, or the key).
- Mutations: token header sent with no token; 404 resolving 0; TTL compared with the wrong sign; storage exception escaping.
- Out of scope: retries, ETag/conditional requests, sessionStorage.
- Done when: `bunx vitest run src/github-star/fetch.test.ts src/github-star/cache.test.ts` and typecheck pass.

### Phase 2: live count refresh

Tag: github-star-phase-2
Demo: playground page gets an "enhanced" section wired to `enhanceStarButtons` against a stubbed fetch toggle (live GitHub optional), showing the count change in place and the cached second load.
Depends on: phase 1

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | src/github-star/enhance.ts, src/github-star/enhance-regressions.test.ts | contracts, src/copy/enhance.ts | src/github-star/enhance.test.ts | opus | merged | | enhance tests pass |

Phase 2's playground section and README section are inline work while lane a runs. Its test cases and brief are written during phase 1; they cover: idle scheduling with fallback, one fetch per repo across duplicate buttons, cache hit skips fetch, count crossing the threshold both ways toggles `hidden`/`data-state`, failure leaves DOM untouched, saveData skips, cleanup aborts and cancels the idle callback, invalid `data-repo` skipped, `ttlMs` validation.

### Phase 3: release and site rollout

Gate before start: Riley publishes 0.7.0 (`bunx changeset version`, commit, `npm publish --provenance`); I hand over the exact commands after phase 2 tags. The sprint pauses here.
Depends on: phase 2

Each lane works in its own repo on `feat/github-star` from that repo's main, in a worktree, bumps `@steamfield/ui` to `~0.7.0`, imports `@steamfield/ui/github-star/styles.css`, maps `--sf-github-star-*` in the site's theme file where defaults don't fit, renders compact in the nav (replacing the "GitHub" text link) and split in the footer, calls `enhanceStarButtons(document)` from a module script, adds the privacy line, and passes that repo's own check and build. `plan_graph check-lane` doesn't cover other repos; these are checked by hand against the brief and a screenshot of nav and footer per site.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | ~/Projects/steamfield (product blocks, BaseLayout, scripts/data/stars.mjs, src/data/stars.json, privacy, analytics docs) | | | opus | pending | | per-product split buttons; make lint check test build pass |
| b | M | ~/Projects/claude-codex/site, ~/Projects/rr/site | | | sonnet | pending | | both sites build; nav and footer screenshots |
| c | M | ~/Projects/openchart/site, ~/Projects/decks/site | | | sonnet | pending | | both sites build; screenshots |
| d | M | ~/Projects/statglass/docs-site, ~/Projects/stacks-api/apps/web | | | sonnet | pending | | both sites build; screenshots |
| e | M | ~/Projects/opendata/blog, ~/Projects/opendata/frontend | | | sonnet | pending | | footer stars tryopendata/openchart; builds pass |

Site branches are not pushed or merged; Riley decides per repo.

## Verification

Per library phase: `bun run check` and `bun run test:a11y` green in the landing worktree, playground demo walked in the browser pane on a free port, screenshot sent. Final: a ce:code-reviewer pass over `main..sprint/github-star`, fixes landed, gate green, `final` tag. Per site: the repo's own gate plus a screenshot of nav and footer, and for steamfield each product block.

## Log

- Plan critique (sonnet): applied all five. Repo validation now rejects `.`/`..` segments, backslashes and spaces, with lowercased `repoKey` for cache and dedupe; fetch and cache cases added for null/array bodies, string/float/huge counts, CR/LF tokens, bad stored counts and future timestamps; unknown-key field is the key's name; de-DE pinned to "1234"/"48.900"; enhance stub moved to phase 2's scaffold for the coverage gate; lane b no longer waits on lane a for its screenshot. Lane c stays in phase 1 although it adds nothing to the demo: it is file-disjoint and phase 2 needs it.
- Lane 1a merged: accepted choices (note of undefined/null/false renders no group; icon false treated like null).
- Lane 1c merged: accepted choices (unknown key checked before repo and token; non-string token is field `token`; cache helpers throw invalid_option on a bad repo). Its report found my cache test's `Storage.prototype` spy never reached happy-dom's localStorage; fixed the test on the landing branch.
- Lane 1b merged after an inline check instead of a separate lane review (CSS, playground and docs only; the gate, axe and the final review cover it). Accepted: `--sf-github-star-bg` defaults to transparent rather than `--sf-bg`.
- Builder agents isolate into the session's repo (steamfield), not steamfield-ui, so lanes run as general-purpose agents in worktrees created under steamfield-ui/.claude/worktrees/gs-<lane>.
- Phase 2 ran inline (one unit of work). Mutations checked: abort ignored, no dedupe, saveData ignored, hidden not toggled, and refetch despite a fresh cache (survived at first; tightened the cache test to flush the idle queue). Core size budget set to 1.75 kB (measured 1.64 kB with the enhancer).
- Final review (ce:code-reviewer, one round): five findings, all fixed. (1) the cleanup-before-idle test couldn't fail; it now asserts the idle queue empties, plus a test for the fallback timeout. (2) the markup contract had no shared names; `src/github-star/markup.ts` holds the part names and `markup-contract.test.tsx` runs the enhancer over React's server markup. (3) `formatStarCount` didn't validate its count; it now throws `stars`. (4) `thresholdOf` duplicated the threshold rule; it uses `checkThreshold`. (5) exported constants and React props gained doc blocks. Gate and a11y green; tagged `github-star-final`.
