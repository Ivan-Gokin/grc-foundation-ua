# Findability audit: search engines and AI agents

Audit of 2026-12-10, branch `feature/findability` (issues #94, #95, #96). It covers what a crawler, an AI agent or a script sees when it makes a plain HTTP request to the site, and what Google needs to index the site and list its data.

**Коротко українською.** Сайт — односторінковий застосунок на JavaScript з хеш-маршрутами, тож без JavaScript ні пошуковик, ні ШІ-агент не бачили нічого, крім заглушки. У цій гілці додано статичні сторінки актів (`laws/`, `en/laws/`) з постійним якорем для кожного положення, `llms.txt`, `sitemap.xml`, `robots.txt`, посилання в `noscript`, Open Graph, канонічні адреси, schema.org (`Dataset` на головній, `Legislation` на сторінках актів) і посилання на стрічки Atom у `<head>`. Індексацію вмикає одне поле `"indexing"` у `ua/data/meta.json` (з 27.12.2026 `index`). Що лишилося зробити, зокрема на запуску, — у розділі «Що лишилося».

## State on 2026-12-27: the site is open

The owner opened the site to search engines on 27 December 2026. It now stands at the root of its host, so `robots.txt` and `llms.txt` are where crawlers look for them. The tables below describe the audit of 10 December; this section wins where they differ.

| Area | Before | Now |
|---|---|---|
| Titles and descriptions | The 19 pages of the site shared one title and one description. | Each has its own (`ua/site/pages.json`); the build fails on a missing or repeated title. |
| Text without JavaScript | "Loading data…" on every page but the act pages. | The start page, the guides and every other page carry their text in the HTML. The script replaces it once the data has loaded. |
| Guides | Only inside the application. | Pages of their own: `read/<slug>/` and `en/read/<slug>/`, with `TechArticle` markup; an English start page at `en/`. |
| robots.txt | At a project path, where no crawler looks. | At the host root; allows everyone, AI crawlers too, and names the sitemap and `llms.txt`. |
| Pages empty without a choice | Indexed like the rest. | `mapping`, `text`, `review`, `inbox` carry `noindex` and are not in the sitemap. |
| Shared links | No picture. | `og:image` 1200×630, Ukrainian and English. |
| Page weight (start page, gzipped) | About 1.8 MB. | About 1.1 MB: the long texts of provisions and mappings load only on pages that show them. |
| First text on a slow phone (1.6 Mbit/s, CPU ×4) | About 12 s. | 1.3 s; the application is ready in about 9 s. |

**For the owner, by hand:** add `https://isms-kreslenyk.github.io/` as a URL-prefix property in Google Search Console and in Bing Webmaster Tools, submit `sitemap.xml` in both, and run the Rich Results Test on the start page and one act page. Recommendations 1, 4 and 5 below are done apart from that; 2, 6 and 7 are open.

## The indexing switch

`ua/data/meta.json` → `"indexing"`:

| | `noindex` | `index` (now, since 2026-12-27) |
|---|---|---|
| `<meta name="robots">` on `index.html` and every static page | `noindex, nofollow` | removed |
| preview banner (`preview` in the published `ua/site/config.js`; static pages) | on | off |
| `robots.txt` | `Disallow: /`, no Sitemap line | `Allow: /` and `Sitemap: <site>sitemap.xml` |
| `sitemap.xml` | built, not advertised | built and named in `robots.txt` |
| `llms.txt` | built, with a pre-release note | built |

`engine/scripts/static_pages.py` applies it during `engine/scripts/build.py`; `engine/scripts/validate.py` rejects any other value. `404.html` keeps `noindex` in both states (it is an error page).

## What was checked and found

| Area | Before this branch | Now |
|---|---|---|
| Content without JavaScript | Only `<noscript>`: "data is in ua/data/ of the repository", no link. Everything else is rendered by `app.js`. | `noscript` links the act pages, `llms.txt` and the data files, and names `provisions.csv` + `mappings.csv` as the format for analysis. 674 static act pages (337 acts × uk/en) and 2 indexes, no JavaScript. |
| Hash routing (`#/sources`, `#/mapping?…`, `#/text?…`) | Search engines treat every route as the home page; none of the routes can be indexed or shared as a page of its own. | Unchanged in the SPA (by design). The static pages give each act a real URL and each provision a stable anchor: `laws/<source_id>/#<code>`. The SPA shows that address with a copy button on the mapping page, review cards, the controls lists, the gaps list, the text page and in the register. |
| Addresses since 2026-12-27 | Every page has an address of its own (`/craft`, `/sources`), a copy of the same shell with its own canonical link; what the reader chose stays after `#` and is never sent to the server. | Done; the old `#/…` addresses still open the same place. |
| Titles per route | `setTitle` is called by most views: Acts, Controls, Methodology, About, Contribute, Guide, Scenarios, Translations, Text, Mapping, Review, Updates (`#/subscribe`), SoA steps. Home and unknown routes keep the site title. Unknown routes fall back to Home, with no "not found" page. | Unchanged; adequate for a hash SPA. Static pages have their own `<title>`: `<act>: положення і заходи ISO/IEC 27001, NIST CSF 2.0 — Кресленик`. |
| Meta description | One static description for the whole SPA. | Unchanged for the SPA; each static page has its own (act reference, number of mapped provisions, the act's description). |
| Canonical | None. | `index.html` → the site URL (added by the build from `site_url`); each static page → itself. |
| hreflang | None. The SPA switches language with `?lang=` inside the hash, which crawlers cannot see. | Static pages: `uk`, `en` and `x-default` (uk) alternates, also in `sitemap.xml` (`xhtml:link`). The SPA has none (no crawlable language URLs). |
| Open Graph / Twitter cards | None: a shared link showed no title or description. | `og:type`, `og:site_name`, `og:title`, `og:description`, `og:url`, `og:locale` (+ alternate), `twitter:card=summary` on `index.html` and every static page. No `og:image` (see below). |
| Structured data | None in HTML (`data/eli.jsonld` exists, but nothing points to it). | `index.html`: schema.org `WebSite` + `Dataset` (name, description, version, dateModified, licence CC BY 4.0, creator, keywords, spatial coverage, `isAccessibleForFree`, 10 `DataDownload` distributions: CSV, JSON, XLSX, JSON-LD, OSCAL, packs, CISO Assistant). Act pages: `WebPage` (with `BreadcrumbList`) about a `Legislation` node (name, identifier, date, type, jurisdiction, legal force, passed by, official URL, ELI as `sameAs`, provisions as `hasPart`). Index pages: `CollectionPage`. `<link rel="alternate" type="application/ld+json">` to `data/eli.jsonld`. |
| Google Dataset Search eligibility | Not eligible: no `Dataset` markup. | Eligible once indexing is on: the markup is in the static `<head>` of `index.html`, so it does not need JavaScript. Check it with the Rich Results Test after launch. |
| datapackage.json discoverability | Listed only on the Methodology page (rendered by JavaScript). | Linked from `noscript`, `llms.txt`, README, the act pages' footer, and `<link rel="describedby">` in `index.html`. |
| Atom feeds | 172 feeds (`feeds/laws/<lang>/<sector>.xml`, `feeds/scenarios/…`), listed only on the Updates page (JavaScript). Feeds themselves are fine: absolute URLs, `rel="self"`. | `<link rel="alternate" type="application/atom+xml">` for the four "all" feeds in `index.html` and for the laws feed on every static page, so browsers and feed readers auto-discover them. |
| robots.txt / sitemap.xml | Neither existed. | Both generated, following the switch. `sitemap.xml`: 677 URLs (home, 2 indexes, 674 act pages) with `lastmod` (the latest mapping date of the act, else the data date). |
| **robots.txt location** | — | **GitHub Pages project sites live under a path** (`ivan-gokin.github.io/grc-foundation-ua/`). Crawlers read `robots.txt` only at the host root, `https://ivan-gokin.github.io/robots.txt`, which returns 404 today. So the generated `robots.txt` is informational: the `noindex` meta tags are what actually keeps the site out, and at launch the sitemap must be submitted in Search Console (see below). |
| llms.txt | None. | `llms.txt` at the site root (`<site>/llms.txt`, i.e. under the project path; the llms.txt proposal allows sub-paths): what the project is, status (AI drafts, «ШІ (не вичитано)»), data model with key fields, join example (pandas, SQL), how applicability works, permanent provision URLs, links to every format, licence. About 9 KB; no `llms-full.txt` (the full data is already one fetch away as CSV). |
| 404 behaviour | GitHub Pages serves `404.html` with HTTP 404 for any unknown path; its script turns the project's ELI IRIs (`/eli/ua/...`) into `#/sources?act=…`. So **every ELI IRI in `eli.jsonld` answers HTTP 404** to a crawler (checked: `/eli/ua/vru/law/2017/2163-viii` → 404). | Unchanged (see recommendations). The act pages carry the ELI as `sameAs` and link it. |
| Page weight | SPA home: 52 requests, about 17.7 MB uncompressed (about 3.1 MB gzipped). Most of it is data: `data/site/mapping_texts.csv` (9.2 MB, 1.5 MB gzipped) is loaded in the background on every route (`ensureTexts()` at boot), plus `data/site/provisions.csv` (4.8 MB) and `provision_notes.csv` (1.4 MB). `site.css` is 134 KB. | Unchanged in the SPA (see recommendations). A static act page is 13 requests; the largest (NBU Resolution No. 64) is 476 KB of HTML (61 KB gzipped) plus the cached CSS and fonts. |
| Accessibility basics that affect crawling | `<html lang>` set (and switched by the SPA), skip link, one `h1` per view with focus moved to it, no images without `alt`. One overflow found at 390 px: code blocks on Methodology (new in this branch) — fixed. | Static pages: `lang` per page and `lang="uk"` on Ukrainian fallbacks in English pages, skip link, `h1` → `h2` → `h3`, readable without CSS, no horizontal scroll at 390 px. |
| Licences | — | Static pages show only what the SPA already publishes: the register, the project's own wording of provisions, control ids with the project's ISO labels and NIST CSF names/texts (the Ukrainian ones only from SSSCIP Order No. 75). No act texts (they stay on the SPA's text page), no СТД-04-002 text, no ISO text. |

## Fixed in this branch

1. Static act pages with stable provision anchors, retired-code anchors (`ua/data/retired_provisions.csv`), links back to the SPA (act, each mapping, the act's text) — #94, #95.
2. English variants of the static pages (`en/laws/`): cheap, since every page is generated from the same data with English fields where they exist (Ukrainian fallbacks marked `lang="uk"`). Hreflang pairs them.
3. `llms.txt`, `sitemap.xml`, `robots.txt`; `noscript` with direct links — #94.
4. "Copy link" / permanent link beside provisions in the SPA — #95.
5. README, Methodology and About point to `provisions.csv` + `mappings.csv` with a join example — #96.
6. Open Graph and Twitter meta, canonical, Dataset JSON-LD, feed and JSON-LD `<link rel="alternate">` in `index.html`.
7. One switch for indexing, the banner, `robots.txt` and the sitemap line.
8. A build check (`engine/scripts/static_pages.py check`, run by `build.py` and standalone with `--check`): every provision and retired code has its anchor on its act's page in both languages, no anchor repeats, the sitemap lists every act page, and `robots.txt` and the robots meta tags match the switch.

## What remains (recommendations)

In order of value for the effort:

1. **Done on 2026-12-27; what is left is by hand (see the top of this page).** The advice below was for the old address, which no longer answers. At launch (with `"indexing": "index"`): add a URL-prefix property for the site in Google Search Console (and Bing Webmaster Tools), submit `sitemap.xml` there, and run the Rich Results Test on the home page (Dataset) and one act page. Without a root `robots.txt` this is the only way search engines learn about the sitemap. Alternatively create the user site repository `Ivan-Gokin/ivan-gokin.github.io` with a root `robots.txt` that names `https://ivan-gokin.github.io/grc-foundation-ua/sitemap.xml`, or move the site to a custom domain, which also puts `robots.txt` and `llms.txt` at a real host root.
2. **Make the ELI IRIs answer 200.** Generate a small static page at each `eli/<path>/index.html` (and `/ukr`, `/eng`) with `<link rel="canonical">` to `laws/<source_id>/` and a meta refresh, instead of relying on `404.html` + JavaScript. Then the identifiers published in `eli.jsonld` resolve for crawlers and linked-data clients. This changes where ELI links land (static page instead of the SPA register), so it is left to the owner.
3. ~~**Point the Atom feed entries at the static act pages** (`laws/<id>/`) instead of `#/sources?act=…`~~ Done for the laws feeds (`engine/scripts/updates.py`) and the new per-act feeds (`feeds/acts/<lang>/<id>.xml`, `engine/scripts/act_feeds.py`, #99). The scenario feeds link scenarios, which have no static pages yet.
4. **Load `data/site/mapping_texts.csv` only on routes that need it.** It is 9.2 MB (1.5 MB gzipped) and downloads in the background on every visit, including the home page; a mobile visitor pays for it. Splitting it per act, or fetching it on the mapping/controls/export routes only, would cut the home page to about a third.
5. **An `og:image`** (a 1200×630 PNG with the site name; SVG is not accepted by social networks), then `twitter:card=summary_large_image`.
6. **Static pages for controls** (`controls/iso27001-2022/A.5.1/`: which provisions require each control), the second most-searched entry point after acts; same generator, same switch.
7. **Tombstones for removed acts.** Act pages exist for every row of `sources.csv`; if an act is ever deleted from the register, its URL will 404. Keep a page that says where it went, as `retired_provisions.csv` does for provisions.
8. A per-route `<meta name="description">` in the SPA does not help search engines (hash routes are one URL) and is not worth doing; the static pages carry the descriptions instead.
