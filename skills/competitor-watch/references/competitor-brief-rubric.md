---
output_type: competitor-brief
audience: any
shipped: true
high: 8
low: 5
---

# Competitor brief rubric

Shipped default. A workspace saves this with `/artemis:rubric` and edits it from there. The saved copy in Quiver wins over this file.

Score each dimension 0 to 5 from the deliverable alone. Add up the total. For routing, the score out of 10 is `total / max * 10`, compared against `high` and `low` above. Then write the shape paragraph.

## Dimensions

### 1. Evidence
**What's scored:** whether each change has a source URL, an observed date, a capture date and an evidence grade, and whether the grade is applied correctly. A change from an in-session read that can't be dated says `unknown` for Observed, which is correct, not missing. A new baseline is scored on its Read line: each URL and the date read.

**Score guide:**
- 0 = changes with no source, or sources that are not the competitor's own or a named secondary source
- 2 = sources present, but dates or grades missing on several rows
- 4 = every row has URL, both dates and a grade; one grade is arguable
- 5 = every row is checkable in under a minute and grade C items are reported as unconfirmed

**Maps to:** Cross-cutting.

### 2. Anchored significance
**What's scored:** whether each score is tied to a named entry in `messagingPillars`, `keyDifferentiators`, `objections`, `switchingDynamics` or `proofPoints`, and the audience it reaches. A new baseline has no score; it is scored here on whether its "Against our context" line names the exact entry or learning it touches.

**Score guide:**
- 0 = scores with no stated reason
- 2 = reasons given, but the anchor is paraphrased or missing on some rows
- 4 = each row at 3 or more names its anchor and audience; caps for grade B and C are applied
- 5 = anchors are quoted exactly, multiple anchors are listed when they apply, and a reader could recompute each score

**Maps to:** Discovery.

### 3. Selectivity
**What's scored:** whether the brief reports only what crosses the threshold and holds back the rest with reasons.

**Score guide:**
- 0 = every observed change is in the main table, or changes are dropped with no trace
- 2 = most low changes are held back, but the main table has two or more rows below 3
- 4 = the main table is at or above the threshold; the held-back table gives a reason per row
- 5 = nothing padded; a brief with no qualifying change, no new baseline and no new scan or read decision is the single silent line; a baseline-only brief keeps the baseline out of the Changes table and holds back undatable page text

**Maps to:** Cross-cutting.

### 4. Response specificity
**What's scored:** whether each response names a skill, an owner, an output and a date, and could be answered yes or no without opening anything else. A brief where no change reaches the threshold (a baseline-only brief) scores 5 when sections 1 and 4 say no response is needed and no response is invented for a baseline, and 0 when one is.

**Score guide:**
- 0 = no responses, or responses that read "monitor" or "consider"
- 2 = responses name an action but no owner or no date
- 4 = owner, skill, output and date present; one response is broader than a single decision
- 5 = each response is one yes-or-no question with its work already scoped

**Maps to:** First Impression.

### 5. Positioning contrast
**What's scored:** whether the "reading against our positioning" section quotes both the competitor's wording and our claim, and states what differs for which audience. In a baseline-only brief, score the baselines instead: the competitor's words quoted, and our pillar, differentiator or objection named against them.

**Score guide:**
- 0 = no comparison
- 2 = our claim paraphrased, theirs not quoted
- 4 = both sides quoted; the audience and stage are named
- 5 = both quoted with page URLs, the live pages that carry our claim are listed, and non-overlap is stated where it applies

**Maps to:** Adoption.

### 6. Dedupe and coverage honesty
**What's scored:** whether nothing already reported is repeated, and whether the coverage table states stale scans, scan and read questions with their state (asked, waiting, declined, failed, not asked), why a scan could not run, which pages were read in the session (plain or rendered) and what they were compared with, which surfaces were not read, and any baseline still pending. A page that failed to load, or that redirected to the homepage, a login page or an unrelated page, is named with its reason, not reported as changed.

**Score guide:**
- 0 = repeats earlier briefs, or claims full coverage without scan dates
- 2 = coverage table present, with stale scans unmarked
- 4 = no repeats; stale scans and pending decisions listed
- 5 = also names what a connected tool (Treg) would have added and states the window per competitor

**Maps to:** Cross-cutting.

## Total

6 dimensions, 30 points.

## Sure yes

Any one of these present means the output is good enough to move on whatever the total:

- A brief with no change at or above the threshold, no new baseline and no new scan or read decision is the single line `competitor-watch: nothing new (threshold 3).` and saved no artifact.
- Every response row names an owner, an Artemis skill, an output and a date, and its change row cites a grade A source.

## Sure no

Any one of these present means the output is an automatic low:

- Uses a word from `wordsToAvoid`.
- States a figure, customer or quote not in context, research or a cited source.
- Calls `run_competitor_scan` with no answered decision, or says it did.
- Reports a grade C change as confirmed or raises a decision on it.
- Repeats a change that the seen set already holds.
- Opens a page in a hosted browser (Browserbase) with no answered decision, or says it did.
- Writes a baseline for a competitor with no page read, or reports a change from an error, login or block page.
- Raises a scan decision with scanning off, or after the person or a failed scan said no AI model is connected.
- Scores a new baseline as a change, or reports page text missing from the scan extract or saved baseline as a dated change.

## Shape

Write two to four sentences naming where the strengths and the gaps cluster (for example, "strong on evidence, weak on the response owner"), and which one dimension to fix first.
