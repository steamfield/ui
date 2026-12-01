// The star button's markup contract end to end: what React `GitHubStarButton` renders on the
// server is what `enhanceStarButtons` reads and updates, in every variant and with a note.
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { stubIdleCallback } from "../../../tests/helpers/dom.ts";
import { enhanceStarButtons } from "../../github-star/enhance.ts";
import { GitHubStarButton } from "./github-star-button.tsx";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

async function enhanced(element: ReactElement, count: number): Promise<HTMLAnchorElement> {
  localStorage.clear();
  const idle = stubIdleCallback();
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(element);
  document.body.append(host);
  const fetch = vi.fn(async () => new Response(JSON.stringify({ stargazers_count: count })));
  enhanceStarButtons(host, { fetch });
  idle.flush();
  await settle();
  expect(fetch).toHaveBeenCalledTimes(1);
  return host.querySelector("a") as HTMLAnchorElement;
}

function shown(link: HTMLAnchorElement) {
  const count = link.querySelector<HTMLElement>('[data-part="github-star-count"]');
  return {
    state: link.dataset.state,
    hidden: count?.hidden,
    value: link.querySelector('[data-part="github-star-value"]')?.textContent,
  };
}

test.each([
  ["compact", undefined],
  ["split", undefined],
  ["split", "If this saved you time, a star helps others find it."],
] as const)("the enhancer reveals a %s button's count (note: %s)", async (variant, note) => {
  const link = await enhanced(
    <GitHubStarButton repo="steamfield/rr" stars={40} variant={variant} note={note} />,
    1530,
  );
  expect(shown(link)).toEqual({ state: "counted", hidden: false, value: "1.5K" });
});

test("the enhancer reads the rendered threshold and locale", async () => {
  const under = await enhanced(
    <GitHubStarButton repo="o/n" stars={900} threshold={500} locale="de-DE" />,
    450,
  );
  expect(shown(under)).toEqual({ state: "uncounted", hidden: true, value: "" });
  const over = await enhanced(
    <GitHubStarButton repo="o/n" stars={null} threshold={500} locale="de-DE" />,
    48_900,
  );
  expect(shown(over)).toEqual({ state: "counted", hidden: false, value: "48.900" });
});
