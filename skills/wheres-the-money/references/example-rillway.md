# Example: Where's the money for Rillway

> Match its specificity (every line labelled, the deciding line named per rank, a test and a kill result per option), not its options, figures or teams.

Rillway is an invented company that sells hosted webhook delivery. The harvest, the builds, the customers and every figure below are invented.

## Title block

# Where's the money: Rillway delivery

Audience: platform-engineers · Harvest: artifacts/uch-0003 · Builds: artifacts/ucb-0002 · 2026-11-28 · Quiver: artifacts/wtm-0001

## 1. The short answer

Sourced (uch-0003, rows 9 and 10): fintech teams receiving payment events are the buyers with the clearest reason to pay: two Relayfox customer stories name an audit need. Sourced (uch-0003, Signals): the most named requirement is proof each event arrived once (5 rows). Judgment: the first test is a priced audit-log offer to fintech teams that receive payment events. Sourced (uch-0003, Who pays): the harvest holds one public spend figure, so the deal sizes below rest on list prices or have no source.

## 2. Ranking

| Rank | Pattern | Rows | Named paying customers | Public figures | Compliance signals | Switching for price | Product fit | Decided by |
|---|---|---|---|---|---|---|---|---|
| 1 | P2 Receiving and verifying events | 4 | 2 (Ledgerline, Brookvault) | 0 | 3 | 0 | works with a workaround (dedupe) | line 1: two named paying customers with a stated reason |
| 2 | P1 Sending webhooks to customers | 7 | 1 (Cartwell) | 0 | 0 | 0 | works with a workaround (rate limits) | line 1 |
| 3 | P3 Replaying events | 3 | 1 (Tallyhouse) | 1 | 0 | 2 | works | line 2 placed it above P1; demoted one place for switching for price (2 sources) |

Basis: Sourced, uch-0003 and ucb-0002.

## 3. What buyers ask for

| Requirement | Rows | Patterns | Example rows | Basis |
|---|---|---|---|---|
| Proof each event arrived once | 5 | P2, P3 | 8, 9, 10 | Sourced: uch-0003 |
| Retries when the receiver is down | 4 | P1 | 1, 3 | Sourced: uch-0003 |
| Self-hosting for data isolation | 2 | P2 | 9, 13 | Sourced: uch-0003 |

No source names the delivery log's search speed, which the team assumed mattered.

## 4. Differentiators

| Claim | Evidence for | Evidence against | Verdict |
|---|---|---|---|
| Replay by any filter | Build 03: replay by time range works (ucb-0002) | Hookstream and Pipewell list replay (uch-0003, prices table sources); CLI lacks endpoint filter (ucb-0002) | parity |
| Signed delivery by default | Build 01: every signature verified (ucb-0002) | No buyer names signing as a reason to choose | unproven |

## 5. Options

| # | Option | Who pays | Deal size | Time to first dollar | What the product lacks | 30-day test | Kills it |
|---|---|---|---|---|---|---|---|
| 1 | Audit-log add-on for inbound payment events | Fintech platform teams (P2, rows 9, 10) | no source | Judgment: 60 to 90 days, assumes a contract template exists | Duplicate flag on retried events (rillway/platform#412) | Send a priced proposal to two fintech teams that match rows 9 and 10 | Both say they'd build it themselves |
| 2 | Annual plan for high-volume senders | SaaS teams sending to customers (P1) | Sourced: Hookstream Scale is custom priced (hookstream.example/pricing) | Judgment: 30 days | Per-endpoint rate limits (D2) | Quote an annual plan to the 5 highest-volume accounts | Fewer than 2 reply |

Doesn't survive: a replay-only product (parity with both named competitors).

The strongest case against option 1: Ledgerline and Brookvault already pay Relayfox for this, and neither story states a price. A team that can dedupe in its own handler may not pay for it.

## 6. What every option needs first

- A duplicate flag on retried events (Sourced: ucb-0002, build 02).
- A contract that covers a regulated buyer's data terms (Judgment).

## 7. Readout by team

### Engineering
- **Read:** sections 3 and 6; ucb-0002 section 4.
- **Use:** the duplicate flag and rate limits are what every option needs.
- **Don't:** read the options as a roadmap.

### Sales or BD
- **Read:** sections 2 and 5.
- **Use:** P2 rows 9 and 10, and teams like them, as the target list for option 1.
- **Don't:** promise deduplication before the duplicate flag ships.

### Marketing
- **Read:** section 4.
- **Use:** "proof each event arrived once" in the buyers' words.
- **Don't:** lead with replay; its verdict is parity.

## Decisions

- D1 | pick_one | wheres-the-money | Which option gets its 30-day test first? | recommend: audit-log-add-on | reason: the only pattern with a stated non-price reason to pay | score: 25/30 | evidence: research entry "Use cases: Receiving and verifying events" | artifact: wtm-0001
