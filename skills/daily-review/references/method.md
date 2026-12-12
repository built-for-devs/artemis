# Method detail

The metric slugs, the usual-range computation, the on-track formula, task ranking and the finding schema for `daily-review`.

## Metric slugs

One slug per number, stable across days so the history lines up. `source` is one of `analytics`, `search_console`, `social`, `crm`, `email`, `visibility`, `custom`. `period` is `day`, `7d`, `28d` or `point`.

| Source | Metric | Unit | Period |
|---|---|---|---|
| analytics | `sessions_1d`, `sessions_28d` | sessions | day, 28d |
| analytics | `signups_1d`, `signups_28d` | signups | day, 28d |
| analytics | `activated_28d` | accounts | 28d |
| analytics | `<name>_since_<YYYY-MM-DD>` (a plan measure summed from its start) | the measure's unit | point |
| analytics | any analytics slug above with `_users` added (distinct people) | users | same as the slug |
| analytics | `<slug>.<value>`, `<slug>.<value>_users` (one row of a breakdown) | same as the slug, users | same as the slug |
| search_console | `search_clicks_28d`, `search_impressions_28d` | clicks, impressions | 28d |
| search_console | `average_position_28d` | position | 28d |
| search_console | `page.<path>.clicks`, `.impressions`, `.ctr`, `.position` (the home page is `page.home`) | clicks, impressions, ratio, position | 28d |
| search_console | `query.<text>.clicks`, `.impressions`, `.ctr`, `.position` | clicks, impressions, ratio, position | 28d |
| visibility | `visibility_score_<set>` | score | point |
| crm | `pipeline_open`, `contacts_new_1d`, `deals_won_28d` | deals, contacts | point, day, 28d |
| social | `<network>_followers`, `<network>_posts_7d` | followers, posts | point, 7d |
| email | `email_subscribers`, `email_open_rate_28d`, `email_click_rate_28d` | subscribers, percent | point, 28d |

Quiver accepts a metric only as a slug: lowercase letters, digits, `_`, `.` and `-`, starting with a letter or digit, at most 100 characters. Write any other character as `-`: the page `/docs/rate-limiting` is `page.docs-rate-limiting.clicks`, the query "api rate limiting" is `query.api-rate-limiting.clicks`.

A metric the workspace adds (a custom activation event) keeps the slug the integrations config gives it.

## Search totals

Search Console returns rows, not a total. Work the three totals out from the `get_pages` rows:

- `search_clicks_28d`: the sum of `clicks`.
- `search_impressions_28d`: the sum of `impressions`.
- `average_position_28d`: the sum of `position` x `impressions`, divided by the sum of `impressions`.

When the call returned as many rows as its limit (100 by default), the totals cover those pages only; say "top 100 pages" in the coverage line.

## Usual range

The usual range is computed from that metric's own last eight weeks, one value per week.

The date being judged is the last complete day: the day before the review runs, or the `date` given when that day is over. For a visibility score it is the day of its latest run. In snapshot mode (no source connected) it is the snapshot's date: each metric's own latest snapshot.

1. For each of the eight weeks before the date being judged, take the snapshot captured on the same weekday, or the closest one within that week.
2. Fewer than eight values: "not established". No band, no unusual call. The value being judged is not one of the eight.
3. Sort the eight values. Drop the single highest and the single lowest.
4. The usual range is from the lowest to the highest of the remaining six.
5. The value on the date being judged below the low end or above the high end is an unusual move.

In snapshot mode, fetch `get_metrics()` with no `since`. A metric's latest snapshot can be any age, and the eight weekly values before it must be in the result; Quiver returns the newest 5,000 rows and drops the oldest, which is about ten to fourteen months of daily snapshots for twelve to sixteen daily series. When a metric comes back with fewer than eight weekly values before its latest snapshot and the call returned 5,000 rows, fetch that metric alone with `get_metrics(source: <source>, metric: <slug>)` before calling its range "not established". In normal mode, fetch `get_metrics(since: <70 days before the review date>)`, so the eighth week's closest snapshot is included even when it falls a few days before the matching weekday.

The band on Quiver's Analytics page uses a metric's latest eight points regardless of weekday. For a daily series that band can differ from this skill's same-weekday weekly range by design: the spec defines the two separately, and the review uses the weekly range.

Same weekday matters: Monday sessions and Saturday sessions differ for reasons nobody needs reported.

Worked example, `signups_1d` on Fridays: 12, 9, 15, 19, 11, 22, 14, 7. Sorted: 7, 9, 11, 12, 14, 15, 19, 22. Drop 7 and 22. Usual range 9 to 19. This Friday 31: unusual, 12 above the high end on a range 10 wide.

### Distance for ranking

`distance = (value - nearest edge) / (high - low)`. A range with zero width (all six equal) uses 1 as the width. In the example: (31 - 19) / 10 = 1.2.

## Plan measures

From the latest Strategy artifact, each measure has a start value, a start date, a target and a target date.

```
pro_rata = start + (target - start) * (days elapsed / days in period)
on track = current >= pro_rata   (for a measure where lower is better, current <= pro_rata)
```

Worked example: activated workspaces, start 60 on 2026-10-01, target 120 on 2026-12-31 (91 days). On 2026-11-27, 57 days elapsed: 60 + 60 x 57 / 91 = 97.6. Current 84: off track.

## Choosing at most two tasks

1. Unusual moves with a cause found in the data and an action a named person can take, ranked by distance.
2. Off-track measures with no open task in `list_tasks` and no pending decision in `list_decisions`, ranked by how far below pro-rata.

Stop at two. A task is imperative, names its owner (memory or the source's owner), and carries a due date within ten working days. Not a task: "monitor", "keep an eye on", "investigate further" without a concrete first step.

## Recording

`record_metrics` after each source, every number read, including ones that held. `captured_at` is the day the number is for, not the time of the review:

```json
[
  { "source": "analytics", "metric": "signups_1d", "value": 31, "unit": "signups", "period": "day", "captured_at": "2026-11-27T23:00:00Z", "run_id": "run_d1a9c4" },
  { "source": "search_console", "metric": "average_position_28d", "value": 18.4, "unit": "position", "period": "28d", "captured_at": "2026-11-27T23:00:00Z", "run_id": "run_d1a9c4" }
]
```

Rows are unique on workspace, source, metric and date; a rerun the same day replaces them.

## The finding

Every run, including a failed or silent one, ends with this record. It is printed, and when `get_skill` returned a `run_id` it is written with `run_finished` as the summary, whatever the host. With no `run_id` it is printed only. A skill never calls `run_started`.

```json
{
  "headline": "2 unusual moves",
  "line": "Signups were 31 against a usual 9 to 19, 22 of them from one Hacker News thread.",
  "noted": [
    { "metric": "signups, 1d", "value": 31, "delta": 17, "range": "unusual" },
    { "metric": "average position, 28d", "value": 18.4, "delta": 5.1, "range": "unusual" },
    { "metric": "search clicks, 28d", "value": 1690, "delta": 12, "range": "usual" },
    { "metric": "linkedin followers", "value": 3214, "delta": 9, "range": "not established" }
  ],
  "produced": [ { "kind": "artifact", "url": "https://quivergtm.dev/a/art_4f81b0" }, { "kind": "decision", "id": "dec_19c2" } ],
  "delivered": [ "webhook" ],
  "cost_usd": 0.18,
  "failed_step": null
}
```

- `headline` is a count, never a prose verdict.
- `noted` carries every number read, with its delta since the previous snapshot and its range: `usual`, `unusual` or `not established`. The page rows share one entry with their count and a null value, and so do the rows of each breakdown.
- `failed_step` names the step and error when the run failed ("read analytics: 401"), else `null`.
- A silent run has `produced: []` and still a headline: "0 unusual moves".
- A missing or failed source never changes the headline. It is named in the coverage line, and a failed call is also named in `failed_step`.
- A run with no source connected reviews Quiver's metric snapshots and still has a count headline, for example "1 unusual move".

## Coverage

One line, every run. Sources read with their metric counts, each source not read with what would connect it, and the number of rows written with `record_metrics`.

| Source | Not read: connect |
|---|---|
| analytics | PostHog, GA4 or Plausible |
| search-console | Google Search Console |
| ai-visibility | a prompt set: run `artemis:ai-visibility` (or connect Magister) |
| crm | Attio, HubSpot, Folk, Airtable or Notion |
| social | Buffer, LinkedIn, X or Typefully |
| email | Resend, Loops or Customer.io |

Examples:

- Some sources: "Read: analytics (4 metrics), search console (3), visibility (1). CRM not read: connect Attio, HubSpot, Folk, Airtable or Notion. Social not read: connect Buffer, LinkedIn, X or Typefully. Email not read: connect Resend, Loops or Customer.io. `record_metrics` wrote 8 rows."
- No source: "No source connected: reviewed Quiver's metric snapshots, latest 2026-11-23 (11 metrics). Connect PostHog, GA4 or Plausible for analytics, Google Search Console for search, Attio or HubSpot for CRM, Buffer for social and Resend for email to read fresh numbers. `record_metrics` wrote 0 rows."
