// Site settings. Edit before publishing.
window.GRC_CONFIG = {
  // Repository on GitHub: used for "View on GitHub" links in the Data view.
  repoUrl: "__REPO__", // data/meta.json, filled in by engine/scripts/build.py
  name: "__NAME__",
  branch: "main",
  // This country's folder in the repository: reviews are added there.
  folder: "ua",
  // Preview: shows a "data under review, do not share" banner on every page. The published copy follows the switch
  // "indexing" in data/meta.json (engine/scripts/static_pages.py sets false for "index", true for "noindex"); this value is
  // what a build starts from.
  preview: true,
  // The risk scenarios: a build takes this from "scenarios" in data/meta.json.
  scenarios: true,
  // Language when the reader has not chosen one: "uk" or "en".
  defaultLang: "uk",
  // Example shown at the top of the guide (provision id + framework + control id).
  // Discussion per act on GitHub Discussions: after enabling Discussions (Settings → General → Features), set this to
  // the slug of the category for acts, e.g. "acts" or "general". false hides the links.
  discussions: false,
  heroExample: { provision: "ua-cmu-373-2006:p11", framework: "iso27001-2022", control: "A.8.15" },
};
