# Example: Content performance for Harbourlight

> Match its specificity (owners named, skipped options with reasons, open decisions listed), not its channel mix, lengths or numbers.

Harbourlight is an invented log-shipping CLI for platform teams.

## Title block

# Content performance: 2026-10-26 to 2026-11-22

Compared with 2026-09-28 to 2026-10-25 · 9 pieces counted · Quiver: artifact "Content performance: 2026-10-26 to 2026-11-22"

## 1. Window and coverage

Nine pieces were published in the window. Numbers come from the PostHog analytics adapter by UTM string, from Search Console for search, and from numbers the content owner (Dara Okafor) pasted for the newsletter. Sessions with no UTM string are in the direct/unknown row, not under a channel. Two pieces have a channel with no UTM string.

| Channel | Pieces | Source of numbers | Attributed | Not attributed |
|---|---|---|---|---|
| search | 5 | Search Console | 5 | 0 |
| newsletter | 3 | pasted | 3 | 0 |
| social (LinkedIn) | 4 | analytics | 2 | 2 |
| direct/unknown | 7 | analytics (no UTM) | 0 | 7 |

Search has no distribution or UTM string: Search Console reports it per piece URL, so "attributed" there means matched by URL.

## 2. Results by piece

| Piece | Type | Published | Days measured | Channel | Views | Goal events | Same-type baseline | Position |
|---|---|---|---|---|---|---|---|---|
| "Tail logs across 40 hosts" | tutorial | 2026-10-28 | 25 | direct/unknown | 3,120 | 61 installs | median 1,900 views | above |
| "Tail logs across 40 hosts" | tutorial | 2026-10-28 | 25 | LinkedIn | 410 | 6 installs | median 1,900 views | not established |
| "Harbourlight 2.4 changelog" | changelog | 2026-11-04 | 18 | direct/unknown | 520 | 9 docs visits | median 610 views | within |
| "Why we dropped the agent" | opinion | 2026-11-12 | 10 (partial) | direct/unknown | 1,040 | 4 installs | not established (3 pieces) | not established |
| "Retention policies" | docs | 2026-11-09 | 13 (partial) | direct/unknown | 780 | 22 installs | median 700 views | within |

Rows for the remaining four pieces are in the Quiver artifact. Pieces under 14 days are marked partial and ranked separately.

## 3. Results by channel

| Channel | Views | Goal events | Pieces | Change vs previous window | Usual range |
|---|---|---|---|---|---|
| search | 4,120 clicks | not measured (Search Console has no events) | 5 | +980 clicks | 3,000 to 3,900 |
| direct/unknown | 6,240 | 118 | 7 | +220 views | 5,300 to 6,800 |
| newsletter | 2,210 | 31 | 3 | -150 views | not established |
| LinkedIn | 1,330 | 14 | 4 | +90 views | 900 to 1,500 |

## 4. Recycle candidates

| Rank | Piece | Views first 28 / last 28 days | Strength | Decay | Priority | Suggested format | Reason |
|---|---|---|---|---|---|---|---|
| 1 | "Ship logs to S3 in five minutes" | 2,400 / 1,010 | 0.9 | 0.58 | 0.52 | update and republish | 71% of its views came from search; last 28 days are 1,010 against 2,400 in its first 28 |
| 2 | "Filtering with the query DSL" | 1,840 / 900 | 0.7 | 0.51 | 0.36 | doc page | 48 docs visits per 1,000 views, highest of its type |

None of the other pieces older than 90 days meet strength 0.5 and decay 0.4.

## 5. Gaps

- Two LinkedIn posts have no UTM string, so their 640 impressions cannot be tied to site visits. Fix: Dara adds UTM strings to the two posts' links in `distribution`.
- Newsletter numbers are pasted from the sender's dashboard. Connecting an `email` adapter would measure them.

## Open decisions

1. Should the two untagged LinkedIn posts be re-linked with UTM strings and re-measured? Recommend: yes, a 10-minute edit by Dara.
