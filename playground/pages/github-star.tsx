import { enhanceStarButtons } from "@steamfield/ui/github-star";
import { CopyCommand } from "@steamfield/ui/react/copy";
import { GitHubStarButton } from "@steamfield/ui/react/github-star";
import { type CSSProperties, type ReactElement, useEffect, useRef, useState } from "react";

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
      <RefreshedSection />
    </>
  );
}

// A made-up repo, answered by a local fetch that waits a second, so the page never calls GitHub.
const DEMO_REPO = "steamfield/demo";
const DEMO_COUNTS = [80, 1530, 120_400];
const CACHE_KEY = `sf-github-star:v1:${DEMO_REPO}`;

function RefreshedSection(): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const [round, setRound] = useState(0);
  const [status, setStatus] = useState("Built with 80 stars; a cached count applies on load.");
  useEffect(() => {
    if (!root.current) return;
    const answer = DEMO_COUNTS[(round % (DEMO_COUNTS.length - 1)) + 1] ?? 0;
    const fetch = async (): Promise<Response> => {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      setStatus(`Fetched ${answer} stars and cached them.`);
      return new Response(JSON.stringify({ stargazers_count: answer }));
    };
    return enhanceStarButtons(root.current, { fetch });
  }, [round]);
  const refetch = (): void => {
    try {
      localStorage.removeItem(CACHE_KEY);
    } catch {
      // Blocked storage just means there was nothing cached.
    }
    setStatus("Cache cleared; fetching again.");
    setRound((value) => value + 1);
  };
  return (
    <section className="pg-section" aria-labelledby="gs-refresh">
      <h2 id="gs-refresh">Refreshed in the browser</h2>
      <p>
        Built with 80 stars, under the threshold. <code>enhanceStarButtons</code> fetches on idle (a
        fake one-second fetch here), caches the answer for six hours and writes it into both
        buttons. Reload the page and the cached count applies at once.
      </p>
      <div className="pg-row" ref={root} key={round}>
        <GitHubStarButton repo={DEMO_REPO} stars={DEMO_COUNTS[0]} />
        <GitHubStarButton repo={DEMO_REPO} stars={DEMO_COUNTS[0]} variant="split" />
      </div>
      <p>
        <output>{status}</output>{" "}
        <button type="button" onClick={refetch}>
          Clear the cache and fetch again
        </button>
      </p>
    </section>
  );
}
