---
output_type: viability-brief
audience: any
shipped: true
high: 8
low: 5
---

# Viability brief rubric

Shipped default. A workspace saves this with `/artemis:rubric` and edits it from there. The saved copy in Quiver wins over this file.

Score each dimension 0 to 5 from the brief alone. Add up the total. For routing, the score out of 10 is `total / max * 10`, compared against `high` and `low` above. Then write the shape paragraph.

## Dimensions

### 1. Every dimension scored with evidence
**What's scored:** whether all nine framework dimensions are scored and each take cites where it came from.

**Score guide:**
- 0 = dimensions missing, or takes with no evidence at all
- 2 = all nine present, but several strong or weak calls with no source
- 4 = all nine scored, each with a Quiver field, research entry or URL behind it, unknowns marked unknown
- 5 = as 4, plus the unknowns routed to a deep-research run or named as open questions with the dimension they would move

**Maps to:** Cross-cutting.

### 2. Verdict discipline
**What's scored:** whether there is one verdict and it follows the framework's verdict rules.

**Score guide:**
- 0 = no verdict, or "maybe"
- 2 = a verdict that contradicts the scores (Build with a weak Problem or Energy)
- 4 = one verdict that follows the rule in `framework.md`, with the rule named
- 5 = as 4, plus the rationale names the one dimension most likely to flip it

**Maps to:** Cross-cutting.

### 3. Portfolio check
**What's scored:** whether the idea was checked against the workspace's existing product, audiences and in-flight campaigns.

**Score guide:**
- 0 = no check
- 2 = the check is asserted, with no product or campaign named
- 4 = overlap with the current product and campaigns named, and a "feature, not a business" call made when overlap is high
- 5 = as 4, plus the distribution dimension names the exact audience asset that would launch it

**Maps to:** Portfolio fit, distribution, opportunity cost.

### 4. Domain reality
**What's scored:** whether the working name was checked and the status is honest.

**Score guide:**
- 0 = no domain check, or "available" with no source
- 2 = checked, but an unconfirmed status reported as available
- 4 = each candidate with a confirmed status or "unknown", and aftermarket prices where taken
- 5 = as 4, plus an affordable alternative when the first name is over budget

**Maps to:** Naming.

### 5. Concrete next moves
**What's scored:** whether the build sketch and the angle to steal are specific enough to act on.

**Score guide:**
- 0 = both sections missing
- 2 = generic moves ("do SEO", "build an MVP")
- 4 = a named first-customer channel, a price range, one to three MVP features, and at least one angle to steal
- 5 = as 4, with each angle tied to a named existing property and a follow-up task created

**Maps to:** Cross-cutting.

## Total

5 dimensions, 25 points.

## Sure yes

Any one of these present means the output is good enough to move on whatever the total:

- Nine dimensions scored with evidence, one verdict that follows the framework rule, and a `pick_one` decision whose recommend matches it.

## Sure no

Any one of these present means the output is an automatic low:

- Uses a word from `wordsToAvoid`.
- States a market size, price or competitor not in context, research or a cited source.
- A domain reported as available when the checks returned unknown.
- No verdict, or two verdicts.

## Shape

Write two to four sentences naming where the strengths and the gaps cluster (for example, "strong on the scores, weak on the next moves"), and which one dimension to fix first.
