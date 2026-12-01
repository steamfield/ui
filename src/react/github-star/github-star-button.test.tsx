import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { GitHubStarButton } from "./github-star-button.tsx";

const invalid = (field: string) => expect.objectContaining({ code: "invalid_option", field });

function part(root: ParentNode, name: string): HTMLElement | null {
  return root.querySelector(`[data-part="${name}"]`);
}

test("a counted button renders the markup contract", () => {
  render(<GitHubStarButton repo="steamfield/rr" stars={1234} />);
  const link = screen.getByRole("link", { name: "Star 1.2K stars" });
  expect(link.getAttribute("href")).toBe("https://github.com/steamfield/rr");
  expect(link.dataset).toMatchObject({
    part: "github-star",
    variant: "compact",
    state: "counted",
    repo: "steamfield/rr",
    threshold: "100",
    locale: "en-US",
  });
  expect(part(link, "github-star-icon")?.getAttribute("aria-hidden")).toBe("true");
  expect(part(link, "github-star-icon")?.querySelector("svg")).not.toBeNull();
  expect(part(link, "github-star-label")?.textContent).toBe("Star");
  const count = part(link, "github-star-count");
  expect(count?.hidden).toBe(false);
  expect(part(link, "github-star-value")?.textContent).toBe("1.2K");
  expect(part(link, "github-star-unit")?.textContent).toBe(" stars");
});

test.each([
  [99, undefined],
  [null, undefined],
  [undefined, undefined],
  [499, 500],
])("stars %s at threshold %s renders uncounted with the count hidden", (stars, threshold) => {
  render(<GitHubStarButton repo="o/n" stars={stars} threshold={threshold} />);
  const link = screen.getByRole("link", { name: "Star" });
  expect(link.dataset.state).toBe("uncounted");
  expect(link.dataset.threshold).toBe(String(threshold ?? 100));
  const count = part(link, "github-star-count");
  expect(count?.hidden).toBe(true);
  expect(part(link, "github-star-value")?.textContent).toBe("");
});

test("split variant, custom labels, locale and a lower threshold", () => {
  render(
    <GitHubStarButton
      repo="o/n"
      stars={48_900}
      threshold={10}
      variant="split"
      locale="de-DE"
      labels={{ star: "Mit Stern", unit: "Sterne" }}
    />,
  );
  const link = screen.getByRole("link", { name: "Mit Stern 48.900 Sterne" });
  expect(link.dataset).toMatchObject({ variant: "split", threshold: "10", locale: "de-DE" });
});

test("a custom icon replaces the mark, and null removes the icon part", () => {
  const { unmount } = render(
    <GitHubStarButton repo="o/n" icon={<i data-testid="custom-icon" />} />,
  );
  const link = screen.getByRole("link");
  expect(part(link, "github-star-icon")?.querySelector("svg")).toBeNull();
  expect(screen.getByTestId("custom-icon")).toBeTruthy();
  unmount();
  render(<GitHubStarButton repo="o/n" icon={null} />);
  expect(part(screen.getByRole("link"), "github-star-icon")).toBeNull();
});

test("href overrides the repo link", () => {
  render(<GitHubStarButton repo="o/n" href="/out?to=github" />);
  expect(screen.getByRole("link").getAttribute("href")).toBe("/out?to=github");
});

test("other anchor props reach the link", async () => {
  const onClick = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
  render(
    <GitHubStarButton
      repo="o/n"
      target="_blank"
      rel="noopener"
      className="nav-star"
      title="GitHub"
      onClick={onClick}
    />,
  );
  const link = screen.getByRole("link");
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toBe("noopener");
  expect(link.className).toBe("nav-star");
  expect(link.getAttribute("title")).toBe("GitHub");
  await userEvent.click(link);
  expect(onClick).toHaveBeenCalledTimes(1);
});

test("a note wraps the button and the note in a group, outside the link", () => {
  const { container } = render(
    <GitHubStarButton repo="o/n" stars={500} variant="split" note="If rr saved you time." />,
  );
  const group = part(container, "github-star-group");
  expect(group).not.toBeNull();
  const note = part(group as HTMLElement, "github-star-note");
  expect(note?.textContent).toBe("If rr saved you time.");
  expect(note?.closest("a")).toBeNull();
  expect(screen.getByRole("link", { name: "Star 500 stars" }).parentElement).toBe(group);
});

test("without a note there is no group wrapper", () => {
  const { container } = render(<GitHubStarButton repo="o/n" />);
  expect(part(container, "github-star-group")).toBeNull();
  expect(container.firstElementChild?.getAttribute("data-part")).toBe("github-star");
});

test("re-rendering with a new count updates state and value", () => {
  const { rerender } = render(<GitHubStarButton repo="o/n" stars={50} />);
  expect(screen.getByRole("link").dataset.state).toBe("uncounted");
  rerender(<GitHubStarButton repo="o/n" stars={2500} />);
  const link = screen.getByRole("link", { name: "Star 2.5K stars" });
  expect(link.dataset.state).toBe("counted");
  rerender(<GitHubStarButton repo="o/n" stars={2500} threshold={5000} />);
  expect(screen.getByRole("link").dataset.state).toBe("uncounted");
  expect(part(screen.getByRole("link"), "github-star-count")?.hidden).toBe(true);
  rerender(<GitHubStarButton repo="o/n" stars={2500} threshold={5000} variant="split" />);
  expect(screen.getByRole("link").dataset.variant).toBe("split");
});

test("server rendering produces the same contract with no client code", () => {
  const html = renderToStaticMarkup(
    <GitHubStarButton repo="steamfield/rr" stars={1234} variant="split" />,
  );
  const host = document.createElement("div");
  host.innerHTML = html;
  const link = part(host, "github-star") as HTMLAnchorElement;
  expect(link.getAttribute("href")).toBe("https://github.com/steamfield/rr");
  expect(link.dataset).toMatchObject({ state: "counted", variant: "split", repo: "steamfield/rr" });
  expect(part(link, "github-star-value")?.textContent).toBe("1.2K");
  expect(part(link, "github-star-count")?.hasAttribute("hidden")).toBe(false);
  const uncounted = renderToStaticMarkup(<GitHubStarButton repo="o/n" stars={3} />);
  host.innerHTML = uncounted;
  expect(part(host, "github-star-count")?.hasAttribute("hidden")).toBe(true);
});

test.each([
  [{ repo: "nope" }, "repo"],
  [{ repo: "o/n", stars: -1 }, "stars"],
  [{ repo: "o/n", threshold: -5 }, "threshold"],
  [{ repo: "o/n", variant: "big" }, "variant"],
  [{ repo: "o/n", stars: 500, locale: "not a locale!" }, "locale"],
])("%j throws invalid_option on %s", (props, field) => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(() =>
    render(<GitHubStarButton {...(props as Parameters<typeof GitHubStarButton>[0])} />),
  ).toThrow(invalid(field));
});
