import { CopyCommand } from "@steamfield/ui/react/copy";
import { GitHubStarButton } from "@steamfield/ui/react/github-star";
import type { CSSProperties, ReactElement } from "react";

// The GitHub star button in both variants, at counts on each side of the threshold, inside a nav
// bar, a footer and a paragraph of content.

const REPO = "steamfield/rr";
const COUNTS = [0, 99, 100, 1234, 48_900];

const bar: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "1rem",
  padding: "0.75rem 1rem",
  border: "1px solid var(--sf-border)",
  borderRadius: "var(--sf-radius)",
};
const barLink: CSSProperties = { color: "inherit", textDecoration: "none" };

export function GitHubStarPage(): ReactElement {
  return (
    <>
      <h1>github-star</h1>
      <section className="pg-section" aria-labelledby="gs-counts">
        <h2 id="gs-counts">Both variants at 0, 99, 100, 1234 and 48,900 stars</h2>
        <p>Below the default threshold of 100 the button asks for a star without a number.</p>
        {(["compact", "split"] as const).map((variant) => (
          <div className="pg-row" key={variant}>
            {COUNTS.map((stars) => (
              <GitHubStarButton key={stars} repo={REPO} stars={stars} variant={variant} />
            ))}
          </div>
        ))}
      </section>
      <section className="pg-section" aria-labelledby="gs-nav">
        <h2 id="gs-nav">In a nav bar</h2>
        <nav aria-label="Example site" style={bar}>
          <a href="#docs" style={{ ...barLink, fontWeight: 600 }}>
            rr
          </a>
          <a href="#docs" style={barLink}>
            Docs
          </a>
          <a href="#changelog" style={barLink}>
            Changelog
          </a>
          <span style={{ marginInlineStart: "auto" }}>
            <GitHubStarButton repo={REPO} stars={1234} />
          </span>
        </nav>
      </section>
      <section className="pg-section" aria-labelledby="gs-footer">
        <h2 id="gs-footer">In a footer</h2>
        <footer style={{ ...bar, justifyContent: "space-between", color: "var(--sf-muted)" }}>
          <span>rr, MIT licensed</span>
          <GitHubStarButton repo={REPO} stars={1234} variant="split" />
        </footer>
      </section>
      <section className="pg-section" aria-labelledby="gs-content">
        <h2 id="gs-content">In a content body, after the install command</h2>
        <p>Install rr with one command:</p>
        <CopyCommand id="gs-install" command="brew install steamfield/tap/rr" />
        <p>
          <GitHubStarButton
            repo={REPO}
            stars={1234}
            variant="split"
            note="If this saved you time, a star helps others find it."
          />
        </p>
      </section>
      <section className="pg-section" aria-labelledby="gs-custom">
        <h2 id="gs-custom">Custom labels and a threshold of 10</h2>
        <div className="pg-row">
          <GitHubStarButton
            repo={REPO}
            stars={9}
            threshold={10}
            labels={{ star: "Star on GitHub", unit: "GitHub stars" }}
          />
          <GitHubStarButton
            repo={REPO}
            stars={12}
            threshold={10}
            labels={{ star: "Star on GitHub", unit: "GitHub stars" }}
          />
          <GitHubStarButton
            repo={REPO}
            stars={12}
            threshold={10}
            variant="split"
            labels={{ star: "Star on GitHub", unit: "GitHub stars" }}
          />
        </div>
      </section>
    </>
  );
}
