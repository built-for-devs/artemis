# Example: Use case harvest for Rillway

> Match its specificity (every source listed with its reason, flags only from the source, figures as quoted), not its sources, row count or numbers.

Rillway is an invented company that sells hosted webhook delivery: retries, signing, replay and a delivery log. Its competitors here, Hookstream, Pipewell and Relayfox, are invented too, as are every customer, repository and figure below.

## Title block

# Use case harvest: hosted webhook delivery

Audience: platform-engineers · Competitors: Hookstream, Pipewell, Relayfox · Period: last 24 months · 2026-11-20 · Quiver: artifacts/uch-0003

## 1. Scope and coverage

Job: a team sends or receives event notifications between systems over HTTP and needs them delivered, retried, verified and replayable. Boundary: hosted delivery services and self-hosted delivery libraries count; general message queues with no HTTP delivery don't.

Total: 14 rows. Customer stories 6, code search 4, own evidence 2, Show HN 1, review sites 1.

| Source | Used or skipped | Reason when skipped | Items found | Kept | Dropped |
|---|---|---|---|---|---|
| Competitor customer stories | used | | 9 | 6 | 3 (logo only) |
| GitHub code search | used | | 31 | 4 | 27 (tutorials, forks) |
| Team's own evidence | used | | 5 | 2 | 3 (no workflow stated) |
| Job posts | skipped | No job board search tool in this session and Treg not connected | | | |
| GitHub issues on competitor repos | used | | 12 | 0 | 12 (pain only; quoted in Signals) |
| npm and PyPI | used | | 3 | n/a | n/a |
| Marketplaces and template galleries | used | | 2 | 0 | 2 (vendor demos) |
| Talks and YouTube | used | | 0 | 0 | 0 |
| Show HN and Product Hunt | used | | 4 | 1 | 3 (no workflow stated) |
| Review sites | used | | 7 | 1 | 6 (no use stated) |

## 2. Patterns

| # | Pattern | Count | Stacks most used | Which of our products could do the job |
|---|---|---|---|---|
| P1 | Sending webhooks to customers from a SaaS product | 7 | Hookstream SDK (4), Pipewell (2) | Rillway delivery |
| P2 | Receiving and verifying payment and billing events | 4 | Relayfox (2), self-built (2) | Rillway inbound, with signature checks |
| P3 | Replaying events after an outage | 3 | Pipewell (1), self-hosted library (1), unknown (1) | Rillway replay |

Type split: hosted service 10, self-hosted library 3, unknown 1.

## 3. Catalog

### P1. Sending webhooks to customers from a SaaS product (7)

| # | Key | Use case | Job | Buyer | Industry | Workflow | Pain | Who pays | Stack | Type | Serves | Retries | Signing | Replay | Volume | Source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | cartwell/order-events-to-merchants | Order events to merchants | Send order and refund events to merchant endpoints | Cartwell | Commerce | Events from the order service fan out to each merchant URL | "Merchants kept missing refunds when their server was down" | Cartwell / Hookstream / Scale plan | Hookstream SDK, Node | hosted service | customer-facing | Y ("retries until the merchant is back") | Y ("every payload is signed") | unknown | Y ("two million events a day") | hookstream.example/customers/cartwell |
| 2 | ferrous-ci/build-status-to-customers | Build status to customers | Notify customer CI systems of build results | repo: ferrous-ci/notify | Developer tools | Worker posts build events through the SDK | unknown | unknown / Pipewell / unknown | pipewell (PyPI) | hosted service | customer-facing | unknown | unknown | unknown | unknown | github.example/ferrous-ci/notify |

(Rows 3 to 7 follow the same columns.)

### P2. Receiving and verifying payment and billing events (4)

| # | Key | Use case | Job | Buyer | Industry | Workflow | Pain | Who pays | Stack | Type | Serves | Retries | Signing | Replay | Volume | Source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 8 | prospect-regional-lender/billing-events-into-ledger | Billing events into the ledger | Receive payment events and write them to the ledger | prospect, regional lender | Fintech | Payment provider posts to an inbound URL; events verified and queued | "Our auditors want proof every event arrived once" | prospect / none chosen / unknown | self-built | self-hosted library | internal | Y ("we retry for a day") | Y ("we verify the signature first") | Y ("we replay from the queue") | unknown | Quiver research entry r_88 |

(Rows 9 to 11 follow the same columns.)

### P3. Replaying events after an outage (3)

(Rows 12 to 14 follow the same columns.)

## 4. Who pays

| Company | Vendor | Use case | Source |
|---|---|---|---|
| Cartwell | Hookstream | Order events to merchants | hookstream.example/customers/cartwell |
| Tallyhouse | Pipewell | Replay after outages | pipewell.example/stories/tallyhouse |
| Ledgerline | Relayfox | Billing events into the ledger, kept for audit | relayfox.example/customers/ledgerline |
| Brookvault | Relayfox | Card dispute events, kept for audit | relayfox.example/customers/brookvault |

| Figure (as quoted) | Who | Source |
|---|---|---|
| "cut our delivery bill by 40% moving off self-hosting" | Tallyhouse | pipewell.example/stories/tallyhouse |

| Vendor | Plans | Usage price | Limits | Source | Date read |
|---|---|---|---|---|---|
| Hookstream | Free; Team $49; Scale custom | $1 per 10k deliveries over plan | 3 / 50 / custom endpoints | hookstream.example/pricing | 2026-11-20 |
| Pipewell | Pay as you go | $0.80 per 10k deliveries | not published | pipewell.example/pricing | 2026-11-20 |
| Relayfox | not published | not published | not published | relayfox.example | 2026-11-20 |

## 5. Scale by stack

| Package | Ecosystem | Monthly downloads | Dependents | Date read |
|---|---|---|---|---|
| @hookstream/sdk | npm | 212,000 | 640 | 2026-11-20 |
| pipewell | PyPI | 48,000 | not published | 2026-11-20 |

## 6. Signals

**Audit and compliance.** 3 rows (8, 9, 10) name an audit or a regulator as the reason to keep a delivery log. All three are in fintech.

**Self-hosting.** 2 rows (9, 13) run a self-hosted library for data isolation. No customer story names self-hosting.

**Price.** 2 rows moved vendors to cut cost: Tallyhouse (row 12, a Pipewell story) and row 14 (a Show HN post whose author left Hookstream over overage charges). One review on a review site calls Hookstream's overage "a surprise every month".

| Hypothesis | Supported, contradicted or silent | Rows |
|---|---|---|
| Replay is the reason teams switch | contradicted | 3 of 14 rows mention replay; 7 name missed deliveries |
| Fintech teams buy for the audit log | supported | 8, 9, 10 |

## 8. Queries

**GitHub code search**

```text
"@hookstream/sdk" filename:package.json
"pipewell" filename:requirements.txt
"pipewell" filename:pyproject.toml
```

**Show HN and Product Hunt**

```text
https://hn.algolia.com/api/v1/search?query=hookstream&tags=show_hn
```

**Team's own evidence**

```text
list_research_entries(limit: 200)
```

(One block for each of the other used sources.)

## Open decisions

1. Add a job board source on the next run? Recommend: yes, through Treg, since job posts were the one source skipped for lack of a tool.

## Decisions

- D1 | yes_no | use-case-harvest | Rebuild one use case from each of P1 Sending webhooks to customers, P2 Receiving and verifying events and P3 Replaying events on Rillway with use-case-builds? | recommend: yes | reason: P1 has the most rows (7), P2 the most named paying customers (2), and Rillway fits all three | score: 26/30 | evidence: research entry "Use cases: Sending webhooks to customers from a SaaS product" | artifact: uch-0003
