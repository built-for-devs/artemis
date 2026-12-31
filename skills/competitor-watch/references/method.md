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

## Asking for a paid read

For a competitor that needs a read and has a page no free reader could read (SKILL.md, method step 3). One question per competitor per run, at most.

**Which question.** The first that fits:

1. **A Quiver scan**, when `get_competitive_intel` says `weekly` or `monthly` and the session has `run_competitor_scan`. Quiver doesn't say up front whether the workspace has an AI model, so rule the scan out only when the person said there is none, or a scan decision in the last 30 days failed with that error.
2. **Browserbase**, or another hosted browser, when it is connected.
3. Neither: no question.

**When it is due.** Only in a session that can read earlier decisions of every status. With no `list_decisions`, or only a list of pending ones, raise no scan or read question: the reason in coverage and the run summary is `not asked: this session can't read earlier questions`. Free reads go ahead as usual. Otherwise both have to be true:

- `lastScanAt` and the newest `read` date in the saved baseline are both older than the interval, or missing. The interval is 7 days, or 30 when Quiver's cadence is `monthly`. Quiver doesn't scan a competitor before its cadence says so, whatever the answer. When this isn't true, the reason in coverage is `last scan <date>` or `last saved read <date>`, whichever is newer. A block keeps its date when the page is read again and matches, so a later paid read shows only in the `done` row below.
- The newest earlier question about this competitor (`action.skill` is `competitor-watch`, `params.step` is `scan` or `read`) allows it:

| Newest earlier question | Ask? | Reason in coverage |
|---|---|---|
| None, or closed longer ago than the rows below | Yes | `asked today` |
| `pending` | No | `waiting for an answer, asked <date>` |
| `answered`, not carried out yet | No | `answered <date>, not carried out yet` |
| Answered no (`answer.choice` is `no`), or `yes_with_changes` and closed with no newer question, in the last 30 days | No | `declined <date>` |
| `failed`, in the last 7 days | No | `tried <date>, failed: <error>` |
| `done` after a yes, in the last 7 days | No | `last paid read <date>` |

A no counts from `answered_at`, whether its status is `answered` or `done`. Failed and done count from `completed_at`. A failed scan that said there is no AI model rules out the scan, not the Browserbase question.

**`yes_with_changes` is not a yes.** A person's comment on a pending question gives this answer too, with the comment as `answer.note`. The run that carries it out runs no scan and opens no page. When the note asks for something different (fewer pages, a cost cap), it raises one new question with that change and `:<earlier decision id>` added to the end of the key, because today's key may already be used. When the note says not to do it, or only asks something, it raises none. Then it closes the earlier decision with `complete_decision(id, note: "redrafted, new decision <new id>")`, or a `note` that says why there is no new question.

**How to ask.** `create_decision`, type `yes_no`:

- Scan: "Run a competitor scan on Relaybox?", `action: { "skill": "competitor-watch", "params": { "competitor": "relaybox", "step": "scan" } }`. The `summary` says it uses the workspace's own model key.
- Browserbase: "Open 3 Signalpost pages in Browserbase?", `action: { "skill": "competitor-watch", "params": { "competitor": "signalpost", "step": "read", "pages": ["<url>"] } }`. The `summary` lists each URL and says it opens one paid session per page, with the estimate and the cap (conventions, section 10), or "Cost not known" and "No per-run cap is set."
- Both: `idempotency_key: "competitor-watch:<step>:<slug>:<today, YYYY-MM-DD>"`. A result with `created: false` is the earlier decision with that key, returned with its own `status`. It isn't a new decision: use its row in the table above.

## Comparing

Each page that counts as read, against its newest record. A scan's date for a page is `latest.capturedAt`. When `latest.status` is `failed`, or the page's `note` in `latest.surfaces` says it couldn't be read or was deferred, the extract is older than that, so use the page's saved block when there is one.

**A saved block** holds the page's own words. Compare line by line.

**A scan's `extract`** is an object of fields, for example `{ "headline": "...", "tiers": [{ "name": "Pro", "price": "$49" }], "free_tier": "..." }`. Quiver's extractor wrote it, so some fields are its own summary.

- Look for each field's facts on the page: names, prices, plans, limits, dates, and lines quoted as written.
- A summary field (`summary`, `positioning_statement`, `pricing_model`, `cadence`) that is worded differently from the page is not a change. It is one only when the page contradicts it.
- A missing or empty field says nothing about the page.

| Finding | Evidence grade | Observed | Treatment |
|---|---|---|---|
| A named thing or quoted line in the record, gone from the page | A | unknown, after the record's date | A change. Score it as usual. |
| An old entry that dropped off a changelog, blog or jobs list | none | none | Not a change. |
| On the page, not in the record, dated inside the window (a changelog entry, a dated post) | A | the date on the page | A change. Score it as usual. |
| On the page and contradicts the record (a new price, a removed plan) | A | unknown, after the record's date | A change. Say the date is unknown. |
| On the page, not in the record, nothing else | A | unknown | `may be new, can't date it`. Held back. |
| Differs only because one read was plain and the other rendered | none | none | Not a change. |
| The page has no record | none | none | Nothing to compare with. Only an entry dated inside the window is a change. Add the page to the saved baseline. |
| The page wasn't read (SKILL.md, method step 3; a redirect to the same page is a read) | none | none | Not covered. Name the page and the reason in coverage. |

## Baselines

A competitor with no usable Quiver scan and no saved baseline has nothing to compare with. Reporting "the last 30 days" for it finds nothing, because there is no earlier state. Write a baseline instead. It records what the pages say on the day they were read, and the next run compares the pages with it.

A baseline covers, in order: what it says it is (quoted from its homepage), how it works, what it measures or charges for, its proof (customers and figures it names, quoted), what it doesn't say, how it reads against our context, and what to watch next time. "How it reads against our context" names the exact `messagingPillars`, `keyDifferentiators` or `objections` entry, or the learning, it touches. A baseline has no significance score and raises no decision. Its seen key is `<slug>-baseline-<YYYY-MM-DD>`.

A baseline needs at least one page that was read. With none, it is pending: nothing is written, saved or marked seen, and the next run that can read a page writes it.

Worked example. Signalpost is added to the watch list on 12 Dec. Quiver has no scan for it and there is no saved baseline. The homepage, pricing page and docs are read as plain HTML with the session's fetch tool. The homepage says "Webhook delivery with replay built in" and names two customers. The pricing page charges per delivered event with no free tier. Its docs don't mention ordering. Against our pillar "Retries you can reason about", it says nothing about retries. Against our differentiator "flat price per endpoint, no event meter", it bills per event. Watch next time: whether a free tier appears, and whether the docs add ordering. Seen key: `signalpost-baseline-2026-12-12`.

### The saved baseline

One research entry per competitor, titled exactly `Competitor baseline: <competitor name>`, updated in place. It holds what the pages said, not the brief's reading of them. Its `raw_notes` has one block per page:

```
<surface> | <url> | <plain or rendered> | read <YYYY-MM-DD>
<the page's own words: headline, what it says it does, every price, plan and limit, customers and figures it names, dated entries>
```

- **Find it.** `get_research_entry(title: ...)` matches part of a title, so check that the title is exactly this one. When several entries match, it returns an error that lists them, newest first, each with its id. Read the first one whose title is exact with `get_research_entry(id)`. None exact: there is no saved baseline.
- **Update it.** `update_research_entry(id, raw_notes: "<every block>")` replaces the whole text, so send every block: a new one, dated today, for each page whose words changed or that had none, and the others exactly as they were. That includes every page that wasn't read. With no entry, or no `update_research_entry` in the session, save the full set as an entry with the same title: the newest one is used.
- Copy the words exactly. A paraphrase makes the next comparison report a change that didn't happen.

Worked example, continued. On 19 Dec Quiver still can't scan. The pricing page now says "$0.60 per 10,000 delivered events", with no date. Its saved block, read 12 Dec, says "$0.40 per 10,000 delivered events". That contradicts the record, so it is a grade A pricing change: Observed `unknown, after 12 Dec`, Captured 19 Dec. The docs page returned a 503, so it isn't compared. The run updates the pricing block and leaves the docs block of 12 Dec as it was. On 20 Dec nothing differs: the run saves nothing and is silent.

## Interval

The watch interval is a workspace choice, asked once. A weekly interval fits a workspace with fewer than ten competitors; a longer interval trades freshness for a smaller number of briefs. The skill uses it only to decide whether a competitor needs a page read. A daily schedule makes it one day. When it isn't known, use 7 days.
