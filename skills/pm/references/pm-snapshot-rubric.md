---
output_type: pm-snapshot
audience: any
shipped: true
high: 8
low: 5
---

# PM snapshot rubric

Shipped default. A workspace saves this with `/artemis:rubric` and edits it from there. The saved copy in Quiver wins over this file.

Score each dimension 0 to 5 from the snapshot alone. Add up the total. For routing, the score out of 10 is `total / max * 10`, compared against `high` and `low` above. Then write the shape paragraph.

## Dimensions

### 1. Headline
**What's scored:** whether the snapshot leads with what shipped or what is at risk.

**Score guide:**
- 0 = no headline, or a headline of activity ("busy week")
- 2 = a headline, but vague ("progress on branding")
- 4 = one specific sentence on what shipped or what is at risk
- 5 = as 4, plus the risk tied to a card and an owner

**Maps to:** Async-first writing rules.

### 2. Specificity
**What's scored:** whether every line names the card, the person and the state.

**Score guide:**
- 0 = most lines lack a subject or a card
- 2 = cards named, owners missing
- 4 = every line has a card, an owner and a state
- 5 = as 4, plus links to the Quiver task or tracker issue on every card

**Maps to:** Async-first writing rules.

### 3. Blockers named
**What's scored:** whether Review/Blocked cards name what they wait on.

**Score guide:**
- 0 = "blocked" with no blocker
- 2 = some blockers named
- 4 = every blocker names a person, team or dependency
- 5 = as 4, plus a suggested move for each

**Maps to:** unblock mode.

### 4. WIP and prioritization
**What's scored:** whether WIP limits hold and Up next follows Eisenhower.

**Score guide:**
- 0 = WIP exceeded and more pulled, or Up next unranked
- 2 = WIP stated, quadrants missing
- 4 = WIP checked, Up next ranked Q1 then Q2
- 5 = as 4, plus the weekly plan fits the room the WIP limit leaves

**Maps to:** WIP limits, next mode.

### 5. Open question
**What's scored:** whether the snapshot asks the one thing that unblocks momentum.

**Score guide:**
- 0 = none
- 2 = a generic question
- 4 = one bolded question addressed to a named person
- 5 = as 4, plus the card it unblocks

**Maps to:** Async-first writing rules.

## Total

5 dimensions, 25 points.

## Sure yes

- A specific headline, every blocker named, WIP respected and one addressed open question.

## Sure no

Any one of these present means the output is an automatic low:

- A blocker that names no one or nothing.
- A card reported as done that is only in review.
- Moves reported as applied that the person did not confirm.

## Shape

Write two to four sentences naming where the strengths and the gaps cluster, and which one dimension to fix first.
