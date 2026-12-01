# @steamfield/ui

Generic landing and docs components shared across several sites: one agent/terminal demo (a scripted chat or shell session), a playback gate that plays only while the demo is on screen, copy buttons, tabs, install tabs, scroll-reveal motion, Markdown and docs helpers, an analytics consent store and banner, and a gate that holds analytics events until the visitor interacts.

The design rules:

- Content is data. A demo is a `DemoScript` object, install options are an array, docs are entries you pass in. Nothing is fetched or hard-coded to a product.
- The CSS is headless-ish. Stylesheets read `--sf-*` custom properties with fallbacks, select on `data-part` attributes, and sit inside `@layer sf` with `:where()` selectors, so any consumer class or utility wins.
- Cores are framework-free. React bindings live under `react/*`; the agent demo also has a Vue binding at `vue/agent-demo`.
- Every component has a deterministic final state. The server render, the first client render, reduced motion and a page without JavaScript all show the finished content.
- Motion is optional everywhere: `prefers-reduced-motion` and `[data-sf-motion="reduce"]` turn it off, and content never depends on it to be readable.

## Install

```sh
bun add @steamfield/ui
# or
npm i @steamfield/ui
```

ESM only: load it with `import`, or with `require()` on a Node version that loads ES modules synchronously. Types are included.

### Optional peers

Nothing is installed for you. Add the peers for the subpaths you use.

| Subpath | Needs |
| --- | --- |
| `script`, `sequencer`, `playback`, `copy`, `tabs`, `reveal`, `docs`, `consent`, `github-star`, `human-gate` | nothing |
| `react/*` | `react` `^19.2` (and `react-dom` to render; `@types/react` `^19.2` for TypeScript) |
| `markdown` | `satteri` `^0.10.5`, `github-slugger` `^2.0.0`; `shiki` `^4.5.0` for its types |
| `vue/*` | `vue` `^3.5` |

All peers are marked optional, so a package manager does not warn for the ones you skip.

### CSS is opt-in

JavaScript never imports CSS. Import the stylesheet for each subpath you use, once, from your own entry or layout:

```ts
import "@steamfield/ui/agent-demo/styles.css";
import "@steamfield/ui/window/styles.css";
import "@steamfield/ui/copy/styles.css";
import "@steamfield/ui/tabs/styles.css";
import "@steamfield/ui/react/install-tabs/styles.css";
import "@steamfield/ui/reveal/styles.css";
import "@steamfield/ui/markdown/styles.css";
import "@steamfield/ui/consent/styles.css";
import "@steamfield/ui/github-star/styles.css";
```

| Stylesheet | For |
| --- | --- |
| `agent-demo/styles.css` | `react/agent-demo`, `vue/agent-demo` |
| `window/styles.css` | `react/window`, and `AgentDemo` with `chrome` |
| `copy/styles.css` | `copy`, `react/copy`, and the copy button in `react/install-tabs` |
| `tabs/styles.css` | `tabs`, `react/tabs`, `react/install-tabs` (includes the no-JS fallback) |
| `react/install-tabs/styles.css` | `react/install-tabs` |
| `reveal/styles.css` | `reveal` |
| `markdown/styles.css` | `markdown` |
| `consent/styles.css` | `consent`, `react/consent` |
| `github-star/styles.css` | `react/github-star`, and your own markup that follows its data-part contract |

The package has `"sideEffects": ["**/*.css"]`, so unused JavaScript tree-shakes and stylesheets are kept.

### Layer ordering with Tailwind v4

Every rule is inside `@layer sf`. Declare the order once, as the first statement of your stylesheet, with `sf` after `base` and before `components` and `utilities`:

```css
@layer theme, base, sf, components, utilities;
@import "tailwindcss";
```

Later layers win. `sf` after `base` keeps Tailwind's preflight (`* { margin: 0; border: 0 solid }` in `@layer base`) from stripping the library's borders and spacing, since the library's selectors are zero-specificity and would otherwise lose to the reset. `sf` before `components` and `utilities` lets your classes win: a utility such as `h-96` on the demo overrides `--sf-demo-height` defaults, and a class on a tab panel overrides its `display`. Without the statement, the browser orders layers by first appearance, which may put `sf` above your utilities or below the reset.

## Theming

Stylesheets read a shared set of base tokens. Each has a fallback, so unset tokens degrade to `currentColor`, `inherit` or system colors.

| Token | Used for |
| --- | --- |
| `--sf-bg` | Demo and window background |
| `--sf-surface` | Raised surfaces: tool cards, window bar, install tabs, user bubble in the terminal layout |
| `--sf-fg` | Primary text |
| `--sf-muted` | Secondary text, glyphs, inactive tabs |
| `--sf-faint` | Window dots |
| `--sf-accent` | Active tab underline, prompts, caret, focus ring, submit button |
| `--sf-border` | Borders and dividers |
| `--sf-radius` | Corner radius (inner elements use fractions of it) |
| `--sf-font` | Monospace font for terminal, code and commands |
| `--sf-font-size` | Agent demo font size |
| `--sf-ok`, `--sf-fail`, `--sf-warn` | Status colors: done, error, running; line tones |
| `--sf-focus` | Focus outline on scrollable tables (`markdown/styles.css`) |
| `--sf-demo-height` | Height of the agent demo transcript |

There is no built-in dark mode. Map your own light and dark tokens onto `--sf-*` in your theme file:

```css
:root {
  --sf-bg: var(--color-page);
  --sf-surface: var(--color-card);
  --sf-fg: var(--color-text);
  --sf-muted: var(--color-text-muted);
  --sf-accent: var(--color-brand);
  --sf-border: var(--color-line);
  --sf-ok: var(--color-success);
  --sf-fail: var(--color-danger);
  --sf-warn: var(--color-warning);
  --sf-radius: 0.75rem;
}

/* your site's tokens change under .dark, so --sf-* follow without extra rules */
```

If your site's tokens are redefined for dark mode, the `--sf-*` aliases follow automatically, because `var()` is resolved at the element.

Each stylesheet's own component tokens are listed in its section below.

### Reduced motion

Animation is off under `@media (prefers-reduced-motion: reduce)`. A `[data-sf-motion="reduce"]` attribute on any ancestor (usually `<html>`, driven by a site motion toggle) turns off the CSS animation in `agent-demo/styles.css` and `reveal/styles.css` the same way.

The playback gate's default `motion: "auto"` follows both signals live: the media query, and the attribute on any ancestor of the gated element (watched with a `MutationObserver`). So typing and streaming, which come from the JavaScript clock, stop with the CSS. To follow a site toggle that isn't an attribute, pass a `motion` source to `usePlayback`, `useAgentDemo` or `AgentDemo`:

```ts
const motion = { get: () => !siteStore.reduced, subscribe: siteStore.subscribe }; // keep it stable
<AgentDemo script={script} motion={motion} />
```

## agent-demo

The core of the package. A script of steps (user messages, agent text, shell commands, output, tool calls) plays back in a chat or terminal layout.

```tsx
import "@steamfield/ui/agent-demo/styles.css";
import { AgentDemo, StaticTranscript } from "@steamfield/ui/react/agent-demo";
import { presets } from "@steamfield/ui/sequencer";
import type { DemoScript } from "@steamfield/ui/script";

const script: DemoScript = {
  id: "install",
  steps: [
    { kind: "user", text: "Set up the project" },
    { kind: "thinking" },
    { kind: "agent-text", lead: "Done.", text: "Dependencies are installed." },
    {
      kind: "tool-call",
      name: "run_command",
      args: "bun install",
      meta: "1.2s",
      output: ["12 packages installed", { text: "0 vulnerabilities", tone: "ok" }],
    },
  ],
};

<AgentDemo script={script} layout="terminal" timing={presets.terminal} />;
```

The styles, scripts and sequencer are split across subpaths, described in the sections that follow: `script` (types and validation), `sequencer` (timing and views), `playback` (the gate), then `react/agent-demo`.

### `@steamfield/ui/react/agent-demo`

```ts
import {
  AgentDemo,
  StaticTranscript,
  useAgentDemo,
} from "@steamfield/ui/react/agent-demo";
```

Also exported as types: `AgentDemoProps`, `AgentDemoControlsProp`, `AnnounceMode`, `AgentDemoLabels`, `AgentDemoGlyphs`, `ToolInfo`, `ToolRegistry`, `AgentDemoLayout`, `AgentDemoTranscript`, `ToolCallContext`, `ToolRenderer`, `StaticTranscriptProps`, `AgentDemoControls`, `UseAgentDemoOptions`, `UseAgentDemoResult`.

#### `useAgentDemo(script, options?)`

The headless hook: compiles the script, gates playback and returns the view to render. A StrictMode or `<Activity>` remount resumes where it was, with no `onStepStart` or `onComplete` fired again; a real unmount and remount starts over. Options (also accepted by `AgentDemo`):

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `scriptKey` | `string` | none | The script's identity. When it changes the script recompiles and playback restarts. Without it, script and timing are compared by content whenever one is a new object, so an inline script never restarts playback. Pass a key when a timing callback's captured variables change (functions compare by source text) or the script can't be serialized (a cycle or `BigInt` compares by identity, so an inline one restarts every render) |
| `timing` | `Partial<Timing>` | the `chat` preset | Fields to change from the `chat` preset, such as `presets.terminal` |
| `seed` | `string` | the script's `id`, then `""` | Seeds the timing jitter |
| `composer` | `boolean` | `false` in the hook; `AgentDemo` uses `true` for `layout="chat"` | Whether user steps type into the composer instead of the transcript (a step's own `composer` overrides it) |
| `tools` | `ToolRegistry` | none | Only `hidden` is read: a hidden tool's calls take no time, so leaving them out leaves no silent gap. `AgentDemo` passes its `tools` prop. A change to the hidden set recompiles and restarts playback |
| `finalPolicy` | `"all" \| "last" \| (steps) => number[] \| { pick, order? }` | `"all"` | What the server, the pre-hydration render and reduced motion show. A function's picks show in script order; `{ pick, order: "listed" }` shows them in the order `pick` returns them (such as an answer above the chart it explains). A function compares by its source text, like `timing`, so an inline one doesn't count as new every render; a function whose captured variables change is not seen as new (pass a different function, or hoist it). Bound and native functions compare by identity |
| `beforeStart` | `"final" \| "start"` | `"final"` | What shows before playback starts: on the server, before hydration, and with `autoStart: false` until `play()`. `"start"` is the view at 0ms (with the `chat` preset's start delay, an empty transcript), so a demo that should appear to begin from nothing doesn't flash its final transcript first. Reduced motion still shows the `finalPolicy` view. This opts out of the no-JS final state: without JavaScript, and for crawlers, the transcript is empty, so give them `StaticTranscript` in a `<noscript>` or `transcriptText(script)` |
| `position` | `{ ms } \| { click }` | none | Pin the view to a position, such as `{ click }` from a Slidev deck. No clock runs and no controls show |
| `autoStart` | `boolean` | `true` | Start when in view. When false the final transcript (or with `beforeStart: "start"`, the start) shows until `play()` |
| `threshold` | `number` | `0.15` | In-view threshold |
| `rootMargin` | `string` | `"0px"` | In-view root margin |
| `leaveGraceMs` | `number` | `0` | How long the demo may be out of view before it pauses. `Infinity` (or anything past 2^31 - 1 ms, which `setTimeout` can't wait) never pauses for leaving once the demo has been seen, like a one-shot observer; a hidden tab still pauses |
| `motion` | `"auto" \| "reduce" \| "full" \| MotionSource` | `"auto"` | Where motion permission comes from. Keep a custom source stable |
| `reducedPolicy` | `"end" \| "hold"` | `"end"` | What reduced motion shows: `"end"` is the `finalPolicy` view; `"hold"` freezes the frame playback reached and resumes from it when motion returns. Before playback has moved, both show the final view |
| `speed` | `number` | `1` | Initial clock rate |
| `onStepStart` | `(index, step) => void` | none | Once per step as playback passes its start, in order (also for steps a seek skips). Fires again on a replay or backward seek |
| `onComplete` | `() => void` | none | The clock played through to the end. Never under reduced motion, and not for a `seek` or `cancel` to the end |

Result:

| Field | Type | Meaning |
| --- | --- | --- |
| `view` | `DemoView` | What to render now |
| `controls` | `AgentDemoControls` | `play`, `pause`, `toggle`, `replay`, `seek(ms)`, `cancel`, `setSpeed(n)`. `cancel` stops and shows the finished transcript. `setSpeed` throws `invalid_option` on `speed` unless the rate is finite and greater than 0, and holds until the `speed` option changes, including across a remount |
| `ref` | `PlaybackRef<HTMLDivElement>` | Attach to the element whose visibility gates playback. A callback ref that also has `current`, so it can attach to an element that mounts later or changes (see `usePlayback`) |
| `ready` | `boolean` | False on the server and first client render |
| `started` | `boolean` | `autoStart`, or `play`, `toggle` or `replay` was called. A `seek` or `cancel` before play leaves it false. Label a play button from `!started \|\| paused` |
| `playing`, `paused`, `reduced` | `boolean` | Gate state |
| `complete` | `boolean` | Playback reached the end by playing, `seek` or `cancel`. False under reduced motion, and after motion returns from a reduced-motion jump to the end |
| `animating` | `boolean` | Hydrated with motion allowed and following the clock or a `position`. Renderers set `data-sf-animating` from it |
| `mode` | `"static" \| "live"` | `"live"` once hydrated |
| `speed` | `number` | Current rate |
| `turn` | `number` | Index of the current turn, or `-1` before playback |
| `timeline` | `Timeline` | The compiled script |

#### `<AgentDemo>`

All hook options plus:

| Prop | Type | Default | Meaning |
| --- | --- | --- | --- |
| `script` | `DemoScript` | required | The session |
| `layout` | `"chat" \| "terminal"` | `"chat"` | The two looks over one set of parts |
| `labels` | `Partial<AgentDemoLabels>` | see below | Overrides for any default string |
| `glyphs` | `Partial<AgentDemoGlyphs>` | see below | Overrides for the decorative glyphs |
| `composerStart` | `ReactNode` | none | Shown at the start of the composer, before the typed text, in a `composer-start` part hidden from assistive tech (an attach icon, say). Nothing renders for `null`, `false`, `true`, `""` or `[]`, like an empty Vue slot |
| `submitIcon` | `ReactNode` | none | Replaces `glyphs.submit` inside the composer's `submit` part, such as an SVG arrow. An empty node (as for `composerStart`) keeps the glyph |
| `tools` | `ToolRegistry` | none | Per tool `name`: `label`, `runningLabel`, `icon`, `accent` (any CSS color, sets `--sf-tool-accent`), `hidden` (leave its calls out; they take no playback time either). A tool without an entry gets its name humanized ("query_sql" reads "Query sql"). The terminal layout ignores the labels and shows `server name` |
| `renderToolCall` | `(ctx) => ReactNode \| undefined` | none | Replaces a whole tool card. Return `undefined`, `null` or `false` for the default |
| `renderToolBody` | `(ctx) => ReactNode \| undefined` | none | Renders a tool body (`custom` bodies, or any kind you override) |
| `stage` | `(view) => ReactNode` | none | Content beside the transcript that follows the view, such as a live chart |
| `controls` | `"inline" \| "full" \| "none" \| (demo) => ReactNode` | `"inline"` | `"inline"` is one play/pause/replay button; `"full"` adds turn jumps, Next and a 1x/2x speed toggle; a function renders your own |
| `header` | `ReactNode` | none | Content at the top, before the controls |
| `chrome` | `boolean \| { title?, dots?, className? }` | none | Wrap the transcript in `DemoWindow`, with controls in its title bar. `className` goes on the window root, to size or shadow it. Needs `window/styles.css` |
| `collapsible` | `boolean` | `false` | Render each built-in tool card as `<details open>` with its header as the `<summary>`, so a reader can hide a call's output. Native disclosure: works without JavaScript and from the keyboard, and a reader's collapse holds while playback continues. A glyph after the header (`--sf-demo-disclosure`) shows whether the call is open, and the focus ring sits inside the chat card. `renderToolCall` replacements are left as they are; a `renderToolBody` body folds with its card |
| `transcript` | `AgentDemoTranscript` (`{ as?: "group" \| "region"; focusable?: boolean }`) | `{ as: "group", focusable: true }` | The transcript element. `"region"` renders a `<section>` landmark with the `transcript` label (use it when the page has one demo); `focusable: false` drops its tab stop (only when it can't scroll, or axe's `scrollable-region-focusable` fails) |
| `announce` | `"status" \| "beats" \| "none"` | `"status"` | One `role="status"` message; `"beats"` adds a polite live region with each finished beat; `"none"` nothing |
| `className`, `style` | | none | On the root |
| `privacyClassName` | `string` | none | Appended to the root class, for session-recording opt-outs such as `"ph-no-capture"` |

Custom tool rendering follows one rule in React and Vue: a `renderToolCall` or `renderToolBody` that returns `undefined`, `null` or `false` (in Vue, a `toolCall` or `toolBody` slot that renders nothing, or only comments) keeps the built-in rendering. To render nothing for a tool, set `hidden: true` on its `tools` entry; its calls then leave the transcript and the `"beats"` announcements in both layouts. A tool call's beat announces the same name its header shows: the registry label in the chat layout, `server name` in the terminal layout.

`ToolCallContext` (what the render props receive): `step`, `entry`, `index`, `loading` (still running, or the body has not revealed), `mode` (`"static"` on the server, before hydration and in `StaticTranscript`; `"live"` once hydrated). Render something server-safe for `"static"`.

Default labels (`AgentDemoLabels`): `play` "Play", `pause` "Pause", `replay` "Replay", `completeStatus` "Demo complete.", `idleStatus` "Example agent session.", `you` "You", `agent` "Agent", `running` "Running", `done` "Completed", `failed` "Failed", `thinking` "Agent thinking", `placeholder` "Message the agent…", `next` "Next", `speed` "Playback speed", `jumpToTurn` "Jump to turn", `transcript` "Demo transcript", `showCode` "Show code", `more(count)` `… +N lines`. One label has no default: `working` (such as "Running…") is shown under a running tool call in the terminal layout, behind the `output` glyph, in a `tool-working` part that pulses while animating. Unset, a running call shows nothing under its header. The chat layout ignores it, since its skeleton already marks a running call.

Default glyphs (`AgentDemoGlyphs`): `prompt` `$`, `user` `❯`, `agent` `●`, `output` `⎿`, `ok` `✓`, `fail` `✕`, `submit` `↵`, `spinner` ten braille frames at 80ms each, `serverSeparator` `" "`. The glyphs are hidden from assistive tech, except `serverSeparator`, which is plain text between a tool's server and name in the terminal header so the two words aren't read as one.

#### `<StaticTranscript>`

The finished transcript with no playback, controls or composer, in the same parts and CSS. It reads no browser state, so it renders on the server; place it outside a client-only island as the no-JS fallback. Props: `script` (required), `layout` (`"chat"`), `finalPolicy` (`"all"`), `labels`, `glyphs`, `tools`, `renderToolCall`, `renderToolBody`, `collapsible`, `transcript`, `className`, `style`, `privacyClassName`. It sets `data-static` on the root.

#### Styling hooks

CSS variables (set on the demo or an ancestor), besides the base tokens:

| Variable | Meaning |
| --- | --- |
| `--sf-demo-prose-font` | Chat message font (default `inherit`) |
| `--sf-demo-subtle-bg` | Header strip, code and composer wells |
| `--sf-demo-border-subtle` | Hairlines inside cards |
| `--sf-demo-bubble-bg` | User bubble |
| `--sf-demo-caret` | Typing and streaming caret |
| `--sf-demo-accent-strong` | Submit button while it flashes |
| `--sf-demo-accent-fg` | Text on the accent (submit arrow) |
| `--sf-demo-shimmer`, `--sf-demo-shimmer-hi` | Skeleton base and highlight |
| `--sf-demo-shadow` | The demo's box shadow |
| `--sf-tool-accent` | Per tool, set from the registry's `accent` |
| `--sf-demo-disclosure` | The open/closed indicator after a `collapsible` tool header (default `"▾"`, a string); it points down while open and is turned to point right while closed, and is left out of the header's accessible name |

Root attributes: `data-sf-agent-demo`, `data-part="agent-demo"`, `data-layout="chat|terminal"`, `data-sf-animating` (hydrated and playing), `data-paused`, `data-complete`, `data-static` (`StaticTranscript`).

`data-part` values: `agent-demo`, `header`, `controls`, `turn-jumps`, `control` (with `data-control="play|next|speed|turn"`), `transcript`, `turns`, `message` (`data-from="user|agent"`, `data-phase`), `glyph`, `text`, `lead`, `caret`, `command`, `output`, `line` (`data-tone="ok|fail|warn|muted"`), `more`, `thinking`, `thinking-dot`, `tool-call` (`data-status`, `data-phase`, `data-tool`; a `<details>` under `collapsible`), `tool-header` (its `<summary>` under `collapsible`), `tool-status`, `tool-icon`, `tool-label` (in the terminal layout it holds `tool-server`, the separator text and `tool-name`), `tool-args` (in the terminal layout it holds a `tool-paren` span on each side of the args text), `tool-paren`, `tool-meta`, `tool-body` (`data-loading`), `tool-content`, `tool-working`, `skeleton` (`data-state="loading|leaving"`), `skeleton-bar`, `code` (`data-lang`), `code-collapse`, `steps`, `step`, `error`, `composer` (`data-flash`), `composer-start`, `composer-text`, `placeholder`, `submit` (`data-flash`), `stage`, `status`, `beats`.

To show a terminal tool header as `server · name` with the server dimmed, set `glyphs={{ serverSeparator: " · " }}` and style the part:

```css
[data-part="agent-demo"] [data-part="tool-server"] { color: var(--sf-muted); font-weight: 400; }
```

To color a terminal call's args apart from its parens, style the two parts:

```css
[data-part="agent-demo"] [data-part="tool-args"] { color: var(--sf-fg); }
[data-part="agent-demo"] [data-part="tool-paren"] { color: var(--sf-muted); }
```

The transcript is a `column-reverse` scroller around a column, so the newest line stays in view without JavaScript and a reader who scrolled up is left alone. By default it is focusable so keyboard users can scroll it, and a named `role="group"` rather than a landmark, so two demos on one page don't repeat a region; the `transcript` prop changes either. Its height is `--sf-demo-height` (default `20rem`).

#### Without JavaScript

- Server and first client render: `finalState(finalPolicy)`, the whole transcript, with no controls and no composer text (with `beforeStart: "start"`, the view at 0ms instead, which with the `chat` preset is empty: pair it with a `<noscript>` `StaticTranscript` or `transcriptText` when the content matters without JavaScript). Entrance and typing animation only applies under `[data-sf-animating]`, which is set after hydration.
- Reduced motion (media query or a `motion` source that says reduce): the same final transcript, no controls, no animation.
- `StaticTranscript` is the fully server-safe option; `AgentDemo` also renders on the server because it reads no browser state during render.
- Screen readers get one `role="status"` message ("Example agent session.", then "Demo complete.") rather than a live region on moving content.

## script

```ts
import { validateScript, isLibraryError, LibraryError } from "@steamfield/ui/script";
import type { DemoScript, Step, StepKind, ToolBody, Line, Tone, At, ToolStatus } from "@steamfield/ui/script";
```

Types and a runtime validator for scripts that arrive as JSON. The shapes:

| Step `kind` | Fields |
| --- | --- |
| `user` | `text`; `preTyped` (a prefix of `text` already in the composer); `composer` (type into the composer); `typingMs` (how long typing the rest takes) |
| `agent-text` | `text`; `lead` (bold lead-in) |
| `thinking` | `ms` (optional) |
| `pause` | `ms` |
| `prompt` | `text`: the shell prompt prefix for the commands after it, such as `"~/demo $"` |
| `command` | `text`; `typingMs` |
| `output` | `lines: Line[]`; `more` (count of left-out lines) |
| `tool-call` | `name`; `id`, `server`, `args`, `status`, `meta`, `output: Line[]`, `outputAt`, `more`, `body` |

Every step also takes `at` (a click index for click-paced playback; a step without one reveals with the step before). A `Line` is a string or `{ text, tone? }` where `tone` is `"default" | "ok" | "fail" | "warn" | "muted"`. `status` is `"running" | "done" | "error" | "retried"` or any string. A tool `body` is one of `{ kind: "lines", lines, more? }`, `{ kind: "code", code, lang?, collapsed? }`, `{ kind: "steps", steps }`, `{ kind: "error", summary }` or `{ kind: "custom", data }` (rendered by your `renderToolBody`), each with an optional `at`. `DemoScript<TData>` is `{ id?, steps }`; `TData` types custom bodies.

### `validateScript(script, options?)`

Asserts the shape at runtime and narrows to `DemoScript`. Throws `LibraryError` naming the first bad field, such as `steps[3].text`. A duplicate tool-call `id`, a `preTyped` that is not a prefix of `text`, and a negative or non-integer `at` are `invalid_script`.

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `kinds` | `StepKind[]` | all kinds | The step kinds the caller can render. Another kind is `unsupported_step` |

### Without JavaScript

Pure data and functions with no DOM access; safe on the server and in workers.

## sequencer

```ts
import {
  compile, stateAt, finalState, clickCount, transcriptText, presets,
} from "@steamfield/ui/sequencer";
```

Lays a script out in time and answers "what is on screen at this position". All of it is pure: the same script, options and seed give the same result, so server, first client render, tests and screenshots agree.

### `compile(script, options?)`

Validates and returns a frozen `Timeline` (`script`, `steps` with `key`/`index`/`start`/`end`/`at`, `duration`, `clickCount`, `turnStarts`, `turnEnds`).

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `timing` | `Partial<Timing>` | the `chat` preset | Fields to change; an unknown key is `invalid_option` |
| `seed` | `string` | the script's `id`, then `""` | Seeds the jitter |
| `composer` | `boolean` | `false` | Whether user steps without their own `composer` flag type into the composer |
| `hiddenTools` | `readonly string[]` | none | Tool names whose calls take no time (their steps start and end where the next step starts), for tools a renderer leaves out. Not an array of strings is `invalid_option` |

### `Timing` and `presets`

`presets.chat`, `presets.terminal` and `presets.instant` fill every field. `compile` starts from `chat`. A `Span` is a number of ms or a `[min, max]` range sampled from the seeded generator.

| Field | Type | Meaning |
| --- | --- | --- |
| `startDelay` | `Span` | Before the first step |
| `typeMsPerChar` | `number \| (step) => number` | Per typed character of user and command steps. A number gives way to a step's `typingMs`, spread over the characters it types; a function gets the step (its `typingMs` too) and always decides. `jitter` still varies each character, so a `typingMs` total is approximate |
| `jitter` | `number` | ± ms per typed character |
| `preTypedHoldMs` | `Span` | How long `preTyped` text sits before typing resumes |
| `submitHoldMs` | `Span` | After typing, before submit |
| `flashMs` | `number` | Submit flash length |
| `thinkingAfterUser` | `Span \| false` | Thinking after a user step when another non-thinking step follows |
| `thinkingOnSubmit` | `boolean` (optional) | Whether that thinking starts at submit, alongside the composer flash, instead of once the flash ends (default false). Its length counts from submit either way |
| `thinkingMs` | `Span` | A `thinking` step without its own `ms` |
| `streamUnit` | `"char" \| "word" \| "line"` | What agent text streams by |
| `streamLeadMs` | `number` | Before the first streamed unit |
| `wordMs` | `Span` | After each streamed unit |
| `punctuationMs` | `Span` | After a unit ending in `. ! ? , ; :` |
| `readMs` | `Span` | After agent text finishes |
| `lineMs` | `number` | Per output line (and per streamed line) |
| `revealCapMs` | `number` | Cap on revealing one block of lines |
| `toolMs` | `(step) => number` | How long a tool call runs |
| `gapMs` | `Span` | After a tool call, command or output |

| Preset | Matches | Notes |
| --- | --- | --- |
| `chat` | the OpenData chat demo | 400–800ms start, 25ms per character with ±9ms jitter, word streaming, flat 1000ms tool time |
| `terminal` | rr's terminal player | 28ms per character capped per step, 900ms per tool call, no jitter |
| `instant` | reduced motion and snapshots | every phase 0ms |

### `stateAt(timeline, position)`

`position` is `{ ms }` (clamped to `[0, duration]`; anything that isn't one of these objects is `invalid_option` on `position`) or `{ click }` (shows every step whose `at` is at or below it). Returns a `DemoView`:

| Field | Meaning |
| --- | --- |
| `entries` | Visible steps in script order. Each has `key` (`id:<id>` for a tool call with an `id`, else the step index, so the two never collide; use it as the render key), `index`, `step`, `phase`, `progress` (0 to 1), and, when relevant, `visibleText`, `visibleLines`, `status`, `bodyVisible`, `more` (present once done) |
| `composer` | `{ text, flash }`, or `null` when no user step uses it |
| `current` | Index of the latest started step, or `-1` |
| `complete`, `elapsed`, `duration` | In click mode `elapsed` is `0` until complete |
| `turnStarts`, `turnEnds` | Turn boundaries in ms |

`phase` is one of `typing`, `submitted`, `thinking`, `revealing`, `holding`, `running`, `done`.

### `finalState(timeline, options?)`

The finished view, for SSR, no-JS and reduced motion. `options.policy`: `"all"` (default, equals `stateAt` at `duration`), `"last"` (the last agent text and the last tool call; a script with neither keeps its last command and last output), or a function from the steps to the indices to keep.

### `clickCount(script)` and `transcriptText(script)`

`clickCount` is the highest `at` on any step, body or output. `transcriptText` is the finished script as plain text for `<noscript>`, screen-reader summaries and `llms.txt`: user messages start with `> `, commands with their prompt (or `$`), tool calls read `name(args)` with indented output, and a `more` count reads `… +N lines`. Thinking, pauses and custom bodies have no text.

### Without JavaScript

Pure functions, no DOM. `finalState` and `transcriptText` are the server-side answers.

## playback

```ts
import { createPlaybackGate } from "@steamfield/ui/playback";
import type { GateState, PlaybackGate, PlaybackGateOptions } from "@steamfield/ui/playback";
```

A play/pause gate for an on-page demo. It plays only while the element is in view, the tab is visible, motion is allowed and the user has not paused, and its optional clock keeps demo time across every pause.

```ts
const gate = createPlaybackGate(element, { duration: 8000, onFrame: (ms) => draw(ms) });
gate.subscribe(() => console.log(gate.getState().playing));
// later
gate.destroy();
```

Create it in the browser (an effect), never during server rendering. With a `null` element, or without `IntersectionObserver`, the demo counts as in view.

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `autoStart` | `boolean` | `true` | Start when in view. When false, wait for `play()` |
| `threshold` | `number` | `0.15` | In-view threshold |
| `rootMargin` | `string` | `"0px"` | In-view root margin |
| `leaveGraceMs` | `number` | `0` | How long out of view before pausing. Coming back inside resumes at once. `Infinity`: once in view, it stays in view until the element or an option changes |
| `motion` | `"auto" \| "reduce" \| "full" \| { get, subscribe }` | `"auto"` | `"auto"` follows `prefers-reduced-motion` and any `[data-sf-motion="reduce"]` ancestor of the element, live. Only changes to the `data-sf-motion` attribute are watched: moving the element into or out of such a subtree is picked up at the next attribute or media query change. A source's `get()` returns true while motion is allowed |
| `reducedPolicy` | `"end" \| "hold"` | `"end"` | When motion is not allowed: jump to the end, or hold where it is |
| `duration` | `number` | `Infinity` | Total demo time in ms; `complete` turns true at it |
| `speed` | `number` | `1` | Clock rate, finite and greater than 0, else `invalid_option` on `speed` |
| `onFrame` | `(elapsed) => void` | none | Called when `elapsed` changes |

Setting `duration` or `onFrame` runs the `requestAnimationFrame` clock while playing; one frame advances at most 100ms, so a throttled tab never jumps ahead.

Methods: `play`, `pause`, `toggle`, `replay` (back to 0 and playing), `seek(ms)` (`ms` must be finite, else `invalid_option` on `ms`), `reset` (back to 0, unpaused, started only if `autoStart`), `setSpeed(n)` (checked like `speed`), `destroy`, `getState`, `subscribe(callback)` (returns an unsubscribe).

`GateState`: `started`, `inView`, `tabVisible`, `paused`, `reduced`, `complete`, `playing` (`started && inView && tabVisible && !paused && !reduced && !complete`), `elapsed`, `speed`.

### Without JavaScript

Nothing renders. The gate is behavior only; the component using it decides what the server shows. With `reducedPolicy: "end"`, reduced motion reports `complete` and puts `elapsed` at `duration`.

## react/playback

```ts
import { usePlayback, useCountUp } from "@steamfield/ui/react/playback";
```

### `usePlayback(options?)`

React state over the gate. Options are `PlaybackGateOptions`. Changing `duration`, `motion` or an observer option starts over at 0 and keeps the current rate; `speed` and `onFrame` change in place. Keep a custom `motion` source stable.

Returns `ref` (attach to the gating element), `elapsed`, `started`, `playing`, `paused`, `reduced`, `complete`, `speed`, `ready`, and `play`, `pause`, `toggle`, `replay`, `seek`, `reset`, `setSpeed`. `setSpeed` is checked like the `speed` option (`invalid_option` on `speed`, thrown at the call) and holds until the `speed` option changes, including across a restart or a remount. SSR-safe: every flag starts false and `ready` flips in an effect, so render the final frame while `ready` is false and show controls only once it is true. A StrictMode or `<Activity>` remount resumes where it was; a real unmount and remount starts over.

`ref` is a `PlaybackRef<T>` (exported as a type): a callback ref that also reads and writes like a `RefObject` through `ref.current`. Pass it as `ref={ref}`. The element may mount after the first render (an iframe behind a state flip) or be swapped for another:

- Before any element attaches, `autoStart` waits for one, so nothing plays (and no `onStepStart` or `onComplete` fires) where nobody can see it. `play()`, `replay()` and `toggle()` still run the clock, and a gate with no element counts as in view, so a demo that never attaches a ref and starts from a button works as before.
- An element that attaches later starts fresh: elapsed 0, `started` from `autoStart`, nothing carried from the element-less period, even if `play()` ran the clock.
- Swapping one element for another keeps `elapsed`, `started`, `paused` and the rate; only option changes (`duration`, `motion`, observer options) start over at 0. An option change and a swap in the same render start over once, at 0, with one new observer.
- Detaching an element (with no new one) keeps the state, which reads as out of view once the browser reports the removed element as no longer intersecting. An inline ref callback that reattaches the same node every render, or a manual `ref.current = node`, changes nothing.

For a timer rather than a clock (a carousel step, a simulated tick, a live-data poll), gate your own interval on `playing` instead of reading `elapsed`. `playing` already folds in view, tab visibility, pause and reduced motion, so the timer stops whenever any of them does and restarts when all clear:

```tsx
function useOnScreenInterval(tick: () => void, intervalMs: number) {
  const latest = useRef(tick);
  latest.current = tick;
  // reducedPolicy "hold": reduced motion never plays, so the timer never starts.
  const { ref, playing } = usePlayback<HTMLDivElement>({ reducedPolicy: "hold" });
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => latest.current(), intervalMs);
    return () => clearInterval(timer);
  }, [playing, intervalMs]);
  return ref;
}
```

With no `duration` (and no `onFrame`) the gate runs no animation-frame clock and never completes, so `playing` stays true for as long as the conditions hold.

### `useCountUp(end, options?)`

Counts from 0 to `end` once, while the element is in view and the tab is visible.

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `duration` | `number` | `2000` | Length of the count in ms |
| `enabled` | `boolean` | `true` | False holds at 0 until something else says go |
| `easing` | `(progress) => number` | ease-out cubic | Maps progress 0..1 to 0..1 |
| `motion` | `"auto" \| "reduce" \| "full" \| MotionSource` | `"auto"` | Under reduced motion the value is `end` straight away |
| `threshold`, `rootMargin` | | `0.15`, `"0px"` | In-view options |

Returns `{ ref, value, complete }`, where `ref` is the same `PlaybackRef` as `usePlayback`'s. Intermediate values are floored; the last is exactly `end`.

### Without JavaScript

The server and first client render return `end`, so markup without JavaScript shows the real number. Reduced motion shows `end` too.

## react/window

```ts
import "@steamfield/ui/window/styles.css";
import { DemoWindow } from "@steamfield/ui/react/window";
```

Optional window chrome: dots, a title and a controls slot over a body. It renders no heading; supply one outside the window.

| Prop | Type | Default | Meaning |
| --- | --- | --- | --- |
| `title` | `ReactNode` | none | Text in the title bar |
| `dots` | `boolean` | `true` | Three decorative dots |
| `controls` | `ReactNode` | none | Right-aligned title-bar content |
| `label` | `string` | none | Names the window, which then renders as a `<section>` region. Without it, a plain `<div>` |
| `className`, `style`, `children` | | | |

Variables: `--sf-window-dot` (all three dots), `--sf-window-dot-1`, `-2`, `-3` (one each, for traffic lights), plus the base tokens. `data-part` values: `window`, `window-bar`, `window-dots`, `window-dot`, `window-title`, `window-controls`, `window-body`.

### Without JavaScript

Renders identically on the server; it has no state.

## copy

```ts
import "@steamfield/ui/copy/styles.css";
import { copyText, enhanceCopyButtons } from "@steamfield/ui/copy";
import type { CopyEventDetail, CopyMessages, EnhanceCopyOptions } from "@steamfield/ui/copy";
```

`copyText(text)` copies to the clipboard and resolves to whether it worked. It tries the async Clipboard API, then a hidden textarea with `execCommand("copy")`. It never throws; without a clipboard or DOM it resolves `false`.

`enhanceCopyButtons(root, options?)` activates every `[data-copy-command]` button under `root` and marks it `data-copy-ready`. It returns a disposer that removes the listeners and timers and hides those buttons again (removing the marker), so no dead button is left. Calling it again, say after a client-side navigation, wires only buttons without `data-copy-ready`; buttons the first call wired keep the first call's options. To re-wire them with new options, call the first disposer, then `enhanceCopyButtons` again. Markup contract:

```html
<span data-copy-root>
  <button type="button" hidden data-copy-command aria-controls="cmd" aria-label="Copy command">
    <span data-copy-label>Copy</span>
  </button>
  <span data-copy-result role="status" aria-live="polite"></span>
</span>
<code id="cmd">bun add @steamfield/ui</code>
```

The button names its source with `aria-controls` and stays `hidden` until the target exists. On success the label switches to `copiedLabel` and the result region announces `copied`. On failure the text is selected (opening any enclosing `<details>`) for a manual copy and the region shows the failure message. The result region is the one inside the button's closest `[data-copy-root]`, or its parent's when there is no root. `CopyButton` from `react/copy` and markdown's code blocks render this same markup.

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `copiedMs` | `number \| false` | `2000` | How long the copied label stays, 0 to 2^31 - 1; `false` keeps Copied until the next click. Anything else throws `LibraryError` `invalid_option` with `field: "copiedMs"` |
| `subjects` | `Record<string, string>` | `Copy command` → command, `Copy prompt` → prompt, `Copy code` → code, `Copy page` → page | Maps a button's `aria-label` to the noun in failure messages. Unknown labels use "text" |
| `messages.copied` | `string` | `"Copied to clipboard."` | Announced on success |
| `messages.copiedLabel` | `string` | `"Copied"` | Visible label on the button while it shows success |
| `messages.failed` | `(subject, { hidden }) => string` | built-in English | Failure text; `hidden` is true when the target is not on screen |
| `onCopy` | `(detail) => void` | none | Called after every attempt with `{ id, label, ok }` |

Each attempt also dispatches a bubbling `sf:copy` CustomEvent from the button with the same detail.

Hooks: `data-part` values `copy-command` (`data-prose`), `prompt`, `command`, `copy`, `copy-button` (`data-state="copied|failed"`), `copy-icon`, `copy-result` (`data-state`). The stylesheet hides the result region visually unless the state is `failed`, whether it carries `data-part="copy-result"` or only the `data-copy-result` hook the enhancer reads. No variables beyond the base tokens.

### Without JavaScript

The text is in the HTML and the button is `hidden`, so there is no dead control. `copyText` returns `false` on the server. Reduced motion has no effect; there is no animation.

## react/copy

```ts
import { CopyCommand, CopyButton, useCopy } from "@steamfield/ui/react/copy";
```

`CopyCommand` and `CopyButton` render the markup above for server rendering; call `enhanceCopyButtons(document)` once on the client to wire them. No hydration is needed.

### `<CopyCommand>`

| Prop | Type | Default | Meaning |
| --- | --- | --- | --- |
| `id` | `string` | required | Unique id of the command text; the button points at it |
| `command` | `string` | required | The text |
| `prose` | `boolean` | `false` | Render as wrapping prose (a prompt) instead of a one-line `<code>` |
| `prompt` | `string \| null` | `"$"` | Glyph before a command. `null` for none. Not shown when `prose` |
| `label` | `string` | `"Copy command"`, or `"Copy prompt"` when `prose` | The button's accessible name |
| `buttonText` | `ReactNode` | `"Copy"` | Visible idle text |
| `icon` | `ReactNode` | none | Rendered before the label, hidden from assistive tech |
| `className` | `string` | none | On the wrapper |
| `buttonClassName` | `string` | none | On the copy button (`data-part="copy-button"`) |
| `promptClassName` | `string` | none | On the prompt glyph (`data-part="prompt"`) |
| `commandClassName` | `string` | none | On the command text (`data-part="command"`) |

### `<CopyButton>`

| Prop | Type | Default | Meaning |
| --- | --- | --- | --- |
| `controls` | `string` | required | `id` of the element whose text is copied |
| `label` | `string` | `"Copy"` | Accessible name; also picks the noun in failure messages |
| `children` | `ReactNode` | `"Copy"` | Visible idle text |
| `icon` | `ReactNode` | none | |
| `className` | `string` | none | On the button |

### `useCopy(options?)`

Clipboard state for your own control. Options: `resetMs` (`2000`, how long `copied` stays true; `false` keeps it until the next copy attempt; anything but `false` or 0 to 2^31 - 1 throws `invalid_option` on `resetMs` during render), `onCopy(ok)`. Returns `{ copied, failed, copy(text) }`, where `copy` resolves to whether it worked.

### Without JavaScript

The command is readable text and the button renders `hidden`, with a polite live region beside it. Nothing appears broken without JavaScript.

## tabs

```ts
import "@steamfield/ui/tabs/styles.css";
import { createTabs } from "@steamfield/ui/tabs";
import type { CreateTabsOptions, TabsActivation, TabsChangeDetail, TabsHash, TabsOrientation } from "@steamfield/ui/tabs";
```

`createTabs(root, options?)` turns server-rendered markup into ARIA tabs and returns a function that removes the listeners. The markup is a `[role="tablist"]` of `[role="tab"]` elements, each naming its panel with `aria-controls` or `href="#panel-id"`:

```html
<div data-part="tabs">
  <div role="tablist" data-part="tab-list" aria-label="Install with">
    <a role="tab" data-part="tab" href="#npm" data-value="npm">npm</a>
    <a role="tab" data-part="tab" href="#bun" data-value="bun">bun</a>
  </div>
  <div id="npm" role="tabpanel" data-part="tab-panel">npm i @steamfield/ui</div>
  <div id="bun" role="tabpanel" data-part="tab-panel">bun add @steamfield/ui</div>
</div>
```

On setup the root gets `data-live`, which turns off the CSS fallback. The controller then owns `aria-selected`, the roving `tabindex`, `data-state` (`active|inactive`) and each panel's `hidden`. A tab's value is its `data-value`, or its panel id. The initial tab is the enabled one with `aria-selected="true"`, else the enabled tab whose panel has `data-default` (the panel the no-JS CSS shows), else the first enabled tab. Without a `[role="tablist"]` it does nothing. The returned function removes the listeners and restores what setup touched (`data-live`, `aria-selected`, `tabindex`, `data-state`, `aria-controls`, panels' `hidden` and `data-state`).

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `activation` | `"auto" \| "manual"` | `"auto"` | `"manual"` only moves focus on arrow keys; Enter, Space or a click selects |
| `orientation` | `"horizontal" \| "vertical"` | the tablist's `aria-orientation`, else horizontal | Which arrow keys move between tabs. Home and End always work; arrows wrap |
| `hash` | `boolean \| "replace"` | `false` | `true` reads `location.hash` on setup and on `hashchange` and records selections with `pushState` (arrow-key moves under auto activation use `replaceState`, so a keyboard walk adds no history); `"replace"` always records with `replaceState` |
| `onValueChange` | `(value) => void` | none | Called when the selection changes after setup: click, key or hash |
| `eventName` | `string` | none | Dispatch a bubbling CustomEvent of this name from `root` when the reader picks a tab (not for a hash read), with detail `{ value }` |

Disabled tabs (`disabled` or `aria-disabled="true"`) are skipped.

Hooks: `data-part` values `tabs` (`data-live`, `data-orientation` from React), `tab-list`, `tab` (`data-value`, `data-state`), `tab-panel` (`data-state`). The stylesheet uses `--sf-fg`, `--sf-muted`, `--sf-accent`.

### Without JavaScript

With anchor tabs and `tabs/styles.css`, the first panel shows (or the one marked `data-default`; React's `defaultValue` sets it), or the panel the URL fragment targets (`:target`), so every panel is reachable by deep link. A set's panels must be siblings; a tab set nested inside a panel (an `InstallTabs`, say) is its own set and doesn't change which outer panel shows. Panels are in the HTML. Put `display` styles on an element inside a panel, because the fallback hides panels with `display: none` and a `display` utility on the panel would defeat it (utilities beat `@layer sf`). Reduced motion has no effect.

## react/tabs

```ts
import { Tabs, TabList, Tab, TabPanel } from "@steamfield/ui/react/tabs";
```

```tsx
<Tabs id="cmd" hash="replace">
  <TabList aria-label="Commands">
    <Tab value="npm">npm</Tab>
    <Tab value="bun">bun</Tab>
  </TabList>
  <TabPanel value="npm">npm i @steamfield/ui</TabPanel>
  <TabPanel value="bun">bun add @steamfield/ui</TabPanel>
</Tabs>
```

Panels get the id `${id}-${value}` and tabs `${id}-${value}-tab`, so values must be valid in an id.

### `<Tabs>`

| Prop | Type | Default | Meaning |
| --- | --- | --- | --- |
| `value` | `string` | none | Selected value (controlled) |
| `defaultValue` | `string` | the first tab | Initially selected value (uncontrolled). The server marks its panel `data-default`, which the no-JS CSS shows. After hydration a disabled or unknown value falls back to the first enabled tab, as in `createTabs` |
| `onValueChange` | `(value) => void` | none | Click, key or hash read |
| `activation` | `"auto" \| "manual"` | `"auto"` | As in `createTabs` |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | |
| `keepMounted` | `boolean` | `true` | Keep every panel's content rendered (hidden) after hydration and in server HTML. False renders only the selected panel (on the server: the `defaultValue` panel, or all panels when there is no default) |
| `asAnchors` | `boolean` | `true` | Render tabs as `<a href="#panel-id">` so they are deep links without JS. False renders buttons |
| `hash` | `boolean \| "replace"` | `false` | As in `createTabs` |
| `eventName` | `string` | none | As in `createTabs` |
| `id` | `string` | from `useId` | Id prefix; pass a stable one for deep links |
| `className`, `children` | | | |

`TabList` takes `aria-label`, `aria-labelledby`, `className`. `Tab` takes `value` (required), `disabled`, `className`. `TabPanel` takes `value` (required), `className`.

### Without JavaScript

The server HTML has every panel and no `aria-selected`; tabs are links. After hydration `data-live` is set and the component applies ARIA, the roving tabindex and `hidden`. Outside `<Tabs>` the parts render their static markup instead of throwing.

## react/install-tabs

```ts
import "@steamfield/ui/tabs/styles.css";
import "@steamfield/ui/copy/styles.css";
import "@steamfield/ui/react/install-tabs/styles.css";
import { InstallTabs } from "@steamfield/ui/react/install-tabs";
```

```tsx
<InstallTabs
  options={[
    { id: "bun", label: "bun", command: "bun add @steamfield/ui" },
    { id: "npm", label: "npm", command: "npm i @steamfield/ui", note: "Node 22 or later." },
  ]}
/>
```

Install commands in tabs, one per package manager, each with a copy button. It returns `null` for an empty `options`.

| Prop | Type | Default | Meaning |
| --- | --- | --- | --- |
| `options` | `InstallOption[]` | required | `{ id, label, command, note? }`. `id` must be id-safe: it is the tab value and part of the panel id |
| `onCopy` | `(id, ok) => void` | none | After every copy attempt |
| `labels` | `InstallTabsLabels` | see below | Overrides |
| `resetMs` | `number` | `2000` | How long the copied state lasts |
| `value` | `string` | none | Selected id (controlled) |
| `defaultValue` | `string` | the first option | Initially selected id |
| `onValueChange` | `(id) => void` | none | Tab changes |
| `activation` | `"auto" \| "manual"` | `"auto"` | |
| `orientation`, `keepMounted`, `asAnchors` | | as `<Tabs>` | Passed to `<Tabs>` |
| `hash` | `boolean \| "replace"` | `false` | |
| `eventName` | `string` | none | |
| `id` | `string` | from `useId` | Id prefix |
| `className` | `string` | none | |

Labels: `tabList` "Install with", `prompt` `$` (`""` for none), `copy` "Copy", `copied` "Copied", `copiedMessage` "Copied to clipboard.", `failed` "Copy failed. Select the command and copy it manually."

`data-part` values: `install-tabs`, `install-command`, `install-note`, plus the tabs parts, `command`, `prompt`, `copy-button` (`data-state`) and `copy-result` (`data-state`). Variables: the base tokens.

### Without JavaScript

Every command is in the HTML and reachable through the tab links. Copy buttons render `hidden` until hydration, so there is no dead control. The first panel shows, or the one the URL fragment targets.

## reveal

```ts
import "@steamfield/ui/reveal/styles.css";
import { initReveal, motionTokens, revealGateHash, revealGateScript } from "@steamfield/ui/reveal";
```

One-shot scroll entrances. `initReveal(options?)` sets `data-motion-ready="true"` on `<html>` (the CSS gate) and flips `data-revealed="true"` on each `[data-reveal]` container the first time it enters the viewport or takes keyboard focus. It returns a disposer that disconnects everything and removes the gate, which leaves all content visible. Call it from a script in `<head>` (it waits for the DOM) or after the DOM is parsed.

#### Recommended setup: gate before first paint

Module scripts are deferred, so `initReveal()` can set the gate after the first paint, and above-the-fold `[data-reveal]` content then paints visible and jumps back to its start state. `revealGateScript` is a minified classic script (a string, under 400 bytes) that sets `data-motion-ready` synchronously. Inline it in `<head>`, then call `initReveal()` as usual:

```astro
---
import { revealGateScript } from "@steamfield/ui/reveal";
---
<head>
  <script is:inline set:html={revealGateScript} />
  <!-- stylesheets -->
</head>
<script>
  import { initReveal } from "@steamfield/ui/reveal";
  initReveal();
</script>
```

The snippet sets the gate only when `initReveal()` would: `IntersectionObserver` exists, `prefers-reduced-motion: reduce` doesn't match, and `<html>` has no `data-sf-motion="reduce"` (set that attribute before the snippet runs if your toggle lives in storage). `initReveal()` takes over a gate that is already set (marking `<html>` with `data-reveal-live`), removes it when its `motion` option says no at setup, and still removes it when motion turns off later. Without a `window` the snippet does nothing.

The gate fails open. If `data-reveal-live` isn't set 3 seconds after the snippet runs, because the module 404'd, was blocked by an extension or a CSP, or an earlier import threw, the snippet removes `data-motion-ready` and everything shows. The tradeoffs:

- On a connection slow enough that `initReveal()` arrives after those 3 seconds, content shows without its entrance, then `initReveal()` sets the gate again: sections below the fold still reveal on scroll, but an above-the-fold section can blink to its start state and back in. Below-the-fold content is unaffected either way.
- Text under the gate is at `opacity: 0` until it reveals, and the browser doesn't count invisible text as a Largest Contentful Paint candidate. A hero headline behind `[data-reveal]` therefore can't be the LCP element until JavaScript runs (or the fallback fires), which can push LCP later. Leave the LCP element out of `[data-reveal]`, or reveal it with `immediate`, if that metric matters.

CSP: the snippet's hash changes whenever the snippet does, so don't copy it. Read `revealGateHash` (`"sha256-<base64>"`, recomputed from the string by the test suite) when you build the header, as in `` script-src 'self' '${revealGateHash}' ``, or use a nonce. The string never contains `</script` or `<!--`, so it can't end or comment out the `<script>` element it is inlined into.

```html
<section data-reveal>
  <h2 data-motion="lift-lg">Heading</h2>
  <ul>
    <li data-motion-part>One</li>
    <li data-motion-part>Two</li>
  </ul>
</section>
```

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `rootMargin` | `string` | `"0px 0px -12% 0px"` | IntersectionObserver root margin |
| `threshold` | `number` | `0` | IntersectionObserver threshold |
| `immediate` | `(el) => boolean` | none | Reveal this container at once: a deep-link target, an above-the-fold section |
| `motion` | `"auto" \| "reduce" \| "full" \| MotionSource` | `"auto"` | Same contract as the playback gate. `"auto"` follows `prefers-reduced-motion` and `[data-sf-motion="reduce"]` on `<html>`; a `MotionSource` (`{ get, subscribe }`; `MotionSource` and `MotionPreference` are exported as types from `@steamfield/ui/reveal` and `@steamfield/ui/playback`) follows a site's saved toggle. When motion turns off later, the gate is removed and everything shows |
| `deferred` | `(el) => boolean` | inside `[data-reveal-defer]` and not inside `[data-reveal-hydrated]` | A late-hydrating container that is skipped until `readyEvent` fires from inside it |
| `readyEvent` | `string` | `"sf:reveal-ready"` | Bubbling event a hydrated island dispatches to be observed |

Markup attributes: `data-reveal` on a container (`"quiet"` for the quiet entrance), `data-motion="<role>"` on an element inside it or on the container itself, `data-motion-part` on rows that follow each other in, `data-revealed` (set by the script; any value works), `data-reveal-defer` and `data-reveal-hydrated` for islands.

Roles: unnamed default, `quiet`, `card`, `drop`, `popover`, `wipe`, `lift-xs`, `lift-sm`, `lift-md`, `lift-lg`, `lift-xl`, `lift-card`, `blur-in-soft`, `scale-in-media`, `slide-in-chip`, and the older `fade-up`, `blur-in`, `bounce-in`, `slide-left`, `slide-right`.

Variables (unset by default, so each role keeps its own timing; set one on an element or ancestor to override every role below it): `--sf-reveal-duration`, `--sf-reveal-ease`, `--sf-reveal-delay`, `--sf-reveal-step` (stagger between `data-motion-part` rows, default 70ms, capped at six steps), `--sf-reveal-lift` (distance traveled), `--sf-reveal-scale` (start scale for roles that scale), `--sf-reveal-blur` (start blur: `2px` for the default role, `6px` for `blur-in-soft`, `10px` for `blur-in`, `0px` for the rest; `wipe` never blurs).

`motionTokens` is plain data for JavaScript animation code that wants the same numbers: `easings`, `durations` (seconds), `springs`, `animationTypes` (initial and animate keyframes by role) and `motionRoles` (easing and duration per role). The CSS roles use their own millisecond timings, which run a little shorter.

### Without JavaScript

Static HTML is always visible. Start states apply only under `html[data-motion-ready]` and `prefers-reduced-motion: no-preference`, and `revealGateScript` or `initReveal` is what sets the attribute. Under reduced motion, or with `[data-sf-motion="reduce"]` on an ancestor, every element is shown with no transition. Keyboard focus inside a container is never hidden behind an entrance, and `[data-reveal-defer]` content stays visible until it hydrates. Without `IntersectionObserver`, `initReveal` does nothing and every section stays visible.

## markdown

```ts
import "@steamfield/ui/markdown/styles.css";
import { createHastPlugins, createShikiConfig } from "@steamfield/ui/markdown";
```

Sätteri hast plugins for docs Markdown, built as factories because Sätteri calls each once per document, so counters and slugs restart on every page. They are written for Astro's Markdown pipeline (the code-block plugin looks for Shiki's `astro-code` class).

```ts
const processor = await createSatteriMarkdownProcessor({
  syntaxHighlight: "shiki",
  shikiConfig: createShikiConfig(),
  hastPlugins: createHastPlugins({ callouts: { titles: { WARNING: "Heads up" } } }),
});
```

`createShikiConfig()` returns `{ theme: "css-variables", transformers: [codeMeta()] }`. Token colors come from `--astro-code-*` variables, which your site maps to its own tokens. The transformer carries a fence's `title="…"` and `group="…"` onto the `<pre>`.

`createHastPlugins(options?)` returns the factories for `codeBlocks`, `codeGroups`, `callouts`, `headingAnchors` and `tables`. Each is also exported on its own (with `parseFenceMeta` and `codeMeta`), taking the same options:

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `codeBlocks.copyLabel` | `string` | `"Copy code"` | The copy button's accessible name |
| `codeBlocks.copyText` | `string` | `"Copy"` | The button's visible text |
| `codeBlocks.idPrefix` | `string` | `"code"` | Prefix for generated `<pre>` ids (`code-1`, `code-2`, …) |
| `callouts.titles` | `Partial<Record<CalloutKind, string>>` | English: Note, Tip, Warning, Important, Caution | Visible titles by marker (`NOTE`, `TIP`, `WARNING`, `IMPORTANT`, `CAUTION`) |
| `headingAnchors.label` | `(heading) => string` | `"Link to section: <text>"` | Accessible name of a heading's link |
| `tables.regionLabel` | `string \| false \| (table, index, { caption, heading }) => string` | the caption, else `"<heading> table"`, else `"Scrollable table"` | Accessible name of the scroll region around each table. `index` is the table's 0-based position in the document, `heading` the nearest preceding heading's text (the third argument's type is exported as `TableLabelContext`). Labels are trimmed and a blank one falls back to the default. A name already used in the document gets the first free ` 2`, ` 3` appended, so two regions in one document never share a label (axe `landmark-unique`). Uniqueness is per document: a page that renders several documents (a docs index, say) needs a `regionLabel` function that prefixes each label per entry, such as with the entry's title. `false` drops `role="region"` and the label but keeps the box focusable for keyboard scrolling |

What they emit:

- `codeBlocks`: each highlighted block becomes `<figure data-code-block>` with an optional `<figcaption data-code-title>` from the fence title, and a copy button that `enhanceCopyButtons` from `copy` activates. Its wrapper is `<span data-code-copy data-copy-root>` (`data-code-copy` for your CSS, `data-copy-root` for the enhancer), holding `[data-copy-command]` and `[data-copy-result]`.
- `codeGroups`: adjacent figures sharing a `group` get `data-group-position="first|middle|last"` so CSS can join them into one frame.
- `callouts`: GitHub alert blockquotes (`> [!NOTE]`) get `role="note"`, `data-callout="note"` and a leading `<p data-callout-title>`. An unknown marker stays a blockquote.
- `headingAnchors`: `h2` and `h3` get an id and a trailing `<a data-heading-anchor>`.
- `tables`: each table is wrapped in `<div data-table-scroll role="region" tabindex="0" aria-label="…">` (or, with `regionLabel: false`, `<div data-table-scroll tabindex="0">`) and `th` cells get `scope="col"`.

`markdown/styles.css` supplies structure only: the visually hidden copy result, relative positioning and horizontal scroll for code, the table scroll region (focus outline uses `--sf-focus`), and the heading anchor (hidden until hover or focus, `#` glyph). Callout, code title and code group looks are yours to style on the `data-*` attributes above.

### Without JavaScript

These run at build time, so the output is static HTML. Code copy buttons are `hidden` until `enhanceCopyButtons` runs; tables, callouts, headings and code are fully readable without it. The anchor transition is skipped under reduced motion.

## docs

```ts
import { createDocs, docPath, spyToc } from "@steamfield/ui/docs";
import type { DocsConfig, DocEntry } from "@steamfield/ui/docs";
```

Pure docs rules: navigation, URLs and the agent-readable exports (`llms.txt`, `llms-full.txt` and one Markdown file per page). Nothing touches Astro: your route files pass in the entries from your own `getCollection`.

```ts
const docs = createDocs({
  name: "Acme",
  summary: "Acme runs your jobs.",
  groups: ["Start", "Reference"],
  trailingSlash: "never",
  optionalLinks: [],
});
// in a route file
new Response(docs.llmsIndex(await getCollection("docs"), String(site)));
```

`DocsConfig`:

| Field | Type | Default | Meaning |
| --- | --- | --- | --- |
| `name` | `string` | required | The product name; the `llms.txt` title |
| `summary` | `string` | required | One-paragraph description under the title |
| `intro` | `string \| string[]` | none | Extra `llms.txt` paragraphs right after the summary, one per array item. Empty and whitespace-only entries are dropped |
| `groups` | `string[]` | required | Group names in reading order. A page whose `group` is not listed is left out of the nav |
| `trailingSlash` | `"always" \| "never"` | required | Must match the site's Astro `trailingSlash` setting |
| `optionalLinks` | `{ label, href, description }[]` | required | Extra links for the "Optional" section; omitted from the file when empty |
| `rewriteLink` | `(href, { site, markdownPath }) => string` | `absoluteLinks` | Rewrites each Markdown link target in an exported page body. Links in code fences are not passed in |
| `exampleId` | `string` | the first page in the nav | The page id `llms.txt` uses in its `.md` example |
| `featured` | `(entry) => boolean` | `entry.data.featured` | Which pages are cards on the docs home |

A `DocEntry` is `{ id, data: { title, description, group, order, sidebarLabel?, featured? }, body? }`, where `id` `"index"` is the docs home and `body` is the Markdown source without frontmatter.

`createDocs(config)` returns methods bound to the config: `docPath(id)`, `markdownPath(id)`, `docsNav(entries)`, `pageLinks(entries, id)` (group, previous, next), `featuredDocs(entries)`, `pageMarkdown(entry, entries, site)`, `llmsIndex(entries, site)`, `llmsFull(entries, site)` and `config`. The same functions are exported unbound, taking `config` first, along with `absoluteLinks` (the default `rewriteLink`: site-relative links become absolute, and docs links point at that page's `.md`). Page URLs are `/docs` or `/docs/<id>` (with a slash when `trailingSlash` is `"always"`); Markdown exports are `/docs/<id>.md` whatever the policy.

### `spyToc(root, options?)`

Marks the "On this page" link for the section being read with `aria-current="location"`, and returns a function that stops observing. Each link needs `href="#<heading id>"`.

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `linkSelector` | `string` | `"[data-toc-link]"` | Selector for the table-of-contents links |
| `current` | `string` | `"location"` | The `aria-current` value |
| `rootMargin` | `string` | `"0px 0px -70% 0px"` | A heading counts as read once it passes the top 30% of the viewport |

### Without JavaScript

`createDocs` and the helpers are pure and run on the server, which is where route files use them. `spyToc` is the only browser part; without it (or without `IntersectionObserver`) the TOC links still work and none is marked. There is no stylesheet and no animation.

## consent

```ts
import "@steamfield/ui/consent/styles.css";
import { createConsentStore, mountConsentBanner } from "@steamfield/ui/consent";
import type {
  ConsentBannerOptions,
  ConsentState,
  ConsentStore,
  ConsentStoreOptions,
  MountConsentBannerOptions,
} from "@steamfield/ui/consent";
```

One analytics consent decision, kept in a first-party cookie and shared by every subdomain of a site, plus a banner that asks for it. It knows nothing about any analytics SDK: wire the store to yours.

```ts
const consent = createConsentStore({ domain: "example.com" });
initAnalytics({ consent: consent.getState() });
// Only "granted" turns on storage; undecided (after a reset) and "denied" go back to cookieless.
consent.subscribe((state) => (state === "granted" ? optIn() : optOut()));
mountConsentBanner(consent, { privacyHref: "https://example.com/privacy" });
```

The store only records the decision. Declining does not delete cookies or storage your analytics SDK already set after an earlier Accept; its opt-out has to do that.

### `createConsentStore(options?)`

Returns a `ConsentStore`: `getState()` (`"granted" | "denied" | null`, null while undecided), `subscribe(listener)` (called with the new state after each change; returns an unsubscribe function), `accept()`, `decline()`, `reset()` (clears the cookie, so the visitor is undecided again) and `destroy()` (drops every subscriber; a later `subscribe` is inert, while the commands still write the cookie).

The state is read from the cookie when the store is created. The cookie is `Path=/`, `SameSite=Lax`, `Max-Age` from `maxAgeDays`, and `Secure` on https. On the shared domain, each write first expires any host-only cookie of the same name (one left from before `domain` was set would otherwise shadow the shared one), and `reset()` clears both. It is safe on the server: without a `document`, `getState()` is null and the commands write nothing.

Each write is read back. If the browser refuses the `Domain` cookie, the decision is written host-only instead. If no cookie persists at all (cookies blocked, or `document.cookie` throwing on an opaque origin such as a sandboxed iframe), nothing throws and the decision still holds in memory for the page, so the banner closes and subscribers hear it, but the next page load is undecided again. Create one store per page and keep it for the page's life: banners and hooks follow the store they were given.

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `cookieName` | `string` | `"sf-consent"` | The cookie that holds the decision |
| `domain` | `string` | none | A registrable domain such as `"example.com"`, never a public suffix such as `"co.uk"` or `"pages.dev"` (browsers refuse those, and the store falls back to host-only). On that host or a subdomain of it the cookie gets `Domain=.example.com`, so every subdomain shares one decision; anywhere else (localhost, a preview host) it is host-only. Without it the cookie is host-only everywhere |
| `maxAgeDays` | `number` | `365` | How long the decision is kept: at least one second (`1 / 86400`), at most `400`, the cap browsers apply |

A cookie name that isn't a cookie token, a `domain` with a leading dot or other non-host characters, a `maxAgeDays` outside that range or not a number, or an unknown key throws `LibraryError` `invalid_option` naming the field. A cookie value other than `granted` or `denied` reads as undecided.

### `mountConsentBanner(store, options?)`

Appends the banner to `container` (default `document.body`) while the store is undecided, and returns a function that removes it and stops following the store; calling that function again does nothing. Each call owns its own banner, so mount once per page. It is a non-modal labelled region (`<section aria-label>`, not a dialog): it has no focus trap and never takes focus. It is the container's last child, so it comes after the container's other content in the tab order (last on the page with the default `document.body`); inside it, focus moves from the privacy link to Decline to Accept. The buttons call `store.decline()` and `store.accept()`. Any decision, from the banner or anywhere else, removes it; `store.reset()` brings it back at once. If focus is in the banner when it goes, focus returns, without scrolling, to the element that had it before focus entered the banner. When there was none, or it has left the page, the browser's default applies.

On page load the banner waits `delayMs`, then slides in. Under `prefers-reduced-motion: reduce` or a `[data-sf-motion="reduce"]` ancestor of the container it shows at once, with no delay and no animation. The store must outlive the banner: a destroyed store announces no more decisions, so the banner stays until it is unmounted. Without a `document` it does nothing.

Call it once the body exists: from a module or deferred script (Astro's module scripts are deferred), or with a `container`. Without either it throws `invalid_option` with `field: "container"`.

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `message` | `string` | `"This site uses analytics to understand how it is used."` | The banner's text |
| `acceptLabel` | `string` | `"Accept"` | |
| `declineLabel` | `string` | `"Decline"` | |
| `privacyHref` | `string` | none | The privacy link's target. Without it there is no link |
| `privacyLabel` | `string` | `"Privacy"` | The privacy link's text |
| `label` | `string` | `"Analytics consent"` | The region's accessible name |
| `delayMs` | `number` | `1200` | Milliseconds before it slides in on page load, 0 to 2^31 - 1 |
| `container` | `Element` | `document.body` | Where it is appended |

A bad `delayMs`, a non-string text option or an unknown key throws `invalid_option` naming the field.

Hooks: `data-part` values `consent` (`data-sf-animating` while it slides in), `consent-message`, `consent-actions`, `consent-privacy`, `consent-decline`, `consent-accept`. The stylesheet places it as a bottom-right card 1rem from the corner, full width with a 1rem gutter below 40rem. Its variables each fall back to a base token, then to a system color:

| Variable | Default | Used for |
| --- | --- | --- |
| `--sf-consent-background` | `--sf-surface` | Card background |
| `--sf-consent-foreground` | `--sf-fg` | Message text |
| `--sf-consent-muted` | `--sf-muted` | Privacy link |
| `--sf-consent-border` | `--sf-border` | Card and Decline borders |
| `--sf-consent-accent` | `--sf-accent` | Accept background, focus ring |
| `--sf-consent-accent-foreground` | `--sf-bg` | Accept text |
| `--sf-consent-radius` | `--sf-radius` | Card corners; buttons use half |
| `--sf-consent-shadow` | a soft drop shadow | Card shadow |
| `--sf-consent-font` | `inherit` | Font family |
| `--sf-consent-z-index` | `50` | Stacking order |

### Without JavaScript

There is no banner and no cookie is written, so the visitor stays undecided. On the server the store is undecided.

## react/consent

```ts
import { ConsentBanner, useConsent } from "@steamfield/ui/react/consent";
import type { ConsentBannerProps, UseConsentResult } from "@steamfield/ui/react/consent";
```

`useConsent(store)` follows a store from `createConsentStore` and returns `{ consent, accept, decline, reset }`. It reads null on the server and in hydration, then the stored decision.

`<ConsentBanner store={store} />` renders the same markup and follows the same rules as `mountConsentBanner`, including where focus goes when it closes, unmounts or gets a different store, and takes the same options as props (all but `container`; it renders where you put it). It renders nothing on the server and in the first client render, so a visitor who has decided never sees it flash. The entrance is decided once it has rendered, from where it sits: inside a `[data-sf-motion="reduce"]` ancestor it doesn't animate, though it still waits `delayMs`, since it can't see its ancestors before it renders. A bad prop throws `invalid_option` during render.

Pass a stable store, created once outside render (at module level or in `useState`): a new store each render would restart the banner and its delay. The same goes for `useConsent`.

### Without JavaScript

Nothing renders.

## github-star

```ts
import "@steamfield/ui/github-star/styles.css";
import {
  enhanceStarButtons,
  fetchStarCount,
  formatStarCount,
  repoUrl,
  starButtonState,
} from "@steamfield/ui/github-star";
import type {
  EnhanceStarButtonsOptions,
  FetchStarCountOptions,
  StarButtonState,
  StarButtonStateOptions,
  StarButtonVariant,
  StarButtonView,
} from "@steamfield/ui/github-star";
```

A link to a GitHub repo that asks for a star and shows the star count once the count is worth showing. Fetch the count at build time and render the button as static markup; it needs no JavaScript in the browser.

```ts
const stars = await fetchStarCount("owner/name", { token: process.env.GITHUB_TOKEN });
// then <GitHubStarButton repo="owner/name" stars={stars} />
```

- `starButtonState({ stars, threshold, locale })` returns `{ state, value }`: `"counted"` with the formatted count when `stars` is known and at least `threshold` (default `100`), otherwise `"uncounted"` with `value: null`. A negative or fractional `stars`, a negative or non-finite `threshold`, a locale `Intl` rejects, or an unknown key throws `invalid_option` naming the field.
- `formatStarCount(stars, locale?)` formats the short way GitHub does: `999`, `1.2K`, `48.9K`, `1.3M` in `"en-US"` (the default), `48.900` in `"de-DE"`.
- `repoUrl(repo)` returns `https://github.com/<owner>/<name>`, throwing `invalid_option` on `repo` unless it is two segments of letters, digits, `.`, `_` or `-`.
- `fetchStarCount(repo, options?)` reads the count from GitHub's REST API, in Node or the browser. It resolves `null` whenever GitHub doesn't answer with one (rate limit, missing repo, network error, abort, unexpected body), so a failed fetch renders the uncounted button rather than breaking the build. It rejects only on invalid arguments: a bad `repo`, a `token` that is empty, not a string or contains a line break, or an unknown option key, as `invalid_option`.

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `token` | `string` | none | A GitHub token, sent as `Authorization: Bearer`. Without one GitHub allows 60 requests an hour per IP, which a build of many pages or a shared CI runner can use up |
| `fetch` | `typeof fetch` | `globalThis.fetch` | The fetch to use |
| `signal` | `AbortSignal` | none | Cancels the request; an aborted request resolves `null` |

### Why there is a threshold

A low count can put people off trying a project: "Star 3" reads as "nobody uses this". Below the threshold the button still asks for a star, just without a number, and the number appears once it helps. Raise `threshold` for a project whose audience expects a big number; set it to `0` to always show the count.

### Markup

```html
<a data-part="github-star" data-variant="compact" data-state="counted"
   data-repo="owner/name" data-threshold="100" data-locale="en-US"
   href="https://github.com/owner/name">
  <span data-part="github-star-icon" aria-hidden="true"><svg>...</svg></span>
  <span data-part="github-star-label">Star</span>
  <span data-part="github-star-count">
    <span data-part="github-star-value">1.2K</span><span data-part="github-star-unit"> stars</span>
  </span>
</a>
```

With a note, the link and the note are wrapped: `<span data-part="github-star-group">` holding the link and `<span data-part="github-star-note">`. When uncounted, `github-star-count` has the `hidden` attribute and an empty value. The link's accessible name is the label, value and unit ("Star 1.2K stars").

| Part | Shows |
| --- | --- |
| `github-star` | The link. `data-variant` is `compact` or `split`, `data-state` is `counted` or `uncounted`; `data-repo`, `data-threshold` and `data-locale` record its inputs |
| `github-star-icon` | The GitHub mark, 16px beside 13px text |
| `github-star-label` | "Star". Visually hidden on a counted compact button, but still part of its name |
| `github-star-count` | The count, `hidden` when uncounted. A divided segment in `split` |
| `github-star-value` | The formatted number |
| `github-star-unit` | " stars", always visually hidden; it completes the accessible name |
| `github-star-group` | Wraps the link and the note, inline and wrapping |
| `github-star-note` | The note, in smaller muted text |

`compact` shows the mark and "Star", or the mark and the number once counted. `split` is GitHub's own shape: the mark and "Star", then the count in a segment behind a divider. Both are one line, 28px tall at the default 13px text, with a 1px border, and fit at 320px.

Variables, each falling back to a base token, then to a system color or keyword:

| Variable | Default | Used for |
| --- | --- | --- |
| `--sf-github-star-fg` | `--sf-fg` | Text and mark |
| `--sf-github-star-bg` | `transparent` | Background |
| `--sf-github-star-border` | `--sf-border` | Border and the split divider |
| `--sf-github-star-hover-bg` | `--sf-surface` | Background on hover |
| `--sf-github-star-count-bg` | `--sf-surface` | The split count segment |
| `--sf-github-star-radius` | `--sf-radius`, then `0.375rem` | Corners |
| `--sf-github-star-gap` | `0.5em` | Between mark and text, and between button and note |
| `--sf-github-star-font-size` | `0.8125rem` | Text size; the button's height and padding follow it |

The note uses `--sf-muted`. The focus outline is 2px in `--sf-focus`, then `--sf-accent`. Hover fades the background over 150ms only when motion is allowed.

### Where to put it

- **Nav:** `compact`, at the right end of the bar, where a "GitHub" text link would go.
- **Footer:** `split`.
- **Content body:** `split` with a `note`, right after a moment of value, such as the install command or the end of a quickstart: "If this saved you time, a star helps others find it."

It links to the repo page because GitHub has no link that stars a repo directly; the reader stars it there. Fetch the count at build time, with a token if the build makes many requests, and pass it as `stars`.

### Refreshing the count

A site that deploys rarely can keep the built count current in the browser:

```ts
import { enhanceStarButtons } from "@steamfield/ui/github-star";

enhanceStarButtons(document);
```

`enhanceStarButtons(root, options?)` finds every `[data-part="github-star"][data-repo]` under `root` and returns a cleanup that cancels a pending request. A count fetched in the last `ttlMs` on any page of the site is read from `localStorage` (`sf-github-star:v1:<owner/name>`, lowercased) and applied at once. Otherwise it asks GitHub once per repo, however many buttons show it, when the browser is idle (`requestIdleCallback` with a 2 second timeout, or a zero timeout where that is missing), caches the answer and writes it into each button with that button's own `data-threshold` and `data-locale`, so a count can cross the threshold either way. A failed or rate-limited request leaves the built markup alone. With the browser's data saver on it applies only cached counts. A button with a missing or invalid `data-repo` is skipped.

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `ttlMs` | `number` | 6 hours | How long a fetched count is reused. Negative or non-finite throws `invalid_option` |
| `fetch` | `typeof fetch` | `globalThis.fetch` | The fetch to use |

There is no `token` option: a token in browser code is public. Unauthenticated, GitHub allows each visitor 60 requests an hour, and the cache keeps a visitor well under that. The request sends the visitor's IP address to `api.github.com`, so mention it in the site's privacy notice.

### Without JavaScript

The button is a plain link with the count it was built with.

## react/github-star

```ts
import { GitHubStarButton } from "@steamfield/ui/react/github-star";
import type { GitHubStarButtonLabels, GitHubStarButtonProps } from "@steamfield/ui/react/github-star";
```

`<GitHubStarButton repo="owner/name" stars={stars} />` renders the markup above with no effects, so it server-renders as static HTML. Other anchor attributes (`className`, `rel`, `target`, `aria-*`) pass through to the link. A bad prop throws `invalid_option` during render, naming `repo`, `stars`, `threshold`, `variant` or `locale`.

| Prop | Type | Default | Meaning |
| --- | --- | --- | --- |
| `repo` | `string` | required | The repo as `owner/name` |
| `stars` | `number \| null` | none | The star count, usually fetched at build time. `null` or absent renders the uncounted button |
| `threshold` | `number` | `100` | The smallest count worth showing |
| `variant` | `"compact" \| "split"` | `"compact"` | |
| `labels` | `{ star?, unit? }` | `"Star"`, `"stars"` | The visible label and the announced unit |
| `note` | `ReactNode` | none | One line beside the button, outside the link; wraps both in `github-star-group` |
| `icon` | `ReactNode` | the GitHub mark | Replaces the mark; `null` renders no icon part |
| `href` | `string` | `repoUrl(repo)` | Overrides the link, for example to route it through your own redirect |
| `locale` | `string` | `"en-US"` | Locale for the count |

### Without JavaScript

The same static link.

## human-gate

```ts
import { createHumanGate, HUMAN_SIGNALS, humanGate, UNGATED_EVENTS } from "@steamfield/ui/human-gate";
import type {
  DeferredCaptureOptions,
  GatedEvent,
  HumanGate,
  HumanGateCaptureOptions,
  HumanGateClient,
} from "@steamfield/ui/human-gate";
```

Holds analytics events in the browser until the visitor gives a trusted input, so headless crawlers that get past the analytics SDK's own bot filter send nothing. Those crawlers look like ordinary desktop browsers, but they never move a pointer, press a key, touch the screen or turn a wheel. It is written against posthog-js's `before_send` and `capture`, declared structurally, so it imports no analytics SDK.

```ts
import posthog from "posthog-js";
import { humanGate } from "@steamfield/ui/human-gate";

posthog.init(key, { before_send: [humanGate.filter], capture_pageview: false });
humanGate.attach(posthog);
// Captured when the visitor first interacts, and stamped with the time of this call.
humanGate.whenHuman((options) => posthog.capture("$pageview", {}, options));
```

`humanGate` is the page's gate: it starts listening on `window` when the module is first imported and does nothing without a `window`. `createHumanGate(target?)` returns a separate gate listening on `target` (default `window`).

| Member | Behavior |
| --- | --- |
| `filter(event)` | A `before_send` filter. Before a signal it holds behavioral events (at most 100; later ones are dropped), drops `$pageleave`, and passes `UNGATED_EVENTS`. Once open it passes everything, and hands back a replayed event's original payload |
| `whenHuman(callback, since?)` | Runs `callback(undefined)` now if the gate is open. Otherwise runs it on the first signal with `{ uuid }`; pass that to `capture`, and the event shipped under that uuid gets `since` (default: now) as its timestamp |
| `attach(client)` | The client held events are replayed through. Replays anything already waiting |
| `isHuman()` | Whether the gate is open |
| `markHuman()` | Opens the gate, as a signal does |
| `reset()` | For tests: closes the gate and forgets everything held, queued and attached |

- **Signals** (`HUMAN_SIGNALS`): `pointermove`, `pointerdown`, `keydown`, `wheel`, `touchstart` and `click`, listened for in the capture phase, and only when `isTrusted`, so a page script dispatching events can't open the gate. `click` counts because screen readers activate controls with a synthesized click and no pointer or key event. `scroll` is not a signal (rendering crawlers scroll to load lazy content), and neither are `focus` and `focusin` (a script's `element.focus()` fires trusted ones).
- **Ungated** (`UNGATED_EVENTS`): `$exception`, `$identify`, `$create_alias`, `$merge_dangerously`, `$set`, `$groupidentify` and `$snapshot` pass before a signal. A crash may be why there was no interaction, the identity events have merge semantics a re-capture would not reproduce, and session replay must not stall.
- **Replay**: on the first signal, deferred `whenHuman` callbacks run first, then each held event is re-captured under its own `uuid` with `skip_client_rate_limiting` and no `timestamp` (a stale timestamp would rewind the SDK's session). `filter` swaps the SDK's fresh copy for the held one, so the original timestamp, session and properties ship; a held event without `$pageview_id` takes the deferred pageview's.
- **Pageviews**: never let `filter` hold a `$pageview`; re-capturing one corrupts the SDK's `$prev_pageview_*` bookkeeping. Turn off automatic pageviews and capture them through `whenHuman`. The gate backdates such a pageview and adds the dwell before the signal back to the next event's `$prev_pageview_duration`.
- **Errors**: a `whenHuman` callback or replayed `capture` that throws does not stop the rest. Its error is rethrown from a microtask, so it reaches the page's global error handler.
- **Without `crypto.randomUUID`** (insecure origins, old browsers), a deferred capture is sent with the time it is sent.

### The trade-off

A visitor who lands and leaves without touching the page is never counted. That includes a screen reader user reading in browse mode (NVDA or JAWS browse mode, VoiceOver, TalkBack swipes) who never activates a control, since virtual-cursor reading fires none of the signals. In the data that population can't be told apart from a crawler, so the gate gives it up.

### Without JavaScript

Nothing is captured, so nothing is held.

## vue/agent-demo

```ts
import "@steamfield/ui/agent-demo/styles.css";
import { AgentDemo, StaticTranscript, useAgentDemo } from "@steamfield/ui/vue/agent-demo";
```

Also exported as types: `AgentDemoProps`, `AgentDemoSlots`, `AgentDemoSlotState`, `AgentDemoControlsMode`, `AgentDemoChrome`, `AgentDemoTranscript`, `AgentDemoLabels`, `AgentDemoGlyphs`, `AgentDemoLayout`, `AnnounceMode`, `ToolInfo`, `ToolIcon`, `ToolRegistry`, `ToolSlot`, `ToolCallContext`, `StaticTranscriptProps`, `StaticTranscriptSlots`, `AgentDemoControls`, `UseAgentDemoOptions`, `UseAgentDemoResult`.

The Vue binding renders the same elements, `data-part` values, ARIA and text as `react/agent-demo` (a contract test holds the two together), so `agent-demo/styles.css`, the styling hooks and the no-JS behavior above apply unchanged. It needs `vue` `^3.5`.

### `useAgentDemo(script, options?)`

The composable behind `AgentDemo`; call it in `setup`. `script` and `options` may each be a value, a ref or a getter, so a component can pass its props through reactively. The options are React's `useAgentDemo` options (`scriptKey`, `timing`, `seed`, `composer`, `tools`, `finalPolicy`, `beforeStart`, `autoStart`, `threshold`, `rootMargin`, `leaveGraceMs`, `motion`, `reducedPolicy`, `speed`, `onStepStart`, `onComplete`), plus two for decks:

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `position` | `MaybeRefOrGetter<{ ms } \| { click } \| undefined>` | none | Click mode: the view follows this position, no clock runs and no controls show |
| `active` | `MaybeRefOrGetter<boolean \| undefined>` | always active | Whether the slide is on screen. Each change from inactive to active bumps `playCount` |

The result holds refs and computed values: `view`, `ready`, `started`, `playing`, `paused`, `reduced`, `complete`, `animating`, `mode` (`"static"` before mount, then `"live"`), `speed`, `turn`, `timeline`, `clickMode` (whether `position` is set) and `playCount`, plus `controls` (`play`, `pause`, `toggle`, `replay`, `seek(ms)`, `cancel`, `setSpeed(n)`, as in React) and `el`, the template ref for the element whose visibility gates playback. `el` follows the same rules as React's `ref` (see `usePlayback`): before an element is bound, autoStart waits and no callbacks fire (`play()` still runs, counted as in view); an element bound later starts fresh; swapping one element for another keeps `elapsed`, `started`, `paused` and the speed; option changes start over at 0; unbinding keeps the gate, which reads as out of view. A slide re-entry (a `playCount` bump) also starts over, so the demo plays again when the presenter returns. Bind `playCount` as `:key` on the demo root so entrances replay when the presenter returns to the slide; `AgentDemo` does this.

```vue
<script setup lang="ts">
import { useAgentDemo } from "@steamfield/ui/vue/agent-demo";
import { script } from "./script";

const { el, view, controls, ready, playing } = useAgentDemo(script);
</script>

<template>
  <div ref="el">
    <p v-for="entry in view.entries" :key="entry.index">{{ entry.step.kind }}</p>
    <button v-if="ready" type="button" @click="controls.toggle">{{ playing ? "Pause" : "Play" }}</button>
  </div>
</template>
```

#### Slidev

The binding imports nothing from `@slidev/*`. To follow a deck's clicks, pass the click index as `position` and the slide's visibility as `active`:

```ts
import { useIsSlideActive, useSlideContext } from "@slidev/client";
const { $clicks } = useSlideContext();
const demo = useAgentDemo(script, { position: () => ({ click: $clicks.value }), active: useIsSlideActive() });
```

With `AgentDemo`, pass the same values as props: `<AgentDemo :script="script" :position="{ click: $clicks }" :active="isActive" />`, where `isActive` is `useIsSlideActive()`. `clickCount(script)` from `sequencer` gives the number for the slide's `clicks` frontmatter.

### `<AgentDemo>`

Props are the composable's options plus the React component's display props, under the same names and defaults: `script` (required), `layout`, `labels`, `glyphs`, `tools`, `controls` (`"inline" | "full" | "none"`), `header` (a string; the `header` slot takes markup), `chrome` (`AgentDemoChrome`, with `className` for the window root), `collapsible`, `transcript` (`AgentDemoTranscript`), `announce` and `privacyClassName`. `labels.working` works as in React. `position` and `active` take plain values here (Vue unwraps the ref for you). `class` and `style` fall through to the root. `@step-start` and `@complete` bind the `onStepStart` and `onComplete` options; they are props, not emits.

`ToolRegistry` icons may be a string, a VNode or a component.

Slots replace React's render props:

| Slot | Props | Meaning |
| --- | --- | --- |
| `toolCall` | `ToolCallContext` | Replaces a whole tool card. Render nothing (or only comments) to keep the default |
| `toolBody` | `ToolCallContext` | Renders a tool body (`custom` bodies, or any kind you override). Render nothing for the default |
| `stage` | `{ view }` | Content beside the transcript that follows the view, such as a live chart |
| `header` | none | Content at the top of the demo, before the controls |
| `controls` | `AgentDemoSlotState` | Your own controls in place of the built-in ones: `view`, `controls`, `started`, `playing`, `paused`, `complete`, `animating`, `speed`, `turn`, `timeline` as plain values |
| `composerStart` | none | React's `composerStart`: shown at the start of the composer, hidden from assistive tech |
| `submitIcon` | none | React's `submitIcon`: replaces `glyphs.submit` in the composer's submit key |

```vue
<AgentDemo :script="script" layout="chat" :tools="tools" @complete="onDone">
  <template #toolBody="{ step, mode }">
    <ResultChart v-if="step.body?.kind === 'custom' && mode === 'live'" :data="step.body.data" />
  </template>
</AgentDemo>
```

### `<StaticTranscript>`

The finished transcript with no playback, controls or composer, in the same parts and CSS. It reads no browser state, so it renders on the server and in print or PDF export. Props: `script` (required), `layout` (`"chat"`), `finalPolicy` (`"all"`), `labels`, `glyphs`, `tools`, `collapsible`, `transcript`, `privacyClassName`; slots `toolCall` and `toolBody`, called with `mode: "static"`. It sets `data-static` on the root.

### Without JavaScript

The same as React: the server render and the render before mount are `finalState(finalPolicy)` (the view at 0ms with `beforeStart: "start"`), controls show only once mounted, and reduced motion shows the final transcript. Click mode renders `stateAt` the given position on the server too.

## Gif (`@steamfield/ui/gif` & `@steamfield/ui/react/gif`)

A playback-gated, reduced-motion-aware video-as-GIF component (`<Gif />`) and a tree-shakeable curated catalog of contextual error and status MP4 clips (`GIF_COLLECTIONS`, `INLINE_ERROR_GIFS`, `GIF_THEME_META`, `pickGif`, `pickInlineGif`).

```tsx
import { pickGif } from "@steamfield/ui/gif";
import { Gif } from "@steamfield/ui/react/gif";
import "@steamfield/ui/gif/styles.css";

<Gif
  src={pickGif("network-error", { seed: "host-offline" })}
  fallback={<span>Offline</span>}
  className="h-28 w-44"
/>;
```

- **Subpaths**:
  - `@steamfield/ui/gif` (no peers): `GIF_COLLECTIONS`, `INLINE_ERROR_GIFS`, `GIF_THEME_META`, `pickGif(theme, { seed?, collections? })`, `pickInlineGif(kind)`.
  - `@steamfield/ui/react/gif` (`react` peer): `Gif` (`src`, `poster`, `fallback`, `reducedBehavior` (`"pause" | "fallback"`), `motion`, `rootMargin`, `active`, `restartOnActive`, `label`, `onDurationChange`, `onLoadStateChange`, `className`, `videoClassName`, `style`). Automatically renders `<video>` for `.mp4`/`.webm` and `<img>` for `.webp`/`.gif`. Importing `<Gif />` alone does not bundle `GIF_COLLECTIONS`.
  - `@steamfield/ui/gif/styles.css`: optional zero-specificity defaults inside `@layer sf` (`--sf-gif-radius`, `--sf-gif-bg`, `--sf-radius`, `--sf-surface`; parts `gif`, `gif-video`, `gif-image`, `gif-fallback`).
- **Accessibility & Offline**: Decorative (`aria-hidden="true"`) unless `label` is passed (`role="img"` + `aria-label`). Pauses automatically when out of view, when the tab hides, when `active={false}`, or when reduced motion is active (`reducedBehavior="pause"` or `"fallback"`). Swaps cleanly to `fallback` when offline or when media fails to load.

## Errors

The package throws one error on purpose, `LibraryError`, from `@steamfield/ui/script`. `error.code` is a `LibraryErrorCode` and `error.field` names the argument or option at fault, never its value. Anything else escaping a call is a bug.

| Code | When |
| --- | --- |
| `invalid_script` | A script is malformed: not an object, `steps` not an array, a missing or wrongly typed field (`field` is a path such as `steps[3].text`), a duplicate tool-call `id`, a `preTyped` that is not a prefix of `text` |
| `unsupported_step` | A step or tool-body `kind` that is unknown, or outside the `kinds` list passed to `validateScript` |
| `invalid_option` | An option has a bad value or an unknown key (`field` names it, such as `timing.gapMs`), or a position or policy is invalid |

```ts
import { isLibraryError } from "@steamfield/ui/script";

try {
  validateScript(json);
} catch (error) {
  if (isLibraryError(error)) console.error(error.code, error.field);
  else throw error;
}
```

Use `isLibraryError(error)` rather than `instanceof` when an app may have two copies of the package installed. Adding a code is a minor release; renaming or removing one is breaking.

## Versioning

The package is on 0.x: a minor version is a breaking change, and a patch is anything else. Pin `~0.x` (for example `"@steamfield/ui": "~0.3.0"`). Exports, props, options, `--sf-*` variables and `data-part` values are public API. Every change to them adds a changeset (`bunx changeset`); see [.changeset/README.md](.changeset/README.md).

## Development

Requirements: Bun at the version in `packageManager` (`bun@1.4.2`) and Node at the version in `.node-version` (`26.13.0`). `engines.node` is `>=22.18`.

```sh
bun install
```

| Script | What it does |
| --- | --- |
| `bun run build` | Build `dist/` with tsdown |
| `bun run typecheck` | `tsc` for the package, the tooling and the playground |
| `bun run lint` | `biome check .` |
| `bun run lint:package` | publint (strict) and Are the Types Wrong over the packed package |
| `bun run format` | `biome check --write .` |
| `bun run test` | `vitest run` |
| `bun run test:watch` | Vitest in watch mode |
| `bun run test:consumer` | Pack the package, install the tarball into a temporary copy of `tests/consumer/`, typecheck it and run it with Node |
| `bun run coverage` | `vitest run --coverage` |
| `bun run check` | The full gate: lint, typecheck, coverage, lint:package, test:consumer |
| `bun run clean` | Remove `dist`, `coverage` and tarballs |
| `bun run playground` | Vite dev server for the playground in `playground/` |
| `bun run playground:build` | Build the playground |
| `bun run playground:preview` | Serve the built playground |
| `bun run test:a11y` | Playwright browser and axe checks against the built playground |
| `bun run size` | `size-limit` budgets for each built subpath (`.size-limit.json`) |
| `bun run test:tree-shake` | Build the apps in `fixtures/tree-shake/` against `dist/` and check that unused siblings stay out of the bundle |

Run a single test file:

```sh
bun run test src/copy/enhance.test.ts
```

`prepack` builds `dist/` and `prepare` installs the git hooks (skipped when `CI` is set). Run `bun run build` before `size`, `test:tree-shake` and `lint:package`.

## Releasing

The package stays `"private": true` until the maintainer decides to publish. Releases are cut with Changesets: `bunx changeset version` bumps the version and writes the changelog from the pending changesets, and the maintainer then runs the publish themselves. Nothing is automated.
