# Example: Daily review for Gatewren

> Match its specificity (owners named, skipped options with reasons, open decisions listed), not its channel mix, lengths or numbers.

Gatewren is an invented company: a hosted API gateway (keys, rate limits, usage logs) for small teams that sell an API. Connected: PostHog (analytics), Search Console, Attio (crm), LinkedIn and X through Buffer (social). Not connected: an email tool. Owners from memory: growth Lea Brandt, docs Tomas Rie. The review ran on Saturday 2026-11-28 in the agent, for the last complete day, Friday 2026-11-27.

## Title block

# Daily review: 2026-11-28

Numbers for: Friday 2026-11-27 · Sources: analytics, search console, visibility, crm, social · Run: run_d1a9c4 · Quiver: quivergtm.dev/a/art_4f81b0

## 1. Headline

**2 unusual moves.** Signups were 31 against a usual 9 to 19 on Fridays, and average search position slipped to 18.4 against a usual 11.2 to 13.0.

## 2. Unusual moves

| Metric | Source | Value | Delta | Usual range | Likely cause | Hypothesis |
|---|---|---|---|---|---|---|
| signups_1d | analytics | 31 | +17 | 9 to 19 | 22 of 31 signups have referrer news.ycombinator.com/item?id=42719053 (PostHog, `signup_completed` by `$referrer`) | H2 "Solo API sellers find us through community threads, not search" |
| average_position_28d | search console | 18.4 | +5.1 | 11.2 to 13.0 | /docs/rate-limiting fell from position 6.0 to 31.0 and from 9,800 to 2,100 impressions since its one earlier reading, 2026-10-30 (Search Console, page rows) | none |

## 3. Everything else

| Metric | Source | Value | Delta | Usual range |
|---|---|---|---|---|
| sessions_1d | analytics | 412 | +38 | 300 to 460 |
| sessions_1d_users | analytics | 331 | first reading | not established (0 of 8 weeks) |
| sessions_28d | analytics | 10,940 | +96 | 10,200 to 11,600 |
| sessions_28d_users | analytics | 7,420 | first reading | not established (0 of 8 weeks) |
| signups_1d_users | analytics | 31 | first reading | not established (0 of 8 weeks) |
| signups_28d | analytics | 402 | +19 | 360 to 430 |
| signups_28d_users | analytics | 402 | first reading | not established (0 of 8 weeks) |
| activated_28d | analytics | 84 | +1 | 78 to 90 |
| activated_28d_users | analytics | 84 | first reading | not established (0 of 8 weeks) |
| search_clicks_28d | search console | 1,690 | +12 | 1,610 to 1,770 |
| search_impressions_28d | search console | 61,200 | -1,400 | 58,900 to 66,300 |
| visibility_score_api-gateways | visibility | 22.0 | 0 (run of 2026-11-23) | 18.5 to 23.0 |
| pipeline_open | crm | 14 deals | +1 | 11 to 16 |
| linkedin_followers | social | 3,214 | +9 | not established (6 of 8 weeks) |
| x_followers | social | 1,880 | +2 | 1,850 to 1,905 |

Rows behind the totals, usual range not established. All are first readings (0 of 8 weeks) except /docs/rate-limiting, read once before, on 2026-10-30 (1 of 8 weeks):

| Page, 28d | Clicks | Impressions | CTR | Position |
|---|---|---|---|---|
| / | 620 | 8,000 | 0.0775 | 6.1 |
| /docs/quickstart | 410 | 14,100 | 0.0291 | 14.0 |
| /blog/api-key-rotation | 390 | 32,000 | 0.0122 | 24.0 |
| /pricing | 240 | 5,000 | 0.0480 | 9.2 |
| /docs/rate-limiting | 30 | 2,100 | 0.0143 | 31.0 |

Read to explain the two moves: signups on 2026-11-27 by referrer (news.ycombinator.com 22, direct 5, google 3, github.com 1, the same number of people each), and the one query for /docs/rate-limiting ("api rate limiting per key": 30 clicks, 2,100 impressions, CTR 0.0143, position 31.0).

## 4. Plan measures

From "Strategy: Q4 2026" (quivergtm.dev/a/art_0c11e2).

| Measure | Target and date | Pro-rata for the date | Current | On track | Open task or decision |
|---|---|---|---|---|---|
| Activated workspaces, 28d | 120 by 2026-12-31 | 97.6 | 84 | no | task T-88 "Ship the onboarding checklist", Lea Brandt, due 2026-12-05 |
| Search clicks, 28d | 2,000 by 2026-12-31 | 1,664 | 1,690 | yes | none |
| Visibility score, api-gateways | 30 by 2026-12-31 | 24.4 | 22.0 | no | 3 pending gap decisions from ai-visibility, 2026-11-23 |

Both off-track measures already have a task or pending decisions, so neither gets a proposed task.

## 5. Open tasks

| Task | Owner | Due | Touches |
|---|---|---|---|
| T-88 Ship the onboarding checklist | Lea Brandt | 2026-12-05 | activated_28d |
| T-91 Move docs redirects into the gateway config | Tomas Rie | 2026-11-25 (overdue) | average_position_28d: the task lists /docs/rate-limiting among the redirects to move |

## 6. Proposed tasks

1. Check that /docs/rate-limiting opens at its old URL, restore its redirect if it does not, and request reindexing in Search Console. Owner Tomas Rie, due 2026-12-01. Answers the position move.
2. Tag the 22 signups referred by the Hacker News thread with source `hn-2026-11-26` in Attio, so their activation can be read on 2026-12-11. Owner Lea Brandt, due 2026-12-01. Answers the signups move and tests H2.

## 7. Coverage

Read: analytics (10 metrics, 8 referrer numbers), search console (3 totals, 20 page numbers, 4 query numbers), visibility (1, from the run of 2026-11-23; no prompts run), crm (1), social (2). Email not read: connect Resend, Loops or Customer.io to add subscribers and rates. `record_metrics` wrote 49 rows.

Finding written to run_finished and posted to the workspace webhook:

```json
{
  "headline": "2 unusual moves",
  "line": "Signups were 31 against a usual 9 to 19, 22 of them from one Hacker News thread.",
  "noted": [
    { "metric": "signups, 1d", "value": 31, "delta": 17, "range": "unusual" },
    { "metric": "average position, 28d", "value": 18.4, "delta": 5.1, "range": "unusual" },
    { "metric": "search clicks, 28d", "value": 1690, "delta": 12, "range": "usual" },
    { "metric": "linkedin followers", "value": 3214, "delta": 9, "range": "not established" },
    { "metric": "page rows, 28d (20 numbers)", "value": null, "delta": null, "range": "not established" }
  ],
  "produced": [ { "kind": "artifact", "url": "https://quivergtm.dev/a/art_4f81b0" }, { "kind": "decision", "id": "dec_19c2" }, { "kind": "decision", "id": "dec_19c3" } ],
  "delivered": [ "webhook" ],
  "cost_usd": 0.18,
  "failed_step": null
}
```

## Open decisions

- D1 | yes_no | daily-review | Create the task 'Check /docs/rate-limiting at its old URL, restore its redirect if needed and request reindexing' for Tomas Rie, due 2026-12-01? | recommend: yes | reason: average position 18.4 against a usual 11.2 to 13.0, driven by this page | score: 28/30 | evidence: Search Console, page /docs/rate-limiting, position 6.0 on 2026-10-30 and 31.0 on 2026-11-27 | artifact: quivergtm.dev/a/art_4f81b0
- D2 | yes_no | daily-review | Create the task 'Tag the 22 Hacker News signups in Attio' for Lea Brandt, due 2026-12-01? | recommend: yes | reason: signups 31 against a usual 9 to 19; tests hypothesis H2 | score: 28/30 | evidence: PostHog `signup_completed` by referrer, 2026-11-27 | artifact: quivergtm.dev/a/art_4f81b0
