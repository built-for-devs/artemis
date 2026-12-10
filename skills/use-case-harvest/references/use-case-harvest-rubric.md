---
output_type: use-case-harvest
audience: any
shipped: true
high: 8
low: 5
---

# Use case harvest rubric

Shipped default. A workspace saves this with `/artemis:rubric` and edits it from there. The saved copy in Quiver wins over this file.

Score each dimension 0 to 5 from the harvest alone. Add up the total. For routing, the score out of 10 is `total / max * 10`, compared against `high` and `low` above. Then write the shape paragraph.

## Dimensions

### 1. Sourcing
**What's scored:** whether every row, figure and price links a primary source a reader can open.

**Score guide:**
- 0 = rows without sources
- 2 = most rows sourced; figures or prices without links
- 4 = every row sourced; a few links go to a listing page, not the story
- 5 = every row, figure and price links its primary source, with the read date for prices

**Maps to:** Cross-cutting.

### 2. Coverage honesty
**What's scored:** whether every source in the method table is listed as used or skipped, with the reason and the counts.

**Score guide:**
- 0 = no coverage section
- 2 = used sources listed; skipped ones missing
- 4 = all sources listed; counts or reasons incomplete
- 5 = all ten sources listed with found, kept and dropped counts, and what would unlock each skipped one

**Maps to:** Cross-cutting.

### 3. Catalog consistency
**What's scored:** whether every row fills the fixed columns and sets flags only from the source.

**Score guide:**
- 0 = free-form list
- 2 = columns vary by row
- 4 = fixed columns; some flags set by inference
- 5 = fixed columns on every row, flags `Y`, `N` or `unknown` from the source, people by role only

**Maps to:** Discovery.

### 4. Patterns
**What's scored:** whether rows are grouped by job and setting, with counts that add up and the product fit stated.

**Score guide:**
- 0 = no grouping
- 2 = grouped by vendor or by industry alone
- 4 = grouped by job; counts or product fit missing for some
- 5 = grouped by job and setting, counts add up to the total, fit stated per pattern with reasons for "cannot"

**Maps to:** Discovery.

### 5. Who pays
**What's scored:** whether named customers, public figures and list prices are separated and sourced.

**Score guide:**
- 0 = no who-pays section, or estimated figures
- 2 = list prices only
- 4 = named customers and prices; figures missing where sources had them
- 5 = all three tables, each figure as quoted with its source, no estimates

**Maps to:** Revenue.

### 6. Reproducibility
**What's scored:** whether the next run can repeat this one.

**Score guide:**
- 0 = no queries saved
- 2 = some queries, paraphrased
- 4 = every query saved; rerun keys missing or rebuilt from row text
- 5 = every query saved exactly per source, every row has a stable key carried from the earlier harvest, and a rerun reports only real changes

**Maps to:** Cross-cutting.

## Total

6 dimensions, 30 points.

## Sure yes

Any one of these present means the output is good enough to move on whatever the total:

- Every row links a primary source, Coverage lists all ten sources, and the pattern counts add up to the total.

## Sure no

Any one of these present means the output is an automatic low:

- Uses a word from `wordsToAvoid`.
- States a figure, customer or quote not in context, research or a cited source.
- A row with no source link.
- A person's name or handle from a call, a review or an issue.
- A spend figure estimated from list prices.
- A source missing from Coverage.

## Shape

Write two to four sentences naming where the strengths and the gaps cluster (for example, "strong on customer stories, thin on code"), and which one dimension to fix first.
