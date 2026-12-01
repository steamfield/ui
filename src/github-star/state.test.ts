import { describe, expect, test } from "vitest";
import {
  checkVariant,
  formatStarCount,
  parseRepo,
  repoKey,
  repoUrl,
  starButtonState,
} from "./state.ts";

const invalid = (field: string) => expect.objectContaining({ code: "invalid_option", field });

describe("starButtonState", () => {
  test.each([
    [{ stars: 99 }, { state: "uncounted", value: null }],
    [{ stars: 100 }, { state: "counted", value: "100" }],
    [{ stars: 1234 }, { state: "counted", value: "1.2K" }],
    [{ stars: 48_900 }, { state: "counted", value: "48.9K" }],
    [{ stars: 1_250_000 }, { state: "counted", value: "1.3M" }],
    [{ stars: null }, { state: "uncounted", value: null }],
    [{}, { state: "uncounted", value: null }],
    [
      { stars: 0, threshold: 0 },
      { state: "counted", value: "0" },
    ],
    [
      { stars: 5, threshold: 5 },
      { state: "counted", value: "5" },
    ],
    [
      { stars: 1234, locale: "de-DE" },
      { state: "counted", value: "1234" },
    ],
    [
      { stars: 48_900, locale: "de-DE" },
      { state: "counted", value: "48.900" },
    ],
  ])("%j shows %j", (options, view) => {
    expect(starButtonState(options)).toEqual(view);
  });

  test.each([
    [{ stars: -1 }, "stars"],
    [{ stars: 1.5 }, "stars"],
    [{ stars: Number.NaN }, "stars"],
    [{ stars: Number.POSITIVE_INFINITY }, "stars"],
    [{ stars: "12" }, "stars"],
    [{ threshold: -1 }, "threshold"],
    [{ threshold: Number.NaN }, "threshold"],
    [{ stars: 500, locale: "not a locale!" }, "locale"],
    [{ stars: 5, locale: "not a locale!" }, "locale"],
    [{ stars: 5, treshold: 1 }, "treshold"],
    [null, "options"],
  ])("%j throws invalid_option on %s", (options, field) => {
    expect(() => starButtonState(options as never)).toThrow(invalid(field));
  });
});

describe("parseRepo", () => {
  test.each(["owner/name", "steamfield/rr", "tryopendata/open-chart", "a_b/c.d"])(
    "accepts %s",
    (repo) => {
      expect(parseRepo(repo)).toBe(repo);
    },
  );

  test.each([
    "owner",
    "owner/name/extra",
    "",
    "a b/c",
    " owner/name",
    "owner/name ",
    "./name",
    "owner/..",
    "owner\\name",
    "owner/na\\me",
    "/name",
    "owner/",
    42,
    null,
  ])("rejects %j", (repo) => {
    expect(() => parseRepo(repo)).toThrow(invalid("repo"));
  });
});

test("repoUrl links to the repo page", () => {
  expect(repoUrl("steamfield/rr")).toBe("https://github.com/steamfield/rr");
  expect(() => repoUrl("nope")).toThrow(invalid("repo"));
});

test("repoKey ignores case, so one repo has one cache entry", () => {
  expect(repoKey("Steamfield/RR")).toBe(repoKey("steamfield/rr"));
});

test("checkVariant accepts the two variants only", () => {
  expect(checkVariant("compact")).toBe("compact");
  expect(checkVariant("split")).toBe("split");
  expect(() => checkVariant("big")).toThrow(invalid("variant"));
});

test("formatStarCount rounds to one decimal", () => {
  expect(formatStarCount(999)).toBe("999");
  expect(formatStarCount(999_999)).toBe("1M");
});

test.each([-1, Number.NaN, 1.5, Number.POSITIVE_INFINITY, null, "12"])(
  "formatStarCount rejects %j",
  (stars) => {
    expect(() => formatStarCount(stars as never)).toThrow(invalid("stars"));
  },
);
