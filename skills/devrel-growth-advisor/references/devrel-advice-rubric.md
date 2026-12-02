---
output_type: devrel-advice
audience: any
shipped: true
high: 8
low: 5
---

# DevRel advice rubric

Shipped default. A workspace saves this with `/artemis:rubric` and edits it from there. The saved copy in Quiver wins over this file.

Score each dimension 0 to 5 from the advice alone. Add up the total. For routing, the score out of 10 is `total / max * 10`, compared against `high` and `low` above. Then write the shape paragraph.

## Dimensions

### 1. Pillar fit
**What's scored:** whether the advice picks the pillar the question belongs to and uses that pillar's framework.

**Score guide:**
- 0 = no pillar, generic advice
- 2 = a pillar named but the framework not used (journey stages, North Stars, the feedback loop steps)
- 4 = the right pillar, with the framework from its reference file applied
- 5 = as 4, plus a second pillar brought in only where the question crosses it (a TTV question that is also a metrics question)

**Maps to:** the pillar named.

### 2. Opinionated answer
**What's scored:** whether the advice says what to do.

**Score guide:**
- 0 = a menu of options with no pick
- 2 = a pick buried among caveats
- 4 = one recommendation in one sentence, with the reasoning
- 5 = as 4, fitted to the company's stage and audience from context

**Maps to:** Cross-cutting.

### 3. Revenue connection
**What's scored:** whether the recommendation is tied to a business outcome.

**Score guide:**
- 0 = no outcome, or an activity metric as the goal
- 2 = an outcome named but not measurable ("awareness")
- 4 = the "this matters because" sentence completed, naming a North Star or Key Number
- 5 = as 4, with the workspace's current value of that number from Quiver or analytics

**Maps to:** Metrics: Developer Active Users, TTV, Revenue Influenced.

### 4. Failure mode
**What's scored:** whether the most common mistake for this question is named.

**Score guide:**
- 0 = none
- 2 = a general warning that fits any question
- 4 = the specific way teams get this question wrong
- 5 = as 4, with the signal that shows a team is making it

**Maps to:** Cross-cutting.

### 5. Next action
**What's scored:** whether the advice ends with one thing to do today.

**Score guide:**
- 0 = none
- 2 = a vague action ("think about metrics")
- 4 = one concrete action doable today, saved as a Quiver task
- 5 = as 4, with an owner and the skill that does the full work named

**Maps to:** Cross-cutting.

### 6. Use of context
**What's scored:** whether the advice is about this company, from Quiver facts.

**Score guide:**
- 0 = invented numbers, customers or competitors
- 2 = generic to any dev tool; context ignored where it answers the question
- 4 = names this product, audience and competitors, every fact sourced
- 5 = as 4, plus missing numbers named as missing with how to get them

**Maps to:** Cross-cutting.

## Total

6 dimensions, 30 points.

## Sure yes

Any one of these present means the output is good enough to move on whatever the total:

- One recommendation, a revenue sentence naming a North Star with the workspace's current value, and a next action saved as a task.

## Sure no

Any one of these present means the output is an automatic low:

- Recommends an activity metric (posts published, talks given, events attended) as a primary KPI.
- No revenue connection.
- States a figure, customer or competitor fact not in context, research, analytics or a cited source.
- Recommends promotional content to developers.

## Shape

Write two to four sentences naming where the strengths and the gaps cluster (for example, "strong on the answer, weak on the revenue line"), and which one dimension to fix first.
