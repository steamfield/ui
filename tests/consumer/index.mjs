// A JavaScript user of the published package, with no types to lean on. scripts/consumer.ts runs
// it with Node after installing the packed tarball.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createConsentStore } from "@steamfield/ui/consent";
import { copyText } from "@steamfield/ui/copy";
import { pickGif, pickInlineGif } from "@steamfield/ui/gif";
import { fetchStarCount, starButtonState } from "@steamfield/ui/github-star";
import { isLibraryError, LibraryError } from "@steamfield/ui/script";

function check(condition, message) {
  if (!condition) throw new Error(`consumer (mjs): ${message}`);
}

check(isLibraryError(new LibraryError("invalid_option")), "LibraryError round trip");
check((await copyText("x")) === false, "copyText without a DOM");
check(pickGif("network-error", { seed: "js" }).endsWith(".mp4"), "pickGif");
check(pickInlineGif("network").endsWith(".mp4"), "pickInlineGif");
for (const [fn, field] of [
  [() => pickGif("bogus"), "theme"],
  [() => pickInlineGif("bogus"), "kind"],
]) {
  try {
    fn();
    check(false, `gif ${field} should throw`);
  } catch (error) {
    check(isLibraryError(error) && error.field === field, `gif ${field}`);
  }
}
// A misspelled or mistyped option fails loudly instead of being ignored.
for (const [options, field] of [
  [{ cookiename: "x" }, "cookiename"],
  [{ domain: ".example.com" }, "domain"],
  [{ maxAgeDays: "365" }, "maxAgeDays"],
]) {
  try {
    createConsentStore(options);
    check(false, `consent ${field} should throw`);
  } catch (error) {
    check(isLibraryError(error) && error.field === field, `consent ${field}`);
  }
}

// Only "exports" is reachable: there is no root entry and the build's files stay private.
for (const spec of ["@steamfield/ui", "@steamfield/ui/dist/copy/index.js"]) {
  const outcome = await import(spec).then(
    () => "resolved",
    (error) => error.code,
  );
  check(outcome === "ERR_PACKAGE_PATH_NOT_EXPORTED", `${spec} gave ${outcome}`);
}

// Every stylesheet subpath resolves to a file that shipped in the tarball, read from the installed
// package's own export map so a new stylesheet is covered without editing this file.
const { exports } = (await import("@steamfield/ui/package.json", { with: { type: "json" } }))
  .default;
const stylesheets = Object.keys(exports).filter((key) => key.endsWith(".css"));
check(stylesheets.length >= 7, `only ${stylesheets.length} stylesheet subpaths`);
for (const key of stylesheets) {
  const spec = `@steamfield/ui/${key.slice(2)}`;
  const url = import.meta.resolve(spec);
  check(url.endsWith(exports[key].slice(1)), `${spec} resolved to ${url}`);
  check(existsSync(fileURLToPath(url)), `${spec} resolved to ${url}, which is not in the package`);
}

console.log("consumer (mjs): ok");

// A repo or count of the wrong shape names its field, and so does a token that would break the header.
for (const [call, field] of [
  [() => starButtonState({ stars: "1234" }), "stars"],
  [() => starButtonState({ treshold: 10 }), "treshold"],
  [() => fetchStarCount("owner"), "repo"],
  [() => fetchStarCount("o/n", { token: "a\nb" }), "token"],
]) {
  try {
    await call();
    check(false, `github-star ${field} should throw`);
  } catch (error) {
    check(isLibraryError(error) && error.field === field, `github-star ${field}`);
  }
}
