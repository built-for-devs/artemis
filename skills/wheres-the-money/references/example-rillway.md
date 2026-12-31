# Example: Where's the money for Rillway

> Match its specificity (one label on every claim, the deciding line named per rank, a test and a kill result per option), not its options, figures or teams.

Rillway is an invented company that sells hosted webhook delivery. The harvest, the builds, the customers and every figure below are invented.

## Title block

# Where's the money: Rillway delivery

Audience: platform-engineers · Harvest: artifacts/uch-0003 · Builds: artifacts/ucb-0002 · no journeys · 2026-11-28 · Quiver: artifacts/wtm-0001

## 1. The short answer

- Sourced: two Relayfox customer stories in P2 name an audit need as the reason to pay (uch-0003 rows 9, 10).
- Judgment: fintech teams receiving payment events are the buyers with the clearest reason to pay.
- Sourced: 5 rows ask for proof each event arrived once (uch-0003 rows 8, 9, 10, 12, 13).
- Judgment: test a priced audit-log offer to those fintech teams first.
- Judgment: price evidence is thin; the harvest holds one public spend figure and no deal size (uch-0003 §4 Who pays).

## 2. Ranking

| Rank | Pattern | Rows | Named paying customers | Public figures | Compliance signals | Switching for price | Product fit | Decided by (Judgment) | Basis |
|---|---|---|---|---|---|---|---|---|---|
| 1 | P2 Receiving and verifying events | 4 | 2 (Ledgerline, Brookvault) | 0 | 3 | 0 | works with a workaround (dedupe) | line 1: two named paying customers with a stated reason | Sourced: uch-0003 rows 8 to 11; ucb-0002 build 02 |
| 2 | P1 Sending webhooks to customers | 7 | 1 (Cartwell) | 0 | 0 | 0 | works with a workaround (rate limits) | line 1 | Sourced: uch-0003 rows 1 to 7; ucb-0002 build 01 |
| 3 | P3 Replaying events | 3 | 1 (Tallyhouse) | 1 | 1 | 2 | works | line 2 placed it above P1; demoted one place for switching for price (rows 12 and 14) | Sourced: uch-0003 rows 12 to 14; ucb-0002 build 03 |

## 3. What buyers ask for

| Requirement | Rows | Patterns | Example rows | Basis |
|---|---|---|---|---|
| Proof each event arrived once | 5 | P2, P3 | 8, 9, 10 | Sourced: uch-0003 rows 8, 9, 10, 12, 13 |
| Retries when the receiver is down | 4 | P1 | 1, 3 | Sourced: uch-0003 rows 1, 3, 4, 6 |
| Self-hosting for data isolation | 2 | P2, P3 | 9, 13 | Sourced: uch-0003 rows 9, 13 |

- Judgment: no source names the delivery log's search speed, which the team assumed mattered.

## 4. Differentiators

| Claim | Evidence for | Evidence against | Verdict (Judgment) | Basis |
|---|---|---|---|---|
| Replay by time range | Replay by time range works (ucb-0002 build 03) | Hookstream lists replay (hookstream.example/pricing); Pipewell lists replay (pipewell.example/pricing) | parity | Sourced: ucb-0002 build 03; hookstream.example/pricing; pipewell.example/pricing |
| Signed delivery by default | Every signature verified (ucb-0002 build 01) | Hookstream offers signing (uch-0003 row 1); no buyer names signing as a reason to choose (uch-0003 rows 1 to 14) | fails | Sourced: ucb-0002 build 01; uch-0003 rows 1 to 14 |

## 5. Options

| # | Option (Judgment) | Who pays | Deal size | What the product lacks | Time to first dollar (Judgment) | 30-day test (Judgment) | Kills it (Judgment) | Basis |
|---|---|---|---|---|---|---|---|---|
| 1 | Audit-log add-on for inbound payment events | Fintech platform teams (P2, rows 9, 10) | no source | Duplicate flag on retried events (rillway/platform#412) | 60 to 90 days, assumes a contract template exists | Send a priced proposal to two fintech teams that match rows 9 and 10 | Both say they'd build it themselves | Sourced: uch-0003 rows 9, 10; ucb-0002 build 02 |
| 2 | Annual plan for high-volume senders | SaaS teams sending to customers (P1) | no source (Hookstream's Scale plan is custom priced) | Per-endpoint rate limits (ucb-0002 build 01) | 30 days, assumes current accounts can be quoted directly | Quote an annual plan to the 5 highest-volume accounts | Fewer than 2 reply | Sourced: uch-0003 rows 1 to 7; hookstream.example/pricing; ucb-0002 build 01 |
| 3 | Self-hosted delivery for teams that must isolate data | Platform teams with an isolation need (P2, P3, rows 9, 13) | no source | A self-hosted build (ucb-0002 section 5) | 90 days or more, assumes a paid pilot comes before the build | Offer a paid design pilot to the two teams that match rows 9 and 13 | Neither agrees to a paid pilot | Sourced: uch-0003 rows 9, 13; ucb-0002 section 5 |

### Doesn't survive

- Judgment: a replay-only product, because replay is at parity with both named competitors (§4 Differentiators, this artifact).

### The strongest case against option 1

- Sourced: Ledgerline and Brookvault already pay Relayfox for this (uch-0003 rows 9, 10).
- Judgment: neither story states a price, so the budget is unknown.
- Judgment: a team that can dedupe in its own handler may not pay for it.

## 6. What every option needs first

- Sourced: retried events carry no duplicate flag (ucb-0002 build 02).
- Judgment: a contract that covers a regulated buyer's data terms, since the first buyers are fintech teams.

## 7. Readout by team

### Engineering
- **Read:** sections 3 and 6; ucb-0002 section 4.
- **Use:** Sourced: the missing duplicate flag and rate limits forced workarounds in two builds (ucb-0002 build 01, build 02).
- **Use:** Judgment: fix the duplicate flag first, since option 1 depends on it.
- **Don't:** Judgment: read the options as a roadmap.

### Product
- **Read:** sections 3 and 4; ucb-0002 section 5.
- **Use:** Sourced: proof each event arrived once is the most named ask, 5 rows (uch-0003 rows 8, 9, 10, 12, 13).
- **Use:** Sourced: P2 and P1 work only with workarounds (ucb-0002 section 5).
- **Use:** Judgment: weigh the duplicate flag ahead of the rate limits, since P2 ranks first (§2 Ranking, this artifact).
- **Don't:** Judgment: treat time to first dollar or the 30-day tests as requirements.

### Sales or BD
- **Read:** sections 2 and 5.
- **Use:** Sourced: Ledgerline and Brookvault pay Relayfox for this today (uch-0003 rows 9, 10).
- **Use:** Judgment: they, and teams like them, are the target list for option 1.
- **Don't:** Judgment: promise deduplication before the duplicate flag ships; the fix is still open (rillway/platform#412).

### Marketing
- **Read:** section 4.
- **Use:** Sourced: buyers say "proof each event arrived once" (uch-0003 rows 8, 9, 10).
- **Use:** Judgment: lead with the audit need in those words, as a problem the team is working on, since no claim holds yet (§4 Differentiators, this artifact).
- **Don't:** Judgment: lead with replay, whose verdict is parity (§4 Differentiators, this artifact).

## Open decisions

1. Judgment: Should the audit-log proposal go out before the duplicate flag ships? Recommend yes, because it can state the event-id workaround (ucb-0002 build 02).

---

The artifact ends above. The final message for the same run, which is not saved in the artifact:

Using: harvest uch-0003, builds ucb-0002, journeys not mapped, product Rillway delivery.

Artifact: Where's the money: Rillway delivery 2026-11-28 (artifacts/wtm-0001)

- Sourced: two Relayfox customer stories in P2 name an audit need as the reason to pay (uch-0003 rows 9, 10).
- Judgment: test a priced audit-log offer to those fintech teams first.
- Judgment: Verdicts: replay by time range is parity; signed delivery by default fails (§4 Differentiators, this artifact).
- Assumed: the readout covers engineering, product, sales and marketing, the default teams.
- Sourced: Coverage: read harvest uch-0003 (14 rows, 3 patterns) and builds ucb-0002 (3 builds); no journeys report exists; the CRM is not connected, so no pipeline was read.
- Judgment: Score: Facts apart from judgment 5, Ranking 5, Buyer asks 4, Differentiators 4, Options 4, Readout 3 = 25/30 (8.3/10). Sure yes: met. Sure no: none. Shape: strong ranking, thin readout; fix the readout first. Scored against the shipped rubric.

Tasks: task-0001, review "Signed delivery by default" (fails).

## Decisions

- D1 | pick_one | wheres-the-money | Which option gets its 30-day test first? | recommend: audit-log-add-on | reason: P2 ranks first on line 1: two named paying customers, both stating an audit need | score: 25/30 | evidence: research entry "Use cases: Receiving and verifying events" | artifact: wtm-0001
