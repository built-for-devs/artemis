# Example: Page copy for Tidewatch

> Match its specificity (owners named, skipped options with reasons, open decisions listed), not its channel mix, lengths or numbers.

Tidewatch is an invented company: uptime and latency monitoring for teams that run public APIs. Every section of the template is present, in order.

## Title block

# Page copy: Tidewatch homepage

Audience: on-call engineers at API-first companies · 2026-11-27 · Owner: Hannah Cole, product marketing · Page type: homepage · Primary action: start a free monitor · Quiver: artifact link

## 1. Diagnosis and brief

Situation B: the draft argues against alert noise in a first-person voice ("we got paged for a DNS blip and slept through the real outage"), uses "paged" and "blip", and skips features on purpose. The run restored that angle and fixed a buried lead.

| Input | What it tells us | Locked or free |
|---|---|---|
| Vocabulary: "paged", "blip", "the real outage" | Engineers' own words, kept | Locked |
| Most words spent on the story of a missed outage | Priority is trust in the alert | Locked |
| No pricing, no integrations section | Scope choice | Locked |
| `learnings`: "speed claims without a measured figure underperformed" | Do not lead with "fast" | Applied |

## 2. Page copy

| Section | Headline | Body | CTA |
|---|---|---|---|
| Hero | An alert you believe at 3 a.m. | Tidewatch checks your API from six regions and pages you only when three of them agree. The median alert reaches your phone 41 seconds after the first failed check. | Start a free monitor |
| Problem | You were paged for a DNS blip and slept through the real outage | Single-location checks fail on their own network. After the third false page, the fourth one gets ignored. | |
| How it works | Three regions must agree | Each check runs from six regions. A failure in one is logged. A failure in three pages you, with the region list and the last good response attached. | See a sample alert |
| Proof | 112 endpoints, one October | Across 112 customer endpoints in October 2026, Tidewatch sent 38 pages. 34 were real outages. `[NEED: customer name and permission to quote the 34 of 38 split]` | |
| Close | Start with one endpoint | Paste a URL and get the first check in under a minute. | Start a free monitor |

## 3. Annotations

| Element | Choice | Principle |
|---|---|---|
| Hero headline | "An alert you believe" leads with the outcome the engineer wants | Clarity over cleverness |
| "Three regions must agree" | The mechanism is stated as a rule a reader can verify | Specificity |
| "paged", "blip" | Kept from the draft | Customer language over company language |
| Proof row | Counts are stated; the split is flagged | Claims must be supportable |

## 4. Alternatives

| Element | Option | Copy | Rationale |
|---|---|---|---|
| Hero headline | A | An alert you believe at 3 a.m. | Favors the on-call engineer who has ignored a page |
| Hero headline | B | Page me when three regions agree | Favors the evaluator who wants the rule in the first line |
| Hero headline | C | Fewer pages, all of them real | Favors the engineering manager counting interrupts |
| Primary CTA | A | Start a free monitor | Names what the visitor gets |
| Primary CTA | B | Check my endpoint | Lower commitment for visitors from the docs |

## 5. Claims and gaps

| Claim | Source in `proofPoints` or context | Status | Evidence that would unlock it |
|---|---|---|---|
| Median alert 41 seconds after the first failed check | `proofPoints`: October 2026 internal measurement | Supported | None |
| 112 endpoints, 38 pages | `proofPoints`: same measurement | Supported | None |
| 34 of 38 pages were real outages | Not found | Flagged `[NEED]` | Hannah Cole gets the customer's written permission and the incident list from support |
| "Six regions" | Context: `keyDifferentiators` | Supported | None |

## 6. Meta content

- Title: Tidewatch: API monitoring that pages you when three regions agree
- Description: Check your API from six regions and get paged only when three agree. Start a free monitor on one endpoint in under a minute.

## Open decisions

1. Use this copy as the current draft for the homepage? Recommend: yes, with the `[NEED]` row left visible to the reviewer.
2. Hero headline: A, B or C? Recommend: A.
