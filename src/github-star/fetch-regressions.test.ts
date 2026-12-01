import { expect, test, vi } from "vitest";
import { readCachedCount, writeCachedCount } from "./cache.ts";
import { fetchStarCount } from "./fetch.ts";

const invalid = (field: string) => expect.objectContaining({ code: "invalid_option", field });

test("rejects before asking GitHub when an option is invalid", async () => {
  const fetch = vi.fn(async () => new Response(JSON.stringify({ stargazers_count: 1 })));
  await expect(fetchStarCount("o/n", { fetch, token: 5 as never })).rejects.toThrow(
    invalid("token"),
  );
  await expect(fetchStarCount("o/n", "x" as never)).rejects.toThrow(invalid("options"));
  await expect(fetchStarCount("o/n", { fetch, extra: 1 } as never)).rejects.toThrow(
    invalid("extra"),
  );
  expect(fetch).not.toHaveBeenCalled();
});

test("accepts a count of zero", async () => {
  const fetch = vi.fn(async () => new Response(JSON.stringify({ stargazers_count: 0 })));
  await expect(fetchStarCount("o/n", { fetch })).resolves.toBe(0);
});

test("the cache rejects an invalid repo instead of using a shared key", () => {
  expect(() => writeCachedCount("nope", 1, 1_000)).toThrow(invalid("repo"));
  expect(() => readCachedCount("nope", 1_000, 1_000)).toThrow(invalid("repo"));
});
