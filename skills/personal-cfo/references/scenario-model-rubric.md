---
output_type: scenario-model
audience: any
shipped: true
high: 8
low: 5
---

# Scenario model rubric

Shipped default. A workspace saves this with `/artemis:rubric` and edits it from there. The saved copy in Quiver wins over this file.

Score each dimension 0 to 5 from the model alone. Add up the total. For routing, the score out of 10 is `total / max * 10`, compared against `high` and `low` above. Then write the shape paragraph.

## Dimensions

### 1. Input integrity
**What's scored:** whether every input is real, sourced and reusable.

**Score guide:**
- 0 = placeholder numbers used as if real, or inputs missing from the report
- 2 = inputs listed, but some unsourced or estimates not flagged
- 4 = every input in the table with a source; estimates marked "estimate, verify"
- 5 = as 4, plus reused inputs from an earlier model confirmed and the changes since named

**Maps to:** Step 2, gather inputs.

### 2. Math correctness
**What's scored:** whether payments, net monthly cost and equity follow `calculators.md`.

**Score guide:**
- 0 = a payment or total that cannot be reproduced from the inputs
- 2 = monthly figures right, annual or long-term figures inconsistent
- 4 = every figure reproducible from the inputs and the formulas
- 5 = as 4, plus vacancy, management fees and the owner-paid utilities applied in every scenario

**Maps to:** Step 4, run the math.

### 3. Conservative defaults
**What's scored:** whether optimism is kept out of the assumptions.

**Score guide:**
- 0 = optimistic defaults (5% vacancy, 6% appreciation, no renovation buffer) without the person choosing them
- 2 = conservative in some defaults, optimistic in others
- 4 = 8% vacancy, 3% appreciation and a 20% renovation buffer, or the person's stated values
- 5 = as 4, plus each override of a default named with the reason

**Maps to:** Notes on quality.

### 4. Sensitivity
**What's scored:** whether the model shows how fragile each scenario is.

**Score guide:**
- 0 = point estimates only
- 2 = one or two sensitivities, not tied to scenarios
- 4 = rate, rent, renovation and vacancy sensitivities with the scenario most affected
- 5 = as 4, plus the inflection point where the ranking flips

**Maps to:** Step 5, sensitivity analysis.

### 5. Decision readiness
**What's scored:** whether the household can take the model to a decision.

**Score guide:**
- 0 = the model makes the buy decision itself, or gives no takeaway
- 2 = a takeaway without lifestyle trade-offs or open questions
- 4 = a takeaway, lifestyle trade-offs and open questions each naming the input it would change
- 5 = as 4, plus the handoff to `decide` and the research questions for `deep-research` named

**Maps to:** Step 7, surface and offer follow-ups.

## Total

5 dimensions, 25 points.

## Sure yes

- Every input sourced, every figure reproducible, and a sensitivity table that names the inflection point.

## Sure no

Any one of these present means the output is an automatic low:

- A placeholder number presented as a real input.
- No sensitivity analysis.
- Tax figures presented as authoritative, without the accountant caveat.
- The model states the household should buy or not buy.

## Shape

Write two to four sentences naming where the strengths and the gaps cluster (for example, "strong on the math, thin on sensitivity"), and which one dimension to fix first.
