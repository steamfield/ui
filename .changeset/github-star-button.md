---
"@steamfield/ui": minor
---

Add a GitHub star button. `@steamfield/ui/github-star` exports `starButtonState`, `formatStarCount`, `repoUrl`, `fetchStarCount` (resolves a repo's star count or `null`, never rejecting on network or API failures) and `enhanceStarButtons` (refreshes built counts in the browser on idle, one request per repo, cached in localStorage for six hours), and `@steamfield/ui/react/github-star` exports `GitHubStarButton` in `compact` and `split` variants. The count shows only at or above a threshold (default 100). Styles are in `@steamfield/ui/github-star/styles.css`, themed through `--sf-github-star-*` and the base `--sf-*` tokens, with parts `github-star`, `github-star-group`, `github-star-icon`, `github-star-label`, `github-star-count`, `github-star-value`, `github-star-unit` and `github-star-note`.
