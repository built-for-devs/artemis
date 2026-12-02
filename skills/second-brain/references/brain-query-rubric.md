---
output_type: brain-query
audience: any
shipped: true
high: 8
low: 5
---

# Brain query rubric

Shipped default. A workspace saves this with `/artemis:rubric` and edits it from there. The saved copy in Quiver wins over this file.

Score each dimension 0 to 5 from the answer alone. Add up the total. For routing, the score out of 10 is `total / max * 10`, compared against `high` and `low` above. Then write the shape paragraph.

## Dimensions

### 1. Grounding
**What's scored:** whether every claim comes from the vault and cites the page.

**Score guide:**
- 0 = claims with no page cited, or outside facts presented as the vault's
- 2 = most claims cited, some not
- 4 = every claim cites a wiki page by name
- 5 = as 4, plus raw sources named where the wiki page draws on them

**Maps to:** query, step 3.

### 2. Traversal
**What's scored:** whether the answer found the relevant pages.

**Score guide:**
- 0 = only INDEX.md read
- 2 = direct pages read, links not followed
- 4 = relevant pages plus one to two hops of wikilinks
- 5 = as 4, plus a page list showing why each was used

**Maps to:** query, steps 1 and 2.

### 3. Contradictions surfaced
**What's scored:** whether disagreement in the vault is shown.

**Score guide:**
- 0 = a contradiction resolved silently
- 2 = contradictions mentioned without the pages
- 4 = each contradiction with both pages and both claims
- 5 = as 4, plus a suggestion for the `lint` or `compile` pass that would resolve it

**Maps to:** Notes on quality, "Don't flatten nuance".

### 4. Gaps honest
**What's scored:** whether the answer says what the vault does not contain.

**Score guide:**
- 0 = gaps filled from outside without saying so
- 2 = gaps vague ("more research needed")
- 4 = each gap named with a route to fill it
- 5 = as 4, plus the `deep-research` question written out

**Maps to:** query, step 3.

## Total

4 dimensions, 20 points.

## Sure yes

- Every claim cited, contradictions shown with both pages, gaps named with a route.

## Sure no

Any one of these present means the output is an automatic low:

- A claim with no wiki page behind it presented as the vault's answer.
- A file written in an off-limits folder.
- A product, market or audience fact written to the vault in place of a context proposal.

## Shape

Write two to four sentences naming where the strengths and the gaps cluster, and which one dimension to fix first.
