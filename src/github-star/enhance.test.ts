import { beforeEach, expect, test, vi } from "vitest";
import { stubIdleCallback } from "../../tests/helpers/dom.ts";
import { enhanceStarButtons } from "./enhance.ts";

const invalid = (field: string) => expect.objectContaining({ code: "invalid_option", field });
const HOUR = 60 * 60 * 1000;

/** Server markup as `GitHubStarButton` renders it, without the icon. */
function button(repo: string, value: string | null, threshold = 100, locale = "en-US"): string {
  const state = value === null ? "uncounted" : "counted";
  return `<a href="https://github.com/${repo}" data-part="github-star" data-variant="compact" data-state="${state}" data-repo="${repo}" data-threshold="${threshold}" data-locale="${locale}"><span data-part="github-star-label">Star</span> <span data-part="github-star-count"${value === null ? " hidden" : ""}><span data-part="github-star-value">${value ?? ""}</span><span data-part="github-star-unit"> stars</span></span></a>`;
}

function mount(html: string): HTMLElement {
  const root = document.createElement("div");
  root.innerHTML = html;
  document.body.append(root);
  return root;
}

function view(link: Element) {
  const count = link.querySelector<HTMLElement>('[data-part="github-star-count"]');
  return {
    state: link.getAttribute("data-state"),
    hidden: count?.hidden,
    value: link.querySelector('[data-part="github-star-value"]')?.textContent,
  };
}

function respond(counts: Record<string, number | null>) {
  return vi.fn(async (url: string | URL | Request) => {
    const repo = String(url).replace("https://api.github.com/repos/", "");
    const count = counts[repo];
    if (count === undefined || count === null) return new Response("{}", { status: 404 });
    return new Response(JSON.stringify({ stargazers_count: count }), { status: 200 });
  });
}

/** Lets the fetch and json promises settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = "";
});

test("fetches on idle and updates the count in place", async () => {
  const idle = stubIdleCallback();
  const root = mount(button("steamfield/rr", "1.2K"));
  const fetch = respond({ "steamfield/rr": 1530 });
  enhanceStarButtons(root, { fetch });
  expect(fetch).not.toHaveBeenCalled();
  idle.flush();
  await settle();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(view(root.firstElementChild as Element)).toEqual({
    state: "counted",
    hidden: false,
    value: "1.5K",
  });
});

test("a count crossing the threshold upward reveals it", async () => {
  const idle = stubIdleCallback();
  const root = mount(button("o/n", null));
  enhanceStarButtons(root, { fetch: respond({ "o/n": 101 }) });
  idle.flush();
  await settle();
  expect(view(root.firstElementChild as Element)).toEqual({
    state: "counted",
    hidden: false,
    value: "101",
  });
});

test("a count falling under the element's own threshold hides it", async () => {
  const idle = stubIdleCallback();
  const root = mount(button("o/n", "600", 500));
  enhanceStarButtons(root, { fetch: respond({ "o/n": 499 }) });
  idle.flush();
  await settle();
  expect(view(root.firstElementChild as Element)).toEqual({
    state: "uncounted",
    hidden: true,
    value: "",
  });
});

test("uses the element's locale", async () => {
  const idle = stubIdleCallback();
  const root = mount(button("o/n", null, 100, "de-DE"));
  enhanceStarButtons(root, { fetch: respond({ "o/n": 48_900 }) });
  idle.flush();
  await settle();
  expect(view(root.firstElementChild as Element).value).toBe("48.900");
});

test("one fetch per repo across buttons, whatever the case", async () => {
  const idle = stubIdleCallback();
  const root = mount(
    button("steamfield/rr", null) + button("Steamfield/RR", null) + button("o/n", null),
  );
  const fetch = respond({ "steamfield/rr": 300, "Steamfield/RR": 300, "o/n": 200 });
  enhanceStarButtons(root, { fetch });
  idle.flush();
  await settle();
  expect(fetch).toHaveBeenCalledTimes(2);
  const values = [...root.querySelectorAll('[data-part="github-star-value"]')].map(
    (node) => node.textContent,
  );
  expect(values).toEqual(["300", "300", "200"]);
});

test("a fresh cached count applies at once without fetching", async () => {
  const idle = stubIdleCallback();
  vi.useFakeTimers({ toFake: ["Date"], now: 10 * HOUR });
  localStorage.setItem("sf-github-star:v1:o/n", JSON.stringify({ count: 777, at: 9 * HOUR }));
  const root = mount(button("o/n", null));
  const fetch = respond({ "o/n": 1 });
  enhanceStarButtons(root, { fetch });
  expect(view(root.firstElementChild as Element).value).toBe("777");
  idle.flush();
  await settle();
  expect(fetch).not.toHaveBeenCalled();
  expect(idle.pending()).toBe(0);
});

test("a stale cached count is refetched and the new count is cached", async () => {
  const idle = stubIdleCallback();
  vi.useFakeTimers({ toFake: ["Date"], now: 10 * HOUR });
  localStorage.setItem("sf-github-star:v1:o/n", JSON.stringify({ count: 777, at: 3 * HOUR }));
  const root = mount(button("o/n", null));
  const fetch = respond({ "o/n": 900 });
  enhanceStarButtons(root, { fetch });
  idle.flush();
  await settle();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(view(root.firstElementChild as Element).value).toBe("900");
  expect(JSON.parse(localStorage.getItem("sf-github-star:v1:o/n") ?? "null")).toEqual({
    count: 900,
    at: 10 * HOUR,
  });
});

test("ttlMs sets how long a cached count stays fresh", () => {
  stubIdleCallback();
  vi.useFakeTimers({ toFake: ["Date"], now: 10 * HOUR });
  localStorage.setItem("sf-github-star:v1:o/n", JSON.stringify({ count: 777, at: 9 * HOUR }));
  const root = mount(button("o/n", null));
  const fetch = respond({ "o/n": 1 });
  enhanceStarButtons(root, { fetch, ttlMs: HOUR / 2 });
  expect(view(root.firstElementChild as Element).state).toBe("uncounted");
});

test("a failed fetch leaves the server markup as rendered", async () => {
  const idle = stubIdleCallback();
  const html = button("o/n", "1.2K");
  const root = mount(html);
  enhanceStarButtons(root, { fetch: respond({}) });
  idle.flush();
  await settle();
  expect(root.innerHTML).toBe(html);
  expect(localStorage.getItem("sf-github-star:v1:o/n")).toBeNull();
});

test("save-data skips the network but still applies a cached count", () => {
  const idle = stubIdleCallback();
  vi.stubGlobal("navigator", { ...navigator, connection: { saveData: true } });
  vi.useFakeTimers({ toFake: ["Date"], now: 10 * HOUR });
  localStorage.setItem("sf-github-star:v1:a/b", JSON.stringify({ count: 555, at: 9 * HOUR }));
  const root = mount(button("a/b", null) + button("o/n", null));
  const fetch = respond({ "o/n": 300 });
  enhanceStarButtons(root, { fetch });
  idle.flush();
  expect(fetch).not.toHaveBeenCalled();
  expect(view(root.firstElementChild as Element).value).toBe("555");
});

test("falls back to a timeout without requestIdleCallback", async () => {
  vi.stubGlobal("requestIdleCallback", undefined);
  vi.stubGlobal("cancelIdleCallback", undefined);
  const root = mount(button("o/n", null));
  const fetch = respond({ "o/n": 400 });
  enhanceStarButtons(root, { fetch });
  expect(fetch).not.toHaveBeenCalled();
  await settle();
  await settle();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(view(root.firstElementChild as Element).value).toBe("400");
});

test("cleanup before idle cancels the fetch", () => {
  const idle = stubIdleCallback();
  const root = mount(button("o/n", null));
  const fetch = respond({ "o/n": 400 });
  const cleanup = enhanceStarButtons(root, { fetch });
  expect(idle.pending()).toBe(1);
  cleanup();
  expect(idle.pending()).toBe(0);
  idle.flush();
  expect(fetch).not.toHaveBeenCalled();
  expect(() => cleanup()).not.toThrow();
});

test("cleanup before the fallback timeout cancels it", async () => {
  vi.stubGlobal("requestIdleCallback", undefined);
  vi.stubGlobal("cancelIdleCallback", undefined);
  const root = mount(button("o/n", null));
  const fetch = respond({ "o/n": 400 });
  enhanceStarButtons(root, { fetch })();
  await settle();
  await settle();
  expect(fetch).not.toHaveBeenCalled();
});

test("cleanup during a fetch aborts it and leaves the DOM alone", async () => {
  const idle = stubIdleCallback();
  const root = mount(button("o/n", null));
  let signal: AbortSignal | undefined;
  const fetch = vi.fn(
    (_url: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((resolve) => {
        signal = init?.signal ?? undefined;
        setTimeout(() => resolve(new Response(JSON.stringify({ stargazers_count: 400 }))), 0);
      }),
  );
  const cleanup = enhanceStarButtons(root, { fetch });
  idle.flush();
  cleanup();
  expect(signal?.aborted).toBe(true);
  await settle();
  await settle();
  expect(view(root.firstElementChild as Element).state).toBe("uncounted");
});

test("buttons with a missing or invalid repo are skipped", async () => {
  const idle = stubIdleCallback();
  const root = mount(
    `<a data-part="github-star" data-state="uncounted"></a>${button("not-a-repo", null)}${button("o/..", null)}${button("o/n", null)}`,
  );
  const fetch = respond({ "o/n": 150 });
  expect(() => enhanceStarButtons(root, { fetch })).not.toThrow();
  idle.flush();
  await settle();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(view(root.lastElementChild as Element).value).toBe("150");
});

test("a bad data-threshold or data-locale falls back to the defaults", async () => {
  const idle = stubIdleCallback();
  const root = mount(
    button("o/n", null)
      .replace('data-threshold="100"', 'data-threshold="lots"')
      .replace('data-locale="en-US"', 'data-locale="not a locale!"'),
  );
  enhanceStarButtons(root, { fetch: respond({ "o/n": 1234 }) });
  idle.flush();
  await settle();
  expect(view(root.firstElementChild as Element).value).toBe("1.2K");
});

test("no buttons means no work", () => {
  const idle = stubIdleCallback();
  const fetch = respond({});
  enhanceStarButtons(mount("<p>nothing here</p>"), { fetch });
  expect(idle.pending()).toBe(0);
  expect(fetch).not.toHaveBeenCalled();
});

test.each([
  [{ ttlMs: -1 }, "ttlMs"],
  [{ ttlMs: Number.NaN }, "ttlMs"],
  [{ ttlMs: Number.POSITIVE_INFINITY }, "ttlMs"],
  [{ token: "x" }, "token"],
  [null, "options"],
])("%j throws invalid_option on %s", (options, field) => {
  expect(() => enhanceStarButtons(document, options as never)).toThrow(invalid(field));
});
