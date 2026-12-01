// The star button's markup contract. React `GitHubStarButton` renders it and
// `enhanceStarButtons` updates it, so both take the part names from here. The button also carries
// `data-repo`, `data-threshold` and `data-locale`, which src/react/github-star/markup-contract.test.tsx
// checks end to end.

/** The link. */
export const STAR_BUTTON_PART = "github-star";
/** The count wrapper, `hidden` while the button is uncounted. */
export const STAR_COUNT_PART = "github-star-count";
/** The formatted number inside the count wrapper. */
export const STAR_VALUE_PART = "github-star-value";
