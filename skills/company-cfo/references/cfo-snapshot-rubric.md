---
output_type: cfo-snapshot
audience: any
shipped: true
high: 8
low: 5
---

# CFO snapshot rubric

Shipped default. A workspace saves this with `/artemis:rubric` and edits it from there. The saved copy in Quiver wins over this file.

Score each dimension 0 to 5 from the report alone. Add up the total. For routing, the score out of 10 is `total / max * 10`, compared against `high` and `low` above. Then write the shape paragraph.

## Dimensions

### 1. Reconciliation
**What's scored:** whether cash figures reconcile and the method is the transaction-sum method.

**Score guide:**
- 0 = EOM from walkback, or an unexplained gap
- 2 = transaction sums used, but a cross-check skipped or a residual unexplained
- 4 = transaction sums match current balance, last EOM plus net change equals this EOM to the dollar, payroll and processor cross-checks done
- 5 = as 4, plus every residual explained (held deductions, payout lag) with its amount

**Maps to:** Cash truth.

### 2. Categorization discipline
**What's scored:** whether outflows use the config's categories and the known traps were checked.

**Score guide:**
- 0 = categories invented for this month
- 2 = the config's categories, but a trap (double count, internal transfer, currency) not checked
- 4 = config categories, every trap in `traps.md` checked, distributions counted N of N
- 5 = as 4, plus a category shift from the prior month explained

**Maps to:** Trend readability.

### 3. Projection
**What's scored:** whether the forward view is updated and honest about the low.

**Score guide:**
- 0 = no projection
- 2 = a projection on stale baselines or EOM only
- 4 = baselines updated to actuals, one to three scenarios, the intramonth low compared to the floor
- 5 = as 4, plus the trigger that would move leadership from one scenario to another

**Maps to:** Runway.

### 4. Decidable actions
**What's scored:** whether recommended actions can be answered yes or no and rest on figures in the report.

**Score guide:**
- 0 = no actions, or advice with no owner
- 2 = actions without the figure behind them
- 4 = each action with owner, deadline and figure, raised as one yes_no decision each
- 5 = as 4, plus open items created as tasks for the next run

**Maps to:** Leadership decisions.

### 5. Plain-English why
**What's scored:** whether the why paragraph explains the month in prose leadership can read.

**Score guide:**
- 0 = missing
- 2 = restates the tables
- 4 = what happened and why, with continuity from the prior month
- 5 = as 4, naming the one number leadership should watch next month

**Maps to:** Cross-cutting.

### 6. Data safety
**What's scored:** whether sensitive data stayed out of the report and out of Quiver.

**Score guide:**
- 0 = raw transactions or account numbers in the artifact
- 2 = individual comp shown where the config says aggregate
- 4 = aggregated per the config, no raw data, nothing committed without a decision
- 5 = as 4, plus the coverage line names which sources were read and which were missing

**Maps to:** Safety.

## Total

6 dimensions, 30 points.

## Sure yes

Any one of these present means the output is good enough to move on whatever the total:

- Cash reconciles to the dollar, the config's categories are used, and every recommended action is a yes_no decision with its figure.

## Sure no

Any one of these present means the output is an automatic low:

- An EOM figure computed by walkback, or a reconciliation gap shipped unexplained.
- Raw transaction data saved to Quiver or staged for commit.
- Any call that moves money, changes a subscription or pays a distribution.
- A figure not traceable to a source pull.

## Shape

Write two to four sentences naming where the strengths and the gaps cluster (for example, "reconciled cleanly, thin on projection"), and which one dimension to fix first.
