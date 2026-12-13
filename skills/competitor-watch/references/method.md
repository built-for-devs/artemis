# Method detail

Loaded by `competitor-watch` when a step needs the scale, the grades or the taxonomy.

## Significance scale

Significance measures what a change does to the workspace's own claims, for the audience being served. It does not measure how large the competitor is or how loud the change is.

| Score | Meaning | Test |
|---|---|---|
| 0 | No buyer-visible effect | Internal refactor, typo fix, a page moved with the same content |
| 1 | Visible but outside our audience or stage | A feature for a segment the audience entry excludes; a change with no named anchor in our context |
| 2 | Inside our audience, touches none of our claims | A new SDK for a language we do not claim; a docs reorganisation |
| 3 | Touches a messaging pillar, an objection or a switching dynamic, no contradiction | They add a capability one of our pillars is about; they publish a migration guide from us |
| 4 | Contradicts or neutralises a key differentiator or a proof point, or changes price or packaging for our audience | They match the differentiator; they drop a price to below ours for the same unit |
| 5 | Removes the reason an audience entry would pick us, confirmed by two sources | A differentiator is free in their open-source tier and their docs and changelog both say so |

Rules for the score:

- Name the anchor: the exact entry in `messagingPillars`, `keyDifferentiators`, `objections`, `switchingDynamics` or `proofPoints`, and the audience slug. No anchor means 1.
- A change that touches several anchors takes the highest score, and lists all anchors.
- Grade C evidence caps the score at 2. Grade B caps at 4. A 5 needs two independent grade A or B sources.
- A claim that appears on a live page (check `list_content`) raises a 3 to a response when the evidence is grade A.

## Evidence grades

| Grade | Source | May create a decision |
|---|---|---|
| A | The competitor's own page, docs, pricing page, changelog, repo or status page, captured with a URL and a date | Yes |
| B | A credible secondary source: a maintainer's post, a package registry listing, press with a named author, a conference talk | Yes, at significance 4 or 5 only |
| C | Community talk, a rumour, an uncaptured screenshot, a review | No. Report as unconfirmed |

Record the capture date separately from the observed date. A pricing page captured on 19 Nov that shows a change the competitor announced on 12 Nov has both dates.

## Change taxonomy

| Type | Examples |
|---|---|
| pricing | Unit changed, a tier removed, a free allowance cut, a price rise |
| packaging | A feature moves between tiers, a new plan, usage limits |
| positioning copy | A new headline, a new category word, a new "for developers who" line |
| capability | A feature shipped, a limit raised, a region added |
| integration | A new integration, a marketplace listing, a partner announcement |
| docs and DX | A new quickstart, an SDK release, a CLI change, a deprecation guide |
| deprecation | An API version removed, a plan retired |
| community | A new forum or Discord, a maintainer change, an open-source licence change |
| funding or leadership | A round, an acquisition, a leadership departure |
| security or compliance | A certification, an incident, a data-residency option |

## One change, one fact

Split on the verb. "Relaybox cut the free tier and raised the Pro price" is two changes, because they touch different anchors and may score differently. Each gets its own row, source and score.

## Worked example

Intel window 14 to 27 Nov for Relaybox. Three items.

1. Pricing page bills per event, with 500,000 free events a month. Source: relaybox.example/pricing, captured 27 Nov, grade A. Anchor: key differentiator "flat price per endpoint, no event meter", audience `platform-engineers`. The change neutralises the differentiator for teams under 500,000 events. Score 4.
2. A Reddit thread says Relaybox is working on a Kafka sink. Grade C. Score capped at 2. Held back as unconfirmed.
3. Relaybox's docs sidebar was reorganised. No anchor. Score 1. Held back.

Result: one response (4), two held back. Threshold 3 is met, so the brief is saved and one decision is raised.

## Reading pages in the session

Used when a competitor is new, the workspace can't scan, or the scan is stale and no one has said yes to a new one (SKILL.md, method steps 2 to 4).

| Step | What to do |
|---|---|
| Pick the reader | The `browser` adapter when connected, else the session's fetch tool. Neither: say so in coverage and stop reading. |
| Plain read | An HTTP GET with no JavaScript, stripped to text. This is what most AI crawlers see. |
| Rendered read | Only when the plain read has no main content. Name the page in coverage. |
| Compare | Each page against its surface's `profile[].extract` from the last Quiver scan. |

How to treat what the comparison finds:

| Finding | Evidence grade | Observed | Treatment |
|---|---|---|---|
| In the extract, gone from the page | A | unknown, after the scan date | A change. Score it as usual. |
| On the page, not in the extract, dated inside the window (a changelog entry, a dated post) | A | the date on the page | A change. Score it as usual. |
| On the page, not in the extract, contradicts the extract (a new price, a removed plan) | A | unknown, after the scan date | A change. Say the date is unknown. |
| On the page, not in the extract, nothing else | A | unknown | `may be new, can't date it`. Held back. |
| Page did not load, or only loads with JavaScript and there is no rendered read | none | none | Not covered. Name the page in coverage. |

## Baselines

A competitor Quiver has never scanned has nothing to compare with. Reporting "the last 30 days" for it finds nothing, because there is no earlier state. Write a baseline instead. It records what the pages say on the day they were read, so the next run has something to compare with.

A baseline covers, in order: what it says it is (quoted from its homepage), how it works, what it measures or charges for, its proof (customers and figures it names, quoted), what it doesn't say, how it reads against our context, and what to watch next time. "How it reads against our context" names the exact `messagingPillars`, `keyDifferentiators` or `objections` entry, or the learning, it touches. A baseline has no significance score and raises no decision. Its seen key is `<slug>-baseline-<YYYY-MM-DD>`.

Worked example. Signalpost is added to the watch list on 12 Dec. Quiver has no scan for it. The homepage, pricing page and docs are read as plain HTML. The homepage says "Webhook delivery with replay built in" and names two customers. The pricing page charges per delivered event with no free tier. Its docs don't mention ordering. Against our pillar "Retries you can reason about", it says nothing about retries. Against our differentiator "flat price per endpoint, no event meter", it bills per event. Watch next time: whether a free tier appears, and whether the docs add ordering. Seen key: `signalpost-baseline-2026-12-12`.

## Interval

The watch interval is a workspace choice, asked once. A weekly interval fits a workspace with fewer than ten competitors; a longer interval trades freshness for a smaller number of briefs. The skill uses the interval only to decide whether the intel is stale.
