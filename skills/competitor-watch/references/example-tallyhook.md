# Example: Competitor brief for Tallyhook

> Match its specificity (owners named, skipped options with reasons, open decisions listed), not its channel mix, lengths or numbers.

Tallyhook is an invented webhook delivery service for developers. It sells to platform engineers at companies that send webhooks to their own customers. Its differentiator is a flat price per endpoint with no event meter.

## Title block

# Competitor brief: Relaybox, Hookmill

Audience: platform-engineers · Window: 14 to 27 Nov 2026 · Written: 27 Nov 2026 · Owner: Priya Raman, product marketing · Quiver: quiver.example/artifacts/cb-0412

## 1. What needs a response

Three changes cleared the threshold of 3; one needs a response. Relaybox moved to per-event billing with 500,000 free events a month, which neutralises our "flat price per endpoint, no event meter" differentiator for teams under that volume. Proposed: redraft the pricing comparison page against the new Relaybox unit. Hookmill's two changes need no response.

## 2. Changes

| # | Competitor | Change | Type | Evidence grade | Source | Observed | Captured | Significance | Anchor |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Relaybox | Billing unit changed from endpoints to events; Free tier includes 500,000 events a month; Pro is $49 for 5,000,000 events | pricing | A | relaybox.example/pricing | 19 Nov | 27 Nov | 4 | Differentiator "flat price per endpoint, no event meter"; platform-engineers |
| 2 | Hookmill | Publishes "Migrating from Tallyhook" guide with a CLI that imports endpoints | docs and DX | A | hookmill.example/docs/migrate-tallyhook | 21 Nov | 27 Nov | 3 | Switching dynamic "migration costs a day of endpoint re-registration"; platform-engineers |
| 3 | Hookmill | Retry schedule is configurable per endpoint, up to 12 attempts | capability | A | hookmill.example/changelog#2026-11-24 | 24 Nov | 27 Nov | 3 | Pillar "Retries you can reason about"; platform-engineers |

Row 1 note: the Pro price for 5,000,000 events is quoted from their page; their overage rate is not published.

## 3. Reading against our positioning

**Row 1.**
- *What they say:* "Pay for events, not endpoints. 500,000 free every month."
- *What we say:* "One flat price per endpoint. No event meter, no overage surprises." (tallyhook.example/pricing, hero)
- *What differs:* below 500,000 events a month Relaybox is free and we are not; the platform-engineers entry in context puts median volume at 2.1 million events a month (research entry "Volume survey, Sep 2026"), so most of the audience sits above their free line.

**Row 2.**
- *What they say:* "Import your Tallyhook endpoints in one command."
- *What we say:* the switching dynamic in context says moving away from us costs a day of re-registration. The guide shortens that. No live page of ours makes the claim, so nothing contradicts.
- *What differs:* the objection "hard to leave" no longer holds for the audience. It is still not a reason to choose them.

**Row 3.**
- *What they say:* "Set retry timing per endpoint. Up to 12 attempts."
- *What we say:* "Retries you can reason about" (pillar), supported on tallyhook.example/docs/retries by a fixed 8-attempt schedule.
- *What differs:* configurability is a capability we do not offer. The pillar is about predictability, which a fixed schedule serves; no contradiction, but a buyer can read their page as flexibility versus ours as rigidity.

## 4. Responses

| Decision | Change # | Response | Skill that does it | Owner | Output | Due |
|---|---|---|---|---|---|---|
| D1 | 1 | Redraft the Relaybox comparison page with a cost table at 500,000, 2,100,000 and 10,000,000 events | competitors | Priya Raman | Updated comparison artifact | 4 Dec 2026 |

## 5. Held back

| Competitor | Change | Evidence grade | Significance | Reason held |
|---|---|---|---|---|
| Relaybox | Kafka sink "in progress", per a Reddit thread | C | 2 | Unconfirmed, no source from Relaybox; capped at 2 |
| Relaybox | Docs sidebar reorganised | A | 1 | No anchor in context |
| Hookmill | New dark theme on dashboard | A | 0 | No buyer-visible effect on any claim |

## 6. Coverage

| Competitor | Window | Newest scan | Scan decision | Pages read in session | Not covered |
|---|---|---|---|---|---|
| Relaybox | 14 to 27 Nov | 27 Nov | none needed | no | Overage rate, not published |
| Hookmill | 14 to 27 Nov | 27 Nov | none needed | no | Community server, no listening adapter connected |

Treg would add traffic and keyword movement for both domains; it is not connected.

## Open decisions

1. D1 | yes_no | Redraft the Relaybox comparison page against per-event pricing and a three-volume cost table? Recommend: yes, because 4 of 5 platform-engineers in the Sep survey sit above their free line and the page still says "no event meter" is unique.

## Variant: a run with one new competitor and no scan

Two weeks later, Tallyhook adds Signalpost to the watch list. The workspace has no AI model connected, so Quiver has not scanned Signalpost and can't re-scan Relaybox or Hookmill. Signalpost has no saved baseline either. The run reads the watched pages itself with the session's fetch tool, as plain HTML. Every page has its main content without JavaScript, so no browser is needed. Only the parts that differ from the brief above are shown.

### 1. What needs a response

No change cleared the threshold of 3. No response needed. One new baseline: Signalpost.

### 2. Changes

No change reached the threshold.

### New baselines

#### Signalpost

- **What it says it is:** "Webhook delivery with replay built in." (signalpost.example)
- **How it works:** a hosted sender; you post events to its API and it delivers them to your customers' endpoints, with a replay button per endpoint.
- **What it measures:** delivered events. "$0.40 per 10,000 delivered events. No free tier." (signalpost.example/pricing)
- **Proof:** names two customers, Ferrow and Quillbank, with logos and no figures.
- **What it doesn't say:** nothing about retry schedules or ordering on the homepage, pricing page or docs index.
- **Against our context:** bills per event, against our differentiator "flat price per endpoint, no event meter". Silent on our pillar "Retries you can reason about".
- **Watch next time:** a free tier on the pricing page; an ordering or retries page in the docs.
- **Read:** signalpost.example, signalpost.example/pricing, signalpost.example/docs, all plain, 11 Dec 2026.

### 3. Reading against our positioning

No change scored 3 or more.

### 4. Responses

No responses.

### 5. Held back

| Competitor | Change | Evidence grade | Significance | Reason held |
|---|---|---|---|---|
| Hookmill | Homepage line "Replay any hour, on every plan" is not in the 27 Nov extract | A | 2 | May be new, can't date it; the extract may have left it out |

### 6. Coverage

| Competitor | Window | Newest scan | Scan decision | Pages read in session | Not covered |
|---|---|---|---|---|---|
| Relaybox | 27 Nov to 11 Dec | 27 Nov | can't scan: no AI model connected | fetch, plain; compared with the 27 Nov scan | none |
| Hookmill | 27 Nov to 11 Dec | 27 Nov | can't scan: no AI model connected | fetch, plain; compared with the 27 Nov scan | none |
| Signalpost | baseline | none | can't scan: no AI model connected | fetch, plain; nothing to compare with | Changelog, none listed |

Saved for the next run to compare with: the research entries `Competitor baseline: Signalpost` and `Competitor baseline: Hookmill` (its homepage has a line the 27 Nov extract doesn't). The pricing block of the first:

```
pricing | https://signalpost.example/pricing | plain | read 2026-12-11
"$0.40 per 10,000 delivered events. No free tier."
```

Seen keys marked after the save: `signalpost-baseline-2026-12-11`, `hookmill-homepage-replay-any-hour-2026-12-11`.

### The next run

On 18 Dec Quiver still can't scan. Signalpost's pricing page has changed, with no date on it and no announcement. The run compares it with the saved baseline and reports one change:

| # | Competitor | Change | Type | Evidence grade | Source | Observed | Captured | Significance | Anchor |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Signalpost | Price per 10,000 delivered events went from "$0.40" to "$0.60" | pricing | A | signalpost.example/pricing | unknown, after 11 Dec | 18 Dec | 4 | Differentiator "flat price per endpoint, no event meter"; platform-engineers |

Coverage for Signalpost: window 11 to 18 Dec, `fetch, plain; compared with the 11 Dec saved baseline`. The run then updates the pricing block of `Competitor baseline: Signalpost` and leaves the others as they were, so the run after it doesn't report the same change.
