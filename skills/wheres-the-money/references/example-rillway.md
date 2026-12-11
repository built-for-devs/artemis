# Example: Where's the money for Rillway

> Match its specificity (every line labelled, the deciding line named per rank, a test and a kill result per option), not its options, figures or teams.

Rillway is an invented company that sells hosted webhook delivery. The harvest, the builds, the customers and every figure below are invented.

## Title block

# Where's the money: Rillway delivery

Audience: platform-engineers · Harvest: artifacts/uch-0003 · Builds: artifacts/ucb-0002 · 2026-11-28 · Quiver: artifacts/wtm-0001

## 1. The short answer

Sourced: uch-0003, rows 9 and 10. Fintech teams receiving payment events are the buyers with the clearest reason to pay: two Relayfox customer stories name an audit need.

Sourced: uch-0003, rows 8, 9, 10, 12 and 13. The most named requirement is proof each event arrived once (5 rows; section 3).

Judgment: the first test is a priced audit-log offer to fintech teams that receive payment events.

Sourced: uch-0003, Who pays. The harvest holds one public spend figure, so the deal sizes below rest on list prices or have no source.

## 2. Ranking

| Rank | Pattern | Rows | Named paying customers | Public figures | Compliance signals | Switching for price | Product fit | Decided by | Basis |
|---|---|---|---|---|---|---|---|---|---|
| 1 | P2 Receiving and verifying events | 4 | 2 (Ledgerline, Brookvault) | 0 | 3 | 0 | works with a workaround (dedupe) | line 1: two named paying customers with a stated reason | Sourced: uch-0003 rows 8 to 11; ucb-0002 build 02 |
| 2 | P1 Sending webhooks to customers | 7 | 1 (Cartwell) | 0 | 0 | 0 | works with a workaround (rate limits) | line 1 | Sourced: uch-0003 rows 1 to 7; ucb-0002 build 01 |
| 3 | P3 Replaying events | 3 | 1 (Tallyhouse) | 1 | 0 | 2 | works | line 2 placed it above P1; demoted one place for switching for price (rows 12 and 14) | Sourced: uch-0003 rows 12 to 14; ucb-0002 build 03 |

## 3. What buyers ask for

| Requirement | Rows | Patterns | Example rows | Basis |
|---|---|---|---|---|
| Proof each event arrived once | 5 | P2, P3 | 8, 9, 10 | Sourced: uch-0003 |
| Retries when the receiver is down | 4 | P1 | 1, 3 | Sourced: uch-0003 |
| Self-hosting for data isolation | 2 | P2, P3 | 9, 13 | Sourced: uch-0003 |

No source names the delivery log's search speed, which the team assumed mattered.

## 4. Differentiators

| Claim | Evidence for | Evidence against | Verdict | Basis |
|---|---|---|---|---|
| Replay by any filter | Build 03: replay by time range works | Hookstream and Pipewell list replay; the CLI lacks an endpoint filter | parity | Sourced: ucb-0002 build 03; hookstream.example/pricing; pipewell.example/pricing |
| Signed delivery by default | Build 01: every signature verified | Hookstream offers signing (row 1, Signing Y); no buyer names signing as a reason to choose | fails | Sourced: ucb-0002 build 01; uch-0003 row 1 |

## 5. Options

| # | Option | Who pays | Deal size | Time to first dollar | What the product lacks | 30-day test | Kills it | Basis |
|---|---|---|---|---|---|---|---|---|
| 1 | Audit-log add-on for inbound payment events | Fintech platform teams (P2, rows 9, 10) | no source | 60 to 90 days, assumes a contract template exists | Duplicate flag on retried events (rillway/platform#412) | Send a priced proposal to two fintech teams that match rows 9 and 10 | Both say they'd build it themselves | Sourced: uch-0003 rows 9, 10; ucb-0002 build 02. Judgment: time to first dollar, the test |
| 2 | Annual plan for high-volume senders | SaaS teams sending to customers (P1) | no source (Hookstream's Scale plan is custom priced) | 30 days | Per-endpoint rate limits (D2) | Quote an annual plan to the 5 highest-volume accounts | Fewer than 2 reply | Sourced: hookstream.example/pricing; ucb-0002 build 01. Judgment: time to first dollar, the test |

Doesn't survive: a replay-only product. Sourced: section 4, parity with both named competitors.

Judgment, the strongest case against option 1: Ledgerline and Brookvault already pay Relayfox for this, and neither story states a price. A team that can dedupe in its own handler may not pay for it.

## 6. What every option needs first

- A duplicate flag on retried events (Sourced: ucb-0002, build 02).
- A contract that covers a regulated buyer's data terms (Judgment).

## 7. Readout by team

### Engineering
- **Read:** sections 3 and 6; ucb-0002 section 4.
- **Use:** Sourced: the duplicate flag and the rate limits stopped two builds (ucb-0002 build 01, build 02).
- **Use:** Judgment: every option needs both fixed first.
- **Don't:** Judgment: read the options as a roadmap.

### Product
- **Read:** sections 3 and 4; ucb-0002 section 5.
- **Use:** Sourced: proof each event arrived once is the most named ask, 5 rows (uch-0003 rows 8, 9, 10, 12, 13).
- **Use:** Sourced: P2 and P1 work only with workarounds (ucb-0002 section 5).
- **Don't:** Judgment: treat time to first dollar or the 30-day tests as requirements.

### Sales or BD
- **Read:** sections 2 and 5.
- **Use:** Sourced: Ledgerline and Brookvault pay for this today (uch-0003 rows 9, 10).
- **Use:** Judgment: they, and teams like them, are the target list for option 1.
- **Don't:** Judgment: promise deduplication before the duplicate flag ships; the fix is still open (rillway/platform#412).

### Marketing
- **Read:** section 4.
- **Use:** Sourced: buyers say "proof each event arrived once" (uch-0003 rows 8, 9, 10).
- **Don't:** Judgment: lead with replay, whose verdict is parity (section 4).

## Decisions

- D1 | pick_one | wheres-the-money | Which option gets its 30-day test first? | recommend: audit-log-add-on | reason: P2 ranks first on line 1: two named paying customers, both stating an audit need | score: 25/30 | evidence: research entry "Use cases: Receiving and verifying payment and billing events" | artifact: wtm-0001
