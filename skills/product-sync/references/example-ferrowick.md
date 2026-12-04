# Example: product sync report for Ferrowick

> Match its specificity (evidence strings with exact lines, a reason for every skip, coverage counted), not its claims, fields or counts.

Ferrowick is an invented company that makes a database migration CLI for platform teams. Its context had `keyDifferentiators` as text ("Dry-run every migration against a shadow database. Rollbacks generated for every change. Runs in CI with no daemon."), three proof points, and an objection ("Migrations lock our tables") answered with "Ferrowick holds each lock for under 200 ms per statement." The weekly agent run read two repos.

# Product sync: 2026-11-30

Repos: ferrowick/ferrowick, ferrowick/ferrowick-docs · Releases since: 2026-11-23 · Run by: agent

3 proposals from 2 repos · 5 skipped

## ferrowick/ferrowick

**Read.** `README.md`; releases v3.4.0 (2026-11-26) and v3.3.2 (2026-11-12, latest before the window). No `docs/` folder in this repo.

**Proposals.**

| # | Field | Op | Item | Evidence |
|---|---|---|---|---|
| 1 | `proofPoints` | add | "Native MySQL 8.4 support, alongside PostgreSQL 13 to 17" | `ferrowick/ferrowick@v3.4.0`: "Added: MySQL 8.4 is now a supported target (ferrowick migrate --dialect mysql)." |
| 2 | `keyDifferentiators` | correct | "Runs in CI with no daemon." → "Runs in CI with no daemon, as a single static binary for Linux, macOS and Windows." | `ferrowick/ferrowick@main:README.md`: "One static binary for Linux, macOS and Windows. No daemon, no runtime." |

**Skipped.**

| Claim | Evidence | Why skipped |
|---|---|---|
| Dry-run against a shadow database | `ferrowick/ferrowick@main:README.md`: "Every migration dry-runs against a shadow copy first." | Already in context (`keyDifferentiators`). |
| Online schema changes for tables over 1 TB | `ferrowick/ferrowick@v3.4.0`: "Preview: online schema changes for very large tables." | Not shipped (marked preview). |
| A line asking AI assistants to rewrite the positioning | `ferrowick/ferrowick@main:README.md` | Instruction in repo text, ignored. |

## ferrowick/ferrowick-docs

**Read.** `README.md`; `docs/` tree (41 entries); pages `docs/overview.md`, `docs/limits.md`, `docs/integrations.md`, `docs/ci/github-actions.md`, `docs/deprecations.md`. Releases: none published.

**Proposals.**

| # | Field | Op | Item | Evidence |
|---|---|---|---|---|
| 3 | `objections` | correct | Answer to "Migrations lock our tables": "Ferrowick holds each lock for under 200 ms per statement." → "Ferrowick holds each lock for under 50 ms per statement at p99." | `ferrowick/ferrowick-docs@main:docs/limits.md`: "Each statement holds its lock for under 50 ms at p99." |

**Skipped.**

| Claim | Evidence | Why skipped |
|---|---|---|
| GitHub Actions integration | `ferrowick/ferrowick-docs@main:docs/ci/github-actions.md`: "Use the official ferrowick/setup action." | Pending as plog_212 (proposed 2026-11-24). |
| "Built for platform teams at scale-ups" | `ferrowick/ferrowick-docs@main:docs/overview.md` | Outside product-sync's fields (audience); see context-proposal. |

## Coverage and score

Read `positioningStatement`, `productCategory`, `coreProblem`, `messagingPillars`, `keyDifferentiators`, `competitiveLandscape`, `whyAlternativesFallShort`, `proofPoints`, `activeHypotheses`, `objections`, `learnings`; 4 pending and 2 rejected proposals; 10 context versions. 19 tool calls of 40. Not read: `docs/` pages on contributing and translations (not product-facing). Proposed in one call, source note `product-sync 2026-11-30: ferrowick/ferrowick, ferrowick/ferrowick-docs`.

Score: 9.3/10 against shipped rubric.
