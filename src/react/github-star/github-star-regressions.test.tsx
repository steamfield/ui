import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { GitHubStarButton } from "./github-star-button.tsx";

test("an href override still validates the repo", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(() => render(<GitHubStarButton repo="nope" href="/out" />)).toThrow(
    expect.objectContaining({ code: "invalid_option", field: "repo" }),
  );
});

test("icon false omits the icon part and the default mark ships its path", () => {
  const withMark = renderToStaticMarkup(<GitHubStarButton repo="o/n" />);
  expect(withMark).toContain("3.65-3.95 0-.88-.31-1.59");
  const { container } = render(<GitHubStarButton repo="o/n" icon={false} />);
  expect(container.querySelector('[data-part="github-star-icon"]')).toBeNull();
});

test("the unit follows a counted value with a space and the data attributes survive rest props", () => {
  render(<GitHubStarButton repo="o/n" stars={150} data-part="other" />);
  expect(screen.getByRole("link", { name: "Star 150 stars" }).dataset.part).toBe("github-star");
});
