---
output_type: wheres-the-money
audience: any
shipped: true
high: 8
low: 5
---

# Where's the money rubric

Shipped default. A workspace saves this with `/artemis:rubric` and edits it from there. The saved copy in Quiver wins over this file.

Score each dimension 0 to 5 from the deliverable alone. Add up the total. For routing, the score out of 10 is `total / max * 10`, compared against `high` and `low` above. Then write the shape paragraph.

## Dimensions

### 1. Facts apart from judgment
**What's scored:** whether every line is labelled `Sourced` with a link or `Judgment`.

**Score guide:**
- 0 = no labels
- 2 = labels on tables only
- 4 = every line labelled; some sourced lines lack a link
- 5 = every line labelled, every sourced line linked, no line mixes the two

**Maps to:** Cross-cutting.

### 2. Ranking
**What's scored:** whether patterns are ranked by the method's order with the deciding line named.

**Score guide:**
- 0 = no ranking, or ranked by opinion
- 2 = ranked by row count alone
- 4 = ranked by the method; deciding line missing for some
- 5 = ranked by the method, deciding line named, price-driven switching applied

**Maps to:** Revenue.

### 3. Buyer asks
**What's scored:** whether requirements come from sources, with counts and example rows.

**Score guide:**
- 0 = the team's own feature list
- 2 = requirements without counts
- 4 = counted requirements; assumed ones not called out
- 5 = counted, sourced requirements, and the team's assumptions no source names listed as such

**Maps to:** Discovery.

### 4. Differentiators
**What's scored:** whether each claim from context is tested and given one verdict with evidence.

**Score guide:**
- 0 = claims restated as true
- 2 = some claims tested
- 4 = every claim tested; evidence unlinked for some
- 5 = every claim tested with linked evidence for and against and one verdict

**Maps to:** Positioning.

### 5. Options
**What's scored:** whether options carry who pays, sourced deal size, a 30-day test and a kill result.

**Score guide:**
- 0 = no options, or a wish list
- 2 = options without tests
- 4 = full fields; the case against option 1 missing
- 5 = full fields, dropped options with reasons, and the strongest case against option 1

**Maps to:** Revenue.

### 6. Readout
**What's scored:** whether each named team gets what to read, what to use and what not to claim.

**Score guide:**
- 0 = no readout
- 2 = one readout for everyone
- 4 = per team; "don't" lines missing
- 5 = per team with read, use and don't, consistent with the verdicts

**Maps to:** Cross-cutting.

## Total

6 dimensions, 30 points.

## Sure yes

Any one of these present means the output is good enough to move on whatever the total:

- Every line is labelled, every differentiator has a verdict with evidence, and every option has a 30-day test and a kill result.

## Sure no

Any one of these present means the output is an automatic low:

- Uses a word from `wordsToAvoid`.
- States a figure, customer or quote not in context, research or a cited source.
- A market size or revenue figure built from list prices and presented as sourced.
- A differentiator marked `holds` with no source.
- A readout that tells a team to lead with a claim whose verdict is not `holds`.

## Shape

Write two to four sentences naming where the strengths and the gaps cluster (for example, "strong ranking, weak differentiator evidence"), and which one dimension to fix first.
