---
output_type: domain-shortlist
audience: any
shipped: true
high: 8
low: 5
---

# Domain shortlist rubric

Shipped default. A workspace saves this with `/artemis:rubric` and edits it from there. The saved copy in Quiver wins over this file.

Score each dimension 0 to 5 from the shortlist alone. Add up the total. For routing, the score out of 10 is `total / max * 10`, compared against `high` and `low` above. Then write the shape paragraph.

## Dimensions

### 1. Honest status
**What's scored:** whether every candidate resolves to AVAILABLE, TAKEN, RESERVED or UNKNOWN, with the check that decided it.

**Score guide:**
- 0 = availability asserted with no check
- 2 = checks ran, but a timeout, 403 or RDAP-only 404 reported as available
- 4 = three states used correctly, each with its source, unknowns retried
- 5 = as 4, plus disagreements between tools reconciled with whois as truth

**Maps to:** Availability.

### 2. Budget discipline
**What's scored:** whether candidates were filtered to the budget before name research.

**Score guide:**
- 0 = no budget asked or stated
- 2 = budget stated but over-budget names recommended
- 4 = every finalist under budget, over-budget names dropped with a reason
- 5 = as 4, plus an affordable prefix or suffix variant offered for a loved bare word

**Maps to:** Budget.

### 3. Candidate quality
**What's scored:** whether the brainstorm follows the preference order and the workspace's context.

**Score guide:**
- 0 = common single words or names colliding with competitors
- 2 = candidates that ignore the product's job or use words from `wordsToAvoid`
- 4 = mostly two-word mashes and prefix or suffix variants, seeded from context, competitor names avoided
- 5 = as 4, with the seed source named for each family of candidates

**Maps to:** Naming.

### 4. Name research
**What's scored:** whether finalists were screened for trademark, search and handle risk.

**Score guide:**
- 0 = none
- 2 = one check on one name
- 4 = USPTO live marks with classes, bare-word search, X and LinkedIn handles for each finalist
- 5 = as 4, plus "screening, not legal clearance" stated and the riskiest finalist flagged

**Maps to:** Risk.

### 5. Recommendation and safety
**What's scored:** whether the shortlist ends with one pick and no purchase was made.

**Score guide:**
- 0 = a purchase command run, or no recommendation
- 2 = a recommendation without price or where to buy
- 4 = one pick with price and registrar or marketplace, runners-up, a pick_one decision
- 5 = as 4, plus the purchase raised as a separate handoff decision with the exact steps

**Maps to:** Cross-cutting.

## Total

5 dimensions, 25 points.

## Sure yes

Any one of these present means the output is good enough to move on whatever the total:

- Every status sourced, every finalist under budget and screened, and one pick_one decision with no purchase made.

## Sure no

Any one of these present means the output is an automatic low:

- Runs `vercel domains buy`, a Namecheap create call, a backorder or an offer without a decision answered yes.
- Reports a domain available on an UNKNOWN check.
- Recommends a name that matches a competitor in `list_competitors`.

## Shape

Write two to four sentences naming where the strengths and the gaps cluster (for example, "strong on availability, thin on trademark screening"), and which one dimension to fix first.
