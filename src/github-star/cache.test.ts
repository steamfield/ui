import { beforeEach, expect, test, vi } from "vitest";
import { readCachedCount, writeCachedCount } from "./cache.ts";

const TTL = 6 * 60 * 60 * 1000;
const KEY = "sf-github-star:v1:steamfield/rr";

beforeEach(() => {
  localStorage.clear();
});

test("a count read back within the TTL is returned", () => {
  writeCachedCount("steamfield/rr", 1234, 1_000);
  expect(localStorage.getItem(KEY)).toBe(JSON.stringify({ count: 1234, at: 1_000 }));
  expect(readCachedCount("steamfield/rr", 1_000, TTL)).toBe(1234);
  expect(readCachedCount("steamfield/rr", 1_000 + TTL - 1, TTL)).toBe(1234);
});

test("a count at or past the TTL is stale", () => {
  writeCachedCount("steamfield/rr", 1234, 1_000);
  expect(readCachedCount("steamfield/rr", 1_000 + TTL, TTL)).toBeNull();
  expect(readCachedCount("steamfield/rr", 1_000 + TTL * 2, TTL)).toBeNull();
});

test("a count stored in the future is ignored", () => {
  writeCachedCount("steamfield/rr", 1234, 5_000);
  expect(readCachedCount("steamfield/rr", 1_000, TTL)).toBeNull();
});

test("the key ignores repo case", () => {
  writeCachedCount("Steamfield/RR", 77, 1_000);
  expect(readCachedCount("steamfield/rr", 1_000, TTL)).toBe(77);
});

test("nothing stored reads null", () => {
  expect(readCachedCount("steamfield/rr", 1_000, TTL)).toBeNull();
});

test.each([
  "not json",
  "null",
  "[]",
  JSON.stringify({ count: -1, at: 1_000 }),
  JSON.stringify({ count: 1.5, at: 1_000 }),
  JSON.stringify({ count: "5", at: 1_000 }),
  JSON.stringify({ count: 5 }),
  JSON.stringify({ count: 5, at: "1000" }),
])("a malformed entry %s reads null", (stored) => {
  localStorage.setItem(KEY, stored);
  expect(readCachedCount("steamfield/rr", 1_000, TTL)).toBeNull();
});

test("storage that throws reads null and writes nothing, without throwing", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("blocked", "SecurityError");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("full", "QuotaExceededError");
  });
  expect(() => writeCachedCount("steamfield/rr", 5, 1_000)).not.toThrow();
  expect(readCachedCount("steamfield/rr", 1_000, TTL)).toBeNull();
});

test("a localStorage getter that throws counts as no storage", () => {
  vi.stubGlobal("localStorage", undefined);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("blocked", "SecurityError");
    },
  });
  expect(() => writeCachedCount("steamfield/rr", 5, 1_000)).not.toThrow();
  expect(readCachedCount("steamfield/rr", 1_000, TTL)).toBeNull();
});

test("missing localStorage reads null", () => {
  vi.stubGlobal("localStorage", undefined);
  expect(() => writeCachedCount("steamfield/rr", 5, 1_000)).not.toThrow();
  expect(readCachedCount("steamfield/rr", 1_000, TTL)).toBeNull();
});
