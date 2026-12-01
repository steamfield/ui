import { expect, test, vi } from "vitest";
import { fetchStarCount } from "./fetch.ts";

const invalid = (field: string) => expect.objectContaining({ code: "invalid_option", field });

function respond(body: unknown, status = 200) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return vi.fn(
    async (_url: string | URL | Request, _init?: RequestInit) => new Response(text, { status }),
  );
}

test("resolves the stargazer count from the repo endpoint", async () => {
  const fetch = respond({ stargazers_count: 1234, name: "rr" });
  await expect(fetchStarCount("steamfield/rr", { fetch })).resolves.toBe(1234);
  expect(fetch).toHaveBeenCalledTimes(1);
  const [url, init] = fetch.mock.calls[0] ?? [];
  expect(url).toBe("https://api.github.com/repos/steamfield/rr");
  expect(new Headers(init?.headers).get("accept")).toBe("application/vnd.github+json");
  expect(new Headers(init?.headers).has("authorization")).toBe(false);
});

test("sends the token as a bearer header only when given", async () => {
  const fetch = respond({ stargazers_count: 7 });
  await fetchStarCount("o/n", { fetch, token: "ghp_test" });
  const init = fetch.mock.calls[0]?.[1];
  expect(new Headers(init?.headers).get("authorization")).toBe("Bearer ghp_test");
});

test("passes the abort signal to fetch", async () => {
  const fetch = respond({ stargazers_count: 7 });
  const controller = new AbortController();
  await fetchStarCount("o/n", { fetch, signal: controller.signal });
  expect(fetch.mock.calls[0]?.[1]?.signal).toBe(controller.signal);
});

test.each([
  ["403 rate limit", respond({ message: "API rate limit exceeded" }, 403)],
  ["404", respond({ message: "Not Found" }, 404)],
  ["500", respond("oops", 500)],
  ["bad JSON", respond("{not json")],
  ["null body", respond("null")],
  ["array body", respond([{ stargazers_count: 5 }])],
  ["missing count", respond({ name: "rr" })],
  ["negative count", respond({ stargazers_count: -1 })],
  ["string count", respond({ stargazers_count: "1234" })],
  ["float count", respond({ stargazers_count: 12.5 })],
  ["unsafe count", respond({ stargazers_count: 2 ** 60 })],
  ["network error", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch")))],
  ["abort", vi.fn(async () => Promise.reject(new DOMException("Aborted", "AbortError")))],
])("resolves null on %s", async (_name, fetch) => {
  await expect(fetchStarCount("o/n", { fetch })).resolves.toBeNull();
});

test("an already aborted signal resolves null without asking GitHub", async () => {
  const fetch = respond({ stargazers_count: 7 });
  const controller = new AbortController();
  controller.abort();
  await expect(fetchStarCount("o/n", { fetch, signal: controller.signal })).resolves.toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});

test("uses the global fetch by default", async () => {
  const fetch = respond({ stargazers_count: 321 });
  vi.stubGlobal("fetch", fetch);
  await expect(fetchStarCount("o/n")).resolves.toBe(321);
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("resolves null when there is no fetch at all", async () => {
  vi.stubGlobal("fetch", undefined);
  await expect(fetchStarCount("o/n")).resolves.toBeNull();
});

test.each([
  ["owner", {}, "repo"],
  ["o/..", {}, "repo"],
  ["o/n", { token: "a\nb" }, "token"],
  ["o/n", { token: "a\rb" }, "token"],
  ["o/n", { token: "" }, "token"],
  ["o/n", { tokn: "x" }, "tokn"],
])("%s with %j rejects with invalid_option on %s", async (repo, options, field) => {
  await expect(fetchStarCount(repo, options as never)).rejects.toThrow(invalid(field));
});
