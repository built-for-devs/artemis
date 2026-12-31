# Example: Use case journeys for Rillway

> Match its specificity (one scenario per map, every row's starting point labelled, a status and evidence on every need, the coding agent kept apart from the developer, the rollup ranked by the rule), not its product, pattern count or numbers.

Rillway is an invented company that sells hosted webhook delivery. It follows the Rillway harvest and builds examples in `use-case-harvest` and `use-case-builds`. Every company, repository, page, issue, quote and figure below is invented.

## Title block

# Use case journeys: Rillway

Audience: platform-engineers · Harvest: artifacts/uch-0003 · Patterns: P1 Sending webhooks to customers from a SaaS product, P2 Receiving and verifying payment and billing events, P3 Replaying events after an outage (all 3) · Builds: artifacts/ucb-0002 · Products: Rillway delivery, Rillway inbound, Rillway replay · Coding agents: Claude Code, Cursor, Codex · 2026-12-01 · Quiver: artifacts/ucj-0001

## 1. How to read a map

- **Two lanes.** The developer, and the coding agent the developer drives to integrate Rillway (Claude Code, Cursor, Codex). Rillway has no runtime agent; if it had one, it would not be a lane.
- **Header.** Scenario, starting points, developer, environment, job to be done, entry path, product fit, harvest rows, builds.
- **Grid.** One row per stage, in journey order: milestone, what the developer thinks and asks, developer needs by surface, coding agent needs, friction, external touchpoints.
- **Statuses.** `[exists]`, `[partial]`, `[missing]`, `[unverified]`, each with a build (B01 to B03), a gap (G1 to G7, listed in section 5) or an evidence key (E1 to E6).

## 2. Evidence keys

| Key | Source |
|---|---|
| E1 | Use case harvest uch-0003, 2026-11-20 (14 rows, cited as #N) |
| E2 | Use case builds ucb-0002, 2026-11-24 to 2026-11-26; the builds record no coding agent |
| E3 | docs.rillway.example, read 2026-12-01: quickstart, sending, signing, inbound verification, replay API, CLI, MCP, pricing; no migration guide, no rate limit page |
| E4 | Live checks, 2026-12-01: `https://rillway.example` 200, page text starts "Webhook delivery with retries, signing and replay"; `https://rillway.example/pricing` 200, plans and "$1.20 per 10k deliveries over plan"; `https://docs.rillway.example` 200 with an empty `<div id="root">`; `https://docs.rillway.example/llms.txt` 404; `https://docs.rillway.example/guides/replay.md` 404; `https://docs.rillway.example/guides/replay` 200 with an empty `<div id="root">` and no page text; `https://mcp.rillway.example/mcp` with no credentials 401, `WWW-Authenticate: Bearer`, and with a project key 401 `invalid_token`; `https://github.example/rillway/cli/releases` latest v1.4.0; `https://rillway.example/changelog` 200 HTML, no feed link; `https://status.rillway.example` 200 |
| E5 | Feedback records: r_101 (duplicate events after a retry), r_104 (no way to cap the delivery rate) |
| E6 | Tracker: rillway/platform and rillway/docs issues, searched 2026-12-01 |

| Build | Pattern | Writeup |
|---|---|---|
| B01 Merchant order events | P1 | ucb-0002, build 01 |
| B02 Billing events into a ledger | P2 | ucb-0002, build 02 |
| B03 Replay after an outage | P3 | ucb-0002, build 03 |

## 3. What every pattern shares today

| Surface | Developer | Coding agent |
|---|---|---|
| Website | Home page names webhook delivery, retries, signing and replay [exists] (E4) | Home page is server-rendered and readable [exists] (E4) |
| Docs | Guides for sending, signing, inbound and replay [exists] (E3); no migration guide [missing] (E3) | Docs render client side: `llms.txt` and `.md` 404, pages return no text [missing] (G6, E4) |
| Console or dashboard | Projects, API keys, delivery log per endpoint [exists] (B01, B02) | Key creation needs a person [exists, by design] (E3) |
| CLI | `rillway` v1.4.0 with `send`, `replay`, `usage` [exists] (E3, E4) | `--json` output and `RILLWAY_TOKEN` for unattended runs [exists] (E3); no skill or rules file [missing] (E3) |
| SDKs and integrations | Node and Python SDKs [exists] (B01, B02) | Copyable examples in both [exists] (E3) |
| MCP | Hosted MCP with browser sign-in [exists] (E3) | No sign-in without a browser: a project key gets `401 invalid_token` [missing] (G2, E4) |
| Support | Status page and forum [exists] (E4); changelog as HTML [exists] (E4) | No changelog feed [missing] (G7, E4) |

## 4. Maps

### P1. Sending webhooks to customers from a SaaS product

| | |
|---|---|
| Scenario | A backend engineer on the order platform at Cartwell (#1): the order service fans every order and refund event out to each merchant's URL, about two million events a day, on the Hookstream SDK in Node, signed so merchants can verify them. Merchants wait on refunds, and the pain in the source is "Merchants kept missing refunds when their server was down". Supporting: Parcelyard (#3) sends shipment status to about 3,000 retailer endpoints every few minutes and "left Relayfox after two outages in a month"; Quillstack (#4) resent failed sends from "a cron job and a Postgres table of failed sends". The constraint: a merchant that is down must still get every refund, once its server is back. |
| Starting points | Across all 7 P1 rows. **Ran their own retry queue (3):** #1 Cartwell, sourced: "We ran retries off our own job queue until refunds started going missing" (hookstream.example/customers/cartwell); #4 Quillstack, sourced: "a cron job and a Postgres table of failed sends" (hookstream.example/customers/quillstack); #6 Tidemark, sourced: "Pipewell replaced the cron job we used to resend failed webhooks" (reviews.example/pipewell/tidemark). **Switching from another vendor (1):** #3 Parcelyard, sourced: "left Relayfox after two outages in a month" (hookstream.example/customers/parcelyard). **Bringing existing code (1):** #5 brightfold/sender, Likely: existing code; the first commit is a Go sender with its own retry loop, and `@hookstream/sdk` arrives eight months in. **Nothing built (1):** #2 ferrous-ci/notify, Likely: nothing built; repository created 2025-03 and `pipewell` is in the first commit's `requirements.txt`. **Unsure (1):** #7 prospect, logistics SaaS: research entry r_93 states the workflow only, the company site has no engineering pages, no repository found. |
| Developer | Backend engineer on a platform team at a commerce or logistics SaaS; Node or Python; most have run a job queue before (5 of 7 rows ran a queue, brought code or switched vendors). |
| Environment | The order service in containers, reading events from a queue; runs unattended. An on-call engineer is present during merchant outages. Existing tools: a queue, Postgres, the current vendor's SDK. |
| Job to be done | Send each order and refund event to every merchant's endpoint, retry until it lands, and sign it so the merchant can verify it. |
| Entry path | Node SDK from the order service. The coding agent reads the docs to write the sender and uses the CLI with `--json` to check deliveries. MCP is optional. |
| Product fit | Rillway delivery: fits (B01: fan-out, retries and signing worked). Rillway replay: partial, for merchant outages (B03: by time range only from the CLI). Rillway inbound: no, it receives events. |
| Harvest rows | #1 to #7 |
| Builds | B01 (row #1, against 20 test endpoints the team owns); B03 for replay |

| Stage | Milestone | Developer thinks and asks | Developer needs | Coding agent needs | Friction | External touchpoints |
|---|---|---|---|---|---|---|
| Discovery | Finds Rillway while searching for hosted webhook retries and can say it sends, retries and signs | **Thinks:** Merchants keep missing refunds when their server is down, and our retry queue is what pages me at night.<br>**Asks:** Does it retry until the merchant is back, and for how long? Is every payload signed? | Website: page that names sending webhooks to customers [exists] (E4)<br>Docs: comparison with the vendor we use today [missing] (E3) | A public page it can read when asked which hosted service retries webhooks [exists] (E4) | none | Search; Hookstream customer stories (E1 #1, #3); a Pipewell review (E1 #6) |
| First Impression | Can say whether two million events a day fit and what changes from today's sender | *Ran their own retry queue:* **Thinks:** Our table of failed sends holds up until a big merchant goes down for a day. I need the retry schedule and the volume limits before I pull it out. **Asks:** What is the retry schedule? Does two million events a day fit one plan?<br>*Switching from another vendor:* **Thinks:** We moved after two outages in a month. I need to know what changes besides the endpoint URL, and whether merchants re-verify signatures. **Asks:** Can I keep each merchant's signing secret? Is there a migration guide?<br>*Nothing built or existing code:* **Thinks:** My coding agent will write the sender from the docs, so the docs have to be readable by it. **Asks:** Is there a quickstart for fan-out? | Docs: retry schedule [exists] (E3)<br>Website: plan limits by volume [exists] (E4 pricing)<br>Docs: migration guide that keeps signing secrets [missing] (E3) | Docs as markdown or through `llms.txt` [missing] (G6) | Rough G6 ([rillway/docs#88](https://github.example/rillway/docs/issues/88)) | Hookstream SDK docs, the team's current sender |
| Onboarding Setup | Holds a project key in the order service's environment, and the Node SDK sends one test event to a test endpoint | *Ran their own retry queue:* **Thinks:** I want one signed test event from staging before I touch the order queue. **Asks:** One project per environment, each with its own key?<br>*Switching from another vendor:* **Thinks:** Our 3,000 retailer endpoints live in the old vendor. **Asks:** Can I import endpoints and secrets, or do I recreate them?<br>*Bringing existing code:* **Thinks:** Our Go sender has its own retry loop. I want to swap its HTTP call for the SDK and delete the loop, not run two retry schedules. **Asks:** Can I turn off the SDK's retries while both run, or does the API always retry?<br>*Nothing built:* **Thinks:** My coding agent writes the sender, so it needs the quickstart and a way to see the test event arrive without me clicking. **Asks:** Can it sign in to the MCP from a terminal? | Console: API keys per project [exists] (B01)<br>SDKs: Node install and send [exists] (B01)<br>Docs: endpoint import from another vendor [missing] (E3)<br>SDKs: turning the client's retries off [unverified] (E3 does not say; not built from existing code) | CLI with `RILLWAY_TOKEN` and `--json` to confirm the test event [exists] (E3, E4)<br>MCP sign-in without a browser [missing] (G2)<br>Quickstart as markdown [missing] (G6) | Slow G2 ([rillway/platform#455](https://github.example/rillway/platform/issues/455))<br>Rough G6 | npm `@rillway/node`; the team's secret store |
| First Value | 1,000 order events reach 20 test endpoints after five of them are down for ten minutes, each signature verifies, and no endpoint gets more than 10 requests a second | **Thinks:** The refund that went missing last month is the test: five merchants down for ten minutes, and every event lands when they come back. One merchant's server falls over above 10 requests a second.<br>**Asks:** Can I cap the rate for one slow merchant? Where do I see the events still retrying? | SDKs: fan-out, retries, signing [exists] (B01: all 1,000 arrived within 6 minutes)<br>Product: per-endpoint rate limit [missing] (G3; B01: 40 requests a second)<br>Console: delivery log per endpoint [exists] (B01) | Fan-out example it can copy [exists] (E3)<br>Which coding agent built B01 [unverified] (E2 records none) | Slow G3 (task open: "Add per-endpoint rate limits") | The team's test endpoints (B01) |
| Adoption | The sender runs in the order service's deploy with the key in the environment, and one merchant's missed events are resent after an outage | **Thinks:** A merchant was down all weekend. I need to resend only their events, not replay two million.<br>**Asks:** Can I replay one endpoint from the CLI during an incident, or only from the API? | Product: replay by time range [exists] (B03)<br>CLI: replay one endpoint [missing] (G5; B03 got `unknown flag: --endpoint`)<br>API: replay one endpoint [exists] (B03, E3) | A CLI flag it can call from the incident runbook [missing] (G5)<br>An error that names the bad flag [exists] (B03) | Slow G5 (dx-notes decision D3 in ucb-0002) | The team's incident runbook |
| Expansion | Can state which plan covers two million events a day, the price over plan, and how the on-call engineer is added | **Thinks:** Volume doubles in the holiday weeks. I need the over-plan price before finance asks.<br>**Asks:** What does each 10,000 over plan cost? Can on-call see the delivery log without admin rights? | Website: usage price [exists] (E4 pricing: "$1.20 per 10k deliveries over plan")<br>Console: team invites with roles [unverified] (needs a paid test account) | Usage it can read: `rillway usage --json` [exists] (E3) | none | The team's procurement review |
| Advocacy | Knows where to report a delivery bug, where to ask, and where to read what changed | **Thinks:** When a fix for rate limits ships, I want to know without checking a page every week.<br>**Asks:** Is there a changelog feed? Where do I report a bug? | Support: status page and forum [exists] (E4)<br>Docs: changelog [exists] (E4) | Changelog feed it can read [missing] (G7) | Rough G7 | The forum |

### P2. Receiving and verifying payment and billing events

| | |
|---|---|
| Scenario | A platform engineer at a regional lender prospect (#8): the payment provider posts payment events to an inbound URL; each is verified, queued and written to the ledger; the service retries for a day and replays from the queue. "Our auditors want proof every event arrived once." Supporting: Ledgerline (#9) keeps billing events for audit and keeps the payloads in its own network. The constraint: an auditor checks that each event landed exactly once. |
| Starting points | Across all 4 P2 rows. **Ran their own receiver (1):** #8, sourced: "we built our own receiver on a queue" (research entry r_88). **Must keep data in-house (1):** #9 Ledgerline, sourced: "event payloads never leave our VPC, so we run the relay library in our own cluster" (ledgerline.example/engineering/billing-events). **Switching from another vendor (1):** #10 Brookvault, sourced: "moved off Hookstream when disputes needed an audit trail" (relayfox.example/customers/brookvault). **Nothing built (1):** #11 Pennyroll, Likely: nothing built; repository created 2025 with four contributors, and the first commit adds its own signature check with no vendor package. |

(Developer to Builds, and the grid, follow the same lines and columns. First Impression splits by starting point: the must-keep-data-in-house team stops at G1.)

### P3. Replaying events after an outage

| | |
|---|---|
| Scenario | A platform engineer at Tallyhouse (#12): after an outage, the consumers replay the events they missed, by time window; the team moved off self-hosting and "cut our delivery bill by 40%". Supporting: #14, a Show HN author who left Hookstream over overage charges. The constraint: every missed event arrives once and in order. |
| Starting points | Across all 3 P3 rows. **Ran their own infrastructure (1):** #12 Tallyhouse, sourced: "moving off self-hosting" (pipewell.example/stories/tallyhouse). **Must keep data in-house (1):** #13 vantage-ops/hookvault, Likely: must keep data in-house; the first README says "every event stays inside your network" and there is no hosted option. **Switching from another vendor (1):** #14, sourced: "left Hookstream over overage charges" (news.example/item/48120). |

(Developer to Builds, and the grid, follow the same lines and columns.)

## 5. Rollup

Ranked by journey-audit's rule: severity points, then stage order, then minutes lost from the builds; same-cause entries grouped. G5 was logged `annoyed` and lost 10 minutes, so it is Slow. "All" means every pattern mapped here meets the gap through the shared baseline. This is the product's first report, so the IDs follow the ranks.

| Rank | Gap | Surface | Stage | Severity | Patterns | Evidence | Owner |
|---|---|---|---|---|---|---|---|
| 1 | G1. No self-hosted or in-network option: #9 and #13 keep event data in their own network; pricing and docs offer hosted only | Product | First Impression | Blocker | P2, P3 | E1 #9, #13; E3 pricing | Product |
| 2 | G2. Hosted MCP signs in only through a browser: a project key gets `401 invalid_token` and there is no device flow, so a coding agent in CI cannot use it; the CLI with `RILLWAY_TOKEN` is the documented path | MCP | Onboarding Setup | Slow | all | E4; [rillway/platform#455](https://github.example/rillway/platform/issues/455) | MCP |
| 3 | G3. No per-endpoint rate limit: a slow endpoint got 40 requests a second | Product, docs | First Value | Slow | P1 | B01 (25 minutes lost); E5 r_104; task open | Product |
| 4 | G4. A retry delivers some events twice with the same id and no duplicate flag | Product | Adoption | Slow | P2 | B02 (35 minutes lost); E5 r_101; [rillway/platform#412](https://github.example/rillway/platform/issues/412) | Product |
| 5 | G5. CLI replay has no `--endpoint` flag; the API has it | CLI, docs | Adoption | Slow | P1, P3 | B03 (10 minutes lost); dx-notes decision D3 in ucb-0002 | CLI |
| 6 | G6. Docs can't be fetched as text: `llms.txt` and `.md` 404, pages render client side | Docs | First Impression | Rough | all | E4; [rillway/docs#88](https://github.example/rillway/docs/issues/88) | Docs |
| 7 | G7. Changelog is HTML only, with no feed | Support | Advocacy | Rough | all | E4 | Docs |

### The first ten, as fixes

| Rank | Fix | Unblocks | Cost seen | Owner |
|---|---|---|---|---|
| 1 | G1. Decide on a self-hosted or in-network option for inbound and replay | Teams that keep event data in their network (P2, P3) | not built; #9 and #13 rule out hosted only | Product |
| 2 | G2. Accept a project key, or a device flow, on the hosted MCP | Coding agents in CI (all) | not built: the builds record no coding agent | MCP |
| 3 | G3. Add per-endpoint rate limits (task open: "Add per-endpoint rate limits") | Slow merchant endpoints (P1) | 25 minutes in B01 | Product |
| 4 | G4. Flag duplicate deliveries after a retry | Audit-grade ledgers (P2) | 35 minutes in B02 | Product |
| 5 | G5. Add `--endpoint` to `rillway replay` | Incident replays for one customer (P1, P3) | 10 minutes in B03 | CLI |
| 6 | G6. Serve the docs as markdown with an `llms.txt` | Every coding agent reading the docs (all) | every fetch returns no text (E4) | Docs |
| 7 | G7. Publish the changelog as a feed | Teams waiting on a fix (all) | not built | Docs |

### Gaps per surface

| Surface | Gaps |
|---|---|
| Product | G1, G3, G4 |
| MCP | G2 |
| Docs | G3, G5, G6 |
| CLI | G5 |
| Support | G7 |

### Where the coding agent lane breaks first

1. It cannot sign in to the hosted MCP without a person (G2).
2. It cannot replay one endpoint from the CLI (G5), so incident runbooks call the API by hand.
3. It cannot read the docs (G6): every fetch returns no text.

What works today: the CLI with `--json` and `RILLWAY_TOKEN`, and copyable SDK examples (E3).

## 6. Coverage and limits

3 patterns mapped from harvest uch-0003 and builds ucb-0002 (3 builds). 14 rows researched for starting points: 9 sourced, 4 likely, 1 unsure. 11 live checks with the session's fetch tool (E4); browser adapter not connected. Tracker searched for the 4 gaps with no link yet (GitHub Issues). The builds record no coding agent, so coding agent needs at First Value and Adoption are `unverified` where only a build could show them. Team roles in the console were not checked: no paid test account.

## Open decisions

1. Run the next builds with the coding agent recorded per build? Recommend: yes, so the coding agent lane rests on builds, not only on docs and live checks.

## Decisions

- D1 | yes_no | use-case-journeys | Create a task to decide on a self-hosted or in-network option (product, Blocker, blocks P2 and P3)? | recommend: yes | reason: the only Blocker; two rows rule out hosted only | score: 37/40 | evidence: https://rillway.example/pricing | artifact: ucj-0001
- D2 | yes_no | use-case-journeys | Create a task to accept a project key or a device flow on the hosted MCP (MCP, Slow, blocks all)? | recommend: yes | reason: no headless sign-in for coding agents; blocks all 3 patterns | score: 37/40 | evidence: https://github.example/rillway/platform/issues/455 | artifact: ucj-0001
- D3 | yes_no | use-case-journeys | Create a task to flag duplicate deliveries after a retry (product, Slow, blocks P2)? | recommend: yes | reason: 35 minutes lost in B02; auditors are P2's reason to buy | score: 37/40 | evidence: https://github.example/rillway/platform/issues/412 | artifact: ucj-0001
- D4 | yes_no | use-case-journeys | Create a task to add --endpoint to rillway replay (CLI, Slow, blocks P1 and P3)? | recommend: yes | reason: 10 minutes lost in B03; the API already supports it | score: 37/40 | evidence: ucb-0002 build 03 FRICTION.md | artifact: ucj-0001
- D5 | yes_no | use-case-journeys | Create a task to serve the docs as markdown with an llms.txt (docs, Rough, blocks all)? | recommend: yes | reason: blocks all 3 patterns; every coding agent fetch returns no text | score: 37/40 | evidence: https://docs.rillway.example/llms.txt | artifact: ucj-0001
- D6 | yes_no | use-case-journeys | Create a task to publish the changelog as a feed (support, Rough, blocks all)? | recommend: yes | reason: blocks all 3 patterns | score: 37/40 | evidence: https://rillway.example/changelog | artifact: ucj-0001

D1 as raised in Quiver. Its `summary` shows the same title, description and priority:

```json
{
  "action": {
    "skill": "use-case-journeys",
    "params": {
      "mode": "task",
      "product": "rillway",
      "harvest_id": "uch-0003",
      "gap_id": "G1",
      "artifact_id": "ucj-0001",
      "task": {
        "title": "Decide on a self-hosted or in-network option for inbound and replay",
        "description": "Gap: rillway/G1\nNo self-hosted or in-network option; pricing and docs offer hosted only. Blocks: Receiving and verifying payment and billing events; Replaying events after an outage. Evidence: harvest uch-0003 rows #9 and #13; https://rillway.example/pricing",
        "priority": "high"
      }
    }
  },
  "idempotency_key": "use-case-journeys:rillway:uch-0003:G1"
}
```
