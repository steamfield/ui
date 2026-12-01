// Imports only the framework-free github-star subpath. No React may reach the bundle, and nothing
// from the copy, tabs, reveal, consent or agent demo subpaths.
import { fetchStarCount, repoUrl, starButtonState } from "@steamfield/ui/github-star";

console.log(starButtonState({ stars: 1234 }), fetchStarCount("owner/name"), repoUrl("owner/name"));
