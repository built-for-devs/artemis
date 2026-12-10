# Method detail

## Sources

Check each source before using it. "Available" means the run can read it right now: the adapter is connected, the session has the tool, or the public API answers without a login the run doesn't have. A source that isn't available is listed in Coverage as skipped, with the reason.

| Source | Check | How to read it | Yields | Record |
|---|---|---|---|---|
| Competitor customer stories | Each competitor's site has a customers, case studies or stories page | `browser` adapter `open` and `read` for pages built with JavaScript; Treg page scraping when connected; the session's fetch tool otherwise | Named companies, workflows, quotes, sometimes plan or spend | Company, use case, product used, quote, any figure, URL |
| GitHub code search | An authenticated GitHub token in the session (`gh auth status` succeeds, or a GitHub search tool). Code search does not work without a login | Search dependency files for each SDK name, then read each repository's README | Real projects that ship with the SDK; vendor templates | Repository, what it does, SDK, stars, last push date |
| Team's own evidence | Quiver research entries always; `crm` adapter (`find`, `list_by_stage`); `meetings` adapter (`list`, `transcript`) | Read entries, CRM records and call transcripts that mention the category or a competitor. With no `meetings` adapter, the Coverage row reads "used (Quiver research only); connect a meetings adapter (Fireflies, Gong or Granola) to add buyers' workflows in their own words from call transcripts". With no `crm` adapter, add "connect a crm adapter to add deals won and lost and the workflows in their notes" | Buyer workflows, deals won and lost, asks | Company or a role description, workflow, quote, record link |
| Job posts | A job board search the session can run, or Treg when connected | Search for each SDK name and the workflow | What a company is building or plans to build | Company, role title, stack named, URL, date posted |
| GitHub issues on competitor repos | The `listening` adapter, the session's GitHub tools, or the public issues page | Search open and closed issues for failures and requests | Pain in users' words | Issue URL, repository, the pain quoted, date |
| npm and PyPI | `https://api.npmjs.org/downloads/point/last-month/<package>` and `https://pypistats.org/api/packages/<package>/recent` answer; dependents from the package page or `https://deps.dev` | One call per SDK | Monthly downloads, dependents | Package, ecosystem, downloads, dependents, date read |
| Marketplaces and template galleries | The gallery page loads | Search each framework or platform gallery for the competitors and the category | Integrations and starter apps teams use | Listing, platform, what it does, URL |
| Talks and YouTube | The session's search tool, or YouTube through Treg | Search talk titles and descriptions for the competitor plus "in production" or a workflow word | A team describing a production system | Talk title, the speaker's company, event, date, URL |
| Show HN and Product Hunt | `https://hn.algolia.com/api/v1/search?query=<sdk>&tags=show_hn` answers; a Product Hunt connector or page search | Search for each competitor and SDK | Products built on a competitor | Product, what it does, URL, date |
| Review sites | Treg review-site pages when connected, or `browser` pages that load without a login | Read reviews that describe a use or a price | Use cases and pricing complaints | Site, the use or complaint quoted, rating, URL |

### Query patterns

- Code search: `"<sdk-package>" filename:package.json`, `"<sdk-package>" filename:requirements.txt`, `"<sdk-package>" filename:pyproject.toml`, and the provider flag or config key the vendor's docs show (for example `"--provider <vendor>"`).
- Job posts: `"<sdk name>"`, `"<competitor> engineer"`, `"<workflow> automation" <stack>`.
- Issues: `repo:<org>/<repo> is:issue <failure word>` with failure words such as timeout, blocked, crash, login, limit, price.
- Talks: `"<competitor>" talk production`, `"<workflow>" "<stack>" conference`.
- Launches: the SDK name and the competitor name, one search each.

Save every query exactly as run, per source, in the Queries section.

## Catalog columns

| Column | Holds |
|---|---|
| # | Row number |
| Key | `<buyer-slug>/<use-case-slug>`, lowercase, set when the row is first found and never rewritten (Rerun keys) |
| Use case | Short name of the workflow |
| Job | What the team does with the product, one sentence |
| Buyer | Company, or a role description for the team's own evidence ("prospect, regional bank") |
| Industry | The buyer's industry |
| Workflow | The steps the source describes |
| Pain | A quote or close paraphrase from the source |
| Who pays | Buyer, then the vendor, then the plan or spend when the source states it, else `unknown` |
| Stack | SDKs and frameworks named |
| Type | The kinds of use the category has, set per category in step 1 (for example `scripted`, `model-driven`, `mixed`, `unknown`) |
| Serves | `internal` (the company's own staff), `customer-facing` (its customers), `personal` (one person for themselves) |
| Flags | One column each for the properties that decide fit in the category, chosen in step 1 (for example Login, Files, Long, Scale, Bot defenses, Live or recording). `Y` only when the source states that property in words you could quote, `N` only when it says it is not needed, else `unknown`. A related fact is not enough: a source that reports an outage does not make an "incident-triggered" flag `Y` unless it says the work began because of the incident. When in doubt, `unknown`. A `Y` or `N` cell carries the source's words that set it: `Y ("arrived out of order")`. No words to quote means `unknown` |
| Source | Link to the primary source; more than one when deduped |

Pick the Type values and the flag columns once in step 1, from the category, and keep them for every row and every rerun.

## Pattern rules

- A pattern is a job in a setting: "logged-in work on portals in regulated industries", not "customers of vendor X".
- Every row belongs to exactly one pattern. When a row fits two, pick the one whose setting decides the product needs, and say so in the row's pattern note.
- A pattern with one row is folded into the nearest pattern or listed under "Other" with the reason.
- Order patterns by count, largest first.

## Rerun keys

A row's key is `<buyer-slug>/<use-case-slug>`, lowercase, for example `cartwell/order-events-to-merchants`. It is set once, when the row is first found, and carried unchanged into every later harvest, even when the Workflow or Use case wording is improved. Never rebuild a key from the row's text on a rerun: free text is reworded from run to run, and a rebuilt key would turn known rows into false new rows.

A rerun matches each item it finds, in this order:

1. **Same source.** The item's URL is already in a row's Source column: it is that row. Nothing new.
2. **Same buyer, same workflow.** A row has the same buyer and describes the same workflow (the same job for the same users, however it is worded): the item adds its URL to that row's sources and is reported under "What changed" as a new source, not a new row. An item already on the row is an unchanged match: counted in Coverage, never listed in What changed.
3. **No match.** A new row with a new key. Same buyer, different workflow is a new row (the dedupe rule: a company with two workflows is two rows).

**An earlier harvest with no Key column** (saved before keys existed; check the table header first): derive each of its rows' keys once, from Buyer and Use case, at the start of the rerun. Count none of those rows as new on that basis, and say "keys added to <n> earlier rows" once in Coverage, never in What changed. When the earlier harvest already has a Key column, say nothing about keys. From then on the keys carry forward unchanged.

When step 2 is unsure, keep the item on the existing row and say so in "What changed", so a reworded workflow never inflates the new-row count. Price changes are found by comparing each vendor's list-price row with the earlier harvest's, field by field.

## Seen state

`mark_seen("use-case-harvest", keys)` holds only URLs of single items that do not change once published: one customer story, one repository, one issue, one job post, one launch, one review. `last_seen` lets a rerun skip reading those again; their rows still come forward from the earlier harvest. Listing pages (a vendor's customers page, a gallery index), pricing pages, package stats and search queries are never marked and are read on every run, since they are where new stories, price changes and scale changes show up.
