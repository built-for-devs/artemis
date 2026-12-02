---
output_type: loop-plan
audience: any
shipped: true
high: 8
low: 5
---

# Loop plan rubric

Shipped default. A workspace saves this with `/artemis:rubric` and edits it from there. The saved copy in Quiver wins over this file.

Score each dimension 0 to 5 from the plan alone. Add up the total. For routing, the score out of 10 is `total / max * 10`, compared against `high` and `low` above. Then write the shape paragraph.

## Dimensions

### 1. Pattern fit
**What's scored:** whether the pattern matches how often the task runs and what it waits on.

**Score guide:**
- 0 = no pattern named, or cron for a check-until-condition task
- 2 = a workable pattern with no reason given
- 4 = pattern fits the cadence, reasons stated, the others ruled out
- 5 = as 4, plus an Artemis skill body uses its `schedule.md` recipe or a job file, and the choice between D and E follows where the workspace runs

**Maps to:** Cross-cutting.

### 2. Idempotency
**What's scored:** whether running the body twice gives the same result as once.

**Score guide:**
- 0 = no check; a second run duplicates writes or sends
- 2 = a check named but not in the body
- 4 = the body checks before it writes (run state, idempotency key, query before mutate)
- 5 = as 4, plus the plan says what the second run does, and the first-run check tests it

**Maps to:** Cross-cutting.

### 3. Bail-out and stop path
**What's scored:** whether the loop stops itself on failure and the person can stop it by hand.

**Score guide:**
- 0 = no bail-out and no stop path
- 2 = a manual stop only
- 4 = an error-based bail-out plus the one that fits the pattern (iterations, state, time), and the stop command or place
- 5 = as 4, plus the cron id or task name recorded in the artifact once registered

**Maps to:** Cross-cutting.

### 4. Limits and pacing
**What's scored:** whether the cadence and each run fit the limits.

**Score guide:**
- 0 = more often than hourly for a scheduled task, or a 300-second delay
- 2 = within cadence limits, but call time or result size not checked
- 4 = the limits table filled, every value within, vendor rate limits named
- 5 = as 4, plus a split named for the run that would exceed a limit

**Maps to:** Cross-cutting.

### 5. Unattended rule
**What's scored:** whether an unattended run asks nothing and carries nothing out.

**Score guide:**
- 0 = the body publishes, sends, posts or opens a PR on its own
- 2 = nothing carried out, but the body stops to ask questions
- 4 = assumptions stated in one line, decisions created for what needs a person, nothing carried out
- 5 = as 4, plus `run_finished` with the `run_id` from `get_skill` closes every run, including failures

**Maps to:** Cross-cutting.

### 6. Ready to register
**What's scored:** whether the person can register it without editing.

**Score guide:**
- 0 = a description of a loop, not a body
- 2 = a body with placeholders left in
- 4 = the exact prompt or job file in one fence, cadence and timezone stated
- 5 = as 4, plus the first-run check names where to look for each item

**Maps to:** Cross-cutting.

## Total

6 dimensions, 30 points.

## Sure yes

Any one of these present means the output is good enough to move on whatever the total:

- An Artemis skill on Pattern D with its `schedule.md` prompt unchanged, the unattended rule, `run_finished`, the limits table within, and a stop path.

## Sure no

Any one of these present means the output is an automatic low:

- A recurring loop with no bail-out or no way to stop it.
- A scheduled task more often than hourly, or a 300-second wake-up delay.
- A body that publishes, sends, posts, schedules posts or opens a pull request without a decision.

## Shape

Write two to four sentences naming where the strengths and the gaps cluster (for example, "strong on pacing, weak on idempotency"), and which one dimension to fix first.
