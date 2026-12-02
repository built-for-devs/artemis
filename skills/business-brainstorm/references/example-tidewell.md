# Example: Business brainstorm for Tidewell

> Match its specificity (evidence per dimension, owners named, skipped options with reasons, open questions listed), not its verdict, prices or scores.

One finished brief, filled to `viability-brief-template.md`, for an invented company: Tidewell, which sells a hosted feature-flag service to engineering teams of 10 to 60. The idea came from a run of support tickets.

# Business brainstorm: flagaudit

**Date:** 2026-11-18
**Idea:** A standalone audit tool that scans a codebase for stale feature flags and opens cleanup pull requests, sold to teams using any flag vendor.
**Why now:** 14 support tickets in October asked how to find flags nobody had touched in 90 days (research entry "Stale flag tickets, October").

## Verdict

**Steal an angle for Tidewell**

Problem, audience and distribution score strong, but portfolio fit is weak: the audit is 80% of Tidewell's planned "flag hygiene" feature in the Q1 campaign "Clean flags". Framework rule: weak portfolio fit (cannibalizes) means steal the angle for the existing property. Building it standalone would split the same buyers across two products.

## Score

| Dimension | Take | Verdict | Evidence |
|---|---|---|---|
| 1. Problem | Teams pay engineers to hunt stale flags by hand; two posted scripts on GitHub | strong | research entry "Stale flag tickets, October"; 2 public repos found |
| 2. Audience | Engineering managers Tidewell already sells to | strong | `audiences.eng-managers` |
| 3. Wedge | Free scan for the 400 accounts on Tidewell's newsletter | OK | `proofPoints`: newsletter 3,100 subscribers |
| 4. Monetization | $49 to $199 a month per repo set, like two linting tools | OK | competitor pricing pages, read 2026-11-18 |
| 5. Moat | Any flag vendor could ship this in a quarter | weak | `competitiveLandscape`: two vendors list "code references" |
| 6. Portfolio fit | Same buyer, same job as the planned feature | weak | campaign "Clean flags" |
| 7. Distribution | Newsletter and in-app banner reach the buyer | strong | `proofPoints` |
| 8. Energy fit | Team wants it, but as Tidewell, not a second brand | OK | stated by the person in intake |
| 9. Opportunity cost | Pulls the two engineers on the Q1 roadmap | weak | campaign "Clean flags" owners |

## Domain

- flagaudit.com: taken, parked on Afternic, $2,400 asking (treg SERP and lander check)
- flagaudit.dev: unknown (RDAP rate-limited, not rechecked)

## Research applied

- Quiver research entry "Stale flag tickets, October"
- Deep research artifact "Research: stale feature flag tooling market 2026-11-18"

## Open questions

- Would vendors other than Tidewell's customers pay? Moves Monetization and Moat.
- Does the planned feature cover non-Tidewell flags? Moves Portfolio fit.

## If you build it (sketch)

- **First 100 customers:** free scan offered in the newsletter, then the in-app banner.
- **Wedge offer:** one scan with a cleanup PR for the five stalest flags.
- **Price:** $49 to $199 a month.
- **MVP scope:** scan, stale report, one cleanup PR.

## If you don't build it

**Angle to steal for existing properties:**
- Tidewell: ship the stale-flag scan inside the "Clean flags" campaign as a free tier hook; owner Priya Natarajan.
- Tidewell newsletter: a "your stalest flags" issue built from aggregate, anonymized scan counts.

Decision raised: `pick_one` "What should we do with flagaudit?", options build, sleep-on-it, pass, steal-an-angle, recommend steal-an-angle, score 8.4/10, evidence: research entry "Stale flag tickets, October". Two tasks created, one per angle.
