# Method detail

## Sources

Check each source before using it. "Available" means the run can read it right now: the adapter is connected, the session has the tool, or the public API answers without a login the run doesn't have. A source that isn't available is listed in Coverage as skipped, with the reason.

| Source | Check | How to read it | Yields | Record |
|---|---|---|---|---|
| Competitor customer stories | Each competitor's site has a customers, case studies or stories page | `browser` adapter `open` and `read` for pages built with JavaScript; Treg page scraping when connected; the session's fetch tool otherwise | Named companies, workflows, quotes, sometimes plan or spend | Company, use case, product used, quote, any figure, URL |
| GitHub code search | An authenticated GitHub token in the session (`gh auth status` succeeds, or a GitHub search tool). Code search does not work without a login | Search dependency files for each SDK name, then read each repository's README | Real projects that ship with the SDK; vendor templates | Repository, what it does, SDK, stars, last push date |
| Team's own evidence | Quiver research entries always; `crm` adapter (`find`, `list_by_stage`); `meetings` adapter (`list`, `transcript`) | Read entries, CRM records and call transcripts that mention the category or a competitor | Buyer workflows, deals won and lost, asks | Company or a role description, workflow, quote, record link |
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
| Flags | One column each for the properties that decide fit in the category, chosen in step 1 (for example Login, Files, Long, Scale, Bot defenses, Live or recording). `Y` when the source says so, `N` when it says not needed, else `unknown` |
| Source | Link to the primary source; more than one when deduped |

Pick the Type values and the flag columns once in step 1, from the category, and keep them for every row and every rerun.

## Pattern rules

- A pattern is a job in a setting: "logged-in work on portals in regulated industries", not "customers of vendor X".
- Every row belongs to exactly one pattern. When a row fits two, pick the one whose setting decides the product needs, and say so in the row's pattern note.
- A pattern with one row is folded into the nearest pattern or listed under "Other" with the reason.
- Order patterns by count, largest first.

## Rerun keys

A row's key is the buyer and the workflow, lowercased. A rerun compares keys with the earlier harvest. New keys are new rows; a known key found through a new source URL adds the source to the existing row and is reported under "What changed" as a new source, not a new row. This matches the dedupe rule: the same buyer doing the same workflow is one row.
