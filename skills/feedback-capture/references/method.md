# Method detail

Loaded by `feedback-capture` when a step needs the record fields, the scales, the matching rule or the routing test. The other feedback skills (`feedback-route`, `feedback-close`, `feedback-trends`, `support-insights`) use this record shape.

## The record

A feedback record is a Quiver research entry with the tags below. Its body has these fields in order.

| Field | What goes in it |
|---|---|
| Title | The problem in six to twelve words, written as the developer would say it |
| Type | One of: bug, missing capability, DX friction, docs gap, pricing, praise |
| Problem | One to three sentences: what the developer is trying to do and what stops them |
| Ask | What they asked for, in their words, if anything |
| Who | Distinct voices: role, company size band, stack, audience slug. No emails. A name only when credit is permitted |
| Source | Source type and link: a meeting id, an issue URL, a message id, a ticket id |
| Dates | First seen, last seen |
| Severity | blocks, slows or annoys |
| Workaround | What they do instead, if they said |
| Credit | `credit: ok` (may be named in public replies), `credit: anonymous` (default), or `credit: no` (do not mention them) |
| Quote | At most 40 words, with "from notes" when not verbatim |
| Status | new, routed, shipped, closed or declined |
| Ticket | The tracker URL once routed |

Tags: `feedback`, `status:<status>`, `type:<type>`, `audience:<slug>`, `source:<meetings|repo|email|support|other>`, `severity:<level>`, and one `theme:<slug>` once `feedback-trends` assigns it.

## Type

| Type | Use when | Routes to |
|---|---|---|
| bug | The product does not do what its docs say | Engineering, through `feedback-route` |
| missing capability | The product cannot do something the developer needs | Engineering, through `feedback-route` |
| DX friction | It can do it, with extra steps, unclear errors or poor ergonomics | Engineering or DX owner, through `feedback-route` |
| docs gap | The answer exists or should exist in docs | Docs owner, as a task |
| pricing | Cost, limits or packaging | Pricing owner, as a task |
| praise | Something worked well | Counted; used by `feedback-trends` and `roadmap-comms` |

## Severity

| Level | Test |
|---|---|
| blocks | The developer cannot complete the job, or stopped using the product |
| slows | They complete the job with a workaround or notable extra effort |
| annoys | The job is done; it is a rough edge |

Take severity from what the developer did, not from the tone of the message.

## Matching rule

Two statements are the same problem when a fix to one would resolve the other for the developer. Same words are not required; same cause is. Different symptoms of one cause are one record, with the symptoms in the Problem field. Same words with different causes (two kinds of "timeout") are two records.

When unsure, create the record and add the line "Possibly the same as <record id>". `feedback-trends` resolves it.

## Distinct voices

The count for a record is distinct developers. One developer repeating the same point across three calls is one voice. Two developers at one company are two voices when they hit it independently, one when one forwarded the other's message. Record the company band to let `feedback-trends` weight by account.

## Routing test

Offer a route decision when any of these holds, and there is no ticket:

1. Two or more distinct voices.
2. Severity `blocks` for one voice, and the type is bug, missing capability or DX friction.
3. The record matches an entry in `activeHypotheses`.

Docs gaps and pricing feedback become a task with an owner, never a route decision. Praise and singletons stay `status:new`.

## Worked example

Source: an issue "Retries hammer our service" on the public repo, and a call note from the same week. Statement 1 (issue): "Your retry ignores the Retry-After header and our service gets 5 hits in 2 seconds." Statement 2 (call, different company): "We had to turn retries off because of rate limits." Same cause: retries do not respect rate-limit headers. One record: type bug, severity blocks for the second voice, 2 voices. Two voices meets the test. A route decision is raised once.

## Cleaning a source

- Strip signatures, disclaimers and quoted reply chains before reading.
- A forwarded email is one source with the original sender's role, not the forwarder's.
- A support ticket pasted in is a source of type support; do not copy the customer's email or account id into the record.
- A public issue is already public. Link it; quote less than 40 words; still apply the credit default of anonymous in anything the workspace writes.
