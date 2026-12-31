# Example: Use case builds for Rillway

> Match its specificity (harvest rows named, exact errors, product and setup kept apart, tracker state per problem), not its product, build count or numbers.

Rillway is an invented company that sells hosted webhook delivery. The harvest, the repository, the issues and every error below are invented.

## Title block

# Use case builds: Rillway delivery

Audience: platform-engineers · Harvest: artifacts/uch-0003 · Repository: rillway-labs/use-case-builds · 2026-11-24 to 2026-11-26 · Quiver: artifacts/ucb-0002

## 1. What we built

| Build | Pattern | Harvest row | Products used | Status | Result |
|---|---|---|---|---|---|
| 01 Merchant order events | P1 Sending webhooks to customers | 1 | Rillway delivery API, Node SDK | done | Fan-out, retries and signing work; per-endpoint rate limits are not configurable |
| 02 Billing events into a ledger | P2 Receiving and verifying events | 8 | Rillway inbound, Python SDK | done | Verification works; duplicate events reach the handler after a retry |
| 03 Replay after an outage | P3 Replaying events | 12 | Rillway replay, CLI | done | Replay by time range works; replay by endpoint needs the API, the CLI has no flag |

## 2. Builds

### 01 Merchant order events

- **Original:** Cartwell sends order and refund events to each merchant's URL and retries when the merchant is down (row 1).
- **Rebuild:** an order service posts 1,000 events to 20 test endpoints the team owns, 5 of them returning 503 for ten minutes.
- **Product surfaces:** Rillway delivery API (send, retry policy, signing secrets), Node SDK.
- **Working means:** the order service's tests pass; all 1,000 events reach all 20 endpoints within 15 minutes of the outage ending; each signature verifies with the endpoint's secret; no endpoint gets more than 10 requests a second.
- **Out of scope:** real merchant URLs and refunds; test endpoints the team owns stand in for merchants.
- **What worked:** tests passed; all 1,000 events arrived within 6 minutes of the outage ending; signatures verified on every endpoint.
- **What broke:** a slow endpoint received 40 requests a second; the docs show no setting to cap it (new, `dx-notes` decision D2).
- **Files:** `01-merchant-events/README.md`, `01-merchant-events/FRICTION.md`.

### 02 Billing events into a ledger

- **Original:** a regional lender prospect receives payment events and must prove each arrived once (row 8).
- **Rebuild:** a handler verifies inbound events and writes them to a ledger table with a unique event id.
- **Product surfaces:** Rillway inbound (event signatures, retries), Python SDK.
- **Working means:** the handler's tests pass; 500 valid events land in the ledger; all 50 tampered events are rejected with 401; each event id appears once in the ledger after a forced retry.
- **Out of scope:** the lender's real payment data and its reconciliation report; the build uses generated test payments.
- **What worked:** tests passed; 500 valid events landed in the ledger; all 50 tampered events were rejected with 401.
- **What broke:** after a forced retry, the handler received 3 events twice with the same id and no duplicate flag. Matches open issue rillway/platform#412.
- **Files:** `02-billing-ledger/README.md`, `02-billing-ledger/FRICTION.md`.

### 03 Replay after an outage

- **Original:** Tallyhouse replays the events its consumers missed during an outage (row 12).
- **Rebuild:** a consumer goes down for 30 minutes; the build replays the window.
- **Product surfaces:** Rillway replay API, Rillway CLI (`rillway replay`).
- **Working means:** `rillway replay` exits 0 for the outage window; every event from the window arrives once, in order; replay can target one endpoint from the CLI.
- **Out of scope:** Tallyhouse's consumers and alerting; the build uses one test consumer.
- **What worked:** `rillway replay --since 2026-11-26T10:00Z --until 2026-11-26T10:30Z` exited 0 and replayed 412 events once each, in order.
- **What broke:** `rillway replay --endpoint ep_7` fails with `unknown flag: --endpoint`; the API supports it. Docs problem, new, `dx-notes` decision D3.
- **Files:** `03-replay/README.md`, `03-replay/FRICTION.md`.

## 3. Hiccups

| When | What happened | Product or setup | Next |
|---|---|---|---|
| 2026-11-24 | Test endpoints on the builder's laptop were unreachable from the hosted service | setup | Moved test endpoints to a hosted test server |
| 2026-11-25 | Duplicate events after a forced retry | product | rillway/platform#412 (open) |
| 2026-11-25 | No per-endpoint rate limit setting | product | filed via dx-notes, decision D2 |
| 2026-11-26 | The CLI has no `--endpoint` flag for replay | product (docs) | filed via dx-notes, decision D3 |
| 2026-11-26 | The test server's TLS library rejected a certificate chain | setup (third-party tool) | Recorded only |

## 4. Product problems

| Problem | Builds | Severity | Tracker match | Status | dx-notes decision |
|---|---|---|---|---|---|
| Duplicate delivery after retry carries no duplicate flag | 02 | slowed | rillway/platform#412 | open | none |
| No per-endpoint rate limit | 01 | slowed | none | new | D2 |
| CLI replay can't filter by endpoint | 03 | annoyed | none | new | D3 |

## 5. Fit by pattern

| Pattern | Works | Works with a workaround | Blocked by | Evidence |
|---|---|---|---|---|
| P1 Sending webhooks to customers | fan-out, retries, signing | slow endpoints, by throttling in the sender | | build 01 |
| P2 Receiving and verifying events | verification | dedupe, by keying on event id in the handler | | build 02 |
| P3 Replaying events | replay by time range | replay by endpoint, through the API | | build 03 |

## 6. Coverage

3 builds run. 30 friction events: 3 product, 2 setup, 25 works. Tracker queried for all 3 product events (GitHub Issues, 6 searches). Secret scan: 2 key values checked, raw and base64, plus gitleaks, tree and history, 0 hits. Hypothesis "fintech teams buy for the audit log" touched by build 02: duplicates without a flag weaken the audit story.

## Decisions

- D1 | yes_no | use-case-builds | Push the 3 builds to rillway-labs/use-case-builds and open a pull request? | recommend: yes | reason: secret scan 0 hits across tree and history | score: 26/30 | evidence: 02-billing-ledger/FRICTION.md | artifact: ucb-0002
- D2 | yes_no | dx-notes | File 'No per-endpoint rate limit for slow customer endpoints' in GitHub Issues as drafted? | recommend: yes | reason: severity Slow, reproduced in build 01 | score: 29/35 | evidence: 01-merchant-events/FRICTION.md | artifact: dxn-0071
- D3 | yes_no | dx-notes | File 'CLI replay has no --endpoint flag; the API does' in GitHub Issues as drafted? | recommend: yes | reason: docs and CLI disagree, reproduced in build 03 | score: 27/35 | evidence: 03-replay/FRICTION.md | artifact: dxn-0072
