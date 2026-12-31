---
output_type: use-case-journeys
audience: any
shipped: true
high: 8
low: 5
---

# Use case journeys rubric

Shipped default. A workspace saves this with `/artemis:rubric` and edits it from there. The saved copy in Quiver wins over this file.

Score each dimension 0 to 5 from the deliverable and its linked sources alone. Add up the total. For routing, the score out of 10 is `total / max * 10`, compared against `high` and `low` above. Then write the shape paragraph.

## Dimensions

### 1. Scenario specificity
**What's scored:** whether each map follows one concrete scenario from a lead harvest row.

**Score guide:**
- 0 = no scenario, or a pattern name restated
- 2 = a lead row named; most facets missing (volume, cadence, systems, who waits, constraint)
- 4 = concrete scenarios; one map's could stand in for another pattern's
- 5 = every map names its lead row and one or two supporting rows, with who, systems, what moves, volume and cadence, stack, who waits and the constraint, in the source's words

**Maps to:** Discovery.

### 2. Starting point evidence
**What's scored:** whether starting points cover every row, with counts, and each entry is sourced, likely with a basis, or unsure with what was checked.

**Score guide:**
- 0 = no starting points, or "not stated" entries
- 2 = some rows covered; labels missing or bases absent
- 4 = every row covered and labelled; one or two "Unsure" entries without the checks named
- 5 = every row covered, counts add up per pattern, every entry sourced with a quote, `Likely:` with a one-clause basis, or `Unsure` with what was checked, and none taken from the vendor the team chose

**Maps to:** First Impression.

### 3. Stage coverage
**What's scored:** whether every map has all seven stages, each with a milestone worded for the pattern, and the starting point splits where they matter.

**Score guide:**
- 0 = fewer than five stages, or stages merged
- 2 = seven stages; milestones generic or missing
- 4 = seven stages with pattern milestones; no split where starting points change the asks
- 5 = seven stages per map, every milestone worded for the job, First Impression and Onboarding Setup split by starting point where it changes what is asked

**Maps to:** Cross-cutting.

### 4. Two-lane completeness
**What's scored:** whether every stage has developer thoughts, asks and needs by surface, and coding agent needs, and the thoughts pass the paste test.

**Score guide:**
- 0 = one lane only
- 2 = both lanes; the coding agent lane describes the runtime agent, or thoughts are generic
- 4 = both lanes on every stage; a few thoughts could sit in another map
- 5 = both lanes on every stage, every surface considered, every thought specific to its scenario, First Value and Adoption naming the walls the builds hit

**Maps to:** Onboarding Setup.

### 5. Evidence and status discipline
**What's scored:** whether every need carries one status and evidence, checked live where possible.

**Score guide:**
- 0 = needs without statuses
- 2 = statuses on most needs; evidence missing on many
- 4 = status and evidence on every need; live checks missing where the session could have run them
- 5 = every need has a status and a build, gap or evidence key; live checks recorded with URL, date and what the tool returned; `unverified` says what blocked the check

**Maps to:** First Value.

### 6. Severity and ranking
**What's scored:** whether friction uses journey-audit's severity scale and the rollup follows its ranking rule.

**Score guide:**
- 0 = no severities, or an invented scale
- 2 = severities present; rollup unranked or ranked by feel
- 4 = ranked by the rule; same-cause entries not grouped
- 5 = severities from the scale, build severities mapped as the method says, same-cause items grouped, ranked by severity, stage and minutes lost with the stated tie-breaks; IDs by rank in a product's first report, and every known gap's ID kept on a rerun

**Maps to:** Cross-cutting.

### 7. Rollup actionability
**What's scored:** whether a team can pick up the rollup and act on it.

**Score guide:**
- 0 = no rollup
- 2 = gaps listed without surface, patterns or owner
- 4 = full gap table; top fixes missing what they unblock or the cost seen
- 5 = every gap with surface, stage, severity, patterns, evidence and owner; top ten as fixes with what they unblock and the cost seen; gaps per surface; where the coding agent lane breaks first

**Maps to:** Adoption.

### 8. Fact discipline
**What's scored:** whether every claim traces to a source and nothing is invented.

**Score guide:**
- 0 = invented figures, customers, quotes or build results
- 2 = mostly sourced; some claims with no source
- 4 = every claim sourced; a build result claimed for a pattern not built
- 5 = every figure, quote and result traces to the harvest, a build or a live check; people named by role only; no roadmap promises

**Maps to:** Cross-cutting.

## Total

8 dimensions, 40 points.

## Sure yes

Any one of these present means the output is good enough to move on whatever the total:

- Every map has a scenario that passes the scenario test, starting points for every row with counts, seven stages with milestones, both lanes on every stage, a status and evidence on every need, and the rollup is ranked by the rule with an owner on every gap.

## Sure no

Any one of these present means the output is an automatic low:

- Uses a word from `wordsToAvoid`.
- States a figure, customer, quote or build result not in the harvest, the builds, a live check or a cited source.
- A starting point written as "not stated", or taken from the vendor the team chose.
- A need with no status or no evidence.
- The coding agent lane holds the product's runtime agent instead of the agent the developer drives.
- Names a person instead of a role.
- A tracker issue or task created without a decision answered yes.

## Shape

Write two to four sentences naming where the strengths and the gaps cluster (for example, "strong scenarios, thin coding agent lane"), and which one dimension to fix first.
